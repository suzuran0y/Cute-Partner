'use strict';
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),{randomUUID,createHash}=require('node:crypto'),{EventEmitter}=require('node:events');
const character=path.resolve(__dirname,'../../../characters/default');
const {readPack,character: defaultRig}=require('./runtime-assets.cjs');
// These known revisions share the same reaction units, despite different assets.
const priorBindings = {
  // The two smile intensities preserve the existing action vocabulary.
  'b-r01': {
    current: ['01ff892479935cd8d016e9d5a4dbf04188562535adda4389d3fe4a96d9546635'],
    previous: ['4f60e6a981f595ad756c73755bd5a6e34de6a430d70ce10fab99dbef8964848f','4ff25ebafb7ebdc1f55b0c113727a970fdd81f2766e758b0f773a0d3ada85e44','3b7dfcf737483d765baf7b6d92746312c122388209cfa80f3977383b79c39120','d7db4dc9a30ea7b3fc112b44cf515d8f897ccbc67c49977aae62a18e36c181a0','86b9ce816d09e92bb1ca3cef3a1084a8c934c0099ca97734eb74fc5eef33ea94','9bf93a2c3db8a054194f1fba63f6d653b7f6d01de420c2f329d2f6c5b0310d82'],
  },
};
function validateRecords(v){if(v?.version!==1||!Array.isArray(v.rows)||v.rows.length>100||v.reducedMotion!==undefined&&typeof v.reducedMotion!=='boolean'||v.rows.some(r=>!r||typeof r.id!=='string'||!Number.isSafeInteger(r.revision)||r.revision<1||typeof r.name!=='string'||r.name.length>60||typeof r.enabled!=='boolean'||typeof r.bindingHash!=='string'||!r.recipe||!Array.isArray(r.history)||r.history.length>20||r.history.some(h=>!h||!Number.isSafeInteger(h.revision)||!h.recipe||typeof h.bindingHash!=='string'))||new Set(v.rows.map(r=>r.id)).size!==v.rows.length)throw Error('候选配方记录无效');return v;}
class ReactionService extends EventEmitter{
  constructor(root, variant=defaultRig){super();this.variant=variant;this.file=path.join(root,'reaction-recipes.json');this.value={version:1,rows:[]};this.error='';this.ready=import(pathToFileURL(path.join(character,'web/reaction-protocol.js')).href);try{if(fs.existsSync(this.file)){if(fs.statSync(this.file).size>2e6)throw Error();const v=JSON.parse(fs.readFileSync(this.file));validateRecords(v);this.value=v;}}catch{this.error='候选配方记录不可用，原文件保留';}
    this.bindingHash = this.fingerprint(readPack(variant));
  }
  fingerprint({files,displayInfo}) {
    const hash = createHash('sha256');
    for (const file of [...files].sort()) {
      if (file !== displayInfo) hash.update(file).update(fs.readFileSync(path.join(character, file)));
    }
    return hash.digest('hex');
  }
  compatible(row, protocol){
    const previous = priorBindings[this.variant];
    if (row.bindingHash !== this.bindingHash &&
        !(previous?.current.includes(this.bindingHash) && previous.previous.includes(row.bindingHash))) return false;
    try { protocol.validateRecipe(row.recipe); return true; }
    catch { return false; }
  }
  async state(){const p=await this.ready;return {version:p.REACTION_VERSION,binding:p.BINDING_VERSION,bindingHash:this.bindingHash,characterVariant:this.variant,...p.reactionCatalog(),rows:structuredClone(this.value.rows).map(row=>({...row,compatible:this.compatible(row,p),retiredGesture:p.hasRetiredGesture(row.recipe)})),reducedMotion:this.value.reducedMotion===true,error:this.error};}
  persist(next){if(this.error)throw Error(this.error);validateRecords(next);const encoded=JSON.stringify(next,null,2);if(Buffer.byteLength(encoded)>2e6)throw Error('候选记录已满，请保留备份后再整理');fs.mkdirSync(path.dirname(this.file),{recursive:true});fs.writeFileSync(this.file+'.tmp',encoded,{mode:0o600});fs.renameSync(this.file+'.tmp',this.file);this.value=next;}
  async execute(lease,input){
    lease.abort.signal.throwIfAborted();const p=await this.ready;lease.abort.signal.throwIfAborted();
    if(input.operation==='catalog'){
      const catalog=p.reactionCatalog();
      return {version:p.REACTION_VERSION,binding:p.BINDING_VERSION,units:catalog.units,recipes:[...catalog.recipes,...this.value.rows.filter(r=>r.enabled&&this.compatible(r,p)).map(r=>r.id)]};
    }
    if(this.available&&!this.available())throw Error('资料操作期间表达暂不可用');
    if(!['play','save'].includes(input.operation))throw Error('表达操作无效');
    if((lease.reactionWrites||0)>=4)throw Error('本轮表达请求已达上限');
    let raw=input.recipe;if(typeof raw==='string'){if(raw.length>5000)throw Error('配方过大');raw=JSON.parse(raw);}
    const candidate=input.recipeId?this.value.rows.find(r=>r.id===input.recipeId&&r.enabled&&this.compatible(r,p)):null;
    const preset=Object.hasOwn(p.RECIPES,input.recipeId)?p.RECIPES[input.recipeId]:undefined;
    const recipe=p.validateRecipe(input.recipeId?(preset||candidate?.recipe):raw);
    lease.reactionWrites=(lease.reactionWrites||0)+1;
    if(input.operation==='save')return this.save({recipe,name:input.name}, {sessionId:lease.sessionId,turnId:lease.turnId,connectionId:lease.connectionId});
    const id=randomUUID();this.emit('play',{id,key:'model:'+createHash('sha256').update(JSON.stringify(recipe)).digest('hex'),recipe,source:'model',sessionId:lease.sessionId,turnId:lease.turnId,expiresAt:Date.now()+2000});return {id,status:'requested',message:'已请求本地表达，能否播放以宿主状态和渲染回执为准；不代表任务成功'};
  }
  save({id,expectedRevision,name,recipe},source){
    if(typeof name!=='string'||!name.trim()||name.length>60)throw Error('配方名称需1至60字');
    const next=structuredClone(this.value),previous=id?next.rows.find(r=>r.id===id):null;
    if(id&&(!previous||previous.revision!==expectedRevision))throw Error('候选版本已变化');
    if(!id&&next.rows.length>=100)throw Error('候选配方已满');
    const row=previous||{id:randomUUID(),revision:0,history:[],enabled:false};
    if(previous)row.history.push({revision:row.revision,recipe:row.recipe,bindingHash:row.bindingHash,source:row.source,at:row.at});
    Object.assign(row,{name:name.trim(),recipe,source,revision:row.revision+1,bindingHash:this.bindingHash,enabled:false,at:Date.now()});row.history=row.history.slice(-20);if(!previous)next.rows.push(row);this.persist(next);return {id:row.id,revision:row.revision,status:'candidate',enabled:false};
  }
  async command(input){const p=await this.ready;if(input.action==='stop'){this.emit('stop');return true;}if(input.action==='reduced'){if(typeof input.value!=='boolean')throw Error('动态选项无效');this.persist({...structuredClone(this.value),reducedMotion:input.value});this.emit('reduced',input.value);return true;}
    if(input.action==='preview-builtin'){if(!Object.hasOwn(p.RECIPES,input.id))throw Error('当前角色资源不支持此配方');this.emit('play',{id:'preview:'+randomUUID(),recipe:p.RECIPES[input.id],source:'preview',expiresAt:Date.now()+2000});return true;}
    if(input.action==='preview-edit'){
      const recipe=p.validateRecipe(input.recipe);
      this.emit('play',{id:'preview:'+randomUUID(),recipe,source:'preview',expiresAt:Date.now()+2000});
      return true;
    }
    if(input.action==='create'){
      if(typeof input.recipe!=='string'||input.recipe.length>5000)throw Error('配方数据无效。');
      return this.save({name:input.name,recipe:p.validateRecipe(JSON.parse(input.recipe))},{actor:'user-preview'});
    }
    const row=this.value.rows.find(r=>r.id===input.id);if(!row||row.revision!==input.expectedRevision)throw Error('候选版本已变化');
    if(input.action==='preview'){if(!this.compatible(row,p))throw Error('配方与当前动作目录不兼容');this.emit('play',{id:'preview:'+randomUUID(),recipe:p.validateRecipe(row.recipe),source:'preview',expiresAt:Date.now()+2000});return true;}
    const next=structuredClone(this.value),r=next.rows.find(r=>r.id===row.id);
    if(input.action==='enable'||input.action==='disable'){if(input.action==='enable'&&!this.compatible(r,p))throw Error('配方与当前动作目录不兼容');r.enabled=input.action==='enable';r.revision++;}
    else if(input.action==='revise'){return this.save({id:r.id,expectedRevision:r.revision,name:input.name||r.name,recipe:p.validateRecipe(JSON.parse(input.recipe))},{actor:'user-preview'});}
    else if(input.action==='rollback'){const old=r.history.find(h=>h.revision===input.targetRevision);if(!old||!this.compatible(old,p))throw Error('旧版本不兼容');r.history.push({revision:r.revision,recipe:r.recipe,bindingHash:r.bindingHash});r.recipe=p.validateRecipe(old.recipe);r.bindingHash=old.bindingHash;r.revision++;r.enabled=false;r.history=r.history.slice(-20);}
    else throw Error('配方管理操作无效');this.persist(next);if(input.action==='disable')this.emit('stop');return {id:r.id,revision:r.revision,enabled:r.enabled};
  }
}
module.exports={ReactionService,validateRecords};
