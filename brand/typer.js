// Typed captions (preview, 6 Dec 2026): a short sentence types in, holds, and is erased when the next one comes. The
// typing is visual only: a polite live region receives each full sentence once, so a screen reader never hears letters.
// Under reduced motion the full sentence appears at once with no caret. The owner's frame loop drives step(dt), so a
// caption never runs while its scene is off screen.
// Markup: <p class="ty"></p> — this fills it.
const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function typer(el, { cps = 40, erase = 110 } = {}) {
  el.innerHTML = `<span class="ty-vis" aria-hidden="true"><span class="ty-txt"></span><i class="ty-caret"></i></span><span class="ty-sr" aria-live="polite"></span>`;
  const vis = el.querySelector(".ty-txt"), sr = el.querySelector(".ty-sr");
  let shown = "", target = "", n = 0, mode = "idle", acc = 0;   // mode: typing | erasing | idle
  const still = reduce();
  if (still) el.classList.add("ty-still");
  function set(text) {
    if (text === target) return;
    target = text; sr.textContent = text;                       // once per sentence, the whole sentence
    if (still) { shown = text; vis.textContent = text; return; }
    mode = shown ? "erasing" : "typing"; if (mode === "typing") n = 0;
  }
  function step(dt) {
    if (still || mode === "idle") return;
    acc += dt * (mode === "typing" ? cps : erase);
    const k = Math.floor(acc); if (!k) return; acc -= k;
    if (mode === "erasing") {
      n = Math.max(0, n - k); vis.textContent = shown.slice(0, n);
      if (!n) { shown = ""; mode = "typing"; }
    } else {
      n = Math.min(target.length, n + k); shown = target; vis.textContent = target.slice(0, n);
      if (n === target.length) mode = "idle";
    }
    const busy = mode !== "idle"; if (busy !== el._busy) { el._busy = busy; el.classList.toggle("ty-busy", busy); }
  }
  return { set, step, get text() { return target; } };
}
