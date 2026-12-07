// Haptics for the site's scenes (preview, 6 Dec 2026). A local stand-in with the same shape as the shared helper being
// made on preview/caps12; swap the import when that lands. Short ticks only:
// - navigator.vibrate where the browser has it (Android Chrome and Firefox). iPhone Safari has no vibrate: nothing happens.
// - only after the person has tapped, clicked or pressed a key on this page (scroll alone never buzzes);
// - off under prefers-reduced-motion;
// - never continuous: one pulse at most every 180 ms, and no pattern longer than a double tick.
const mq = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
const can = typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
let armed = false, last = 0;
if (can) for (const ev of ["pointerdown", "keydown"]) addEventListener(ev, () => { armed = true; }, { capture: true, passive: true });

function pulse(pattern) {
  if (!can || !armed || mq?.matches) return false;
  const now = performance.now();
  if (now - last < 180) return false;
  last = now;
  try { return navigator.vibrate(pattern); } catch { return false; }
}

export const tick = () => pulse(10);                  // a step changes
export const doubleTick = () => pulse([10, 70, 10]);  // the merge or the "Verified" moment
export const haptics = { tick, doubleTick, get available() { return can && !mq?.matches; } };
