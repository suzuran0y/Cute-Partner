// Data-only expression protocol. No parameter paths, scripts or recursive recipes.
import { GESTURES } from './action-library.js';

export const REACTION_VERSION = 'reaction-v1';
export const BINDING_VERSION = 'cute-partner-character-v1';
export const UNITS = Object.freeze(Object.fromEntries([
  ['attention.user','看向你','gaze'],['attention.away','短暂移开','gaze'],['attention.release','释放关注','gaze'],
  ...['neutral','friendly','focused','curious','concerned','happy'].map(id=>['face.'+id,id,'face']),
  ['gesture.acknowledge','轻点头','head'],['gesture.decline','轻摇头','head'],['gesture.curious','轻歪头','head'],
].map(([id,label,channel])=>[id,Object.freeze({id,label,channel,minStrength:.2,maxStrength:.8})])));
export function hasRetiredGesture(recipe) {
  return Array.isArray(recipe?.steps) && recipe.steps.some(step=>['gesture.greet','gesture.explain'].includes(step?.unit));
}
export function validateRecipe(input) {
  if (!input || input.version!==REACTION_VERSION || input.binding!==BINDING_VERSION || !Array.isArray(input.steps) || !input.steps.length || input.steps.length>6) throw Error('配方版本或步数无效');
  if (hasRetiredGesture(input)) throw Error('配方包含已停用的手部动作');
  const steps=input.steps.map(s=>{
    const u=typeof s?.unit==='string' && Object.hasOwn(UNITS,s.unit)?UNITS[s.unit]:null;
    if(!u || ![s.at,s.duration,s.strength].every(Number.isFinite) || s.at<0 || s.duration<.3 || s.at+s.duration>10 || s.strength<u.minStrength || s.strength>u.maxStrength)throw Error('未知单元或时长/强度超限');
    if(Object.keys(s).some(k=>!['unit','at','duration','strength'].includes(k)))throw Error('不接受额外表达字段');
    return {unit:s.unit,at:s.at,duration:s.duration,strength:s.strength};
  });
  for(let i=0;i<steps.length;i++)for(let j=i+1;j<steps.length;j++)if(UNITS[steps[i].unit].channel===UNITS[steps[j].unit].channel && steps[i].at<steps[j].at+steps[j].duration && steps[j].at<steps[i].at+steps[i].duration)throw Error('同通道表达重叠');
  return {version:REACTION_VERSION,binding:BINDING_VERSION,steps};
}
function recipe(units) {
  return validateRecipe({version:REACTION_VERSION,binding:BINDING_VERSION,steps:units.map(unit => ({
    unit, at:0, duration:GESTURES[unit] ? Math.max(1.8,GESTURES[unit].duration) : 3, strength:.65,
  }))});
}
export const RECIPES=Object.freeze({
  called:recipe(['attention.user','face.friendly']),
  listening:recipe(['attention.user','face.focused']),
  curious:recipe(['face.curious','gesture.curious']),
  understood:recipe(['attention.user','face.friendly','gesture.acknowledge']),
  waiting:recipe(['attention.user','face.curious']),
  relax:recipe(['attention.release','face.neutral']),
});
export function reactionCatalog() {
  return {
    units: Object.values(UNITS),
    recipes: Object.keys(RECIPES),
  };
}
