'use strict';
const fs = require('node:fs');
const path = require('node:path');

function executable(root) {
  if (process.env.CUTE_PARTNER_NCMDUMP) return process.env.CUTE_PARTNER_NCMDUMP;
  const name = process.platform === 'win32' ? 'ncmdump.exe' : 'ncmdump';
  const bundled = root && path.join(root, name);
  return bundled && fs.existsSync(bundled) ? bundled : name;
}

async function convert(file, staging, exe, run, signal) {
  const input = path.join(staging, 'input.ncm');
  const output = path.join(staging, 'converted');
  fs.copyFileSync(file, input, fs.constants.COPYFILE_EXCL);
  fs.mkdirSync(output);
  try {
    await run(exe, ['-o', output, input], AbortSignal.any([signal, AbortSignal.timeout(60000)]));
  } catch (error) {
    signal.throwIfAborted();
    if (error.message.startsWith('音频组件未安装')) throw Error('未找到 ncmdump。可在唱歌页的组件说明中打开下载页。');
    throw error;
  }
  const tracks = fs.readdirSync(output, {withFileTypes:true})
    .filter(entry => entry.isFile() && /\.(mp3|flac)$/i.test(entry.name));
  if (tracks.length !== 1) throw Error('未能从此 NCM 文件转换出音频，请检查网易云是否已完成下载。');
  const track = path.join(output, tracks[0].name);
  const size = fs.statSync(track).size;
  if (size <= 0 || size > 80 * 1024 * 1024) throw Error('转换后的歌曲须为 80 MB 以内的 MP3 或 FLAC。');
  return track;
}

module.exports = {executable, convert};
