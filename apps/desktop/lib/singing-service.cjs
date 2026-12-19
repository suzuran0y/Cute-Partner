'use strict';
const { EventEmitter } = require('node:events');
const { spawn } = require('node:child_process');
const { createHash, randomUUID } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const worker = path.join(__dirname, '../optional-modules/singing/worker.py');
let builtin;
try { builtin = require('../optional-modules/singing/twinkle.json'); }
catch (error) { if (error.code !== 'MODULE_NOT_FOUND') throw error; }
const MAX_SECONDS = 180;
const MAX_WAVE = MAX_SECONDS * 48000 * 2 + 96000;
const between = (n, min, max) => Number.isFinite(n) && n >= min && n <= max;
const titleValid = value => typeof value === 'string' && value.trim().length > 0 && value.length <= 56 && !/[\x00-\x1f]/.test(value);

function neteaseId(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || !['music.163.com', 'y.music.163.com'].includes(url.hostname) || url.username || url.password || url.port) return null;
    const route = url.hash.startsWith('#/') ? new URL(url.hash.slice(1), url.origin) : url;
    const id = route.searchParams.get('id');
    return ['/song', '/m/song'].includes(route.pathname) && /^\d{1,18}$/.test(id || '') ? id : null;
  } catch { return null; }
}

function validateScore(value) {
  if (value?.version !== 1 || !titleValid(value.title) || !between(value.bpm, 45, 220) || !Array.isArray(value.notes) || value.notes.length < 2 || value.notes.length > 300) throw Error('曲谱需要歌名、45–220 BPM 和 2–300 个音符。');
  const notes = value.notes.map(note => {
    if (!note || typeof note.lyric !== 'string' || !/^[\p{Script=Han}]?$/u.test(note.lyric) || !between(note.beats, .25, 8) || note.beats * 60 / value.bpm < .10) throw Error('每个音符请填写一个汉字或留空作休止，最短 0.10 秒。');
    if (note.lyric && (!Number.isInteger(note.midi) || !between(note.midi, 48, 84))) throw Error('演唱音高须为 MIDI 48–84。');
    return { lyric: note.lyric, beats: note.beats, ...(note.lyric ? { midi: note.midi } : {}) };
  });
  const seconds = notes.reduce((sum, note) => sum + note.beats * 60 / value.bpm, 0);
  if (seconds > MAX_SECONDS || notes.filter(note => note.lyric).length < 2) throw Error('曲谱最多三分钟，并且至少要有两个演唱音符。');
  const link = value.netease ? neteaseId(value.netease) : null;
  if (value.netease && !link) throw Error('请填写网易云音乐的 HTTPS 单曲分享链接。');
  return { version: 1, title: value.title.trim(), bpm: value.bpm, notes, ...(link ? { netease: `https://music.163.com/song?id=${link}` } : {}) };
}

function runWorker(args, signal, logFile) {
  return new Promise((resolve, reject) => {
    const [python, ...parameters] = args;
    signal.throwIfAborted();
    const child = spawn(python, parameters, { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'], env: { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8', HF_HUB_OFFLINE: '1', TRANSFORMERS_OFFLINE: '1' } });
    let stderr = '', launchError, expired = false;
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-20000); });
    const stop = () => { child.kill(); };
    const timeout = setTimeout(() => { expired = true; stop(); }, 600000);
    signal.addEventListener('abort', stop, { once: true });
    child.once('error', error => { launchError = error; });
    child.once('close', code => {
      clearTimeout(timeout);
      signal.removeEventListener('abort', stop);
      if (signal.aborted) return reject(signal.reason);
      if (!launchError && code === 0) return resolve();
      try { fs.writeFileSync(logFile, stderr || `Worker exit ${code}`, 'utf8'); } catch {}
      if (launchError) reject(Error('唱歌组件无法启动，请检查本机语音环境。'));
      else if (expired) reject(Error('这首歌生成超时，可以用更短的曲谱再试。'));
      else if (/out of memory/i.test(stderr)) reject(Error('显存不足，关闭其他占用显存的程序后可以重试。'));
      else reject(Error('歌声生成失败。详细日志已保存在本机。'));
    });
  });
}

class SingingService extends EventEmitter {
  constructor({ root, resources, profile, canStart, prepareGpu, releaseGpu }) {
    super();
    Object.assign(this, { root, resources, profile, canStart, prepareGpu, releaseGpu });
    this.catalogFile = path.join(root, 'songbook.json');
    this.library = builtin ? [{ id: 'twinkle', score: validateScore(builtin) }] : [];
    this.allowAuto = false;
    this.phase = 'idle';
    this.error = '';
    this.lastAuto = 0;
    try {
      const saved = JSON.parse(fs.readFileSync(this.catalogFile, 'utf8'));
      const imported = saved.imported.slice(0, 30).map(row => {
        if (!/^[a-f0-9-]{36}$/.test(row.id)) throw Error('歌曲编号无效');
        return { id: row.id, score: validateScore(row.score) };
      });
      this.library.push(...imported);
      this.allowAuto = saved.allowAuto === true;
    } catch (error) { if (error.code !== 'ENOENT') this.catalogError = '本地曲库无法读取，原文件已保留。'; }
  }
  get active() { return !!this.job || !!this.playback; }
  list() { return this.library.map(({ id, score }) => ({ id, title: score.title, netease: score.netease })); }
  state() {
    const profile = this.profile();
    return { phase: this.phase, error: this.error || this.catalogError || '', available: !!this.resources() && !!profile, voice: profile?.name, active: this.active,
      songs: this.list(), title: this.song?.score.title, allowAuto: this.allowAuto, suggestion: this.suggestion && { id: this.suggestion.id, title: this.find(this.suggestion.id).score.title } };
  }
  update() { this.emit('update', this.state()); }
  find(id) { const row = this.library.find(song => song.id === id); if (!row) throw Error('请先从小本本选一首曲库里的歌。'); return row; }
  save(imported, allowAuto) {
    if (this.catalogError) throw Error(this.catalogError);
    fs.mkdirSync(this.root, { recursive: true });
    fs.writeFileSync(this.catalogFile + '.tmp', JSON.stringify({ allowAuto, imported }, null, 2), 'utf8');
    fs.renameSync(this.catalogFile + '.tmp', this.catalogFile);
  }
  import(file) {
    if (this.library.length >= 31) throw Error('曲库已有 30 首导入歌曲。');
    if (fs.statSync(file).size > 65536) throw Error('曲谱文件最大 64 KB。');
    const score = validateScore(JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')));
    const row = { id: randomUUID(), score };
    this.save([...this.library.slice(1), row], this.allowAuto);
    this.library.push(row);
    this.update();
    return row.id;
  }
  setAuto(value) {
    if (typeof value !== 'boolean') throw Error('自主点歌设置无效。');
    this.save(this.library.slice(1), value);
    this.allowAuto = value;
    if (this.suggestion) this.suggestion.auto = false;
    this.update();
  }
  request(lease, input) {
    if (input.operation === 'catalog') return { songs: this.list(), available: this.state().available, auto: this.allowAuto };
    if (input.operation !== 'request' || !this.state().available) throw Error('本机唱歌组件未就绪或点歌操作无效。');
    if (!this.requestedTurns) this.requestedTurns = new Set();
    if (this.requestedTurns.has(lease.turnId) || this.suggestion || this.active) throw Error('已经有歌曲在等候或播放。');
    this.find(input.id);
    this.requestedTurns.add(lease.turnId);
    if (this.requestedTurns.size > 40) this.requestedTurns.delete(this.requestedTurns.values().next().value);
    const auto = this.allowAuto && Date.now() - this.lastAuto >= 15 * 60 * 1000;
    this.suggestion = { id: input.id, turn: lease.turnId, auto, expires: Date.now() + 300000 };
    this.update();
    return { status: auto ? 'queued' : 'awaiting-user', message: auto ? '空闲时开始，尚未播放。' : '已放入「唱歌」。等待用户确认播放。' };
  }
  clearSuggestion() { if (this.suggestion) { this.suggestion = null; this.update(); } }
  tick() {
    if (!this.suggestion) return;
    if (Date.now() >= this.suggestion.expires) return this.clearSuggestion();
    if (this.suggestion.auto && this.allowAuto && this.canStart() && !this.active) {
      const { id } = this.suggestion;
      try { this.start(id); this.lastAuto = Date.now(); }
      catch { this.clearSuggestion(); }
    }
  }
  start(id) {
    if (this.active || !this.canStart()) throw Error('等她结束正在进行的对话或语音，再开始唱。');
    const song = this.find(id), profile = this.profile(), resources = this.resources();
    if (!resources || !profile) throw Error('唱歌需要已装载的 CosyVoice3 和一个保存好的角色音色。');
    this.suggestion = null;
    this.song = song;
    this.error = '';
    const job = this.job = new AbortController();
    this.phase = 'preparing';
    this.update();
    this.preparation = this.prepare(song, profile, resources, job);
  }
  async prepare(song, profile, resources, job) {
    let release = false;
    try {
      const folder = path.join(this.root, 'cache');
      fs.mkdirSync(folder, { recursive: true });
      const key = createHash('sha256').update(JSON.stringify(song.score)).update(fs.readFileSync(path.join(profile.directory, 'prompt.pt'))).update(fs.readFileSync(worker)).update(profile.modelRevision).digest('hex');
      const score = path.join(folder, key + '.json'), audio = path.join(folder, key + '.wav');
      if (!fs.existsSync(audio)) {
        release = true;
        await this.prepareGpu();
        job.signal.throwIfAborted();
        const output = path.join(folder, `${key}-${randomUUID()}.part.wav`);
        fs.writeFileSync(score, JSON.stringify(song.score), 'utf8');
        await runWorker([resources.python, '-B', '-O', '-X', 'faulthandler', worker, '--runtime', resources.directory, '--score', score, '--output', output, '--profile-root', path.dirname(profile.directory), '--profile', profile.id], job.signal, path.join(this.root, 'singing-worker.log'));
        this.readWave(output);
        fs.renameSync(output, audio);
      }
      job.signal.throwIfAborted();
      if (!this.canStart()) throw Error('她有新的对话，已暂停开始唱歌。');
      const { bytes, seconds } = this.readWave(audio);
      this.playback = { id: randomUUID(), seconds };
      this.phase = 'starting';
      this.armTimer(10, '播放器没有确认开唱。');
      this.emit('audio', { action:'play', id:this.playback.id, bytes: new Uint8Array(bytes), volume:.65 });
    } catch (error) {
      if (!job.signal.aborted) { this.phase = 'error'; this.error = error.message; }
    } finally {
      if (release) this.releaseGpu();
      this.job = null;
      this.update();
    }
  }
  readWave(file) {
    const { size } = fs.statSync(file);
    if (size < 1024 || size > MAX_WAVE) throw Error('歌声文件大小不合要求。');
    const bytes = fs.readFileSync(file);
    const rate = bytes.readUInt32LE(24);
    if (bytes.toString('ascii',0,4) !== 'RIFF' || bytes.toString('ascii',8,12) !== 'WAVE' || !between(rate, 16000, 48000) || bytes.readUInt16LE(22) !== 1 || bytes.readUInt16LE(34) !== 16) throw Error('生成的歌声音频格式无效。');
    return { bytes, seconds: size / (2 * rate) };
  }
  armTimer(seconds, message) { clearTimeout(this.timer); this.timer = setTimeout(() => this.finish('error', message), seconds * 1000); this.timer.unref?.(); }
  player(event) {
    if (!this.playback || event?.id !== this.playback.id) return false;
    if (event.type === 'started' && this.phase === 'starting') { this.phase = 'playing'; this.armTimer(this.playback.seconds + 10, '播放器没有确认演唱结束。'); }
    else if (event.type === 'paused' && this.phase === 'pausing') { this.phase = 'paused'; clearTimeout(this.timer); }
    else if (event.type === 'ended') { this.finish('completed'); return true; }
    else if (event.type === 'failed') { this.finish('error', '歌声无法播放。'); return true; }
    else return false;
    this.update();
    return true;
  }
  pause() { if (this.phase === 'playing') { this.phase = 'pausing'; this.armTimer(10, '播放器没有确认暂停。'); this.emit('audio', { action:'pause', id:this.playback.id }); this.update(); } }
  resume() { if (this.phase === 'paused' && this.canStart()) { this.phase = 'starting'; this.armTimer(10, '播放器没有确认继续。'); this.emit('audio', { action:'resume', id:this.playback.id }); this.update(); } }
  finish(phase, error = '') {
    clearTimeout(this.timer);
    const previous = this.playback;
    this.playback = null;
    if (previous) this.emit('audio', { action:'stop', id:previous.id });
    this.phase = phase;
    this.error = error;
    this.update();
  }
  stop() { if (this.active) { this.job?.abort(); this.finish('stopped'); } }
  async stopAndWait() { this.stop(); await this.preparation; }
}

module.exports = { SingingService, validateScore, neteaseId };
