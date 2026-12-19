// B-r01. The neutral sheet is 1086 x 1448 with a 13 px atlas gutter.
// Only the live WebGL texture is changed. Store the free ends below the
// original artwork. Fins draw behind the curls, the forelock above the lace.
const unit = x => Math.min(1, Math.max(0, x));
const ease = x => (x = unit(x), x*x*(3-2*x));
const PPU = 1086, X = 543, Y = 724, N = 2048;
const parts = [
  {id:'EarR', x:76, y:492, w:112, h:112, u:40, root:177, axis:538, sign:-1},
  {id:'EarL', x:910, y:492, w:112, h:112, u:176, root:920, axis:538, sign:1},
  {id:'Tail', x:916, y:988, w:144, h:144, u:312, root:926, axis:1060, sign:1},
  {id:'Tuft', x:284, y:12, w:184, h:168, u:488, root:457, axis:56, sign:-1},
];
const atlasY=1632;
// The hooked tip crosses the top of the first lace scallop. These are
// inclusive scanline boundaries on the neutral artwork, starting at y=147.
const hookEnd=[316,316,316,316,316,317,317,317,318,318,319,319,320,321,322,324,326,328,330,332,335,338,346,344,338];
const hookStart=[306,306,309,311,313,315,317,320,322,326,334];
function tuftEdge(x,y){
  if(y>=147)return x<=(hookEnd[y-147]??0)&&x>=(hookStart[y-161]??0);
  if(x<=316)return true;
  if(x<356)return y<129-(x-317)*1.12;
  if(x<399)return y<85;
  return y<Math.max(57,85-(x-399)*.63);
}
function underHook(pixels,x,y,k,stride){
  // Continue the edge between the two visible ends of the scallop.
  const border=Math.round(318-(y-152)*.84);
  if(x<border){pixels[k+3]=0;return}
  if(x<border+4){pixels.set([24,19,36,255],k);return}
  const below=k+(175-y)*stride+Math.max(0,318-x)*4;
  pixels.set(pixels.subarray(below,below+4),k);
}
function freeEdge(part,x,y) {
  const d=(x-part.root)*part.sign;
  if(d< -2)return false;
  if(part.id==='Tuft')return tuftEdge(x,y);
  if(part.id==='Tail'){
    // Follow the dark boundary below the overlapping hair loop.
    const top=x<934?1034:x<962?1034-(x-934)*.51:1019.6-Math.min(26,(x-962)*.81);
    return y>=top && y<1119;
  }
  if(y<492)return false;
  if(part.sign<0)return y<Math.min(591,587+(x-150)*.52)||x<144&&y<584;
  return y<Math.min(592,587+(944-x)*.58)||x>950&&y<581;
}
// The blush hatching is in the two cheek textures, not in the face or the
// eyelids. Filter the isolated, premultiplied tiles once at load time. Their
// native mesh, opacity curves, and all other atlas pixels stay untouched.
function softenCheeks(model,gl,atlas){
  const ids=model.getModel().drawables.ids;
  const src=document.createElement('canvas'),dst=document.createElement('canvas');
  for(const id of ['CheekL','CheekR']){
    const uv=model.getDrawableVertexUvs(ids.indexOf(id));
    let x=N,y=N,right=0,bottom=0;
    for(let i=0;i<uv.length;i+=2){
      const u=Math.round(N*uv[i]),v=Math.round(N*(1-uv[i+1]));
      x=Math.min(x,u);y=Math.min(y,v);right=Math.max(right,u);bottom=Math.max(bottom,v);
    }
    const w=right-x,h=bottom-y;
    if(w!==172||h!==110)throw Error('B-r01 腮红图层规格不符');
    src.width=dst.width=w;src.height=dst.height=h;
    src.getContext('2d').drawImage(atlas,x,y,w,h,0,0,w,h);
    const ctx=dst.getContext('2d');
    ctx.filter='blur(5.5px)';
    ctx.drawImage(src,0,0);
    gl.texSubImage2D(gl.TEXTURE_2D,0,x,y,gl.RGBA,gl.UNSIGNED_BYTE,dst);
  }
}
function splitTexture(model,gl,texture,atlas){
  const source=atlas.getContext('2d');
  const oldTexture=gl.getParameter(gl.TEXTURE_BINDING_2D);
  const premultiply=gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL);
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  const tile=document.createElement('canvas'),ctx=tile.getContext('2d');
  function upload(pixels,x,y){
    ctx.putImageData(pixels,0,0);
    gl.texSubImage2D(gl.TEXTURE_2D,0,x,y,gl.RGBA,gl.UNSIGNED_BYTE,tile);
  }
  try{
    softenCheeks(model,gl,atlas);
    for(const p of parts){
      tile.width=p.w;tile.height=p.h;
      const base=source.getImageData(p.x+13,p.y+13,p.w,p.h);
      const tip=ctx.createImageData(p.w,p.h);
      const reserved=source.getImageData(p.u,atlasY,p.w,p.h);
      if(reserved.data.some((v,i)=>i%4===3&&v>0))throw Error('B-r01 耳尾图集位置已占用');
      for(let j=0;j<p.h;j++)for(let i=0;i<p.w;i++){
        const x=p.x+i,y=p.y+j,k=(j*p.w+i)*4;
        if(!freeEdge(p,x,y))continue;
        tip.data.set(base.data.subarray(k,k+4),k);
        // A tiny overlap on the pinned joint prevents a bilinear seam.
        if(p.id==='Tuft'&&y>=152)underHook(base.data,x,y,k,p.w*4);
        else if((x-p.root)*p.sign>=1)base.data[k+3]=0;
      }
      upload(tip,p.u,atlasY);upload(base,p.x+13,p.y+13);
    }
  }finally{
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,premultiply);
    gl.bindTexture(gl.TEXTURE_2D,oldTexture);
  }
}

// Bind the joint grid to the native surface by barycentric coordinates.
// Its first columns remain welded to the parent at every head angle.
function makeJoints(model,base,neutral){
  const cols=73,rows=64,uv=model.getDrawableVertexUvs(base);
  const original=model.getDrawableVertexIndices(base);
  const positions=Array.from(uv),triangles=[],front=[],joints=[];
  const xs=Array.from({length:cols},(_,i)=>neutral[i*2]*PPU+X);
  const ys=Array.from({length:rows},(_,j)=>Y-neutral[j*cols*2+1]*PPU);
  const cell=(axis,x)=>Math.max(0,axis.findIndex(n=>n>=x)-1);
  for(const part of parts){
    const nx=part.w/8,ny=part.h/8;
    const order=part.id==='Tuft'?front:triangles;
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const k=positions.length/2, x=part.x+i*8,y=part.y+j*8;
      const a=cell(xs,x),b=cell(ys,y),n=b*cols+a;
      const fx=(x-xs[a])/(xs[a+1]-xs[a]),fy=(y-ys[b])/(ys[b+1]-ys[b]);
      const span=(x-part.root)*part.sign;
      const d=Math.max(0,span),z=y-part.axis;
      const reach=part.id==='Tuft'?ease((y-49)/106):unit(d/(part.id==='Tail'?114:82));
      const follow=part.id==='Tuft'?ease((d-5)/119):ease(d/(part.id==='Tail'?94:71));
      const segment=fx>fy?n+1:n+cols;
      joints.push({part,k:2*k,d,z,reach,follow,start:2*n,mid:2*segment,end:2*(n+cols+1),
        w0:1-Math.max(fx,fy),w1:Math.abs(fx-fy),w2:Math.min(fx,fy)});
      positions.push((part.u+8*i)/N,1-(atlasY+8*j)/N);
      if(i<nx&&j<ny)order.push(k+nx+2,k+1,k,k,k+nx+1,k+nx+2);
    }
  }
  const indices=new Uint16Array(triangles.length+original.length+front.length);
  indices.set(triangles);indices.set(original,triangles.length);
  indices.set(front,triangles.length+original.length);
  const uvs=new Float32Array(positions);
  const expose=(name,data)=>{
    const read=model[name].bind(model);
    model[name]=i=>i===base?data:read(i);
  };
  expose('getDrawableVertexUvs',uvs);
  expose('getDrawableVertexIndices',indices);
  expose('getDrawableVertexIndexCount',indices.length);
  expose('getDrawableVertexCount',uvs.length/2);
  return {joints,buffer:new Float32Array(uvs.length)};
}

// Two damped sections. The root follows the native head immediately. Only
// the free arc and tip get inertia, in radians relative to their parent.
function tuftSpring(){
  let previous,arc=0,arcSpeed=0,tip=0,tipSpeed=0,time=0;
  return (p,v,dt,quiet)=>{
    const turn=p.ParamAngleX+.58*p.ParamAngleY-.72*p.ParamAngleZ;
    if(previous===undefined)previous=turn;
    const delta=turn-previous;previous=turn;
    if(dt>0){
      const speed=Math.min(135,Math.max(-135,delta/dt));
      const impulse=(v.ParamEarL+v.ParamEarR)*.0032;
      const steps=Math.ceil(dt*120),h=dt/steps;
      for(let n=0;n<steps;n++){
        time+=h;
        const idle=.021*Math.sin(time*2.21)+.012*Math.sin(time*3.65)+.034*p.ParamBreath;
        const target=(idle+impulse)*(1-.34*quiet)+speed*.00105;
        arcSpeed+=((target-arc)*196-16*arcSpeed)*h;
        arc+=arcSpeed*h;
        tipSpeed+=((arc-tip)*255-16*tipSpeed)*h;
        tip+=tipSpeed*h;
      }
    }
    return {arc,tip};
  };
}

// Resolve one pointer press on the final posed triangles. HeadBase includes
// the extra fin meshes. Visit the last drawn triangles first so that curls
// hide the moving tips. Never use this as the drag or click-through mask.
function makePicker(model,atlas,base,fringe){
  const source=atlas.getContext('2d');
  const pixel=(x,y)=>source.getImageData(x,y,1,1).data;
  const tailRoot=[[902,942],[904,965],[933,1001],[934,1029],
    [950,1034],[926,1107],[861,1123],[855,1118],[876,1080],
    [851,1041],[844,1011],[858,974],[877,955]];
  const inside=(x,y,poly)=>{
    let hit=false;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++){
      const [a,b]=poly[i],[c,d]=poly[j];
      if((b>y)!==(d>y)&&x<a+(y-b)*(c-a)/(d-b))hit=!hit;
    }
    return hit;
  };
  function basePart(u,v){
    const joint=v>=atlasY;
    const p=joint?parts.find(p=>u>=p.u&&u<p.u+p.w&&v<atlasY+p.h):null;
    if(joint&&!p)return null;
    const x=p?p.x+u-p.u:u-13,y=p?p.y+v-atlasY:v-13;
    if(p&&!freeEdge(p,x,y))return null;
    const [r,g,b,a]=pixel(x+13,y+13);
    if(a<42)return null;
    if(p)return p.id==='Tuft'?'body':p.id;
    if(y>=492&&y<=1132){
      for(const fin of parts){
        if(x>=fin.x&&x<fin.x+fin.w&&y>=fin.y&&y<fin.y+fin.h&&
          (x-fin.root)*fin.sign>=1&&freeEdge(fin,x,y))return null;
      }
    }
    if(x>841&&y>940&&inside(x,y,tailRoot))return 'Tail';
    if(y>=516&&y<590&&r>142&&g>138){
      if(x>=176&&x<214&&y>521+(x-176)*.36)return 'EarR';
      if(x>862&&x<=921&&y>528+(921-x)*.3)return 'EarL';
    }
    // The eyes and cheek paint sit above the skin, the moving bangs cast
    // their own silhouette. Include the ink of the nose and mouth.
    if(x>321&&x<805&&y>=345&&y<704&&
      ((r>153&&r>b+7&&r>g+4)||(x>506&&x<617&&y>575&&y<653)))return 'face';
    return 'body';
  }
  function sample(index,x,y,read){
    const pos=model.getDrawableVertices(index),uv=model.getDrawableVertexUvs(index);
    const idx=model.getDrawableVertexIndices(index);
    for(let i=idx.length-3;i>=0;i-=3){
      const a=2*idx[i],b=2*idx[i+1],c=2*idx[i+2];
      const ax=pos[a],ay=pos[a+1];
      if(x<Math.min(ax,pos[b],pos[c])||x>Math.max(ax,pos[b],pos[c])||
         y<Math.min(ay,pos[b+1],pos[c+1])||y>Math.max(ay,pos[b+1],pos[c+1]))continue;
      const bx=pos[b]-ax,by=pos[b+1]-ay,cx=pos[c]-ax,cy=pos[c+1]-ay;
      const det=bx*cy-by*cx;
      if(Math.abs(det)<1e-11)continue;
      const s=((x-ax)*cy-(y-ay)*cx)/det,t=((y-ay)*bx-(x-ax)*by)/det;
      if(s< -1e-5||t< -1e-5||s+t>1.00001)continue;
      const u=uv[a]*(1-s-t)+uv[b]*s+uv[c]*t;
      const v=uv[a+1]*(1-s-t)+uv[b+1]*s+uv[c+1]*t;
      const hit=read(Math.floor(u*N),Math.floor((1-v)*N));
      if(hit)return hit;
    }
    return null;
  }
  return (x,y)=>{
    const part=sample(base,x,y,basePart);
    if(part==='face'&&sample(fringe,x,y,(u,v)=>pixel(u,v)[3]>60))return 'body';
    return part||'body';
  };
}

// Head-v3 has 53 columns and seven rows in each upper lash. In the
// closing part of a blink, narrow the aperture about a point near the
// inner corner. This draws the long temple end in more than the nose end.
// The rim and the white clipping mask follow the same posed axis.
function closeEye(layers,left,open,smile,offsets){
  const v=layers[0];
  if(open>=.80||v.length!==742)return;
  const seal=1-ease(open/.80);
  const inner=v[2*(159+(left?0:52))],outer=v[2*(159+(left?52:0))];
  const pivot=inner+(outer-inner)*.185;
  const shrink=.33*seal;
  // The lid, lower rim and iris mask share one vertical displacement
  // for both types of closure, including the first frames of reopening.
  const round=(1-ease(open/.39))*(1-ease(smile/.64));
  const strength=ease((smile-.08)/.79)*(1-ease(open/.30));
  const center=2*(53*3+26);
  const origin=v[center+1];
  const roll=(v[center+53]-v[center-51])*(left?1:-1);
  if(round>0||strength>0){
    for(let j=0;j<=52;j++){
      const t=j/52,z=2*t-1;
      const y=v[319+2*(left?j:52-j)];
      const target=origin+(3+13.7*z*z+2.8*z)/PPU+(t-.5)*(roll-14/PPU);
      const arch=7.2-(z<0?22*z*z:26*z*z-11*z**5);
      const lifted=origin+arch/PPU+(t-.5)*(roll-19/PPU);
      offsets[j]=(target-y)*round*.86+(lifted-y)*strength*.91;
    }
  }
  for(const layer of layers){
    for(let i=0;i<layer.length;i+=2){
      if(round>0||strength>0){
        const col=52*unit((layer[i]-inner)/(outer-inner));
        const j=Math.min(51,Math.floor(col));
        layer[i+1]+=offsets[j]+(offsets[j+1]-offsets[j])*(col-j);
      }
      layer[i]+=(pivot-layer[i])*shrink;
    }
  }
  // Keep the centre close to the ordinary lid's weight; taper the tip.
  if(strength===0)return;
  for(let j=0;j<53;j++){
    const y=v[2*(53*3+j)+1];
    const t=(left?j:52-j)/52;
    const thin=1-strength*(.055+.085*ease((t-.56)/.39));
    for(let k=2*j;k<v.length;k+=106){
      v[k+1]=y+(v[k+1]-y)*thin;
    }
  }
}

export function bodyMotion(model,gl,texture,atlas){
  const raw=model.getDrawableVertices.bind(model);
  const ids=model.getModel().drawables.ids, base=ids.indexOf('HeadBase');
  if(base<0||raw(base).length!==9344)throw Error('B-r01 脸底网格版本不符');
  const uv=model.getModel().drawables.vertexUvs[base];
  if(Math.abs(uv[0]*N-12)>.1||Math.abs(uv[1]*N-2036)>.1)throw Error('B-r01 贴图坐标不符');
  splitTexture(model,gl,texture,atlas);
  const {joints,buffer}=makeJoints(model,base,raw(base));
  const buffers=Array.from(ids,(_,i)=>i===base?buffer:new Float32Array(raw(i).length));
  const weights=Array.from(ids,(_,i)=>{
    const src=raw(i),data=[];
    for(let j=0;j<src.length;j+=2){
      const x=src[j]*PPU+X,y=Y-src[j+1]*PPU;
      const head=1-ease((y-575)/243),body=1-ease((y-700)/605);
      const chest=ease((y-617)/168)*(1-ease((y-843)/345))*(1-ease((Math.abs(x-559)-206)/180));
      const root=i===base?ease((x-754)/167)*ease((y-857)/154)*(1-ease((y-1078)/142)):0;
      data.push({head,body,chest,root});
    }
    return data;
  });
  model.getDrawableVertices=i=>buffers[i]??raw(i);
  const pick=makePicker(model,atlas,base,ids.indexOf('Fringe'));
  const eye=side=>['UpperLash','LowerRim','White'].map(name=>buffers[ids.indexOf('Eye'+side+name)]);
  const eyeL=eye('L'),eyeR=eye('R'),lidOffsets=new Float32Array(53);
  const delayed={EarL:0,EarR:0,Tail:0};
  const tuft=tuftSpring();
  let breath=0,quiet=0,first=true;
  const deform=(p,v,reduce,dt)=>{
    // Separate the gentle idle envelope from the larger gesture gain.
    const lag=t=>first?1:1-Math.exp(-dt/t);
    quiet+=(Number(reduce)-quiet)*lag(.2);
    breath+=(p.ParamBreath-breath)*lag(.16);
    const gain=1-.66*quiet,finGain=1-.40*quiet,breathGain=1-.35*quiet;
    const tilt=-p.ParamAngleZ*Math.PI/180*.27*gain;
    const lean=-p.ParamBodyAngleZ*Math.PI/180*.28*gain;
    const dx=p.ParamBodyAngleX*1.1*gain,dy=-p.ParamBodyAngleY*1.65*gain;
    for(let i=0;i<buffers.length;i++){
      const src=raw(i),dst=buffers[i],w=weights[i];
      for(let j=0;j<src.length;j+=2){
        const {head,body,chest,root}=w[j/2];
        const x=src[j]*PPU, y=Y-src[j+1]*PPU;
        const pin=body*lean,rot=head*tilt;
        const tx=x+dx*body-(y-647)*rot-(y-1000)*pin+
          (x-16)*chest*p.ParamBreath*.019*breathGain-root*v.ParamTailSway*.105*finGain;
        const ty=y+dy*body+x*(rot+pin)-root*v.ParamTailSway*.32*finGain-
          (body*breath*9.4+chest*p.ParamBreath*5.8)*breathGain;
        dst[j]=tx/PPU;dst[j+1]=(Y-ty)/PPU;
      }
    }
    closeEye(eyeL,true,p.ParamEyeLOpen,p.ParamEyeLSmile,lidOffsets);
    closeEye(eyeR,false,p.ParamEyeROpen,p.ParamEyeRSmile,lidOffsets);
    const {arc,tip}=tuft(p,v,dt,quiet);
    const drive={EarL:v.ParamEarL,EarR:v.ParamEarR,Tail:v.ParamTailSway};
    delayed.EarL+=(v.ParamEarL-delayed.EarL)*lag(.034);
    delayed.EarR+=(v.ParamEarR-delayed.EarR)*lag(.034);
    delayed.Tail+=(v.ParamTailTip-delayed.Tail)*lag(.038);
    first=false;
    for(const {part,k,d,z,follow,reach,start,mid,end,w0,w1,w2} of joints){
      let angle;
      if(part.id==='Tuft'){
        angle=(arc+(tip-arc)*reach)*follow;
      }else{
        const tail=part.id==='Tail',a=drive[part.id];
        const along=a+(delayed[part.id]-a)*reach*(tail?.54:.50);
        angle=Math.max(-.50,Math.min(.50,along*(tail?.021:.027)*finGain))*follow;
      }
      const sin=Math.sin(angle),cos=Math.cos(angle)-1;
      const mx=buffer[start]*w0+buffer[mid]*w1+buffer[end]*w2;
      const my=buffer[start+1]*w0+buffer[mid+1]*w1+buffer[end+1]*w2;
      buffer[k]=mx+part.sign*(d*cos+z*sin)/PPU;
      buffer[k+1]=my+(d*sin-z*cos)/PPU;
    }
  };
  return {deform,pick};
}
