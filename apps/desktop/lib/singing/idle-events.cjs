'use strict';
const DEFAULTS={enabled:false,idleSeconds:180,intervalSeconds:60,cooldownSeconds:900,quietStart:22,quietEnd:8,events:{hum:{enabled:true,probability:.12},performance:{enabled:true,probability:.05}}};
function validate(value={}) {
  const result={...DEFAULTS,...value,events:{hum:{...DEFAULTS.events.hum,...value.events?.hum},performance:{...DEFAULTS.events.performance,...value.events?.performance}}};
  if(typeof result.enabled!=='boolean')throw Error('空闲事件开关无效。');
  for(const [key,min,max] of [['idleSeconds',30,86400],['intervalSeconds',10,3600],['cooldownSeconds',60,86400],['quietStart',0,23],['quietEnd',0,23]])if(!Number.isInteger(result[key])||result[key]<min||result[key]>max)throw Error('空闲事件参数无效：'+key);
  let total=0;for(const row of Object.values(result.events)){if(typeof row.enabled!=='boolean'||typeof row.probability!=='number'||!Number.isFinite(row.probability)||row.probability<0||row.probability>1)throw Error('事件概率须为 0–1。');if(row.enabled)total+=row.probability;}
  if(total>1)throw Error('启用事件的概率之和不能超过 1。');
  return result;
}
class IdleEvents {
  constructor(settings,random=Math.random) { this.settings=validate(settings);this.random=random;this.reset(); }
  reset(){this.since=null;this.next=0;this.last=null;}
  tick({idle,available,hour},now=Date.now()) {
    const s=this.settings;
    if(!s.enabled||!idle||!available){this.since=null;return null;}
    if(this.since===null){this.since=now;return null;}
    const quiet=s.quietStart!==s.quietEnd&&(s.quietStart<s.quietEnd?hour>=s.quietStart&&hour<s.quietEnd:hour>=s.quietStart||hour<s.quietEnd);
    if(quiet||now-this.since<s.idleSeconds*1000||now<this.next||(this.last!==null&&now-this.last<s.cooldownSeconds*1000))return null;
    this.next=now+s.intervalSeconds*1000;
    const draw=this.random();let boundary=0;
    for(const [kind,event]of Object.entries(s.events)){if(!event.enabled)continue;boundary+=event.probability;if(draw<boundary){this.last=now;return kind;}}
    return null;
  }
}
module.exports={IdleEvents,validate,DEFAULTS};
