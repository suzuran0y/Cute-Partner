import { CubismPhysics } from './sdk/physics/cubismphysics.js';
import { FaceDriver } from './b-r01-face.js';
import { bodyMotion } from './b-r01-body.js';
import { TUNING, clamp } from './driver.js';

const unit = x => clamp(x, 0, 1);
const ease = x => (x=unit(x), x*x*(3-2*x));
const PPU = 1086, X = 543, Y = 724;
const nativePoint = (x,y) => ({ x:(x-X)/PPU, y:(Y-y)/PPU });

// The original closed smile lives in the base texture. Update only its tiny
// UV patch, so the native MouthForm and AngleX/Y mesh also deform speech.
// The texture in the resource pack and the closed mouth remain untouched.
function speechPatch(gl, texture, atlas) {
  const tile = document.createElement('canvas'), original = document.createElement('canvas');
  tile.width = original.width = 88; tile.height = original.height = 58;
  const left = 529, top = 625;
  original.getContext('2d').drawImage(atlas,left,top,88,58,0,0,88,58);
  const c = tile.getContext('2d');
  let previous=0;
  return (level,release,expression) => {
    const amount=Math.round(unit(level)*96);
    const relaxed=Math.round(unit(release)*48);
    const smile=Math.round(unit(expression)*24);
    const step=amount*2048+relaxed*32+(amount||relaxed?smile:0);
    if(step===previous)return;
    c.clearRect(0,0,88,58);c.drawImage(original,0,0);
    if(step){
      const open=amount/96,free=relaxed/48,joy=smile/24;
      // Let the corners settle before the jaw opens. Pauses belong to the
      // current phrase, except for a deliberate smile (e.g. after singing).
      const round=ease((open-.08)/.84);
      const neutral=unit(Math.max(free,ease(open/.25))*(1-joy*.84));
      const w=24.5-neutral*(4.6+round*3.7)-2.8*open*(1-neutral);
      const lift=(1-neutral)*6.9+(1.65-.85*round)*neutral;
      const gap=19.8*open*(.88+.12*open)+joy*open*2.4;
      const y=29.2-lift+(.14*neutral-.04)*gap;
      c.drawImage(original,12,14,64,2,12,16,64,22);
      c.save();c.translate(44.5,y);
      c.lineJoin='round';c.lineCap='round';
      const lip=new Path2D();
      const arch=lift-(.36+.08*round)*gap;
      const drop=lift+gap*(.64-.08*round);
      const shoulder=.38+(.29+.22*neutral)*ease(open/.55);
      lip.moveTo(-w,0);
      lip.bezierCurveTo(-w*shoulder,arch*4/3,w*shoulder,arch*4/3,w,0);
      if(amount){
        lip.bezierCurveTo(w*shoulder,drop*4/3,-w*shoulder,drop*4/3,-w,0);
        lip.closePath();
      }
      c.strokeStyle='rgba(255,248,236,.60)';c.lineWidth=4.4;c.stroke(lip);
      if(amount){
        const ink=c.createLinearGradient(0,arch,0,drop);
        ink.addColorStop(0,'#642c34');ink.addColorStop(1,'#bd5654');
        c.fillStyle=ink;c.fill(lip);
        c.save();c.clip(lip);
        c.fillStyle='#f69289';c.beginPath();
        c.ellipse(0,drop+.04*gap,w*.84,gap*.40*ease(open/.39),0,0,Math.PI*2);
        c.fill();c.restore();
      }
      const line=c.createLinearGradient(-w,0,w,0);
      line.addColorStop(0,'#522423');line.addColorStop(.5,amount?'#8f403b':'#cd6c4b');line.addColorStop(1,'#522423');
      c.strokeStyle=line;c.lineWidth=2.05+.24*open;c.stroke(lip);c.restore();
    }
    const bound=gl.getParameter(gl.TEXTURE_BINDING_2D);
    const premultiplied=gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL);
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    gl.texSubImage2D(gl.TEXTURE_2D,0,left,top,gl.RGBA,gl.UNSIGNED_BYTE,tile);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,premultiplied);
    gl.bindTexture(gl.TEXTURE_2D,bound);
    previous=step;
  };
}


export function installR01(avatar,atlas,physicsData) {
  const {driver,model,gl,textures}=avatar;
  if(model.getModel().canvasinfo.PixelsPerUnit!==PPU)throw Error('B-r01 画布规格不符');
  avatar.neutralFootY=nativePoint(543,1428).y;
  avatar.neutralHead=nativePoint(550,82);
  avatar.neutralCrown=nativePoint(550,28);
  const {deform,pick}=bodyMotion(model,gl,textures[0],atlas);
  const mouth=speechPatch(gl,textures[0],atlas);
  const physics=CubismPhysics.create(physicsData,physicsData.byteLength);
  physics.stabilization(model);
  // Keep the shared Cubism expression intact for older rigs. The native
  // expression mixer handles entry, strength and release, even mid-blink.
  const library=driver.library,happy=library?.expressions?.happy;
  if(happy){
    const Parameters=happy.Parameters.map(p=>
      p.Id==='ParamEyeLOpen'||p.Id==='ParamEyeROpen'?{...p,Value:.53}:p);
    driver.library={...library,expressions:{...library.expressions,happy:{...happy,Parameters}}};
  }
  const face=new FaceDriver({auto:false});
  const hair=avatar.entries.get('ParamHairFront').handle;
  let pose=face.tick(),clock=0,blink=false,lastTap=null,lastSong=null;
  let motionStep=0;
  // Touch accents are short and independent of the longer idle/song actions.
  // An ear can settle while the other is touched; repeats never queue.
  const ages={EarL:Infinity,EarR:Infinity,Tail:Infinity};
  const touch={EarL:0,EarR:0,Tail:0};
  function accents(values,dt){
    const gain=driver.options.dynamicAmplitude;
    for(const part of ['EarL','EarR','Tail']){
      const tail=part==='Tail',duration=tail?1.04:.63;
      const enabled=tail?driver.options.tail:driver.options.ears;
      const age=ages[part]+=dt;
      if(!enabled||age>=duration){
        ages[part]=Infinity;touch[part]=0;continue;
      }
      const u=age/duration;
      // Brisk lift, slower return through rest and a small damped rebound.
      const pulse=Math.sin(Math.PI*(u*3.85-u*u))*(1-ease((u-.10)/.90))*Math.exp(-1.22*u);
      const value=pulse*gain*(tail?18:16);
      touch[part]=value;
      const key=tail?'ParamTailSway':'Param'+part;
      values[key]=clamp(values[key]+value,-30,30);
    }
  }
  let speech=0,phrase=0,joy=0;
  return {
    touch,
    partAt(nx,ny){
      const {xScale,yScale,yOffset}=avatar.placement();
      return pick((nx*2-1)/xScale,(1-ny*2-yOffset)/yScale);
    },
    tap(part,direction){
      if(driver.paused||!driver.expressiveAllowed())return false;
      if(part==='face')return driver.options.face&&driver.triggerGesture('interaction.tap',{direction});
      if(!Object.hasOwn(ages,part)||Number.isFinite(ages[part]))return false;
      if(!(part==='Tail'?driver.options.tail:driver.options.ears))return false;
      ages[part]=0;
      return true;
    },
    compose(values,dt,song) {
      const {settings,options,offset,clip,reducedMotion}=driver;
      const attention=driver.fixed??driver.attentionTarget??(settings.followMouse?driver.mouse:null);
      const gain=reducedMotion?.42:1;
      const stateMix=1-unit(driver.pose.weight*driver.stateWeight);
      const active=options.face&&!reducedMotion;
      face.setMouse(attention?.x??0,attention?.y??0);
      face.speed=settings.followSpeed;
      // Consume the desktop blink timer once. Never apply both lid curves.
      if(driver.blinkAge!==null&&!blink)face.blink();
      blink=driver.blinkAge!==null;
      motionStep=driver.paused?0:dt;
      if(active&&clip?.id==='interaction.tap'&&clip!==lastTap)face.smile(.245);
      accents(values,motionStep);
      // Match the two end-of-song expressions even when idle gestures are reduced.
      if(options.face&&song?.id==='smile2'&&lastSong!=='smile2')face.smile();
      lastTap=clip;lastSong=song?.id;
      clock+=driver.paused?0:dt;
      while(clock+1e-8>=1/60){pose=face.tick();clock-=1/60}
      const weight=unit(driver.expressionWeight*driver.faceWeight);
      // Replace just the mouse component. Keep task offsets, gestures and
      // vocal performance intact, including head-turn/pitch motion aliases.
      for(const [axis,key] of [['X','x'],['Y','y']]){
        const angle='ParamAngle'+axis,eye='ParamEyeBall'+axis;
        const pursuit=settings.head?pose[angle]*settings.linkage*gain:0;
        values[angle]+=stateMix*(pursuit-driver.head[key]*TUNING.headGain[key]);
        values[eye]+=stateMix*((settings.eye?pose[eye]:0)-driver.eye[key]);
      }
      values.ParamAngleX+=gain*(offset?.ParamHeadTurn??0)*23;
      values.ParamAngleY-=gain*(offset?.ParamHeadPitch??0)*22;
      const speaking=driver.stateId==='speaking';
      if(driver.audioLevel>.018)phrase=.15;
      else phrase=Math.max(0,phrase-motionStep);
      const target=speaking||phrase>0?1:0;
      speech+=(target-speech)*(1-Math.exp(-motionStep/(target?.056:.125)));
      joy=Math.max(pose.ParamEyeLSmile*driver.faceWeight,song?.id==='smile2'?song.weight:0,
        ease((values.ParamMouthForm-.42)/.52));
      if(speaking)values.ParamMouthForm*=1-speech*(1-joy);
      values.ParamCheek=unit(pose.ParamCheek*driver.faceWeight+.32*Math.max(0,values.ParamMouthForm));
      values.ParamMouthForm+=pose.ParamMouthForm*driver.faceWeight*(1-weight)*(1-Math.abs(values.ParamMouthForm));
      for(const side of ['R','L']){
        const open='ParamEye'+side+'Open',smile='ParamEye'+side+'Smile',brow='ParamBrow'+side+'Y';
        const expression=1+((driver.expressionValues[open]??1)-1)*weight;
        values[open]=pose[open]*expression*(song?.id==='smile1'?1-.1*song.weight:1);
        values[smile]=Math.max(values[smile],pose[smile]*driver.faceWeight);
        values[brow]+=pose[brow]*driver.faceWeight*(1-weight)*gain;
      }
    },
    solve(written,dt){
      if(dt>0&&!driver.paused)physics.evaluate(model,dt);
      written.ParamHairFront=model.getParameterValueById(hair);
    },
    paint(written,values){
      mouth(written.ParamMouthOpenY,speech,joy);
      deform(written,values,driver.reducedMotion,motionStep);
    },
    dispose(){physics.release()}
  };
}
