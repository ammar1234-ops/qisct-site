// One day of deliveries in Houston (preview, 7 Dec 2026, APR-000576: "build its animation from the post-hoc run").
// Drawn from a REAL measured run, HOU-DELIVERY-001 (post-hoc configuration), not a sample: every route below is the
// run log's own path over real OpenStreetMap roads, and every number on the page comes from that log or RESULTS.md.
// The data file /brand/houston/houston-day.json is a compact copy (delta-encoded grid points, no street addresses).
//
// Story, driven by scroll (the section maps its own scroll onto progress p in 0..1):
//   1. 1,000 stops appear.
//   2. The zone-based dispatcher's day plays in grey, 08:00 to 19:19; miles tick up to 1,148.
//   3. QISC's day plays in white, red at each van's head; then the counter falls to 851, "25.9% fewer".
//   4. 12:00 again: Westheimer Rd closes (red, flashing); the afternoon plan dims and the replanned afternoons draw in.
//   5. Verified by an independent checker.
// Canvas 2D in grid units (one transform), finished layers cached off screen, redraw only when something moved, and
// only while on screen. Under reduced motion: one still final frame and every number as text.
import { C, FONT, clamp, lerp, ease, fitCanvas, onScreenLoop, verifiedBadge, tag, reducedMotion } from "./kit.js";
import { typer } from "./typer.js";
import { tick } from "./haptics.js";

const fig = document.getElementById("hx");
if (fig) start(fig);

function start(fig) {
  const scroller = fig.closest(".hx-scroll") || fig;
  const cv = fig.querySelector("canvas");
  const caps = [...fig.querySelectorAll(".hx-caps li")];
  const $ = (id) => document.getElementById(id);
  const out = { who: $("hx-who"), mi: $("hx-mi"), miSub: $("hx-mi-sub"), pct: $("hx-pct"), vh: $("hx-vh"), late: $("hx-late"), vans: $("hx-vans"), ver: $("hx-ver") };
  const still = reducedMotion();
  const ty = typer(fig.querySelector(".hx-ty"));
  let D = null, G = null, capOn = -1, pShown = 0, lastKey = "";

  // ---- phases on the scroll (p in 0..1) ------------------------------------------------------------------------------
  const PH = { stops: [0.0, 0.08], base: [0.10, 0.34], qisc: [0.40, 0.60], fall: [0.61, 0.66], close: [0.70, 0.73], replan: [0.73, 0.87], ver: [0.90, 0.94] };
  const at = (ph, p) => clamp((p - PH[ph][0]) / (PH[ph][1] - PH[ph][0]));
  const step = (p) => (p < 0.09 ? 0 : p < 0.38 ? 1 : p < 0.68 ? 2 : p < 0.89 ? 3 : 4);

  // ---- decode ----------------------------------------------------------------------------------------------------------
  function decode(r) {
    const xy = (a) => { const o = new Float32Array(a.length); let x = 0, y = 0; for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; o[i] = x; o[i + 1] = y; } return o; };
    const ts = (a) => { const o = new Float32Array(a.length); let t = 0; for (let i = 0; i < a.length; i++) { t += a[i]; o[i] = t * 10; } return o; };
    const van = (v) => {
      if (!v) return null;
      const p = xy(v.p), t = ts(v.t), n = t.length, cum = new Float32Array(n);
      for (let i = 1; i < n; i++) cum[i] = cum[i - 1] + Math.hypot(p[2 * i] - p[2 * i - 2], p[2 * i + 1] - p[2 * i - 1]);
      return { p, t, n, cum, t0: t[0], t1: t[n - 1], visits: v.v, x: !!v.x };
    };
    const plans = {}; for (const k of ["baseline", "qisc", "replan"]) plans[k] = r.plans[k].map(van).filter(Boolean);
    const stops = xy(r.stops), ns = stops.length / 2;
    const served = (vans) => { const s = new Float32Array(ns).fill(Infinity), late = new Uint8Array(ns); for (const v of vans) for (const [id, t, l] of v.visits) { s[id] = t * 10; if (l) late[id] = 1; } return { s, late }; };
    const len = (vans) => vans.reduce((a, v) => a + v.cum[v.n - 1], 0);
    const tEnd = (vans) => Math.max(...vans.map((v) => v.t1));
    // Stops appear in a scattered order (fixed, so the scene is the same every time).
    const order = new Uint16Array(ns).map((_, i) => i); let seed = 20261207;
    for (let i = ns - 1; i > 0; i--) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; const j = seed % (i + 1); [order[i], order[j]] = [order[j], order[i]]; }
    const sB = served(plans.baseline), lateB = []; for (let i = 0; i < ns; i++) if (sB.late[i]) lateB.push(sB.s[i]);
    return { r, plans, stops, ns, order, sB, lateB, sQ: served(plans.qisc), sR: served(plans.replan),
      lenB: len(plans.baseline), lenQ: len(plans.qisc), endB: tEnd(plans.baseline), endQ: tEnd(plans.qisc), endR: tEnd(plans.replan),
      tClose: r.closure.t * 10, clo: r.closure.seg, depot: r.depot, grid: r.grid, m: r.metrics };
  }

  // ---- layout and cached layers (on resize only) -----------------------------------------------------------------------
  const view = fitCanvas(cv, (s) => { layout(s.w, s.h); if (still && D) paintStill(); else lastKey = ""; });
  function layer(W, H, dpr) { const c = document.createElement("canvas"); c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); return c; }
  function layout(W, H) {
    if (!D) return;
    const dpr = view.size.dpr, narrow = W < 560;
    const pad = narrow ? 10 : 22, top = narrow ? 46 : 44, bot = narrow ? 30 : 40;
    const s = Math.min((W - 2 * pad) / D.grid.w, (H - top - bot) / D.grid.h);
    const ox = (W - D.grid.w * s) / 2, oy = top + (H - top - bot - D.grid.h * s) / 2;
    G = { W, H, dpr, s, ox, oy, narrow, fs: narrow ? 10.5 : 12 };
    // Layers: the road network the routes imply (all three plans, faint), and each finished plan.
    const mk = (fn) => { const c = layer(W, H, dpr), x = c.getContext("2d"); grid(x); fn(x); return c; };
    G.roads = mk((x) => { strokeVans(x, [...D.plans.baseline, ...D.plans.qisc, ...D.plans.replan], Infinity, "#24262b", 2.2); });
    G.baseFull = mk((x) => strokeVans(x, D.plans.baseline, Infinity, "rgba(141,144,151,0.9)", 1.15));
    G.qMorning = mk((x) => strokeVans(x, D.plans.qisc, D.tClose, "rgba(244,244,244,0.92)", 1.35));
    G.qFull = mk((x) => strokeVans(x, D.plans.qisc, Infinity, "rgba(244,244,244,0.92)", 1.35));
    G.qAfter = mk((x) => strokeVans(x, D.plans.qisc, Infinity, "rgba(244,244,244,0.92)", 1.35, D.tClose));
    // Label widths, measured once.
    const cx = view.cx; cx.font = `600 ${G.fs}px ${FONT}`;
    G.wClose = cx.measureText("Westheimer Rd closed · 12:00").width;
  }
  // Grid-unit transform for a context (CSS px -> device px is folded in).
  function grid(x) { x.setTransform(G.dpr * G.s, 0, 0, G.dpr * G.s, G.dpr * G.ox, G.dpr * G.oy); }
  function css(x) { x.setTransform(G.dpr, 0, 0, G.dpr, 0, 0); }
  const sx = (gx) => G.ox + gx * G.s, sy = (gy) => G.oy + gy * G.s;

  // Index of the last point at or before time T (binary search).
  function idx(v, T) { let lo = 0, hi = v.n - 1; if (T <= v.t[0]) return 0; if (T >= v.t[hi]) return hi; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (v.t[m] <= T) lo = m; else hi = m; } return lo; }
  // Path of each van from time `from` up to time T (tip interpolated); returns the length drawn and the tips.
  function pathVans(x, vans, T, from = -Infinity, tips = null) {
    let drawn = 0; x.beginPath();
    for (const v of vans) {
      if (T <= v.t0 || T <= from) continue;
      const a = from > v.t0 ? idx(v, from) : 0, k = idx(v, T), p = v.p;
      x.moveTo(p[2 * a], p[2 * a + 1]);
      for (let i = a + 1; i <= k; i++) x.lineTo(p[2 * i], p[2 * i + 1]);
      drawn += v.cum[k] - v.cum[a];
      if (k < v.n - 1 && T < v.t1) {
        const f = clamp((T - v.t[k]) / Math.max(1, v.t[k + 1] - v.t[k]));
        const hx = lerp(p[2 * k], p[2 * k + 2], f), hy = lerp(p[2 * k + 1], p[2 * k + 3], f);
        x.lineTo(hx, hy); drawn += (v.cum[k + 1] - v.cum[k]) * f;
        tips?.push(hx, hy, v.x ? 1 : 0);
      }
    }
    return drawn;
  }
  function strokeVans(x, vans, T, color, px, from) {
    pathVans(x, vans, T, from); x.strokeStyle = color; x.lineWidth = px / G.s; x.lineJoin = "round"; x.lineCap = "round"; x.stroke();
  }
  function blit(img, a = 1) { const x = view.cx; x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = a; x.drawImage(img, 0, 0); x.globalAlpha = 1; }

  // ---- one frame from progress p ---------------------------------------------------------------------------------------
  const clock = (T) => { const m = Math.max(0, Math.round(T / 60)) + 480; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
  function draw(p, now) {
    const x = view.cx, { W, H, s, narrow, fs } = G, u = 1 / s;   // u: one CSS pixel in grid units
    css(x); x.fillStyle = C.bg; x.fillRect(0, 0, W, H);
    const a0 = at("stops", p), ab = at("base", p), aq = at("qisc", p), ac = at("close", p), ar = at("replan", p), av = at("ver", p);
    const TB = ab * D.endB, TQ = aq * D.endQ, TR = lerp(D.tClose, D.endR, ar);
    const inQ = p >= PH.qisc[0] - 0.03, inR = ac > 0;
    blit(G.roads, clamp(a0 * 1.5));

    // Dispatcher: grey, drawn live while its day plays, then cached; dims when QISC takes over.
    let drawnB = 0;
    if (ab >= 1) { drawnB = D.lenB; blit(G.baseFull, inQ ? lerp(1, 0.26, clamp((p - PH.qisc[0] + 0.03) / 0.04)) : 1); }
    else if (ab > 0) { grid(x); drawnB = pathVans(x, D.plans.baseline, TB); x.strokeStyle = "rgba(141,144,151,0.9)"; x.lineWidth = 1.15 * u; x.lineJoin = "round"; x.lineCap = "round"; x.stroke(); }

    // QISC: white, each van's head red while it drives.
    const tips = [];
    if (aq > 0) {
      if (inR) { blit(G.qMorning); blit(G.qAfter, lerp(1, 0.16, ease(ac))); }
      else if (aq >= 1) blit(G.qFull);
      else { grid(x); pathVans(x, D.plans.qisc, TQ, -Infinity, tips); x.strokeStyle = "rgba(244,244,244,0.92)"; x.lineWidth = 1.35 * u; x.lineJoin = "round"; x.lineCap = "round"; x.stroke(); }
    }
    // Replan: the 11 vans still out at 12:00 draw their new afternoons; a van whose plan used the closed road in red.
    if (ar > 0) {
      grid(x); x.lineJoin = "round"; x.lineCap = "round";
      const ok = D.plans.replan.filter((v) => !v.x), hit = D.plans.replan.filter((v) => v.x);
      pathVans(x, ok, TR, D.tClose, tips); x.strokeStyle = "rgba(244,244,244,0.95)"; x.lineWidth = 1.5 * u; x.stroke();
      pathVans(x, hit, TR, D.tClose, tips); x.strokeStyle = C.redHi; x.lineWidth = 2 * u; x.stroke();
    }

    // Stops: hidden, waiting (graphite), served by the plan on screen (metal for the dispatcher, white for QISC).
    grid(x);
    const r = (narrow ? 1.5 : 1.7) * u, nShow = Math.floor(ease(a0) * D.ns), pop = Math.max(1, Math.round(D.ns * 0.06));
    const wait = new Path2D(), done = new Path2D(), fresh = new Path2D(), late = [];
    for (let j = 0; j < nShow; j++) {
      const i = D.order[j], gx = D.stops[2 * i], gy = D.stops[2 * i + 1];
      let sv;
      if (inR) sv = D.sQ.s[i] < D.tClose || D.sR.s[i] <= TR;
      else if (aq > 0) sv = D.sQ.s[i] <= TQ;
      else sv = D.sB.s[i] <= TB;
      (j > nShow - pop && a0 < 1 ? fresh : sv ? done : wait).rect(gx - r, gy - r, 2 * r, 2 * r);
      if (!inQ && D.sB.late[i] && D.sB.s[i] <= TB) late.push(gx, gy);
    }
    x.fillStyle = "#5d6067"; x.fill(wait);
    x.fillStyle = aq > 0 ? C.white : "#b9bbc0"; x.fill(done);
    x.fillStyle = C.white; x.fill(fresh);
    if (late.length) { // the dispatcher's late stops: red rings
      x.beginPath(); for (let k = 0; k < late.length; k += 2) { x.moveTo(late[k] + 6 * u, late[k + 1]); x.arc(late[k], late[k + 1], 6 * u, 0, Math.PI * 2); }
      x.strokeStyle = C.redHi; x.lineWidth = 1.4 * u; x.stroke();
    }
    // Van heads: red.
    if (tips.length) { x.beginPath(); for (let k = 0; k < tips.length; k += 3) { x.moveTo(tips[k] + 3 * u, tips[k + 1]); x.arc(tips[k], tips[k + 1], 3 * u, 0, Math.PI * 2); } x.fillStyle = C.redHi; x.fill(); }

    // Westheimer closure: flashes red as it closes, then stays red.
    if (inR) {
      const flash = ac < 1 || ar < 0.12 ? 0.55 + 0.45 * Math.sin(now * 14) : 1;
      x.beginPath(); for (let k = 0; k < D.clo.length; k += 4) { x.moveTo(D.clo[k], D.clo[k + 1]); x.lineTo(D.clo[k + 2], D.clo[k + 3]); }
      x.globalAlpha = flash; x.strokeStyle = C.red; x.lineWidth = 7 * u; x.stroke(); x.strokeStyle = C.redHi; x.lineWidth = 2.5 * u; x.stroke(); x.globalAlpha = 1;
    }

    // Depot.
    css(x);
    const dx = sx(D.depot[0]), dy = sy(D.depot[1]);
    x.fillStyle = C.bg; x.fillRect(dx - 7, dy - 7, 14, 14); x.fillStyle = C.white; x.fillRect(dx - 5, dy - 5, 10, 10);
    if (a0 > 0.5) tag(x, "DEPOT", dx + 11, dy, C.white, "left", narrow ? 9.5 : 10.5);

    // Closure and replan labels, above the closed stretch.
    if (inR) {
      let lx = sx(D.clo[0]), ly = sy(D.clo[1]);
      for (let k = 0; k < D.clo.length; k += 2) { lx = Math.min(lx, sx(D.clo[k])); ly = Math.min(ly, sy(D.clo[k + 1])); }
      lx = clamp(lx - 4, 8, W - G.wClose - 8); ly -= narrow ? 30 : 38;
      x.globalAlpha = ease(ac * 2);
      x.font = `600 ${fs}px ${FONT}`; x.textAlign = "left"; x.textBaseline = "middle";
      x.fillStyle = "rgba(11,11,12,0.8)"; x.fillRect(lx - 4, ly - fs, G.wClose + 8, fs * 2 + (ar > 0.02 ? fs * 1.6 : 0));
      x.fillStyle = C.redHi; x.fillText("Westheimer Rd closed · 12:00", lx, ly);
      if (ar > 0.02) { x.globalAlpha = ease(clamp(ar * 6)); x.fillStyle = C.white; x.fillText("Replanned in 44.6 s", lx, ly + fs * 1.6); }
      x.globalAlpha = 1;
    }

    // Clock and plan name, top left; legend, bottom left.
    let who = "", T = 0;
    if (inR) { who = "QISC · AFTER THE CLOSURE"; T = TR; } else if (aq > 0) { who = "QISC"; T = TQ; } else if (ab > 0) { who = "ZONE-BASED DISPATCHER"; T = TB; }
    if (who) {
      x.font = `600 ${narrow ? 18 : 22}px ${FONT}`; x.textAlign = "left"; x.textBaseline = "middle"; x.fillStyle = C.white;
      x.fillText(clock(T), 12, narrow ? 17 : 22);
      tag(x, who, narrow ? 72 : 88, narrow ? 17 : 22, aq > 0 ? C.white : C.mute, "left", narrow ? 9.5 : 10.5);
    } else tag(x, a0 > 0 ? "HOUSTON · 1,000 STOPS · 25 KM SQUARE" : "HOUSTON", 12, narrow ? 17 : 22, C.mute, "left", narrow ? 9.5 : 10.5);
    const ly = narrow ? 36 : H - 18;   // on a phone the legend sits under the clock, clear of the tag
    let lx = 12;
    const key = (col, label, w = 1.6) => { x.beginPath(); x.moveTo(lx, ly); x.lineTo(lx + 16, ly); x.strokeStyle = col; x.lineWidth = w; x.stroke(); tag(x, label, lx + 22, ly, C.mute, "left", narrow ? 9.5 : 10.5); x.font = `600 ${narrow ? 9.5 : 10.5}px ${FONT}`; lx += 22 + x.measureText(label).width + 16; };
    if (ab > 0) key("rgba(141,144,151,0.9)", "DISPATCHER");
    if (aq > 0) key(C.white, "QISC");
    if (inR) key(C.redHi, narrow ? "USED THE CLOSED ROAD" : "ROUTE THAT USED THE CLOSED ROAD", 2);
    // Scale: 5 miles.
    if (a0 > 0 && !narrow) { // scale bar, above the "Illustration of a real run" tag
      const L = 8046.7 / D.grid.mPerU * s, ex = W - 12, sy0 = H - (narrow ? 38 : 46);
      x.beginPath(); x.moveTo(ex - L, sy0 - 4); x.lineTo(ex - L, sy0); x.lineTo(ex, sy0); x.lineTo(ex, sy0 - 4); x.strokeStyle = C.mute; x.lineWidth = 1; x.stroke();
      tag(x, "5 MI", ex - L / 2, sy0 - 9, C.mute, "center", narrow ? 9 : 10);
    }

    // Verified: the red badge, top right.
    if (av > 0) {
      const k = ease(av), bx = W - (narrow ? 20 : 26), by = narrow ? 17 : 22;
      verifiedBadge(x, bx, by, (narrow ? 8 : 10) * (0.6 + 0.4 * k), k);
      x.globalAlpha = k; x.font = `600 ${fs + 1}px ${FONT}`; x.textAlign = "right"; x.textBaseline = "middle"; x.fillStyle = C.white;
      x.fillText("Verified", bx - (narrow ? 14 : 18), by); x.globalAlpha = 1;
    }
    return drawnB;
  }

  // ---- numbers as real text beside the map -----------------------------------------------------------------------------
  const fmt = (v, d = 0) => v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const setT = (el, t) => { if (el && el.textContent !== t) el.textContent = t; };
  function setHTML(el, h) { if (el && el._h !== h) { el._h = h; el.innerHTML = h; } }
  function numbers(p, drawnB) {
    const m = D.m, B = m.baseline, Q = m.qisc, f = ease(at("fall", p));
    if (p < PH.base[0]) {
      setT(out.who, "1,000 stops · 12 vans · one day"); setT(out.mi, "0"); setT(out.miSub, "Miles driven");
      setT(out.pct, ""); setT(out.vh, "–"); setT(out.late, "–"); setT(out.vans, "–");
    } else if (f <= 0) {
      // While the day plays, miles and late stops build up with it; van-hours are shown once the day is over.
      const doneB = p >= PH.base[1], TB = at("base", p) * D.endB;
      const mi = doneB ? B.miles : B.miles * (drawnB / D.lenB), late = doneB ? B.late : D.lateB.filter((t) => t <= TB).length;
      setT(out.who, "Zone-based dispatcher"); setT(out.mi, fmt(mi)); setT(out.miSub, "Miles driven, dispatcher");
      setT(out.pct, ""); setT(out.vh, doneB ? fmt(B.van_hours, 1) : "–"); setT(out.late, String(late)); setT(out.vans, String(B.vans));
    } else {
      setT(out.who, f >= 1 ? "QISC vs the dispatcher" : "Zone-based dispatcher");
      setT(out.mi, fmt(lerp(B.miles, Q.miles, f))); setT(out.miSub, f >= 1 ? `Miles driven, QISC (dispatcher ${fmt(B.miles, 1)})` : "Miles driven");
      setT(out.pct, f >= 1 ? `${fmt(D.r.miles_fewer_pct, 1)}% fewer` : "");
      setHTML(out.vh, f >= 1 ? `${fmt(Q.van_hours, 1)} <small>vs ${fmt(B.van_hours, 1)}</small>` : fmt(B.van_hours, 1));
      setHTML(out.late, f >= 1 ? `${Q.late} <small>vs ${B.late}</small>` : String(B.late));
      setHTML(out.vans, f >= 1 ? `${Q.vans} <small>vs ${B.vans}</small>` : String(B.vans));
    }
    out.ver?.classList.toggle("on", p >= PH.ver[0]);
  }

  // ---- captions: numbered list (real text) and the typed line ----------------------------------------------------------
  const SAY = ["1,000 delivery stops across Houston, on real roads.", "Our simple dispatcher baseline sends 12 vans: 1,148 miles, 16 stops late.",
    "QISC plans the whole fleet at once: 851 miles, 11 vans, none late.", "12:00. Westheimer Rd closes. QISC replans the 11 vans still out in 44.6 s.",
    "Every plan checked, road by road, by a separate checker."];
  function setCaption(k) {
    if (k === capOn) return;
    if (k === 4 && capOn === 3) tick();           // a single tick at "Verified" (only after the reader has interacted)
    capOn = k; caps.forEach((li, i) => li.classList.toggle("on", i === k)); ty.set(SAY[k]);
  }

  // ---- scroll -> progress; positions cached on resize, per frame only scrollY is read -----------------------------------
  let top = 0, span = 1;
  const measure = () => { const r = scroller.getBoundingClientRect(); top = r.top + scrollY; span = Math.max(1, r.height - innerHeight); };
  // The page above changes height as fonts, images and other scenes load, so watch the body as well as the section.
  const ro = new ResizeObserver(measure); ro.observe(scroller); ro.observe(document.body); addEventListener("resize", measure, { passive: true });
  const target = () => clamp((scrollY - top + innerHeight * 0.1) / (span * 0.96));

  function paintStill() { if (!G) return; draw(1, 0); numbers(1, D.lenB); }
  function load(r) {
    D = decode(r); D.grid.mPerU = ((r.grid.lat[1] - r.grid.lat[0]) * 111320) / r.grid.h;
    layout(view.size.w, view.size.h);
    if (still) { paintStill(); caps.forEach((li) => li.classList.add("on")); ty.set(SAY[4]); fig.classList.add("hx-still"); return; }
    measure(); pShown = target();
  }
  window.qiscHouston = { get data() { return D && D.r; } };

  view.cx.fillStyle = C.bg; view.cx.fillRect(0, 0, view.size.w, view.size.h);
  fetch(fig.dataset.run || "/brand/houston/houston-day.json").then((r) => (r.ok ? r.json() : Promise.reject(r.status))).then(load).catch(() => {});

  if (!still) onScreenLoop(fig, (dt, now) => {
    if (!D || !G) return;
    pShown += (target() - pShown) * (1 - Math.exp(-dt * 7));     // eased, so a flick of the wheel never jumps
    if (Math.abs(target() - pShown) < 1e-5) pShown = target();
    const flashing = pShown >= PH.close[0] && pShown < PH.replan[0] + 0.02;
    const k = `${pShown.toFixed(5)}|${G.W}x${G.H}`;
    if (k !== lastKey || flashing) { lastKey = k; const drawnB = draw(pShown, now); numbers(pShown, drawnB); }
    setCaption(step(pShown)); ty.step(dt);
  });
}
