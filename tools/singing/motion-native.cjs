'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');
const {spawn} = require('node:child_process');
const {randomUUID} = require('node:crypto');
const {connect,poll} = require('./native.cjs');
const {SongLibrary,atomic,params} = require('../../apps/desktop/lib/singing/library.cjs');
const {validate} = require('../../apps/desktop/lib/singing/idle-events.cjs');

const root = path.resolve(__dirname,'../..');
const desktop = path.join(root,'apps/desktop');
const reportDir = path.join(root,'.runtime/singing-motion');
const delay = ms => new Promise(resolve=>setTimeout(resolve,ms));

function signal(time) {
  return {backing:time<12 ? .19 : 0,vocal:time<3.2 ? 0 : time<7 ? .04 : time<12 ? .22 : 0};
}

function createReference(file,seconds=15) {
  const rate=24000,frames=rate*seconds;
  const bytes=Buffer.alloc(44+frames*2);
  bytes.write('RIFF');bytes.writeUInt32LE(bytes.length-8,4);bytes.write('WAVEfmt ',8);
  bytes.writeUInt32LE(16,16);bytes.writeUInt16LE(1,20);bytes.writeUInt16LE(1,22);
  bytes.writeUInt32LE(rate,24);bytes.writeUInt32LE(rate*2,28);bytes.writeUInt16LE(2,32);bytes.writeUInt16LE(16,34);
  bytes.write('data',36);bytes.writeUInt32LE(frames*2,40);
  for(let frame=0;frame<frames;frame++){
    const time=frame/rate,{backing,vocal}=signal(time);
    const sample=backing*Math.sin(2*Math.PI*220*time)+vocal*Math.sin(2*Math.PI*440*time);
    bytes.writeInt16LE(Math.round(sample*32767),44+2*frame);
  }
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file,bytes);
  const envelope=key=>({step:.02,duration:seconds,reference:.25,values:Array.from({length:seconds*50},(_,i)=>signal(i*.02)[key])});
  const pitch={step:.04,values:Array.from({length:seconds*25},(_,index)=>index>=200&&index<250?1:0)};
  atomic(file+'.performance.json',{vocal:envelope('vocal'),backing:envelope('backing'),pitch});
  return seconds;
}

async function portOnLoopback(){
  const server=net.createServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const {port}=server.address();
  await new Promise(resolve=>server.close(resolve));
  return port;
}

async function native(variant,scale) {
  const evidence=scale===1.3?variant:variant+'-'+Math.round(360*scale);
  const id='motion-'+variant+'-'+randomUUID();
  const runtime=path.join(desktop,'.runtime/presence-check',id);
  const book=new SongLibrary(path.join(runtime,'singing'));
  const song=book.add('唱歌动作对照','local'), file=book.original(song.id);
  song.seconds=createReference(file);
  book.save();
  const shortFile=path.join(book.directory(song.id),'short.wav');
  const short=book.publish(song.id,{file:shortFile,params:params({separate:true}),voice:'短版验收',seconds:createReference(shortFile,1.6)});
  const version=book.publish(song.id,{file,params:params({separate:true}),voice:'验收音色',seconds:song.seconds});
  atomic(path.join(runtime,'singing/module-settings.json'),{enabled:true,allowDownload:false,idle:validate()});
  atomic(path.join(runtime,'presence-settings.json'),{scale,showStatus:false,geometryVersion:2});
  atomic(path.join(runtime,'reaction-recipes.json'),{version:1,rows:[],reducedMotion:true});
  const port=await portOnLoopback(), env={...process.env};
  delete env.ELECTRON_RUN_AS_NODE;
  const child=spawn(require('../../apps/desktop/tools/prepare-runtime.cjs').prepare(),[
    desktop,'--presence-check='+id,'--mute-audio','--remote-debugging-port='+port,'--remote-debugging-address=127.0.0.1'
  ],{cwd:desktop,env,windowsHide:true,stdio:['ignore','ignore','pipe']});
  let stderr='';
  const clients=[];
  child.stderr.on('data',data=>stderr=(stderr+data).slice(-3000));
  try{
    const tabs=await poll(async()=>{
      try{
        const response=await fetch('http://127.0.0.1:'+port+'/json/list');
        const pages=await response.json();
        return ['presence-panel','presence'].every(key=>pages.some(page=>page.url.endsWith('/'+key+'.html')))&&pages;
      }catch{return null;}
    });
    const panel=await connect(tabs.find(tab=>tab.url.endsWith('/presence-panel.html')).webSocketDebuggerUrl);
    const pet=await connect(tabs.find(tab=>tab.url.endsWith('/presence.html')).webSocketDebuggerUrl);
    clients.push(panel,pet);
    await poll(()=>pet.evaluate('!!window.presenceDebug?.state.ready'));
    assert.equal((await panel.evaluate('window.desktop.getPresence()')).characterVariant,variant);
    await pet.call('Emulation.setDefaultBackgroundColorOverride',{color:{r:233,g:240,b:247,a:1}});
    const element=key=>'document.getElementById('+JSON.stringify('sing-'+key)+')';
    const click=key=>panel.evaluate(element(key)+'.click()');
    const set=(key,value,event='change')=>panel.evaluate('(()=>{const input='+element(key)+';input.value='+JSON.stringify(value)+';input.dispatchEvent(new Event('+JSON.stringify(event)+'));})()');
    const state=()=>panel.evaluate('window.desktop.getSinging()');
    const phase=expected=>poll(async()=>{
      const stateValue=await state();
      if(stateValue.phase==='error')throw Error(stateValue.error);
      return stateValue.phase===expected ? stateValue : null;
    });
    const sample=()=>pet.evaluate('(()=>{const p=window.singingAudio.performance(),s=window.presenceDebug.state;return {time:p?.time??-1,vocal:p?.vocal??0,backing:p?.backing??0,mouth:s.nativeMouthOpenY,eyeOpen:s.values.ParamEyeLOpen,eyeSmile:s.values.ParamEyeLSmile,...s.singingOffsets,frame:s.frames,dragging:s.driver.dragging};})()');
    async function at(min,max){
      const deadline=Date.now()+17000;
      while(Date.now()<deadline){
        const data=await sample();
        if(data.time>=min&&data.time<=max)return data;
        await delay(25);
      }
      throw Error('Timed out at '+min+'s');
    }
    async function capture(name){
      const {data}=await pet.call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
      fs.writeFileSync(path.join(reportDir,evidence+'-'+name+'.png'),Buffer.from(data,'base64'));
    }
    async function collect(min,max){
      const frames=[];
      for(let data=await at(min,max);data.time>=min&&data.time<max;data=await sample()){
        if(frames.at(-1)?.frame!==data.frame)frames.push(data);
        await delay(15);
      }
      return frames;
    }

    await panel.evaluate('document.querySelector("[data-page=singing]").click()');
    await poll(()=>panel.evaluate(element('library')+'.children.length'));
    if(scale===.65){
      await panel.evaluate('document.querySelector("[data-page=actions]").click()');
      await poll(()=>panel.evaluate('document.querySelectorAll(".reaction-scenes button").length===6'));
      await panel.evaluate('document.getElementById("reaction-help-open").click()');
      assert.equal(await panel.evaluate('document.getElementById("reaction-help").open'),true);
      await panel.evaluate('document.getElementById("reaction-help-close").click()');
      await panel.evaluate('document.getElementById("reaction-name").value="表单验收";document.getElementById("reaction-save").click()');
      await poll(()=>panel.evaluate('document.getElementById("reaction-summary").textContent.includes("待启用")'));
      await panel.evaluate('document.getElementById("reaction-preview").click()');
      assert.equal(await panel.evaluate('document.querySelector(".reaction-step").querySelectorAll("input").length'),3);
      await panel.evaluate('document.querySelector("[data-page=singing]").click()');
      const folder=(await state()).defaultMusicFolder;
      fs.mkdirSync(folder,{recursive:true});
      fs.copyFileSync(file,path.join(folder,'浏览验收.wav'));
      assert.equal(await panel.evaluate(element('source')+'.querySelector("[value=jamendo]")===null'),true);
      await set('source','local');
      await poll(()=>panel.evaluate(element('search-options')+'.textContent.includes("浏览验收")'));
      assert.equal(await panel.evaluate(element('import')+'.textContent'),'选择文件夹');
      assert.equal(await panel.evaluate('document.getElementById("sing-download")===null'),true);
      await set('search','找不到的曲名','input');
      await poll(()=>panel.evaluate(element('search-status')+'.textContent.includes("没有找到")'));
      await set('search','','input');
      await poll(()=>panel.evaluate(element('search-options')+'.querySelector(".sing-track-download")?.disabled===false'));
      await panel.evaluate(element('search-options')+'.querySelector(".sing-track-download").click()');
      await poll(()=>panel.evaluate(element('library')+'.textContent.includes("浏览验收待练习")'));
      assert.equal(await panel.evaluate(element('library')+'.firstElementChild.querySelector(".info-button").textContent'),'i');
      await panel.evaluate(element('library')+'.firstElementChild.querySelector(".sing-library-song").click()');
      await click('module-help-open');
      assert.equal(await panel.evaluate(element('default-folder')+'.textContent'),folder);
      await click('module-help-close');
    }
    assert.equal(await panel.evaluate(element('motion-enabled')+'.checked'),false);
    await click('original');await phase('playing');
    const inherited=await at(.32,.62);
    assert.equal(inherited.tilt,0);
    await click('train-open');
    assert.equal(await panel.evaluate(element('training-page')+'.hidden'),false);
    assert.equal((await state()).phase,'playing');
    await click('motion-enabled');
    await poll(async()=> (await state()).motionEnabled);
    assert.equal((await pet.evaluate('window.desktop.getReactions()')).reducedMotion,true);
    await set('motion-strength',120);
    await poll(async()=> (await state()).settings.motion.strength===1.2);
    await click('pause');await phase('paused');await click('back');await click('train-open');
    assert.equal((await state()).phase,'paused');
    await set('preview-start',1);await set('pitch',.5,'input');
    assert.equal(Number(await panel.evaluate(element('preview-start')+'.value')),1);
    assert.equal(await panel.evaluate(element('version-play')+'.textContent'),'切换播放');
    assert.equal(await panel.evaluate(element('drafts')+'.value'),version.id);
    await click('version-play');
    assert.equal((await phase('playing')).mode,'sing');
    await at(.57,.78);await capture('intro');
    const introFrames=await collect(.85,2.45);
    const intro=introFrames.reduce((best,frame)=>Math.abs(frame.bodyX)>Math.abs(best.bodyX)?frame:best);
    assert.ok(introFrames.every(frame=>frame.vocal===0&&frame.mouth<.005));
    assert.ok(intro.backing>.2&&Math.abs(intro.bodyX)>.8);
    const quietFrames=await collect(4,6.5);
    const transitionFrames=await collect(6.76,7.42);
    const openingAccent=await collect(7.55,8.32);
    await capture('accent');
    const centerAccent=await collect(8.6,9.24);
    await capture('tail-opposite');
    const loudFrames=[...openingAccent,...centerAccent,...await collect(9.5,10.25)];
    const peak=(frames,key)=>Math.max(...frames.map(frame=>Math.abs(frame[key])));
    assert.ok(Math.min(quietFrames.length,loudFrames.length)>30);
    const quietPeak=peak(quietFrames,'tilt'),loudPeak=peak(loudFrames,'tilt');
    const singingBodyPeak=peak(loudFrames,'bodyY');
    const earPeak=peak(loudFrames,'ear'),tailPeak=peak(loudFrames,'tail');
    assert.ok(loudPeak>quietPeak+2);
    assert.ok(singingBodyPeak>2&&peak(loudFrames,'bodyX')<Math.abs(intro.bodyX)*.7);
    assert.ok(earPeak>10&&tailPeak>10);
    assert.ok(loudFrames.some(frame=>frame.tail>10)&&loudFrames.some(frame=>frame.tail< -10));
    assert.equal(peak(introFrames,'ear'),0);
    assert.equal(peak(quietFrames,'tail'),0);
    assert.ok(loudFrames.some(frame=>frame.mouth>.02));
    assert.ok(Math.min(...loudFrames.map(frame=>frame.tilt))< -2);
    assert.ok(Math.max(...loudFrames.map(frame=>frame.tilt))>2);
    const adjacentTiltSteps=transitionFrames.slice(1).flatMap((frame,index)=>{
      const before=transitionFrames[index];
      return frame.frame===before.frame+1 ? [Math.abs(frame.tilt-before.tilt)] : [];
    });
    assert.ok(adjacentTiltSteps.length>=8);
    const maxTransitionTiltStep=Math.max(...adjacentTiltSteps);
    assert.ok(maxTransitionTiltStep<1.25);
    await capture('loud');
    const beforePause=await sample();
    await click('pause');await phase('paused');await delay(850);
    const paused=await sample();
    assert.equal(paused.time,-1);assert.ok(paused.mouth<.005);
    assert.ok(Math.max(Math.abs(paused.tilt),Math.abs(paused.bodyX))<.35);
    await click('pause');await phase('playing');
    const resumed=await at(beforePause.time,11.75);
    const canvas=await pet.evaluate('(()=>{const r=document.querySelector("canvas").getBoundingClientRect();return {width:r.width,height:r.height};})()');
    const x=Math.round(canvas.width*.5),y=Math.round(canvas.height*.45);
    await pet.call('Input.dispatchMouseEvent',{type:'mouseMoved',x,y});
    await pet.call('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',buttons:1,clickCount:1});
    await pet.call('Input.dispatchMouseEvent',{type:'mouseMoved',x:x+24,y,button:'left',buttons:1});
    await poll(async()=>{const data=await sample();return data.dragging&&data.tilt===0&&data.bodyX===0;},2000);
    assert.equal((await state()).phase,'playing');
    await pet.call('Input.dispatchMouseEvent',{type:'mouseReleased',x:x+24,y,button:'left',buttons:0,clickCount:1});
    await phase('completed');
    const expression=()=>pet.evaluate('window.presenceDebug.state.songExpression');
    const expressions=[];
    async function captureSmile(){
      const pose=await poll(async()=>{const value=await expression();return value?.weight>.97?value:null;});
      assert.ok(['smile1','smile2'].includes(pose.id));
      // B-r01 raises the cheeks before the eyelid arc reaches its peak.
      if(pose.id==='smile2'){
        await poll(async()=>{const s=await sample();return s.eyeOpen<.08&&s.eyeSmile>.77;},1500);
      }
      const actual=await sample();
      assert.equal(actual.time,-1);
      assert.equal(actual.vocal,0);
      const open=pose.id==='smile2'?.86*(await expression()).weight:0;
      expressions.push({id:pose.id,eye:actual.eyeOpen,smile:actual.eyeSmile,mouth:actual.mouth});
      assert.ok(Math.abs(actual.mouth-open)<.035);
      await capture(pose.id);
      await poll(async()=>!await expression());
      assert.ok((await sample()).mouth<.005);
      return pose.id;
    }
    const firstSmile=await captureSmile();
    await set('drafts',short.id);
    await click('version-play');await phase('playing');await phase('completed');
    const secondSmile=await captureSmile();
    assert.notEqual(firstSmile,secondSmile);
    assert.deepEqual(panel.errors,[]);assert.deepEqual(pet.errors,[]);
    const report={variant,scale,canvas,runtime,inherited,intro,quietPeak,loudPeak,singingBodyPeak,earPeak,tailPeak,maxTransitionTiltStep,paused,resumed,trainingWhilePlaying:true,
      trainingWhilePaused:true,switchedPlayback:true,dragReleasedMotion:true,globalReductionRetained:true,smiles:[firstSmile,secondSmile],expressions};
    atomic(path.join(reportDir,evidence+'.json'),report);
    console.log(JSON.stringify(report));
  }catch(error){console.error(stderr);throw error;}
  finally{for(const client of clients)client.socket.close();child.kill();}
}

async function main(){
  fs.mkdirSync(reportDir,{recursive:true});
  await native('b-r01',1.3);
  if(!process.argv[2])await native('b-r01',.65);
}
main().catch(error=>{console.error(error);process.exitCode=1;});
