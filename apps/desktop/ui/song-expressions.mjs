const unit=value=>Math.max(0,Math.min(1,value));
const ease=value=>{const t=unit(value);return t*t*(3-2*t);};

export class SongExpressions {
  constructor(random=Math.random) {
    this.random=random;
    this.remaining=[];
    this.active=null;
  }
  play(){
    if(!this.remaining.length)this.remaining=this.random()<.5?['smile1','smile2']:['smile2','smile1'];
    this.active={id:this.remaining.shift(),age:0};
    return this.active.id;
  }
  update(dt,interrupted){
    if(interrupted)this.active=null;
    if(!this.active)return null;
    this.active.age+=dt;
    const {id,age}=this.active;
    const duration=id==='smile1'?2:2.35;
    if(age>=duration){this.active=null;return null;}
    const weight=ease(Math.min(age/.4,(duration-age)/.53));
    return {id,weight,closed:id==='smile2'?ease((weight-.18)/.82):0};
  }
}
