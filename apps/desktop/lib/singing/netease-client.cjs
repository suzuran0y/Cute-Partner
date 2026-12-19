'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {setTimeout:delay}=require('node:timers/promises');
const {searchLocal}=require('./sources.cjs');
const {saveAudio}=require('./download.cjs');

async function membershipWithAccount(fetch){
  const endpoints=['/api/music-vip-membership/front/vip/info','/api/nuser/account/get'];
  const requests=await Promise.allSettled(endpoints.map(async endpoint=>{
    const res=await fetch('https://music.163.com'+endpoint,{
      credentials:'include',redirect:'error',signal:AbortSignal.timeout(4000)
    });
    return res.ok?res.json():null;
  }));
  const membership=requests[0].value;
  if(membership?.code===200){
    const info=membership.data;
    const plans=['associator','musicPackage'].map(key=>info?.[key]).filter(Boolean);
    const expires=plans.map(plan=>plan.expireTime).filter(Number.isFinite);
    if(typeof info?.isVip==='boolean')return info.isVip?'yes':'no';
    if(expires.some(time=>time>Date.now()))return 'yes';
    if(plans.length&&expires.length===plans.length)return 'no';
  }
  const account=requests[1].value;
  if(account?.code===200&&(account.profile||account.account)){
    const type=account.profile?.vipType??account.account?.vipType;
    if(Number.isInteger(type)&&type>=0)return type>0?'yes':'no';
  }
  return 'unknown';
}

async function downloadWithAccount(fetch,track,target,signal){
  const id=/^https:\/\/music\.163\.com\/song\?id=(\d{1,18})$/.exec(track.url)?.[1];
  if(!id)throw Error('网易云单曲地址无效。');
  const endpoint='https://music.163.com/api/song/enhance/download/url/v1?id='+id+'&level=standard&immerseType=c51';
  const response=await fetch(endpoint,{credentials:'include',redirect:'error',signal});
  if(!response.ok)throw Error('网易云下载接口暂不可用（HTTP '+response.status+'）。');
  const result=await response.json(),audio=Array.isArray(result.data)?result.data[0]:result.data;
  if(result.code===301)throw Error('网易云登录已过期，请在唱歌页的 i 中重新登录。');
  if(result.code!==200||audio?.code!==200||String(audio.id)!==id||typeof audio.url!=='string'||!audio.url||audio.freeTrialInfo)
    throw Error('网易云未向当前账号提供这首歌的完整下载。');
  const media=new URL(audio.url);
  if(!/^(?:[a-z0-9-]+\.)*music\.126\.net$/.test(media.hostname))
    throw Error('网易云返回了无法识别的下载地址。');
  if(media.protocol==='http:')media.protocol='https:';
  await saveAudio(media.href,target,signal);
}

function downloadFolder(musicFolder) {
  if(!musicFolder)return '';
  const candidates=[
    path.join(musicFolder,'Netease','CloudMusic'),
    path.join(musicFolder,'CloudMusic'),
    path.join(musicFolder,'网易云音乐'),
    path.join(path.parse(musicFolder).root,'CloudMusic'),
  ];
  return candidates.find(folder=>{
    try{return fs.statSync(folder).isDirectory();}catch{return false;}
  })||'';
}

const normalized=value=>value.normalize('NFKC').trim().toLowerCase();
function matchesSong(filename,track){
  const name=normalized(filename),title=normalized(track.title);
  const artists=(track.artists||'').split(/\s*\/\s*/).map(normalized).filter(Boolean);
  if(name===title)return track.allowTitleOnly!==false;
  const parts=name.split(/\s+[-–—]\s+/);
  for(let index=1;index<parts.length;index++){
    const first=parts.slice(0,index).join(' - '),second=parts.slice(index).join(' - ');
    const artist=first===title?second:second===title?first:'';
    if(artist.split(/[、&,，;；]/).map(normalized).some(value=>artists.includes(value)))return true;
  }
  return false;
}

async function matchingFiles(folder,track){
  const {results}=await searchLocal(folder,'',undefined,title=>matchesSong(title,track));
  return results;
}

async function waitForDownload(folder,track,initial,signal){
  const timeout=AbortSignal.timeout(180000);
  const waiting=AbortSignal.any([signal,timeout]);
  let last;
  while(!waiting.aborted){
    const files=await matchingFiles(folder,track);
    const fresh=files.filter(row=>!initial.some(previous=>previous.file===row.file));
    if(fresh.length===1){
      try{
        const {size,mtimeMs}=fs.statSync(fresh[0].file);
        if(size>0&&last?.file===fresh[0].file&&last.size===size&&last.mtimeMs===mtimeMs)return fresh[0];
        last={file:fresh[0].file,size,mtimeMs};
      }catch{last=null;}
    }else last=null;
    try{await delay(1200,undefined,{signal:waiting});}catch(error){if(!waiting.aborted)throw error;}
  }
  signal.throwIfAborted();
  throw Error('还没有找到这首歌的下载文件。请在网易云确认下载和目录，完成后可重新搜索入库。');
}

module.exports={downloadFolder,matchingFiles,matchesSong,waitForDownload,downloadWithAccount,membershipWithAccount};
