'use strict';
const path = require('node:path');
const fs = require('node:fs/promises');
const { readFileSync } = require('node:fs');
const root = path.resolve(__dirname, '../../../characters/default');
const entry = 'model/character.model3.json';
const contract = 'parameter-contract.json';
const drivers = new Set(['driver.js', 'state-driver.js', 'secondary-dynamics.js', 'interaction-driver.js', 'action-library.js', 'reaction-protocol.js', 'reaction-driver.js']);
const character = 'b-r01';
function readPack(id = character) {
  if (id !== character) throw Error('仅支持 B-r01');
  const pack = {
    entry: 'model/b-r01.model3.json',
    contract: 'model/b-r01/parameter-contract.json',
    modules: ['web/b-r01.js', 'web/b-r01-face.js', 'web/b-r01-body.js'],
  };
  const refs = JSON.parse(readFileSync(path.join(root, pack.entry), 'utf8')).FileReferences;
  const motionFiles = Object.values(refs.Motions).flat().map(item => item.File);
  const files = [pack.entry, pack.contract, ...pack.modules, ...[refs.Moc, ...refs.Textures, refs.DisplayInfo, refs.Physics,
    ...refs.Expressions.map(item => item.File), ...motionFiles].filter(Boolean).map(file => 'model/' + file)];
  const aliases = { [entry]: pack.entry, [contract]: pack.contract };
  if (Object.values(aliases).some(file => !files.includes(file))) throw Error('角色动作或契约未声明');
  return { files: new Set(files), aliases, displayInfo: 'model/' + refs.DisplayInfo };
}
async function resolveResource(relative, pack = readPack()) {
  if (!relative || relative.includes('\\') || relative.split('/').some(part => !part || part === '.' || part === '..')) return null;
  if (Object.hasOwn(pack.aliases, relative)) relative = pack.aliases[relative];
  const allowed = pack.files.has(relative) || relative === 'actions.json' ||
    relative.startsWith('web/') && drivers.has(relative.slice(4)) ||
    /^web\/sdk\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+\.js$/.test(relative) ||
    /^web\/Framework\/Shaders\/WebGL\/[a-zA-Z0-9_-]+\.(vert|frag)$/.test(relative);
  if (!allowed) return null;
  const target = await fs.realpath(path.resolve(root, relative));
  if (!target.startsWith(await fs.realpath(root) + path.sep)) return null;
  return target;
}
module.exports = { character, readPack, resolveResource };
