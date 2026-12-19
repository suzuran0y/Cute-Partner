'use strict';
// Run only in a new presence-check profile. This test does not open the
// personal desktop database, play audio or send a message.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto'),{spawn}=require('node:child_process');
const {once}=require('node:events'),net=require('node:net');
const {connect,poll}=require('./singing/native.cjs');
const {prepare}=require('../apps/desktop/tools/prepare-runtime.cjs');
const desktop=path.resolve(__dirname,'../apps/desktop');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const reduced=process.argv.includes('--reduced');
const out=path.resolve(__dirname,'../.runtime/b-r01-native',reduced?'reduced':'.');
fs.mkdirSync(out,{recursive:true});
async function check(variant){
  const id='r01-'+randomUUID(),dir=path.join(desktop,'.runtime/presence-check',id);
  fs.mkdirSync(dir,{recursive:true});
  if(reduced)fs.writeFileSync(path.join(dir,'reaction-recipes.json'),JSON.stringify({version:1,rows:[],reducedMotion:true}));
  fs.writeFileSync(path.join(dir,'presence-settings.json'),JSON.stringify({geometryVersion:2,position:{x:64,y:90},characterSelectionVersion:1,characterVariant:'b-rest',scale:1.3,showStatus:false,alwaysOnTop:false}));
  const listener=net.createServer();listener.listen(0,'127.0.0.1');await once(listener,'listening');
  const port=listener.address().port;listener.close();await once(listener,'close');
  const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;
  const child=spawn(prepare(),[desktop,'--mute-audio','--presence-check='+id,'--remote-debugging-port='+port,'--remote-debugging-address=127.0.0.1'],{cwd:desktop,env,windowsHide:true,stdio:['ignore','ignore','pipe']});
  const exited=once(child,'exit');let stderr='',panel,pet;
  child.stderr.on('data',b=>stderr=(stderr+b).slice(-1500));
  try{
    const tabs=await poll(async()=>{
      if(child.exitCode!==null)throw Error('Test host stopped '+child.exitCode);
      try{
        const pages=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
        return ['presence-panel','presence'].every(n=>pages.some(p=>p.url.endsWith('/'+n+'.html')))&&pages;
      }catch{return false}
    },30000);
    const page=name=>connect(tabs.find(t=>t.url.endsWith('/'+name+'.html')).webSocketDebuggerUrl);
    panel=await page('presence-panel');pet=await page('presence');
    const state=()=>pet.evaluate('(()=>{const s=window.presenceDebug?.state;return s&&{ready:s.ready,failed:s.failed,error:s.error,rig:s.rig,frames:s.frames,paused:s.paused,values:s.values,mouth:s.nativeMouthOpenY,foot:s.footAnchor,crown:s.crownAnchor,drag:s.driver?.dragging,dynamics:s.driver?.dynamics,touch:s.touch,gesture:s.driver?.gesture}})()');
    const ready=async()=>{
      const s=await state();if(s?.failed)throw Error(s.error);
      return s?.ready&&s.frames>=5&&s;
    };
    const start=await poll(ready,22000);
    const info=await poll(async()=>{const i=await panel.evaluate('window.desktop.getPresence()');return i.ready&&i});
    assert.equal(info.characterVariant,variant);assert.equal(start.rig,variant);
    assert.deepEqual(await panel.evaluate('[!!document.getElementById("character-variant"),typeof window.desktop.setCharacterVariant]'),[false,'undefined']);
    await pet.evaluate('window.desktop.showPanel()');
    await poll(()=>panel.evaluate('!document.hidden'));
    console.log('manual settings and migration from old preference passed');
    const sizes=await pet.evaluate('[innerWidth,innerHeight,devicePixelRatio]');
    console.log('ready',variant,sizes,start.frames,info.parameters,info.textures);
    const result={variant,sizes,parameters:info.parameters,textures:info.textures,crown:start.crown,foot:start.foot};
    const save=()=>fs.writeFileSync(path.join(out,variant+'.json'),JSON.stringify(result,null,2));
    assert.equal(info.parameters,19);assert.equal(info.textures,1);
    assert(start.crown.y>0&&start.crown.y<.18&&start.foot.y>.93&&start.foot.y<=1);
    const assets=await pet.evaluate("Promise.all(['model/b-r01/head-v3.physics3.json','model/b-folded/character.moc3','model/b-rest/character.moc3'].map(async n=>(await fetch('/runtime/'+n)).status))");
    assert.deepEqual(assets,[200,403,403]);
    const shot=async name=>{
      const {data}=await pet.call('Page.captureScreenshot',{format:'png',fromSurface:true});
      fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(data,'base64'));
    };
    await pet.call('Emulation.setDefaultBackgroundColorOverride',{color:{r:240,g:244,b:254,a:1}});
    await shot('rest');
    // Continuous pointer events, including the host's normal 50 ms cursor updates.
    const move=x=>pet.evaluate('clearInterval(window.testPointer);window.testPointer=setInterval(()=>document.getElementById("native-avatar").dispatchEvent(new PointerEvent("pointermove",{clientX:innerWidth*'+x+',clientY:innerHeight*.4})),8);true');
    await move(.94);await sleep(690);const right=await state();
    await move(.06);await sleep(250);const moving=await state();await sleep(600);const left=await state();
    await pet.evaluate('clearInterval(window.testPointer)');
    result.follow={right:right.values.ParamAngleX,left:left.values.ParamAngleX,hair:moving.values.ParamHairFront};
    console.log('pursuit',result.follow);
    assert(result.follow.right>5&&result.follow.left< -5&&Math.abs(result.follow.hair)>.04);
    const input=(type,x,y,down=false)=>pet.call('Input.dispatchMouseEvent',{type,x,y,button:down||type==='mouseReleased'?'left':'none',buttons:down?1:0,clickCount:1});
    const [x,y]=[234,281];
    assert.equal(await panel.evaluate('window.desktop.getReactions().then(r=>r.reducedMotion)'),reduced);
    const click=async (x,y)=>{
      await input('mousePressed',x,y,true);await sleep(65);await input('mouseReleased',x,y);
    };
    // Bring the gaze back from the pursuit test before using reference points.
    await move(.5);await sleep(850);
    result.taps=[];
    for(const [part,u,v] of [['body',231,375],['fringe',238,195],['ribbon',240,338],
                              ['EarR',77,265],['EarL',384,265],['Tail',400,459],['face',x,y]]){
      if(part==='EarR'||part==='EarL'||part==='Tail')await shot('target-'+part);
      await click(u,v);
      const trace=[];
      for(let i=0;i<(part==='face'?19:part==='Tail'?24:14);i++){
        await sleep(45);trace.push(await state());
      }
      const peak=k=>Math.max(...trace.map(s=>Math.abs(s.touch[k])));
      const summary={part,smile:Math.max(...trace.map(s=>s.values.ParamEyeRSmile)),
        EarL:peak('EarL'),EarR:peak('EarR'),Tail:peak('Tail')};
      console.log('tap',JSON.stringify(summary));result.taps.push(summary);
      for(const key of ['EarR','EarL','Tail'])assert(part===key?summary[key]>3:summary[key]===0);
      if(part!=='face'){
        assert(trace.every(s=>s.gesture!=='interaction.tap'));
        assert(summary.smile<.1);
      }else{
        const response=trace.reduce((a,b)=>a.values.ParamEyeRSmile>b.values.ParamEyeRSmile?a:b);
        assert(trace.some(s=>s.gesture==='interaction.tap'));
        if(reduced)assert(summary.smile<.1);
        else{
          const peak=trace.filter(s=>s.values.ParamEyeRSmile>.86);
          assert(peak.length>1);
          for(const side of ['L','R']){
            const gap=peak.map(s=>s.values['ParamEye'+side+'Open']);
            assert(Math.min(...gap)>.61&&Math.min(...gap)<.78);
          }
        }
        result.smile={eye:summary.smile,open:response.values.ParamEyeROpen,cheek:response.values.ParamCheek};
        if(!reduced)await shot('smile-live');
        result.body={reduced,breath:[start,right,left,...trace].map(s=>s.values.ParamBreath)};
        assert(Math.max(...result.body.breath)-Math.min(...result.body.breath)>.12);
      }
    }
    await pet.evaluate('clearInterval(window.testPointer)');
    // Verify a sustained return, not a single sample that may land on a blink.
    const returnTrace=[],since=Date.now();
    while(Date.now()-since<1650){
      const s=await state(),v=s.values;
      if(returnTrace.at(-1)?.frame!==s.frames)returnTrace.push({
        frame:s.frames,ms:Date.now()-since,open:Math.min(v.ParamEyeROpen,v.ParamEyeLOpen),
        smile:Math.max(v.ParamEyeRSmile,v.ParamEyeLSmile)
      });
      await sleep(27);
    }
    const stable=returnTrace.find((r,i)=>i>=3&&returnTrace.slice(i-3,i+1).every(v=>v.open>.9&&v.smile<.05));
    console.log('reopen',JSON.stringify({frames:returnTrace.length,stable,near1150:returnTrace.find(v=>v.ms>=1150)}));
    fs.writeFileSync(path.join(out,'reopen.json'),JSON.stringify(returnTrace,null,2));
    assert(stable,'Both eyes must fully reopen for four successive samples');
    result.reopened=stable;
    await pet.evaluate('window.testLevel=window.audioOutput.mouthLevel;window.audioOutput.mouthLevel=()=>.87;true');
    const spoken=await poll(async()=>{const s=await state();return s.mouth>.75&&s;},2600);await shot('speech');
    await pet.evaluate('window.audioOutput.mouthLevel=window.testLevel;true');
    const silent=await poll(async()=>{const s=await state();return s.mouth<.01&&s;},2600);
    result.mouth={speaking:spoken.mouth,silent:silent.mouth};
    console.log('smile, mouth',result.smile,result.mouth);assert(spoken.mouth>.75&&silent.mouth<.01);
    await input('mousePressed',x,y,true);await input('mouseMoved',x+19,y+11,true);
    await sleep(200);assert((await state()).drag);await input('mouseReleased',x+19,y+11);
    await sleep(180);const released=await state();
    assert(!released.drag&&released.gesture!=='interaction.tap'&&released.values.ParamEyeRSmile<.1);
    const command=name=>panel.evaluate("window.desktop.presenceCommand('"+name+"')");
    await command('pause');await sleep(200);const a=await state();await sleep(300);
    assert(a.paused);assert.equal(a.frames,(await state()).frames);
    await command('resume');await sleep(300);assert((await state()).frames>a.frames);
    await panel.evaluate('window.desktop.setScale(.65)');await sleep(380);
    result.small=await pet.evaluate('[innerWidth,innerHeight]');assert.deepEqual(result.small,[234,312]);await shot('small');
    await command('hide');await sleep(180);await panel.evaluate('window.desktop.showPet()');await sleep(350);
    const final=await state();assert(final.ready&&!final.failed&&final.frames>a.frames);
    result.frames=final.frames;result.errors=pet.errors;assert.deepEqual(pet.errors,[]);
    save();console.log('click, speech envelope, drag, pause, resume, scale, hide/show passed');
  }catch(error){console.error(stderr.slice(-520));throw error}
  finally{
    if(panel)await panel.evaluate("window.desktop.presenceCommand('quit')").catch(()=>{});
    pet?.socket.close();panel?.socket.close();
    if(child.exitCode===null){await Promise.race([exited,sleep(3500)]);if(child.exitCode===null)child.kill()}
  }
}
check('b-r01').catch(e=>{console.error(e);process.exitCode=1});
