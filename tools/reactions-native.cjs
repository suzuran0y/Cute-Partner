'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict'),{randomUUID,createHash}=require('node:crypto'),{createRequire}=require('node:module');
const root=path.resolve(__dirname,'..'),desktop=path.join(root,'apps/desktop'),id=randomUUID();
const variant='b-r01';
const out=path.join(root,'.runtime/reactions',variant);
const {_electron:electron}=createRequire(path.join(process.env.DESKTOP_HOST_NODE_MODULES||path.join(root,'node_modules'),'_reaction.cjs'))('playwright');
(async()=>{await fs.mkdir(out,{recursive:true});const originals=new Map();for(const f of ['companion-settings.json','speech-output-settings.json','budget-settings.json'])try{originals.set(f,createHash('sha256').update(await fs.readFile(path.join(desktop,'.runtime',f))).digest('hex'));}catch(e){if(e.code!=='ENOENT')throw e;}
const app=await electron.launch({executablePath:require('../apps/desktop/tools/prepare-runtime.cjs').prepare(),args:[desktop,'--mute-audio','--presence-check='+id],cwd:desktop}),errors=[];
const processUnderTest=app.process();
try{
const panel=await app.firstWindow();
await panel.waitForURL('**/presence-panel.html');
await panel.waitForFunction(async()=>window.desktop&&(await window.desktop.getPresence()).ready);
for(let i=0;i<200&&!app.windows().some(w=>w.url().endsWith('/presence.html'));i++)await panel.waitForTimeout(50);
const launcher=app.windows().find(w=>w.url().endsWith('/presence.html'));assert.ok(launcher);
await launcher.evaluate(()=>window.desktop.showPanel());
assert.deepEqual(await panel.locator('.panel-tabs button').allTextContents(),['习惯','记忆','语音','伙食费','动作','唱歌']);
await panel.getByRole('button',{name:'动作',exact:true}).click();
assert.equal(await panel.locator('#page-actions').isVisible(),true);
assert.equal(await panel.locator('#page-settings').isVisible(),false);
await panel.locator('#conversation-model option').first().waitFor({state:'attached'});
const choices=await panel.evaluate(()=>window.desktop.getConversationModels());
const model=choices.models.find(item=>item.id!==choices.model);
assert.ok(model);
await panel.locator('#conversation-model').selectOption(model.id);
await panel.getByRole('button',{name:'切换模型',exact:true}).click();
await panel.waitForFunction(id=>window.desktop.getConversationModels().then(state=>state.model===id),model.id);
const opened=app.waitForEvent('window',{predicate:p=>p.url().endsWith('/debug.html'),timeout:2000}).catch(()=>app.windows().find(p=>p.url().endsWith('/debug.html')));
await panel.getByRole('button',{name:'打开调试页',exact:true}).click();
const debugWindow=await opened;
assert.ok(debugWindow);
await debugWindow.waitForURL('**/debug.html');
assert.equal(await debugWindow.locator('#chat-form').count(),1);
assert.equal(await debugWindow.locator('#chat-model').count(),0);
await panel.locator('#reaction-scenes button').first().waitFor();
await panel.evaluate(()=>window.scrollTo(0,0));
await panel.screenshot({path:path.join(out,'action-settings.png')});
let pet;for(let i=0;i<200&&!pet;i++){pet=app.windows().find(p=>p.url().endsWith('/presence.html'));if(!pet)await panel.waitForTimeout(50);}for(const p of app.windows())p.on('pageerror',e=>errors.push(e.message));await pet.waitForFunction(()=>window.presenceDebug?.state.ready);await panel.locator('#reaction-scenes button').first().waitFor();
const state=()=>pet.evaluate(()=>window.presenceDebug.state),query=()=>panel.evaluate(()=>window.desktop.getReactions());async function command(input){const r=await panel.evaluate(input=>window.desktop.reactionCommand(input),input);assert.equal(r.ok,true,r.error);return r.value;}
const badge=pet.locator('#presence-status'), statusToggle=panel.locator('#show-presence-status');
const contentBounds=()=>app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('/presence.html')).getContentBounds());
const waitForStatus=label=>pet.waitForFunction(label=>document.getElementById('presence-status').textContent===`哦鲸鲸 · ${label}`,label);
assert.equal(await statusToggle.isChecked(),true);
await badge.waitFor();
await waitForStatus('待机');
const baseline=await state();
assert.equal(baseline.rig,variant);
const catalog=await query();
assert.equal(catalog.characterVariant,variant);
for(const name of ['greet','explain']) {
  assert.ok(!catalog.recipes.includes(name));
  assert.ok(!catalog.units.some(unit=>unit.id==='gesture.'+name));
  const result=await panel.evaluate(id=>window.desktop.reactionCommand({action:'preview-builtin',id}),name);
  assert.equal(result.ok,false);
}
assert.equal(await panel.locator('#character-variant').count(),0);
for(const name of ['打招呼','轻抬手解释'])assert.equal(await panel.getByRole('button',{name,exact:true}).count(),0);
const poseValues=values=>Object.fromEntries(Object.entries(values).filter(([id])=>/^Param(?:ArmLift|ElbowFlex|Hand)/.test(id)));
const baselineHands=poseValues(baseline.values);
const assertHandsAtRest=async()=>assert.deepEqual(poseValues((await state()).values),baselineHands);
assert.equal(Object.keys(baseline.values).length,19);
assert.equal(baseline.values.ParamMouthOpenY,0);
const assets=await pet.evaluate(async()=>{
  const get = async url => (await fetch(url)).status;
  return {classic:await get('/runtime/model/character.moc3'),rest:await get('/runtime/model/b-rest/character.moc3'),retired:await Promise.all(['motions/greet','b-rest/greet','b-rest/explain'].map(path=>get('/runtime/model/'+path+'.motion3.json'))),
    variant:(await (await fetch('/api/capabilities')).json()).characterVariant};
});
assert.deepEqual(assets,{classic:403,rest:403,retired:[403,403,403],variant});
const packs=await pet.evaluate(async()=>Promise.all(['b-r01/head-v3','b-folded/character'].map(async name=>
  (await fetch('/runtime/model/'+name+'.moc3')).status)));
assert.deepEqual(packs,[200,403]);
const isTopmost = () => app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('/presence.html')).isAlwaysOnTop());
assert.equal(await isTopmost(),true);
const rendererMetrics=()=>app.evaluate(({app,BrowserWindow})=>{
  const pid=BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('/presence.html')).webContents.getOSProcessId();
  const renderer=app.getAppMetrics().find(item=>item.pid===pid);
  return {cpuPercent:renderer?.cpu.percentCPUUsage,workingSetKiB:renderer?.memory.workingSetSize};
});
await rendererMetrics();
const firstFrames=(await state()).frames;
await panel.waitForTimeout(1000);
const idleFrames=(await state()).frames-firstFrames;
const metrics=await rendererMetrics();
assert.ok(idleFrames>=15,'native renderer maintained usable idle frame rate');
const verifyHeadAnchor=async()=>{
  const {headAnchor,crownAnchor,footAnchor}=await state();
  const height=await pet.evaluate(()=>innerHeight);
  const badgeBox=await badge.boundingBox(), canvasBox=await pet.locator('#native-avatar').boundingBox();
  assert.equal(headAnchor?.source,'B-r01-neutral-projection');
  assert.ok(headAnchor.x>.35 && headAnchor.x<.65 && headAnchor.y>.08 && headAnchor.y<.38, JSON.stringify(headAnchor));
  assert.ok(badgeBox.y>=0 && badgeBox.y+badgeBox.height<crownAnchor.y*height,JSON.stringify({badgeBox,crownAnchor}));
  assert.equal(canvasBox.height,height);
  assert.ok(footAnchor.y>=.94 && footAnchor.y<1,JSON.stringify(footAnchor));
};
assert.equal(await panel.evaluate(()=>window.desktop.setScale(.89)),true);
await pet.waitForFunction(()=>innerWidth===320);
await verifyHeadAnchor();
const boundsWithBadge=await contentBounds();
await statusToggle.uncheck();
await badge.waitFor({state:'hidden'});
assert.deepEqual(await contentBounds(),boundsWithBadge);
await pet.screenshot({path:path.join(out,'head-status-hidden.png'),omitBackground:true});
await statusToggle.check();
await badge.waitFor();
await pet.waitForFunction(()=>window.presenceDebug.state.values.ParamBreath>.75);
await pet.screenshot({path:path.join(out,'idle-320-breath-high.png'),omitBackground:true});
await pet.waitForFunction(()=>window.presenceDebug.state.values.ParamBreath<.22);
await pet.screenshot({path:path.join(out,'idle-320-breath-low.png'),omitBackground:true});
const sceneStartMs={};
for(const [scene,expression] of [['called','friendly'],['curious','curious'],['understood','friendly']]){
  const started=Date.now(),previous=(await state()).driver.reaction.starts;
  await command({action:'preview-builtin',id:scene});
  await pet.waitForFunction(([previous,expression])=>{
    const {driver}=window.presenceDebug.state;
    return driver.reaction.starts>previous && driver.reaction.id && driver.expression===expression;
  },[previous,expression],{timeout:1000});
  sceneStartMs[scene]=Date.now()-started;
  await panel.waitForTimeout(300);
  await assertHandsAtRest();
  await pet.screenshot({path:path.join(out,scene+'.png'),omitBackground:true});
}
await pet.waitForFunction(()=>!window.presenceDebug.state.driver.reaction.id);
await assertHandsAtRest();
assert.equal(await panel.evaluate(()=>window.desktop.setScale(.65)),true);
await pet.waitForFunction(()=>innerWidth===234);
await verifyHeadAnchor();
await pet.screenshot({path:path.join(out,'idle-234.png'),omitBackground:true,scale:'css'});
await assertHandsAtRest();
assert.equal(await panel.evaluate(()=>window.desktop.setScale(.89)),true);
await pet.waitForFunction(()=>innerWidth===320);

const beforeDrag=await contentBounds(),cx=Math.floor(beforeDrag.width*.5),cy=Math.floor(beforeDrag.height*.47);
// Electron's synthetic pointer events leave the system cursor in place. Supply the
// screen readings used by the actual drag IPC without taking control of the mouse.
await app.evaluate(({screen},point)=>{
  globalThis.reactionScreenCursor=screen.getCursorScreenPoint;
  globalThis.reactionCursor=point;
  screen.getCursorScreenPoint=()=>({...globalThis.reactionCursor});
},{x:beforeDrag.x+cx,y:beforeDrag.y+cy});
try {
  await command({action:'preview-builtin',id:'curious'});
  await pet.waitForFunction(()=>window.presenceDebug.state.driver.gesture==='gesture.curious');
  await assertHandsAtRest();
  await pet.mouse.move(cx,cy);
  await pet.mouse.down();
  await pet.mouse.move(cx-12,cy);
  await pet.waitForFunction(()=>window.presenceDebug.state.driver.dragging);
  assert.equal((await state()).driver.reaction.id,null);
  await app.evaluate(()=>{globalThis.reactionCursor.x-=48;});
  await pet.mouse.move(cx-35,cy);
  await panel.waitForTimeout(150);
  await pet.mouse.up();
  await pet.waitForFunction(()=>!window.presenceDebug.state.driver.dragging && !window.presenceDebug.state.driver.gesture);
  await assertHandsAtRest();
  const afterDrag=await contentBounds();
  assert.equal(afterDrag.x,beforeDrag.x-48);
  assert.deepEqual([afterDrag.width,afterDrag.height],[beforeDrag.width,beforeDrag.height]);
  assert.equal(await isTopmost(),true);
}finally{await app.evaluate(({screen})=>{screen.getCursorScreenPoint=globalThis.reactionScreenCursor;});}

const voices=await panel.evaluate(()=>window.desktop.getVoices());
const voice=voices.voices.find(v=>v.engine==='system'&&String(v.name).includes('Huihui'))??voices.voices.find(v=>v.engine==='system');
assert.ok(voice,'a Windows system voice is available');
assert.equal((await panel.evaluate(name=>window.desktop.saveTts({enabled:true,voice:name,volume:.30,rate:0,style:'natural',streaming:true}),voice.name)).ok,true);
await panel.evaluate(()=>window.desktop.ttsCommand('preview'));
let mouth=0,playing=false,completed=false;
for(let i=0;i<400;i++){
  const t=await panel.evaluate(()=>window.desktop.getTts());
  if(t.phase==='playing'){
    playing=true;
    const open=(await state()).nativeMouthOpenY;
    if(open>.43&&mouth<=.43)await pet.screenshot({path:path.join(out,'speech-320.png'),omitBackground:true});
    mouth=Math.max(mouth,open);
  }
  if(playing&&!t.active){completed=t.phase==='completed';break;}
  await panel.waitForTimeout(40);
}
assert.ok(playing&&completed&&mouth>.1,'Windows speech drove the native mouth and completed');
await pet.waitForFunction(()=>window.presenceDebug.state.nativeMouthOpenY===0);
await app.evaluate(async(_,root)=>{const require=process.getBuiltinModule('node:module').createRequire(root+'/package.json'),p=require(root+'/apps/desktop/lib/agent-service.cjs').AgentService.prototype,old=p.state;p.state=function(){globalThis.reactionAgent=this;return old.call(this);};},root);await panel.evaluate(()=>window.desktop.getAgent());
await app.evaluate(({BrowserWindow})=>{
  BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('/presence.html')).webContents.send('host:chat',{revision:100,busy:true,phase:'thinking',conversationId:'fiction',generationId:'test-turn'});
});
await pet.waitForFunction(()=>window.presenceDebug.state.driver.stateId==='thinking' && window.presenceDebug.state.chat.generationId==='test-turn');
await waitForStatus('思考中');
await app.evaluate(()=>globalThis.reactionAgent.note('fiction',{type:'tool/call',data:{callId:'badge-edit',name:'edit',arguments:'{}'}}));
await waitForStatus('编辑中');
await app.evaluate(()=>globalThis.reactionAgent.note('fiction',{type:'tool/result',data:{message:{toolCallId:'badge-edit',content:[]}}}));
await waitForStatus('思考中');
await app.evaluate(({BrowserWindow})=>{
  BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('/presence.html')).webContents.send('host:chat',{revision:101,busy:true,phase:'thinking',replying:true,conversationId:'fiction',generationId:'test-turn'});
});
await waitForStatus('回复中');
await pet.waitForFunction(()=>window.presenceDebug.state.driver.stateId==='thinking' && !window.presenceDebug.state.driver.settling);
const modelPlay=await app.evaluate((_,recipeId)=>{
  const lease={sessionId:'fiction',turnId:'test-turn',connectionId:'local-test',abort:new AbortController()};
  return globalThis.reactionAgent.reactions.execute(lease,{operation:'play',recipeId});
},'curious');
assert.equal(modelPlay.status,'requested');
await pet.waitForFunction(()=>{
  const {driver}=window.presenceDebug.state;
  return driver.reaction.source==='model' && driver.gesture==='gesture.curious';
});
await assertHandsAtRest();
await app.evaluate(({BrowserWindow})=>{
  BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('/presence.html')).webContents.send('host:chat',{revision:102,busy:false,phase:'cancelled',conversationId:'fiction',generationId:'test-turn'});
});
await pet.waitForFunction(()=>window.presenceDebug.state.driver.reaction.source!=='model');
await assertHandsAtRest();
const saved=await app.evaluate(async(_,root)=>{const p=await globalThis.reactionAgent.reactions.ready;return globalThis.reactionAgent.reactions.execute({sessionId:'fiction',turnId:'fiction',connectionId:'fiction',abort:new AbortController()},{operation:'save',name:'虚构好奇配方',recipe:JSON.stringify(p.RECIPES.curious)});},root);
await panel.locator('#reaction-refresh').click();
await panel.locator('#reaction-candidates').selectOption(saved.id);
const waitForRevision=revision=>panel.waitForFunction(({id,revision})=>window.desktop.getReactions().then(
  state=>state.rows.some(row=>row.id===id && row.revision===revision)),{id:saved.id,revision});
await panel.locator('#reaction-toggle').click();
await waitForRevision(2);
assert.equal((await query()).rows[0].enabled,true);
await panel.locator('#reaction-steps').getByLabel('强度',{exact:true}).first().fill('0.4');
await panel.locator('#reaction-save').click();
await waitForRevision(3);
assert.equal((await query()).rows[0].recipe.steps[0].strength,.4);
await panel.locator('.reaction-candidate summary').getByText('历史版本',{exact:true}).click();
await panel.locator('#reaction-history').selectOption('2');
await panel.locator('#reaction-rollback').click();
await waitForRevision(4);
const row=(await query()).rows[0];
assert.equal(row.recipe.steps[0].strength,.65);
assert.equal(row.enabled,false);
await command({action:'stop'});await panel.waitForTimeout(350);assert.equal((await state()).driver.reaction.id,null);const oldStarts=(await state()).driver.reaction.starts;
await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('/presence.html')).webContents.send('host:reaction',{id:'late-fiction',source:'model',sessionId:'stale',turnId:'stale',expiresAt:Date.now()+2000,recipe:{version:'reaction-v1',binding:'cute-partner-character-v1',steps:[{unit:'face.happy',at:0,duration:1,strength:.6}]}}));await panel.waitForTimeout(100);assert.equal((await state()).driver.reaction.starts,oldStarts);
await command({action:'preview-builtin',id:'listening'});await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('/presence.html')).webContents.send('host:lifecycle',{visible:false,paused:false}));await panel.waitForTimeout(80);assert.equal((await state()).driver.reaction.id,null);await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('/presence.html')).webContents.send('host:lifecycle',{visible:true,paused:false}));
await command({action:'reduced',value:true});assert.equal((await query()).reducedMotion,true);await panel.screenshot({path:path.join(out,'candidate-manager.png')});
await waitForStatus('待机');
await statusToggle.uncheck();
await badge.waitFor({state:'hidden'});
for(const[f,h]of originals)assert.equal(createHash('sha256').update(await fs.readFile(path.join(desktop,'.runtime',f))).digest('hex'),h);assert.deepEqual(errors,[]);
const finalState=await state();
const savedPresence=JSON.parse(await fs.readFile(path.join(desktop,'.runtime','presence-check',id,'presence-settings.json'),'utf8'));
assert.equal(savedPresence.showStatus,false);
assert.equal('characterVariant' in savedPresence,false);
assert.equal(await panel.evaluate(()=>typeof window.desktop.setCharacterVariant),'undefined');
const report={passed:true,variant,at:new Date().toISOString(),runtimeId:id,actualNativeParameters:finalState.values,resourceCounts:{parameters:Object.keys(baseline.values).length},sceneWidth:320,nativePreviewScenes:3,poseHandsStayedAtRest:true,retiredAssetsBlocked:true,dragPreservedSizeAndTopmost:true,nativeCloudHeadAnchorAtBothSizes:true,headStatus:{positionCheckedAtTwoSizes:true,footAnchorY:finalState.footAnchor.y,states:['待机','思考中','编辑中','回复中'],togglePersists:true},windowsSpeech:{completed,mouthPeak:mouth,closedAfterPlayback:true},candidateUiSaveEnableReviseRollback:true,modelRequestSimulatedAndRendered:true,staleModelDropped:true,hiddenReleases:true,reducedMotionPersisted:true,idleFramesPerObservedSecond:idleFrames,sceneStartMs,rendererMetrics:metrics,actionsTabAndModelSelection:true,fixedCharacter:true,privateSettingsUnchanged:true,realModelCalls:0,rendererErrors:errors};await fs.writeFile(path.join(out,'native.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({...report,actualNativeParameters:'see report'}));
}finally{if(processUnderTest.exitCode===null)await app.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
