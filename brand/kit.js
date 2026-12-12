// Shared drawing kit for the live scenes on qisct.com (preview, 6 Dec 2026): "How QISC thinks" and "The world never
// stops changing". Canvas 2D, drawn every frame from state, nothing rasterised ahead. One visual language: a dark stage,
// white and metal for things, graphite for structure, red only for an active pathway and for the verified moment.
// The palette of the canvas visuals on white qisct.com (QISCP Designer, 12 Dec 2026). Same names as the
// earlier dark panels so every drawing keeps its meaning: bg is the pale panel, "white" is now the strongest ink on it,
// silver marks status, and the kit red #d51e29 is the only colour.
export const C = {
  bg: "#f4f4f5", panel: "#e9e9eb", line: "#d6d7da", line2: "#c3c5c9", metal: "#6b6e74", mute: "#5f6268",
  text: "#3f4247", white: "#0b0b0c", red: "#d51e29", redHi: "#d51e29",
};
export const FONT = "Archivo, system-ui, sans-serif";
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// A canvas that follows its box at the device's pixel ratio (capped at 2 for phones). Returns a getter for the size in
// CSS pixels; draw code works in CSS pixels. The resize callback runs only on real size changes, never per frame.
export function fitCanvas(cv, onResize) {
  const cx = cv.getContext("2d", { alpha: false });
  const size = { w: 1, h: 1, dpr: 1 };
  const apply = () => {
    const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    if (w === size.w && h === size.h && dpr === size.dpr) return;
    Object.assign(size, { w, h, dpr });
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    onResize?.(size);
  };
  new ResizeObserver(apply).observe(cv);
  apply();
  return { cx, size };
}

// A frame loop that runs only while its element is on screen (IntersectionObserver), so nothing burns off screen.
export function onScreenLoop(el, frame, margin = "120px 0px") {
  let raf = 0, on = false, last = 0;
  const tick = (now) => {
    raf = 0; if (!on) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60; last = now;
    frame(dt, now / 1000);
    raf = requestAnimationFrame(tick);
  };
  const io = new IntersectionObserver((es) => {
    on = es[es.length - 1].isIntersecting;
    if (on && !raf) { last = 0; raf = requestAnimationFrame(tick); }
  }, { rootMargin: margin });
  io.observe(el);
  return { get running() { return on; } };
}

// The check mark used everywhere a result has been verified.
export function check(cx, x, y, s, color, w = 2) {
  cx.beginPath(); cx.moveTo(x - s * 0.55, y + s * 0.02); cx.lineTo(x - s * 0.15, y + s * 0.42); cx.lineTo(x + s * 0.6, y - s * 0.4);
  cx.strokeStyle = color; cx.lineWidth = w; cx.lineCap = "square"; cx.lineJoin = "miter"; cx.stroke();
}
export function cross(cx, x, y, s, color, w = 2) {
  cx.beginPath(); cx.moveTo(x - s * 0.45, y - s * 0.45); cx.lineTo(x + s * 0.45, y + s * 0.45); cx.moveTo(x + s * 0.45, y - s * 0.45); cx.lineTo(x - s * 0.45, y + s * 0.45);
  cx.strokeStyle = color; cx.lineWidth = w; cx.lineCap = "square"; cx.stroke();
}
// The red verified badge: a filled red disc with a white check.
export function verifiedBadge(cx, x, y, r, a = 1) {
  cx.globalAlpha = a; cx.beginPath(); cx.arc(x, y, r, 0, Math.PI * 2); cx.fillStyle = C.red; cx.fill();
  check(cx, x, y, r * 1.05, C.white, Math.max(1.5, r * 0.22)); cx.globalAlpha = 1;
}

// The QISC mark (the Living Core's cube with its red dot), centred at x,y, half-width hw.
const MARK = [[80, 10], [146, 43], [146, 113], [80, 146], [14, 113], [14, 43], [80, 76]].map(([x, y]) => [(x - 80) / 66, (y - 78) / 66]);
export function mark(cx, x, y, hw, glow = 0, lineW = 2) {
  const P = MARK.map(([a, b]) => [x + a * hw, y + b * hw]);
  cx.beginPath();
  cx.moveTo(P[0][0], P[0][1]); for (let i = 1; i < 6; i++) cx.lineTo(P[i][0], P[i][1]); cx.closePath();
  cx.moveTo(P[5][0], P[5][1]); cx.lineTo(P[6][0], P[6][1]); cx.lineTo(P[1][0], P[1][1]);
  cx.moveTo(P[6][0], P[6][1]); cx.lineTo(P[3][0], P[3][1]);
  cx.moveTo(P[0][0], P[0][1]); cx.lineTo(P[6][0], P[6][1]);
  cx.moveTo(P[4][0], P[4][1]); cx.lineTo(P[6][0], P[6][1]); cx.lineTo(P[2][0], P[2][1]);
  const dx = x + hw * 1.18, dy = y + hw * 1.15;
  cx.moveTo(P[6][0], P[6][1]); cx.lineTo(dx, dy);
  cx.strokeStyle = glow > 0 ? `rgba(244,244,244,${0.75 + 0.25 * glow})` : C.white; cx.lineWidth = lineW; cx.lineJoin = "round"; cx.lineCap = "round"; cx.stroke();
  cx.fillStyle = C.white;
  for (const p of P) { cx.beginPath(); cx.arc(p[0], p[1], lineW * 1.25, 0, Math.PI * 2); cx.fill(); }
  cx.beginPath(); cx.arc(dx, dy, lineW * 1.9, 0, Math.PI * 2); cx.fillStyle = C.red; cx.fill();
}

// Small uppercase tag text, as on the site's labels.
export function tag(cx, text, x, y, color = C.mute, align = "left", size = 11) {
  cx.font = `600 ${size}px ${FONT}`; cx.textAlign = align; cx.textBaseline = "middle"; cx.fillStyle = color;
  cx.fillText(text, x, y);
}
