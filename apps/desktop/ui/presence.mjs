import './task-presentation.js';
import {RECIPES} from '/runtime/web/reaction-protocol.js';
const canvas = document.getElementById('native-avatar'), fallback = document.getElementById('fallback');
const status = document.getElementById('presence-status'), host = window.desktop;
let avatar, frame = 0, paused = false, visible = !document.hidden, disposed = false, drag = null, error = '', failed = false;
let booted = false, queuedInstruction = null, characterName = '角色';
let showStatus = true;
let chat = { revision: -1, busy: false, phase: 'idle' };
let speech = { revision: -1, active: false, phase: 'idle' };
let agent = { revision: -1, active: false, pending: false };
let playback = { phase: 'idle', active: false };
let singing = { phase: 'idle' };
const taskPresentation = new AvatarTaskPresentation.TaskPresentation();
function taskIsActive() {
  const task = taskPresentation.update?.snapshot;
  return task && !['succeeded', 'failed', 'cancelled'].includes(task.task_state);
}
function displayInstruction(instruction) {
  if (taskIsActive()) return instruction;
  if (agent.pending) return { state: 'waiting', reason: '等待用户决定', confirmed: false, label: '等你决定' };
  if (agent.active) return { state: 'working', reason: 'Harness工具正在执行', confirmed: false, label: agent.editing ? '编辑中' : '执行中' };
  if (speech.active) {
    const listening = ['starting', 'listening'].includes(speech.phase);
    return { state: listening ? 'listening' : 'thinking', reason: '本地语音输入', confirmed: false, label: listening ? '倾听中' : '识别语音中' };
  }
  if (playback.phase === 'playing') return { state: 'speaking', reason: '正在播放本机语音', confirmed: false, label: '说话中' };
  if (singing.phase === 'playing') return { state: singing.mode === 'original' ? 'idle' : 'speaking', reason: '本机歌曲播放', confirmed: false, label: singing.mode === 'original' ? '听歌中' : singing.mode === 'hum' ? '小声哼唱' : '唱歌中' };
  if (['practicing','saving-hum'].includes(singing.phase)) return { state: 'thinking', reason: '正在转换角色歌声', confirmed: false, label: '练习中' };
  if (singing.phase === 'separating') return { state: 'thinking', reason: '正在分离主唱与伴奏', confirmed: false, label: '分离人声' };
  if (singing.phase === 'coaching') return { state: 'thinking', reason: '正在为试唱选择参数', confirmed: false, label: '准备试唱' };
  if (singing.phase === 'downloading') return { state: 'thinking', reason: '正在获取歌曲音频', confirmed: false, label: '找歌中' };
  if (!chat.busy) return instruction;
  if (chat.phase === 'stopping') return { state: 'waiting', reason: '对话正在停止', confirmed: false, label: '停止中' };
  return { state: 'thinking', reason: '文字对话处理中', confirmed: false, label: chat.replying ? '回复中' : '思考中' };
}
function speechUpdate(update) {
  if (!update || update.revision <= speech.revision) return;
  const wasActive = speech.active; speech = update;
  if (wasActive || speech.active) { queuedInstruction = displayInstruction(taskPresentation.restore()); flushTask(); report(); }
}
function chatUpdate(update) {
  if (!update || !Number.isSafeInteger(update.revision) || update.revision <= chat.revision) return;
  const wasBusy = chat.busy; if(update.generationId!==chat.generationId||['stopping','cancelled','error'].includes(update.phase))avatar?.driver.stopReaction('对话代次变化或取消'); chat = update;
  // A reply is conversational text, never a verified task success event.
  if (!taskIsActive() && (wasBusy || chat.busy)) { queuedInstruction = displayInstruction(taskPresentation.restore()); flushTask(); report(); }
}
function flushTask() {
  if (!queuedInstruction || !booted || !avatar?.ready || !visible || paused) return;
  const state = avatar.driver.getState();
  if (state.dragging || state.gesture?.startsWith('interaction.drag') || state.settling) return;
  const next = displayInstruction(queuedInstruction); queuedInstruction = null;
  avatar.driver.setState(next.state, { reason: next.reason, confirmed: next.confirmed });
}
function taskUpdate(update) {
  const next = taskPresentation.accept(update, booted && avatar?.ready && visible && !paused && !drag?.started);
  if (!next) return; queuedInstruction = next; flushTask(); report();
}
function placeStatus() {
  status.hidden = !showStatus;
  const crown = avatar?.crownAnchor(), head = avatar?.headAnchor();
  if (!crown || !head) return;
  status.style.setProperty('--status-x', `${crown.x * 100}%`);
  status.style.setProperty('--status-crown', `${crown.y * 100}%`);
  if (showStatus) host?.reportHeadAnchor({ x: crown.x, y: status.getBoundingClientRect().top / innerHeight, source: 'Status-label-projection' });
  else host?.reportHeadAnchor(head);
}
function setStatusVisibility(value) {
  showStatus = value !== false;
  placeStatus();
}
function report() {
  const instruction = displayInstruction(taskPresentation.last);
  const idle = instruction.state === 'idle';
  const detail = error ? '静态显示' : !avatar?.ready ? '加载中' : idle ? (paused ? '动态已暂停' : '待机') : instruction.label;
  const state = { ready: !!avatar?.ready, paused, status: characterName + ' · ' + detail, error, parameters: avatar?.entries.size || 0, textures: avatar?.textures.length || 0, frames: avatar?.frames || 0 };
  if (status.textContent !== state.status) status.textContent = state.status;
  canvas.dataset.ready = String(state.ready); host?.reportPresence(state);if(avatar?.ready)host?.reactionReport({id:avatar.driver.getState().reaction?.id||'',played:!!avatar.driver.getState().reaction?.id,state:avatar.driver.getState().reaction});
}
function stopDrag(event, click = false) {
  const previous = drag; drag = null;
  if (previous) {
    if (canvas.hasPointerCapture(previous.id)) canvas.releasePointerCapture(previous.id);
    if (previous.started) { avatar?.driver.endDrag(); host?.endDrag(); }
    else if (click && !paused) {
      const direction=previous.x < innerWidth / 2 ? -1 : 1;
      if(avatar?.r01)avatar.r01.tap(previous.part,direction);
      else avatar?.driver.triggerGesture('interaction.tap', { direction });
    }
  }
}
function stopLoop() { cancelAnimationFrame(frame); frame = 0; avatar?.suspend(); stopDrag(); }
function fail(reason) {
  failed = true; error = reason.message || String(reason); stopLoop(); avatar?.dispose();
  canvas.hidden = true; fallback.hidden = false; host?.setHit(false); report();
}
function tick(now) {
  frame = 0; if (disposed || failed || !visible || paused || !avatar?.ready) return;
  try { flushTask(); avatar.render(now); } catch (reason) { fail(reason); return; }
  frame = requestAnimationFrame(tick);
}
function resumeLoop() { if (!frame && !disposed && !failed && visible && !paused && avatar?.ready) frame = requestAnimationFrame(tick); }
function lifecycle(next) {
  const wasInactive = !visible || paused;
  visible = !!next.visible && !document.hidden;
  if (typeof next.paused === 'boolean') paused = next.paused;
  avatar?.driver.setPaused(paused);
  if (!visible || paused) { avatar?.driver.stopReaction('隐藏或暂停'); queuedInstruction = taskPresentation.restore(); stopLoop(); }
  else { if (wasInactive) queuedInstruction = taskPresentation.restore(); flushTask(); resumeLoop(); } report();
}
function pointer(x, y) {
  if (!avatar?.ready || !visible) return;
  const rect = canvas.getBoundingClientRect(), nx = (x - rect.left) / rect.width, ny = (y - rect.top) / rect.height;
  if (!paused) avatar.driver.setMouse(nx * 2 - 1, 1 - ny * 2);
  if (!drag) host?.setHit(avatar.hitTest(nx, ny), { x, y });
}
canvas.addEventListener('pointerdown', event => {
  host?.interact();
  if (event.button !== 0 || !avatar?.ready) return;
  const rect = canvas.getBoundingClientRect();
  const nx=(event.clientX-rect.left)/rect.width,ny=(event.clientY-rect.top)/rect.height;
  if (!avatar.hitTest(nx,ny)) return;
  // Pin the pressed part before it moves. Fire only on release without a drag.
  const part=avatar.r01?.partAt(nx,ny);
  if(!avatar.r01)avatar.driver.playReaction(RECIPES.called,{id:'user:called',reason:'用户唤起'});
  drag = { id: event.pointerId, part, x: event.clientX, y: event.clientY, screenX: event.screenX, screenY: event.screenY, lastX: event.screenX, time: event.timeStamp, started: false };
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', event => {
  pointer(event.clientX, event.clientY);
  if (!drag || drag.id !== event.pointerId) return;
  if (!drag.started && Math.hypot(event.screenX - drag.screenX, event.screenY - drag.screenY) > 5) {
    drag.started = paused || avatar.driver.beginDrag(); if (drag.started) host?.beginDrag();
  }
  if (drag.started) { avatar.driver.moveDrag((event.screenX - drag.lastX) / Math.max(1, event.timeStamp - drag.time)); host?.drag(); }
  drag.lastX = event.screenX; drag.time = event.timeStamp;
});
canvas.addEventListener('pointerup', event => stopDrag(event, true));
canvas.addEventListener('pointercancel', stopDrag); canvas.addEventListener('lostpointercapture', stopDrag);
document.getElementById('character').addEventListener('contextmenu', event => { event.preventDefault(); stopDrag(); host?.showCharacterMenu(); });
window.addEventListener('blur', () => { stopDrag(); avatar?.driver.setMouse(0, 0); });
document.addEventListener('visibilitychange', () => lifecycle({ visible: !document.hidden }));
canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); failed = true; error = 'WebGL 上下文丢失，等待恢复；也可从面板重新加载'; stopLoop(); canvas.hidden = true; fallback.hidden = false; host?.setHit(false); report(); });
canvas.addEventListener('webglcontextrestored', () => location.reload());
const observer = new ResizeObserver(() => { if (avatar?.ready) { if (paused && visible) { try { avatar.render(performance.now(), true); } catch (reason) { fail(reason); } } placeStatus(); } }); observer.observe(canvas);
const unsubscribeLifecycle = host?.onLifecycle(lifecycle), unsubscribePointer = host?.onPointer(p => pointer(p.x, p.y));
const unsubscribeStatus = host?.onPresenceStatusVisible(setStatusVisibility);
const unsubscribeTask = host?.onTask(taskUpdate);
const unsubscribeChat = host?.onChat(chatUpdate);
const unsubscribeSpeech = host?.onSpeech(speechUpdate);
const unsubscribeTts = host?.onTts(value => { playback = value; if (!value.active) avatar?.silenceAudio(); queuedInstruction = displayInstruction(taskPresentation.restore()); flushTask(); report(); });
host?.onSinging(value => { singing = value; avatar?.setSingingMotion(value.settings?.motion); queuedInstruction = taskPresentation.restore(); flushTask(); report(); });
host?.onSingingAudio(value => { if(value.action==='smile')avatar?.playSongSmile(); });
function agentUpdate(value) { if (!value || value.revision < agent.revision) return; agent = value; queuedInstruction = displayInstruction(taskPresentation.restore()); flushTask(); report(); }
const unsubscribeAgent = host?.onAgent(agentUpdate);
const unsubscribeReaction = host?.onReaction(value=>{
  if(value.kind==='stop'){avatar?.driver.stopReaction('宿主取消');return;}
  if(value.kind==='reduced'){if(avatar){avatar.driver.reducedMotion=value.value;avatar.driver.stopReaction('调整动态');}return;}
  if(!avatar?.ready||!visible||paused||Date.now()>value.expiresAt)return;
  if(value.source==='model'&&(value.sessionId!==chat.conversationId||value.turnId!==chat.generationId||['stopping','cancelled','error'].includes(chat.phase)))return;
  try{const played=avatar.driver.playReaction(value.recipe,{id:value.key||value.id,source:value.source,reason:value.source==='model'?'本轮模型表达':'本地预览'});host?.reactionReport({id:value.id,played,state:avatar.driver.getState().reaction});}catch(e){host?.reactionReport({id:value.id,played:false,error:e.message});}
});
const timer = setInterval(report, 1000);
window.addEventListener('pagehide', () => { disposed = true; clearInterval(timer); stopLoop(); observer.disconnect(); unsubscribeLifecycle?.(); unsubscribeStatus?.(); unsubscribePointer?.(); unsubscribeTask?.(); unsubscribeChat?.(); unsubscribeSpeech?.(); unsubscribeAgent?.(); unsubscribeTts?.(); unsubscribeReaction?.(); avatar?.dispose(); }, { once: true });
// Read-only diagnostics; this is not a model expression or task-control interface.
window.presenceDebug = { get state() { return { ready: !!avatar?.ready, rig: avatar?.rig, paused, visible, failed, error, frames: avatar?.frames || 0, values: avatar?.values, headAnchor: avatar?.headAnchor(), crownAnchor: avatar?.crownAnchor(), footAnchor: avatar?.anchor(), nativeMouthOpenY: avatar?.mouthValue() || 0, touch: avatar?.r01?.touch, singingOffsets: avatar?.singingOffsets, songExpression: avatar?.songExpression, driver: avatar?.driver.getState(), task: taskPresentation.update, chat, successFeedbacks: taskPresentation.feedbacks }; } };
try {
  if (host) {
    const info = await host.getPresence();
    characterName = info.characterName || characterName;
    setStatusVisibility(info.showStatus);
  } else setStatusVisibility(true);
  report();
  document.title = characterName + ' · 桌面驻留';
  const { NativeAvatar } = await import('/native-avatar.mjs');
  if (!disposed) {
    avatar = new NativeAvatar(canvas); avatar.setSingingMotion(singing.settings?.motion); await avatar.load();
    if (!disposed) {
      host?.reportAnchor(avatar.anchor());
      if (host) {
        const info = await host.getPresence();
        setStatusVisibility(info.showStatus); lifecycle(info);
        taskUpdate(await host.getTask()); chatUpdate(await host.getChatPresence()); speechUpdate(await host.getSpeech()); agentUpdate(await host.getAgent());
      } else placeStatus();
      if(host)avatar.driver.reducedMotion=(await host.getReactions()).reducedMotion;
      booted = true; queuedInstruction = taskPresentation.restore(); flushTask(); report(); resumeLoop();
    }
  }
} catch (reason) { if (!disposed) fail(reason); }
