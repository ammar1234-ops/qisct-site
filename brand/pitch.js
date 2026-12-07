// Pitch visuals on qisct.com (APR-000444, APR-000446). Each plays once as it comes into view, with eased timing; under
// reduced motion each shows its finished, static frame. Nothing here loads before it is near the screen.
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const whenSeen = (el, fn, opts = { threshold: 0.35 }) => {
  if (!el) return;
  if (!("IntersectionObserver" in window)) return fn(true);
  const io = new IntersectionObserver((es) => es.forEach((e) => fn(e.isIntersecting)), opts);
  io.observe(el);
};

// 1. One problem, many methods: four lanes race, each answer is checked, the best checked answer wins.
const race = document.getElementById("race");
if (race) {
  const finish = () => race.classList.add("won");
  const run = () => {
    race.classList.remove("go", "won");
    void race.offsetWidth;
    race.classList.add("go");
    const longest = Math.max(...[...race.querySelectorAll("li")].map((li) => parseFloat(li.style.getPropertyValue("--t")) || 0));
    setTimeout(finish, (longest + 0.6) * 1000);
  };
  if (reduce) { race.classList.add("go", "won"); }
  else {
    let played = false;
    whenSeen(race, (seen) => { if (seen && !played) { played = true; run(); } });
  }
  document.getElementById("race-again")?.addEventListener("click", () => (reduce ? null : run()));
}

// 2. How QISC thinks: now a live canvas scene of its own, /brand/thinks.js (preview).

// 3. The rendered core: Blender frames scrubbed by scroll. Until the full render lands, frames.json lists the preview
//    frames; if it is missing, the poster stays, a clean still.
const cored = document.getElementById("cored");
if (cored) {
  const frame = cored.querySelector(".frame"), cv = frame.querySelector("canvas"), cx = cv.getContext("2d");
  const beats = [...cored.querySelectorAll(".beats li")];
  const base = frame.dataset.frames, imgs = [];
  let count = 0, started = false;
  const progress = () => {
    const r = cored.getBoundingClientRect();
    if (innerWidth <= 800) return Math.max(0, Math.min(1, (innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.2)));
    return Math.max(0, Math.min(1, -r.top / Math.max(1, r.height - innerHeight)));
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
  addEventListener("scroll", paint, { passive: true });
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
