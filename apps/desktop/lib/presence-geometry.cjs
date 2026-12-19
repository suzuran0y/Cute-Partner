'use strict';
// The native canvas fills the window. Older settings stored the position of a taller window.
const OLD_FOOTER = 26;
function sizeFor(scale) { const width = Math.round(360 * scale); return { width, height: Math.round(width * 2048 / 1536) }; }
function clampBounds(bounds, area) {
  return { ...bounds, x: Math.round(Math.max(area.x, Math.min(bounds.x, area.x + Math.max(0, area.width - bounds.width)))), y: Math.round(Math.max(area.y, Math.min(bounds.y, area.y + Math.max(0, area.height - bounds.height)))) };
}
function scaledBounds(old, scale, anchor = { x: .5, y: .9 }) {
  const next = sizeFor(scale);
  return { ...next, x: Math.round(old.x + (old.width - next.width) * anchor.x), y: Math.round(old.y + (old.height - next.height) * anchor.y) };
}
function readSettings(value) {
  return { scale: Number.isFinite(value?.scale) && value.scale >= .65 && value.scale <= 1.3 ? value.scale : 1,
    alwaysOnTop: typeof value?.alwaysOnTop === 'boolean' ? value.alwaysOnTop : true,
    showStatus: value?.showStatus !== false,
    position: Number.isFinite(value?.position?.x) && Number.isFinite(value?.position?.y)
      ? { x: Math.round(value.position.x), y: Math.round(value.position.y) + (value.geometryVersion === 2 ? 0 : OLD_FOOTER) } : null };
}
module.exports = { sizeFor, clampBounds, scaledBounds, readSettings };
