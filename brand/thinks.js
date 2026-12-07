// How QISC thinks (preview, 6 Dec 2026). A live QISC brain at the centre, an army of agents in two rings around it
// (leads and their helpers, each with a role) and a quantum layer below. Work flows out along pathways that light red,
// results flow back, each one is checked at the brain's check ring, and only then does the verified answer go to you.
//
// The scene plays a RUN LOG: a JSON of steps (schema "qisc.thinks.run/1"). Today that is the sample at
// /brand/thinks/sample-run.json, clearly marked sample. A real run (for example a Houston delivery test) only needs to
// be written in the same shape and pointed at with data-run on the figure, or handed over with
//   window.qiscThinks.load(runObject)
// Step kinds: ask, plan, dispatch {from, to: id | [ids]}, return {from, to}, verify {of, ok}, answer. "t" is seconds from
// the start of the run; the scene maps the whole run onto the scroll, so real runs of any length fit.
import { C, FONT, clamp, lerp, ease, fitCanvas, onScreenLoop, check, cross, verifiedBadge, mark, tag, reducedMotion } from "./kit.js";
import { doubleTick } from "./haptics.js";
import { typer } from "./typer.js";

const fig = document.getElementById("think");
if (fig) start(fig);

function start(fig) {
  const scroller = fig.closest(".tk-scroll") || fig;
  const cv = fig.querySelector("canvas");
  const caps = [...fig.querySelectorAll(".tk-caps li")];
  const still = reducedMotion();
  let run = null, L = null, rtShown = -0.5, capOn = -1;

  // ---- the run log -> per-entity timelines -------------------------------------------------------------------------
  function compile(r) {
    const travel = r.travel ?? 1;
    const agents = r.agents.map((a) => ({ ...a }));
    const leads = agents.filter((a) => !a.lead), helpers = agents.filter((a) => a.lead);
    const links = new Map();   // "from>to" -> { from, to, on, off }
    const packets = [];        // { from, to, t0, t1, back }
    const busy = new Map();    // id -> { on, off }
    const verifies = [];
    let tAsk = 0, tPlan = null, tAnswer = null, tFirstVerify = null, tFirstWork = null;
    const link = (a, b) => { const k = a < b ? `${a}>${b}` : `${b}>${a}`; if (!links.has(k)) links.set(k, { a, b, on: Infinity, off: Infinity }); return links.get(k); };
    const b = (id) => { if (!busy.has(id)) busy.set(id, { on: Infinity, off: Infinity }); return busy.get(id); };
    for (const s of [...r.steps].sort((x, y) => x.t - y.t)) {
      if (s.kind === "ask") { tAsk = s.t; packets.push({ from: "you", to: "brain", t0: s.t, t1: s.t + travel, back: true }); }
      if (s.kind === "plan") tPlan = s.t;
      if (s.kind === "dispatch") for (const to of [].concat(s.to)) {
        const from = s.from || "brain", l = link(from, to);
        l.on = Math.min(l.on, s.t);
        packets.push({ from, to, t0: s.t, t1: s.t + travel });
        b(to).on = Math.min(b(to).on, s.t + travel);
        tFirstWork = tFirstWork == null ? s.t + travel : Math.min(tFirstWork, s.t + travel);
        if (tPlan == null) tPlan = s.t;
      }
      if (s.kind === "return") {
        const to = s.to || "brain", l = link(s.from, to);
        l.off = s.t + travel;
        packets.push({ from: s.from, to, t0: s.t, t1: s.t + travel, back: true });
        b(s.from).off = s.t;
      }
      if (s.kind === "verify") { verifies.push({ of: s.of, t: s.t, ok: s.ok !== false }); tFirstVerify ??= s.t; }
      if (s.kind === "answer") { tAnswer = s.t; packets.push({ from: "brain", to: "you", t0: s.t + 0.5, t1: s.t + 0.5 + travel, back: true, answer: true }); }
    }
    const tEnd = Math.max(...r.steps.map((s) => s.t)) + travel + 1.2;
    return { travel, agents, leads, helpers, links: [...links.values()], packets, busy, verifies, tAsk, tPlan: tPlan ?? 0,
      tWork: tFirstWork ?? 0, tCheck: tFirstVerify ?? tAnswer ?? tEnd, tAnswer, tEnd,
      quantum: !!(r.quantum && r.quantum.present !== false) };
  }

  // ---- layout (CSS pixels), recomputed on resize only ----------------------------------------------------------------
  let G = null;
  function layout(W, H) {
    if (!L) return;
    const narrow = W < 520;
    const c = { x: W / 2, y: H * (narrow ? 0.40 : 0.41) };
    const br = clamp(Math.min(W, H) * 0.085, 24, 60), rv = br * 1.5;
    const you = { x: W / 2, y: Math.max(20, H * 0.055) };
    const leadR = { x: W * (narrow ? 0.30 : 0.27), y: H * 0.205 }, helpR = { x: W * (narrow ? 0.43 : 0.40), y: H * 0.30 };
    const pos = { brain: c, you };
    // Leads share two arcs (right and left), leaving the top for you and the bottom for the quantum layer.
    const n = L.leads.length, right = Math.ceil(n / 2), left = n - right, deg = Math.PI / 180;
    const arc = (k, m, a0, a1) => (m === 1 ? (a0 + a1) / 2 : lerp(a0, a1, k / (m - 1)));
    const angle = new Map();
    L.leads.forEach((a, i) => {
      const th = i < right ? arc(i, right, -52, 52) : arc(i - right, left, 128, 232);
      angle.set(a.id, th * deg);
      pos[a.id] = { x: c.x + Math.cos(th * deg) * leadR.x, y: c.y + Math.sin(th * deg) * leadR.y, r: narrow ? 5 : 6.5, lead: true, role: a.role };
    });
    const kids = new Map(); L.helpers.forEach((h) => { if (!kids.has(h.lead)) kids.set(h.lead, []); kids.get(h.lead).push(h); });
    for (const [lead, hs] of kids) {
      const th0 = angle.get(lead) ?? 0, spread = 13 * deg;
      hs.forEach((h, k) => { const th = th0 + (k - (hs.length - 1) / 2) * spread; pos[h.id] = { x: c.x + Math.cos(th) * helpR.x, y: c.y + Math.sin(th) * helpR.y, r: narrow ? 2.8 : 3.4 }; });
    }
    // Quantum layer: a lattice of qubits seen slightly from above, three rows of seven.
    const q = [], rows = 3, cols = 7, qTop = H * 0.80;
    for (let rI = 0; rI < rows; rI++) {
      const y = qTop + rI * H * 0.058, hw = W * (narrow ? 0.25 : 0.19) + rI * W * 0.035;
      for (let j = 0; j < cols; j++) q.push({ x: c.x + (j / (cols - 1) * 2 - 1) * hw, y, r: 2.4 + rI * 0.7, i: j, j: rI });
    }
    pos.quantum = { x: c.x, y: qTop - 10 };
    // Pathways: brain <-> lead start at the check ring; quadratic curves with a slight bend.
    const paths = new Map();
    const mk = (a, b) => {
      const A = pos[a], B = pos[b];
      let p0 = { x: A.x, y: A.y }, p1 = { x: B.x, y: B.y };
      const ringEnd = (P, Q) => { const d = Math.hypot(Q.x - P.x, Q.y - P.y) || 1; return { x: P.x + (Q.x - P.x) / d * rv, y: P.y + (Q.y - P.y) / d * rv }; };
      if (a === "brain") p0 = ringEnd(A, B);
      if (b === "brain") p1 = ringEnd(B, A);
      if (a === "you") p0 = { x: A.x, y: A.y + 8 };
      if (b === "you") p1 = { x: B.x, y: B.y + 8 };
      if (B.r) { const d = Math.hypot(p0.x - p1.x, p0.y - p1.y) || 1; p1 = { x: p1.x + (p0.x - p1.x) / d * (B.r + 2), y: p1.y + (p0.y - p1.y) / d * (B.r + 2) }; }
      if (A.r) { const d = Math.hypot(p1.x - p0.x, p1.y - p0.y) || 1; p0 = { x: p0.x + (p1.x - p0.x) / d * (A.r + 2), y: p0.y + (p1.y - p0.y) / d * (A.r + 2) }; }
      const mx = (p0.x + p1.x) / 2, my = (p0.y + p1.y) / 2, bend = (a === "brain" || b === "brain") && a !== "you" && b !== "you" && a !== "quantum" && b !== "quantum" ? 0.12 : 0;
      const cp = { x: mx - (p1.y - p0.y) * bend, y: my + (p1.x - p0.x) * bend };
      return { p0, p1, cp };
    };
    const key = (a, b) => `${a}>${b}`;
    for (const l of L.links) if (pos[l.a] && pos[l.b]) { paths.set(key(l.a, l.b), mk(l.a, l.b)); paths.set(key(l.b, l.a), mk(l.b, l.a)); }
    paths.set(key("you", "brain"), mk("you", "brain")); paths.set(key("brain", "you"), mk("brain", "you"));
    // Label sizes are measured once here, not per frame.
    const cx = view.cx; cx.font = `500 ${narrow ? 10.5 : 12}px ${FONT}`;
    const lw = new Map(); L.leads.forEach((a) => lw.set(a.id, cx.measureText(a.role).width));
    G = { W, H, c, br, rv, you, pos, q, paths, narrow, lw, fs: narrow ? 10.5 : 12 };
  }
  const bez = (P, u) => { const v = 1 - u; return { x: v * v * P.p0.x + 2 * v * u * P.cp.x + u * u * P.p1.x, y: v * v * P.p0.y + 2 * v * u * P.cp.y + u * u * P.p1.y }; };

  // ---- drawing ----------------------------------------------------------------------------------------------------------
  function draw(rt, now) {
    const { cx } = view, { W, H, c, br, rv, pos, q, paths } = G;
    cx.fillStyle = C.bg; cx.fillRect(0, 0, W, H);
    const isBusy = (id) => { const b = L.busy.get(id); return b && rt >= b.on && rt < b.off; };
    const isDone = (id) => { const b = L.busy.get(id); return b && rt >= b.off; };
    const linkActive = (l) => rt >= l.on && rt < l.off;
    const anyWork = L.agents.some((a) => isBusy(a.id)) || isBusy("quantum");
    const answered = L.tAnswer != null && rt >= L.tAnswer;
    const thinking = clamp((rt - L.tPlan) / 0.6) * (answered ? clamp(1 - (rt - L.tAnswer) / 1.5, 0.25, 1) : 1);

    // Quantum layer: couplers, then qubits. While it works, waves of phase run across the lattice.
    const qBusy = L.quantum && isBusy("quantum"), qDone = isDone("quantum");
    cx.lineWidth = 1;
    for (const a of q) for (const b of q) {
      if (!((b.j === a.j && b.i === a.i + 1) || (b.i === a.i && b.j === a.j + 1))) continue;
      let al = 0.55;
      if (qBusy) al = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(now * 3.1 + a.i * 0.9 - a.j * 1.4));
      cx.strokeStyle = qBusy ? `rgba(141,144,151,${al})` : C.line2;
      cx.beginPath(); cx.moveTo(a.x, a.y); cx.lineTo(b.x, b.y); cx.stroke();
    }
    for (const p of q) {
      let f = qDone ? 0.55 : 0.32;
      if (qBusy) f = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(now * 3.1 + p.i * 0.9 - p.j * 1.4));
      cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      cx.fillStyle = `rgba(244,244,244,${f})`; cx.fill();
      if (qBusy) { // a small spin line in each qubit, turning at its own phase
        const a = now * 2.2 + p.i * 0.7 + p.j; cx.beginPath(); cx.moveTo(p.x, p.y); cx.lineTo(p.x + Math.cos(a) * (p.r + 3), p.y + Math.sin(a) * (p.r + 3));
        cx.strokeStyle = "rgba(244,244,244,0.6)"; cx.stroke();
      }
    }
    tag(cx, G.narrow ? "QUANTUM LAYER · WHEN NEEDED" : "QUANTUM LAYER · RUNS WHEN A PROBLEM NEEDS IT", 12, H - 18, qBusy ? C.white : C.mute, "left", G.narrow ? 10 : 11);

    // Pathways. Idle: graphite. Active (work in flight or under way): red, with a flow running along it.
    for (const l of L.links) {
      const P = paths.get(`${l.a}>${l.b}`); if (!P) continue;
      const on = linkActive(l), used = rt >= l.off;
      cx.beginPath(); cx.moveTo(P.p0.x, P.p0.y); cx.quadraticCurveTo(P.cp.x, P.cp.y, P.p1.x, P.p1.y);
      cx.strokeStyle = on ? "rgba(213,30,41,0.85)" : used ? "rgba(141,144,151,0.45)" : C.line; cx.lineWidth = on ? 1.6 : 1; cx.stroke();
      if (on) {
        cx.setLineDash([3, 11]); cx.lineDashOffset = -now * 34; cx.strokeStyle = C.redHi; cx.lineWidth = 2; cx.stroke(); cx.setLineDash([]);
      }
    }
    // Quantum fan: when the brain's pathway to the lattice is live, it spreads into the back row.
    const qLink = L.links.find((l) => l.a === "quantum" || l.b === "quantum");
    if (qLink && linkActive(qLink)) {
      const top = pos.quantum; cx.strokeStyle = "rgba(213,30,41,0.55)"; cx.lineWidth = 1;
      for (const p of q) if (p.j === 0) { cx.beginPath(); cx.moveTo(top.x, top.y); cx.lineTo(p.x, p.y - p.r); cx.stroke(); }
    }
    // You -> brain line (always faint) and the You node.
    const yb = paths.get("you>brain");
    cx.beginPath(); cx.moveTo(yb.p0.x, yb.p0.y); cx.lineTo(yb.p1.x, yb.p1.y); cx.strokeStyle = C.line; cx.lineWidth = 1; cx.stroke();
    const you = G.you, gotAnswer = L.tAnswer != null && rt >= L.tAnswer + 0.5 + L.travel;
    cx.beginPath(); cx.arc(you.x, you.y, 6, 0, Math.PI * 2); cx.fillStyle = C.white; cx.fill();
    // "You" sits left of the node; your question (then the verified answer) to the right.
    cx.font = `600 ${G.fs + 1}px ${FONT}`; cx.textBaseline = "middle"; cx.textAlign = "right"; cx.fillStyle = C.white;
    cx.fillText("You", you.x - 13, you.y);
    if (rt >= L.tAsk - 0.2) {
      cx.font = `400 ${G.fs}px ${FONT}`; cx.textAlign = "left"; cx.fillStyle = gotAnswer ? C.white : C.text;
      if (gotAnswer) { verifiedBadge(cx, you.x + 20, you.y, 7); cx.fillStyle = C.white; cx.fillText("Verified answer", you.x + 32, you.y); }
      else cx.fillText(`“${run.question || "Your question"}”`, you.x + 13, you.y);
    }

    // Agents: idle outline, busy white with a turning arc, done metal.
    for (const a of L.agents) {
      const p = pos[a.id]; if (!p) continue;
      const bz = isBusy(a.id), dn = isDone(a.id);
      cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      cx.fillStyle = bz ? C.white : dn ? C.metal : C.bg; cx.fill();
      cx.strokeStyle = bz ? C.white : dn ? C.metal : "#5d6067"; cx.lineWidth = 1.2; cx.stroke();
      if (bz) {
        const a0 = now * 3 + p.x * 0.05; cx.beginPath(); cx.arc(p.x, p.y, p.r + 3.5, a0, a0 + 1.7);
        cx.strokeStyle = "rgba(244,244,244,0.75)"; cx.lineWidth = 1.2; cx.stroke();
      }
      if (p.lead) {
        const wv = G.lw.get(a.id) || 40, y = p.y + p.r + G.fs + 2;
        const x = clamp(p.x, wv / 2 + 4, W - wv / 2 - 4);
        cx.font = `500 ${G.fs}px ${FONT}`; cx.textAlign = "center"; cx.textBaseline = "middle";
        cx.fillStyle = bz ? C.white : C.mute; cx.fillText(a.role, x, y);
      }
    }

    // The brain: a breathing core of memory nodes around the QISC mark, busier while it thinks.
    const breath = 1 + 0.018 * Math.sin(now * 1.6);
    const R = br * breath;
    const g = cx.createRadialGradient(c.x, c.y, R * 0.2, c.x, c.y, R * 1.9);
    g.addColorStop(0, `rgba(244,244,244,${0.07 + 0.08 * thinking})`); g.addColorStop(1, "rgba(244,244,244,0)");
    cx.fillStyle = g; cx.beginPath(); cx.arc(c.x, c.y, R * 1.9, 0, Math.PI * 2); cx.fill();
    const nm = 10, rot = now * 0.12;
    const ring = Array.from({ length: nm }, (_, i) => { const a = rot + (i / nm) * Math.PI * 2; return { x: c.x + Math.cos(a) * R, y: c.y + Math.sin(a) * R }; });
    cx.lineWidth = 1; cx.strokeStyle = "rgba(141,144,151,0.55)";
    cx.beginPath(); ring.forEach((p, i) => { const n2 = ring[(i + 3) % nm]; cx.moveTo(p.x, p.y); cx.lineTo(n2.x, n2.y); }); cx.stroke();
    cx.beginPath(); cx.arc(c.x, c.y, R, 0, Math.PI * 2); cx.strokeStyle = C.line2; cx.stroke();
    ring.forEach((p, i) => {
      const f = 0.45 + 0.55 * thinking * (0.5 + 0.5 * Math.sin(now * 5 + i * 1.9));
      cx.beginPath(); cx.arc(p.x, p.y, 2.4, 0, Math.PI * 2); cx.fillStyle = `rgba(244,244,244,${f})`; cx.fill();
    });
    mark(cx, c.x - R * 0.04, c.y - R * 0.04, R * 0.5, thinking, G.narrow ? 1.6 : 2);

    // The check ring: every result coming back stops here and is checked before it counts.
    cx.beginPath(); cx.setLineDash([2, 5]); cx.arc(c.x, c.y, rv, 0, Math.PI * 2);
    cx.strokeStyle = answered ? "rgba(213,30,41,0.9)" : "rgba(163,165,170,0.6)"; cx.lineWidth = answered ? 1.6 : 1; cx.stroke(); cx.setLineDash([]);
    for (const v of L.verifies) {
      if (rt < v.t) continue;
      const P = paths.get(`${v.of}>brain`); if (!P) continue;
      const x = P.p1.x, y = P.p1.y, fresh = clamp(1 - (rt - v.t) / 0.9);
      if (v.ok) {
        if (fresh > 0) verifiedBadge(cx, x, y, 6 + 2 * fresh, 0.5 + 0.5 * fresh);
        else { cx.beginPath(); cx.arc(x, y, 6, 0, Math.PI * 2); cx.fillStyle = C.bg; cx.fill(); check(cx, x, y, 7, C.white, 1.6); }
      } else { cx.beginPath(); cx.arc(x, y, 6, 0, Math.PI * 2); cx.fillStyle = C.bg; cx.fill(); cross(cx, x, y, 7, C.metal, 1.6); }
    }
    // Label on the ring: "Check" until the answer, then the red verified moment.
    const lx = c.x + 4, ly = c.y - rv - 6;   // where the answer leaves the ring for you
    if (answered && G.narrow) { // on a phone: one red badge where the answer leaves the ring, no words to crowd it
      const k = ease((rt - L.tAnswer) / 0.5); verifiedBadge(cx, c.x, c.y - rv, 10 * (0.6 + 0.4 * k), k);
    } else if (G.narrow) { /* the dashed ring and the captions carry "check" on a phone */ }
    else if (answered) {
      const k = ease((rt - L.tAnswer) / 0.5);
      verifiedBadge(cx, lx + 8, ly - 6, 9 * (0.6 + 0.4 * k), k);
      cx.globalAlpha = k; cx.font = `600 ${G.fs + 1}px ${FONT}`; cx.textAlign = "left"; cx.textBaseline = "middle"; cx.fillStyle = C.white;
      cx.fillText("Verified", lx + 22, ly - 6); cx.globalAlpha = 1;
    } else tag(cx, "CHECK", lx + 4, ly - 6, C.mute, "left", G.narrow ? 9.5 : 10.5);

    // Work and results in flight. Out: red, with a short trail. Back: white.
    for (const k of L.packets) {
      if (rt < k.t0 || rt > k.t1) continue;
      const P = paths.get(`${k.from}>${k.to}`); if (!P) continue;
      const u = ease((rt - k.t0) / (k.t1 - k.t0));
      for (let s = 4; s >= 0; s--) {
        const uu = clamp(u - s * 0.035); const p = bez(P, uu);
        cx.beginPath(); cx.arc(p.x, p.y, (k.answer ? 4.5 : 3) * (1 - s * 0.15), 0, Math.PI * 2);
        cx.fillStyle = k.back ? `rgba(244,244,244,${1 - s * 0.2})` : `rgba(255,74,84,${1 - s * 0.2})`; cx.fill();
      }
    }
  }

  // ---- captions follow the run: ask, plan, work, check ---------------------------------------------------------------
  // Typed captions: a sentence for each step, and one more when the checked answer reaches you.
  const ty = typer(fig.querySelector(".tk-ty"));
  const SAY = (q) => [`You ask: “${q}”.`, "The brain splits the work into tasks for its agents.", "Agents and the quantum layer work at the same time.",
    "Each result is checked at the ring before it counts.", "Only the checked answer reaches you."];
  const sayAt = (rt) => (L.tAnswer != null && rt >= L.tAnswer ? 4 : phase(rt));
  function phase(rt) { return rt >= L.tCheck - 0.2 ? 3 : rt >= L.tWork ? 2 : rt >= L.tPlan ? 1 : 0; }
  // Haptics: a double tick when the reader's own scrolling brings the answer to "verified" (once per pass).
  function setCaption(k) { if (k === capOn) return; if (k === 3 && capOn === 2) doubleTick(); capOn = k; caps.forEach((li, i) => li.classList.toggle("on", i === k)); }

  // ---- scroll -> run time. The section's position is cached on resize; per frame we only read scrollY. ---------------
  let top = 0, span = 1;
  const measure = () => { const r = scroller.getBoundingClientRect(); top = r.top + scrollY; span = Math.max(1, r.height - innerHeight); };
  new ResizeObserver(measure).observe(scroller); addEventListener("resize", measure, { passive: true });
  const target = () => { const p = clamp((scrollY - top + innerHeight * 0.15) / (span * 0.92)); return lerp(-0.4, L.tEnd, p); };

  const view = fitCanvas(cv, (s) => { layout(s.w, s.h); if (still && L) paintStill(); });
  function paintStill() { if (!G) return; draw(L.tEnd, 2.3); }

  function load(r) {
    run = r; L = compile(r); layout(view.size.w, view.size.h);
    fig.dataset.runLabel = r.label || "";
    if (still) { paintStill(); caps.forEach((li) => li.classList.add("on")); ty.set(SAY(r.question || "your question")[4]); return; }
    measure(); rtShown = target();
  }
  window.qiscThinks = { load, get run() { return run; } };

  // Until the run arrives, the brain sits idle on its stage.
  view.cx.fillStyle = C.bg; view.cx.fillRect(0, 0, view.size.w, view.size.h);
  fetch(fig.dataset.run || "/brand/thinks/sample-run.json").then((r) => (r.ok ? r.json() : Promise.reject(r.status))).then(load).catch(() => {});

  if (!still) onScreenLoop(fig, (dt, now) => {
    if (!L || !G) return;
    rtShown += (target() - rtShown) * (1 - Math.exp(-dt * 6));   // eased: a flick of the wheel never jumps
    draw(rtShown, now);
    setCaption(phase(rtShown));
    ty.set(SAY(run.question || "your question")[sayAt(rtShown)]); ty.step(dt);
  });
}
