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

// 2. How QISC thinks: a point travels the loop; the step it reaches lights in the diagram and in the list.
const think = document.getElementById("think");
if (think) {
  const nodes = [...think.querySelectorAll(".node")], items = [...think.querySelectorAll("li")];
  const ring = think.querySelector(".ring"), runner = think.querySelector(".runner"), trail = think.querySelector(".trail");
  const len = ring.getTotalLength();
  const set = (k) => { nodes.forEach((n, i) => n.classList.toggle("on", i === k)); items.forEach((n, i) => n.classList.toggle("on", i === k)); };
  // Five loop steps sit at equal fifths of the ring (Model at the top); the objective enters once, first.
  const at = (f) => { const p = ring.getPointAtLength(((f % 1) + 1) % 1 * len); runner.setAttribute("cx", p.x); runner.setAttribute("cy", p.y); trail.style.strokeDashoffset = String(len * (1 - (f % 1))); };
  trail.style.strokeDasharray = String(len);
  if (reduce) { nodes.forEach((n) => n.classList.add("on")); runner.style.display = "none"; trail.style.strokeDashoffset = "0"; }
  else {
    let vis = false, t0 = 0, entered = false;
    const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
    const loop = (t) => {
      if (vis) {
        if (!t0) t0 = t;
        const el = (t - t0) / 1000;
        if (!entered) { set(0); at(0); if (el > 1.4) { entered = true; t0 = t; } }
        else {
          const s = Math.floor(el / 1.6), into = el / 1.6 - s;   // 1.6 s a step: travel (eased), then hold
          at((s + ease(Math.min(1, into / 0.55))) / 5);
          set(1 + (into < 0.55 ? s % 5 : (s + 1) % 5));
        }
      }
      requestAnimationFrame(loop);
    };
    whenSeen(think, (seen) => { vis = seen; if (!seen) { t0 = 0; } });
    set(0); at(0);
    requestAnimationFrame(loop);
  }
}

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
