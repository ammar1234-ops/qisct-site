// Haptics for qisct.com: one shared helper for every scene (the 3D opening, the week, the brain). Very short pulses
// through navigator.vibrate: a tick (10 ms) on a tap, a select or a step, a double tick for "verified" and the merge.
// - Where vibrate is missing (iPhone Safari, desktop Safari, Firefox on desktop) nothing happens and the toggle hides.
// - Off under prefers-reduced-motion, checked at every pulse.
// - Only after the person has tapped, clicked or pressed a key on this page (scroll alone never buzzes); browsers
//   require that anyway and we never try to get round it.
// - Never continuous: one pulse at most every 60 ms, and no pattern longer than a double tick.
// - An on/off switch: any button marked data-haptics-toggle, remembered in localStorage.
const KEY = "qisct.haptics";
const supported = typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
const mq = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
const reduce = () => !!mq?.matches;
let touched = false, last = 0;
if (supported) for (const ev of ["pointerdown", "keydown"]) addEventListener(ev, () => { touched = true; }, { capture: true, passive: true });

export function hapticsOn() { try { return localStorage.getItem(KEY) !== "off"; } catch { return true; } }
function setOn(on) { try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* storage blocked: stays on for this visit */ } }

// Can this browser vibrate right now (not reduced motion, switch on)?
export const available = () => supported && !reduce() && hapticsOn();
// Desktop Chrome has navigator.vibrate but no motor, so the switch shows only on touch screens.
export const hapticsAvailable = () => supported && !reduce() && typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;

function fire(pattern) {
  if (!supported || reduce() || !touched || !hapticsOn()) return false;
  const now = performance.now(); if (now - last < 60) return false; last = now;
  try { return navigator.vibrate(pattern); } catch { return false; }
}
export const tick = () => fire(10);                   // a tap, a select, a step changes
export const doubleTick = () => fire([10, 70, 10]);   // "verified" and the merge
export const haptics = { tick, doubleTick, get available() { return available(); } };

// Any button marked data-haptics-toggle becomes the on/off switch; all of them stay in step.
const toggles = new Set();
function render() { const on = hapticsOn(); toggles.forEach((b) => { b.setAttribute("aria-pressed", String(on)); b.textContent = on ? "Haptics on" : "Haptics off"; }); }
export function mountToggles(scope = document) {
  scope.querySelectorAll("[data-haptics-toggle]").forEach((b) => {
    if (toggles.has(b)) return;
    if (!hapticsAvailable()) { b.hidden = true; return; }
    toggles.add(b); b.hidden = false;
    b.addEventListener("click", () => { const on = !hapticsOn(); setOn(on); render(); if (on) tick(); });
  });
  render();
}
addEventListener("storage", (e) => { if (e.key === KEY) render(); });
