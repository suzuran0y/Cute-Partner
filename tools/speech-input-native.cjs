'use strict';
// Isolated host with a Web Audio microphone fixture. Never read a personal
// recording, send a message, or print recognized text. Needs the local test WAV.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto'),{spawn}=require('node:child_process');
const {once}=require('node:events'),net=require('node:net');
const {connect,poll}=require('./singing/native.cjs');
const {prepare}=require('../apps/desktop/tools/prepare-runtime.cjs');
const {SpeechService,validateWave}=require('../apps/desktop/lib/speech-service.cjs');
const desktop=path.resolve(__dirname,'../apps/desktop');
const fixture=path.join(desktop,'.runtime/speech/test-zh.wav');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function check(){
  const pcm=validateWave(fs.readFileSync(fixture)),silent=Buffer.from(pcm);
  silent.fill(0,44);
  const service=new SpeechService({spawnProcess(){throw Error('Unexpected speech worker on silence')}});
  service.start();
  const id=service.recordingId;
  await service.capture({id,type:'started'});service.stopRecording();
  await service.capture({id,type:'audio',audio:silent});
  assert.equal(service.phase,'error');assert.match(service.error,/静音键/);
  await service.close();
  const profile='speech-'+randomUUID(),dir=path.join(desktop,'.runtime/presence-check',profile);
  fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,'companion-settings.json'),JSON.stringify({communicationMode:'voice',voiceAutoSend:false}));
  const listener=net.createServer();listener.listen(0,'127.0.0.1');await once(listener,'listening');
  const port=listener.address().port;listener.close();await once(listener,'close');
  const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;
  const child=spawn(prepare(),[desktop,'--presence-check='+profile,'--remote-debugging-port='+port,'--remote-debugging-address=127.0.0.1',
    '--use-fake-device-for-media-stream'],
    {cwd:desktop,env,windowsHide:true,stdio:'ignore'});
  const exited=once(child,'exit');let panel,debug;
  try{
    const tabs=await poll(async()=>{
      if(child.exitCode!==null)throw Error('Test host stopped '+child.exitCode);
      try{
        const pages=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
        return ['presence-panel','debug'].every(n=>pages.some(p=>p.url.endsWith('/'+n+'.html')))&&pages;
      }catch{return false}
    },30000);
    const page=name=>connect(tabs.find(t=>t.url.endsWith('/'+name+'.html')).webSocketDebuggerUrl);
    panel=await page('presence-panel');debug=await page('debug');
    await poll(()=>debug.evaluate('!!window.speechDebug'));
    assert.equal(await panel.evaluate('window.desktop.getSettings().then(v=>v.voiceAutoSend)'),false);
    // The Chromium fake device file reader can return an all-zero stream
    // on Windows. Feed the local WAV through a muted Web Audio track.
    const provide=async encoded=>{
      const ctx=new AudioContext({sampleRate:48000});
      const buffer=await ctx.decodeAudioData(Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)).buffer);
      navigator.mediaDevices.getUserMedia=async()=>{
        const mic=ctx.createMediaStreamDestination(),player=ctx.createBufferSource();
        player.buffer=buffer;player.connect(mic);
        await ctx.resume();player.start(ctx.currentTime+.35);
        return mic.stream;
      };
      return true;
    };
    await debug.evaluate('('+provide.toString()+')('+JSON.stringify(pcm.toString('base64'))+')');
    const state=()=>debug.evaluate('window.desktop.getSpeech().then(s=>({phase:s.phase,error:s.error,chars:s.text.length,autoSent:s.autoSent,matched:s.text.length>0&&document.getElementById("chat-input").value.endsWith(s.text)}))');
    const toggle=async()=>assert((await debug.evaluate("window.desktop.speechCommand('toggle')")).ok);
    await toggle();
    await poll(async()=>{
      const s=await state();
      if(s.error)throw Error(s.error);
      return s.phase==='listening';
    });
    await poll(async()=>await debug.evaluate('window.speechDebug.state.samples')>=pcm.length/2+9000,12000);
    const captured=await debug.evaluate('window.speechDebug.state');
    assert(captured.peak>0);
    await toggle();
    const result=await poll(async()=>{
      const s=await state();if(s.error)throw Error(s.error);
      return s.phase==='ready'&&s.matched&&s;
    },40000);
    assert(!result.autoSent&&result.chars>0);
    console.log(JSON.stringify({silentHint:true,samples:captured.samples,peak:captured.peak,...result}));
  }finally{
    if(panel)await panel.evaluate("window.desktop.presenceCommand('quit')").catch(()=>{});
    debug?.socket.close();panel?.socket.close();
    if(child.exitCode===null){await Promise.race([exited,sleep(3500)]);if(child.exitCode===null)child.kill()}
  }
}
check().catch(e=>{console.error(e);process.exitCode=1});
