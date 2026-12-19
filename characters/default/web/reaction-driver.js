import {InteractionMotionDriver} from './interaction-driver.js';
import {UNITS,RECIPES,validateRecipe} from './reaction-protocol.js';
// Requests targets only; InteractionMotionDriver/NativeAvatar remain sole composers/writers.
export class ReactionMotionDriver extends InteractionMotionDriver {
  constructor(random=Math.random){super(random);this.reaction={age:0,active:null,reason:'',interrupted:'',starts:0};this.reactionClock=0;this.recent=new Map();this.pointerAge=0;this.reducedMotion=false;}
  playReaction(input,{id='temporary',reason='表达',source='local'}={}){
    const spec=validateRecipe(input),s=this.reaction;
    if(!s || this.paused || this.dragging || this.dragSettling || source==='model'&&['working','waiting','listening','error','cancelled','success'].includes(this.stateId))return false;
    if(this.reducedMotion&&source!=='preview')return false;
    if(s.active?.id===id || this.reactionClock-(this.recent.get(id)??-Infinity)<4)return false;
    if(s.active?.source==='local'&&source==='model'&&this.stateId!=='thinking')return false;
    this.stopReaction('被新反应替换');this.recent.set(id,this.reactionClock);if(this.recent.size>100)this.recent.delete(this.recent.keys().next().value);
    s.active={id,source,spec,started:new Set(),wallEnd:Date.now()+Math.max(...spec.steps.map(s=>s.at+s.duration))*1000+250};s.age=0;s.reason=String(reason).slice(0,120);s.starts++;return true;
  }
  stopReaction(reason='结束'){
    if(!this.reaction)return;
    if(this.reaction.active){this.reaction.interrupted=reason;this.setExpression('auto');if(this.clip&&!this.clip.id.startsWith('interaction.'))this.cancelGesture();}
    this.reaction.active=null;this.attentionTarget=null;
  }
  setMouse(x,y){super.setMouse(x,y);this.pointerAge=0;}
  setPaused(value){if(value)this.stopReaction('暂停');super.setPaused(value);}
  beginDrag(){this.stopReaction('用户拖动接管');return super.beginDrag();}
  setState(id,options){const changed=super.setState(id,options);if(changed&&this.reaction&&!(id==='speaking'&&this.reaction.active?.source==='model')){this.stopReaction('业务状态变化');const key={listening:'listening',waiting:'waiting',thinking:'curious'}[id];if(key)this.playReaction(RECIPES[key],{id:'state:'+id,reason:options?.reason||id});}return changed;}
  resetSettings(){this.stopReaction('用户重置');super.resetSettings();this.pointerAge=0;}
  getState(){const r=this.reaction;return {...super.getState(),reaction:r?{id:r.active?.id||null,source:r.active?.source||null,age:r.age,reason:r.reason,interrupted:r.interrupted,starts:r.starts,channels:r.active?[...new Set(r.active.spec.steps.map(s=>UNITS[s.unit].channel))]:[],reducedMotion:this.reducedMotion}:null};}
  update(delta){
    const dt=Math.max(0,Math.min(.05,Number.isFinite(delta)?delta:0)),r=this.reaction;
    if(r&&!this.paused){
      this.reactionClock+=dt;this.pointerAge+=dt;this.attentionTarget=['waiting','listening'].includes(this.stateId)?{x:0,y:.1}:this.pointerAge>1.2?{x:0,y:0}:null;
      if(r.active&&Date.now()>r.active.wallEnd)this.stopReaction('时长上限收势');
      if(r.active){r.age+=dt;
        r.active.spec.steps.forEach((s,i)=>{
          const end=s.at+s.duration;if(r.age<s.at||r.age>=end)return;
          if(!r.active.started.has(i)){r.active.started.add(i);if(s.unit.startsWith('face.'))this.setExpression(s.unit.slice(5),{strength:s.strength});else if(s.unit.startsWith('gesture.')){if(this.clip&&!this.clip.id.startsWith('interaction.'))this.cancelGesture();this.triggerGesture(s.unit,{strength:s.strength});}}
          if(UNITS[s.unit].channel==='gaze'){this.attentionTarget=s.unit==='attention.away'?{x:-.55*s.strength,y:-.15}:s.unit==='attention.user'?{x:0,y:.15*s.strength}:{x:0,y:0};}
        });
        const head=r.active.spec.steps.find(s=>UNITS[s.unit].channel==='head'&&r.age>=s.at&&r.age<s.at+s.duration);if(!head&&this.clip&&!this.clip.id.startsWith('interaction.'))this.cancelGesture();
        const face=r.active.spec.steps.find(s=>s.unit.startsWith('face.')&&r.age>=s.at&&r.age<s.at+s.duration);
        if(!face&&this.expressionId!=='auto')this.setExpression('auto');
        if(r.age>=Math.max(...r.active.spec.steps.map(s=>s.at+s.duration)))this.stopReaction('自然收势');
      }
    }
    return super.update(delta);
  }
}
