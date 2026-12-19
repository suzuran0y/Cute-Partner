(() => {
  'use strict';
  const host = window.desktop, $ = id => document.getElementById('sing-' + id);
  const select = $('song');
  const phaseLabel = { idle:'挑一首喜欢的歌。', preparing:'正在准备歌声…', starting:'准备开唱…', playing:'正在唱', pausing:'暂停中…', paused:'唱到一半，歇一下。', completed:'唱完啦。', stopped:'已经停下。' };
  let state;
  function paint(value) {
    state = value;
    const choice = select.value;
    select.replaceChildren(...value.songs.map(song => new Option(song.title, song.id)));
    if (value.songs.some(song => song.id === choice)) select.value = choice;
    $('voice').textContent = value.voice || '等一份角色音色';
    $('status').dataset.phase = value.phase;
    $('status').textContent = value.error || (!value.available ? '装载 CosyVoice3 和保存好的角色音色后，就能唱歌。' : phaseLabel[value.phase] || '');
    $('play').disabled = value.active || !value.available;
    $('pause').disabled = !['playing','paused'].includes(value.phase);
    $('pause').textContent = value.phase === 'paused' ? '接着唱' : '暂停';
    $('stop').disabled = !value.active;
    $('auto').checked = value.allowAuto;
    $('suggestion').hidden = !value.suggestion;
    if (value.suggestion) $('suggestion-title').textContent = `她想唱《${value.suggestion.title}》`;
    $('approve').disabled = !value.available || value.active;
    updateLink();
  }
  function updateLink() { $('netease').hidden = !state?.songs.find(song => song.id === select.value)?.netease; }
  select.onchange = updateLink;
  async function command(action, args = {}) {
    try {
      const result = await host.singingCommand({ action, ...args });
      if (!result.ok) throw Error(result.error);
      if (result.value?.song) { select.value = result.value.song; updateLink(); }
    } catch (error) { if (state) $('auto').checked = state.allowAuto; $('status').textContent = error.message; }
  }
  $('play').onclick = () => command('play', { id:select.value });
  $('pause').onclick = () => command(state?.phase === 'paused' ? 'resume' : 'pause');
  $('stop').onclick = () => command('stop');
  $('import').onclick = () => command('import');
  $('auto').onchange = () => command('auto', { enabled:$('auto').checked });
  $('approve').onclick = () => command('play', { id:state.suggestion?.id });
  $('dismiss').onclick = () => command('dismiss');
  $('netease').onclick = () => command('netease', { id:select.value });
  host.onSinging(paint);
  host.getSinging().then(paint).catch(error => { $('status').textContent = error.message; });
})();
