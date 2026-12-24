// qisct.com's two live 3D scenes on one canvas. The opening: three kinds of computing (a grid, a ring, a scattered team)
// stream together and set as the mark, and scrolling flies through it. The gallery: a white hall with one room per
// company, ending at a black door, which is where qiscp.com begins. Nothing here is needed to read the page.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, seg = (x, a, b) => ease((x - a) / (b - a)), mix = (a, b, t) => a + (b - a) * t;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, root = document.documentElement, cv = $("#studio"), RED = 0xd51e29;
const open = $("#top-film"), hall = $("#worlds"), rooms = $$(".room"), ticks = $$(".rticks a"), bar = $("header.top");

let THREE, R, cam, mark, pts, gal, W = 0, H = 0, q = innerWidth < 800 ? 1.5 : 1.6, t0 = 0, last = 0, raf = 0, slow = 16, nf = 0, mirror = true, tried = 0, was = null;
const prog = (el) => { const r = el.getBoundingClientRect(); return { p: clamp(-r.top / Math.max(1, r.height - innerHeight)), on: r.top < innerHeight && r.bottom > 0 }; };

function ui() {
  const g = prog(hall), k = Math.min(3, Math.floor(g.p * 4.001));
  rooms.forEach((r, i) => { r.classList.toggle("on", i === k); r.classList.toggle("past", i < k); r.inert = i !== k; });
  ticks.forEach((t, i) => { t.classList.toggle("on", i + 1 === k); if (i + 1 === k) t.setAttribute("aria-current", "true"); else t.removeAttribute("aria-current"); });
  hall.classList.toggle("dark", g.p > 0.785);
  const y = innerHeight * 0.05, r = hall.getBoundingClientRect(), inHall = r.top < y && r.bottom > y; bar.classList.toggle("clear", scrollY < innerHeight * 0.7 && !inHall); bar.classList.toggle("night", inHall && g.p > 0.785);
  return g;
}

async function build() {
  THREE = await import("https://cdnjs.cloudflare.com/ajax/libs/three.js/0.170.0/three.module.min.js");
  try { await document.fonts.load("700 100px 'Chakra Petch'"); } catch { /* fallback face */ }
  R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: "high-performance" });
  R.toneMapping = THREE.NoToneMapping; R.autoClear = false; R.setClearColor(0xffffff, 1);
  cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); R = null; root.classList.add("still"); });
  cam = new THREE.PerspectiveCamera(32, 1, 0.05, 90);
  const env = new THREE.Scene(); env.background = new THREE.Color(0.92, 0.93, 0.95);
  const box = (x, y, z, w, h, d, v) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v) })); m.position.set(x, y, z); env.add(m); };
  box(-5, 1, 2, 0.3, 6, 1.4, 0.04); box(5, 2, -1, 0.3, 6, 2.4, 0.1); box(0, -4, 0, 12, 0.2, 12, 0.32); box(0, 6, 0, 6, 0.2, 3, 2.4); box(2, 0, 6, 1.2, 6, 0.2, 0.12);
  const envMap = new THREE.PMREMGenerator(R).fromScene(env, 0.015).texture;

  // --- the mark ---
  mark = new THREE.Scene(); mark.environment = envMap; mark.add(new THREE.DirectionalLight(0xffffff, 1.2));
  const steel = new THREE.MeshStandardMaterial({ color: 0xb9bcc2, metalness: 1, roughness: 0.16, transparent: true }), G = new THREE.Group(); mark.add(G); mark.userData = { G, steel };
  const V = [[80, 10], [146, 43], [146, 113], [80, 146], [14, 113], [14, 43], [80, 76]].map((p) => new THREE.Vector3((p[0] - 80) * 0.0125, (78 - p[1]) * 0.0125, 0)), TIP = new THREE.Vector3((158 - 80) * 0.0125, (78 - 154) * 0.0125, 0);
  const bars = []; for (let i = 0; i < 6; i++) { bars.push([V[i], V[(i + 1) % 6], 0.044]); bars.push([V[6], V[i], 0.024]); } bars.push([V[6], TIP, 0.062]);
  for (const [a, b, r] of bars) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 24), steel); m.position.lerpVectors(a, b, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); G.add(m); }
  V.forEach((v) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.105, 40, 28), steel); m.position.copy(v); G.add(m); });
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.094, 40, 28), new THREE.MeshBasicMaterial({ color: RED })); dot.position.copy(TIP); G.add(dot); mark.userData.dot = dot;
  // The three sources, as points: a cube grid, a ring of qubits, a loose team.
  let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, N = 11000, A = new Float32Array(N * 3), B = new Float32Array(N * 3), S = new Float32Array(N), team = Array.from({ length: 14 }, () => [rnd() * 1.8 - 0.9, rnd() * 1.8 - 0.9, rnd() * 1.8 - 0.9]);
  const len = bars.map(([a, b]) => a.distanceTo(b)), tot = len.reduce((x, y) => x + y);
  for (let i = 0; i < N; i++) {
    const k = i % 3; let x, y, z;
    if (k === 0) { const s = 9; x = Math.floor(rnd() * s) / s - 0.5; y = Math.floor(rnd() * s) / s - 0.5; z = Math.floor(rnd() * s) / s - 0.5; const f = 0.86; x = x * f - 0.62; y = y * f + 0.62; z = z * f; }
    else if (k === 1) { const a = Math.round(rnd() * 90) / 90 * 6.283, b = rnd() * 6.283; x = Math.cos(a) * (0.5 + 0.05 * Math.cos(b)) + 0.68; y = Math.sin(a) * (0.5 + 0.05 * Math.cos(b)) + 0.6; z = 0.05 * Math.sin(b) + Math.cos(a * 2) * 0.16; }
    else { const g = team[Math.floor(rnd() * 14)], a = rnd() * 6.283, c = rnd() * 2 - 1, r = 0.07; x = g[0] * 0.95 + Math.cos(a) * Math.sqrt(1 - c * c) * r; y = g[1] * 0.36 + c * r - 0.72; z = g[2] * 0.5 + Math.sin(a) * Math.sqrt(1 - c * c) * r; }
    A.set([x, y, z], i * 3); let d = rnd() * tot, j = 0; while (d > len[j]) d -= len[j++]; const [a, b, r] = bars[j], u = d / len[j], an = rnd() * 6.283, dir = b.clone().sub(a).normalize();
    B.set([mix(a.x, b.x, u) - dir.y * Math.cos(an) * r, mix(a.y, b.y, u) + dir.x * Math.cos(an) * r, Math.sin(an) * r], i * 3); S[i] = rnd();
  }
  const pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.BufferAttribute(B, 3)); pg.setAttribute("a", new THREE.BufferAttribute(A, 3)); pg.setAttribute("s", new THREE.BufferAttribute(S, 1));
  pts = new THREE.Points(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { u: { value: 0 }, t: { value: 0 }, o: { value: 1 }, px: { value: 1 } },
    vertexShader: "attribute vec3 a;attribute float s;uniform float u,t,px;varying float v;void main(){float k=clamp(u*1.7-s*.7,0.,1.);k=k*k*(3.-2.*k);vec3 p=mix(a,position,k);float w=sin(k*3.1416);p+=w*vec3(sin(s*40.+t),cos(s*31.+t*1.1),sin(s*23.-t))*.34;p+=(1.-k)*.02*vec3(sin(t+s*50.),cos(t*1.2+s*60.),0.);v=k;vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=px*(9.+s*7.)/-m.z;}",
    fragmentShader: "uniform float o;varying float v;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(vec3(.09,.095,.11),o*(.5+.4*v)*smoothstep(.5,.3,d));}" })); pts.frustumCulled = false; G.add(pts);

  // --- the gallery ---
  gal = new THREE.Scene(); gal.environment = envMap; gal.fog = new THREE.Fog(0xffffff, 9, 27); gal.add(new THREE.DirectionalLight(0xffffff, 0.9));
  const A0 = new THREE.Group(); gal.add(A0); const ink = new THREE.MeshStandardMaterial({ color: 0x17181b, metalness: 0.5, roughness: 0.35 }), pale = new THREE.MeshStandardMaterial({ color: 0xf0f1f3, metalness: 0.05, roughness: 0.5 }), chrome = new THREE.MeshStandardMaterial({ color: 0xc4c7cd, metalness: 1, roughness: 0.18 });
  const add = (g, m, x, y, z, p = A0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o; };
  for (let i = 0; i < 9; i++) { const z = 2 - i * 4; for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.07, 5.2, 0.07), i > 7 ? ink : chrome, s * 4.1, 2.6, z); add(new THREE.BoxGeometry(8.27, 0.07, 0.07), i > 7 ? ink : chrome, 0, 5.2, z); }
  const word = (t, w, x, z, ry) => { const c = document.createElement("canvas"); c.width = 2048; c.height = 420; const k = c.getContext("2d"); k.fillStyle = "#0b0b0c"; k.font = "700 330px 'Chakra Petch'"; k.textBaseline = "alphabetic"; k.textAlign = "center"; let fs = 330; while (k.measureText(t).width > 2000) k.font = `700 ${fs -= 8}px 'Chakra Petch'`; k.fillText(t, 1024, 330); const x2 = new THREE.CanvasTexture(c); x2.colorSpace = THREE.SRGBColorSpace; x2.anisotropy = 8; const m = add(new THREE.PlaneGeometry(w, w * 420 / 2048), new THREE.MeshBasicMaterial({ map: x2, transparent: true, side: THREE.DoubleSide }), x, w * 0.16 + 0.02, z); m.rotation.y = ry; return m; };
  const names = [word("LetsNavi", 6.4, 0, -9.4, 0), word("NAVAURIC", 6.6, 0, -19.4, 0)];
  // LetsNavi: a city, a day drawn through it, one destination.
  const city = new THREE.Group(); city.position.set(1.7, 0, -6.6); city.rotation.y = -0.35; A0.add(city); const n = 11, blocks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 1, 0.2).translate(0, 0.5, 0), pale, n * n), hs = [], M4 = new THREE.Matrix4(); city.add(blocks);
  add(new THREE.BoxGeometry(3.3, 0.05, 3.3), ink, 0, 0.62, 0, city); add(new THREE.BoxGeometry(3.0, 0.6, 3.0), pale, 0, 0.3, 0, city);
  for (let i = 0; i < n * n; i++) { const d = Math.hypot(i % n - 5, Math.floor(i / n) - 5); hs.push(((i * 7919) % 97) / 97 * 0.5 + Math.max(0, 1.1 - d * 0.24) * (((i * 31) % 10) / 10) + 0.08); }
  const way = [[0, 0], [0, 4], [3, 4], [3, 7], [6, 7], [6, 2], [9, 2], [9, 9]], street = (x, y) => way.some((a, i) => i && x >= Math.min(a[0], way[i - 1][0]) && x <= Math.max(a[0], way[i - 1][0]) && y >= Math.min(a[1], way[i - 1][1]) && y <= Math.max(a[1], way[i - 1][1]));
  for (let i = 0; i < n * n; i++) if (street(i % n, Math.floor(i / n))) hs[i] = 0; else hs[i] = hs[i] * 0.62 + 0.04;
  const P = [[0, 0], [0, 4], [3, 4], [3, 7], [6, 7], [6, 2], [9, 2], [9, 9]].map(([x, y]) => new THREE.Vector3((x + 0.5 - 5) * 0.28, 0.67, (y + 0.5 - 5) * 0.28)), path = new THREE.CurvePath(); for (let i = 0; i < P.length - 1; i++) path.add(new THREE.LineCurve3(P[i], P[i + 1]));
  const route = new THREE.Mesh(new THREE.TubeGeometry(path, 260, 0.032, 8), new THREE.MeshBasicMaterial({ color: 0x0b0b0c })); city.add(route); const pin = add(new THREE.SphereGeometry(0.075, 32, 20), new THREE.MeshBasicMaterial({ color: RED }), P[7].x, 0.78, P[7].z, city);
  // NAVAURIC: a market of columns, and the model's line across it.
  const mk = new THREE.Group(); mk.position.set(1.75, 0, -16.6); mk.rotation.y = -0.35; A0.add(mk); add(new THREE.BoxGeometry(3.3, 0.6, 1.7), pale, 0, 0.3, 0, mk); add(new THREE.BoxGeometry(3.45, 0.05, 1.85), ink, 0, 0.62, 0, mk);
  const cols = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 1, 0.12).translate(0, 0.5, 0), chrome, 16 * 6); mk.add(cols); const line = new THREE.Mesh(new THREE.BufferGeometry(), ink); mk.add(line); const mdot = add(new THREE.SphereGeometry(0.07, 32, 20), ink, 0, 1, 0, mk);
  // The door: qiscp.com is black.
  const black = new THREE.MeshBasicMaterial({ color: 0x000000, fog: false }); add(new THREE.PlaneGeometry(6.6, 4.9), black, 0, 2.45, -28.6); for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.12, 5, 0.3), chrome, s * 3.32, 2.5, -28.5); add(new THREE.BoxGeometry(6.76, 0.12, 0.3), chrome, 0, 4.96, -28.5);
  const sm = new THREE.Group(); sm.position.set(0, 2.25, -28.3); A0.add(sm); for (const [a, b, r] of bars) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 16), chrome); m.position.lerpVectors(a, b, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); sm.add(m); } V.forEach((v) => add(new THREE.SphereGeometry(0.1, 24, 16), chrome, v.x, v.y, 0, sm)); add(new THREE.SphereGeometry(0.094, 24, 16), new THREE.MeshBasicMaterial({ color: RED, fog: false }), TIP.x, TIP.y, 0, sm); sm.scale.setScalar(0.6);
  const floor = new THREE.Scene(), f = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false })); f.rotation.x = -Math.PI / 2; floor.add(f);
  gal.userData = { A0, floor, blocks, hs, route, pin, cols, line, mdot, M4, n, sm, lastL: -1, names };
}

function hero(p, t) {
  const { G, steel, dot } = mark.userData, el = calm ? 9 : (t - t0) / 1000, u = clamp((el - 0.25) / 2.9), port = W / H < 0.86, solid = seg(el, 2.5, 3.6);
  pts.material.uniforms.u.value = u; pts.material.uniforms.t.value = calm ? 0 : t / 1000; pts.material.uniforms.px.value = R.getPixelRatio() * H / 900; pts.material.uniforms.o.value = 1 - solid; pts.visible = solid < 1;
  steel.opacity = solid; steel.depthWrite = solid > 0.6; G.children.forEach((m) => { if (m.material === steel) m.visible = solid > 0.01; }); dot.scale.setScalar(Math.max(0.001, seg(el, 2.9, 3.5)));
  const go = ease(clamp(p * 1.15)), z = mix(port ? 8.6 : 6.9, -0.6, go * go); G.rotation.set(0, (calm ? 0.35 : Math.sin(t / 2600) * 0.3 + 0.12) * (1 - go), 0);
  cam.fov = 32; cam.position.set(mix(0, 0.3, go), mix(0, 0.62, go), z); cam.lookAt(mix(0, 0.3, go), mix(0, 0.62, go), z - 5); const k = 1 - go; cam.setViewOffset(W, H, port ? 0 : -W * 0.24 * k, port ? H * 0.2 * k : -H * 0.02 * k, W, H); cam.updateProjectionMatrix();
  R.setClearColor(0xffffff, 1); R.clear(); R.render(mark, cam); cv.style.opacity = 1 - seg(p, 0.86, 0.98);
}
function gallery(p, t) {
  const g = gal.userData, s = calm ? 0 : t / 1000, port = W / H < 0.86, K = [[0, 3.2], [0.26, -1.4], [0.46, -2.3], [0.58, -11.5], [0.73, -12.3], [0.82, -24.2], [1, -25.4]], i0 = Math.max(0, K.findIndex((k) => p <= k[0]) - 1), z = mix(K[i0][1], K[i0 + 1][1], seg(p, K[i0][0], K[i0 + 1][0])), a = seg(p, 0.1, 0.32), b = seg(p, 0.5, 0.64);
  g.names[0].material.opacity = seg(p, 0.12, 0.22); g.names[1].material.opacity = seg(p, 0.44, 0.54); g.names.forEach((m) => (m.visible = !port && m.material.opacity > 0.01));
  for (let i = 0; i < g.n * g.n; i++) { const d = (i % g.n + Math.floor(i / g.n)) / (2 * g.n), h = Math.max(0.01, g.hs[i] * seg(a * 1.5 - d * 0.5, 0, 1)); g.M4.makeScale(1, h, 1).setPosition((i % g.n - 5) * 0.28, 0.645, (Math.floor(i / g.n) - 5) * 0.28); g.blocks.setMatrixAt(i, g.M4); } g.blocks.instanceMatrix.needsUpdate = true;
  g.route.geometry.setDrawRange(0, Math.floor(g.route.geometry.index.count / 48 * seg(a, 0.45, 1)) * 48); g.pin.scale.setScalar(Math.max(0.001, seg(a, 0.9, 1)) * (1 + 0.08 * Math.sin(s * 3)));
  const lift = (i) => 0.35 + i * 0.035 + 0.16 * Math.sin(i * 0.9 + s * 0.35) + 0.08 * Math.sin(i * 2.3 - s * 0.5); for (let i = 0; i < 96; i++) { const c = i % 16, r = Math.floor(i / 16), h = Math.max(0.01, (lift(c) * (0.55 + 0.45 * Math.abs(Math.sin(r * 1.7 + c)))) * b); g.M4.makeScale(1, h, 1).setPosition((c - 7.5) * 0.19, 0.645, (r - 2.5) * 0.24); g.cols.setMatrixAt(i, g.M4); } g.cols.instanceMatrix.needsUpdate = true;
  if (s - g.lastL > 0.05 || g.lastL < 0 || calm) { g.lastL = s; g.line.geometry.dispose(); const v = []; for (let i = 0; i < 16; i++) v.push(new THREE.Vector3((i - 7.5) * 0.19, 0.645 + (lift(i) + 0.25) * b, 0.74)); g.line.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(v), 60, 0.018, 6); g.mdot.position.copy(v[15]); }
  g.sm.rotation.y = Math.sin(s * 0.5) * 0.4;
  cam.fov = port ? 62 : 46; cam.position.set(Math.sin(p * Math.PI * 2) * 0.55 * (1 - p), 1.65 + 0.75 * a * (1 - seg(p, 0.74, 0.8)), z); cam.lookAt(Math.sin(p * 6.283) * 0.2, mix(1.45, 2.25, seg(p, 0.7, 0.95)), z - 6); cam.setViewOffset(W, H, port ? W * 0.16 * a * (1 - seg(p, 0.75, 0.82)) : 0, H * mix(port ? 0.14 : 0, port ? 0.1 : 0.085, seg(p, 0.75, 0.84)), W, H); cam.updateProjectionMatrix();
  R.setClearColor(0xffffff, 1); R.clear(); if (mirror) { g.A0.scale.y = -1; g.A0.updateMatrixWorld(true); R.render(gal, cam); R.clearDepth(); R.render(g.floor, cam); g.A0.scale.y = 1; g.A0.updateMatrixWorld(true); R.clearDepth(); } R.render(gal, cam); cv.style.opacity = 1;
}
function frame(t) {
  raf = 0; if (document.hidden) return; const g = ui(), o = prog(open), dt = t - last; last = t;
  if (R && (o.on || g.on)) {
    if (innerWidth !== W || innerHeight !== H) { W = innerWidth; H = innerHeight; q = Math.min(q, devicePixelRatio || 1); R.setPixelRatio(q); R.setSize(W, H, false); cam.aspect = W / H; }
    // Fewer pixels on a slow computer, but only if that actually helps.
    if (dt < 400) slow = slow * 0.95 + dt * 0.05; if (++nf > 60 && slow > 27 && tried < 3 && !calm) { nf = 0; tried++; if (was && slow > was[1] * 0.85) { q = was[0]; tried = 9; } else { was = [q, slow]; q = Math.max(0.85, q - 0.3); } R.setPixelRatio(q); R.setSize(W, H, false); }
    t0 ||= t; if (o.on && !(g.on && g.p > 0)) hero(o.p, t); else gallery(g.p, t);
  }
  if (!calm) raf = requestAnimationFrame(frame);
}
const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
ticks.forEach((a, i) => a.addEventListener("click", (e) => { e.preventDefault(); scrollTo({ top: hall.offsetTop + (hall.offsetHeight - innerHeight) * ((i + 1.45) / 4), behavior: calm ? "auto" : "smooth" }); }));
build().catch(() => { R = null; root.classList.add("still"); }).finally(kick);
if (calm) { addEventListener("scroll", kick, { passive: true }); addEventListener("resize", kick); }
document.addEventListener("visibilitychange", kick);
