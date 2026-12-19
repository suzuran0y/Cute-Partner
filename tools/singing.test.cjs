'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs');
const { SingingService, validateScore, neteaseId } = require('../apps/desktop/lib/singing-service.cjs');
const score = require('../apps/desktop/optional-modules/singing/twinkle.json');

test('score import binds only official HTTPS song IDs and a bounded Mandarin score', () => {
  const link = 'https://y.music.163.com/m/song?id=123456&userid=42';
  assert.equal(neteaseId(link), '123456');
  assert.equal(neteaseId('https://music.163.com/#/song?id=456'), '456');
  assert.equal(neteaseId('https://music.163.com.example.org/song?id=42'), null);
  assert.equal(neteaseId('https://music.163.com/playlist?id=42'), null);
  assert.equal(validateScore({ ...score, netease:link }).netease, 'https://music.163.com/song?id=123456');
  assert.throws(() => validateScore({ ...score, notes:[{ lyric:'星星', beats:1, midi:60 }, ...score.notes] }), /一个汉字/);
  assert.throws(() => validateScore({ ...score, notes:Array(200).fill({lyric:'星', beats:8, midi:60}) }), /三分钟/);
});

test('model requests require approval by default and opt-in waits for local idle', () => {
  let idle = false, started = '';
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cp-singing-'));
  const options = { root, resources:() => ({}), profile:() => ({name:'测试音色'}), canStart:() => idle };
  const service = new SingingService(options);
  service.start = id => { started = id; service.clearSuggestion(); };
  assert.equal(service.request({turnId:'first'}, {operation:'request',id:'twinkle'}).status, 'awaiting-user');
  idle = true;
  service.tick();
  assert.equal(started, '');
  service.clearSuggestion();
  service.setAuto(true);
  assert.equal(new SingingService(options).state().allowAuto, true);
  idle = false;
  assert.equal(service.request({turnId:'next'}, {operation:'request',id:'twinkle'}).status, 'queued');
  service.tick();
  assert.equal(started, '');
  idle = true;
  service.tick();
  assert.equal(started, 'twinkle');
  assert.equal(service.request({turnId:'later'}, {operation:'request',id:'twinkle'}).status, 'awaiting-user');
});

test('playback only follows acknowledgements belonging to the active song', () => {
  const service = new SingingService({root:os.tmpdir(), resources:() => null, profile:() => null, canStart:() => true});
  service.playback = {id:'this-song', seconds:1};
  service.phase = 'starting';
  assert.equal(service.player({id:'stale-song',type:'ended'}), false);
  assert.equal(service.player({id:'this-song',type:'started'}), true);
  service.pause();
  assert.equal(service.player({id:'this-song',type:'paused'}), true);
  service.resume();
  assert.equal(service.player({id:'this-song',type:'started'}), true);
  assert.equal(service.player({id:'this-song',type:'ended'}), true);
  assert.equal(service.state().phase, 'completed');
  assert.equal(service.active, false);
});
