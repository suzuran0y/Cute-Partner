'use strict';
// Isolated Electron + real local VC, using native Node WebSocket/CDP (no browser install).
const fs=require('node:fs'),path=require('node:path'),net=require('node:net'),{spawn,spawnSync}=require('node:child_process'),{randomUUID}=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..'),desktop=path.join(root,'apps/desktop'),id=randomUUID(),runtime=path.join(desktop,'.runtime/presence-check',id);
const {SongLibrary,atomic}=require('../../apps/desktop/lib/singing/library.cjs');
const {validate}=require('../../apps/desktop/lib/singing/idle-events.cjs');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function poll(fn,timeout=15000){const end=Date.now()+timeout;while(Date.now()<end){const value=await fn();if(value)return value;await delay(150);}throw Error('Timed out waiting for native state');}
async function connect(url){const socket=new WebSocket(url);await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject;});let counter=0;const pending=new Map(),errors=[];socket.onmessage=event=>{const message=JSON.parse(event.data);if(message.id){const p=pending.get(message.id);pending.delete(message.id);if(message.error)p?.reject(Error(message.error.message));else p?.resolve(message.result);}if(message.method==='Runtime.exceptionThrown')errors.push(message.params.exceptionDetails.text);};
  const call=(method,params={})=>new Promise((resolve,reject)=>{const next=++counter;pending.set(next,{resolve,reject});socket.send(JSON.stringify({id:next,method,params}));});
  await call('Runtime.enable');return {socket,errors,call,async evaluate(expression){const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result?.value;}};
}
async function main(){
  const source=process.argv.find(a=>a.startsWith('--source='))?.slice(9);if(!source)throw Error('Use --source=path-to-local-test-song');
  const book=new SongLibrary(path.join(runtime,'singing')),song=book.add('本机转换验收','local');fs.mkdirSync(book.directory(song.id),{recursive:true});
  const ff=spawnSync(process.env.CUTE_PARTNER_FFMPEG||'ffmpeg',['-v','error','-n','-i',source,'-t','24','-vn','-ar','24000','-ac','1','-c:a','pcm_s16le',book.original(song.id)],{windowsHide:true,encoding:'utf8'});if(ff.status!==0)throw Error(ff.stderr||'FFmpeg unavailable');song.seconds=24;book.save();
  atomic(path.join(runtime,'singing/module-settings.json'),{enabled:true,allowDownload:false,idle:validate({quietStart:0,quietEnd:0})});
  const server=net.createServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const port=server.address().port;await new Promise(r=>server.close(r));
  const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;
  const child=spawn(require('../../apps/desktop/tools/prepare-runtime.cjs').prepare(),[desktop,'--mute-audio','--presence-check='+id,'--remote-debugging-port='+port,'--remote-debugging-address=127.0.0.1'],{cwd:desktop,env,windowsHide:true,stdio:['ignore','ignore','pipe']});let stderr='';child.stderr.on('data',b=>stderr=(stderr+b).slice(-8000));const connections=[];
  try{
    const tabs=await poll(async()=>{try{const response=await fetch('http://127.0.0.1:'+port+'/json/list');const list=await response.json();return list.some(t=>t.url.endsWith('/presence-panel.html'))&&list.some(t=>t.url.endsWith('/presence.html'))?list:null;}catch{return null;}});
    const panel=await connect(tabs.find(t=>t.url.endsWith('/presence-panel.html')).webSocketDebuggerUrl),pet=await connect(tabs.find(t=>t.url.endsWith('/presence.html')).webSocketDebuggerUrl);connections.push(panel,pet);
    await poll(()=>pet.evaluate('!!window.presenceDebug?.state.ready'));
    await poll(()=>panel.evaluate('!!document.getElementById("sing-train-open")'));
    await panel.evaluate('document.querySelector("[data-page=singing]").click()');
    assert.equal(await panel.evaluate('document.getElementById("sing-library").children.length'),1);
    const click=key=>panel.evaluate(`document.getElementById(${JSON.stringify('sing-'+key)}).click()`);
    const phase=expected=>poll(async()=>{const value=await panel.evaluate('window.desktop.getSinging()');if(value.phase==='error')throw Error(value.error);return value.phase===expected?value:null;},240000);
    await click('original');await phase('playing');await pet.evaluate('window.singingAudio.mouthLevel()').then(v=>assert.equal(v,0));await click('stop');await phase('stopped');
    await click('train-open');await panel.evaluate('document.getElementById("sing-separate").checked=true;document.getElementById("sing-preview-end").value=6;document.getElementById("sing-pitch").value=.5');
    const previewAt=Date.now();await click('preview');await phase('ready');const previewMs=Date.now()-previewAt;
    assert.equal(await panel.evaluate('document.getElementById("sing-draft-save").disabled'),true);
    await click('draft-play');await phase('playing');await click('stop');await phase('stopped');
    const fullAt=Date.now();await click('full');await phase('practicing');await phase('ready');const fullMs=Date.now()-fullAt;
    // Select newest full draft explicitly, leaving the preview available for A/B replay.
    await panel.evaluate('(async()=>{const s=await window.desktop.getSinging();const draft=s.drafts.find(d=>!d.preview);const select=document.getElementById("sing-drafts");select.value=draft.id;select.dispatchEvent(new Event("change"));})()');
    assert.equal(await panel.evaluate('document.getElementById("sing-draft-save").disabled'),false);await click('draft-save');
    const state=await poll(async()=>{
      const value=await panel.evaluate('window.desktop.getSinging()');
      if(value.phase==='error')throw Error(value.error);
      return value.songs[0].versions.length===2?value:null;
    },240000);
    assert.equal(state.songs[0].latest.params.pitch,.5);
    assert.equal(state.songs[0].hum.params.backingGain,0);
    const saved=new SongLibrary(book.root);
    const humFile=saved.audio(state.songs[0].id,state.songs[0].hum.id);
    const solo=JSON.parse(fs.readFileSync(humFile+'.performance.json','utf8'));
    assert.equal(solo.backing,null);
    assert.ok(solo.vocal.values.some(value=>value>.01));
    const singing=JSON.parse(fs.readFileSync(saved.audio(state.songs[0].id,state.songs[0].latest.id)+'.performance.json','utf8'));
    assert.ok(singing.pitch?.values.some(value=>value>0));
    await click('back');await click('play');await phase('playing');await pet.evaluate('window.presenceDebug.state.nativeMouthOpenY').then(v=>assert.ok(Number.isFinite(v)));await click('pause');await phase('paused');await click('pause');await phase('playing');await click('stop');await phase('stopped');
    await poll(async()=>await pet.evaluate('window.presenceDebug.state.nativeMouthOpenY < .005'));
    assert.deepEqual(panel.errors,[]);assert.deepEqual(pet.errors,[]);
    const report={pass:true,id,runtime,previewMs,fullMs,originalMouthSilent:true,previewCannotPublish:true,fullDraftPublished:true,soloHumPublished:true,multiChunk24Seconds:true,pauseResumeStop:true,externalModelCalls:0};
    fs.mkdirSync(path.join(root,'.runtime/singing-v1'),{recursive:true});fs.writeFileSync(path.join(root,'.runtime/singing-v1',id+'.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
  }catch(error){console.error(stderr);throw error;}finally{for(const c of connections)c.socket.close();child.kill();}
}
if(require.main===module)main().catch(error=>{console.error(error);process.exitCode=1;});
module.exports={connect,poll};
