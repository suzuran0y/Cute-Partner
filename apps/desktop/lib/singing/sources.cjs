'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {download,search,getJSON,saveAudio,url} = require('./download.cjs');

const SOURCES = ['netease','audius','local'];
const AUDIO_EXTENSIONS = ['.mp3','.wav','.flac','.m4a','.ogg'];
const LOCAL_EXTENSIONS = [...AUDIO_EXTENSIONS,'.ncm'];
const AUDIUS_API = 'https://api.audius.co/v1/tracks';
const JAMENDO_API = 'https://api.jamendo.com/v3.0/tracks/';

function endpoint(base, parameters) {
  const address = new URL(base);
  for (const [key,value] of Object.entries(parameters)) address.searchParams.set(key,value);
  return address.href;
}

function validAudiusId(value) { return typeof value==='string' && /^[A-Za-z0-9]{1,20}$/.test(value); }
function audiusDownloadable(track) { return track?.is_downloadable===true && track.is_download_gated===false; }
function jamendoDownloadable(track) { return track?.audiodownload_allowed===true && /^https:\/\//i.test(track.audiodownload||''); }

async function jamendoTracks(settings, parameters, signal) {
  const clientId = settings.jamendoClientId || process.env.CUTE_PARTNER_JAMENDO_CLIENT_ID;
  if (!clientId) throw Error('请先在音乐渠道设置中填写 Jamendo Client ID。');
  const response = await getJSON(endpoint(JAMENDO_API,{client_id:clientId,format:'json',include:'licenses',audiodlformat:'mp32',...parameters}),signal);
  if (response.headers?.status!=='success') throw Error('Jamendo 拒绝了请求，请检查 Client ID 是否有效。');
  return response.results || [];
}

async function searchTracks(settings, query, signal=AbortSignal.timeout(30000)) {
  if (typeof query!=='string' || !query.trim() || query.length>120) throw Error('搜索歌名须为 1–120 字。');
  const name = query.trim();
  if (settings.source==='audius') {
    const response = await getJSON(endpoint(AUDIUS_API+'/search',{query:name,limit:50,app_name:'Cute-Partner'}),signal);
    const tracks = (response.data||[]).filter(track=>validAudiusId(track.id)&&typeof track.title==='string').map(track=>({
      title:track.title,artists:track.user?.name||'',license:track.license||'',url:AUDIUS_API+'/'+track.id,page:audiusPage(track.permalink),downloadable:audiusDownloadable(track)
    }));
    return prioritize(tracks);
  }
  if (settings.source==='jamendo') {
    const rows=await jamendoTracks(settings,{namesearch:name,limit:40,type:'single albumtrack'},signal);
    return prioritize(rows.filter(row=>/^\d{1,18}$/.test(row.id)&&typeof row.name==='string').map(row=>({
      title:row.name,artists:row.artist_name||'',album:row.album_name||'',license:row.license_ccurl||'',
      url:'https://www.jamendo.com/track/'+row.id,downloadable:jamendoDownloadable(row)
    })));
  }
  return search(name,signal);
}

function audiusPage(permalink) {
  if(typeof permalink==='string' && /^\/[\w.-]+\/[\w.-]+$/.test(permalink)&&!permalink.split('/').some(part=>part==='.'||part==='..'))
    return 'https://audius.co'+permalink;
}

function prioritize(tracks) {
  return [...tracks.filter(track=>track.downloadable),...tracks.filter(track=>!track.downloadable)].slice(0,15);
}

async function downloadTrack(settings, source, target, signal) {
  const link = url(source);
  const audiusId = link.hostname==='api.audius.co' && /^\/v1\/tracks\/([A-Za-z0-9]{1,20})\/?$/.exec(link.pathname)?.[1];
  if (audiusId) {
    const canonical = AUDIUS_API+'/'+audiusId;
    const {data:track} = await getJSON(endpoint(canonical,{app_name:'Cute-Partner'}),signal);
    if (!audiusDownloadable(track)) throw Error('这首 Audius 曲目未开放公开下载。');
    await saveAudio(endpoint(canonical+'/download',{app_name:'Cute-Partner'}),target,signal);
    return {title:track.title,source:canonical,page:audiusPage(track.permalink),license:track.license};
  }
  const jamendoId = ['www.jamendo.com','jamendo.com'].includes(link.hostname) && /^\/track\/(\d{1,18})(?:\/[^/]*)?\/?$/.exec(link.pathname)?.[1];
  if (jamendoId) {
    const [track] = await jamendoTracks(settings,{id:jamendoId},signal);
    if (!jamendoDownloadable(track)) throw Error('这首 Jamendo 曲目未开放下载。');
    await saveAudio(track.audiodownload,target,signal);
    return {title:track.name,source:'https://www.jamendo.com/track/'+jamendoId,license:track.license_ccurl};
  }
  return download(source,target,signal);
}

async function searchLocal(folder,query,extensions=LOCAL_EXTENSIONS,include=()=>true) {
  if (!folder) throw Error('请先在音乐渠道设置里选择本地音乐文件夹。');
  if (typeof query!=='string' || query.length>120) throw Error('搜索歌名最多 120 字。');
  let root;
  try { root=await fs.realpath(folder); } catch { throw Error('音乐文件夹不可用，请重新选择。'); }
  const results=[], pending=[{directory:root,depth:0}];
  const words=query.trim().normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean);
  const limit=words.length?35:500;
  let inspected=0;
  while(pending.length && inspected<10000 && results.length<limit) {
    const {directory,depth}=pending.shift();
    const handle=await fs.opendir(directory);
    for await (const entry of handle) {
      if (++inspected>10000 || results.length>=limit) break;
      const file=path.join(directory,entry.name);
      if (entry.isDirectory() && depth<3) pending.push({directory:file,depth:depth+1});
      if (!entry.isFile()) continue;
      const extension=path.extname(entry.name).toLowerCase();
      if (!extensions.includes(extension)) continue;
      const title=path.basename(entry.name,path.extname(entry.name));
      if (!words.every(word=>title.normalize('NFKC').toLowerCase().includes(word))) continue;
      if (!include(title)) continue;
      const id=createHash('sha256').update(file).digest('hex');
      results.push({title:title.slice(0,120),url:'local-song:'+id,downloadable:true,file});
    }
  }
  return {root,results};
}

function inFolder(root,file) {
  const relative=path.relative(root,file);
  return !!relative && !relative.split(path.sep).includes('..') && !path.isAbsolute(relative);
}

function musicPage({source,page,title}) {
  const song=[source,page].find(value=>typeof value==='string'&&/^https:\/\/music\.163\.com\/song\?id=\d{1,18}$/.test(value));
  if(song)return song;
  if(typeof source==='string'&&/^https:\/\/www\.jamendo\.com\/track\/\d{1,18}$/.test(source))return source;
  const audius=typeof page==='string'&&page.startsWith('https://audius.co')&&audiusPage(page.slice('https://audius.co'.length));
  if(audius)return audius;
  if(typeof title!=='string'||!title.trim()||title.length>120)throw Error('歌曲页面不可用。');
  return typeof source==='string'&&source.startsWith(AUDIUS_API+'/')
    ? endpoint('https://audius.co/search',{query:title})
    : 'https://music.163.com/#/search/m/?s='+encodeURIComponent(title)+'&type=1';
}

module.exports = {SOURCES,LOCAL_EXTENSIONS,searchTracks,downloadTrack,searchLocal,inFolder,musicPage,audiusDownloadable,jamendoDownloadable};
