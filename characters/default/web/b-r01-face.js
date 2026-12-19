// Input convention matches presence.mjs. +x is screen right, +y is up.
// All timers are in seconds. The pose driver never writes ParamHairFront.
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const ease=x=>(x=clamp(x),x*x*x*(10+x*(-15+6*x)));
const env=(x,rise,hold,fall)=>ease(x/rise)*(1-ease((x-rise-hold)/fall));
const dt=1/60;
class Spring{
  x=0; v=0;
  step(target,w,damping=1,max=Infinity){
    this.v=clamp(this.v+dt*(w*w*(target-this.x)-2*damping*w*this.v),-max,max);
    this.x+=this.v*dt;return this.x;
  }
}
export class FaceDriver {
  constructor({random=Math.random,auto=true}={}){
    this.random=random;this.auto=auto;
    this.time=0;this.x=this.y=0;this.lookX=this.lookY=0;
    this.headX=new Spring();this.headY=new Spring();
    this.eyeX=new Spring();this.eyeY=new Spring();
    this.browL=new Spring();this.browR=new Spring();
    this.cheek=new Spring();this.mouth=new Spring();
    this.blinkAt=-10;this.smileAt=-10;this.hold=.46;this.length=1;this.closure=1;
    this.nextBlink=2.5+random()*1.65;this.shift=0;this.glanceAt=-10;
    this.arousal=0;this.blinkDue=Infinity;this.join=false;this.reopening=1;
  }
  setMouse(x,y){
    if(!Number.isFinite(x)||!Number.isFinite(y))return;
    const soften=v=>Math.tanh(v*1.12);
    this.x=soften(x);this.y=soften(y);
  }
  blink(){
    if(this.time-this.blinkAt<.68||this.time<this.smileAt+1.37+this.hold)return false;
    this.blinkAt=this.time;this.length=.93+this.random()*.14;
    this.nextBlink=this.time+3.1+this.random()*2.7;
    this.blinkDue=Infinity;return true;
  }
  // A full smile remains available to the song finale. Taps can instead
  // keep a visible iris while the cheek raises the lower lid.
  smile(closure=1){
    const elapsed=this.time-this.smileAt;
    if(elapsed<.51+this.hold){
      this.hold=Math.max(this.hold,elapsed-.12);
    }else if(elapsed<1.1+this.hold)return false;
    else{
      this.closure=clamp(closure);
      this.hold=.44+this.random()*.12;
      const phase=(this.time-this.blinkAt)/this.length;
      this.smileAt=this.time+(phase>=.227&&phase<.61?(.61-phase)*this.length:0);
      // If closing already, continue the same blink into the smile.
      this.join=phase<.227;
      this.reopening=1-ease((phase-.17)/.205);
    }
    this.blinkDue=Infinity;
    this.nextBlink=this.smileAt+this.hold+2.5+this.random()*1.45;
    return true;
  }
  tick(){
    const t=this.time+=dt;
    const dx=this.x-this.lookX,dy=this.y-this.lookY;
    const speed=Math.hypot(dx,dy*.65);
    this.arousal+=((Math.min(1,speed*1.28))-this.arousal)*(speed>this.arousal?.19:.052);
    if(speed>.37&&t-this.glanceAt>.76){
      this.glanceAt=t;this.shift=Math.sign(dx);
      if(this.auto&&t>this.nextBlink-1.13&&t-this.smileAt>this.hold+1.55)this.blinkDue=t+.105;
    }
    if(this.auto&&(t>=this.nextBlink||t>=this.blinkDue))this.blink();
    const speedGain=this.speed??1;
    this.lookX+=dx*(1-.8465**speedGain);this.lookY+=dy*(1-.866**speedGain);
    const u=t-this.smileAt,b=(t-this.blinkAt)/this.length;
    const lift=env(u,.50,this.hold+.11,.8);
    const blush=this.cheek.step(lift,13);
    const mouth=this.mouth.step(env(u+.035,.4,this.hold+.2,.73),16);
    const pitch=env(u,.28,.01,.36)*1.52-env(u-.31,.42,.02,.61)*3.8;
    const yaw=this.headX.step(this.lookX*26.2,9,.81,91);
    const vertical=this.headY.step(this.lookY*14+pitch-.95*this.arousal,8.3,.86,47);
    // Fast pursuit, then partial re-centering as the head catches up.
    const ex=this.eyeX.step(clamp(this.x*1.15-yaw*.029,-.94,.94),25,.89,6.6);
    const ey=this.eyeY.step(clamp(this.y*.91-vertical*.032,-.83,.83),22,.9,5.4);
    const p={ParamAngleX:yaw,ParamAngleY:vertical,ParamEyeBallX:ex,ParamEyeBallY:ey,
      ParamCheek:clamp(.88*blush+.09*this.arousal),ParamMouthForm:clamp(.88*mouth+.1*this.arousal)};
    for(const side of ['R','L']){
      const left=side==='L',lag=left?.008:0;
      const hold=this.reopening+(1-this.reopening)*ease(u/.09);
      const partial=this.closure<1;
      const blink=!partial&&this.join&&u<1.3+this.hold?ease((b-lag)/.12)*hold*(1-ease((u-.47)/.1)):env(b-lag,.12,.05,.205);
      let smile=env(u-.063-lag,.378,this.hold,.54);
      let arc=env(u-.181-lag,.406,this.hold-.125,.495);
      if(partial){
        // Lead with the curved lower lid. A blink already in progress
        // reopens into the smile without prolonging the closed frame.
        const rise=this.join?ease((u-lag)/.16):ease((u-.070-lag)/.355);
        const relax=1-ease((u-.415-lag-this.hold)/.565);
        const settle=1+.07*env(u-.25-lag,.17,0,.34);
        smile=this.closure*rise*relax*settle;
        arc=env(u-.022-lag,.355,this.hold+.054,.61);
      }
      const rest=1-.078*Math.max(0,-ey)-.038*blush;
      const open=clamp(rest*(1-blink)*(1-smile));
      p['ParamEye'+side+'Open']=open<.001?0:open;
      p['ParamEye'+side+'Smile']=.945*arc;
      const v=u-(left?.037:0);
      const brow=(left?this.browL:this.browR);
      const follow=.14*ey+this.arousal*(this.shift===(left?1:-1)?.37:.225);
      p['ParamBrow'+side+'Y']=brow.step(follow-.16*blink+
        (left?.315:.383)*env(v,.28,.035,.37)-.13*arc+.23*env(v-.31-this.hold,.33,.07,.54),18,.91);
    }
    return p;
  }
}
