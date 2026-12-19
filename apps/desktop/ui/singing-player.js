(() => {
  'use strict';
  const host = window.desktop;
  let context, song;
  const report = (id, type) => { void host.singingPlayer({ id, type }); };
  function detach(record) {
    if (!record.source) return;
    record.source.onended = null;
    record.source.stop();
    record.source.disconnect();
    record.source = null;
  }
  function clear() { if (song) detach(song); song = null; }
  async function start(record) {
    await context.resume();
    if (song !== record) return;
    const source = record.source = context.createBufferSource(), gain = context.createGain();
    source.buffer = record.buffer;
    gain.gain.value = record.volume;
    source.connect(gain).connect(context.destination);
    record.at = context.currentTime;
    source.onended = () => {
      if (song !== record) return;
      source.disconnect();
      song = null;
      report(record.id, 'ended');
    };
    const remaining = record.end - record.offset;
    source.start(record.at, record.offset, Math.max(.001, remaining));
    report(record.id, 'started');
  }
  host.onSingingAudio(async event => {
    try {
      if (event.action === 'play') {
        clear();
        const record = song = {id:event.id,offset:event.offset||0,volume:event.volume,vocalStart:event.vocalStart||0,mouth:event.mouth!==false};
        context ||= new AudioContext();
        const bytes = new Uint8Array(event.bytes);
        record.buffer = await context.decodeAudioData(bytes.buffer);
        if (song !== record) return;
        record.end = Math.min(record.buffer.duration,record.offset+(event.maxSeconds||record.buffer.duration));
        record.vocal = event.performance?.vocal || (event.soloFallback ? VoiceEnvelope.prepare(record.buffer) : null);
        record.backing = event.performance?.backing || (!record.vocal ? VoiceEnvelope.prepare(record.buffer) : null);
        record.pitch = event.performance?.pitch;
        await start(record);
      } else if (song?.id === event.id) {
        if (event.action === 'stop') clear();
        if (event.action === 'pause' && song.source) {
          song.offset = Math.min(song.end, song.offset + context.currentTime - song.at);
          if (song.offset >= song.end) { clear(); return report(event.id, 'ended'); }
          detach(song);
          report(event.id, 'paused');
        }
        if (event.action === 'resume' && !song.source) await start(song);
      }
    } catch { if (song?.id === event.id) { clear(); report(event.id, 'failed'); } }
  });
  host.onLifecycle(value => { if (!value.visible || value.paused) clear(); });
  window.addEventListener('pagehide', () => { clear(); void context?.close(); });
  function performance() {
    if (!song?.source || context.state !== 'running' || document.hidden) return null;
    const time=song.offset+context.currentTime-song.at-(context.outputLatency||0);
    const voiced=time>=song.vocalStart;
    const vocal=voiced?VoiceEnvelope.at(song.vocal,time,song.volume):0;
    const position=voiced&&song.pitch?time/song.pitch.step:-1;
    const index=Math.floor(position), mix=position-index;
    const high=position>=0?(song.pitch.values[index]||0)*(1-mix)+(song.pitch.values[index+1]||0)*mix:0;
    return {time,vocal,mouth:song.mouth?vocal:0,high,accentVocal:voiced&&song.mouth?VoiceEnvelope.at(song.vocal,time,1):0,
      backing:VoiceEnvelope.at(song.backing,time,song.volume)};
  }
  window.singingAudio = {performance,mouthLevel:()=>performance()?.mouth??0};
})();
