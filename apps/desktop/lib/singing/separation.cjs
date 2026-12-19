'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {randomUUID} = require('node:crypto');
const {atomic} = require('./library.cjs');

const separator = path.join(__dirname, '../../optional-modules/singing/conversion/separate.py');

function available(root) {
  if (!root) return false;
  const weights = fs.statSync(path.join(root,'weights/955717e8-8726e21a.th'),{throwIfNoEntry:false});
  return weights?.size === 84_141_911 && fs.existsSync(path.join(root,'packages/demucs/pretrained.py'));
}

function cached(directory) {
  try {
    const record = JSON.parse(fs.readFileSync(path.join(directory,'separation.json'),'utf8'));
    if (!/^stems-[a-f0-9-]{36}$/.test(record.folder)) return null;
    const stems = path.join(directory,record.folder);
    const vocal = path.join(stems,'vocals.wav'), backing = path.join(stems,'backing.wav');
    if (!fs.existsSync(vocal) || !fs.existsSync(backing)) return null;
    return {vocal,backing,original:path.join(stems,'original.wav'),timeline:record.timeline};
  } catch { return null; }
}

async function separate({directory, source, root, python, ffmpeg, run, signal, onProgress}) {
  const previous = cached(directory);
  if (previous) return previous;
  if (!available(root)) throw Error('人声分离组件未就绪，请按唱歌模块说明安装 Demucs。');
  const folder = 'stems-' + randomUUID(), output = path.join(directory,folder);
  fs.mkdirSync(output,{recursive:true});
  const stereo = path.join(output,'source.wav');
  await run(ffmpeg,['-v','error','-n','-i',source,'-vn','-ar','44100','-ac','2','-c:a','pcm_f32le',stereo],signal);
  const config = path.join(output,'config.json');
  atomic(config,{source:stereo,output,packages:path.join(root,'packages'),weights:path.join(root,'weights')});
  await run(python,['-B','-u',separator,config],signal,onProgress);
  signal.throwIfAborted();
  const timeline = JSON.parse(fs.readFileSync(path.join(output,'timeline.json'),'utf8'));
  atomic(path.join(directory,'separation.json'),{folder,timeline});
  return cached(directory);
}

module.exports = {available,cached,separate};
