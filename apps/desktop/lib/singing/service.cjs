'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {randomUUID,createHash}=require('node:crypto');
const {SingingService:LegacyService}=require('../singing-service.cjs');
const {SongLibrary,params,atomic,soloHum}=require('./library.cjs');
const {IdleEvents,validate}=require('./idle-events.cjs');
const {SOURCES,LOCAL_EXTENSIONS,searchTracks,downloadTrack,searchLocal,inFolder}=require('./sources.cjs');
const {run}=require('./process.cjs');
const separation=require('./separation.cjs');
const ncm=require('./ncm.cjs');
const netease=require('./netease-client.cjs');
const {readPerformance,recoverSeparated}=require('./performance.cjs');
const WORKER=path.join(__dirname,'../../optional-modules/singing/conversion/worker.py');
const MANIFEST=path.join(__dirname,'../../optional-modules/singing/module.json');
const ffmpeg=process.env.CUTE_PARTNER_FFMPEG||'ffmpeg';
const DEFAULT_MOTION={enabled:null,strength:1};

function validateMotion(value) {
  if(!value||![true,false,null].includes(value.enabled)||!Number.isFinite(value.strength)||value.strength<.25||value.strength>1.5)
    throw Error('唱歌动作强度须为 25%–150%。');
  return {enabled:value.enabled,strength:Math.round(value.strength*100)/100};
}

class SingingService extends LegacyService{
  constructor(options){
    super(options);
    this.book=new SongLibrary(options.root);
    this.settingsFile=path.join(options.root,'module-settings.json');
    this.defaultMusicFolder=options.defaultMusicFolder||path.join(options.root,'local-music');
    this.systemMusicFolder=options.systemMusicFolder||(()=>undefined);
    this.neteaseClient=options.neteaseClient||(()=>false);
    this.neteaseAccount=options.neteaseAccount;
    this.settings=this.validateSettings({enabled:false,allowDownload:true});
    try{const value=JSON.parse(fs.readFileSync(this.settingsFile,'utf8'));this.settings=this.validateSettings(value);}
    catch(error){if(error.code!=='ENOENT')this.settingsError='唱歌模块设置无法读取，原文件已保留。';}
    this.events=new IdleEvents(this.settings.idle);this.drafts=new Map();this.localResults=new Map();this.searchResults=new Map();this.mode='sing';this.progress=null;this.run=options.run||run;
    this.separationRoot=options.separationRoot;
    this.ncmdumpRoot=options.ncmdumpRoot;
    this.coach=options.coach;
    this.reducedMotion=options.reducedMotion||(()=>false);
    this.rounds=new Map();
    this.presetsFile=path.join(options.root,'role-presets.json');
    this.presets=[];
    try {
      const saved=JSON.parse(fs.readFileSync(this.presetsFile,'utf8'));
      if(!Array.isArray(saved)||saved.length>100)throw Error('invalid presets');
      this.presets=saved.map(row=>({...row,params:params(row.params)}));
    } catch(error) {if(error.code!=='ENOENT')this.presetsError='角色预设无法读取，原文件已保留。';}
  }
  list(){return this.book?this.book.list().map(song=>({...song,timeline:this.stems(song.id)?.timeline})):[];}
  find(id){return this.book.find(id);}
  backendInstalled(){try{const manifest=JSON.parse(fs.readFileSync(MANIFEST,'utf8'));return manifest.moduleId==='character-singing'&&manifest.protocolVersion===1&&fs.statSync(WORKER).isFile();}catch{return false;}}
  state(){if(!this.book)return {phase:'idle',songs:[]};let profile;try{profile=this.profile();}catch{}
    return {phase:this.phase,error:this.error||this.settingsError||this.book.error||'',active:this.active,voice:profile?.name,available:this.settings.enabled&&this.backendInstalled()&&!!this.resources()&&!!profile,
      installed:this.backendInstalled()&&!!this.resources(),enabled:this.settings.enabled,settings:this.settings,songs:this.list(),mode:this.mode,title:this.song?.title,progress:this.progress,
      canSwitchPlayback:this.canSwitchPlayback(),processing:!!this.job,motionEnabled:this.settings.motion.enabled??!this.reducedMotion(),
      separationAvailable:!!this.resources()&&separation.available(this.separationRoot),defaultMusicFolder:this.defaultMusicFolder,
      presets:this.presets.filter(row=>row.voiceId===profile?.id),removedSongs:this.book.removed(),
      drafts:[...this.drafts].map(([id,v])=>({id,...v,file:undefined})),suggestion:this.suggestion&&{...this.suggestion,title:this.find(this.suggestion.id).title}};
  }
  configure(value){
    if(this.settingsError)throw Error(this.settingsError);
    if(this.active)throw Error('请先结束播放或练习。');
    const next=this.validateSettings({...this.settings,...value});
    if(next.source!==this.settings.source||next.localFolder!==this.settings.localFolder||next.neteaseFolder!==this.settings.neteaseFolder){
      this.localResults.clear();this.searchResults.clear();
    }
    atomic(this.settingsFile,next);this.settings=next;this.events=new IdleEvents(next.idle);this.clearSuggestion();this.update();return this.state();
  }
  validateSettings(value){
    if(typeof value.enabled!=='boolean'||typeof value.allowDownload!=='boolean')throw Error('模块设置无效。');
    const {source='netease',localFolder='',neteaseFolder='',neteaseVip='unknown',motion=DEFAULT_MOTION}=value;
    const actualSource=source==='jamendo'?'netease':source;
    if(!SOURCES.includes(actualSource)||!['unknown','yes','no'].includes(neteaseVip))throw Error('音乐渠道设置无效。');
    if(![localFolder,neteaseFolder].every(folder=>typeof folder==='string'&&(!folder||path.isAbsolute(folder))))throw Error('音乐文件夹无效。');
    const oldNeteaseFolder=source==='netease'&&!Object.hasOwn(value,'neteaseFolder')?localFolder:'';
    return {enabled:value.enabled,allowDownload:value.allowDownload,idle:validate(value.idle),source:actualSource,
      localFolder:oldNeteaseFolder?'':localFolder,neteaseFolder:neteaseFolder||oldNeteaseFolder,neteaseVip,motion:validateMotion(motion)};
  }
  setEnabled(enabled){return this.configure({...this.settings,enabled});}
  setMotion(value){
    if(this.settingsError)throw Error(this.settingsError);
    const next={...this.settings,motion:validateMotion(value)};
    atomic(this.settingsFile,next);this.settings=next;this.update();return this.state();
  }
  setSource(source){if(!SOURCES.includes(source))throw Error('音乐渠道设置无效。');return this.configure({source});}
  setLocalFolder(folder){return this.configure({localFolder:fs.realpathSync(folder)});}
  setNeteaseFolder(folder){return this.configure({neteaseFolder:fs.realpathSync(folder)});}
  musicFolder(source=this.settings.source){
    if(source==='netease')return this.settings.neteaseFolder||netease.downloadFolder(this.systemMusicFolder());
    const folder=this.settings.localFolder||this.defaultMusicFolder;
    if(!this.settings.localFolder)fs.mkdirSync(folder,{recursive:true});
    return folder;
  }
  async neteaseStatus(){
    const [installed,accountConnected]=await Promise.all([this.neteaseClient(),this.neteaseAccount?.connected()]);
    const membership=accountConnected?await this.neteaseAccount.membership?.():undefined;
    return {installed,accountConnected:!!accountConnected,folder:this.musicFolder('netease'),manual:!!this.settings.neteaseFolder,
      membership:membership||'unknown'};
  }
  async dependencies(){
    const checks=await Promise.allSettled([
      this.run(ffmpeg,['-version'],AbortSignal.timeout(4000)),
      this.run(ncm.executable(this.ncmdumpRoot),['-v'],AbortSignal.timeout(4000)),
    ]);
    return {ffmpeg:checks[0].status==='fulfilled',ncmdump:checks[1].status==='fulfilled',cosyVoice:this.backendInstalled()&&!!this.resources(),separator:separation.available(this.separationRoot)};
  }
  removeSong(id){
    this.requireModule();if(this.active)throw Error('请先结束播放或练习。');
    const row=this.book.remove(id);
    if(this.song?.id===id)this.song=null;
    if(this.suggestion?.id===id)this.clearSuggestion();
    this.update();return {id:row.id};
  }
  restoreSong(id){this.requireModule();if(this.active)throw Error('请先结束播放或练习。');this.book.restore(id);this.update();return {id};}
  markVocalStart(id,seconds){
    this.requireModule();if(this.job)throw Error('请先结束当前生成任务。');
    this.book.markVocalStart(id,seconds);this.update();return {id};
  }
  async searchSongs(query){
    this.requireModule();
    if(typeof query!=='string'||query.length>120)throw Error('搜索歌名最多 120 字。');
    const settings=this.settings;
    const localOnly=settings.source==='local';
    const neteaseFolder=settings.source==='netease'&&this.musicFolder('netease');
    const stillSelected=()=>settings.source===this.settings.source&&settings.localFolder===this.settings.localFolder&&settings.neteaseFolder===this.settings.neteaseFolder;
    const local=async()=>{
      if(!localOnly&&!neteaseFolder)return [];
      const {root,results}=await searchLocal(localOnly?this.musicFolder('local'):neteaseFolder,query);
      if(!stillSelected())return [];
      return results.map(({file,...match})=>{
        this.localResults.set(match.url,{root,file});
        if(this.localResults.size>1000)this.localResults.delete(this.localResults.keys().next().value);
        return {...match,local:true,artists:!localOnly||path.extname(file).toLowerCase()==='.ncm'?'本地网易云下载':''};
      });
    };
    if(localOnly||(!settings.allowDownload&&neteaseFolder)||(settings.source==='netease'&&!query.trim()))return local();
    if(!settings.allowDownload)throw Error('请先在唱歌设置中允许网上下载并保存。');
    const [cached,online]=await Promise.allSettled([local(),searchTracks(settings,query)]);
    if(!stillSelected())return [];
    if(online.status==='fulfilled'){
      const matches=online.value.map(track=>{
        const sameTitle=online.value.filter(row=>row.title.normalize('NFKC').toLowerCase()===track.title.normalize('NFKC').toLowerCase());
        const identify={...track,allowTitleOnly:sameTitle.length===1};
        const files=(cached.value??[]).filter(file=>netease.matchesSong(file.title,identify));
        const localUrl=settings.source==='netease'&&files.length===1?files[0].url:undefined;
        const result={...track,localUrl};
        this.searchResults.set(result.url,{...result,allowTitleOnly:identify.allowTitleOnly});
        if(this.searchResults.size>160)this.searchResults.delete(this.searchResults.keys().next().value);
        return result;
      });
      const linked=new Set(matches.map(track=>track.localUrl).filter(Boolean));
      return [...(cached.value??[]).filter(file=>!linked.has(file.url)),...matches];
    }
    if(cached.value?.length)return cached.value;
    const error=online.reason;
    if(['ENOTFOUND','EAI_AGAIN','ECONNREFUSED','ECONNRESET','ETIMEDOUT'].includes(error.code)||error.name==='TimeoutError'||error.name==='AbortError')throw Error('暂时连不上所选音乐渠道。请检查网络后重试。');
    throw error;
  }
  requireModule(conversion=false){if(!this.settings.enabled)throw Error('请先在唱歌设置中启用模块。');if(conversion&&(!this.backendInstalled()||!this.resources()||!this.profile()))throw Error('演唱需要兼容唱歌组件、本机 CosyVoice3 及已保存的角色音色。');}
  busy(){if(this.active||this.suggestion||!this.canStart())throw Error('请等当前对话、录音、播放或邀请结束，再开始。');}
  canSwitchPlayback(){return !!this.playback&&!this.job&&['playing','paused'].includes(this.phase);}
  checkPlaybackSwitch(replace){
    if(replace===true&&this.canSwitchPlayback()&&!this.suggestion&&this.canStart())return this.playback;
    this.busy();return null;
  }
  launch(phase,task){
    this.error='';this.phase=phase;this.progress=null;const job=this.job=new AbortController();this.update();
    this.preparation=(async()=>{try{await task(job.signal);}catch(error){if(!job.signal.aborted){this.phase='error';this.error=error.message;try{fs.mkdirSync(this.root,{recursive:true});fs.writeFileSync(path.join(this.root,'singing-worker.log'),error.details||error.stack||error.message);}catch{}}}finally{if(this.job===job)this.job=null;this.update();}})();return {started:true};
  }
  downloadSelection(url,openClient){
    this.requireModule();
    const track=this.searchResults.get(url);
    if(track?.localUrl)return this.ingest({url:track.localUrl},track);
    if(track?.restriction!=='vip')return this.ingest({url});
    if(this.active||this.suggestion)throw Error('已有歌曲正在处理、播放或等待确认。');
    if(!this.settings.allowDownload)throw Error('网上下载已关闭。');
    return this.launch('downloading',async signal=>{
      if(await this.neteaseAccount?.connected()){
        const temp=this.stagingFolder(),file=path.join(temp,'source.audio');
        await this.neteaseAccount.download(track,file,AbortSignal.any([signal,AbortSignal.timeout(180000)]));
        await this.saveImported(file,temp,{title:track.title,source:url},signal);
        return;
      }
      if(!openClient)throw Error('请先在唱歌页的 i 中登录网易云，再下载需账号权限的曲目。');
      if(!await this.neteaseClient())throw Error('未检测到网易云音乐客户端。可用曲目右侧的 i 打开网页。');
      if(this.settings.neteaseVip==='no')throw Error('当前标记为无 VIP。请在网易云确认会员状态后再下载。');
      const folder=this.musicFolder('netease');
      if(!folder)throw Error('未找到网易云下载目录。请先点「选择文件夹」指定目录。');
      const initial=await netease.matchingFiles(folder,track);
      signal.throwIfAborted();
      this.phase='waiting-download';this.update();
      await openClient(url);
      const file=await netease.waitForDownload(folder,track,initial,signal);
      signal.throwIfAborted();
      this.phase='importing';this.update();
      const temp=this.stagingFolder();
      const source=await this.localAudio(file.file,temp,signal);
      await this.saveImported(source,temp,{title:track.title,source:url},signal);
    });
  }
  stagingFolder(){
    const temp=path.join(this.root,'staging',randomUUID());
    fs.mkdirSync(temp,{recursive:true});
    return temp;
  }
  async localAudio(file,temp,signal){
    const extension=path.extname(file).toLowerCase(),info=fs.statSync(file);
    if(!LOCAL_EXTENSIONS.includes(extension)||!info.isFile()||info.size>80*1024*1024)throw Error('请选择 80 MB 以内的音频文件。');
    if(extension==='.ncm')return ncm.convert(file,temp,ncm.executable(this.ncmdumpRoot),this.run,signal);
    const target=path.join(temp,'source.audio');
    fs.copyFileSync(file,target,fs.constants.COPYFILE_EXCL);
    return target;
  }
  async saveImported(file,temp,meta,signal){
    const normalized=path.join(temp,'original.wav');
    await this.run(ffmpeg,['-v','error','-n','-i',file,'-vn','-t','601','-ar','24000','-ac','2','-c:a','pcm_s16le',normalized],signal);
    const wave=this.readWave(normalized);
    if(wave.seconds>600)throw Error('第一版最多支持十分钟歌曲。');
    signal.throwIfAborted();
    const row=this.book.add(meta.title,meta.source,meta.license,meta.page);
    fs.mkdirSync(this.book.directory(row.id),{recursive:true});
    fs.copyFileSync(file,path.join(this.book.directory(row.id),'original-source.audio'),fs.constants.COPYFILE_EXCL);
    fs.renameSync(normalized,this.book.original(row.id));
    row.seconds=wave.seconds;this.book.save();this.phase='ready';
  }
  ingest(input,track){
    this.requireModule();if(this.active||this.suggestion)throw Error('已有歌曲正在处理、播放或等待确认。');
    if(input.url&&(typeof input.url!=='string'||input.url.length>2048))throw Error('歌曲链接过长。');
    const localKey=input.url?.startsWith('local-song:')?input.url:null;
    const localMatch=localKey&&this.localResults.get(localKey);
    if(localKey&&!localMatch)throw Error('本地搜索结果已失效，请重新搜索。');
    if(input.url&&!localKey&&!this.settings.allowDownload)throw Error('网上下载已关闭。');
    const settings=this.settings;
    return this.launch(input.url&&!localKey?'downloading':'importing',async signal=>{
      const temp=this.stagingFolder();
      let sourceFile=path.join(temp,'source.audio'),meta;
      if(input.url&&!localKey){
        try { meta=await downloadTrack(settings,input.url,sourceFile,AbortSignal.any([signal,AbortSignal.timeout(180000)])); }
        catch(error) {
          if(!signal.aborted&&['AbortError','TimeoutError'].includes(error.name))throw Error('歌曲下载超时，请重试或换一个音乐渠道。');
          throw error;
        }
      }else{
        const file=localMatch?fs.realpathSync(localMatch.file):input.file;
        if(localMatch&&!inFolder(localMatch.root,file))throw Error('歌曲文件已移出所选音乐文件夹。');
        sourceFile=await this.localAudio(file,temp,signal);
        meta=track?{title:track.title,source:track.url,page:track.page}:
          {title:path.basename(file,path.extname(file)).slice(0,120),source:localKey||'local'};
      }
      await this.saveImported(sourceFile,temp,meta,signal);
    });
  }
  readWave(file){
    const size=fs.statSync(file).size;if(size<44||size>600*48000*4+1024)throw Error('音频大小不合要求。');const bytes=fs.readFileSync(file);
    if(bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WAVE')throw Error('音频格式无效。');
    let format,data;for(let offset=12;offset+8<=bytes.length;){const length=bytes.readUInt32LE(offset+4);if(offset+8+length>bytes.length)throw Error('音频文件不完整。');const tag=bytes.toString('ascii',offset,offset+4);if(tag==='fmt '&&length>=16)format={encoding:bytes.readUInt16LE(offset+8),channels:bytes.readUInt16LE(offset+10),rate:bytes.readUInt32LE(offset+12),bits:bytes.readUInt16LE(offset+22)};if(tag==='data')data=length;offset+=8+length+(length%2);}
    if(!format||!data||format.encoding!==1||![1,2].includes(format.channels)||format.bits!==16||format.rate<16000||format.rate>48000)throw Error('仅支持 16 位 PCM WAV。');
    return {bytes,seconds:data/(format.rate*format.channels*2)};
  }
  playFile(file,mode,volume=.65,seconds,offset=0,details,{song=this.song,previous=null}={}){
    const wave=this.readWave(file);
    const duration=Math.min(seconds??wave.seconds,wave.seconds-offset);
    if(duration<=0)throw Error('该版本不包含选中片段。');
    const sourceStart=details?.segment?.start??0;
    let performance=mode==='original'?null:readPerformance(file);
    if(!performance&&details?.params.separate&&!soloHum(details.params)&&song){
      const backing=this.stems(song.id)?.backing;
      if(backing)performance=recoverSeparated(wave.bytes,backing,sourceStart,details.params.backingGain??1);
    }
    const vocalStart=Number.isFinite(song?.vocalStart)?Math.max(0,song.vocalStart-sourceStart):0;
    if(previous)this.emit('audio',{action:'stop',id:previous.id});
    this.song=song;
    const fullSinging=mode==='sing'&&!details?.preview&&offset===0&&seconds===undefined;
    this.error='';this.progress=null;this.mode=mode;this.playback={id:randomUUID(),seconds:duration,fullSinging};this.phase='starting';this.armTimer(10,'播放器没有确认开始。');
    this.emit('audio',{action:'play',id:this.playback.id,bytes:new Uint8Array(wave.bytes),volume,maxSeconds:duration,offset,mouth:mode==='sing',performance,vocalStart,soloFallback:mode==='hum'&&(!details?.params.separate||soloHum(details.params))});
  }
  player(event){
    const smile=event?.type==='ended' && event.id===this.playback?.id && this.playback.fullSinging && ['playing','pausing'].includes(this.phase);
    const accepted=super.player(event);
    if(accepted&&smile)this.emit('audio',{action:'smile'});
    return accepted;
  }
  stems(id){return separation.cached(this.book.directory(id));}
  original(id){const stereo=this.stems(id)?.original;return stereo&&fs.existsSync(stereo)?stereo:this.book.original(id);}
  segment(song,selection,forTraining=false){
    const {start,seconds}=selection||{};
    const min=forTraining?Math.min(3,song.seconds):.05;
    if(!Number.isFinite(start)||start<0||start>=song.seconds||!Number.isFinite(seconds)||seconds+.005<min||start+seconds>song.seconds+.01||(forTraining&&seconds>20.01))
      throw Error(forTraining?'请在歌曲时间线上选取 3–20 秒。':'请在歌曲时间线上选取有效片段。');
    return {start,seconds:Math.min(seconds,song.seconds-start)};
  }
  async ensureSeparation(id,signal){
    const cached=this.stems(id);
    if(cached)return cached;
    const directory=this.book.directory(id),raw=path.join(directory,'original-source.audio');
    this.phase='separating';this.progress=null;this.update();
    return separation.separate({directory,source:fs.existsSync(raw)?raw:this.book.original(id),root:this.separationRoot,
      python:this.resources().python,ffmpeg,run:this.run,signal});
  }
  analyze(id){
    this.requireModule();this.busy();this.song=this.find(id);
    if(!this.resources())throw Error('本机音频环境未就绪。');
    return this.launch('separating',async signal=>{
      try {await this.prepareGpu();signal.throwIfAborted();await this.ensureSeparation(id,signal);signal.throwIfAborted();this.phase='ready';}
      finally {this.releaseGpu();}
    });
  }
  compare(id,selection,{draftId,versionId,replace}={}){
    this.requireModule();const previous=this.checkPlaybackSwitch(replace);
    const song=this.find(id),range=this.segment(song,selection);
    let audio=this.original(id),mode='original',offset=range.start,details;
    if(draftId){
      const draft=this.drafts.get(draftId);
      if(!draft||draft.songId!==id)throw Error('试听稿不属于这首歌。');
      if(draft.segment){
        const within=range.start>=draft.segment.start-.01 && range.start+range.seconds<=draft.segment.start+draft.segment.seconds+.02;
        if(!within)throw Error('试听稿未覆盖当前选段。请用相同参数生成这个片段，或选择整首稿。');
        offset=Math.max(0,range.start-draft.segment.start);
      }
      audio=draft.file;mode=draft.params.kind;details=draft;
    }else if(versionId){
      audio=this.book.audio(id,versionId);details=song.versions.find(row=>row.id===versionId);mode=details.params.kind;
    }
    this.playFile(audio,mode,.65,range.seconds,offset,details,{previous,song});this.update();
  }
  playVersion(id,draftId,versionId,replace){
    this.requireModule();const previous=this.checkPlaybackSwitch(replace),song=this.find(id);
    const version=draftId?this.drafts.get(draftId):song.versions.find(entry=>entry.id===versionId);
    if(!version||(draftId&&version.songId!==id))throw Error('请选中这首歌的一份试听稿或已保存版本。');
    const file=draftId?version.file:this.book.audio(id,version.id);
    this.playFile(file,version.params.kind,.65,undefined,0,version,{previous,song});this.update();
  }
  start(id,mode='sing',options={}){
    this.requireModule(mode!=='original');if(!['sing','hum','original'].includes(mode))throw Error('播放方式无效。');
    // Approval consumes only the current suggestion; a failed start cannot grant future playback.
    this.clearSuggestion();this.busy();this.song=this.find(id);this.mode=mode;
    if(mode==='original'){this.playFile(this.original(id),mode);this.update();return;}
    const version=this.currentVersion(id,mode);if(version){this.playFile(this.book.audio(id,version.id),mode,mode==='hum'?.16:.65,options.maxSeconds,0,version);this.update();return;}
    const separate=mode==='sing'&&separation.available(this.separationRoot);
    return this.train(id,{...params(),kind:mode,separate,backingGain:separate ? .65 : 1},null,true);
  }
  train(id,input,preview=null,playAfter=false,target=input?.kind??'sing'){
    if(!['sing','hum','both'].includes(target))throw Error('请选择生成类型。');
    this.requireModule(true);this.busy();const song=this.find(id),parameters=params(input),profile=this.profile();
    const segment=preview?this.segment(song,preview,true):null;
    this.song=song;this.mode=parameters.kind;
    if(target!=='both')return this.launch('practicing',signal=>this.renderSong(song,{...parameters,kind:target},segment,profile,signal,{playAfter}));
    return this.launch('practicing',async signal=>{
      const group=randomUUID(),drafts=[];
      for(const kind of ['sing','hum']){
        this.mode=kind;
        drafts.push(await this.renderSong(song,{...parameters,kind},segment,profile,signal,{defer:true}));
      }
      signal.throwIfAborted();
      if(drafts[0].voiceHash!==drafts[1].voiceHash)throw Error('制作时角色音色发生变化，请重新生成。');
      for(const draft of drafts)this.drafts.set(randomUUID(),{...draft,group});
      this.phase='ready';
    });
  }
  async renderSong(song,parameters,preview,profile,signal,{playAfter=false,reason,feedback,saveHum=false,defer=false}={}){
        const id=song.id;
        if(parameters.kind==='hum')parameters={...parameters,separate:true,backingGain:0};
        const humming=soloHum(parameters);
      let gpu=false;try{
        gpu=true;await this.prepareGpu();signal.throwIfAborted();
        const stems=parameters.separate?await this.ensureSeparation(id,signal):null;
        signal.throwIfAborted();this.phase=saveHum?'saving-hum':'practicing';this.progress=null;this.update();
        const output=path.join(this.book.directory(id),'drafts',randomUUID()+'.wav');fs.mkdirSync(path.dirname(output),{recursive:true});
        const config={source:stems?.vocal||this.book.original(id),backing:humming?undefined:stems?.backing,isolated:humming||!!stems,original:stems&&!humming?this.original(id):undefined,vocalStart:song.vocalStart,output,params:parameters,preview,runtime:this.resources().directory,profile:profile.id,profileRoot:path.dirname(profile.directory)};
        const configFile=output+'.json';fs.writeFileSync(configFile,JSON.stringify(config));
        await this.run(this.resources().python,['-B','-u',WORKER,'--config',configFile],signal,value=>{this.progress=value;this.update();});signal.throwIfAborted();
        const wave=this.readWave(output),draftId=randomUUID();
        const draft={songId:id,file:output,params:parameters,voice:profile.name,voiceId:profile.id,voiceHash:createHash('sha256').update(fs.readFileSync(path.join(profile.directory,'prompt.pt'))).digest('hex'),seconds:wave.seconds,preview:!!preview,segment:preview,reason,createdAt:new Date().toISOString()};
        if(saveHum||defer)return draft;
        this.drafts.set(draftId,draft);this.phase='ready';
        if(reason){const history=this.rounds.get(id)||[];this.rounds.set(id,[...history.slice(-7),{params:parameters,segment:preview,reason,feedback}]);}
        if(playAfter&&this.canStart()){this.playFile(output,parameters.kind,parameters.kind==='hum'?.16:.65,undefined,0,draft);}
      }finally{if(gpu)this.releaseGpu();}
  }
  tryWithAI(id,input,selection,feedback='',draftId){
    this.requireModule(true);this.busy();
    if(!this.coach)throw Error('当前宿主没有配置 AI 试唱。');
    if(typeof feedback!=='string'||feedback.length>600)throw Error('反馈最多 600 字。');
    const song=this.find(id),segment=this.segment(song,selection,true),profile=this.profile();
    const reference=draftId?this.candidate(id,draftId):null;
    if(draftId&&(!reference||reference.voiceId!==profile.id))throw Error('请先选中当前音色为这首歌生成的版本。');
    const previous=params(reference?.params||input),history=(this.rounds.get(id)||[]).slice(-4);
    this.song=song;
    return this.launch('coaching',async signal=>{
      const proposal=await this.coach({previous,history,feedback:feedback.trim(),segment,signal});
      signal.throwIfAborted();
      await this.renderSong(song,params(proposal.params),segment,profile,signal,{reason:proposal.reason,feedback:feedback.trim()});
    });
  }
  candidate(songId,id){
    const draft=this.drafts.get(id);
    return draft?.songId===songId?draft:this.find(songId).versions.find(row=>row.id===id);
  }
  savePreset(name,draftId,songId){
    this.requireModule();
    if(this.presetsError)throw Error(this.presetsError);
    if(typeof name!=='string'||!name.trim()||name.length>48||this.presets.length>=100)throw Error('请输入 1–48 字的预设名称，最多可保存 100 个。');
    const draft=songId?this.candidate(songId,draftId):this.drafts.get(draftId),profile=this.profile();
    if(!draft||draft.voiceId!==profile?.id)throw Error('请选择当前角色音色生成的版本。');
    const preset={id:randomUUID(),name:name.trim(),voiceId:draft.voiceId,params:draft.params};
    const next=[preset,...this.presets];atomic(this.presetsFile,next);this.presets=next;this.update();return preset;
  }
  saveDraft(id){
    this.requireModule();if(this.active)throw Error('请先停止试听。');
    const draft=this.drafts.get(id);
    if(!draft||draft.preview)throw Error('请先生成整首试听稿，再保存为最新版本。');
    if(draft.group){
      const pair=[...this.drafts].filter(([,version])=>version.group===draft.group&&version.songId===draft.songId);
      const saved=this.book.publishVersions(draft.songId,pair.map(([,version])=>version));
      for(const [draftId] of pair)this.drafts.delete(draftId);
      this.update();
      return saved[pair.findIndex(([draftId])=>draftId===id)];
    }
    if(soloHum(draft.params)){
      const result=this.book.publish(draft.songId,draft);
      this.drafts.delete(id);this.update();return result;
    }
    this.requireModule(true);
    const song=this.find(draft.songId),profile=this.profile();
    const voiceHash=createHash('sha256').update(fs.readFileSync(path.join(profile.directory,'prompt.pt'))).digest('hex');
    if(draft.voiceId!==profile.id||draft.voiceHash!==voiceHash)throw Error('请切回生成整首试听稿时使用的音色，或重新生成。');
    this.song=song;
    return this.launch('saving-hum',async signal=>{
      const hum=await this.renderSong(song,{...draft.params,kind:'hum'},null,profile,signal,{saveHum:true});
      signal.throwIfAborted();
      if(hum.voiceHash!==draft.voiceHash)throw Error('制作哼唱时角色音色发生变化，请重新生成。');
      this.book.publishVersions(song.id,draft.params.kind==='sing'?[draft,hum]:[hum]);
      this.drafts.delete(id);
      this.phase='ready';
    });
  }
  previewDraft(id){const draft=this.drafts.get(id);if(!draft)throw Error('试听稿不存在。');this.playVersion(draft.songId,id);}
  currentVersion(id,kind){const profile=this.profile();if(!profile)return null;const hash=createHash('sha256').update(fs.readFileSync(path.join(profile.directory,'prompt.pt'))).digest('hex');return this.find(id).versions.find(v=>v.params.kind===kind&&(kind!=='hum'||soloHum(v.params))&&v.voiceId===profile.id&&v.voiceHash===hash);}
  request(lease,input){
    this.requireModule();if(input.operation==='catalog')return {songs:this.list(),available:this.state().available,download:this.settings.allowDownload||this.settings.source==='local'||(this.settings.source==='netease'&&!!this.musicFolder('netease')),source:this.settings.source};
    if(input.operation==='search')return this.searchSongs(input.query);
    if(input.operation==='download'){
      return this.downloadSelection(input.url);
    }
    if(input.operation!=='request'||!['sing','original'].includes(input.mode||'sing'))throw Error('点歌操作无效。');
    if(this.active||this.suggestion)throw Error('已有歌曲正在处理、播放或等待确认。');this.find(input.id);this.suggestion={id:input.id,token:randomUUID(),mode:input.mode||'sing',turn:lease.turnId,expires:Date.now()+300000,origin:'chat'};this.update();
    return {status:'awaiting-user',message:'等待用户确认；尚未播放。'};
  }
  tick(){
    if(this.suggestion){if(Date.now()>=this.suggestion.expires)this.clearSuggestion();else if(!this.suggestion.notified&&this.canStart()&&!this.active){this.suggestion.notified=true;this.update();}return;}
    const event=this.events.tick({idle:this.canStart()&&!this.active,available:this.state().available,hour:new Date().getHours()});if(!event)return;
    const songs=this.list().filter(song=>this.currentVersion(song.id,event==='hum'?'hum':'sing'));if(!songs.length)return;
    const song=songs[Math.floor(Math.random()*songs.length)];
    if(event==='hum'){try{this.start(song.id,'hum',{maxSeconds:20});}catch(error){this.error=error.message;this.update();}}
    else{this.suggestion={id:song.id,token:randomUUID(),mode:'sing',origin:'idle',expires:Date.now()+120000};this.update();}
  }
}
module.exports={SingingService};
