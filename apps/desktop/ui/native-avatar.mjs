import { CubismFramework } from '/runtime/web/sdk/live2dcubismframework.js';
import { CubismUserModel } from '/runtime/web/sdk/model/cubismusermodel.js';
import { CubismMatrix44 } from '/runtime/web/sdk/math/cubismmatrix44.js';
import { CubismShaderManager_WebGL } from '/runtime/web/sdk/rendering/cubismshader_webgl.js';
import { ReactionMotionDriver } from '/runtime/web/reaction-driver.js';
import { loadActionLibrary } from '/runtime/web/action-library.js';
import { SongExpressions } from './song-expressions.mjs';
import { SingingMotion } from './singing/motion.mjs';

const BASE = new URL('/runtime/', location.origin);
const POSE_PARAMETERS = new Set(['ParamArmLiftL','ParamArmLiftR','ParamElbowFlexL','ParamElbowFlexR','ParamHandWaveL','ParamHandWaveR','ParamHandOpenL']);
const SHADERS = ['vertshadersrc.vert', 'vertshadersrcmasked.vert', 'vertshadersrcsetupmask.vert', 'fragshadersrcsetupmask.frag', 'fragshadersrcpremultipliedalpha.frag', 'fragshadersrcmaskpremultipliedalpha.frag', 'fragshadersrcmaskinvertedpremultipliedalpha.frag', 'vertshadersrccopy.vert', 'fragshadersrccopy.frag', 'fragshadersrccolorblend.frag', 'fragshadersrcalphablend.frag', 'vertshadersrcblend.vert', 'fragshadersrcpremultipliedalphablend.frag'];
// The character driver freezes its cached output while paused. Silence that owned
// cache before freezing; NativeAvatar remains the sole writer to the model.
class DesktopMotionDriver extends ReactionMotionDriver {
  silenceAudio() { this.setAudioLevel(0); this.mouthLevel = 0; if (this.output) this.output.ParamMouthOpenY = 0; }
}

export class NativeAvatar {
  constructor(canvas) {
    this.canvas = canvas; this.driver = new DesktopMotionDriver(); this.singingMotion=new SingingMotion();
    this.singingMotionSettings={enabled:null,strength:1};
    this.songExpressions=new SongExpressions();
    this.abort = new AbortController(); this.textures = []; this.entries = new Map();
    this.ready = false; this.disposed = false; this.frames = 0; this.last = 0; this.lastHit = -Infinity;
    this.mask = document.createElement('canvas'); this.mask.width = 144; this.mask.height = 192;
    this.maskContext = this.mask.getContext('2d', { willReadFrequently: true }); this.pixels = null;
  }
  check() { this.abort.signal.throwIfAborted(); if (this.disposed) throw Error('角色已释放'); }
  url(relative, base = BASE) {
    const url = new URL(relative, base);
    if (url.origin !== BASE.origin || !url.pathname.startsWith(BASE.pathname)) throw Error('资源路径超出角色运行包');
    return url;
  }
  async fetch(relative, format = 'json', base = BASE) {
    this.check(); const url = this.url(relative, base);
    const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.any([this.abort.signal, AbortSignal.timeout(15000)]) });
    if (!response.ok) throw Error(`资源加载失败：${url.pathname}（${response.status}）`);
    const value = await response[format](); this.check(); return value;
  }
  async loadTexture(file, index, expected, base) {
    const blob = await this.fetch(file, 'blob', base);
    const bitmap = await createImageBitmap(blob, { premultiplyAlpha: 'none' });
    try {
      this.check();
      const gl = this.gl;
      if (expected && (bitmap.width !== expected[0] || bitmap.height !== expected[1])) throw Error(`纹理尺寸不符合角色契约：${file}`);
      const texture = gl.createTexture(); if (!texture) throw Error('纹理分配失败');
      this.textures.push(texture); gl.bindTexture(gl.TEXTURE_2D, texture);
      // ImageBitmap ignores UNPACK_PREMULTIPLY_ALPHA_WEBGL; upload an HTML image instead below.
      const image = document.createElement('canvas'); image.width = bitmap.width; image.height = bitmap.height;
      image.getContext('2d').drawImage(bitmap, 0, 0);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.renderer.bindTexture(index, texture);
      return image;
    } finally { bitmap.close(); }
  }
  async load() {
    try {
      this.gl = this.canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true });
      if (!this.gl) throw Error('无法创建 WebGL 画布');
      if (!globalThis.Live2DCubismCore || !CubismFramework.startUp()) throw Error('Cubism Core 未就绪');
      if (!CubismFramework.isInitialized()) CubismFramework.initialize();
      const entry = this.url('model/character.model3.json');
      const [setting, contract] = await Promise.all([
        this.fetch(entry), this.fetch('parameter-contract.json'),
      ]);
      const expected = contract.parameters.filter(item => item.bound === true);
      const rig = setting.CutePartnerRig;
      const envelopeLift = contract.mouthEnvelopeLift ?? 0;
      if (contract.version !== 'cute-partner-character-v1' || rig !== 'b-r01' || contract.rig !== rig ||
          expected.length !== 19 || new Set(expected.map(p => p.id)).size !== expected.length ||
          !Number.isFinite(envelopeLift) || envelopeLift < 0 || envelopeLift > 1 ||
          !setting.FileReferences?.Physics || contract.textureSizes?.length !== 1 ||
          setting.FileReferences.Textures?.length !== 1) throw Error('资源版本或参数／纹理数量不符合 B-r01 契约');
      this.rig = rig;
      this.mouthEnvelopeLift = envelopeLift;
      const library = await loadActionLibrary(relative => this.fetch(relative.replace(/^\//, '')));
      this.driver.installLibrary(library);
      const buffer = await this.fetch(setting.FileReferences.Moc, 'arrayBuffer', entry);
      this.userModel = new CubismUserModel(); this.userModel.loadModel(buffer, true);
      this.model = this.userModel.getModel(); if (!this.model) throw Error('Core 拒绝加载 moc3');
      if (this.model.getParameterCount() !== contract.nativeParameterCount) throw Error('原生参数数量不符合角色契约');
      const actual = new Map();
      for (let i = 0; i < this.model.getParameterCount(); i++) {
        const handle = this.model.getParameterId(i);
        actual.set(handle.getString(), { handle, min: this.model.getParameterMinimumValue(i), max: this.model.getParameterMaximumValue(i), default: this.model.getParameterDefaultValue(i) });
      }
      for (const parameter of expected) {
        const native = actual.get(parameter.id);
        if (!native || native.min !== parameter.min || native.max !== parameter.max || native.default !== parameter.default) throw Error(`原生参数缺失或范围、默认值不符：${parameter.id}`);
        this.entries.set(parameter.id, native);
      }
      for (const motion of Object.values(library.motions)) {
        for (const curve of motion.Curves) {
          const remapped = ['ParamHeadTurn','ParamHeadPitch'].includes(curve.Id);
          if (!remapped && !this.entries.has(curve.Id)) throw Error(`动作使用了未绑定的参数：${curve.Id}`);
        }
      }
      this.resize();
      this.userModel.createRenderer(this.canvas.width, this.canvas.height);
      this.renderer = this.userModel.getRenderer(); this.renderer.startUp(this.gl);
      this.renderer.setIsPremultipliedAlpha(true);
      const gl = this.gl;
      let atlas;
      for (const [index, file] of setting.FileReferences.Textures.entries()) {
        atlas = await this.loadTexture(file, index, [2048,2048], entry);
      }
      this.model.update();
      const [{installR01},physics] = await Promise.all([
        import('/runtime/web/b-r01.js'), this.fetch(setting.FileReferences.Physics,'arrayBuffer',entry)
      ]);
      this.check();
      this.r01 = installR01(this,atlas,physics);
      // Preload with our timeout/abort checks before SDK compilation, so release cannot race network loads.
      const shaderPath = this.url('web/Framework/Shaders/WebGL/').href;
      const sources = new Map(await Promise.all(SHADERS.map(async file => [shaderPath + file, await this.fetch(shaderPath + file, 'text')])));
      this.check();
      const shader = CubismShaderManager_WebGL.getInstance().getShader(gl);
      shader.loadShader = async url => { if (!sources.has(url)) throw Error('未知着色器'); return sources.get(url); };
      this.renderer.loadShaders(shaderPath);
      // Shader compilation runs after the immediately resolved source promises.
      await new Promise(resolve => setTimeout(resolve, 0)); this.check();
      // The SDK reserves unused slots (for excluded blend combinations).
      if (!shader._isShaderLoaded || !shader._shaderSets[1]?.shaderProgram || shader._shaderSets.some(item => item.shaderProgram !== undefined && (!item.shaderProgram || !gl.getProgramParameter(item.shaderProgram, gl.LINK_STATUS)))) throw Error('WebGL 着色器编译失败');
      this.ready = true; this.render(performance.now(), true);
      if (!this.pixels?.some((value, i) => i % 4 === 3 && value > 16)) throw Error('模型未绘制出可见像素');
      return this;
    } catch (error) { this.dispose(); throw error; }
  }
  placement() {
    const ratio = this.canvas.width / this.canvas.height;
    const fit = Math.min(1.84 / this.model.getCanvasHeight(), 1.84 * ratio / this.model.getCanvasWidth());
    // Keep a narrow safety margin below the shoes for small whole-body movements.
    return { xScale: fit / ratio, yScale: fit, yOffset: -.96 - this.neutralFootY * fit };
  }
  resize() {
    const rect = this.canvas.getBoundingClientRect(), ratio = Math.min(devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(rect.width * ratio)), height = Math.max(1, Math.round(rect.height * ratio));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width; this.canvas.height = height;
      this.userModel?.setRenderTargetSize(width, height); this.lastHit = -Infinity;
    }
  }
  render(now, force = false) {
    if (!this.ready || this.disposed || this.gl.isContextLost()) return;
    if (!force && now - this.last < 1000 / 30 - 1) return;
    const dt = this.last ? Math.min(.05, Math.max(0, (now - this.last) / 1000)) : 0;
    this.last = now; this.resize();
    const performance=window.singingAudio?.performance();
    const audio = Math.max(performance?.mouth ?? 0, window.audioOutput?.mouthLevel?.() ?? window.audioOutput?.level() ?? 0);
    // Open the mouth a little more at conversational amplitudes without changing silence or peak.
    this.driver.setAudioLevel(audio + this.mouthEnvelopeLift * audio * (1 - audio));
    const base = this.driver.update(dt);
    const values = {...base}, written = {};
    const motionEnabled=this.singingMotionSettings.enabled??!this.driver.reducedMotion;
    const motionBusy=this.driver.paused||this.driver.dragging||this.driver.release||this.driver.clip;
    this.singingMotion.apply(values,performance,dt,!motionEnabled||motionBusy,this.singingMotionSettings.strength,this.driver.options);
    const expression=this.songExpressions.update(dt,motionBusy||!this.driver.options.face||!!performance||audio>.025);
    this.songExpression=expression;
    if(expression){
      const {weight}=expression;
      values.ParamMouthForm+=(1-values.ParamMouthForm)*weight;
      if(expression.id==='smile2')values.ParamMouthOpenY=Math.max(values.ParamMouthOpenY,.86*weight);
      for(const side of ['L','R']){
        const brow='ParamBrow'+side+'Y',open='ParamEye'+side+'Open',smile='ParamEye'+side+'Smile';
        values[brow]+=(.23-values[brow])*weight;
        if(expression.id==='smile1'&&values[open]>.68){
          values[open]+=(.90-values[open])*weight;
          values[smile]+=(.28-values[smile])*weight;
        }

      }
    }
    this.singingOffsets={
      tilt: values.ParamAngleZ - base.ParamAngleZ,
      pitch: values.ParamAngleY - base.ParamAngleY,
      bodyX: values.ParamBodyAngleX - base.ParamBodyAngleX,
      bodyY: values.ParamBodyAngleY - base.ParamBodyAngleY,
      ear: values.ParamEarL - base.ParamEarL,
      tail: values.ParamTailSway - base.ParamTailSway,
    };
    this.r01.compose(values,dt,expression);
    for (const [id, entry] of this.entries) {
      if(id==='ParamHairFront')continue;
      const value = POSE_PARAMETERS.has(id) ? entry.default : values[id];
      if (!Number.isFinite(value)) throw Error(`角色参数不是有限值：${id}`);
      written[id] = Math.max(entry.min, Math.min(entry.max, value));
      this.model.setParameterValueById(entry.handle,written[id]);
    }
    this.r01.solve(written,dt);
    this.model.update();
    this.r01.paint(written,values);
    const gl = this.gl, w = this.canvas.width, h = this.canvas.height;
    const {xScale, yScale, yOffset} = this.placement();
    const matrix = new CubismMatrix44(); matrix.scale(xScale, yScale); matrix.translate(0, yOffset);
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.renderer.setMvpMatrix(matrix); this.renderer.setRenderState(null, [0, 0, w, h]); this.renderer.drawModel();
    if (now - this.lastHit >= 150) {
      this.maskContext.clearRect(0, 0, 144, 192); this.maskContext.drawImage(this.canvas, 0, 0, 144, 192);
      this.pixels = this.maskContext.getImageData(0, 0, 144, 192).data; this.lastHit = now;
    }
    this.values = written; this.frames++;
  }
  setSingingMotion(settings) { if(settings)this.singingMotionSettings=settings; }
  playSongSmile() { if(this.ready&&this.driver.options.face)this.songExpressions.play(); }
  hitTest(x, y) {
    if (!this.pixels || x < 0 || y < 0 || x >= 1 || y >= 1) return false;
    return this.pixels[(Math.floor(y * 192) * 144 + Math.floor(x * 144)) * 4 + 3] > 16;
  }
  anchor() {
    if (this.pixels) for (let y = 191; y >= 0; y--) for (let x = 0; x < 144; x++) if (this.pixels[(y * 144 + x) * 4 + 3] > 16) return { x: .5, y: (y + 1) / 192 };
    return { x: .5, y: .9 };
  }
  project(point) {
    if (!this.ready || !point) return null;
    const rect = this.canvas.getBoundingClientRect(), {xScale, yScale, yOffset} = this.placement();
    return { x: (rect.left + (point.x * xScale + 1) / 2 * rect.width) / innerWidth,
      y: (rect.top + (1 - point.y * yScale - yOffset) / 2 * rect.height) / innerHeight };
  }
  headAnchor() { const point = this.project(this.neutralHead); return point && { ...point, source: 'B-r01-neutral-projection' }; }
  crownAnchor() { return this.project(this.neutralCrown); }
  silenceAudio() { this.driver.silenceAudio(); if (this.ready && !this.disposed) this.render(performance.now(), true); }
  mouthValue() { const entry = this.entries.get('ParamMouthOpenY'); return this.ready && this.model && entry ? this.model.getParameterValueById(entry.handle) : 0; }
  suspend() { this.driver.endDrag(); this.driver.setMouse(0, 0); this.driver.silenceAudio(); this.last = 0; if (this.ready && !this.disposed) this.render(performance.now(), true); }
  dispose() {
    if (this.disposed) return; this.disposed = true; this.ready = false; this.abort.abort();
    this.driver.endDrag(); this.driver.setAudioLevel(0);
    this.r01?.dispose();
    try { this.userModel?.release(); } finally {
      for (const texture of this.textures) this.gl?.deleteTexture(texture);
      this.textures = []; this.model = null; this.userModel = null; this.renderer = null;
      if (CubismFramework.isInitialized()) CubismFramework.dispose();
    }
  }
}
