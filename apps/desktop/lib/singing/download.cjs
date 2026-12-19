'use strict';
const fs=require('node:fs/promises');
const dns=require('node:dns/promises');
const {isIP,BlockList}=require('node:net');
const https=require('node:https');
const {neteaseId}=require('../singing-service.cjs');
const blockedIPv4 = new BlockList();
const blockedIPv6 = new BlockList();
for (const [ip,prefix] of [['0.0.0.0',8],['10.0.0.0',8],['100.64.0.0',10],['127.0.0.0',8],['169.254.0.0',16],['172.16.0.0',12],['192.168.0.0',16],['224.0.0.0',4],['240.0.0.0',4]]) blockedIPv4.addSubnet(ip,prefix,'ipv4');
// Node treats IPv4 addresses as mapped IPv6 when matching a shared BlockList.
for (const [ip,prefix] of [['::',96],['fc00::',7],['fe80::',10],['ff00::',8],['::ffff:0:0',96]]) blockedIPv6.addSubnet(ip,prefix,'ipv6');
function isPublicAddress({address,family}) {
  if (family === 4 && isIP(address) === 4) return !blockedIPv4.check(address,'ipv4');
  return family === 6 && isIP(address) === 6 && !blockedIPv6.check(address,'ipv6');
}
function url(value){const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||(u.port&&u.port!=='443'))throw Error('请提供 HTTPS 音频或网易云单曲链接。');return u;}
async function request(value,signal,max=80*1024*1024,redirects=5){
  const u=url(value),host=u.hostname.replace(/^\[|\]$/g,'');
  const records=isIP(host)?[{address:host,family:isIP(host)}]:await dns.lookup(host,{all:true});
  if(!records.length||!records.every(isPublicAddress))throw Error('下载地址必须是公网地址。');
  const headers={'User-Agent':'Cute-Partner/1.0'};
  if(u.hostname==='music.163.com'||u.hostname.endsWith('.music.126.net'))headers.Referer='https://music.163.com/';
  return new Promise((resolve,reject)=>{
    const req=https.get(u,{signal,lookup:(_host,opts,cb)=>opts.all?cb(null,records):cb(null,records[0].address,records[0].family),headers},res=>{
      if([301,302,303,307,308].includes(res.statusCode)){
        res.resume();
        if(!redirects)return reject(Error('下载重定向过多。'));
        try {
          if(!res.headers.location)throw Error('歌曲源返回了无效的跳转。');
          const next = new URL(res.headers.location,u);
          if(next.hostname === 'music.163.com' && next.pathname === '/404') throw Error('网易云没有提供此曲目的公开音频，请选择其他版本或导入本地文件。');
          if(u.hostname === 'music.163.com' && next.protocol === 'http:' && /^m\d+\.music\.126\.net$/.test(next.hostname)) next.protocol = 'https:';
          return request(next.href,signal,max,redirects-1).then(resolve,reject);
        } catch(error) { return reject(error); }
      }
      if(res.statusCode!==200){res.resume();return reject(Error('歌曲源暂不可下载（HTTP '+res.statusCode+'）。'));}
      if(Number(res.headers['content-length'])>max){res.destroy();return reject(Error('歌曲文件过大。'));}
      const chunks=[];let size=0;res.on('data',chunk=>{size+=chunk.length;if(size>max)res.destroy(Error('歌曲文件过大。'));else chunks.push(chunk);});res.on('error',reject);res.on('end',()=>resolve(Buffer.concat(chunks)));
    });req.setTimeout(30000,()=>req.destroy(Error('下载连接超时。')));req.on('error',reject);
  });
}
async function download(source,target,signal){
  const id=neteaseId(source);let title,link=source;
  if(id){
    const detail=JSON.parse((await request('https://music.163.com/api/song/detail/?ids=['+id+']',signal,2*1024*1024)).toString('utf8'));
    const track=detail.songs?.[0];
    title=track?.name;
    if(!title)throw Error('网易云单曲不存在或暂不可用。');
    if(track.fee===1)throw Error('这首歌需要网易云 VIP，请在网易云打开原曲，或导入你已有的音频文件。');
    // Public playback endpoint only. No account cookies, paid-content bypass or private APIs.
    link='https://music.163.com/song/media/outer/url?id='+id+'.mp3';
  }
  await saveAudio(link,target,signal);
  return {title:title||decodeURIComponent(new URL(source).pathname.split('/').pop()||'网上歌曲').slice(0,100),source:id?'https://music.163.com/song?id='+id:source};
}
async function saveAudio(link,target,signal){
  const bytes=await request(link,signal);
  if(bytes.length<1024||/^\s*[<{]/.test(bytes.subarray(0,100).toString('utf8')))throw Error('未取得可下载的音频，请选择其他版本或导入本地文件。');
  await fs.writeFile(target,bytes,{flag:'wx'});
}
async function getJSON(link,signal){
  return JSON.parse((await request(link,signal,2*1024*1024)).toString('utf8'));
}
async function search(query,signal=AbortSignal.timeout(30000)){
  if(typeof query!=='string'||!query.trim()||query.length>120)throw Error('搜索歌名须为 1–120 字。');
  const data=JSON.parse((await request('https://music.163.com/api/search/get/web?s='+encodeURIComponent(query.trim())+'&type=1&limit=10&offset=0',signal,2*1024*1024)).toString('utf8'));
  if(data.code!==200)throw Error('网易云搜索暂不可用。');
  return (data.result?.songs||[]).filter(song=>Number.isSafeInteger(song.id) && song.id>0 && typeof song.name==='string').map(song=>({title:song.name,artists:(song.artists||[]).map(a=>a.name).join(' / '),album:song.album?.name||'',url:'https://music.163.com/song?id='+song.id,...(song.fee===1?{downloadable:false,restriction:'vip'}:{})}));
}
module.exports={download,url,search,isPublicAddress,getJSON,saveAudio};
