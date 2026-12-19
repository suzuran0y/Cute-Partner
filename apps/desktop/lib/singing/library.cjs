'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const DEFAULT_PARAMS = { pitch:0, guidance:.7, gain:.85, backingGain:1, seed:42, kind:'sing', separate:false };
const soloHum = parameters => parameters?.kind==='hum' && parameters.separate && parameters.backingGain===0;
function params(input = {}) {
  const value = { ...DEFAULT_PARAMS, ...input };
  for (const [key, min, max] of [['pitch',-6,6],['guidance',0,1.5],['gain',.1,2.5],['backingGain',0,1],['seed',0,2147483647]]) {
    if (typeof value[key] !== 'number' || !Number.isFinite(value[key]) || value[key] < min || value[key] > max) throw Error('演唱参数超出范围：' + key);
  }
  if (!Number.isInteger(value.seed) || !['sing','hum'].includes(value.kind)) throw Error('演唱类型或随机种子无效。');
  if (typeof value.separate !== 'boolean') throw Error('人声分离开关无效。');
  return Object.fromEntries(Object.keys(DEFAULT_PARAMS).map(key => [key,value[key]]));
}
function atomic(file, value) { fs.mkdirSync(path.dirname(file), {recursive:true}); fs.writeFileSync(file + '.tmp', JSON.stringify(value,null,2)); fs.renameSync(file+'.tmp',file); }
class SongLibrary {
  constructor(root) {
    this.root = root; this.file = path.join(root,'library-v1.json'); this.songs = [];
    try {
      const value = JSON.parse(fs.readFileSync(this.file,'utf8'));
      if (value.version !== 1 || !Array.isArray(value.songs) || value.songs.length > 500) throw Error('格式不兼容');
      for (const row of value.songs) {
        if (!/^[a-f0-9-]{36}$/.test(row.id) || typeof row.title !== 'string' || row.title.length > 120 || !Array.isArray(row.versions)) throw Error('歌曲记录无效');
        for (const v of row.versions) { if (!/^[a-f0-9-]{36}$/.test(v.id)) throw Error('版本无效'); params(v.params); }
      }
      this.songs = value.songs;
    } catch(error) { if (error.code !== 'ENOENT') this.error = '曲库无法读取，原文件已保留：' + error.message; }
  }
  save() { if(this.error) throw Error(this.error); atomic(this.file,{version:1,songs:this.songs}); }
  add(title, source, license, page) {
    if (this.error) throw Error(this.error);
    if(typeof title !== 'string' || !title.trim() || title.length > 120 || /[\x00-\x1f]/.test(title) || this.songs.length >= 500) throw Error('歌名无效或曲库已满。');
    const row = { id:randomUUID(),title:title.trim(),source,versions:[],createdAt:new Date().toISOString() };
    if(typeof license==='string'&&license.trim())row.license=license.trim().slice(0,240);
    if(typeof page==='string')row.page=page;
    this.songs.push(row); this.save(); return row;
  }
  find(id) { const row=this.songs.find(row=>row.id===id&&!row.deletedAt); if(!row)throw Error('歌曲不在曲库中。'); return row; }
  removed() { return this.songs.filter(row=>row.deletedAt).map(({id,title,deletedAt})=>({id,title,deletedAt})); }
  edit(row,key,value) {
    const previous=row[key];
    if(value===undefined)delete row[key];else row[key]=value;
    try {this.save();} catch(error) {
      if(previous===undefined)delete row[key];else row[key]=previous;
      throw error;
    }
  }
  remove(id) { const row=this.find(id);this.edit(row,'deletedAt',new Date().toISOString());return row; }
  restore(id) {
    const row=this.songs.find(row=>row.id===id&&row.deletedAt);
    if(!row)throw Error('在已删除列表中找不到这首歌。');
    this.edit(row,'deletedAt',undefined);
    return row;
  }
  markVocalStart(id,seconds) {
    const song=this.find(id);
    if(seconds!==null&&(!Number.isFinite(seconds)||seconds<0||seconds>=song.seconds))throw Error('人声起点须在歌曲时长内。');
    const rounded=seconds===null?undefined:Math.min(Math.round(seconds*100),Math.ceil(song.seconds*100)-1)/100;
    this.edit(song,'vocalStart',rounded);
  }
  directory(id) { this.find(id); return path.join(this.root,'songs',id); }
  original(id) { return path.join(this.directory(id),'original.wav'); }
  version(id, kind='sing') { return this.find(id).versions.find(v=>v.params.kind===kind); }
  audio(id, version) { if(!this.find(id).versions.some(v=>v.id===version))throw Error('演唱版本不存在。'); return path.join(this.directory(id),'versions',version+'.wav'); }
  publish(id, draft) {
    return this.publishVersions(id,[draft])[0];
  }
  publishVersions(id, drafts) {
    if(this.error)throw Error(this.error);
    const row=this.find(id), createdAt=new Date().toISOString();
    const versions=drafts.map(draft=>({id:randomUUID(),params:params(draft.params),voice:draft.voice,voiceId:draft.voiceId,voiceHash:draft.voiceHash,seconds:draft.seconds,createdAt}));
    const directory=path.join(this.directory(id),'versions');fs.mkdirSync(directory,{recursive:true});
    for(const [index,draft] of drafts.entries()){
      const target=path.join(directory,versions[index].id+'.wav');
      fs.copyFileSync(draft.file,target,fs.constants.COPYFILE_EXCL);
      if(fs.existsSync(draft.file+'.performance.json'))fs.copyFileSync(draft.file+'.performance.json',target+'.performance.json',fs.constants.COPYFILE_EXCL);
    }
    this.edit(row,'versions',[...versions,...row.versions]);
    return versions;
  }
  list() { return this.songs.filter(row=>!row.deletedAt).map(row=>({...row,originalReady:fs.existsSync(this.original(row.id)),latest:this.version(row.id),hum:row.versions.find(version=>soloHum(version.params))})); }
}
module.exports={SongLibrary,params,DEFAULT_PARAMS,atomic,soloHum};
