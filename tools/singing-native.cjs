'use strict';
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const { createRequire } = require('node:module');

const root = path.resolve(__dirname, '..');
const desktop = path.join(root, 'apps/desktop');
const id = randomUUID();
const { _electron: electron } = createRequire(path.join(process.env.DESKTOP_HOST_NODE_MODULES || path.join(root, 'node_modules'), '_singing.cjs'))('playwright');
const runtime = path.join(desktop, '.runtime/presence-check', id, 'singing');

async function main() {
  const app = await electron.launch({ executablePath: require('../apps/desktop/tools/prepare-runtime.cjs').prepare(), args:[desktop, `--presence-check=${id}`], cwd:desktop });
  try {
    const panel = await app.firstWindow();
    const errors = [];
    panel.on('pageerror', error => errors.push(error.message));
    await panel.waitForURL('**/presence-panel.html');
    let pet;
    for (let attempt = 0; attempt < 100 && !pet; attempt++) {
      pet = app.windows().find(page => page.url().endsWith('/presence.html'));
      if (!pet) await panel.waitForTimeout(50);
    }
    assert.ok(pet);
    pet.on('pageerror', error => errors.push(error.message));
    await pet.waitForFunction(() => window.presenceDebug?.state.ready);
    await panel.getByRole('button', { name:'唱首歌', exact:true }).click();
    assert.equal(await panel.locator('#sing-song').inputValue(), 'twinkle');
    assert.equal(await panel.locator('#sing-auto').isChecked(), false);
    const voice = (await panel.evaluate(() => window.desktop.getSinging())).voice;
    assert.ok(voice);
    const play = () => panel.getByRole('button', { name:'唱这首', exact:true }).click();
    const phase = expected => panel.waitForFunction(expected => {
      const status = document.getElementById('sing-status');
      if (status.dataset.phase === 'error') throw Error(status.textContent);
      return status.dataset.phase === expected;
    }, expected, { timeout: 180000 });
    const started = Date.now();
    await play();
    await phase('playing');
    const coldStartMs = Date.now() - started;
    try { await pet.waitForFunction(() => document.getElementById('presence-status').textContent.endsWith('唱歌中'), null, { timeout:4000 }); }
    catch (error) { console.error(await pet.evaluate(() => ({ status: document.getElementById('presence-status').textContent, error:window.presenceDebug?.state.error, singer:window.singingAudio?.mouthLevel(), task:window.presenceDebug?.state.task })), errors); throw error; }
    await pet.waitForFunction(() => window.presenceDebug.state.nativeMouthOpenY > .05);
    const out = path.join(root, '.runtime/singing');
    await fs.mkdir(out, { recursive:true });
    await pet.screenshot({ path:path.join(out, 'singing.png'), omitBackground:true });
    await panel.getByRole('button', { name:'暂停', exact:true }).click();
    await phase('paused');
    await pet.waitForFunction(() => window.presenceDebug.state.nativeMouthOpenY < .005);
    assert.deepEqual(errors, []);
    await panel.getByRole('button', { name:'接着唱', exact:true }).click();
    await phase('playing');
    await phase('completed');
    const cache = path.join(runtime, 'cache');
    const audio = (await fs.readdir(cache)).filter(name => name.endsWith('.wav'));
    assert.equal(audio.length, 1);
    await fs.copyFile(path.join(cache, audio[0]), path.join(out, 'twinkle.wav'));
    const replayAt = Date.now();
    await play();
    await phase('playing');
    const cacheStartMs = Date.now() - replayAt;
    await panel.getByRole('button', { name:'停下来', exact:true }).click();
    await phase('stopped');
    await pet.waitForFunction(() => window.presenceDebug.state.nativeMouthOpenY < .005);
    const report = { pass:true, voice, coldStartMs, cacheStartMs, pauseResumeAndCompletion:true, manualStopClosesMouth:true, reportedModelCalls:0 };
    await fs.writeFile(path.join(out,'native.json'),JSON.stringify(report,null,2));
    console.log(JSON.stringify(report));
  } finally { await app.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
