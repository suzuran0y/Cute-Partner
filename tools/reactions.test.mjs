import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {fileURLToPath} from 'node:url';
import {REACTION_VERSION,BINDING_VERSION,RECIPES,reactionCatalog,validateRecipe} from '../characters/default/web/reaction-protocol.js';
import {ReactionMotionDriver} from '../characters/default/web/reaction-driver.js';
import {GESTURES,EXPRESSIONS,loadActionLibrary} from '../characters/default/web/action-library.js';
import service from '../apps/desktop/lib/reaction-service.cjs';import agentModule from '../apps/desktop/lib/agent-service.cjs';
import companionModule from '../apps/desktop/lib/companion-settings.cjs';
import memoryModule from '../apps/desktop/lib/memory-service.cjs';import dataModule from '../apps/desktop/lib/data-service.cjs';
import assets from '../apps/desktop/lib/runtime-assets.cjs';
import geometry from '../apps/desktop/lib/presence-geometry.cjs';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url))),character=path.join(root,'characters/default');
const library={motions:Object.fromEntries(Object.entries(GESTURES).map(([id,s])=>[id,JSON.parse(fs.readFileSync(path.join(character,`model/motions/${s.file}.motion3.json`)))])),expressions:Object.fromEntries(Object.keys(EXPRESSIONS).map(id=>[id,JSON.parse(fs.readFileSync(path.join(character,`model/expressions/${id}.exp3.json`)))]))};
function driver(){const d=new ReactionMotionDriver(()=>.5);d.installLibrary(library);return d;}
test('obsolete appearance settings are ignored without losing display preferences', () => {
  const settings=geometry.readSettings({scale:.8,characterSelectionVersion:1,characterVariant:'b-rest',showStatus:false});
  assert.equal(settings.scale,.8);assert.equal(settings.showStatus,false);
  assert.equal('characterVariant' in settings,false);assert.equal(assets.character,'b-r01');
  assert.equal(assets.characterArg,undefined);
});
test('the head status defaults on and removing the footer preserves the saved bottom edge', () => {
  assert.deepEqual(geometry.sizeFor(.89),{width:320,height:427});
  assert.equal(geometry.readSettings({}).showStatus,true);
  const position={x:145,y:210};
  const migrated=geometry.readSettings({position});
  assert.deepEqual(migrated.position,{x:145,y:236});
  const restored=geometry.readSettings({geometryVersion:2,position:migrated.position,showStatus:false});
  assert.deepEqual(restored.position,migrated.position);
  assert.equal(restored.showStatus,false);
});
test('shared motion files preserve idle sway without claiming arm tracks during rest or after interruption', async () => {
  const bPack=assets.readPack();
  const bLibrary=await loadActionLibrary(async relative=>JSON.parse(fs.readFileSync(await assets.resolveResource(relative.slice(1),bPack))));
  const baseline=driver(), b=new ReactionMotionDriver(()=>.5);
  b.installLibrary(bLibrary);
  for(let frame=0;frame<50;frame++){baseline.update(.05);b.update(.05);}
  assert.equal(baseline.output.ParamBreath,b.output.ParamBreath);
  assert.equal(baseline.output.ParamBodyAngleZ,b.output.ParamBodyAngleZ);
  assert.ok(baseline.output.ParamBodyAngleZ>.25);
  for(const d of [baseline,b]){
    const noArmTracks=()=>assert.ok(!Object.keys(d.output).some(id=>/^Param(?:ArmLift|ElbowFlex|Hand)/.test(id)));
    noArmTracks();
    for(const gesture of ['gesture.acknowledge','gesture.decline','gesture.curious']){
      assert.ok(d.triggerGesture(gesture));
      for(let frame=0;frame<40;frame++){d.update(.05);noArmTracks();}
    }
    d.playReaction(RECIPES.curious,{source:'preview'});
    d.update(.05);
    assert.ok(d.beginDrag());
    d.endDrag();
    for(let frame=0;frame<35;frame++){d.update(.05);noArmTracks();}
  }
});
const step=(unit,at=0,duration=1,strength=.6)=>({unit,at,duration,strength}),spec=steps=>({version:REACTION_VERSION,binding:BINDING_VERSION,steps});
test('both poses have the same resource-backed motion and reaction catalogue',()=>{
  const {units,recipes}=reactionCatalog();
  assert.equal(units.length,12);
  assert.equal(recipes.length,6);
  for(const u of units){
    if(u.id.startsWith('face.'))assert.ok(library.expressions[u.id.slice(5)]);
    if(u.id.startsWith('gesture.'))assert.ok(library.motions[u.id]);
  }
});
test('hand clips are blocked at resource, motion validation, preview, model and old candidate entry points',async()=>{
  const paths=['model/motions/greet.motion3.json','model/b-rest/greet.motion3.json','model/b-rest/explain.motion3.json'];
  const invalid={...library,motions:{...library.motions,'gesture.curious':{...library.motions['gesture.curious'],Curves:[{...library.motions['gesture.curious'].Curves[0],Id:'ParamArmLiftL'}]}}};
  assert.throws(()=>driver().installLibrary(invalid),/非共享参数/);
  {
    const variant=assets.character;
    const runtimePack=assets.readPack(variant);
    for(const file of paths)assert.equal(await assets.resolveResource(file,runtimePack),null);
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cp-no-hands-')),s=new service.ReactionService(dir,variant);
    const lease={sessionId:'fiction',turnId:'turn',connectionId:'conn',abort:new AbortController()};
    for(const id of ['greet','explain']){
      const retired=spec([step('face.friendly'),step('gesture.'+id)]);
      assert.throws(()=>driver().playReaction(retired),/停用/);
      assert.throws(()=>driver().triggerGesture('gesture.'+id));
      await assert.rejects(s.execute(lease,{operation:'play',recipeId:id}));
      await assert.rejects(s.execute(lease,{operation:'play',recipe:retired}),/停用/);
      await assert.rejects(s.execute(lease,{operation:'save',recipe:retired,name:'旧动作'}),/停用/);
      await assert.rejects(s.command({action:'preview-builtin',id}));
      const entry=s.save({name:'旧配方',recipe:retired},lease);
      const old=s.value.rows.find(row=>row.id===entry.id);
      old.enabled=true;
      const returned=(await s.state()).rows.find(row=>row.id===entry.id);
      assert.equal(returned.retiredGesture,true);
      assert.equal(returned.compatible,false);
      assert.ok(!(await s.execute(lease,{operation:'catalog'})).recipes.includes(entry.id));
      await assert.rejects(s.execute(lease,{operation:'play',recipeId:entry.id}));
      await assert.rejects(s.command({action:'preview',id:entry.id,expectedRevision:1}));
      await assert.rejects(s.command({action:'enable',id:entry.id,expectedRevision:1}));
      const revised=await s.command({action:'revise',id:entry.id,expectedRevision:1,recipe:JSON.stringify(RECIPES.called)});
      await assert.rejects(s.command({action:'rollback',id:entry.id,expectedRevision:revised.revision,targetRevision:1}));
      assert.deepEqual((await s.state()).rows.find(row=>row.id===entry.id).history[0].recipe,retired);
    }
  }
});
test('B-r01 allows earlier B-r01 recipes and blocks retired models and unrelated bindings',async()=>{
  const pack=assets.readPack();
  for(const id of ['classic','b-rest','b-folded','v101','unknown']) assert.throws(()=>assets.readPack(id));
  assert.match(await assets.resolveResource('model/character.model3.json',pack),/b-r01\.model3\.json$/);
  for(const name of ['model/character.moc3','model/b-rest/character.moc3','model/../b-r01/head-v3.moc3','__proto__'])
    assert.equal(await assets.resolveResource(name,pack),null);
  const legacy={
    'b-r01':['9bf93a2c3db8a054194f1fba63f6d653b7f6d01de420c2f329d2f6c5b0310d82','86b9ce816d09e92bb1ca3cef3a1084a8c934c0099ca97734eb74fc5eef33ea94'],
  };
  for(const variant of Object.keys(legacy)){
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cp-compatible-pose-'));
    const serviceForPose=new service.ReactionService(dir,variant);
    const lease={sessionId:'fiction',turnId:'turn',connectionId:'conn',abort:new AbortController()};
    for(const binding of legacy[variant]){
      const entry=serviceForPose.save({name:'旧点头',recipe:RECIPES.understood},lease);
      serviceForPose.value.rows.find(row=>row.id===entry.id).bindingHash=binding;
      await serviceForPose.command({action:'enable',id:entry.id,expectedRevision:1});
      assert.ok((await serviceForPose.execute(lease,{operation:'catalog'})).recipes.includes(entry.id));
      serviceForPose.value.rows.find(row=>row.id===entry.id).bindingHash='0'.repeat(64);
      assert.ok(!(await serviceForPose.execute(lease,{operation:'catalog'})).recipes.includes(entry.id));
    }
  }
});
test('bounded composition rejects collisions, missing/NaN strength, overlong timelines, scripts and unknown dependencies',()=>{assert.ok(validateRecipe(RECIPES.understood));for(const s of [spec([step('gesture.acknowledge'),step('gesture.decline',.1)]),spec([step('face.unknown')]),spec([step('face.happy',0,11)]),spec([step('face.happy',0,1,1)]),spec([step('face.happy',0,1,NaN)]),spec([{...step('face.happy'),script:'evil'}]),spec(Array.from({length:7},(_,i)=>step('face.happy',i))),{...RECIPES.called,binding:'future'}])assert.throws(()=>validateRecipe(s));assert.ok(validateRecipe(spec([step('gesture.acknowledge'),step('gesture.decline',1)])));});
test('business refresh cannot restart a reaction, expression lifecycle releases and identical events coalesce',()=>{const d=driver();d.playReaction(RECIPES.understood,{id:'same'});for(let i=0;i<12;i++)d.update(.05);const age=d.getState().reaction.age;for(let i=0;i<20;i++){d.setState('idle',{reason:'unrelated refresh'});assert.equal(d.playReaction(RECIPES.understood,{id:'same'}),false);d.update(.05);}assert.ok(d.getState().reaction.age>age);assert.equal(d.getState().reaction.starts,1);assert.equal(d.expressionId,'friendly');for(let i=0;i<80;i++)d.update(.05);assert.equal(d.getState().reaction.id,null);assert.equal(d.expressionId,'auto');assert.ok(Math.abs(d.expressionWeight)<1e-6);});
test('attention holds then releases with eye before head/body, preserving follow-mouse preference',()=>{const d=driver();d.setMouse(1,1);d.update(.05);assert.ok(d.eye.x>d.head.x&&d.head.x>d.body.x);d.playReaction(spec([step('attention.away',0,.5)]),{id:'look'});for(let i=0;i<8;i++)d.update(.05);assert.ok(d.eye.x<0);for(let i=0;i<200;i++)d.update(.05);assert.ok(Math.abs(d.eye.x)<.001);assert.equal(d.settings.followMouse,true);});
test('drag/pause own the driver; business waiting refuses model recipes, real audio remains independently composed',()=>{const d=driver();d.playReaction(RECIPES.curious,{id:'curious'});d.update(.1);assert.equal(d.beginDrag(),true);assert.equal(d.getState().reaction.id,null);assert.match(d.getState().gesture,/interaction.drag/);assert.equal(d.playReaction(RECIPES.called),false);d.endDrag();for(let i=0;i<40;i++)d.update(.05);d.setState('waiting',{reason:'真实审批'});assert.equal(d.playReaction(RECIPES.called,{source:'model'}),false);d.setPaused(true);assert.equal(d.getState().reaction.id,null);d.setPaused(false);d.setState('speaking');d.playReaction(RECIPES.called,{source:'model',id:'talk'});d.setAudioLevel(.7);for(let i=0;i<10;i++)d.update(.05);assert.ok(d.getValues?d.output.ParamMouthOpenY>0:false);});
test('candidate saves never enable automatically, revisions/rollback/restart keep provenance and reject stale or incompatible records',async()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cp-reactions-')),s=new service.ReactionService(dir),p=await s.ready,lease={sessionId:'fiction',turnId:'turn',connectionId:'conn',abort:new AbortController()};const saved=await s.execute(lease,{operation:'save',name:'温和好奇',recipe:JSON.stringify(RECIPES.curious)});assert.equal(saved.enabled,false);assert.ok(!(await s.execute(lease,{operation:'catalog'})).recipes.includes(saved.id));await s.command({action:'enable',id:saved.id,expectedRevision:1});assert.ok((await s.execute(lease,{operation:'catalog'})).recipes.includes(saved.id));await s.command({action:'revise',id:saved.id,expectedRevision:2,recipe:JSON.stringify(RECIPES.called)});await s.command({action:'rollback',id:saved.id,expectedRevision:3,targetRevision:2});const r=(await new service.ReactionService(dir).state()).rows[0];assert.deepEqual(r.recipe,RECIPES.curious);assert.equal(r.source.actor,'user-preview');assert.equal(r.enabled,false);await assert.rejects(s.command({action:'preview',id:r.id,expectedRevision:1}));s.bindingHash='changed';await assert.rejects(s.command({action:'enable',id:r.id,expectedRevision:r.revision}),/不兼容/);lease.abort.abort();await assert.rejects(s.execute(lease,{operation:'play',recipeId:'called'}));});
test('authenticated agent bridge supports chat expressions and abort cannot issue a late expression',async()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cp-reaction-agent-')),a=new agentModule.AgentService({root:dir,sourceRoot:root});a.reactions=new service.ReactionService(dir);const l=await a.open({sessionId:'fiction',mode:'chat',workspace:dir,turnId:'fiction-turn'});let request;a.reactions.on('play',r=>request=r);const post=body=>fetch(l.url,{method:'POST',headers:{Authorization:'Bearer '+l.token},body:JSON.stringify({sessionId:'fiction',action:'reaction',...body})}).then(r=>r.json());try{assert.equal((await post({operation:'play',recipeId:'curious'})).ok,true);assert.equal(request.turnId,'fiction-turn');assert.equal(request.source,'model');l.close();assert.equal((await post({operation:'play',recipeId:'called'})).ok,false);}finally{await a.close();}});
test('expression tooling never marks real work active; actual work and approvals retain priority',async()=>{const a=new agentModule.AgentService({root:fs.mkdtempSync(path.join(os.tmpdir(),'cp-reaction-work-')),sourceRoot:root});try{a.note('s',{type:'tool/call',data:{callId:'expr',name:'character_reaction',arguments:'{}'}});assert.equal(a.state().active,false);a.note('s',{type:'tool/call',data:{callId:'real',name:'shell',arguments:'{}'}});assert.equal(a.state().active,true);}finally{await a.close();}});
test('complete backup retains candidates/history and reduced-motion setting without installing or executing recipes',async()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cp-reaction-backup-')),s=new service.ReactionService(dir),m=new memoryModule.MemoryService({root:path.join(dir,'memory')}),d=new dataModule.DataService({root:dir,memory:m,snapshot:()=>({'companion-settings.json':companionModule.DEFAULTS,'speech-output-settings.json':{enabled:false,voice:'Microsoft Huihui Desktop',volume:.65,rate:0,style:'natural',streaming:true},'budget-settings.json':{enabled:false,minimumCny:1}})});try{await s.ready;await s.command({action:'reduced',value:true});s.save({name:'虚构配方',recipe:RECIPES.curious},{sessionId:'fiction',turnId:'fiction'});const target=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'cp-reaction-export-')),'fixture.cpbackup');await d.export(target);const payload=path.join(dir,'check');fs.mkdirSync(payload);const manifest=await dataModule.unpack(target,payload);assert.ok(manifest.files.some(f=>f.path==='reaction-recipes.json'));const v=JSON.parse(fs.readFileSync(path.join(payload,'reaction-recipes.json')));assert.equal(v.rows[0].enabled,false);assert.equal(v.reducedMotion,true);assert.equal(dataModule.validatePayload(payload).entries,0);}finally{m.close();}});
