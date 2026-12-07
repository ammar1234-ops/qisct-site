// Pitch visuals on qisct.com (APR-000444, APR-000446), with eased timing. The race loops for as long as it is on
// screen (Ammar, 7 Dec 2026, APR-000599: always running, never paused, no Replay button); under reduced motion (the
// visitor's own OS setting) each shows its finished, static frame. Nothing here loads before it is near the screen.
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const whenSeen = (el, fn, opts = { threshold: 0.35 }) => {
  if (!el) return;
  if (!("IntersectionObserver" in window)) return fn(true);
  const io = new IntersectionObserver((es) => es.forEach((e) => fn(e.isIntersecting)), opts);
  io.observe(el);
};

// 1. One problem, many methods: four lanes race, each answer is checked, the best checked answer wins; the results
//    stay up for a few seconds, then the race runs again, on a loop while it is on screen.
const race = document.getElementById("race");
if (race) {
  const HOLD = 4;   // seconds the checked results stay up before the next race
  const longest = Math.max(...[...race.querySelectorAll("li")].map((li) => parseFloat(li.style.getPropertyValue("--t")) || 0));
  let timers = [], seen = false;
  const clear = () => { timers.forEach(clearTimeout); timers = []; };
  const run = () => {
    clear();
    race.classList.add("rs"); race.classList.remove("go", "won");   // snap back to the start without animating
    void race.offsetWidth; race.classList.remove("rs"); void race.offsetWidth;
    race.classList.add("go");
    timers.push(setTimeout(() => race.classList.add("won"), (longest + 0.6) * 1000));
    timers.push(setTimeout(() => { if (seen) run(); }, (longest + 0.6 + HOLD) * 1000));
  };
  if (reduce) { race.classList.add("go", "won"); }
  else whenSeen(race, (s) => { const was = seen; seen = s; if (s && !was) run(); else if (!s) clear(); });
}

// 2. How QISC thinks: now a live canvas scene of its own, /brand/thinks.js (preview).

// 3. The rendered core: Blender frames that play by themselves on a loop while on screen (APR-000599; it used to be
//    scrubbed by scroll): the three technologies drift in and settle (5 s), hold (2.5 s), drift back out (3 s), pause
//    (1 s). Until the full render lands, frames.json lists the preview frames; if it is missing, the poster stays.
const cored = document.getElementById("cored");
if (cored) {
  const frame = cored.querySelector(".frame"), cv = frame.querySelector("canvas"), cx = cv.getContext("2d");
  const beats = [...cored.querySelectorAll(".beats li")];
  const base = frame.dataset.frames, imgs = [];
  let count = 0, started = false, ct = 0, cOn = false, cLast = 0;
  const LOOP = [[5, 0, 1], [2.5, 1, 1], [3, 1, 0], [1, 0, 0]], LOOP_T = LOOP.reduce((a, [d]) => a + d, 0);
  const easeIO = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const progress = () => {
    let t = ct % LOOP_T;
    for (const [d, a, b] of LOOP) { if (t < d) return a + (b - a) * easeIO(t / d); t -= d; }
    return 0;
  };
  const paint = () => {
    const p = reduce ? 1 : progress();
    beats.forEach((b, i) => b.classList.toggle("on", reduce || p >= i / beats.length - 0.02));
    if (!count) return;
    const im = imgs[Math.round(p * (count - 1))];
    if (im && im.complete && im.naturalWidth) {
      if (cv.width !== im.naturalWidth) { cv.width = im.naturalWidth; cv.height = im.naturalHeight; }
      cx.fillStyle = "#fff"; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(im, 0, 0); frame.classList.add("live");
    }
  };
  const start = () => {
    if (started || reduce) return; started = true;
    fetch(`${base}frames.json`).then((r) => (r.ok ? r.json() : null)).then((j) => {
      if (!j || !j.count) return;
      count = j.count;
      for (let i = 0; i < count; i++) { const im = new Image(); im.decoding = "async"; im.onload = paint; im.src = `${base}${j.scene}_${String(i + 1).padStart(2, "0")}.webp`; imgs[i] = im; }
    }).catch(() => {});
  };
  whenSeen(cored, (seen) => { if (seen) { start(); paint(); } }, { rootMargin: "80% 0px" });
  const loop = (now) => {
    if (!cOn) { cLast = 0; return; }
    ct += cLast ? Math.min(0.05, (now - cLast) / 1000) : 0; cLast = now;
    paint(); requestAnimationFrame(loop);
  };
  if (!reduce) whenSeen(cored, (seen) => { const was = cOn; cOn = seen; if (cOn && !was) requestAnimationFrame(loop); }, { threshold: 0 });
  paint();
}

// 4. The proof ladder: the rungs draw in, one after another. None is ever marked achieved.
document.querySelectorAll(".ladder").forEach((l) => {
  if (reduce) return;
  [...l.querySelectorAll(".rungs i")].forEach((i, k) => i.style.setProperty("--d", `${k * 0.14}s`));
  if (l.getBoundingClientRect().top > innerHeight * 0.9) {
    l.classList.add("pre");
    let done = false;
    whenSeen(l, (seen) => { if (seen && !done) { done = true; requestAnimationFrame(() => l.classList.remove("pre")); } }, { threshold: 0.25 });
  }
});
