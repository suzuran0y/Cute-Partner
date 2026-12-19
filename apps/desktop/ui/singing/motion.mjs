const clampUnit = value => Math.max(0, Math.min(1, value));
const energy = level => clampUnit(((level ?? 0) - .025) / .875);

function smoothstep(value) {
  const amount = clampUnit(value);
  return amount * amount * (3 - 2 * amount);
}

// A critically damped response keeps position and velocity continuous as the target changes.
function follow(channel, target, dt, rate) {
  const distance = channel.value - target;
  const slope = channel.velocity + rate * distance;
  const decay = Math.exp(-rate * dt);
  channel.value = target + (distance + slope * dt) * decay;
  channel.velocity = (channel.velocity - rate * slope * dt) * decay;
}

export class SingingMotion {
  constructor() {
    this.head = {};
    this.body = {};
    this.lift = {};
    this.accent = {};
    this.highNote = {};
    this.clear();
  }

  clear() {
    this.head.value = this.head.velocity = 0;
    this.body.value = this.body.velocity = 0;
    this.lift.value = this.lift.velocity = 0;
    this.accent.value = this.accent.velocity = 0;
    this.highNote.value = this.highNote.velocity = 0;
    this.highTime = 0;
    this.tailPhase = 0;
    this.backingBaseline = 0;
    this.phase = 0;
    this.time = 0;
  }

  apply(values, signal, dt, suppressed, strength = 1, options) {
    if (suppressed) { this.clear(); return; }

    const vocal = energy(signal?.vocal);
    const backing = energy(signal?.backing);
    const vocalWeight=smoothstep((vocal-.025)/.29);
    const accent = clampUnit((backing - this.backingBaseline - .04) / .58);
    this.backingBaseline += (backing - this.backingBaseline) * (1 - Math.exp(-4 * dt));
    follow(this.head, strength * (5.5 * vocal + 1.5 * backing * (1 - .8 * vocalWeight)), dt, 9);
    follow(this.body, strength * (4.8 * backing * (1 - .88 * vocalWeight) + .75 * vocal), dt, 7);
    follow(this.lift, strength * vocal, dt, 5.5);
    follow(this.accent, strength * accent * (1 - .88 * vocalWeight), dt, 14);
    const vocalAccent=signal?.accentVocal??0;
    const loud=smoothstep((vocalAccent-.48)/.38);
    const high=smoothstep(((signal?.high??0)-.02)/.44)*smoothstep((vocalAccent-.23)/.33);
    const emphasis=Math.max(.82*loud,high);
    follow(this.highNote,Math.min(1,strength*emphasis),dt,emphasis>this.highNote.value?23:8);

    // Let the gesture finish through pauses and playback switches, independent of the new audio offset.
    if (!signal && this.head.value + this.body.value + this.lift.value + this.accent.value + this.highNote.value < .001) return;
    this.time += dt;
    this.phase += Math.PI * (.98 + .13 * Math.sin(this.time * 1.1)) * dt;
    const lean = Math.sin(this.phase + .48) * this.body.value;
    const tilt = (.87 * Math.sin(this.phase) + .13 * Math.sin(this.phase * .53 + .35)) * this.head.value;
    const phrase = this.lift.value * (.82 + .18 * Math.sin(this.phase * .64));
    const rise = .19 * Math.sin(this.phase * 1.51 + .35) * this.body.value + 3.4 * phrase;
    const nod = this.accent.value;
    const add = (key, value) => { if (Number.isFinite(values[key])) values[key] += value; };

    add('ParamBodyAngleX', lean);
    add('ParamBodyAngleZ', -.7 * lean);
    add('ParamBodyAngleY', rise - 1.3 * nod);
    add('ParamAngleZ', tilt);
    add('ParamAngleX', .28 * tilt);
    add('ParamHeadTurn', .026 * tilt);
    add('ParamAngleY', 6.1 * phrase - 3 * nod - .12 * lean);

    if(this.highNote.value<.005&&emphasis===0){this.highTime=0;this.tailPhase=0;return;}
    this.highTime+=dt;
    this.tailPhase+=dt*3.3;
    const amount=this.highNote.value;
    const sweep=Math.sin(this.highTime*8);
    const delayed=Math.sin(this.highTime*8-.53);
    const blend=(key,target)=>{
      if(Number.isFinite(values[key]))values[key]+=(target-values[key])*amount;
    };
    if(options?.tail!==false){
      blend('ParamTailSway',27*Math.sin(this.tailPhase));
      blend('ParamTailTip',23*Math.sin(this.tailPhase-.42));
    }
    if(options?.ears!==false){
      blend('ParamEarL',15+14*sweep);
      blend('ParamEarR',15+14*delayed);
    }
    add('ParamAngleY',2.4*amount);
  }
}
