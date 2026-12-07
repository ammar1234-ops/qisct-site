// The world never stops changing (preview, 6 Dec 2026). One sample bakery through a week, played automatically, a day
// at a time. Each day shows: an icon for the kind of change, a labelled BEFORE, the change happening, QISC responding
// (replan, re-check, verified) and a labelled AFTER. Drawn live in Canvas 2D in the same language as "How QISC thinks":
// dark stage, white and metal things, red only for an active pathway and the verified moment.
// Autoplay pauses on hover, keyboard focus, a tap on the scene or the Pause button, and resumes afterwards.
import { C, FONT, clamp, lerp, ease, fitCanvas, onScreenLoop, check, verifiedBadge, mark, tag, reducedMotion } from "./kit.js";
import { tick, doubleTick, mountToggles } from "./haptics.js";
import { typer } from "./typer.js";

// Icons on a 24-unit grid, used both in the day tabs (SVG) and in the scene (Path2D).
const ICON = {
  plan: "M4 6h16v14H4z M4 10h16 M8 3v5 M16 3v5 M8 14h3 M13 14h3 M8 17h3",
  sick: "M6 8a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0 M3 21c0-4 3-6.5 6.5-6.5S16 17 16 21 M16 6l5 5 M21 6l-5 5",
  order: "M4 8l8-4 8 4v9l-8 4-8-4z M4 8l8 4 8-4 M12 12v9",
  price: "M3 18l6-6 4 4 7-8 M15 8h5v5",
  van: "M2 7h11v9H2z M13 10h5l3 3v3h-8z M4 18a2 2 0 1 0 4 0a2 2 0 1 0 -4 0 M15 18a2 2 0 1 0 4 0a2 2 0 1 0 -4 0",
  review: "M4 10a6 6 0 1 0 12 0a6 6 0 1 0 -12 0 M14.5 14.5l6 6",
  person: "M8.5 8a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0 M5 21c0-4 3-6.5 7-6.5s7 2.5 7 6.5",
  next: "M4 12a8 8 0 0 1 14-5.5 M18 2.5v4h-4 M20 12a8 8 0 0 1-14 5.5 M6 21.5v-4h4",
};
const P1 = [[0, 1, 2], [3, 4, 5], [6, 7, 8]], P2 = [[0, 1, 2], [3, 4, 5, 9], [6, 7, 8]];
const DAYS = [
  { d: "Mon", day: "Monday", icon: "plan", kind: "New week", title: "A new week begins.", text: "QISC reads the orders, the team's hours and the deadlines, and sets an optimised plan for the week.",
    before: "Nine orders, three vans, nothing planned yet.", after: "A plan for the week: every order on a van.", from: null, to: P1, steps: ["Plan", "Check", "Verified"], fx: "plan", say: ["Monday: a new week of orders arrives.", "QISC plans every order onto a van.", "The plan is checked against every deadline.", "Verified."] },
  { d: "Tue", day: "Tuesday", icon: "sick", kind: "Driver off sick", title: "A driver calls in sick.", text: "Before the first van leaves, QISC moves the second route onto the other two vans. Every delivery still lands on time.",
    before: "Three vans, three drivers.", after: "Van 2's stops moved to vans 1 and 3, every delivery still on time.", from: P1, to: [[0, 3, 1, 2], [], [6, 4, 7, 5, 8]], steps: ["Replan", "Re-check", "Verified"], fx: "sick", say: ["Tuesday: a driver called in sick.", "QISC replans the routes for the other two vans.", "Every delivery is re-checked.", "Verified."] },
  { d: "Wed", day: "Wednesday", icon: "order", kind: "New order", title: "A large order arrives for Friday.", text: "QISC moves baking earlier in the week and saves room on a van, without breaking a single promise.",
    before: "Nine deliveries planned.", after: "Ten: the Friday order fits on van 2.", from: P1, to: P2, steps: ["Replan", "Re-check", "Verified"], fx: "order", say: ["Wednesday: a large order arrives for Friday.", "QISC fits it onto van 2.", "Every promise is re-checked.", "Verified."] },
  { d: "Thu", day: "Thursday", icon: "price", kind: "Price rises", title: "Flour prices rise.", text: "QISC finds a cheaper supplier that still delivers on time, and stops to ask before it changes anything.",
    before: "Flour from the usual supplier.", after: "A cheaper supplier that still delivers on time, waiting for your OK.", from: P2, to: P2, steps: ["Compare", "Re-check", "Needs your OK"], fx: "price", say: ["Thursday: flour prices rise.", "QISC compares suppliers.", "The cheaper one is re-checked for delivery times.", "It waits for your OK before changing anything."], ask: true },
  { d: "Fri", day: "Friday", icon: "van", kind: "Deliveries", title: "The big order goes out.", text: "Every delivery is checked against the plan as it lands.",
    before: "Ten deliveries planned.", after: "All ten made and checked.", from: P2, to: P2, steps: ["Deliver", "Check each", "Verified"], fx: "deliver", say: ["Friday: the big order goes out.", "The vans deliver.", "Each delivery is checked as it lands.", "Verified."] },
  { d: "Sat", day: "Saturday", icon: "review", kind: "Review", title: "A quiet day.", text: "QISC reviews the week: what worked, what slipped and which plans to trust next time.",
    before: "A week of results.", after: "Lessons kept for next week.", from: P2, to: P2, steps: ["Review", "Learn", "Kept"], fx: "review", say: ["Saturday: a quiet day.", "QISC reviews what worked and what slipped.", "It keeps the lessons.", "Ready for next week."] },
  { d: "Sun", day: "Sunday", icon: "next", kind: "Next week", title: "Next week is ready.", text: "A better plan, built from everything this week taught it. The objective never stopped being worked on.",
    before: "This week's routes.", after: "Next week's plan, with shorter routes.", from: P2, to: [[0, 3, 1], [2, 4, 6], [5, 7, 8]], steps: ["Replan", "Re-check", "Verified"], fx: "next", say: ["Sunday: next week is planned.", "QISC replans with what it learned.", "The new routes are re-checked.", "Verified."] },
];
// Timing inside one day (seconds).
// Paced so each typed sentence can be read: about 11.5 s a day.
const T_CHANGE = 1.6, T_RESP = 3.6, T_STEP = 2.0, T_AFTER = 8.2, DUR = 11.5;

const wk = document.getElementById("wk");
if (wk) start(wk);

function start(wk) {
  const still = reducedMotion();
  const cv = wk.querySelector("canvas"), days = wk.querySelector("#days"), pauseBtn = wk.querySelector("#wk-pause"), live = wk.querySelector(".dtext");
  const svg = (k, s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
  days.innerHTML = DAYS.map((d, i) => `<button class="day" role="tab" type="button" id="wk-tab-${i}" aria-controls="wk-panel" aria-label="${d.day}: ${d.kind}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${svg(d.icon)}<span>${d.d}</span><i class="pg" aria-hidden="true"><i></i></i></button>`).join("");
  const ty = typer(wk.querySelector(".ty"));
  const sayAt = (tt) => (tt < T_RESP ? 0 : tt < T_RESP + T_STEP ? 1 : tt < T_RESP + T_STEP * 2 ? 2 : 3);
  const tabs = [...days.children], bars = tabs.map((t) => t.querySelector(".pg i"));
  const list = wk.querySelector(".wk-list");
  if (list) list.innerHTML = DAYS.map((d) => `<li>${svg(d.icon, 20)}<div><b>${d.day}: ${d.title}</b><span>${d.text}</span><span><b>Before:</b> ${d.before} <b>After:</b> ${d.after}</span></div></li>`).join("");
  const paths = Object.fromEntries(Object.entries(ICON).map(([k, d]) => [k, new Path2D(d)]));

  let cur = 0, t = 0, userPaused = false, hover = false, focus = false, tapUntil = 0;
  const $ = (id) => wk.querySelector(id);
  let picked = false, buzzed = false;   // haptics: a double tick at the verified moment only for a day the person picked
  function show(i, manual = false) {
    picked = manual; buzzed = false; if (manual) tick();
    cur = (i + DAYS.length) % DAYS.length; t = still ? DUR : 0;
    const d = DAYS[cur];
    tabs.forEach((b, k) => { b.setAttribute("aria-selected", String(k === cur)); b.tabIndex = k === cur ? 0 : -1; bars[k].style.transform = `scaleX(${k < cur ? 1 : 0})`; });
    live.setAttribute("aria-live", manual ? "polite" : "off");
    $("#wk-kind").innerHTML = `${svg(d.icon, 18)}<span>${d.kind}</span>`;
    $("#dh").textContent = d.title; $("#dp").textContent = d.text;
    $("#wk-before").textContent = d.before; $("#wk-after").textContent = d.after;
    $("#dlabel").textContent = d.day;
    if (still) { draw(0); ty.set(d.say.join(" ")); }   // reduced motion: the whole day's story at once else ty.set(d.say[0]);
  }
  tabs.forEach((b, i) => b.addEventListener("click", () => show(i, true)));
  days.addEventListener("keydown", (e) => {
    const k = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!k) return;
    e.preventDefault(); show(cur + k, true); tabs[cur].focus();
  });
  $("#next").addEventListener("click", () => show(cur + 1, true));
  $("#prev").addEventListener("click", () => show(cur - 1, true));
  pauseBtn?.addEventListener("click", () => { userPaused = !userPaused; pauseBtn.setAttribute("aria-pressed", String(userPaused)); pauseBtn.textContent = userPaused ? "Play" : "Pause"; tick(); });
  mountToggles(wk);
  wk.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") hover = true; });
  wk.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") hover = false; });
  wk.addEventListener("focusin", () => { focus = true; });
  wk.addEventListener("focusout", (e) => { if (!wk.contains(e.relatedTarget)) focus = false; });
  // A tap on the scene holds it for a few seconds (a second tap lets it go on at once).
  cv.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") tapUntil = tapUntil > performance.now() ? 0 : performance.now() + 6000; });
  const paused = () => userPaused || hover || focus || tapUntil > performance.now();

  // ---- scene ------------------------------------------------------------------------------------------------------------
  let G = null;
  let view = null;
  view = fitCanvas(cv, (s) => { G = geo(s.w, s.h); if (still && view) draw(0); });
  function geo(W, H) {
    const narrow = W < 480, top = narrow ? 74 : 62, bottom = H - 74;
    const laneY = [0, 1, 2].map((k) => lerp(top + 14, bottom - 14, k / 2));
    const x0 = narrow ? 64 : 92, dx = (W - x0 - 26 - (narrow ? 18 : 40)) / 4;   // room for five stops a lane
    return { W, H, narrow, laneY, x0, dx, top, bottom, fs: narrow ? 10.5 : 12 };
  }
  const slotOf = (plan, id) => { if (!plan) return null; for (let l = 0; l < 3; l++) { const s = plan[l].indexOf(id); if (s >= 0) return [l, s]; } return null; };
  const posOf = (plan, id) => { const ls = slotOf(plan, id); if (!ls) return null; return { x: G.x0 + 26 + ls[1] * G.dx, y: G.laneY[ls[0]] }; };
  const pile = (id) => ({ x: G.W * 0.5 + Math.cos(id * 2.4) * G.W * 0.22, y: (G.top + G.bottom) / 2 + Math.sin(id * 1.7) * (G.bottom - G.top) * 0.32 });

  function house(cx, x, y, s, fill, stroke, done) {
    cx.beginPath(); cx.moveTo(x - s, y - s * 0.15); cx.lineTo(x, y - s); cx.lineTo(x + s, y - s * 0.15); cx.lineTo(x + s, y + s * 0.85); cx.lineTo(x - s, y + s * 0.85); cx.closePath();
    cx.fillStyle = fill; cx.fill(); cx.strokeStyle = stroke; cx.lineWidth = 1.4; cx.stroke();
    if (done) check(cx, x, y + s * 0.2, s * 0.95, C.bg, 1.8);
  }
  function icon(cx, k, x, y, s, color, w = 1.8) {
    cx.save(); cx.translate(x - s / 2, y - s / 2); cx.scale(s / 24, s / 24);
    cx.strokeStyle = color; cx.lineWidth = w * 24 / s; cx.lineJoin = "round"; cx.lineCap = "round"; cx.stroke(paths[k]); cx.restore();
  }
  function van(cx, x, y, color, off) {
    icon(cx, "van", x, y, 26, color, 1.6);
    if (off) { cx.strokeStyle = C.mute; cx.lineWidth = 1.6; cx.beginPath(); cx.moveTo(x - 14, y - 12); cx.lineTo(x + 14, y + 12); cx.stroke(); }
  }

  function draw(now) {
    if (!view || !G) return; const { cx } = view;
    const { W, H, laneY, x0, top, bottom, narrow, fs } = G;
    const d = DAYS[cur];
    const tt = still ? DUR : t;
    const ch = clamp((tt - T_CHANGE) / (T_RESP - T_CHANGE)), mv = ease((tt - T_RESP) / (T_STEP * 1.6)), after = tt >= T_AFTER;
    cx.fillStyle = C.bg; cx.fillRect(0, 0, W, H);

    // Header: state chip on the left, the kind of change (icon + words) on the right.
    const phase = tt < T_CHANGE ? "BEFORE" : tt < T_RESP ? "CHANGE" : tt < T_AFTER ? "QISC RESPONDS" : "AFTER";
    cx.font = `600 ${fs}px ${FONT}`; const cw = cx.measureText(phase).width + 18;
    cx.fillStyle = phase === "AFTER" || phase === "CHANGE" ? C.white : C.bg; cx.fillRect(14, 16, cw, 24);
    cx.strokeStyle = C.white; cx.lineWidth = 1; cx.strokeRect(14.5, 16.5, cw - 1, 23);
    tag(cx, phase, 14 + cw / 2, 28.5, phase === "AFTER" || phase === "CHANGE" ? C.bg : C.white, "center", fs);
    const kindHot = tt >= T_CHANGE && tt < T_AFTER;
    cx.font = `600 ${fs}px ${FONT}`; const kw = cx.measureText(d.kind.toUpperCase()).width;
    cx.strokeStyle = kindHot ? C.white : C.line2; cx.lineWidth = 1; cx.strokeRect(W - 46.5, 12.5, 32, 32);
    icon(cx, d.icon, W - 30.5, 28.5, 20, kindHot ? C.white : C.metal);
    if (!narrow || cw + kw + 90 < W) tag(cx, d.kind.toUpperCase(), W - 54, 28.5, kindHot ? C.white : C.mute, "right", fs);

    // Lanes: a van, a depot square and its route.
    const offLane = d.fx === "sick" && tt >= T_CHANGE ? 1 : -1;
    const dim = d.fx === "price" || d.fx === "review" ? 0.35 : 1;
    cx.globalAlpha = dim;
    const ids = new Set([...(d.from || []).flat(), ...d.to.flat()]);
    if (d.fx === "plan") for (let i = 0; i < 9; i++) ids.add(i);
    if (d.fx === "order" && tt >= T_CHANGE) ids.add(9);
    const P = new Map();
    for (const id of ids) {
      let a = d.from ? posOf(d.from, id) : pile(id), b = posOf(d.to, id);
      if (id === 9 && d.fx === "order") { a = { x: W - (narrow ? 34 : 60), y: lerp(top - 30, laneY[1] - 26, ease(ch)) }; }
      if (!a) a = b; if (!b) b = a; if (!a) continue;
      P.set(id, { x: lerp(a.x, b.x, mv), y: lerp(a.y, b.y, mv), moving: mv > 0 && mv < 1 && (a.x !== b.x || a.y !== b.y), a, b });
    }
    const plan = mv >= 1 || !d.from ? d.to : d.from;
    for (let l = 0; l < 3; l++) {
      const y = laneY[l], off = l === offLane;
      cx.globalAlpha = dim * (off ? 0.45 : 1);
      van(cx, narrow ? 26 : 34, y, off ? C.metal : C.white, off && ch > 0.3);
      tag(cx, `VAN ${l + 1}`, narrow ? 26 : 34, y + 22, C.mute, "center", narrow ? 9 : 10);
      cx.fillStyle = C.metal; cx.fillRect(x0 - 4, y - 4, 8, 8);
      // The route: from the depot through this lane's stops (where they are right now).
      const members = [...P.entries()].filter(([id]) => { const s = slotOf(mv > 0 ? d.to : plan, id); return s && s[0] === l; }).map(([, p]) => p).sort((p, q) => p.x - q.x);
      if (members.length && (d.from || mv > 0)) {
        const live = members.some((p) => p.moving);
        cx.beginPath(); cx.moveTo(x0, y); for (const p of members) cx.lineTo(p.x, p.y);
        cx.strokeStyle = live ? "rgba(213,30,41,0.9)" : C.line2; cx.lineWidth = live ? 1.6 : 1.2; cx.stroke();
        if (live) { cx.setLineDash([3, 10]); cx.lineDashOffset = -now * 34; cx.strokeStyle = C.redHi; cx.lineWidth = 2; cx.stroke(); cx.setLineDash([]); }
      } else { cx.beginPath(); cx.moveTo(x0, y); cx.lineTo(W - 20, y); cx.strokeStyle = C.line; cx.lineWidth = 1; cx.stroke(); }
      if (off && ch > 0.3) { cx.globalAlpha = clamp((ch - 0.3) / 0.3) * dim; icon(cx, "sick", (narrow ? 26 : 34) + 22, y - 16, 18, C.white); }
    }
    cx.globalAlpha = dim;
    // Friday: vans drive their routes and each delivery is ticked as it lands.
    const drive = d.fx === "deliver" ? clamp((tt - T_CHANGE) / (T_AFTER - T_CHANGE - 0.3)) : 0;
    for (const [id, p] of P) {
      const s = narrow ? 7 : 8.5;
      if (p.moving) { cx.beginPath(); cx.moveTo(p.a.x, p.a.y); cx.lineTo(p.x, p.y); cx.strokeStyle = "rgba(213,30,41,0.55)"; cx.lineWidth = 1; cx.stroke(); }
      const delivered = (d.fx === "deliver" && drive * (W - x0) + x0 > p.x + 4) || d.fx === "review";
      const isNew = id === 9 && d.fx === "order" && tt < T_AFTER;
      if (d.fx === "plan" && mv <= 0) cx.globalAlpha = dim * 0.7;
      if (isNew) { // the new order arrives as a box, with a ring that settles
        icon(cx, "order", p.x, p.y, s * 2.3, C.white, 1.6);
        const r = (now * 1.2) % 1; cx.beginPath(); cx.arc(p.x, p.y, s * 1.6 + r * 10, 0, Math.PI * 2); cx.strokeStyle = `rgba(244,244,244,${0.6 * (1 - r)})`; cx.lineWidth = 1; cx.stroke();
      } else house(cx, p.x, p.y, s, delivered ? C.white : C.bg, p.moving ? C.redHi : C.white, delivered);
      cx.globalAlpha = dim;
    }
    if (d.fx === "deliver" && drive > 0 && drive < 1) for (let l = 0; l < 3; l++) {
      const x = x0 + drive * (W - x0 - 20); icon(cx, "van", x, laneY[l] - 16, 18, C.white, 1.6);
    }
    cx.globalAlpha = 1;

    // Thursday: two suppliers. The usual one's price goes up; QISC compares, re-checks and asks you.
    if (d.fx === "price") {
      const bx = narrow ? 30 : W * 0.3, bw = narrow ? W - 60 : W * 0.42, by = top + 4, bh = bottom - top - 8;
      cx.fillStyle = "rgba(11,11,12,0.92)"; cx.fillRect(bx, by, bw, bh); cx.strokeStyle = C.line2; cx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
      const base = by + bh - 26, colW = bw / 2, hA = lerp(0.38, 0.72, ease(ch)) * (bh - 60), hB = 0.46 * (bh - 60);
      const cols = [{ x: bx + colW * 0.5, h: hA, name: "USUAL SUPPLIER" }, { x: bx + colW * 1.5, h: hB, name: "OTHER SUPPLIER" }];
      cols.forEach((c, k) => {
        const show = k === 0 || tt >= T_RESP;
        cx.globalAlpha = show ? 1 : 0.25;
        cx.fillStyle = k === 0 ? C.metal : C.white; cx.fillRect(c.x - 14, base - c.h, 28, c.h);
        tag(cx, c.name, c.x, base + 13, C.mute, "center", narrow ? 9 : 10);
        cx.globalAlpha = 1;
      });
      if (ch > 0) icon(cx, "price", cols[0].x + 26, base - hA + 4, 18, C.white);
      tag(cx, "FLOUR PRICE", bx + 10, by + 14, C.mute, "left", narrow ? 9 : 10);
      if (tt >= T_RESP + T_STEP && tt < T_AFTER) check(cx, cols[1].x, base - hB - 14, 12, C.white, 2);
      if (tt >= T_RESP + T_STEP * 2) { // the decision waits for a person
        const k = (Math.sin(now * 3) + 1) / 2, cxp = cols[1].x, cyp = base - hB - 20;
        cx.beginPath(); cx.arc(cxp, cyp, 13 + k * 2, 0, Math.PI * 2); cx.strokeStyle = C.white; cx.lineWidth = 1.5; cx.stroke();
        icon(cx, "person", cxp, cyp, 14, C.white); // a person: the decision is yours
      }
    }
    // Saturday: the week's lessons are written down, one by one.
    if (d.fx === "review") {
      const bx = narrow ? 40 : W * 0.34, bw = narrow ? W - 80 : W * 0.36, by = top + 8, bh = bottom - top - 16;
      cx.fillStyle = "rgba(11,11,12,0.92)"; cx.fillRect(bx, by, bw, bh); cx.strokeStyle = C.line2; cx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
      icon(cx, "review", bx + 20, by + 20, 18, C.white); tag(cx, "LESSONS", bx + 36, by + 20, C.mute, "left", narrow ? 9 : 10);
      for (let k = 0; k < 3; k++) {
        const w = clamp((tt - T_RESP - k * 0.7) / 0.7), y = by + 52 + k * (bh - 64) / 3;
        cx.fillStyle = C.line2; cx.fillRect(bx + 36, y - 2, bw - 56, 4);
        cx.fillStyle = C.white; cx.fillRect(bx + 36, y - 2, (bw - 56) * w, 4);
        if (w >= 1) check(cx, bx + 20, y, 10, C.white, 1.8);
      }
    }

    // Response strip: the QISC mark, then three steps joined by pathways that light red as the work moves.
    const sy = H - 30, sx0 = narrow ? 28 : 34;
    cx.font = `600 ${fs}px ${FONT}`; const lastW = cx.measureText(d.steps[d.steps.length - 1]).width;
    const span = Math.min(W - sx0 - 34 - 13 - lastW - 12, narrow ? 1e9 : W * 0.62);
    mark(cx, sx0, sy - 1, 10, tt >= T_RESP && tt < T_AFTER ? 1 : 0, 1.3);
    const nodes = d.steps.map((s, k) => ({ x: sx0 + 34 + span * (k / 2), s }));
    let px = sx0 + 16;
    nodes.forEach((n, k) => {
      const ts = T_RESP + k * T_STEP, reached = tt >= ts, active = tt >= ts - T_STEP && tt < ts;
      cx.beginPath(); cx.moveTo(px, sy); cx.lineTo(n.x - 9, sy);
      cx.strokeStyle = active ? "rgba(213,30,41,0.9)" : reached ? C.metal : C.line; cx.lineWidth = active ? 1.6 : 1; cx.stroke();
      if (active) { cx.setLineDash([3, 9]); cx.lineDashOffset = -now * 30; cx.strokeStyle = C.redHi; cx.lineWidth = 2; cx.stroke(); cx.setLineDash([]); }
      const last = k === nodes.length - 1;
      if (reached && last && !d.ask && d.fx !== "review") verifiedBadge(cx, n.x, sy, 9 * (0.7 + 0.3 * ease((tt - ts) / 0.4)));
      else if (reached) { cx.beginPath(); cx.arc(n.x, sy, 8, 0, Math.PI * 2); cx.fillStyle = C.white; cx.fill(); if (!(last && d.ask)) check(cx, n.x, sy, 9, C.bg, 1.8); else icon(cx, "person", n.x, sy, 11, C.bg, 2.2); }
      else { cx.beginPath(); cx.arc(n.x, sy, 8, 0, Math.PI * 2); cx.fillStyle = C.bg; cx.fill(); cx.strokeStyle = C.line2; cx.lineWidth = 1.2; cx.stroke(); }
      cx.font = `${reached ? 600 : 500} ${fs}px ${FONT}`; cx.textAlign = "left"; cx.textBaseline = "middle";
      cx.fillStyle = reached ? C.white : C.mute; cx.fillText(n.s, n.x + 13, sy);
      px = n.x + 9 + cx.measureText(n.s).width + 10;
    });
    cx.strokeStyle = C.line; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(14, H - 58); cx.lineTo(W - 14, H - 58); cx.stroke();
  }

  show(0);
  if (still) return;
  let held = false;
  onScreenLoop(wk, (dt, now) => {
    if (!paused()) { t += dt; if (t >= DUR) { bars[cur].style.transform = "scaleX(1)"; show(cur + 1); } }
    bars[cur].style.transform = `scaleX(${(t / DUR).toFixed(4)})`;
    const h = paused(); if (h !== held) { held = h; wk.classList.toggle("held", h); }
    draw(now);
    ty.set(DAYS[cur].say[sayAt(t)]); ty.step(dt);
    if (picked && !buzzed && t >= T_RESP + T_STEP * 2) { buzzed = true; if (DAYS[cur].ask) tick(); else doubleTick(); }
  });
}
