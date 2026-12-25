// The assistant in real time. The model is built in Blender (figure.glb); this file lights it and moves it.
// pose(t) is a pure function of time and of what it was told to say, do or look at, so a page and a film show the same thing.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
export { THREE };
export const RED = 0xd51e29;
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k;
const jerk = (x) => { x = cl(x); return x * x * x * (x * (x * 6 - 15) + 10); };      // how a real arm speeds up and slows down
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (t, k) => { const i = Math.floor(t), f = jerk(t - i); return mix(hash(i + k * 57), hash(i + 1 + k * 57), f) * 2 - 1; };

export function studio(renderer) {
  const s = new THREE.Scene(); s.background = new THREE.Color(0);
  const box = (w, h, x, y, z, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  box(3.2, 7, -7, 3, 3.5, 5); box(1.1, 8, 7.5, 1, 1.5, 11); box(1, 8, 6, 2, -6, 9); box(6, 2.2, 0, 8, 1, 3.2); box(1.2, 7, -7, 1, -5, 7); box(9, 2, 0, -7, 4, .35);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, .025).texture; p.dispose(); return t;
}

/* ---------- speech: letters and their times become mouth shapes ---------- */
const V = { a: [.80, 0, .25], e: [.46, 0, .60], i: [.30, 0, .75], y: [.26, 0, .75], o: [.58, .85, 0], u: [.24, 1, 0], w: [.16, 1, 0], q: [.2, .9, 0], r: [.24, .45, 0], l: [.30, 0, .20], n: [.18, 0, .25], t: [.15, 0, .30], d: [.17, 0, .30],
  s: [.10, 0, .50], z: [.10, 0, .50], x: [.12, 0, .45], c: [.16, 0, .35], j: [.16, .45, 0], g: [.26, 0, .20], k: [.26, 0, .20], h: [.38, 0, .10], m: [0, 0, 0, 1], b: [0, 0, 0, 1], p: [0, 0, 0, 1], f: [.10, 0, .1, 0, 1], v: [.10, 0, .1, 0, 1] };
/** Letter times in ElevenLabs' own format. Without a recording, a plain estimate of the same shape. */
export function estimate(text) {
  let t = 0; const a = [], b = [], c = [...text]; for (const ch of c) { a.push(t); t += /[.?!]/.test(ch) ? .42 : /[,;:]/.test(ch) ? .24 : ch === " " ? .055 : .066; b.push(t); }
  return { characters: c, character_start_times_seconds: a, character_end_times_seconds: b };
}
export function speech(al) {
  const c = al.characters.map((x) => x.toLowerCase()), s = al.character_start_times_seconds, e = al.character_end_times_seconds, end = e.at(-1), FPS = 60, n = Math.ceil((end + .5) * FPS), K = Array.from({ length: n }, () => new Float32Array(6)), ev = [];
  c.forEach((ch, i) => {
    let v = V[ch]; const word = /[a-z]/.test(ch); if (!word || !v) return;
    if (ch === "e" && c[i - 1] !== " " && !/[a-z]/.test(c[i + 1] || " ") && /[a-z]/.test(c[i - 2] || " ")) return;      // silent final e
    if (ch === c[i - 1] && v[3]) return; if (ch === "h" && "tsc".includes(c[i - 1])) v = c[i - 1] === "t" ? [.18, 0, .1, 0, .5] : [.18, .6, 0];
    ev.push([(s[i] + e[i]) / 2, Math.max(.045, (e[i] - s[i]) * .75), v]);
  });
  for (let k = 0; k < n; k++) { const t = k / FPS + .035, o = K[k]; let w = .22;      // the mouth starts a sound slightly before it is heard
    for (const [m, d, v] of ev) { const u = (t - m) / d; if (u > 3 || u < -3) continue; const g = Math.exp(-u * u) * (v[3] ? 2.6 : 1); w += g; for (let j = 0; j < 5; j++) o[j] += g * (v[j] || 0); }
    for (let j = 0; j < 5; j++) o[j] /= w; o[5] = cl((w - .22) * 1.2); }
  const words = []; c.forEach((ch, i) => { if (/[a-z]/.test(ch) && !/[a-z']/.test(c[i - 1] || " ")) words.push(s[i]); });
  const stops = []; c.forEach((ch, i) => { if (/[.?!]/.test(ch)) stops.push(s[i]); });
  return { end, words, stops, at(t) { const x = t * FPS, i = Math.floor(x); if (i < 0 || i >= n - 1) return new Float32Array(6); const f = x - i; return K[i].map((q, j) => mix(q, K[i + 1][j], f)); } };
}

/* ---------- poses for one arm: shoulder x y z, elbow, forearm twist, wrist x z, finger curls (index..little), thumb, finger spread ---------- */
const P = {
  rest:  [.05, 0, .13, -.24, 0, 0, 0, .30, .36, .42, .48, .25, 0],
  ready: [-.10, -.30, .16, -1.25, .35, 0, 0, .35, .42, .50, .56, .3, .02],
  offer: [-.42, .25, .30, -1.18, -1.35, -.05, -.18, .16, .18, .24, .32, .05, .07],
  stop:  [-1.05, 0, .16, -1.30, 1.45, 0, .30, .04, .02, .03, .06, .15, .08],
  point: [-1.00, .10, .30, -.55, .15, 0, 0, .03, 1.35, 1.45, 1.5, .8, 0],
  chin:  [-.62, -.62, .10, -2.12, .55, 0, .18, .25, 1.05, 1.2, 1.3, .25, 0],
  heart: [-.35, -.95, .22, -1.72, .15, 0, -.18, .22, .24, .28, .34, .15, .02],
  wave:  [-.55, .30, .62, -2.10, 1.45, 0, 0, .06, .05, .07, .10, .1, .09],
};
/** figure.bin is figure.glb, rounded, regrouped and gzipped by pack.py. This puts it back. */
async function unpack(url) {
  const r = await fetch(url); if (!r.ok) throw new Error("model " + r.status); const u = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  const n = new DataView(u.buffer).getUint32(0, true), planes = JSON.parse(new TextDecoder().decode(u.subarray(4, 4 + n))), b = u.slice(4 + n);
  for (const [o, l] of planes) { const s = b.slice(o, o + l), q = l / 4; for (let i = 0; i < q; i++) { b[o + i * 4] = s[i]; b[o + i * 4 + 1] = s[q + i]; b[o + i * 4 + 2] = s[2 * q + i]; b[o + i * 4 + 3] = s[3 * q + i]; } } return b.buffer;
}
export async function loadFigure(url, renderer) {
  const g = url.endsWith(".glb") ? await new GLTFLoader().loadAsync(url) : await new GLTFLoader().parseAsync(await unpack(url), ""), root = g.scene, n = {}, glows = new Set();
  root.traverse((o) => { n[o.name] = o; if (!o.isMesh) return; o.frustumCulled = false; const m = o.material;
    for (const k of ["map", "emissiveMap", "roughnessMap"]) if (m[k]) m[k].anisotropy = renderer.capabilities.getMaxAnisotropy();
    if (m.emissiveIntensity && (m.emissive.r + m.emissive.g) > 0) { m.userData.k = m.emissiveIntensity; glows.add(m); } });
  const rest = new Map(); root.traverse((o) => rest.set(o, { p: o.position.clone(), s: o.scale.clone() }));
  const faces = []; root.traverse((o) => o.morphTargetInfluences && faces.push(o));
  const shape = (k, v) => faces.forEach((f) => { const i = f.morphTargetDictionary[k]; if (i !== undefined) f.morphTargetInfluences[i] = v; });
  const light = new THREE.MeshBasicMaterial({ color: 0, toneMapped: false }); if (n.heart) n.heart.material = light;
  const red = new THREE.Color(RED), dim = new THREE.Color(0x17181b), rot = (o, x, y, z) => o && o.rotation.set(x, y, z);
  // moves: { R|L: pose name, at: seconds, take: seconds }. say: { track, at }. look: [x, y] in -1..1. wait: 0..1 lights the red heart.
  const N = { root, n, shape, P, moves: [{ at: -9, R: "rest", L: "rest" }], say: null, look: [0, 0], wait: 0, calm: false, talk: 0 };
  function arm(t, side) {      // shoulder starts first, fingers last, so the movement travels down the arm
    const seq = N.moves.filter((m) => m[side]), out = P[seq[0][side]].slice();
    const lag = [0, .02, 0, .06, .11, .15, .15, .17, .20, .23, .26, .18, .16];
    for (let i = 1; i < seq.length; i++) { const m = seq[i], to = P[m[side]], d = m.take || .95; for (let j = 0; j < 13; j++) out[j] = mix(out[j], to[j], jerk((t - m.at - lag[j]) / d)); }
    return out;
  }
  N.pose = (t) => {
    const q = N.calm ? 0 : 1, br = Math.sin(t * 1.55) * q, sp = N.say ? N.say.track.at(t - N.say.at) : new Float32Array(6), on = sp[5]; N.talk = on;
    // weight shift and breath
    rot(n.hips, 0, noise(t * .16, 1) * .05 * q, noise(t * .2, 2) * .018 * q); n.root && 0;
    rot(n.chest, .018 * br + .02 * on * noise(t * .9, 9), noise(t * .19, 3) * .05 * q + N.look[0] * .10, -noise(t * .2, 2) * .022 * q);
    if (n.torsoTop) n.torsoTop.scale.set(1 + .006 * br, 1, 1 + .014 * br);
    // eyes jump, the head follows a little later
    const beat = Math.floor(t / 1.7 + .3 * noise(t * .1, 5)), sx = (hash(beat) - .5) * .20 * q, sy = (hash(beat + 9) - .5) * .10 * q;
    const lx = N.look[0], ly = N.look[1], hx = lx * .42 + noise(t * .33, 6) * .07 * q, hy = ly * .20 + noise(t * .29, 7) * .035 * q;
    let nod = 0, lift = 0; if (N.say) { const u = t - N.say.at; N.say.track.words.forEach((w, i) => { const d = u - w; if (d > -.1 && d < .5) nod += (.018 + .040 * (hash(i + 3) > .62)) * Math.exp(-(((d - .13) / .11) ** 2)); }); for (const w of [0, ...N.say.track.stops]) { const d = u - w - .18; if (d > -.4 && d < .9) lift += .7 * Math.exp(-(((d - .16) / .22) ** 2)); } }
    rot(n.neck, -hy * .4 + .4 * nod, hx * .45, noise(t * .22, 8) * .03 * q);
    rot(n.head, -hy * .6 + nod - .012 * br, hx * .55, noise(t * .24, 11) * .045 * q + lx * .03);
    const ex = lx * .30 + sx, ey = ly * .20 + sy; rot(n.eyeL, -ey, ex, 0); if (n.lensR) n.lensR.position.set(rest.get(n.lensR).p.x + ex * .10, rest.get(n.lensR).p.y + ey * .10, rest.get(n.lensR).p.z);
    // blinks, more of them at the end of a sentence
    let bl = 0; const slot = Math.floor(t / 3.4), b0 = slot * 3.4 + .5 + hash(slot + 40) * 2.2; const blink = (d) => (d < 0 || d > .26 ? 0 : d < .08 ? jerk(d / .08) : 1 - jerk((d - .08) / .18)); if (q) bl = blink(t - b0); if (N.say && q) for (const w of N.say.track.stops) bl = Math.max(bl, blink(t - N.say.at - w - .12));
    rot(n.lidUpL, bl * .40 - ey * .5 - .10 * lift, 0, 0); rot(n.lidLowL, -bl * .33 - ey * .25, 0, 0); if (n.lensR) n.lensR.scale.y = 1 - .93 * bl;
    // face
    shape("jaw", sp[0] * 1.05); rot(n.teethLow, sp[0] * 1.05 * .44, 0, 0); shape("round", sp[1] * .85); shape("wide", sp[2] * .9); shape("press", cl(sp[3] * 1.15)); shape("teeth", sp[4]);
    shape("browUp", cl(lift * .8 + .25 * Math.max(0, noise(t * .3, 14)) * q)); shape("browDown", cl(.35 * Math.max(0, noise(t * .27, 15)) * q * (1 - lift))); shape("smile", (.26 + .16 * noise(t * .15, 16) * q) * (1 - .6 * sp[1]) );
    // arms
    for (const [S, k] of [["R", 1], ["L", -1]]) {
      const a = arm(t, S), live = q * (.5 + .9 * on), w = (i, f, m) => noise(t * f, i + (k > 0 ? 20 : 40)) * m * live;
      rot(n["arm" + S], a[0] + w(1, .5, .05) + .012 * br, k * (a[1] + w(2, .45, .05)), k * (a[2] + w(3, .4, .03)));
      rot(n["fore" + S], a[3] + w(4, .8, .09), k * a[4] + w(5, .5, .10), 0);
      const wv = N.moves.findLast?.((m) => m[S] && m.at <= t)?.[S] === "wave" ? Math.sin(t * 7.2) * .30 : 0;
      rot(n["hand" + S], a[5] + w(6, .7, .10), 0, k * (a[6] + w(7, .7, .08)) + wv);
      for (let f = 0; f < 4; f++) { const c = a[7 + f] + w(8 + f, .7, .08); rot(n[`f${S}${f}0`], (1.5 - f) * -a[12] * 1.2, 0, -k * c * .75); rot(n[`f${S}${f}1`], 0, 0, -k * c * 1.0); rot(n[`f${S}${f}2`], 0, 0, -k * c * .7); }
      rot(n[`t${S}0`], -.55, 0, -k * (a[11] * .5 + .05)); rot(n[`t${S}1`], .12, 0, -k * a[11] * .6); rot(n[`t${S}2`], .08, 0, -k * a[11] * .6);
    }
    for (const m of glows) m.emissiveIntensity = m.userData.k * (.80 + .10 * br + .30 * on);
    const pulse = N.wait * (.82 + .18 * Math.sin(t * 2.8) * q); light.color.copy(dim).lerp(red, N.wait > .98 && !q ? 1 : pulse > .8 ? cl((pulse - .6) / .3) : pulse);
  };
  N.pose(0); return N;
}
