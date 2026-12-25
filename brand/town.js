// The opening of qisct.com: one bakery, one round of deliveries, one small town. Its roads are laid out on the numbers of the QISCT mark,
// so the mark lies down to become the town and stands up again at the end. Every word here is painted on the ground or on a sign.
// Everything is a function of `s`, the scroll position from 0 to 10; only small idle movement uses the clock.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export const F = -2.2, S = 5.2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), seg = (x, a, b) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const win = (x, a, b, c, d) => seg(x, a, b) * (1 - seg(x, c, d)), mix = (a, b, k) => a + (b - a) * k;
let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

/* ---------- the words, wide and tall ---------- */
const WORDS = {
  job: { wide: ["Every cake, on time.", "What's the best way round?"], tall: ["Every cake,", "on time.", "What's the best", "way round?"] },
  many: { wide: ["Ordinary computers", "try route after route,", "very fast."], tall: ["Ordinary computers", "try route after route,", "very fast."] },
  maybe: { wide: ["Quantum computers", "work with many", "possibilities together.", "", "We are still", "researching this."], tall: ["Quantum computers", "work with many", "possibilities together.", "", "We are still", "researching this."] },
  steps: { wide: ["AI agents", "do the steps."], tall: ["AI agents", "do the steps."] },
  yes: { wide: ["You say yes."], tall: ["You say yes."] },
  done: { wide: ["One plan.", "Checked.", "Approved by you."], tall: ["One plan. Checked.", "Approved by you."] },
};

/* ---------- where the camera stands: s, x, y above ground, z, azimuth, elevation, distance ---------- */
const CAM = {
  wide: [[0, 0, 2.2, 0, .3, .06, 12.2], [.75, 0, 0, 0, 0, 1.25, 40], [1.5, 3.9, 1.2, 5.0, -.1, .5, 23], [2.25, 4.1, 1.2, 5.0, -.03, .52, 22.4], [2.95, -3.0, 0, .3, -.06, .98, 37.6], [3.95, -3.0, 0, .3, .02, 1.0, 37], [4.65, 4.1, 0, .1, .07, .96, 36], [5.6, 4.1, 0, .1, 0, .99, 35.4], [6.3, 4.6, 1.05, 5.7, -.1, .26, 15.6], [6.8, 4.8, 1.05, 5.7, -.03, .26, 15.4], [7.3, 9.1, 1.05, 5.6, .03, .25, 14.8], [7.75, 9.2, 1.05, 5.6, .08, .25, 14.6], [8.35, -3.0, 0, .6, -.07, .9, 37.6], [9.1, -3.0, 0, .4, -.02, 1.0, 37], [9.6, -2.6, 0, .1, 0, 1.44, 38], [10, 0, 0, 0, 0, 1.45, 40]],
  tall: [[0, 0, 2.2, 0, .3, .06, 19], [.75, 0, 0, 0, 0, 1.25, 66], [1.5, 5.0, 0, 7.8, -.1, .62, 45], [2.25, 5.0, 0, 7.8, .02, .64, 44], [2.95, .7, 0, 4.2, -.05, .95, 69], [3.95, .7, 0, 4.2, .05, .97, 68], [4.65, .7, 0, 4.4, .05, .95, 69], [5.6, .7, 0, 4.4, -.04, .97, 68], [6.3, 4.3, .5, 6.2, -.1, .3, 31], [6.8, 4.4, .5, 6.2, -.03, .3, 30.5], [7.3, 8.7, .5, 6.0, .04, .28, 29], [7.75, 8.7, .5, 6.0, .08, .28, 28.6], [8.35, .7, 0, 4.0, -.08, .86, 69], [9.1, .7, 0, 4.0, -.02, 1.0, 68], [9.6, 0, 0, 1.6, 0, 1.44, 66], [10, 0, 0, 0, 0, 1.45, 66]],
};
function spline(K, s) {      // smooth through every key, with no overshoot and no change of speed at a key
  let i = 0; while (i < K.length - 2 && s > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], h = b[0] - a[0], u = clamp((s - a[0]) / h), u2 = u * u, u3 = u2 * u;
  const slope = (j, n) => { if (j <= 0 || j >= K.length - 1) return 0; const l = (K[j][n] - K[j - 1][n]) / (K[j][0] - K[j - 1][0]), r = (K[j + 1][n] - K[j][n]) / (K[j + 1][0] - K[j][0]); return l * r <= 0 ? 0 : 2 * l * r / (l + r); };
  return a.slice(1).map((v, n) => (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * h * slope(i, n + 1) + (3 * u2 - 2 * u3) * b[n + 1] + (u3 - u2) * h * slope(i + 1, n + 1));
}
export function view(s, tall, aspect) {
  const [tx, ty, tz, az, el, r] = spline(tall ? CAM.tall : CAM.wide, s), out = seg(s, .1, .75), lie = seg(s, 0, .7), up = 1 - lie;
  return { tx, ty: F + ty, tz, az, el, r: r * mix(1, tall ? Math.max(1, .462 / aspect) : Math.max(1, 1.6 / aspect), out), sx: tall ? 0 : .235 * (1 - out), sy: tall ? .23 * (1 - out) : 0,
    mx: 0, my: mix(0, F + .05, lie), mz: 0, ms: mix(1.6, S, lie), my_: 0, mrx: -Math.PI / 2 * lie, mt: s < 5 ? 1 - seg(s, .7, .95) * .98 : .02 + .98 * seg(s, 9.35, 9.8), free: up, town: seg(s, .2, .8) };
}

/* ---------- small building tools ---------- */
const C = (h) => new THREE.Color(h), UP = new THREE.Vector3(0, 1, 0), V2 = (x, z) => ({ x, z });
function part(g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  g = g.index ? g.toNonIndexed() : g; for (const n of Object.keys(g.attributes)) if (n !== "position" && n !== "normal") g.deleteAttribute(n);
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
  const c = C(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute("color", new THREE.BufferAttribute(a, 3)); return g;
}
const join = (L) => mergeGeometries(L), box = (w, h, d) => new THREE.BoxGeometry(w, h, d), rb = (w, h, d, r = .03) => new RoundedBoxGeometry(w, h, d, 3, r), cyl = (a, b, h, n = 20) => new THREE.CylinderGeometry(a, b, h, n), ball = (r, a = 20, b = 14) => new THREE.SphereGeometry(r, a, b);
const at = (g, x, y, z, ry = 0, s = 1) => g.clone().applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, ry), new THREE.Vector3(s, s, s)));

/* roads: a polyline with rounded corners, and a flat strip along it */
function rounded(pts, r = .72) {
  const out = [pts[0]]; for (let i = 1; i < pts.length - 1; i++) { const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]], la = Math.hypot(a.x - b.x, a.z - b.z), lc = Math.hypot(c.x - b.x, c.z - b.z), k = Math.min(r, la / 2, lc / 2), p = V2(b.x + (a.x - b.x) / la * k, b.z + (a.z - b.z) / la * k), q = V2(b.x + (c.x - b.x) / lc * k, b.z + (c.z - b.z) / lc * k);
    for (let j = 0; j <= 8; j++) { const u = j / 8, w = 1 - u; out.push(V2(w * w * p.x + 2 * w * u * b.x + u * u * q.x, w * w * p.z + 2 * w * u * b.z + u * u * q.z)); } }
  out.push(pts.at(-1)); return out.filter((p, i) => !i || Math.hypot(p.x - out[i - 1].x, p.z - out[i - 1].z) > 1e-4);
}
function shift(pts, off) { return pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return V2(p.x - (b.z - a.z) / l * off, p.z + (b.x - a.x) / l * off); }); }
function strip(pts, w, y, extra = {}) {
  const P = [], N = [], L = [], X = [], E = Object.keys(extra), Ex = E.map(() => []); let len = 0; const side = (d) => shift(pts, d), l = side(-w / 2), r = side(w / 2), cum = pts.map((p, i) => (len += i ? Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z) : 0));
  const put = (p, i, c) => { P.push(p.x, y, p.z); N.push(0, 1, 0); L.push(cum[i]); X.push(c); E.forEach((e, n) => Ex[n].push(extra[e])); };
  for (let i = 1; i < pts.length; i++) { put(l[i - 1], i - 1, -1); put(r[i - 1], i - 1, 1); put(l[i], i, -1); put(r[i - 1], i - 1, 1); put(r[i], i, 1); put(l[i], i, -1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("aL", new THREE.Float32BufferAttribute(L, 1)); g.setAttribute("aC", new THREE.Float32BufferAttribute(X, 1)); E.forEach((e, n) => g.setAttribute(e, new THREE.Float32BufferAttribute(Ex[n], 1))); g.userData = { len, cum, pts }; return g;
}
const disc = (r, y, x, z) => { const g = new THREE.CircleGeometry(r, 36); g.rotateX(-Math.PI / 2); g.translate(x, y, z); return g; };
const pad = (w, d, y, x, z) => { const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); g.translate(x, y, z); return g; };

/* ---------- the map: corners of the mark, the point where the long road leaves it, and the bakery ---------- */
const N = Object.fromEntries([["0", 80, 10], ["1", 146, 43], ["2", 146, 113], ["3", 80, 146], ["4", 14, 113], ["5", 14, 43], ["H", 80, 76]].map(([k, x, y]) => [k, V2((x - 80) * .0125 * S, -(78 - y) * .0125 * S)])); N.T = V2(.975 * S, .95 * S);
{ const [a, b, h, t] = [N[2], N[3], N.H, N.T], d1 = V2(t.x - h.x, t.z - h.z), d2 = V2(b.x - a.x, b.z - a.z), u = ((a.x - h.x) * d2.z - (a.z - h.z) * d2.x) / (d1.x * d2.z - d1.z * d2.x); N.X = V2(h.x + d1.x * u, h.z + d1.z * u); }
const LINKS = ["01", "12", "2X", "X3", "34", "45", "50", "H0", "H1", "H2", "H3", "H4", "H5", "HX", "XT"], next = {}; LINKS.forEach(([a, b]) => { (next[a] ??= []).push(b); (next[b] ??= []).push(a); });
const TRIES = ["TXH01H54H3X2HXT", "TXH105H43X2HXT", "TXH2105" + "43XT", "TX210543XT"];      // each one visits all six houses, and each is shorter than the last
const span = (a, b) => Math.hypot(N[a].x - N[b].x, N[a].z - N[b].z), length = (w) => [...w].reduce((n, c, i) => n + (i ? span(w[i - 1], c) : 0), 0);
function wander() {      // other real ways round: start at the bakery, visit every house, come back, never turn on the spot
  const out = new Set(); for (let n = 0; n < 30000 && out.size < 60; n++) { let w = "TX"; while (w.length < 20) { const a = w.at(-1), b = w.at(-2), o = next[a].filter((c) => c !== b && (c !== "T" || "012345".split("").every((h) => w.includes(h)))); if (!o.length) break; w += o[Math.floor(rnd() * o.length)]; if (w.at(-1) === "T") { out.add(w); break; } } }
  const L = [...out].sort((a, b) => length(a) - length(b)); return Array.from({ length: 16 }, (_, i) => L[Math.floor(i * (L.length - 1) / 15)]);
}
const way = (w, off) => shift(rounded([...w].map((k) => N[k])), off);

/* ---------- shaders for the three flat things that move: a drawn route, many faint routes, painted words ---------- */
const flat = (vert, frag, uniforms) => new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, vertexShader: vert, fragmentShader: frag });
const routeMat = (c) => flat("attribute float aL,aC;varying float l,x;void main(){l=aL;x=aC;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", "uniform vec3 c;uniform float a,b,o;varying float l,x;void main(){float w=fwidth(x)+.001,e=1.-smoothstep(1.-w*1.5,1.,abs(x)),k=1.-smoothstep(.62-w,.62+w,abs(x));float s=smoothstep(a-.12,a,l)*(1.-smoothstep(b-.12,b,l));gl_FragColor=vec4(mix(vec3(1.),c,k),e*s*o);\n#include <colorspace_fragment>\n}", { c: { value: C(c) }, a: { value: 0 }, b: { value: 0 }, o: { value: 1 } });
const cloudMat = () => flat("attribute float aL,aC,aI,aG;varying float l,x,i,g;void main(){l=aL;x=aC;i=aI;g=aG;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", "uniform vec3 c,d;uniform float t,on,f;varying float l,x,i,g;void main(){float e=1.-smoothstep(.55,1.,abs(x)),s=.5+.5*sin(l*.55-t*1.5+i*40.);float many=.3+.6*s,few=mix(.07+.08*s,.85+.15*s,g);gl_FragColor=vec4(mix(d,c,max(g*f,s*.5)),e*on*mix(many,few,f));\n#include <colorspace_fragment>\n}", { c: { value: C(0x9a5cff) }, d: { value: C(0xdccbff) }, t: { value: 0 }, on: { value: 0 }, f: { value: 0 } });
const wordMat = (map, c) => flat("varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", "uniform sampler2D m;uniform vec3 c;uniform float a,b;varying vec2 v;void main(){float k=v.x*.7+(1.-v.y)*.3;float s=(1.-smoothstep(a*1.15-.15,a*1.15,k))*b;float t=texture2D(m,v).a*s;if(t<.01)discard;gl_FragColor=vec4(c,t);\n#include <colorspace_fragment>\n}", { m: { value: map }, c: { value: C(c) }, a: { value: 0 }, b: { value: 1 } });
function paint(lines, em, color, align = "left") {      // words as a flat sheet; em is the letter size in world units
  const px = 112, lh = 1.12, cv = document.createElement("canvas"), g = cv.getContext("2d"), font = `600 ${px}px "Chakra Petch", Archivo, sans-serif`; g.font = font; const w = Math.max(...lines.map((l) => g.measureText(l).width)) + 24, rows = lines.reduce((n, l) => n + (l ? 1 : .5), 0), h = rows * lh * px + 24;
  cv.width = Math.ceil(w); cv.height = Math.ceil(h); g.font = font; g.textBaseline = "middle"; g.textAlign = align; g.fillStyle = "#fff"; let y = 12; for (const l of lines) { const k = l ? 1 : .5; g.fillText(l, align === "center" ? w / 2 : 12, y + k * lh * px / 2); y += k * lh * px; }
  const t = new THREE.CanvasTexture(cv); t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(w / px * em, h / px * em), wordMat(t, color)); m.userData = { w: w / px * em, h: h / px * em }; m.renderOrder = 5; return m;
}

/* ---------- build ---------- */
export async function buildTown({ ren, rest }) {
  try { await Promise.race([Promise.all([document.fonts.load('600 60px "Chakra Petch"')]), new Promise((r) => setTimeout(r, 2500))]); } catch { /* the fallback font is fine */ }
  const root = new THREE.Group(); root.position.y = F; root.visible = false;
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: .8, metalness: 0, toneMapped: false, envMapIntensity: .58, ...o }), vc = std({ vertexColors: true }), plain = std({}), gloss = std({ vertexColors: true, roughness: .34 });
  const add = (g, m, o = {}) => { const x = new THREE.Mesh(g, m); x.castShadow = o.cast ?? true; x.receiveShadow = o.get ?? true; x.position.set(o.x || 0, o.y || 0, o.z || 0); (o.in || root).add(x); return x; };
  const many = (g, m, n, cast = true) => { const x = new THREE.InstancedMesh(g, m, n); x.castShadow = cast; x.receiveShadow = cast; x.frustumCulled = false; root.add(x); return x; };
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P3 = new THREE.Vector3(), S3 = new THREE.Vector3(), set = (o, i, x, y, z, ry, sx, sy = sx, sz = sx) => o.setMatrixAt(i, M4.compose(P3.set(x, y, z), Q.setFromAxisAngle(UP, ry), S3.set(sx, sy, sz)));

  // ground: lawns, pavements, roads and dashes in one piece
  const ground = []; const links = LINKS.map(([a, b]) => [N[a], N[b]]);
  for (const [a, b, c] of [["H", "0", "1"], ["H", "1", "2"], ["H", "3", "4"], ["H", "4", "5"], ["H", "5", "0"]].map((t) => t.map((k) => N[k]))) { const m = V2((a.x + b.x + c.x) / 3, (a.z + b.z + c.z) / 3), sh = new THREE.Shape(), q = [a, b, c].map((p) => V2(m.x + (p.x - m.x) * .99, m.z + (p.z - m.z) * .99)); sh.moveTo(q[0].x, -q[0].z); sh.lineTo(q[1].x, -q[1].z); sh.lineTo(q[2].x, -q[2].z); const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); g.translate(0, .008, 0); ground.push(part(g, 0xbfe3a8)); }
  { const sh = new THREE.Shape(), q = [N.H, N[2], N[3]]; sh.moveTo(q[0].x, -q[0].z); sh.lineTo(q[1].x, -q[1].z); sh.lineTo(q[2].x, -q[2].z); const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); g.translate(0, .008, 0); ground.push(part(g, 0xbfe3a8)); }
  for (const [w, y, c] of [[1.16, .016, 0xe6e8ec], [.84, .026, 0x4a505b]]) { links.forEach((l) => ground.push(part(strip(l, w, y), c))); Object.values(N).forEach((p) => ground.push(part(disc(w / 2, y, p.x, p.z), c))); }
  links.forEach(([a, b]) => { const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.floor((L - 1.3) / .42); for (let i = 0; i < n; i++) { const u = (.65 + (i + .5) * (L - 1.3) / n) / L, h = .1 / L; ground.push(part(strip([V2(mix(a.x, b.x, u - h), mix(a.z, b.z, u - h)), V2(mix(a.x, b.x, u + h), mix(a.z, b.z, u + h))], .035, .034), 0xe9ebee)); } });
  const groundMat = std({ vertexColors: true, transparent: true, roughness: .95 }), floor = add(join(ground), groundMat, { cast: false }); floor.renderOrder = 1;
  await rest();

  // houses: walls, roofs, trim and windows are four draws for the whole town
  const gable = new THREE.Shape(); gable.moveTo(-.5, 0); gable.lineTo(.5, 0); gable.lineTo(.5, .62); gable.lineTo(0, 1.02); gable.lineTo(-.5, .62); const wallG = part(new THREE.ExtrudeGeometry(gable, { depth: .9, bevelEnabled: false }).translate(0, 0, -.45), 0xffffff);
  const slope = Math.atan2(.4, .5), roofG = join([-1, 1].map((k) => part(box(.76, .06, 1.08), 0xffffff, k * .285, .84, 0, 0, 0, -k * slope)));
  const trims = [part(box(.2, .36, .03), 0x6b4a36, 0, .18, .455), part(box(.26, .4, .02), 0xffffff, 0, .2, .452), part(box(.34, .04, .16), 0xd8dbe0, 0, .02, .53), part(ball(.016, 8, 6), 0xf2c14e, .06, .18, .48), part(box(.13, .36, .13), 0xb5654a, .26, .98, -.18), part(box(.17, .05, .17), 0xe9e4dc, .26, 1.17, -.18)], glass = [];
  const pane = (x, y, z, ry) => { const n = V2(Math.sin(ry), Math.cos(ry)); trims.push(part(box(.24, .24, .02), 0xffffff, x, y, z, 0, ry), part(box(.28, .035, .06), 0xffffff, x + n.x * .02, y - .13, z + n.z * .02, 0, ry), part(box(.2, .014, .03), 0xffffff, x + n.x * .004, y, z + n.z * .004, 0, ry), part(box(.014, .2, .03), 0xffffff, x + n.x * .004, y, z + n.z * .004, 0, ry)); glass.push(part(box(.19, .19, .026), 0xffffff, x + n.x * .002, y, z + n.z * .002, 0, ry)); };
  [[-.3, .36, .452, 0], [.3, .36, .452, 0], [-.25, .36, -.452, Math.PI], [.25, .36, -.452, Math.PI], [.502, .36, .2, Math.PI / 2], [.502, .36, -.2, Math.PI / 2], [-.502, .36, .2, -Math.PI / 2], [-.502, .36, -.2, -Math.PI / 2], [0, .74, .452, 0]].forEach((a) => pane(...a));
  const trimG = join(trims), glassG = join(glass), wallC = [0xfff6e6, 0xffe3cf, 0xe3eefb, 0xfdf0b8, 0xe6f3df, 0xf6e2ea], roofC = [0xd9735a, 0x5b7fa6, 0x4f9a8b, 0xe09a4a, 0x8b6fae, 0x6f7785];
  const H = [], clear = (x, z, d) => H.every((h) => Math.hypot(h.x - x, h.z - z) > d) && links.every(([a, b]) => { const L = (b.x - a.x) ** 2 + (b.z - a.z) ** 2, u = clamp(((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / L); return Math.hypot(x - a.x - (b.x - a.x) * u, z - a.z - (b.z - a.z) * u) > d * .92; }) && !(x > 1.2 && z > 3.6) && !(x > 4.4 && z > 3.3);
  const toward = (x, z, p) => Math.atan2(p.x - x, p.z - z);
  const guests = "012345".split("").map((k) => { const p = N[k], l = Math.hypot(p.x, p.z), x = p.x * (1 + 1.22 / l), z = p.z * (1 + 1.22 / l); return { x, z, ry: k === "3" ? Math.PI * .86 : k === "2" ? -Math.PI * .42 : toward(x, z, p) * (k === "0" ? 1 : .62), s: 1.08, guest: true }; }); H.push(...guests);
  const face = (x, z) => (z < -3.4 ? 0 : (rnd() - .5) * .9);
  for (let i = 0; i < 900 && H.length < 25; i++) { const x = (rnd() - .5) * 13, z = (rnd() - .5) * 13; if (Math.hypot(x, z) < 6.5 && clear(x, z, 1.02)) H.push({ x, z, ry: face(x, z), s: .74 + rnd() * .16 }); }
  const walls = many(wallG, plain, H.length), roofs = many(roofG, plain, H.length), trim = many(trimG, vc, H.length, false), panes = many(glassG, new THREE.MeshBasicMaterial({ toneMapped: false }), H.length, false); trim.receiveShadow = true;
  H.forEach((h, i) => { walls.setColorAt(i, C(wallC[(i * 5 + 1) % 6])); roofs.setColorAt(i, C(roofC[(i * 7 + (i >> 2)) % 6])); panes.setColorAt(i, C(0x8fa9c4)); });
  await rest();

  // trees, street lamps, and balloons at the six houses that are having a party
  const leafy = join([part(cyl(.035, .05, .34, 8), 0x8a6142, 0, .17, 0), part(new THREE.IcosahedronGeometry(.25, 2), 0x6fbf6a, 0, .52, 0), part(new THREE.IcosahedronGeometry(.18, 2), 0x83cc76, .14, .42, .08), part(new THREE.IcosahedronGeometry(.17, 2), 0x5fb060, -.13, .44, -.05)]), pine = join([part(cyl(.035, .045, .2, 8), 0x8a6142, 0, .1, 0), part(new THREE.ConeGeometry(.24, .4, 14), 0x3f9d6b, 0, .36, 0), part(new THREE.ConeGeometry(.19, .34, 14), 0x4bab77, 0, .56, 0), part(new THREE.ConeGeometry(.13, .28, 14), 0x5bb985, 0, .74, 0)]), lampG = join([part(cyl(.014, .022, .72, 8), 0x3b4048, 0, .36, 0), part(box(.16, .014, .02), 0x3b4048, .07, .72, 0), part(ball(.045, 12, 8), 0xffe7a8, .14, .69, 0)]);
  const T = []; for (let i = 0; i < 3000 && T.length < 78; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 7.4, x = Math.cos(a) * r, z = Math.sin(a) * r; if (clear(x, z, .72) && T.every((t) => Math.hypot(t.x - x, t.z - z) > .42)) T.push({ x, z, s: .7 + rnd() * .55, ry: rnd() * 6 }); }
  T.push({ x: 9.05, z: 4.5, s: 1.1, ry: 1 }, { x: 10.1, z: 4.0, s: 1.3, ry: 2 }, { x: 5.75, z: 3.5, s: .7, ry: 2 }, { x: 11.2, z: 4.6, s: 1.05, ry: 4 }, { x: 1.7, z: 5.3, s: .9, ry: 4 });
  const T1 = T.filter((_, i) => i % 3), T2 = T.filter((_, i) => i % 3 === 0), trees = [many(leafy, vc, T1.length), many(pine, vc, T2.length)], lampAt = links.filter((_, i) => i % 2 === 0 && i < 13).map(([a, b]) => { const l = Math.hypot(b.x - a.x, b.z - a.z); return [mix(a.x, b.x, .5) + (b.z - a.z) / l * .54, mix(a.z, b.z, .5) - (b.x - a.x) / l * .54, Math.atan2(b.x - a.x, b.z - a.z) + Math.PI]; }), lamps = many(lampG, vc, lampAt.length);
  const bg = ball(.13, 20, 16); bg.scale(1, 1.16, 1); const balloons = many(bg, std({ roughness: .3 }), 24), strings = many(cyl(.005, .005, 1, 5).translate(0, -.5, 0), std({ color: 0x9aa0aa }), 24, false), BC = [0xff6f91, 0xffb703, 0x3fa7ff, 0x8f6bff]; const B = []; guests.forEach((h, i) => { for (let j = 0; j < 4; j++) { B.push({ h, j, ph: i * 1.7 + j * 2.1 }); balloons.setColorAt(i * 4 + j, C(BC[j])); } });
  await rest();

  // the bakery: awning, window full of cakes, and a cake on the roof so nobody needs a sign to know what it is
  const cake = (k = 1, y0 = 0) => { const L = [part(cyl(.46 * k, .46 * k, .3 * k, 32), 0xffd1dc, 0, y0 + .15 * k, 0), part(cyl(.475 * k, .475 * k, .05 * k, 32), 0xfffaf2, 0, y0 + .3 * k, 0), part(cyl(.31 * k, .31 * k, .26 * k, 32), 0xffe9b8, 0, y0 + .45 * k, 0), part(cyl(.325 * k, .325 * k, .05 * k, 32), 0xfffaf2, 0, y0 + .58 * k, 0)]; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; L.push(part(ball(.05 * k, 10, 8), 0xe8476a, Math.cos(a) * .39 * k, y0 + .35 * k, Math.sin(a) * .39 * k)); } for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283; L.push(part(cyl(.018 * k, .018 * k, .2 * k, 8), [0x3fa7ff, 0x8f6bff, 0xffb703][i], Math.cos(a) * .14 * k, y0 + .69 * k, Math.sin(a) * .14 * k), part(ball(.03 * k, 8, 6), 0xffa62b, Math.cos(a) * .14 * k, y0 + .82 * k, Math.sin(a) * .14 * k)); } return L; };
  const shop = new THREE.Group(); shop.position.set(7.05, 0, 4.35); root.add(shop); const W = 2.5, sb = [part(rb(W, 1.35, 1.5, .05), 0xfff1df, 0, .675, 0), part(rb(W + .16, .12, 1.66, .04), 0xf0896b, 0, 1.38, 0), part(box(1.32, .74, .04), 0xffffff, -.42, .56, .752), part(box(.5, .96, .04), 0xffffff, .82, .48, .752), part(box(.4, .86, .05), 0x9b5f41, .82, .45, .756), part(box(.24, .36, .06), 0xffe3a3, .82, .62, .76), part(ball(.025, 8, 6), 0xf2c14e, .69, .42, .8), part(box(W, .12, .06), 0xe7d3bd, 0, .06, .76), part(box(1.4, .05, .22), 0xc98c62, -.42, .2, .83), part(box(.7, .04, .24), 0xd8dbe0, .82, .02, .88), part(box(.5, .4, .03), 0xffffff, 1.252, .75, 0, 0, Math.PI / 2), part(box(.42, .32, .04), 0xffe3a3, 1.254, .75, 0, 0, Math.PI / 2)];
  for (let i = 0; i < 10; i++) sb.push(part(box(.252, .035, .62), i % 2 ? 0xffffff : 0xf0896b, -1.134 + i * .252, 1.13, 1.0, .5), part(box(.252, .11, .02), i % 2 ? 0xffffff : 0xf0896b, -1.134 + i * .252, .945, 1.27)); shop.add(add(join(sb), vc)); add(part(box(1.22, .64, .05), 0xffe3a3, -.42, .56, .754), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), { in: shop, cast: false });
  const small = join([...cake(.32)]); add(join([at(small, -.82, .22, .84), at(small, -.42, .22, .84), at(small, -.02, .22, .84)]), gloss, { in: shop }); add(join(cake(1.05, 1.44)), gloss, { in: shop }); add(join([part(box(.5, .34, .5), 0xffdbe4, 1.55, .17, .5), part(box(.52, .345, .07), 0xf2668b, 1.55, .172, .5), part(box(.42, .28, .42), 0xffdbe4, 1.55, .48, .5), part(box(.44, .285, .07), 0xf2668b, 1.55, .482, .5)]), vc, { in: shop });

  // the van, with a cake on its roof
  const vb = [part(rb(.52, .5, .82, .07), 0xffc845, 0, .4, -.14), part(rb(.5, .3, .42, .07), 0xffc845, 0, .29, .42), part(box(.44, .17, .03), 0x2c3644, 0, .5, .275, -.5), part(box(.528, .1, .8), 0xffffff, 0, .3, -.14), part(box(.02, .14, .2), 0x2c3644, .25, .47, .15), part(box(.02, .14, .2), 0x2c3644, -.25, .47, .15), part(box(.42, .36, .02), 0xf0b52e, 0, .42, -.555), part(box(.012, .36, .024), 0x9aa3b0, 0, .42, -.56), part(box(.5, .05, .04), 0x3b4048, 0, .16, .63), part(box(.5, .05, .04), 0x3b4048, 0, .16, -.56), part(ball(.04, 10, 8), 0xffefb0, .17, .27, .625), part(ball(.04, 10, 8), 0xffefb0, -.17, .27, .625), part(box(.07, .05, .02), 0xf28a5b, .2, .27, -.56), part(box(.07, .05, .02), 0xf28a5b, -.2, .27, -.56)]; for (const [x, z] of [[.24, .36], [-.24, .36], [.24, -.32], [-.24, -.32]]) vb.push(part(cyl(.1, .1, .08, 20), 0x262a31, x, .1, z, 0, 0, Math.PI / 2), part(cyl(.05, .05, .09, 14), 0xc9ced6, x, .1, z, 0, 0, Math.PI / 2)); cake(.42).forEach((g) => vb.push(g.translate(0, .64, -.14))); const van = add(join(vb), gloss);
  await rest();

  // three robots, each with one job, and the person who runs the bakery
  const bot = [part(rb(.36, .36, .3, .09), 0xffffff, 0, .36, 0), part(box(.364, .06, .304), 0x12b57d, 0, .28, 0), part(rb(.34, .25, .28, .1), 0xffffff, 0, .7, 0), part(rb(.27, .14, .05, .024), 0x1d2530, 0, .7, .13), part(ball(.026, 10, 8), 0x5df2bd, .06, .705, .156), part(ball(.026, 10, 8), 0x5df2bd, -.06, .705, .156), part(cyl(.05, .05, .06, 12), 0xaab1bc, 0, .56, 0), part(cyl(.01, .01, .1, 6), 0xaab1bc, 0, .87, 0), part(ball(.03, 10, 8), 0x12b57d, 0, .93, 0), part(rb(.3, .12, .3, .05), 0x3b4450, 0, .1, 0)]; for (const k of [-1, 1]) bot.push(part(cyl(.085, .085, .06, 16), 0x262a31, k * .15, .085, 0, 0, 0, Math.PI / 2), part(ball(.05, 12, 8), 0x12b57d, k * .2, .46, 0), part(cyl(.026, .026, .24, 8), 0xaab1bc, k * .2, .41, .11, Math.PI / 2 - .35), part(ball(.042, 10, 8), 0xffffff, k * .2, .37, .23)); const botG = join(bot), bots = [0, 1, 2].map(() => add(botG, gloss)), BS = 1.15; bots.forEach((b) => b.scale.setScalar(BS));
  const pic = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const mapT = pic(384, 320, (g) => { g.fillStyle = "#fff"; g.fillRect(0, 0, 384, 320); const p = (k) => [184 + N[k].x * 25, 148 + N[k].z * 25]; g.lineJoin = g.lineCap = "round"; const line = (w, c, l) => { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); [...w].forEach((k, i) => g[i ? "lineTo" : "moveTo"](...p(k))); g.stroke(); }; LINKS.forEach((l) => line(l, "#cfd4db", 14)); line(TRIES[3], "#2f6bff", 13); "012345".split("").forEach((k) => { g.fillStyle = "#ffb703"; g.beginPath(); g.arc(...p(k), 15, 0, 7); g.fill(); }); g.fillStyle = "#f0896b"; g.beginPath(); g.arc(...p("T"), 19, 0, 7); g.fill(); });
  const easel = new THREE.Group(); root.add(easel); add(join([part(rb(1.12, .94, .05, .02), 0x9b6b48, 0, .92, 0), part(cyl(.022, .022, 1.3, 8), 0x7d5438, -.4, .6, -.08, .12), part(cyl(.022, .022, 1.3, 8), 0x7d5438, .4, .6, -.08, .12), part(cyl(.022, .022, 1.3, 8), 0x7d5438, 0, .6, -.22, -.2)]), vc, { in: easel }); add(new THREE.PlaneGeometry(1.02, .85), new THREE.MeshBasicMaterial({ map: mapT, toneMapped: false }), { in: easel, y: .92, z: .03, cast: false });
  const carry = add(join([part(box(.34, .24, .34), 0xffdbe4, 0, 0, 0), part(box(.35, .245, .06), 0xf2668b), part(box(.06, .245, .35), 0xf2668b), part(ball(.045, 10, 8), 0xf2668b, 0, .14, 0)]), vc);
  const list = new THREE.Group(); root.add(list); add(join([part(rb(.62, .8, .04, .02), 0x9b6b48, 0, 0, 0), part(box(.54, .68, .01), 0xffffff, 0, -.02, .022), part(rb(.2, .08, .05, .02), 0xaab1bc, 0, .38, .02), ...[0, 1, 2].flatMap((i) => [part(box(.27, .035, .01), 0xaeb5bf, .09, .2 - i * .21, .03), part(box(.11, .11, .008), 0xe4e8ed, -.16, .2 - i * .21, .028)])]), vc, { in: list }); const tickG = join([part(box(.05, .1, .015), 0x0fae78, -.045, -.018, 0, 0, 0, .75), part(box(.05, .2, .015), 0x0fae78, .045, .022, 0, 0, 0, -.62)]), ticks = [0, 1, 2].map((i) => add(tickG, vc, { in: list, x: -.15, y: .21 - i * .21, z: .045, cast: false }));
  const person = new THREE.Group(); root.add(person); const skin = 0xc98d63; add(join([part(cyl(.055, .06, .34, 12), 0x3d4a63, -.075, .17, 0), part(cyl(.055, .06, .34, 12), 0x3d4a63, .075, .17, 0), part(rb(.13, .07, .2, .03), 0x262a31, -.075, .035, .03), part(rb(.13, .07, .2, .03), 0x262a31, .075, .035, .03), part(new THREE.CapsuleGeometry(.165, .24, 8, 20), 0x5f9fe0, 0, .54, 0), part(new THREE.CylinderGeometry(.174, .186, .4, 24, 1, true, -1.15, 2.3), 0xffffff, 0, .47, 0), part(ball(.135, 24, 18), skin, 0, .93, 0), part(ball(.142, 20, 14), 0x4a3426, 0, .955, -.025), part(ball(.12, 20, 14), skin, 0, .915, .035), part(ball(.015, 8, 6), 0x262a31, .045, .935, .148), part(ball(.015, 8, 6), 0x262a31, -.045, .935, .148), part(cyl(.13, .125, .12, 20), 0xffffff, 0, 1.08, -.01), part(ball(.165, 20, 14).scale(1, .62, 1), 0xffffff, 0, 1.17, -.01), part(new THREE.CapsuleGeometry(.045, .26, 6, 12), 0x5f9fe0, -.2, .53, .03, -.2, 0, -.14), part(ball(.05, 10, 8), skin, -.225, .36, .07)]), vc, { in: person }); const arm = add(join([part(new THREE.CapsuleGeometry(.045, .26, 6, 12), 0x5f9fe0, 0, 0, .16, Math.PI / 2), part(ball(.05, 10, 8), skin, 0, 0, .36), part(cyl(.016, .016, .1, 8), skin, 0, .01, .43, Math.PI / 2)]), vc, { in: person, x: .19, y: .66 }); person.scale.setScalar(1.28);
  const pad1 = new THREE.Group(); root.add(pad1); add(join([part(rb(.86, .66, .06, .03), 0x262a31, 0, 1.05, 0), part(cyl(.03, .03, .8, 10), 0x7a818c, 0, .4, -.04), part(cyl(.2, .22, .04, 24), 0x7a818c, 0, .02, -.04)]), gloss, { in: pad1 }); add(new THREE.PlaneGeometry(.78, .58), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), { in: pad1, y: 1.05, z: .034, cast: false }); add(new THREE.PlaneGeometry(.46, .383), new THREE.MeshBasicMaterial({ map: mapT, toneMapped: false }), { in: pad1, x: -.15, y: 1.05, z: .038, cast: false }); const yes = new THREE.Group(); yes.position.set(.22, 1.05, .05); pad1.add(yes); const yesM = new THREE.MeshBasicMaterial({ color: 0xb9c2cd, toneMapped: false }); add(new THREE.CircleGeometry(.215, 40), yesM, { in: yes, cast: false }); add(join([part(box(.055, .14, .01), 0xffffff, -.07, -.03, .01, 0, 0, .75), part(box(.055, .26, .01), 0xffffff, .045, .012, .01, 0, 0, -.62)]), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), { in: yes, cast: false }); const ring = add(new THREE.RingGeometry(.2, .225, 48), new THREE.MeshBasicMaterial({ color: 0x0fae78, transparent: true, toneMapped: false }), { in: pad1, x: .22, y: 1.05, z: .045, cast: false });
  await rest();

  // routes
  const PX = N.T.x - .62, PZ = N.T.z - .62, LANE = .17, tries = TRIES.map((w) => { const g = strip(way(w, LANE), .27, .06), m = add(g, routeMat(0x2f6bff), { cast: false, get: false }); m.renderOrder = 3; return { m, L: g.userData.len, u: m.material.uniforms }; }), best = tries[3], bestG = best.m.geometry.userData;
  const all = wander(), cloud = add(join(all.map((w, i) => strip(way(w, (i % 8 - 3.5) * .105), i < 4 ? .13 : .085, .12 + (i * 5 % 16) * .018, { aI: i / 16, aG: i < 4 ? 1 : 0 }))), cloudMat(), { cast: false, get: false }); cloud.renderOrder = 4; cloud.frustumCulled = false;
  const along = (d, o) => { const { cum, pts } = bestG; let i = 1; while (i < cum.length - 1 && cum[i] < d) i++; const u = clamp((d - cum[i - 1]) / (cum[i] - cum[i - 1])); o.x = mix(pts[i - 1].x, pts[i].x, u); o.z = mix(pts[i - 1].z, pts[i].z, u); return o; }, A = {}, Z = {};
  const arrive = guests.map((h) => { let b = 0, m = 9; bestG.pts.forEach((p, i) => { const d = Math.hypot(p.x - h.x, p.z - h.z); if (d < m) { m = d; b = bestG.cum[i]; } }); return b / best.L; });
  const glowT = pic(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(255,196,84,.75)"); r.addColorStop(1, "rgba(255,196,84,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }), glows = guests.map((h) => { const m = add(pad(2.5, 2.5, 0, 0, 0), new THREE.MeshBasicMaterial({ map: glowT, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }), { x: h.x * 1.06, y: .012, z: h.z * 1.06, cast: false, get: false }); m.renderOrder = 0; return m; });

  /* the front street and the words depend on the shape of the screen */
  let shape = null, words = {}, front = null; const signs = {};
  const frontMat = std({ vertexColors: true, transparent: true, roughness: .95 });
  function lay(tall) {
    if (shape === tall) return; shape = tall; for (const w of Object.values(words)) { w.geometry.dispose(); w.material.uniforms.m.value.dispose(); w.material.dispose(); w.removeFromParent(); } for (const s of Object.values(signs)) s.g.removeFromParent(); if (front) { front.geometry.dispose(); front.removeFromParent(); } words = {};
    const L = tall ? "tall" : "wide", road = [];
    if (tall) { road.push(part(pad(8.9, 6.4, .012, 5.2, 9.3), 0xe6e8ec), part(pad(8.2, 6.4, .02, 5.2, 9.3), 0x434954)); for (const k of [-1, 1]) road.push(part(pad(.07, 6.4, .028, 5.2 + k * 3.85, 9.3), 0xe9ebee)); }
    else { road.push(part(pad(34, 3.3, .012, 8, 7.75), 0xe6e8ec), part(pad(34, 2.7, .02, 8, 7.75), 0x434954)); for (const k of [-1, 1]) road.push(part(pad(34, .05, .028, 8, 7.75 + k * 1.2), 0xe9ebee)); }
    road.push(part(pad(6.6, 1.35, .014, 6.4, 5.65), 0xeceef1)); front = add(join(road), frontMat, { cast: false }); front.renderOrder = 1;
    const lay1 = (n, em, c, x, z, y = .05) => { const m = paint(WORDS[n][L], em, c); m.rotation.x = -Math.PI / 2; m.position.set(x + m.userData.w / 2, y, z); root.add(m); words[n] = m; return m; }, mid = (n, em, c, x, z) => { const m = lay1(n, em, c, 0, z); m.position.x = x; };
    if (tall) { mid("job", .92, 0xffffff, 5.2, 9.35); mid("many", 1.12, 0x1f4fd6, .7, 10.4); mid("maybe", 1.02, 0x6a35e0, .7, 11.5); mid("done", 1.18, 0x0b0b0c, .5, 10); }
    else { lay1("job", .9, 0xffffff, -1.7, 7.75); lay1("many", .76, 0x1f4fd6, -14.8, -.2); lay1("maybe", .74, 0x6a35e0, 7.7, -1.6); lay1("done", .88, 0x0b0b0c, -14.7, -.2); }
    for (const [n, x, z, em, y] of tall ? [["steps", 4.3, 5.75, .72, 2.55], ["yes", 8.75, 5.6, .64, 2.75]] : [["steps", 3.15, 5.6, .56, 2.35], ["yes", 10.3, 5.6, .62, 2.2]]) {
      const m = paint(WORDS[n][L], em, 0x0b0b0c, "center"), { w, h } = m.userData, g = new THREE.Group(), bw = w + .3, bh = h + .2; add(join([part(rb(bw + .1, bh + .1, .1, .04), n === "yes" ? 0x0fae78 : 0x0fae78, 0, y, 0), part(rb(bw, bh, .12, .03), 0xffffff, 0, y, .012), part(cyl(.045, .045, y, 10), 0x3b4048, -bw * .3, y / 2, -.03), part(cyl(.045, .045, y, 10), 0x3b4048, bw * .3, y / 2, -.03)]), vc, { in: g }); m.position.set(0, y, .08); m.material.uniforms.a.value = 1; g.add(m); g.position.set(x, 0, z); root.add(g); signs[n] = { g, m }; words[n] = m; }
    Object.values(words).forEach((w) => ren.initTexture(w.material.uniforms.m.value));
  }
  lay(innerWidth / innerHeight < .86);

  /* ---------- one frame ---------- */
  let grown = -1, lit = "", clock = 0, was = 0; const warm = C(0xffc94d), cool = C(0x8fa9c4), col = C(0);
  const DRAW = .85, HOLD = .3, RUB = .32, LAST = 2.2, LOOP = 3 * (DRAW + HOLD + RUB) + DRAW + LAST + RUB;
  function update(s, t, dt, tall, bare) {
    lay(tall); root.visible = s > .12 && s < 9.85; if (!root.visible) { was = s; return; }
    const land = seg(s, .55, .95) * (1 - seg(s, 9.3, 9.75)); groundMat.opacity = land; frontMat.opacity = Math.max(win(s, 1.1, 1.4, 2.35, 2.6), win(s, 5.75, 6.15, 8.0, 8.3)); front.visible = frontMat.opacity > .003; floor.visible = land > .003;
    const g = s < 5 ? clamp((s - .7) / .75) : 1 - clamp((s - 9.05) / .6);
    if (Math.abs(g - grown) > .0004) { grown = g; const wide = (k) => Math.max(.0001, Math.min(1, k * 4) * (.6 + .4 * k)), pop = (d) => { const u = clamp(g * 1.6 - d * .6); return Math.max(.0001, 1 - (1 - u) ** 3); }; H.forEach((h, i) => { const k = pop((h.x + 7) / 14); [walls, roofs, trim, panes].forEach((o) => set(o, i, h.x, .01, h.z, h.ry, h.s * wide(k), h.s * k, h.s * wide(k))); }); [walls, roofs, trim, panes].forEach((o) => (o.instanceMatrix.needsUpdate = true)); [T1, T2].forEach((L, n) => { L.forEach((q, i) => { const k = pop((q.x + 7) / 15); set(trees[n], i, q.x, 0, q.z, q.ry, q.s * (k < .12 ? .0001 : k)); }); trees[n].instanceMatrix.needsUpdate = true; }); lampAt.forEach((q, i) => { const k = pop((q[0] + 7) / 14); set(lamps, i, q[0], .01, q[1], q[2], k); }); lamps.instanceMatrix.needsUpdate = true; const k = pop(.9); shop.scale.setScalar(k); shop.visible = k > .01; for (const o of [walls, roofs, trim, panes, ...trees, lamps, balloons, strings]) o.visible = g > .001; }
    if (g > .001) { B.forEach((b, i) => { const k = clamp(g * 1.6 - .5), a = b.j / 4 * 6.283 + .6, sw = Math.sin(t * .9 + b.ph) * .05, bx = b.h.x + .62 + Math.cos(a) * .17 + sw, bz = b.h.z + .5 + Math.sin(a) * .15, by = (1.55 + (b.j % 2) * .2 + Math.sin(t * 1.2 + b.ph) * .035) * k; set(balloons, i, bx, by, bz, 0, 1.15 * k); set(strings, i, bx, by - .14, bz, 0, 1, Math.max(.001, (by - .3)), 1); }); balloons.instanceMatrix.needsUpdate = strings.instanceMatrix.needsUpdate = true; }

    // words: one at a time
    const show = { job: win(s, 1.15, 1.6, 2.3, 2.5), many: win(s, 2.65, 3.05, 4.0, 4.2), maybe: win(s, 4.4, 4.8, 5.65, 5.85), steps: win(s, 5.95, 6.25, 6.85, 7.0), yes: win(s, 7.02, 7.3, 7.9, 8.05), done: win(s, 8.25, 8.65, 9.6, 9.8) };
    for (const n in words) { const v = bare ? 0 : show[n], w = words[n], u = w.material.uniforms; if (signs[n]) { const k = 1 - (1 - v) ** 3; signs[n].g.visible = v > .004; signs[n].g.scale.set(1, Math.max(.001, k), 1); } else { w.visible = v > .004; const leaving = s > 5 ? s > ({ maybe: 5.2, done: 9.2 }[n] ?? 99) : s > ({ job: 2, many: 3.6 }[n] ?? 99); u.a.value = leaving ? 1 : v; u.b.value = leaving ? v : 1; } }

    // ordinary computers: one try after another, each shorter
    if (s > 2.55 && s < 4.25) { if (was <= 2.55 || was >= 4.25) clock = 0; clock += dt; } const on2 = win(s, 2.55, 2.8, 4.0, 4.25), c = clock % LOOP; let at0 = 0;
    tries.forEach((r, i) => { const last = i === 3, hold = last ? LAST : HOLD, e = c - at0; at0 += DRAW + hold + RUB; let a = 0, b = 0, o = 0; if (on2 > .003 && e > 0 && e < DRAW + hold + RUB) { b = seg(e, 0, DRAW) * (r.L + .15); a = seg(e, DRAW + hold, DRAW + hold + RUB) * (r.L + .15); o = on2; } if (last && s >= 4) { a = 0; b = r.L + .15; o = Math.max(o * (b > 0), seg(s, 4.0, 4.2)) * (1 - seg(s, 9.15, 9.4)); } r.u.a.value = a; r.u.b.value = b; r.u.o.value = o; r.m.visible = o > .003 && b > a; });

    // quantum computers: many faint routes together; better ones brighten, none is announced as the answer
    const q = cloud.material.uniforms; q.on.value = win(s, 4.25, 4.6, 5.6, 5.9); q.f.value = seg(s, 4.85, 5.35); q.t.value = t; cloud.visible = q.on.value > .003;

    // the van
    const d = seg(s, 8.15, 9.05) * best.L; along(d, A); along(Math.min(best.L, d + .22), Z); if (d > best.L - .24) { along(best.L - .24, Z); [Z.x, Z.z] = [2 * A.x - Z.x, 2 * A.z - Z.z]; } if (d < .01) { van.position.set(PX, .02, PZ); van.rotation.y = -Math.PI * .75; } else { van.position.set(A.x, .02, A.z); van.rotation.y = Math.atan2(Z.x - A.x, Z.z - A.z); } if (d < 1.6 && d >= .01) { const k = seg(d, .2, 1.6); van.position.x = mix(PX, A.x, k); van.position.z = mix(PZ, A.z, k); } van.position.y += Math.abs(Math.sin(d * 9)) * .008; const vk = Math.min(seg(s, 1.0, 1.4), 1 - seg(s, 9.1, 9.4)); van.scale.setScalar(Math.max(.001, vk * 1.12)); van.visible = vk > .01;
    const L = arrive.map((a) => seg(d / best.L, a - .015, a + .03) * (1 - seg(s, 9.1, 9.4))), key = L.map((x) => x.toFixed(2)).join(); if (key !== lit) { lit = key; H.forEach((h, i) => { panes.setColorAt(i, col.copy(cool).lerp(warm, i < 6 ? L[i] : 0)); }); panes.instanceColor.needsUpdate = true; } glows.forEach((o, i) => { o.material.opacity = L[i] * .9; o.visible = L[i] > .01; });

    // AI agents: one plans, one loads, one checks; then the owner taps yes
    const crew = win(s, 5.75, 6.15, 8.0, 8.2), show4 = crew > .004; [easel, carry, list, person, pad1, ...bots].forEach((o) => (o.visible = show4)); if (show4) {
      const e = 1 - (1 - crew) ** 3, px = tall ? 1.85 : 1.5, cx = tall ? 4.2 : 3.45; easel.position.set(px + .85, 0, 6.5); easel.rotation.y = -.12; easel.scale.setScalar(e); bots[0].position.set(px, 0, 7.0); bots[0].rotation.y = .72 + Math.sin(t * 1.1) * .1; bots[0].position.y = Math.abs(Math.sin(t * 1.6)) * .015;
      const go = (s - 6.0) * 1.25 + (Math.sin(t * .7) * .5 + .5) * .16, u = seg(go, .05, .8), dx = 7.6, dz = 5.75, ex = 5.2, ez = 5.5; bots[1].position.set(mix(dx, ex, u), Math.abs(Math.sin(u * 24)) * .02, mix(dz, ez, u)); bots[1].rotation.y = mix(-1.1, -1.5, seg(u, .8, 1)); const a = bots[1].rotation.y; carry.position.set(bots[1].position.x + Math.sin(a) * .42, .5, bots[1].position.z + Math.cos(a) * .42); carry.scale.setScalar(e * 1.05); carry.rotation.y = a;
      bots[2].position.set(cx, Math.abs(Math.sin(t * 1.3 + 1)) * .012, 6.75); bots[2].rotation.y = .3 + Math.sin(t * .8 + 2) * .06; list.position.set(cx + .52, .62, 7.0); list.rotation.set(-.12, -.1, 0); list.scale.setScalar(e); ticks.forEach((k, i) => k.scale.setScalar(Math.max(.001, seg(s, 6.2 + i * .14, 6.32 + i * .14)))); bots.forEach((b) => b.scale.setScalar(Math.max(.001, e * BS)));
      const own = win(s, 6.8, 7.1, 8.0, 8.2), oe = 1 - (1 - own) ** 3; person.visible = pad1.visible = own > .004; const tap = win(s, 7.2, 7.4, 7.46, 7.6), ok = seg(s, 7.38, 7.46), ppx = tall ? 7.75 : 8.9; person.position.set(ppx, 0, 6.4); person.rotation.y = 1.15; person.scale.setScalar(Math.max(.001, 1.28 * oe)); arm.position.z = -.02 + tap * .1; arm.rotation.x = -.38 - .12 * tap; pad1.position.set(ppx + 1.02, 0, 6.7); pad1.rotation.y = -.3; pad1.scale.setScalar(Math.max(.001, oe * 1.12)); yes.scale.setScalar(.72 * (1 - tap * .12 + ok * .08)); yesM.color.copy(col.setHex(0xb9c2cd).lerp(warm.clone().setHex(0x0fae78), ok)); const rp = seg(s, 7.42, 7.7); ring.scale.setScalar(.72 + rp * .5); ring.material.opacity = rp > 0 ? 1 - rp : 0; }
    was = s;
  }
  root.traverse((o) => { if (o.material?.map) ren.initTexture(o.material.map); });
  return { root, update, sun: 10.5 };
}
