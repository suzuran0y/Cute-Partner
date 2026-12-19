'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {SongLibrary,params}=require('../../apps/desktop/lib/singing/library.cjs');
const {IdleEvents,validate}=require('../../apps/desktop/lib/singing/idle-events.cjs');
const {SingingService}=require('../../apps/desktop/lib/singing/service.cjs');
const {download,url,isPublicAddress}=require('../../apps/desktop/lib/singing/download.cjs');
const root=()=>fs.mkdtempSync(path.join(os.tmpdir(),'singing-v1-'));
function wave(file,seconds=4){const rate=24000,n=rate*seconds,b=Buffer.alloc(44+n*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);for(let i=0;i<n;i++)b.writeInt16LE(Math.round(4000*Math.sin(i*2*Math.PI*440/rate)),44+i*2);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,b);}
function fixture(extra={}){const directory=root(),profile=path.join(directory,'voice');fs.mkdirSync(profile);fs.writeFileSync(path.join(profile,'prompt.pt'),'fixture');const service=new SingingService({root:directory,profile:()=>({directory:profile,id:'voice-fixture',name:'role'}),resources:()=>({directory,python:'fixture'}),canStart:()=>true,prepareGpu:async()=>{},releaseGpu:()=>{},...extra});service.configure({enabled:true,allowDownload:true,idle:validate({quietStart:0,quietEnd:0})});const song=service.book.add('Example','local');wave(service.book.original(song.id));song.seconds=4;service.book.save();return {service,song};}
test('versions retain originals and older renders; malformed parameters are rejected',()=>{const book=new SongLibrary(root()),song=book.add('Song','local');wave(book.original(song.id));const original=fs.readFileSync(book.original(song.id));const draft=path.join(book.root,'draft.wav');wave(draft);book.publish(song.id,{file:draft,params:params(),voice:'role',seconds:4});book.publish(song.id,{file:draft,params:params({pitch:1}),voice:'role',seconds:4});assert.equal(book.version(song.id).params.pitch,1);assert.equal(new SongLibrary(book.root).find(song.id).versions.length,2);assert.deepEqual(fs.readFileSync(book.original(song.id)),original);assert.throws(()=>params({guidance:NaN}));assert.throws(()=>params({pitch:7}));assert.throws(()=>params({seed:.5}));});
test('idle draws obey continuous idle, sampling interval, cooldown, quiet hours and weighted boundaries',()=>{assert.throws(()=>validate({events:{hum:{probability:.8},performance:{probability:.8}}}));const settings=validate({enabled:true,idleSeconds:30,intervalSeconds:10,cooldownSeconds:60,quietStart:22,quietEnd:8,events:{hum:{probability:.5},performance:{probability:.5}}});const engine=new IdleEvents(settings,()=>.75);const state={idle:true,available:true,hour:12};assert.equal(engine.tick(state,0),null);assert.equal(engine.tick(state,30000),'performance');assert.equal(engine.tick(state,40000),null);assert.equal(engine.tick({...state,idle:false},50000),null);assert.equal(engine.tick(state,60000),null);assert.equal(engine.tick({...state,hour:23},95000),null);assert.equal(engine.tick(state,96000),'performance');});
test('downloads reject non-HTTPS and loopback targets without contacting them',async()=>{assert.throws(()=>url('file:///tmp/song'));assert.throws(()=>url('https://user:pass@example.com/a'));await assert.rejects(download('https://127.0.0.1/song.mp3',path.join(root(),'bad'),AbortSignal.timeout(1000)),/公网/);});
test('public IPv4 answers are distinct from IPv4-mapped IPv6 answers',()=>{
  assert.equal(isPublicAddress({family:4,address:'221.130.18.199'}),true);
  assert.equal(isPublicAddress({family:6,address:'2409:8c20:a11:f001:8000:0:d00:18'}),true);
  assert.equal(isPublicAddress({family:6,address:'::ffff:127.0.0.1'}),false);
  assert.equal(isPublicAddress({family:6,address:'::1'}),false);
});
test('original playback needs no voice environment and does not drive the role mouth',()=>{const {service,song}=fixture({resources:()=>null,profile:()=>null});let event;service.on('audio',v=>event=v);service.start(song.id,'original');assert.equal(event.mouth,false);assert.equal(service.mode,'original');assert.equal(service.readWave(service.book.original(song.id)).seconds,4);service.stop();assert.equal(service.active,false);});
test('a chat request and an idle performance cannot start without user approval',()=>{const {service,song}=fixture();let starts=0;service.start=()=>starts++;service.request({turnId:'turn'},{operation:'request',id:song.id,mode:'sing'});service.tick();assert.equal(starts,0);assert.equal(service.suggestion.mode,'sing');service.clearSuggestion();service.currentVersion=()=>({});service.events.tick=()=> 'performance';service.tick();assert.equal(service.suggestion.origin,'idle');assert.equal(starts,0);});
test('saving a full performance publishes singing and isolated humming together and is safe to retry',async()=>{
  let cancelHum=true;
  const {service,song}=fixture({run:async(_exe,args,signal)=>{
    const config=JSON.parse(fs.readFileSync(args.at(-1)));
    if(config.params.kind==='hum'){
      assert.equal(config.source,'separated vocals');
      assert.equal(config.backing,undefined);
      assert.equal(config.params.backingGain,0);
      if(cancelHum){service.stop();signal.throwIfAborted();}
    }
    wave(config.output);
  }});
  service.ensureSeparation=async()=>({vocal:'separated vocals',backing:'separated backing'});
  const original=fs.readFileSync(service.book.original(song.id));
  service.train(song.id,params(),{start:0,seconds:3});
  await service.preparation;
  assert.throws(()=>service.saveDraft([...service.drafts.keys()][0]),/整首/);
  service.train(song.id,params());
  await service.preparation;
  const draft=[...service.drafts.keys()].at(-1);
  service.saveDraft(draft);
  await service.preparation;
  assert.equal(service.phase,'stopped');
  assert.equal(song.versions.length,0);
  assert.ok(service.drafts.has(draft));
  cancelHum=false;
  service.saveDraft(draft);
  await service.preparation;
  const reopened=new SongLibrary(service.book.root);
  assert.deepEqual(reopened.find(song.id).versions.map(v=>v.params.kind),['sing','hum']);
  assert.equal(reopened.version(song.id,'hum').params.backingGain,0);
  assert.deepEqual(fs.readFileSync(reopened.original(song.id)),original);
  let playback;
  service.on('audio',event=>{if(event.action==='play')playback=event;});
  service.start(song.id,'hum');
  assert.equal(playback.mouth,false);
  service.stop();
});
test('the smile belongs to one natural completion of a whole sung version',()=>{
  const {service,song}=fixture();
  const file=service.book.original(song.id);
  let smiles=0;
  service.on('audio',event=>{if(event.action==='smile')smiles++;});
  service.playFile(file,'sing',.65,1);
  let id=service.playback.id;
  service.player({id,type:'started'});service.player({id,type:'ended'});
  service.playFile(file,'original');
  id=service.playback.id;
  service.player({id,type:'started'});service.player({id,type:'ended'});
  service.playFile(file,'sing');
  id=service.playback.id;
  service.player({id,type:'started'});service.stop();service.player({id,type:'ended'});
  assert.equal(smiles,0);
  service.playFile(file,'sing');
  id=service.playback.id;
  service.player({id,type:'started'});service.player({id,type:'ended'});service.player({id,type:'ended'});
  assert.equal(smiles,1);
});
test('both render targets share the segment and publish the full pair without a third render',async()=>{
  const rendered=[];
  const {service,song}=fixture({run:async(_exe,args)=>{
    const config=JSON.parse(fs.readFileSync(args.at(-1)));rendered.push(config);
    wave(config.output);
  }});
  service.ensureSeparation=async()=>({vocal:'separated vocals',backing:'separated backing'});
  service.train(song.id,params(),{start:0,seconds:3},false,'both');
  await service.preparation;
  assert.deepEqual(rendered.map(config=>config.params.kind),['sing','hum']);
  assert.deepEqual(rendered[0].preview,rendered[1].preview);
  service.train(song.id,params(),null,false,'both');
  await service.preparation;
  const [id]=[...service.drafts].find(([,draft])=>draft.params.kind==='hum'&&!draft.preview);
  service.saveDraft(id);
  assert.equal(rendered.length,4);
  assert.deepEqual(song.versions.map(version=>version.params.kind),['sing','hum']);
});
test('membership prefers unexpired plans and distinguishes signed-out responses from nonmembers',async()=>{
  const {membershipWithAccount}=require('../../apps/desktop/lib/singing/netease-client.cjs');
  const fake=(vip,account)=>async(url,options)=>{
    assert.equal(options.credentials,'include');
    return {ok:true,json:async()=>url.includes('/vip/info')?vip:account};
  };
  assert.equal(await membershipWithAccount(fake({code:200,data:{associator:{expireTime:Date.now()+60000}}},{code:200,profile:{vipType:0}})),'yes');
  assert.equal(await membershipWithAccount(fake({code:301},{code:200,profile:{vipType:0}})),'no');
  assert.equal(await membershipWithAccount(fake({code:301},{code:200,profile:null,account:null})),'unknown');
});
test('网易云下载文件夹搜索 can import a local NCM with online downloads disabled',async()=>{
  const folder=root(),file=path.join(folder,'本地验收.NCM');
  fs.writeFileSync(file,'original container');
  const {service}=fixture({run:async(exe,args)=>{
    if(args[0]==='-o'){
      assert.match(exe,/ncmdump/);
      assert.equal(fs.readFileSync(args[2],'utf8'),'original container');
      fs.writeFileSync(path.join(args[1],'input.flac'),'converted audio');
    }else{
      assert.match(args[4],/input\.flac$/);
      wave(args.at(-1));
    }
  }});
  service.setNeteaseFolder(folder);
  service.configure({allowDownload:false});
  const [found]=await service.searchSongs('本地验收');
  assert.equal(found.artists,'本地网易云下载');
  service.request({turnId:'test'},{operation:'download',url:found.url});
  await service.preparation;
  const imported=service.list().find(song=>song.title==='本地验收');
  assert.ok(imported?.originalReady);
  assert.equal(fs.readFileSync(file,'utf8'),'original container');
});
test('default music browsing and the detected or chosen NetEase folder are independent',async()=>{
  const music=root(),detected=path.join(music,'Netease','CloudMusic');
  fs.mkdirSync(detected,{recursive:true});
  const {service}=fixture({systemMusicFolder:()=>music});
  assert.deepEqual(await service.neteaseStatus(),{installed:false,accountConnected:false,folder:detected,manual:false,membership:'unknown'});
  service.setSource('local');
  assert.deepEqual(await service.searchSongs(''),[]);
  wave(path.join(service.musicFolder(),'默认曲目.wav'));
  assert.equal((await service.searchSongs(''))[0].title,'默认曲目');
  assert.deepEqual(await service.searchSongs('其他'),[]);
  const custom=root();service.setNeteaseFolder(custom);
  assert.equal(service.musicFolder('local'),service.defaultMusicFolder);
  assert.deepEqual(await service.neteaseStatus(),{installed:false,accountConnected:false,folder:custom,manual:true,membership:'unknown'});
  const old=service.validateSettings({enabled:true,allowDownload:true,source:'netease',localFolder:detected});
  assert.equal(old.neteaseFolder,detected);
  assert.equal(old.localFolder,'');
  assert.equal(service.validateSettings({enabled:true,allowDownload:true,source:'jamendo'}).source,'netease');
});
test('a NetEase client download is picked up and keeps the official song page',async()=>{
  const folder=root();
  const {service}=fixture({neteaseClient:async()=>true,run:async(_exe,args)=>wave(args.at(-1))});
  service.setNeteaseFolder(folder);
  const url='https://music.163.com/song?id=123';
  service.searchResults.set(url,{title:'测试歌曲',artists:'测试歌手',url,downloadable:false,restriction:'vip'});
  wave(path.join(folder,'其他歌手 - 测试歌曲.wav'));
  let opened;
  service.downloadSelection(url,async link=>{
    opened=link;
    wave(path.join(folder,'测试歌手 - 测试歌曲.wav'));
  });
  await service.preparation;
  assert.equal(opened,url);
  assert.equal(service.phase,'ready',service.error);
  const song=service.list().find(row=>row.source===url);
  assert.equal(song.title,'测试歌曲');
  assert.ok(song.originalReady);
  const {musicPage}=require('../../apps/desktop/lib/singing/sources.cjs');
  assert.equal(musicPage(song),url);
  assert.match(musicPage({title:'本地歌曲'}),/^https:\/\/music\.163\.com\/#\/search/);
});
test('a connected NetEase account imports directly and server refusals do not open the client',async()=>{
  const url='https://music.163.com/song?id=123';
  let refused=false;
  const {service}=fixture({run:async(_exe,args)=>wave(args.at(-1)),neteaseAccount:{
    connected:async()=>true,
    download:async(track,file)=>{
      assert.equal(track.url,url);
      if(refused)throw Error('网易云未向当前账号提供这首歌的完整下载。');
      wave(file);
    },
  }});
  const track={title:'直连验收',url,downloadable:false,restriction:'vip'};
  service.searchResults.set(url,track);
  const openClient=()=>assert.fail('the connected account must handle the request');
  service.request({turnId:'direct-download-test'},{operation:'download',url});
  await service.preparation;
  assert.equal(service.phase,'ready',service.error);
  refused=true;
  service.downloadSelection(url,openClient);
  await service.preparation;
  assert.equal(service.phase,'error');
  assert.match(service.error,/当前账号/);
  assert.equal(service.list().filter(row=>row.source===url).length,1);

  const {downloadWithAccount}=require('../../apps/desktop/lib/singing/netease-client.cjs');
  const reply=body=>async(link,options)=>{
    assert.equal(new URL(link).searchParams.get('id'),'123');
    assert.equal(options.credentials,'include');
    return {ok:true,json:async()=>body};
  };
  const restrictions=[
    [{code:301},/重新登录/],
    [{code:200,data:{id:123,code:200,url:'https://m7.music.126.net/track',freeTrialInfo:{start:0,end:30}}},/完整下载/],
    [{code:200,data:{id:123,code:200,url:'https://example.com/track'}},/无法识别/],
  ];
  for(const [body,error] of restrictions)
    await assert.rejects(downloadWithAccount(reply(body),track,'unused',AbortSignal.timeout(3000)),error);
});
test('corrupt module settings are retained and cannot be silently overwritten',()=>{const directory=root(),file=path.join(directory,'module-settings.json');fs.writeFileSync(file,'bad');const service=new SingingService({root:directory,profile:()=>null,resources:()=>null,canStart:()=>true});assert.throws(()=>service.configure({enabled:true,allowDownload:true,idle:validate()}));assert.equal(fs.readFileSync(file,'utf8'),'bad');});
test('missing optional score files do not prevent loading the host broker',()=>{const code=`const Module=require('module'),old=Module._load;Module._load=function(name,...args){if(name==='../optional-modules/singing/twinkle.json'){const e=Error('optional file absent');e.code='MODULE_NOT_FOUND';throw e;}return old.call(this,name,...args);};const {SingingService}=require(process.argv[1]);const s=new SingingService({root:process.argv[2],resources:()=>null,profile:()=>null,canStart:()=>true});s.backendInstalled=()=>false;console.log(JSON.stringify({installed:s.state().installed,enabled:s.state().enabled}));`;const result=require('node:child_process').spawnSync(process.execPath,['-e',code,require.resolve('../../apps/desktop/lib/singing/service.cjs'),root()],{encoding:'utf8',windowsHide:true});assert.equal(result.status,0,result.stderr);assert.deepEqual(JSON.parse(result.stdout),{installed:false,enabled:false});});
test('AI revisions use the selected draft and new segment, and a preset reloads for the same role',async()=>{
  const requests=[];
  const {service,song}=fixture({
    coach:async request=>{
      requests.push(request);
      return {params:{...request.previous,guidance:request.feedback ? .5 : .7},reason:'调整参考引导'};
    },
    run:async(_exe,args)=>{const config=JSON.parse(fs.readFileSync(args.at(-1)));wave(config.output,3);}
  });
  service.tryWithAI(song.id,params(),{start:0,seconds:3});await service.preparation;
  const first=service.state().drafts[0];
  service.tryWithAI(song.id,params({guidance:1}),{start:1,seconds:3},'有点尖',first.id);await service.preparation;
  const second=service.state().drafts[1];
  assert.equal(requests[1].previous.guidance,.7);
  assert.equal(requests[1].history.length,1);
  assert.deepEqual(second.segment,{start:1,seconds:3});
  const preset=service.savePreset('柔和',second.id,song.id);
  const restored=new SingingService({root:service.root,profile:service.profile,resources:service.resources,canStart:()=>true});
  assert.equal(restored.state().presets[0].id,preset.id);
  assert.equal(restored.state().presets[0].params.guidance,.5);
  assert.throws(()=>service.compare(song.id,{start:0,seconds:3},{draftId:second.id}),/未覆盖/);
  let audio;service.on('audio',event=>{if(event.action==='play')audio=event;});
  service.compare(song.id,{start:2,seconds:1},{draftId:second.id});
  assert.equal(audio.offset,1);assert.equal(audio.maxSeconds,1);service.stop();
  service.compare(song.id,{start:2,seconds:1});
  assert.equal(audio.offset,2);assert.equal(audio.mouth,false);service.stop();
});
test('AI suggestions must supply bounded numbers and match the slider steps',()=>{
  const {parseProposal}=require('../../apps/desktop/lib/singing/coach.cjs');
  const base=params({separate:true,seed:77});
  const result=parseProposal('<body>{"pitch":0.24,"guidance":0.54,"gain":0.81,"reason":"减轻引导"}</body>',base);
  assert.deepEqual(result.params,{...base,pitch:0,guidance:.5,gain:.8});
  assert.throws(()=>parseProposal('{"pitch":0,"guidance":9,"gain":1}',base),/超出范围/);
  assert.throws(()=>parseProposal('{"pitch":0,"guidance":"0.5","gain":1}',base),/不完整/);
});
test('channel permission filters distinguish public downloads from gated tracks',()=>{
  const {audiusDownloadable,jamendoDownloadable}=require('../../apps/desktop/lib/singing/sources.cjs');
  assert.equal(audiusDownloadable({is_downloadable:true,is_download_gated:true}),false);
  assert.equal(audiusDownloadable({is_downloadable:true,is_download_gated:false}),true);
  assert.equal(jamendoDownloadable({audiodownload_allowed:false,audiodownload:'https://example.com/test.wav'}),false);
  assert.equal(jamendoDownloadable({audiodownload_allowed:true,audiodownload:'https://example.com/test.wav'}),true);
});
test('local channel searches the selected folder with online downloads disabled',async()=>{
  const {service}=fixture({run:async(_exe,args)=>wave(args.at(-1))});
  const folder=root();
  wave(path.join(folder,'录音','轻声 Demo.wav'));
  fs.writeFileSync(path.join(folder,'轻声.txt'),'ignored');
  service.setLocalFolder(folder);service.setSource('local');service.configure({allowDownload:false});
  const [match,...others]=await service.searchSongs('轻声 demo');
  assert.equal(others.length,0);
  assert.equal(match.title,'轻声 Demo');
  assert.equal(match.file,undefined);
  service.ingest({url:match.url});await service.preparation;
  assert.equal(service.state().songs.find(song=>song.source===match.url).originalReady,true);
  service.setLocalFolder(root());
  assert.throws(()=>service.ingest({url:match.url}),/重新搜索/);
});
test('removed songs keep their original, saved version and manual timeline marker through restart',()=>{
  const {service,song}=fixture();
  const source=service.book.original(song.id);
  const rendition=service.book.publish(song.id,{file:source,params:params(),voice:'role',seconds:4});
  service.markVocalStart(song.id,2.5);
  assert.throws(()=>service.markVocalStart(song.id,4),/时长/);
  const saved=service.book.audio(song.id,rendition.id);
  service.removeSong(song.id);
  assert.equal(service.list().length,0);
  assert.ok(fs.existsSync(source));assert.ok(fs.existsSync(saved));
  const reopened=new SongLibrary(service.root);
  assert.equal(reopened.removed()[0].id,song.id);
  assert.throws(()=>reopened.find(song.id),/不在曲库/);
  reopened.restore(song.id);
  assert.equal(reopened.find(song.id).vocalStart,2.5);
  assert.equal(reopened.audio(song.id,rendition.id),saved);
  reopened.markVocalStart(song.id,null);
  assert.equal(reopened.find(song.id).vocalStart,undefined);
});
test('the performance layer moves the body from backing only and yields to reduced motion',async()=>{
  const {SingingMotion}=await import('../../apps/desktop/ui/singing/motion.mjs');
  const motion=new SingingMotion(),pose={ParamBodyAngleZ:0,ParamAngleY:0,ParamMouthOpenY:0};
  motion.apply(pose,{time:.6,vocal:0,backing:.7},.05,false);
  assert.notEqual(pose.ParamBodyAngleZ,0);
  assert.equal(pose.ParamMouthOpenY,0);
  const suppressed={ParamBodyAngleZ:0,ParamAngleY:0,ParamMouthOpenY:0};
  motion.apply(suppressed,{time:.6,vocal:.8,backing:.7},.05,true);
  assert.deepEqual(suppressed,{ParamBodyAngleZ:0,ParamAngleY:0,ParamMouthOpenY:0});
});
test('strong vocals emphasize vertical phrasing and reduce lateral backing sway',async()=>{
  const {SingingMotion}=await import('../../apps/desktop/ui/singing/motion.mjs');
  function peaks(vocal,backing){
    const motion=new SingingMotion();
    let head=0,body=0,lift=0;
    for(let frame=0;frame<150;frame++){
      const pose={ParamAngleZ:0,ParamBodyAngleX:0,ParamBodyAngleY:0};
      motion.apply(pose,{time:frame/30,vocal,backing},1/30,false);
      head=Math.max(head,Math.abs(pose.ParamAngleZ));
      body=Math.max(body,Math.abs(pose.ParamBodyAngleX));
      lift=Math.max(lift,pose.ParamBodyAngleY);
    }
    return {head,body,lift};
  }
  const instrumental=peaks(0,.7),quiet=peaks(.2,.7),loud=peaks(.65,.7);
  assert.ok(instrumental.body>2);
  assert.ok(loud.head>quiet.head*1.8);
  assert.ok(loud.body<instrumental.body*.6);
  assert.ok(loud.lift>instrumental.lift*2);
  assert.ok(Math.abs(peaks(.034,.7).head-peaks(.036,.7).head)<.03);
});
test('high notes and strong vocals both trigger ear and tail accents and honor output settings',async()=>{
  const {SingingMotion}=await import('../../apps/desktop/ui/singing/motion.mjs');
  function peaks(high,accentVocal,options){
    const motion=new SingingMotion(),peak={ear:0,tail:0};
    for(let frame=0;frame<24;frame++){
      const pose={ParamEarL:0,ParamTailSway:0};
      motion.apply(pose,{vocal:.7,backing:.7,high,accentVocal},1/30,false,1,options);
      peak.ear=Math.max(peak.ear,Math.abs(pose.ParamEarL));
      peak.tail=Math.max(peak.tail,Math.abs(pose.ParamTailSway));
    }
    return peak;
  }
  assert.deepEqual(peaks(0,.42),{ear:0,tail:0});
  assert.deepEqual(peaks(1,.18),{ear:0,tail:0});
  assert.ok(peaks(0,.95).ear>20&&peaks(0,.95).tail>20);
  assert.ok(peaks(.6,.58).ear>22&&peaks(.6,.58).tail>22);
  assert.deepEqual(peaks(1,.95,{ears:false,tail:false}),{ear:0,tail:0});
});
test('body anticipates the head, responds to accents and eases through playback discontinuities',async()=>{
  const {SingingMotion}=await import('../../apps/desktop/ui/singing/motion.mjs');
  const motion=new SingingMotion(),reference=new SingingMotion();
  function frame(layer,signal){
    const pose={ParamAngleZ:0,ParamAngleY:0,ParamBodyAngleX:0,ParamBodyAngleY:0};
    layer.apply(pose,signal,1/30,false);
    return pose;
  }
  const steady={time:5,vocal:.15,backing:.5};
  const frames=Array.from({length:75},()=>{
    frame(reference,steady);
    return frame(motion,steady);
  });
  const firstPositivePeak=key=>frames.slice(0,26).reduce((best,value,i)=>value[key]>frames[best][key]?i:best,0);
  assert.ok(firstPositivePeak('ParamBodyAngleX')<firstPositivePeak('ParamAngleZ'));
  assert.deepEqual(frame(motion,{...steady,time:1}),frame(reference,steady));
  let nod=0;
  for(let i=0;i<10;i++){
    const accent=frame(motion,{...steady,backing:i<4?.95:steady.backing});
    nod=Math.min(nod,accent.ParamAngleY-frame(reference,steady).ParamAngleY);
  }
  assert.ok(nod<-.5);
  let stopped=frame(motion,null);
  for(let i=0;i<42;i++)stopped=frame(motion,null);
  assert.ok(Object.values(stopped).every(value=>Math.abs(value)<.03));
});
test('music motion can be opted in during playback without changing reduced motion',()=>{
  const {service,song}=fixture({reducedMotion:()=>true});
  assert.equal(service.state().motionEnabled,false);
  service.start(song.id,'original');
  const playback=service.playback;
  service.setMotion({enabled:true,strength:1.2});
  assert.equal(service.reducedMotion(),true);
  assert.equal(service.state().motionEnabled,true);
  assert.equal(service.playback,playback);
  const restored=new SingingService({root:service.root,profile:service.profile,resources:service.resources,canStart:()=>true,reducedMotion:()=>true});
  assert.deepEqual(restored.state().settings.motion,{enabled:true,strength:1.2});
  service.stop();
});
test('an explicit switch replaces one playback and an invalid target leaves it playing',()=>{
  const {service,song}=fixture();
  const events=[];service.on('audio',event=>events.push(event));
  service.start(song.id,'original');
  const original=service.playback.id;service.player({id:original,type:'started'});
  assert.throws(()=>service.compare(song.id,{start:4,seconds:1},{replace:true}),/时间线/);
  assert.equal(service.playback.id,original);assert.equal(events.length,1);
  assert.throws(()=>service.compare(song.id,{start:1,seconds:2}),/请等/);
  service.compare(song.id,{start:1,seconds:2},{replace:true});
  assert.deepEqual(events.map(event=>event.action),['play','stop','play']);
  assert.equal(events[1].id,original);assert.equal(events[2].offset,1);
  assert.equal(service.player({id:original,type:'ended'}),false);
  service.stop();
});
