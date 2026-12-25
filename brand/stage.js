// qisct.com home. One white bench, one camera, one loop. The QISCT mark travels the bench and does the explaining: it lies down and
// becomes the roads of a small town (town.js), its six corners are the six agents, it is the depot on the route board, the landmark in the city, and at the end
// the QISCP assistant holds it. Scrolling is the only thing that drives it. Nothing here is needed to read the page.
import { tick, mountToggles } from "./haptics.js?v=20261212d";
import { buildTown, view } from "./town.js?v=20261225b";
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, root = document.documentElement;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, seg = (x, a, b) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const tall = () => innerWidth / innerHeight < .86;

/* ---------- the page: works without the scene ---------- */
const scenes = $$(".scene").map((el) => ({ el, id: el.dataset.s, n: +(el.dataset.n || 1), steps: $$(".step", el), jumps: $$("[data-i]", el), k: -1 })), by = Object.fromEntries(scenes.map((s) => [s.id, s]));
const words = $(".lit"); words.innerHTML = words.textContent.trim().split(/\s+/).map((w) => `<span>${w}</span>`).join(" ");
const go = (s, i) => { const h = s.el; scrollTo({ top: h.offsetTop + (h.offsetHeight - innerHeight) * ((i + .5) / s.n), behavior: calm ? "auto" : "smooth" }); };
scenes.forEach((s) => s.jumps.forEach((b) => b.addEventListener("click", (e) => { e.preventDefault(); tick(); go(s, +b.dataset.i); })));
$$("[data-by]").forEach((b) => b.addEventListener("click", () => { tick(); const s = by.week; go(s, clamp(s.k + +b.dataset.by, 0, s.n - 1)); }));
mountToggles();
const bar = $("header.top");
// where each part of the page sits, measured only when the page changes size, so scrolling never asks the browser to lay it out again
let proofTop = 0; const measure = () => { const y = scrollY; for (const s of scenes) { const r = s.el.getBoundingClientRect(); s.top = r.top + y; s.h = r.height; } proofTop = $("#proof").getBoundingClientRect().top + y; }; measure(); new ResizeObserver(() => { measure(); kick(); }).observe(document.body);
let wasNight, wasClear, wasLit;
function read() {
  let cur = null, p = 0; const vh = innerHeight, y = scrollY;
  for (const s of scenes) {
    const top = s.top - y, bottom = top + s.h; s.p = clamp(-top / Math.max(1, s.h - vh)); s.vis = top < vh && bottom > 0; if (top < vh * .5 && bottom > vh * .5) { cur = s; p = s.p; }
    const k = Math.min(s.n - 1, Math.floor(s.p * s.n)), moved = k !== s.k; if (moved) { s.k = k; s.steps.forEach((x, i) => { x.classList.toggle("on", i === k); x.classList.toggle("past", i < k); x.inert = i !== k; }); }
    if (moved || s.p !== s.was) { s.was = s.p; s.jumps.forEach((t) => { const i = +t.dataset.i, on = i === k || (s.id === "methods" && k === 4 && i === 1); if (moved) { t.classList.toggle("on", on); if (on) t.setAttribute("aria-current", "true"); else t.removeAttribute("aria-current"); } t.style.setProperty("--p", clamp(s.p * s.n - i).toFixed(3)); }); if (s.id === "methods" && moved) s.el.classList.toggle("won", k === 4); }
  }
  const n = calm ? 1e3 : Math.floor(by.idea.p * 1.9 * words.children.length); if (n !== wasLit) { wasLit = n; [...words.children].forEach((x, i) => x.classList.toggle("on", i <= n)); }
  const night = !!cur && (cur.id === "qiscp" || (cur.id === "worlds" && cur.k === 5)); if (night !== wasNight) root.classList.toggle("night", wasNight = night); const clear = !!cur && !(root.classList.contains("flat") && by.town.top - y < 60 && by.town.top + by.town.h - y > 0); if (clear !== wasClear) bar.classList.toggle("clear", wasClear = clear);
  if (!cur && proofTop - y < vh * .12) return { id: "worlds", p: 0, k: 0, night };      // move to the next station while the white section hides the trip
  return { id: cur?.id || "", p, k: cur?.k || 0, night };
}

/* ---------- where everything stands: x is the station on the bench ---------- */
const F = -2.2, B = 16, D = 34, E = 52, N0 = 72;
const base = { tx: 0, ty: 0, tz: 0, az: 0, el: .06, r: 11, sx: .22, sy: 0, mx: 0, my: 0, mz: 0, ms: 1.5, my_: -.35, mrx: 0, ex: 0, night: 0, rise: 0, fan: 0, bars: 0, think: 0, hx: D, hy: -8, hz: 2, hs: 1, hr: 0, mt: 1, free: 1, town: 0 };
function want({ id, p, k }) {
  const T = tall(), low = T ? .23 : 0, sx = T ? 0 : .22, w = (o) => ({ ...base, sx, sy: low, ...o });
  if (id === "top") return w({ r: (T ? 19 : 11.4) + p * .8, az: p * .3, ms: 1.6, my_: -.5 + p * .5, sx: T ? 0 : .235 });
  if (id === "idea") return w({ r: T ? 21 : 14.6, ms: 1.6, my_: .1 + p * .8, mrx: .12, ex: .15 + p * .75, az: .1 });
  if (id === "town") return G?.town ? w(view(walked * 10, T, innerWidth / innerHeight)) : null;
  if (id === "thinks") return w({ ms: 1.45, my: .16, my_: [-.18, .14, -.1, .1][k], think: 1, r: T ? 22 : 13.4, ty: -.25, el: .1, az: [.1, -.12, .12, 0][k], sx: T ? 0 : .2 });
  if (id === "methods") return w({ tx: B, ty: F + .15, el: .82, az: -.22 + p * .3, r: T ? 31 : 18.2, sy: T ? .335 : 0, sx: T ? 0 : .24, mx: B, my: F + 1.5, ms: .34, my_: -.2 });
  if (id === "week") return w({ tx: B, ty: F + .15, el: .60, az: .32 - p * .5, r: T ? 31 : 18, sy: T ? .315 : 0, sx: T ? 0 : .24, mx: B, my: F + 1.5, ms: .34, my_: .2 - p * .4 });
  if (id === "worlds") {
    if (k === 0) return w({ tx: D - 7, ty: F + 2, el: .1, r: T ? 20 : 13.4, mx: D - 7, my: F + 2.05, ms: 1.5, my_: p * 3 });
    const ln = { tx: D, rise: 1, mx: D - 7, my: 9, ms: .3 }, nv = { tx: E, el: .13, bars: 1, mx: E, my: 9, ms: .3, hx: E - 9 };
    if (k === 1) return w({ ...ln, ty: F + 1.75, el: .2, az: -.3 + p * .6, r: T ? 24 : 17.6, rise: .5, hy: F + (T ? 1.75 : 2.3), hz: 3.5, hs: T ? 1 : 1.18, hr: -.16 });
    if (k === 2) return w({ ...ln, ty: F + .7, el: .66, az: -.6 + p * .9, r: T ? 28 : 19, hy: F + 1.35, hx: D + 3.3, hz: -1.5, hs: .8, hr: -.3 });
    if (k === 3) return w({ ...nv, tx: E - 1.5, ty: F + 1.35, az: -.3 + (p - .5) * .8, r: T ? 19 : 12.6, sx: T ? 0 : .215 });
    if (k === 4) return w({ ...nv, tx: E + .1, ty: F + 1.55, az: .1 + (p - .7) * .9, r: T ? 32 : 21, sx: T ? 0 : .22, fan: 1 });
    return w({ ...dark(T), my_: p * 2 - 1.6 }); }
  if (id === "qiscp") return w({ ...dark(T), r: (T ? 35 : 25.5) - p * 1.2, sx: T ? 0 : .255, my_: .4 + p * .7 });
  return null;
}
const dark = (T) => ({ tx: N0, ty: T ? -1.9 : -2.9, el: .02, az: 0, r: T ? 34 : 24, sx: T ? 0 : .22, sy: T ? .22 : .0, night: 1, mx: N0, my: -3.15, mz: 3.1, ms: .95 });

/* ---------- the sample problems: the same stops the text describes ---------- */
const xy = ([x, y]) => [(x - 160) * .0168, (y - 110) * .0168], DEPOT = [160, 110];
const RACE = [[120, 30], [240, 50], [290, 100], [260, 180], [180, 190], [80, 170], [40, 110], [60, 40], [160, 110], [160, 110]], TOURS = [[7, 0, 1, 2, 3, 4, 5, 6], [0, 1, 2, 3, 4, 5, 6, 7], [7, 6, 5, 4, 3, 2, 1, 0], [0, 1, 2, 3, 4, 6, 5, 7]];
const WEEK = [[100, 78], [48, 52], [40, 122], [112, 30], [196, 34], [262, 48], [222, 96], [284, 118], [212, 182], [150, 48]], NEXT = [[108, 80], [66, 66], [84, 118], [146, 48], [190, 38], [214, 72], [222, 122], [248, 160], [182, 168], [160, 110]];
const P1 = [[0, 1, 2], [3, 4, 5], [6, 7, 8]], P2 = [[0, 1, 2], [9, 3, 4, 5], [6, 7, 8]], DAYS = [P1, [[0, 3, 1, 2], [], [6, 4, 5, 7, 8]], P2, P2, P2, P2, P1];

/* ---------- build ---------- */
let G, W = 0, H = 0, q = Math.min(1.5, devicePixelRatio || 1, Math.max(1, Math.sqrt(2.1e6 / (innerWidth * innerHeight)))), cur, last = 0, raf = 0, slow = 16, dt0 = 0, sceneKey = "", aim = [0, 0], t0 = 0, lower = 0; const tags = {};
addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") aim = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; }, { passive: true });
const still = (why) => { console.info("3D is off:", why); G = null; root.classList.add("still", "flat"); measure(); }; if (calm) root.classList.add("flat");
const rest = () => new Promise((r) => setTimeout(r));      // let the page breathe between pieces of the build
async function start() {
  try {
    const THREE = await import("three"), { RoundedBoxGeometry: RB } = await import("three/addons/geometries/RoundedBoxGeometry.js");
    const cv = $("#stage"), ren = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: "high-performance" }); ren.toneMapping = THREE.ACESFilmicToneMapping; ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap;
    await rest();
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, .5, 90), bg = new THREE.Color(1, 1, 1); scene.fog = new THREE.Fog(0xffffff, 12, 24);
    const es = new THREE.Scene(); es.background = new THREE.Color(.92, .93, .95); const card = (x, y, z, w, h, d, v) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v) })); m.position.set(x, y, z); es.add(m); };
    card(-5, 1, 2, .3, 6, 1.4, .04); card(5, 2, -1, .3, 6, 2.4, .1); card(0, -4, 0, 12, .2, 12, .42); card(0, 6, 0, 6, .2, 3, 2.4); card(2, 0, 6, 1.2, 6, .2, .12);
    await rest();
    const pm = new THREE.PMREMGenerator(ren); scene.environment = pm.fromScene(es, .015).texture; pm.dispose();
    await rest();
    const sun = new THREE.DirectionalLight(0xffffff, 1.5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -5.5, right: 5.5, top: 5.5, bottom: -5.5, near: 1, far: 26 }); sun.shadow.radius = 5; sun.shadow.normalBias = .03; scene.add(sun, sun.target);
    const M = (color, metalness, roughness, more) => new THREE.MeshStandardMaterial({ color, metalness, roughness, toneMapped: false, ...more });
    const steel = M(0xb9bcc2, 1, .16), ink = M(0x1a1b1e, .55, .34), pale = M(0xe4e6ea, .1, .42), silver = M(0xc3c6cc, .9, .3), paint = (c) => M(c, .08, .36), blue = paint(0x2f6bff), sky = paint(0x8fb4ff), violet = paint(0x8250f5), green = paint(0x0fae78), amber = paint(0xf5a30b), navy = paint(0x1b2f66), lnRed = paint(0xff1238), red = new THREE.MeshBasicMaterial({ color: 0xd51e29, toneMapped: false, fog: false });
    const add = (p, g, m, x = 0, y = 0, z = 0, cast = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = cast; p.add(o); return o; }, box = (w, h, d, r = .03, s = 3) => new RB(w, h, d, s, r), grp = (x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); scene.add(g); return g; };
    const up = new THREE.Vector3(0, 1, 0), v3 = (x, y, z) => new THREE.Vector3(x, y, z), rod = (p, a, b, r, m) => { const o = add(p, new THREE.CylinderGeometry(r, r, a.distanceTo(b), 28), m); o.position.lerpVectors(a, b, .5); o.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize()); return o; };
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(140, 40), new THREE.ShadowMaterial({ opacity: .13, toneMapped: false })); floor.rotation.x = -Math.PI / 2; floor.position.set(45, F - .001, 0); floor.receiveShadow = true; scene.add(floor);

    // the mark, drawn from the same numbers as brand/mark.svg
    const mark = grp(), V = [[80, 10], [146, 43], [146, 113], [80, 146], [14, 113], [14, 43], [80, 76]].map(([x, y]) => v3((x - 80) * .0125, (78 - y) * .0125, 0)), TIP = v3(.975, -.95, 0), bits = [], ball = new THREE.SphereGeometry(.105, 48, 32);
    const bit = (o, s) => bits.push({ o, h: o.position.clone(), d: o.position.clone().multiplyScalar(.75).add(v3(0, 0, Math.sin(s * 2.4) * .62)), r: o.rotation.clone(), s });
    for (let i = 0; i < 6; i++) { bit(rod(mark, V[i], V[(i + 1) % 6], .044, steel), i); bit(rod(mark, V[6], V[i], .024, steel), i + 7); } bit(rod(mark, V[6], TIP, .062, steel), 14); const nodes = V.map((p, i) => { const o = add(mark, ball, steel, p.x, p.y, p.z); bit(o, i + 15); return o; }), dot = add(mark, new THREE.SphereGeometry(.098, 48, 32), red, TIP.x, TIP.y, 0); bit(dot, 23);

    await rest();
    // how QISC thinks: beads that carry work along the mark, and the ring that checks it
    const bead = new THREE.SphereGeometry(.05, 24, 18), beads = Array.from({ length: 7 }, (_, i) => add(mark, bead, i < 6 ? green : ink)), helpers = Array.from({ length: 18 }, () => add(mark, new THREE.SphereGeometry(.03, 16, 12), green)), check = add(mark, new THREE.TorusGeometry(1, .02, 12, 140), green);

    // the route board
    const bd = grp(B, F, 0); add(bd, box(5.9, .16, 4.2, .07), pale, 0, .08, 0); const ln = new THREE.MeshBasicMaterial({ color: 0xc4c7cd, toneMapped: false }); for (let i = -4; i <= 4; i++) add(bd, new THREE.BoxGeometry(.008, .004, 3.9), ln, i * .62, .162, 0, false); for (let i = -2; i <= 2; i++) add(bd, new THREE.BoxGeometry(5.6, .004, .008), ln, 0, .162, i * .68, false);
    const white = paint(0xf7f8fa), coral = paint(0xe8694a), slate = paint(0x4b5f7a), teal = paint(0x2a9d8f), tiles = [0xe8694a, 0x4b5f7a, 0x2a9d8f, 0xf5a30b].map((c) => { const m = paint(c); m.flatShading = true; return m; }), wall = box(.32, .26, .3, .02), roof = new THREE.ConeGeometry(.27, .2, 4), door = box(.08, .14, .01, .003), pegs = RACE.map((p, i) => { const g = new THREE.Group(); add(g, wall, white, 0, .13, 0); add(g, roof, i === 9 ? tiles[3] : tiles[i % 3], 0, .35, 0).rotation.y = Math.PI / 4; add(g, door, ink, .04, .08, .152); g.scale.setScalar(1.12); g.position.set(...[xy(p)[0], .16, xy(p)[1]]); bd.add(g); return g; });
    const dep = add(bd, box(.78, .42, .6, .04), white, 0, .37, 0); add(dep, box(.86, .07, .68, .03), ink, 0, .235, 0); for (let i = 0; i < 6; i++) add(dep, box(.125, .04, .2, .01), i % 2 ? white : amber, -.325 + i * .13, .1, .36).rotation.x = .5; add(dep, box(.18, .26, .02, .005), ink, .2, -.07, .3); add(dep, box(.28, .16, .02, .005), sky, -.13, -.03, .3)
    const slab = add(bd, box(1.0, .03, .84, .01), paint(0xd9dde3), 0, .17, .04), windows = [1, 5].map((i) => { const [x, z] = xy(RACE[i]), o = add(bd, new THREE.TorusGeometry(.33, .02, 10, 80), violet, x, .2, z); o.rotation.x = Math.PI / 2; return o; });
    const path = (order, pts) => { const L = [DEPOT, ...order.map((i) => pts[i]), DEPOT].map((p) => { const [x, z] = xy(p); return v3(x, .215, z); }), c = new THREE.CurvePath(); for (let i = 1; i < L.length; i++) c.add(new THREE.LineCurve3(L[i - 1], L[i])); return c; };
    const route = (order, pts, m, r = .026) => { if (!order.length) return null; const c = path(order, pts), o = add(bd, new THREE.TubeGeometry(c, 260, r, 8), m); o.visible = false; return { c, o, n: o.geometry.index.count, u: 0 }; };
    const tyre = new THREE.CylinderGeometry(.052, .052, .04, 20), grey = M(0x9a9ea6, .1, .5), races = TOURS.map((o, i) => route(o, RACE, [amber, blue, grey, violet][i], .036)), vm = [blue, amber, green], days = DAYS.map((d, j) => d.map((o, i) => route(o, j === 6 ? NEXT : WEEK, vm[i], .034)));
    const vans = vm.map((m) => { const g = new THREE.Group(); add(g, box(.36, .2, .2, .035), m, -.04, .16, 0); add(g, box(.15, .14, .19, .04), white, .2, .13, 0); for (const [x, z] of [[-.14, .1], [-.14, -.1], [.18, .1], [.18, -.1]]) add(g, tyre, ink, x, .05, z).rotation.x = Math.PI / 2; bd.add(g); return g; });

    // LetsNavi: a city and one route through its streets
    await rest();
    const ROAD = [[-2.73, 1.05, -1.68, 1.05], [-1.68, 1.05, -1.68, .21], [-1.68, .21, .84, .21], [.84, .21, .84, -.63], [.84, -.63, 2.31, -.63], [2.31, -.63, 2.31, -1.05]], city = grp(D, F, 0), cell = .42; add(city, box(6.6, .14, 5.1, .06), pale, 0, .07, 0); const hs = (n) => { const s = Math.sin(n * 91.7 + 13.3) * 4375.85; return s - Math.floor(s); }, bl = []; for (let x = 0; x < 15; x++) for (let z = 0; z < 11; z++) { { const X = (x - 7) * cell, Z = (z - 5) * cell; if (Math.abs(X - (Z * .46 - .05)) < .5 || [[-2.1, -1.47], [1.89, 1.47], [-1.05, 1.68]].some(([a, b]) => Math.abs(X - a) < .5 && Math.abs(Z - b) < .5) || ROAD.some(([a, b, c, d]) => X > Math.min(a, c) - .24 && X < Math.max(a, c) + .24 && Z > Math.min(b, d) - .24 && Z < Math.max(b, d) + .24)) continue; } const c = Math.exp(-((x - 10) ** 2 + (z - 4) ** 2) / 14); bl.push([(x - 7) * cell, (z - 5) * cell, .12 + hs(x * 13 + z) * .34 + c * (.5 + hs(x + z * 17) * 1.3), hs(x * 3 + z * 7)]); }
    const houses = new THREE.InstancedMesh(box(1, 1, 1, .035, 2), M(0xffffff, .12, .4), bl.length), mt = new THREE.Matrix4(), col = new THREE.Color(); houses.castShadow = houses.receiveShadow = true; bl.forEach((b, i) => houses.setColorAt(i, col.setHex(b[3] > .9 ? 0xffd9a0 : b[3] > .78 ? 0xc9d8f2 : b[3] > .66 ? 0xf6cfc4 : 0xf1f3f6))); city.add(houses); houses.frustumCulled = false;
    const flat = (g, c, x, z, w, d, y = .143) => add(g, new THREE.BoxGeometry(w, .012, d), paint(c), x, y, z, false); { const rv = new THREE.CatmullRomCurve3([v3(-1.25, .13, -2.5), v3(-.35, .13, -.8), v3(.1, .13, .3), v3(1.1, .13, 2.5)]), o = add(city, new THREE.TubeGeometry(rv, 60, .3, 12), paint(0x7cc4f2), 0, 0, 0, false); o.scale.y = .12; o.position.y = .128; } [[-2.1, -1.47], [1.89, 1.47], [-1.05, 1.68]].forEach(([x, z]) => { flat(city, 0xa6dca0, x, z, .8, .8); for (let i = 0; i < 7; i++) { const a = add(city, new THREE.ConeGeometry(.085, .26, 12), green, x + (hs(i + x) - .5) * .62, .27, z + (hs(i * 5 + z) - .5) * .62); } });
    const at = [[-2.73, 1.05], [-1.05, .21], [.84, -.63], [2.31, -1.05]], street = [[-2.73, 1.05], [-1.68, 1.05], [-1.68, .21], [.84, .21], [.84, -.63], [2.31, -.63], [2.31, -1.05]].map(([x, z]) => v3(x, .2, z)), sc = new THREE.CurvePath(); for (let i = 1; i < street.length; i++) sc.add(new THREE.LineCurve3(street[i - 1], street[i])); const walk = add(city, new THREE.TubeGeometry(sc, 260, .05, 10), lnRed); walk.userData.n = walk.geometry.index.count;
    const stops = [[at[1], lnRed], [at[2], violet], [at[3], amber]].map(([p, m]) => { const g = new THREE.Group(); add(g, new THREE.SphereGeometry(.24, 40, 28), m, 0, 1.75, 0); add(g, new THREE.SphereGeometry(.09, 24, 18), white, 0, 1.75, .19); add(g, new THREE.ConeGeometry(.15, .36, 32), m, 0, 1.45, 0).rotation.x = Math.PI; add(g, new THREE.CylinderGeometry(.018, .018, 1.3, 12), m, 0, .72, 0); g.position.set(p[0], .14, p[1]); city.add(g); return g; });
    await rest();
    // a phone with LetsNavi's own published screens
    const phone = grp(D, -8, 2), PW = 1.62, PH = PW * 780 / 360, rr = (w, h, r) => { const q = new THREE.Shape(); q.moveTo(-w / 2 + r, -h / 2); for (const [x, y, a] of [[w / 2 - r, -h / 2 + r, -Math.PI / 2], [w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, Math.PI / 2], [-w / 2 + r, -h / 2 + r, Math.PI]]) q.absarc(x, y, r, a, a + Math.PI / 2); return q; };
    const body = add(phone, new THREE.ExtrudeGeometry(rr(PW + .1, PH + .1, .26), { depth: .1, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 4, curveSegments: 16 }), ink); body.position.z = -.12; const TL = new THREE.TextureLoader(), pics = ["ask", "map"].map((n, i) => { const g = new THREE.ShapeGeometry(rr(PW, PH, .22), 14), P = g.attributes.position; for (let j = 0; j < P.count; j++) g.attributes.uv.setXY(j, P.getX(j) / PW + .5, P.getY(j) / PH + .5); const m = new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: i ? 0 : 1 }), o = add(phone, g, m, 0, 0, .016 + i * .004, false); TL.load(`/media/worlds2/letsnavi-${n}.webp`, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; m.map = t; m.needsUpdate = true; kick(); }); return m; });

    // NAVAURIC: many possible futures from one starting point, and where they end up. Made up; no market data.
    await rest();
    const fan = grp(E, F, 0), ends = [], paths = [], nb = paint(0x68a7ff), nd = paint(0x33415c), upC = paint(0x22b573), dnC = paint(0xef5b5b); add(fan, box(7, .14, 2.4, .06), paint(0xeaf1fb), 0, .07, 0); for (let i = 0; i < 5; i++) add(fan, new THREE.BoxGeometry(6.6, .006, .006), new THREE.MeshBasicMaterial({ color: 0xc9d9ef, toneMapped: false }), 0, .5 + i * .62, -.9, false);
    let sd = 5; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647, gs = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.283 * rnd()); let px = 1.05; const candles = Array.from({ length: 16 }, (_, i) => { const o = px, c = i === 15 ? 1.75 : clamp(px + gs() * .2 + .05, .7, 2.5), hi = Math.max(o, c) + rnd() * .18, lo = Math.min(o, c) - rnd() * .18, m = c >= o ? nb : nd, g = new THREE.Group(); px = c; add(g, box(.15, Math.max(.05, Math.abs(c - o)), .24, .02), m, 0, (o + c) / 2, 0); add(g, new THREE.CylinderGeometry(.014, .014, hi - lo, 10), m, 0, (hi + lo) / 2, 0); add(g, box(.15, .06 + rnd() * .3, .24, .015), sky, 0, .3, .75).position.y = .26; g.position.x = -3.2 + i * .215; fan.add(g); return g; });
    await rest();
    for (let i = 0; i < 30; i++) { let y = 0; const L = [], z = (i / 29 - .5) * 1.7; for (let j = 0; j <= 20; j++) { L.push(v3(.06 + j * .125, clamp(1.75 + y, .3, 3.3), z * Math.min(1, j / 7))); y += gs() * .125 + .006; } const e = L.at(-1).y; ends.push(e); paths.push(add(fan, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(L), 90, .016, 6), e >= 1.75 ? upC : dnC)); }
    const hist = Array.from({ length: 13 }, (_, i) => { const y = .32 + i * .24, n = ends.filter((e) => Math.abs(e - y) <= .12).length, o = add(fan, box(1, .18, .5, .03), y >= 1.7 ? upC : dnC, 2.7, y, 0); o.userData.w = n * .13; return o; });

    await rest();
    const town = calm ? null : await buildTown({ ren, rest }); if (town) scene.add(town.root);
    G = { town, THREE, ren, scene, cam, bg, sun, floor, mark, bits, nodes, dot, V, TIP, beads, helpers, check, bd, pegs, windows, races, days, vans, stops, phone, pics, candles, houses, bl, mt, walk, paths, hist, v: v3(0, 0, 0), dep, city, fan };
    const tag = (n, text, o, x = 0, y = 0, z = 0, side = 1) => { const e = document.createElement("span"); e.className = "tag" + (side < 0 ? " left" : side === 0 ? " mid" : ""); e.setAttribute("aria-hidden", "true"); e.textContent = text; document.body.append(e); tags[n] = { e, o, x, y, z, side }; };
    ["Planner", "Researcher", "Data", "Solver", "Scheduler", "Writer"].forEach((r, i) => tag("r" + i, r, nodes[i], [0, .2, .2, 0, -.2, -.2][i], [.24, .02, .02, -.26, .02, .02][i], 0, [0, 1, 1, 0, -1, -1][i])); tag("ask", "“Plan tomorrow's deliveries”", mark, .16, 1.13, 0); tag("ok", "Checked, back to you", dot, 0, -.24, 0, 0);
    tag("miss", "Misses its window", pegs[1], 0, .8, 0, 0); tag("new", "New order", pegs[9], 0, .72, 0, 0); tag("yes", "Needs your OK", dot, .3, .1, 0); tag("sick", "Van 2 stays in", dep, -.3, -.1, 1.1, 0); tag("p0", "Italian dinner", stops[0], 0, 2.2, 0, 0); tag("p1", "Live jazz", stops[1], 0, 2.2, 0, 0); tag("p2", "Dessert", stops[2], 0, 2.2, 0, 0); tag("n0", "Prices so far", fan, -2.3, 2.3, 0, 0); tag("n1", "Trading volume", fan, -1.6, -.16, 1.3, 0); tag("n2", "Now", fan, .02, 2.35, 0, 0); tag("n3", "Ends higher", fan, 2.75, 3.5, 0, 0); tag("n4", "Ends lower", fan, 2.75, -.12, 1.2, 0);
    cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); still("the graphics card stopped"); }); window.stage = G;
    await ren.compileAsync(scene, cam); [0, B, D, E].forEach((x, i) => setTimeout(() => { cold.push(x); kick(); }, 500 + i * 300)); if (!navigator.connection?.saveData) setTimeout(() => (window.requestIdleCallback || setTimeout)(person), calm ? 0 : 2200);
  } catch (e) { still(e.message); }
  root.classList.add("ready"); kick();
}
const cold = [];
function warm(x) {      // draw a station once in a corner of the canvas, just before a normal frame covers it, so its first real frame does not stall
  const { THREE, ren, scene, bd, city, fan, phone, town } = G, c = new THREE.PerspectiveCamera(60, 1, .5, 90), on = [bd, city, fan, phone, scene.children.at(-1), ...(town ? [town.root] : [])], was = on.map((o) => o.visible); on.forEach((o) => (o.visible = true)); c.position.set(x, 0, 24); c.lookAt(x, 0, 0);
  const z = ren.getViewport(new THREE.Vector4()); ren.setViewport(0, 0, 8, 8); ren.render(scene, c); ren.setViewport(z); on.forEach((o, i) => (o.visible = was[i]));
}
async function person() {      // the same assistant as on qiscp.com, waiting in the dark at the far end of the bench
  try { if (!G) return; const { loadFigure, studio, estimate, speech } = await import("/brand/figure.js?v=20261224a"), N = await loadFigure("/media/assistant/figure.bin?v=20261224a", G.ren), env = studio(G.ren), seen = new Set(); N.calm = calm;
    N.root.traverse((o) => { if (o.isMesh && !seen.has(o.material)) { seen.add(o.material); o.material.fog = false; if ("envMap" in o.material) { o.material.envMap = env; o.material.envMapIntensity = 0; } } }); N.root.position.x = N0; N.root.visible = false; N.moves = [{ at: -9, R: "offer", L: "offer" }];
    G.scene.add(N.root); await G.ren.compileAsync(N.root, G.cam, G.scene); cold.push(N0); if (G) { G.N = N; G.nm = [...seen]; G.track = speech(estimate("QISCP puts it in your hands.")); } kick();
  } catch (e) { console.info("The assistant did not load:", e.message); }
}

/* ---------- one loop ---------- */
const grow = (r, on, k, u) => { if (!r) return; r.u = on ? (u ?? r.u + (1 - r.u) * (calm ? 1 : k * .55)) : 0; r.o.visible = r.u > .01; if (r.o.visible) r.o.geometry.setDrawRange(0, Math.floor(r.n * Math.min(1, r.u * 1.02) / 3) * 3); };
let said = false, walked = 0;
function frame(now) {
  raf = 0; if (document.hidden) { last = 0; return; } const dt = Math.min(.05, last ? (now - last) / 1000 : .016); last = now;
  const st = read(); if (by.town) walked += (by.town.p - walked) * (calm ? 1 : 1 - Math.exp(-dt * 5.5)); const w = want(st), seen = scenes.some((s) => s.vis);
  if (G && w && seen) {
    const g = G, t = calm ? 2.2 : now / 1000, k = calm ? 1 : 1 - Math.exp(-dt * 3.4), K = calm ? 1 : 1 - Math.exp(-dt * 7), kt = calm ? 1 : 1 - Math.exp(-dt * 10);
    if (innerWidth !== W || innerHeight !== H) { W = innerWidth; H = innerHeight; g.ren.setPixelRatio(q); g.ren.setSize(W, H, false); }
    if (!cur) { cur = { ...w, ex: calm ? w.ex : 1.6, az: w.az + (calm ? 0 : .7), r: w.r + (calm ? 0 : 3) }; t0 = now; }
    for (const n in w) cur[n] += (w[n] - cur[n]) * (n === "night" ? K : st.id === "town" ? kt : k); const c = cur, key = st.id + st.k;
    slow = slow * .96 + dt * 40; if (key !== sceneKey) { sceneKey = key; root.dataset.scene = st.id; if (slow > 26 && lower < 2 && !calm && now - t0 > 3000) { lower++; q = Math.max(.8, q - .3); g.ren.setPixelRatio(q); g.ren.setSize(W, H, false); slow = 16; } }
    // the mark
    g.mark.position.set(c.mx, c.my + (calm ? 0 : Math.sin(t * .8) * .025 * c.ms * c.free), c.mz); g.mark.scale.set(Math.max(.001, c.ms), Math.max(.001, c.ms), Math.max(.001, c.ms * c.mt)); g.mark.visible = c.ms > .02 && c.mt > .03; g.mark.rotation.set(c.mrx + (calm ? 0 : aim[1] * .07 * c.free), c.my_ + (calm ? 0 : (aim[0] * .16 + Math.sin(t * .35) * .06) * c.free), 0);
    if (g.town) { g.town.update(st.id === "town" || Math.abs(c.tx) < 14 ? walked * 10 : 0, t, dt, tall(), g.bare); const near = g.town.root.visible, sc = g.sun.shadow.camera; if (near !== g.near) { g.near = near; g.floor.material.opacity = near ? .2 : .13; const e = near ? g.town.sun : 5.5; Object.assign(sc, { left: -e, right: e, top: e, bottom: -e, far: near ? 34 : 26 }); sc.updateProjectionMatrix(); g.sun.shadow.normalBias = near ? .045 : .03; } g.ren.shadowMap.autoUpdate = !near; if (near && (g.turn = !g.turn)) g.ren.shadowMap.needsUpdate = true; }
    for (const b of g.bits) { b.o.position.copy(b.h).addScaledVector(b.d, c.ex); b.o.rotation.set(b.r.x + c.ex * Math.sin(b.s) * .5, b.r.y + c.ex * .4, b.r.z + c.ex * Math.cos(b.s * 1.7) * .4); }
    const waits = (st.id === "week" && st.k === 3) || (st.id === "thinks" && st.k === 3); g.dot.scale.setScalar(waits ? 1.25 + (calm ? 0 : Math.sin(t * 3.4) * .22) : 1);
    // thinking
    const th = c.think * (1 - Math.min(1, c.ex * 2)), s = st.id === "thinks" ? st.k : -1, V = g.V, hub = V[6], u = calm ? .62 : (t * .55) % 1, e = u * u * (3 - 2 * u);
    g.beads.forEach((b, i) => { let on = 0; if (s === 0 && i === 6) { b.position.set(0, mix(1.32, hub.y, e), .16); on = 1.5; } else if (s === 1 && i < 6) { b.position.lerpVectors(hub, V[i], e); b.position.z = .13; on = 1.15; } else if (s === 3 && i < 6) { b.position.lerpVectors(V[i], hub, Math.min(1, e * 1.7)); b.position.z = .13; on = e < .58 ? 1.15 : 0; } else if (s === 3) { b.position.lerpVectors(hub, g.TIP, clamp((e - .55) / .45)); b.position.z = .14; on = e > .55 ? 1.5 : 0; } b.scale.setScalar(Math.max(.001, b.scale.x + (on * th - b.scale.x) * K)); });
    g.helpers.forEach((b, i) => { const n = V[i % 6], a = t * (1.3 + (i % 3) * .25) + i * 2.1, on = s === 2 ? th : 0; b.position.set(n.x + Math.cos(a) * .2, n.y + Math.sin(a) * .2, Math.sin(a * 1.3) * .11); b.scale.setScalar(Math.max(.001, b.scale.x + (on - b.scale.x) * K)); });
    const ck = s === 3 ? clamp((e - .42) / .4) : 0; g.check.position.copy(hub); g.check.position.z = .02; g.check.scale.setScalar(Math.max(.001, th * (s === 3 ? .2 + ck * .22 : .001))); g.check.visible = s === 3;
    // the route board
    if (g.bd.visible = Math.abs(c.tx - B) < 14 && !g.near) {
      const wk = st.id === "week" || (st.id !== "methods" && c.tx > B + .5), d = wk ? st.id === "week" ? st.k : 6 : -1, pts = !wk ? RACE : d === 6 ? NEXT : WEEK, m = st.id === "methods" ? [0, 1, 2, 3, 1][st.k] : -1, n = !wk ? 8 : d >= 2 && d < 6 ? 10 : 9;
      g.pegs.forEach((p, i) => { const [x, z] = xy(pts[i]), hid = i >= n; p.position.x += ((hid ? p.position.x : x) - p.position.x) * k; p.position.z += ((hid ? p.position.z : z) - p.position.z) * k; p.position.y += ((hid ? -.42 : .16) - p.position.y) * k; p.visible = p.position.y > -.35; }); g.windows.forEach((o, i) => { const miss = m === 2 && i === 0; o.position.y += ((wk ? -.2 : miss ? .5 : .19) - o.position.y) * k; o.visible = o.position.y > .1; });
      g.races.forEach((r, i) => grow(r, i === m, k)); g.days.forEach((r, i) => r.forEach((x) => grow(x, i === d, k)));
      g.vans.forEach((v, i) => { const r = d >= 0 ? g.days[d][i] : null, go = r && r.u > .9 && d !== 5; let x, z, a = v.rotation.y; if (go) { const f = calm ? .3 : (t * .05 + i * .21) % 1, P = r.c.getPointAt(f), Q = r.c.getPointAt(Math.min(1, f + .004)); x = P.x; z = P.z; if (P.distanceToSquared(Q) > 1e-7) a = Math.atan2(-(Q.z - P.z), Q.x - P.x); } else { x = -.55 + i * .55; z = .62; a = Math.PI / 2; }
        v.position.x += (x - v.position.x) * K; v.position.z += (z - v.position.z) * K; v.position.y = .17; let da = a - v.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); v.rotation.y += da * K; const vs = wk ? 1.15 : .001; v.scale.setScalar(Math.max(.001, v.scale.x + (vs - v.scale.x) * k)); v.visible = v.scale.x > .02; });
    }
    g.phone.position.set(c.hx, c.hy + (calm ? 0 : Math.sin(t * .9) * .04), c.hz); g.phone.scale.setScalar(c.hs); g.phone.rotation.set(-.04, c.hr + c.az * .8 + (calm ? 0 : aim[0] * .1), 0); g.phone.visible = c.hy > -5 && Math.abs(c.tx - D) < 9; g.shot = (g.shot ?? 0) + ((st.id === "worlds" && st.k >= 2 ? 1 : 0) - (g.shot ?? 0)) * k; g.pics[1].opacity = g.shot;
    if (g.city.visible = Math.abs(c.tx - D) < 14) { const R = c.rise; if (Math.abs((g.rs ?? -1) - R) > .0005) { g.rs = R; g.bl.forEach((b, i) => { const h = Math.max(.01, b[2] * seg(R * 1.5 - (i % 11) * .045, 0, 1)); g.mt.makeScale(cellw, h, cellw).setPosition(b[0], .14 + h / 2, b[1]); g.houses.setMatrixAt(i, g.mt); }); g.houses.instanceMatrix.needsUpdate = true; } g.walk.geometry.setDrawRange(0, Math.floor(g.walk.userData.n * seg(R, .62, 1) / 3) * 3); g.stops.forEach((o, i) => o.scale.setScalar(Math.max(.001, seg(R, .62 + i * .1, .78 + i * .1)))); }
    if (g.fan.visible = Math.abs(c.tx - E) < 14) { const f = c.fan; g.candles.forEach((o, i) => o.scale.setY(Math.max(.001, seg(c.bars * 1.6 - i * .035, 0, 1)))); g.paths.forEach((o, i) => o.geometry.setDrawRange(0, Math.floor(o.geometry.index.count * clamp(f * 1.25 - (i % 7) * .03) / 3) * 3)); g.hist.forEach((o) => { const x = Math.max(.02, o.userData.w * seg(f, .7, 1)); o.scale.x = x; o.position.x = 2.62 + x / 2; o.visible = o.userData.w > 0 && f > .7; }); }
    // night, and the assistant
    const nt = c.night; g.bg.setScalar(1 - nt); g.ren.setClearColor(g.bg, 1); g.scene.fog.color.copy(g.bg); g.scene.fog.near = c.r + 1.6 + nt * 20 + c.town * 12; g.scene.fog.far = c.r + 10 + nt * 30 + c.town * 40; g.floor.visible = nt < .5; g.sun.intensity = 1.5;
    if (g.N) { const N = g.N; N.root.visible = c.tx > N0 - 9; if (N.root.visible) { for (const m of g.nm) if ("envMapIntensity" in m) m.envMapIntensity = .62 * nt; const talk = st.id === "qiscp"; if (talk && !said && !calm) { said = true; N.say = { at: t + .5, track: g.track }; } if (!talk) said = false; N.look = [clamp(aim[0] - .3, -1, 1) * .6, talk ? -.05 : -.35]; N.pose(t); } }
    // camera
    const az = c.az + (calm ? 0 : Math.sin(t * .21) * .02 * c.free), T = [c.tx, c.ty, c.tz]; g.cam.aspect = W / H; g.cam.position.set(T[0] + Math.sin(az) * Math.cos(c.el) * c.r, T[1] + Math.sin(c.el) * c.r, T[2] + Math.cos(az) * Math.cos(c.el) * c.r); g.cam.lookAt(...T); g.cam.setViewOffset(W, H, -c.sx * W, c.sy * H, W, H); g.cam.updateProjectionMatrix();
    if (g.near) { g.sun.position.set(-1.6, F + 18, 12); g.sun.target.position.set(1.8, F, 1.6); } else { g.sun.position.set(T[0] - 3.2, F + 11, 5); g.sun.target.position.set(T[0], F, 0); } if (cold.length) warm(cold.shift()); g.ren.render(g.scene, g.cam); if (cold.length) kick();
    // labels
    const near = Math.abs(w.tx - c.tx) < .6 && !tall(), show = new Set(!near ? [] : s === 0 ? ["ask"] : s === 1 ? ["r0", "r1", "r2", "r3", "r4", "r5"] : s === 2 ? ["r0", "r1", "r2", "r4", "r5"] : s === 3 ? ["ok"] : st.id === "methods" && st.k === 2 ? ["miss"] : st.id === "week" ? [[], ["sick"], ["new"], ["yes"], [], [], []][st.k] : st.id === "worlds" ? [[], [], ["p0", "p1", "p2"], ["n0", "n1"], c.fan > .85 ? ["n2", "n3", "n4"] : ["n2"], []][st.k] : []);
    for (const n in tags) { const a = tags[n], on = show.has(n); a.e.style.opacity = on ? 1 : 0; if (on) { a.o.updateWorldMatrix(true, false); g.v.set(a.x, a.y, a.z).applyMatrix4(a.o.matrixWorld).project(g.cam); a.e.style.transform = `translate(${((g.v.x + 1) / 2 * W).toFixed(1)}px, ${((1 - g.v.y) / 2 * H).toFixed(1)}px) translate(${a.side < 0 ? -100 : a.side ? 0 : -50}%, -50%)`; } }
  } else for (const n in tags) tags[n].e.style.opacity = 0;
  if (!calm) raf = requestAnimationFrame(frame);
}
const cellw = .34;
function kick() { if (!raf) raf = requestAnimationFrame(frame); }
if (calm) { addEventListener("scroll", kick, { passive: true }); addEventListener("resize", kick); }
document.addEventListener("visibilitychange", kick); kick(); start();
