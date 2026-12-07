// Three technologies, one intelligence (preview, 6 Dec 2026). The opening story as real 3D motion graphics, in the
// visual language of "How QISC thinks": a dark studio stage, graphite and metal, red only for the pathways and for the
// verified moment. Scroll drives it, eased so a flick of the wheel never jumps:
//   1. Quantum (a ring of qubits, each pulsing between two states), Classical (a grid of cubes computing) and Agents
//      (a board with lights running), each working alone;
//   2. each moves toward the goal, hits a glass wall around it and stalls;
//   3. the wall sinks, red pathways connect them, and they travel along them and merge into one QISC core: the cubes
//      pack into the mark's cube, the qubits become its ring of nodes, the board its base;
//   4. the core's check ring turns red: Verified.
// Captions type in, hold and erase; the full sentence goes to a polite live region once. three.js is loaded from cdnjs,
// pinned, only when the section comes near. Without WebGL a still of the finished scene is shown.
//
// Hook for a later real run (not wired): window.qiscThreeTech.load({ schema: "qisc.threetech.run/1", label,
// quantum: true | false, verified: true | false }). quantum: false leaves the qubits out of the merge (quantum hardware
// runs only when a problem needs it); verified: false holds back the red verified moment.
import { clamp, lerp, ease, onScreenLoop, reducedMotion } from "./kit.js";
import { tick, doubleTick } from "./haptics.js";   // the shared helper: on/off switch, off under reduced motion

const THREE_URL = "https://cdnjs.cloudflare.com/ajax/libs/three.js/0.170.0/three.module.min.js";
const STILL = "/media/three-tech/still.webp";
const CAPS = [
  "Three technologies, each working alone.",
  "Alone, each one hits a wall and stalls.",
  "Red pathways connect them.",
  "They merge into one QISC core.",
  "Verified: every answer is checked.",
];
const capAt = (rt) => (rt < 0.27 ? 0 : rt < 0.515 ? 1 : rt < 0.635 ? 2 : rt < 0.865 ? 3 : 4);

const fig = document.getElementById("tt");
if (fig) start(fig);

function hasGL() {
  try { const c = document.createElement("canvas"); return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"))); } catch { return false; }
}

function start(fig) {
  const stage = fig.querySelector(".tt-stage"), cv = stage.querySelector("canvas");
  const typed = fig.querySelector(".tt-type"), typedText = typed.querySelector("span"), live = fig.querySelector(".tt-live");
  const ov = Object.fromEntries([...stage.querySelectorAll(".tt-ov [data-k]")].map((e) => [e.dataset.k, e]));
  const playBtn = fig.querySelector(".tt-play");
  const story = fig.closest(".story") || document.body;
  const heads = [...story.querySelectorAll(".beat h2")];
  const still = reducedMotion();
  const phone = matchMedia("(max-width: 800px)").matches || matchMedia("(pointer: coarse)").matches;
  let run = null, reapply = null;
  window.qiscThreeTech = { load(r) { run = r || null; fig.dataset.runLabel = run?.label || ""; reapply?.(); }, get run() { return run; } };

  // ---- captions: type in, hold, erase; the live region gets the whole sentence once -------------------------------
  let capWant = -1, capShown = -1, shownLen = 0, typeAcc = 0;
  function setCaption(k) {
    if (k === capWant) return;
    capWant = k; live.textContent = CAPS[k];
    if (still) { capShown = k; typedText.textContent = CAPS[k]; shownLen = CAPS[k].length; }
  }
  function typeStep(dt) {
    if (still || capWant < 0) return;
    typeAcc += dt;
    const target = capShown === capWant ? CAPS[capWant].length : 0;   // a new sentence: erase the old one first
    const rate = target < shownLen ? 0.016 : 0.034;                    // erase faster than it types
    while (typeAcc >= rate && shownLen !== target) { typeAcc -= rate; shownLen += Math.sign(target - shownLen); }
    if (shownLen === target) typeAcc = 0;
    if (shownLen === 0 && capShown !== capWant) capShown = capWant;
    const s = capShown >= 0 ? CAPS[capShown].slice(0, shownLen) : "";
    if (typedText.textContent !== s) typedText.textContent = s;
    typed.classList.toggle("done", capShown === capWant && shownLen === CAPS[capWant].length);
  }

  function fallback() {
    stage.classList.add("tt-static"); cv.remove();
    const im = new Image(); im.alt = ""; im.decoding = "async"; im.src = STILL; stage.prepend(im);
    still || fig.classList.add("tt-nogl");
    capWant = -1; capShown = 4; setCaption(4); typedText.textContent = CAPS[4]; shownLen = CAPS[4].length; typed.classList.add("done");
    if (playBtn) playBtn.hidden = true;
  }
  if (!hasGL()) { fallback(); return; }
  const io = new IntersectionObserver((es) => {
    if (!es.some((e) => e.isIntersecting)) return;
    io.disconnect();
    import(THREE_URL).then(boot).catch(fallback);
  }, { rootMargin: "150% 0px" });
  io.observe(stage);

  function boot(T) {
    let renderer;
    try { renderer = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: false, powerPreference: "high-performance" }); }
    catch { fallback(); return; }
    renderer.setClearColor(0x0b0b0c, 1);
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    const scene = new T.Scene(); scene.background = new T.Color(0x0b0b0c);
    const camera = new T.PerspectiveCamera(30, 1, 0.1, 80);

    // A soft studio for reflections: three softboxes in a dark room, baked once into an environment map.
    {
      const pm = new T.PMREMGenerator(renderer), room = new T.Scene();
      room.add(new T.Mesh(new T.BoxGeometry(30, 30, 30), new T.MeshBasicMaterial({ color: 0x0e0f12, side: T.BackSide })));
      const box = (w, h, p, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(k, k, k), side: T.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); room.add(m); };
      box(12, 8, [0, 11, 2], 1.6); box(5, 8, [-10, 4, 7], 2.6); box(4, 9, [10, 3, -8], 1.8); box(14, 2, [0, 1, 12], 0.5);
      scene.environment = pm.fromScene(room, 0.035).texture;
      pm.dispose(); room.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    }
    const key = new T.DirectionalLight(0xffffff, 1.5); key.position.set(-4, 7, 6); scene.add(key);
    const rim = new T.DirectionalLight(0xdfe3ea, 1.1); rim.position.set(5, 3, -6); scene.add(rim);
    scene.add(new T.HemisphereLight(0xb9bcc2, 0x0b0b0c, 0.35));

    // Gradient textures, drawn once.
    const radial = (stops, n = 128) => {
      const c = document.createElement("canvas"); c.width = c.height = n; const x = c.getContext("2d");
      const g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); stops.forEach(([o, col]) => g.addColorStop(o, col));
      x.fillStyle = g; x.fillRect(0, 0, n, n); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
    };
    const floorTex = radial([[0, "#24262b"], [0.45, "#141518"], [1, "#0b0b0c"]], 256);
    const shadowTex = radial([[0, "rgba(0,0,0,0.85)"], [0.5, "rgba(0,0,0,0.35)"], [1, "rgba(0,0,0,0)"]]);
    const glowTex = radial([[0, "rgba(255,255,255,1)"], [0.35, "rgba(255,255,255,0.25)"], [1, "rgba(255,255,255,0)"]]);
    const floor = new T.Mesh(new T.PlaneGeometry(26, 26), new T.MeshBasicMaterial({ map: floorTex, toneMapped: false }));
    floor.rotation.x = -Math.PI / 2; scene.add(floor);
    const shadow = (s) => { const m = new T.Mesh(new T.PlaneGeometry(s, s), new T.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, toneMapped: false })); m.rotation.x = -Math.PI / 2; m.position.y = 0.004; scene.add(m); return m; };

    // Materials: graphite, metal, studio white; red only on pathways and the verified moment.
    const graphite = new T.MeshStandardMaterial({ color: 0x17181b, metalness: 1, roughness: 0.2 });
    const metal = new T.MeshStandardMaterial({ color: 0x9a9da4, metalness: 1, roughness: 0.28 });
    const white = new T.MeshStandardMaterial({ color: 0xe9e9eb, metalness: 0.1, roughness: 0.42 });
    const RED = 0xd51e29, RED_HI = 0xff4a54;
    const tmpM = new T.Matrix4(), tmpQ = new T.Quaternion(), tmpS = new T.Vector3(), tmpP = new T.Vector3(), tmpC = new T.Color();
    const seg = phone ? 1 : 1.4;

    // 1. Quantum: ten qubits on a ring, each doubled into a solid and a ghost (two states at once), and two Bloch rings.
    const Q = new T.Group(), qTilt = new T.Group(); Q.add(qTilt); qTilt.rotation.set(0.42, 0, -0.08);
    const qN = 10, qR0 = 0.72;
    const qGeo = new T.SphereGeometry(0.15, Math.round(16 * seg), Math.round(11 * seg));
    const qMesh = new T.InstancedMesh(qGeo, graphite, qN);
    const ghostMat = new T.MeshStandardMaterial({ color: 0xc9cbd3, metalness: 0.3, roughness: 0.35, transparent: true, opacity: 0.3, depthWrite: false });
    const qGhost = new T.InstancedMesh(qGeo, ghostMat, qN);
    const ringMat = new T.MeshStandardMaterial({ color: 0x8d9097, metalness: 1, roughness: 0.3, transparent: true, opacity: 1 });
    const qEq = new T.Mesh(new T.TorusGeometry(qR0, 0.009, 6, 96), ringMat); qEq.rotation.x = Math.PI / 2;
    const qMer = new T.Mesh(new T.TorusGeometry(qR0, 0.006, 6, 96), ringMat);
    qTilt.add(qMesh, qGhost, qEq, qMer); scene.add(Q);

    // 2. Classical: a 3 x 3 x 3 grid of cubes; bits flick on and off as it computes.
    const C = new T.Group(); scene.add(C);
    const cMat = new T.MeshStandardMaterial({ color: 0xffffff, metalness: 0.55, roughness: 0.36 });
    const cMesh = new T.InstancedMesh(new T.BoxGeometry(0.3, 0.3, 0.3), cMat, 27); C.add(cMesh);
    const cDark = new T.Color(0x34363c), cLit = new T.Color(0xe4e6ea);
    const cIdx = []; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) cIdx.push([x, y, z]);
    const cEdges = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1, 1, 1)), new T.LineBasicMaterial({ color: 0xf4f4f4, transparent: true, opacity: 0 }));
    C.add(cEdges);

    // 3. Agents: a white board with rows of studs, each with a light; the lights run along the rows.
    const A = new T.Group(), aTilt = new T.Group(); A.add(aTilt); scene.add(A);
    const board = new T.Mesh(new T.BoxGeometry(1.5, 0.07, 1.0), white);
    const under = new T.Mesh(new T.BoxGeometry(1.42, 0.07, 0.92), graphite); under.position.y = -0.065;
    const aRows = 4, aCols = 6, aN = aRows * aCols;
    const studs = new T.InstancedMesh(new T.CylinderGeometry(0.072, 0.072, 0.07, Math.round(14 * seg)), metal, aN);
    const leds = new T.InstancedMesh(new T.CylinderGeometry(0.042, 0.042, 0.012, Math.round(12 * seg)), new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), aN);
    const aDark = new T.Color(0x2c2e33), aLit = new T.Color(0xffffff);
    for (let r = 0; r < aRows; r++) for (let c = 0; c < aCols; c++) {
      const i = r * aCols + c, x = -0.6 + c * 0.24, z = -0.33 + r * 0.22;
      studs.setMatrixAt(i, tmpM.makeTranslation(x, 0.07, z)); leds.setMatrixAt(i, tmpM.makeTranslation(x, 0.111, z)); leds.setColorAt(i, aDark);
    }
    aTilt.add(board, under, studs, leds);

    // The goal and its glass wall; the core forms here.
    const wall = new T.Group(); scene.add(wall);
    const glassMat = new T.MeshStandardMaterial({ color: 0xd8dade, metalness: 0, roughness: 0.06, transparent: true, opacity: 0.08, side: T.DoubleSide, depthWrite: false });
    const glass = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 64, 1, true), glassMat); glass.position.y = 0.5;
    const rimMat = new T.MeshStandardMaterial({ color: 0xb9bcc2, metalness: 1, roughness: 0.25, transparent: true, opacity: 1 });
    const rimTop = new T.Mesh(new T.TorusGeometry(1, 0.012, 6, 96), rimMat); rimTop.rotation.x = Math.PI / 2; rimTop.position.y = 1;
    const rimBot = rimTop.clone(); rimBot.position.y = 0.002;
    const seams = (() => { const p = []; for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; p.push(Math.cos(a), 0, Math.sin(a), Math.cos(a), 1, Math.sin(a)); } const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); return new T.LineSegments(g, new T.LineBasicMaterial({ color: 0xc9cbd3, transparent: true, opacity: 0.22 })); })();
    wall.add(glass, rimTop, rimBot, seams);
    const goalRing = new T.Mesh(new T.RingGeometry(0.34, 0.36, 64), new T.MeshBasicMaterial({ color: 0x55585e, transparent: true, opacity: 0.6, toneMapped: false }));
    goalRing.rotation.x = -Math.PI / 2; goalRing.position.y = 0.006; scene.add(goalRing);

    // The core's extras: the check ring, the mark's red point and its line, a soft glow.
    const ringPts = []; for (let i = 0; i <= 128; i++) { const a = (i / 128) * Math.PI * 2; ringPts.push(new T.Vector3(Math.cos(a), Math.sin(a), 0)); }
    const checkMat = new T.LineDashedMaterial({ color: 0xa3a5aa, dashSize: 0.045, gapSize: 0.06, transparent: true, opacity: 0, toneMapped: false });
    const checkRing = new T.Line(new T.BufferGeometry().setFromPoints(ringPts), checkMat); checkRing.computeLineDistances(); scene.add(checkRing);
    const dot = new T.Mesh(new T.SphereGeometry(0.045, 20, 14), new T.MeshBasicMaterial({ color: RED, toneMapped: false })); scene.add(dot);
    const dotLine = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]), new T.LineBasicMaterial({ color: 0xf4f4f4, transparent: true, opacity: 0 })); scene.add(dotLine);
    const glow = new T.Sprite(new T.SpriteMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); scene.add(glow);

    // Pathways (rebuilt on layout only) and the pulses that run along them.
    const pathMat = new T.MeshBasicMaterial({ color: RED, toneMapped: false });
    const pulses = new T.InstancedMesh(new T.SphereGeometry(0.04, 10, 8), new T.MeshBasicMaterial({ color: RED_HI, toneMapped: false }), 9); scene.add(pulses);
    const TUBE_N = 64, TUBE_R = 6;

    const objs = [
      { k: "q", g: Q, h: 0.95, r: 0.85, lab: 1.15, sh: shadow(2.2) },
      { k: "c", g: C, h: 0.8, r: 0.78, lab: 1.12, sh: shadow(2.0) },
      { k: "a", g: A, h: 0.62, r: 0.8, lab: 0.9, sh: shadow(2.3) },
    ];
    const coreSh = shadow(1.6);

    // ---- layout: positions, wall, pathways and a camera that fits the stage. Runs on real size changes only. --------
    let L = null;
    const camDir = new T.Vector3(0, 0.72, 1).normalize();
    const camA = { p: new T.Vector3(), t: new T.Vector3() }, camB = { p: new T.Vector3(), t: new T.Vector3() };
    function layout(w, h) {
      const aspect = w / h, narrow = aspect < 1.2;
      const S = narrow ? 0.82 : 1, wallR = narrow ? 0.8 : 0.95, goal = new T.Vector3(0, 0, narrow ? 0.05 : 0.25);
      const P = narrow ? [[-1.85, 0.6], [0, -1.95], [1.85, 0.6]] : [[-2.45, 0.45], [0, -2.0], [2.45, 0.45]];
      const coreY = narrow ? 0.95 : 1.05, core = new T.Vector3(goal.x, coreY, goal.z), E = narrow ? 0.5 : 0.58;
      wall.position.copy(goal); wall.scale.set(wallR, 1, wallR); goalRing.position.set(goal.x, 0.006, goal.z);
      objs.forEach((o, i) => {
        if (o.tube) { scene.remove(o.tube); o.tube.geometry.dispose(); }
        o.start = new T.Vector3(P[i][0], o.h * S, P[i][1]);
        const flat = new T.Vector3(goal.x - o.start.x, 0, goal.z - o.start.z), dist = flat.length();
        o.dir = flat.normalize();
        o.contact = Math.max(0.1, dist - wallR - o.r * S);
        o.stalled = o.start.clone().addScaledVector(o.dir, o.contact - 0.1);
        const mid = o.stalled.clone().lerp(core, 0.5); mid.y += narrow ? 0.55 : 0.7;
        o.curve = new T.CatmullRomCurve3([o.stalled.clone(), mid, core.clone()]);
        o.tube = new T.Mesh(new T.TubeGeometry(o.curve, TUBE_N, 0.022, TUBE_R, false), pathMat);
        o.tube.geometry.setDrawRange(0, 0); scene.add(o.tube);
        o.S = S;
      });
      // Camera: one direction, two framings. Wide: every object, its label and the wall inside the stage, leaving the
      // top for the caption. Close: the core. The camera moves from one to the other as they merge.
      camera.aspect = aspect; camera.fov = 30;
      const fitCam = (pts, lim, out) => {
        const t = pts.reduce((m, p) => m.add(p), new T.Vector3()).multiplyScalar(1 / pts.length);
        let d = 9;
        for (let it = 0; it < 16; it++) {
          camera.position.copy(t).addScaledVector(camDir, d); camera.lookAt(t); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
          let xMax = 0, yMin = 9, yMax = -9;
          for (const p of pts) { const n = p.clone().project(camera); xMax = Math.max(xMax, Math.abs(n.x)); yMin = Math.min(yMin, n.y); yMax = Math.max(yMax, n.y); }
          const half = Math.tan((camera.fov * Math.PI) / 360) * d;   // world units per NDC unit, roughly
          t.addScaledVector(new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 1), ((yMax + yMin) / 2 - (lim.top + lim.bot) / 2) * half);
          const worst = Math.max(xMax / lim.x, (yMax - yMin) / (lim.top - lim.bot));
          d = clamp(d * (0.3 + 0.7 * worst), 2, 40);
        }
        out.t.copy(t); out.p.copy(t).addScaledVector(camDir, d);
      };
      const pts = [];
      objs.forEach((o) => { const s = o.start; pts.push(new T.Vector3(s.x - o.r * S * 1.05, 0, s.z), new T.Vector3(s.x + o.r * S * 1.05, 0, s.z), new T.Vector3(s.x, s.y + 1.05 * S, s.z), new T.Vector3(s.x, 0, s.z + 0.7 * S)); });
      pts.push(new T.Vector3(goal.x, 1.6, goal.z), new T.Vector3(goal.x, 0, goal.z + wallR + 0.1));
      fitCam(pts, { x: 0.9, top: narrow ? 0.62 : 0.7, bot: narrow ? -0.94 : -0.8 }, camA);   // narrow: no Replay/tag row below (APR-000591)
      const cp = [new T.Vector3(core.x - 1.45, core.y, core.z), new T.Vector3(core.x + 1.45, core.y, core.z), new T.Vector3(core.x, core.y + 1.35, core.z), new T.Vector3(core.x, core.y - 1.25, core.z)];
      fitCam(cp, { x: 0.86, top: narrow ? 0.6 : 0.66, bot: narrow ? -0.9 : -0.74 }, camB);
      camera.position.copy(camA.p); camera.lookAt(camA.t); camera.updateMatrixWorld();
      // The core faces the camera: its cube corner-on (the QISC mark), its ring of nodes around it.
      const right = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), up = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 1), fwd = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 2);
      const iso = new T.Quaternion().setFromEuler(new T.Euler(Math.atan(1 / Math.SQRT2), -Math.PI / 4, 0, "XYZ"));
      const coreQ = camera.quaternion.clone().multiply(iso);
      const ringQ = camera.quaternion.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(Math.PI / 2 - 0.55, 0, 0.18)));
      checkRing.position.copy(core); checkRing.quaternion.copy(camera.quaternion);
      const hw = E * Math.SQRT1_2, dotP = core.clone().addScaledVector(right, hw * 1.18).addScaledVector(up, -hw * 1.15).addScaledVector(fwd, 0.25);
      dot.position.copy(dotP);
      dotLine.geometry.setFromPoints([core.clone().addScaledVector(fwd, E * 0.87), dotP]);
      glow.position.copy(core).addScaledVector(fwd, -0.6);
      coreSh.position.set(core.x, 0.004, core.z);
      L = { w, h, narrow, S, wallR, goal, core, E, coreQ, ringQ, up, ringR: narrow ? 0.88 : 0.98 };
      if (still || !running) draw(rtShown, 0, 2.2);
    }

    // ---- per-frame state ----------------------------------------------------------------------------------------------
    let qPhase = 0, cBits = 0, aChase = 0, spinC = 0.35, spinQ = 0;
    const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
    const qSpin = new T.Quaternion(), cSpinQ = new T.Quaternion(), eY = new T.Euler(), aTiltQ = new T.Quaternion().setFromEuler(new T.Euler(0.62, 0, 0)), flatQ = new T.Quaternion();
    const v = new T.Vector3();
    let lastCap = -1, playing = false;

    function draw(rt, dt, now) {
      if (!L) return;
      const sg = (a, b) => clamp((rt - a) / (b - a));
      const qOn = !run || run.quantum !== false, okOn = !run || run.verified !== false;
      const wallUp = ease(sg(0.25, 0.33)) * (1 - ease(sg(0.5, 0.56)));
      const approach = ease(sg(0.31, 0.41)), bump = sg(0.41, 0.49);
      const stall = sg(0.39, 0.48), wake = sg(0.6, 0.72);
      const path = sg(0.515, 0.62), merge = ease(sg(0.62, 0.82)), settle = ease(sg(0.78, 0.86)), ok = okOn ? ease(sg(0.865, 0.91)) : 0;
      const act = clamp(1 - 0.96 * stall + 0.96 * wake);
      const hit = approach >= 0.999 ? Math.exp(-bump * 7) : 0;
      // They arrive one after another (cube first, then the qubits, then the board), shrinking fast in flight.
      const M = { c: ease(sg(0.62, 0.76)), q: ease(sg(0.645, 0.79)), a: ease(sg(0.67, 0.82)) }, shrink = (m) => 1 - Math.pow(1 - m, 2.2);
      const zoom = ease(sg(0.64, 0.88));
      camera.position.lerpVectors(camA.p, camB.p, zoom); tmpP.lerpVectors(camA.t, camB.t, zoom); camera.lookAt(tmpP); camera.updateMatrixWorld();

      // Wall
      wall.visible = wallUp > 0.002; wall.scale.y = 1.55 * wallUp;
      glassMat.opacity = 0.07 + 0.2 * hit; rimMat.opacity = wallUp; seams.material.opacity = 0.22 * wallUp + 0.4 * hit;
      goalRing.material.opacity = 0.6 * (1 - settle);

      // Objects: travel toward the goal, bump, stall; then along the red pathway into the core.
      objs.forEach((o, i) => {
        const joins = o.k !== "q" || qOn, m = joins ? M[o.k] : 0;
        const off = o.contact * approach - 0.1 * ease(bump) - 0.07 * Math.sin(Math.PI * Math.min(1, bump * 1.6)) * (1 - bump);
        if (m > 0) o.g.position.copy(o.curve.getPointAt(m)); else o.g.position.copy(o.start).addScaledVector(o.dir, off);
        o.sh.position.set(o.g.position.x, 0.004, o.g.position.z);
        o.sh.material.opacity = (1 - m) * clamp(1 - (o.g.position.y - o.start.y) * 1.5);
        const drawn = joins ? path : 0, eaten = m;   // the object travels the path and takes it in behind it
        const n0 = Math.floor(eaten * TUBE_N) * TUBE_R * 6, n1 = Math.floor(drawn * TUBE_N) * TUBE_R * 6;
        o.tube.geometry.setDrawRange(n0, Math.max(0, n1 - n0)); o.tube.visible = n1 > n0;
        const lab = ov[o.k];
        if (lab) { v.copy(o.g.position); v.y += o.lab * o.S; place(lab, v, (1 - sg(0.62, 0.69)) * (o.k === "q" && !qOn && rt > 0.62 ? 0 : 1) * (1 - 0.4 * stall * (1 - wake))); }
      });

      // Quantum: spin, superposition (each qubit and its ghost swap between two heights), rings; at the core they
      // become the ring of nodes around the cube.
      const qm = qOn ? M.q : 0, qTurn = qOn ? ease(sg(0.74, 0.84)) : 0;
      qPhase += dt * 2.6 * act; spinQ += dt * (0.5 * act + 0.4 * qm);
      const qR = lerp(lerp(qR0, qR0 * 0.5, shrink(qm)), L.ringR, qTurn), qS = lerp(1, 0.32, shrink(qm)) * objs[0].S;
      qTilt.quaternion.slerpQuaternions(qSpin.setFromEuler(eY.set(0.42, 0, -0.08)), L.ringQ, qTurn);
      for (let i = 0; i < qN; i++) {
        const a = spinQ + (i / qN) * Math.PI * 2, amp = 0.16 * act * (1 - qm) * Math.sin(qPhase + i * 0.9);
        const pulse = 1 + 0.12 * act * Math.sin(qPhase * 1.3 + i * 1.7);
        const rr = qR * lerp(objs[0].S, 1, qm);
        tmpP.set(Math.cos(a) * rr, amp, Math.sin(a) * rr);
        qMesh.setMatrixAt(i, tmpM.compose(tmpP, tmpQ.identity(), tmpS.setScalar(qS * pulse)));
        tmpP.y = -amp;
        qGhost.setMatrixAt(i, tmpM.compose(tmpP, tmpQ, tmpS.setScalar(qS * (0.9 + 0.1 * pulse))));
      }
      qMesh.instanceMatrix.needsUpdate = true; qGhost.instanceMatrix.needsUpdate = true;
      ghostMat.opacity = 0.32 * act * (1 - qm); qGhost.visible = ghostMat.opacity > 0.01;
      qEq.scale.setScalar((qR / qR0) * lerp(objs[0].S, 1, qm)); qMer.scale.copy(qEq.scale);
      qMer.rotation.y = spinQ * 0.8; ringMat.opacity = lerp(1, 0.35, qm); qMer.visible = qm < 0.98;
      if (!qOn && rt > 0.62) Q.visible = rt < 0.7; else Q.visible = true;

      // Classical: bits flick as it computes; it slowly turns; at the core it packs into one cube, corner-on.
      cBits += dt * 5 * act; spinC += dt * 0.28 * act * (1 - M.c);
      const gap = lerp(0.4, 0.312, M.c), cS = lerp(objs[1].S, L.E / 0.94, shrink(M.c));
      cSpinQ.setFromEuler(eY.set(0.32, spinC, 0)); C.quaternion.slerpQuaternions(cSpinQ, L.coreQ, M.c); C.scale.setScalar(cS);
      const tickN = Math.floor(cBits);
      cIdx.forEach(([x, y, z], i) => {
        const bit = hash(i * 7.3 + tickN * 13.1) > 0.62 ? 1 : 0, lit = bit * act * (1 - 0.6 * M.c);
        const pop = 1 + 0.06 * lit * (1 - M.c);
        tmpP.set(x * gap * pop, y * gap * pop, z * gap * pop);
        cMesh.setMatrixAt(i, tmpM.compose(tmpP, tmpQ.identity(), tmpS.setScalar(1)));
        cMesh.setColorAt(i, tmpC.copy(cDark).lerp(cLit, lit * 0.85 + 0.18 * settle));
      });
      cMesh.instanceMatrix.needsUpdate = true; cMesh.instanceColor.needsUpdate = true;
      cEdges.scale.setScalar(0.96); cEdges.material.opacity = 0.85 * settle;

      // Agents: the lights run along each row; at the core the board lies flat as the base.
      aChase += dt * 7 * act;
      for (let r = 0; r < aRows; r++) for (let c = 0; c < aCols; c++) {
        const head = (aChase + r * 1.7) % aCols, back = (head - c + aCols) % aCols, I = Math.max(0, 1 - back / 2.4);
        leds.setColorAt(r * aCols + c, tmpC.copy(aDark).lerp(aLit, I * (0.12 + 0.88 * act)));
      }
      leds.instanceColor.needsUpdate = true;
      A.scale.setScalar(lerp(objs[2].S, L.narrow ? 0.46 : 0.5, shrink(M.a)));
      aTilt.quaternion.slerpQuaternions(aTiltQ, flatQ, M.a);
      if (M.a > 0) { const p = objs[2].curve.getPointAt(M.a); A.position.set(p.x, lerp(p.y, L.core.y - L.E * 0.95, ease(sg(0.75, 0.82))), p.z); }

      // Pulses along the live pathways.
      let pi = 0;
      const pulsing = path > 0.98 && merge < 0.95;
      objs.forEach((o) => {
        for (let k = 0; k < 3; k++, pi++) {
          const joins = o.k !== "q" || qOn, u = ((now * 0.45 + k / 3) % 1);
          const show = pulsing && joins && u > M[o.k];
          if (show) o.curve.getPointAt(u, tmpP); else tmpP.set(0, -50, 0);
          pulses.setMatrixAt(pi, tmpM.compose(tmpP, tmpQ.identity(), tmpS.setScalar(show ? 1 : 0.0001)));
        }
      });
      pulses.instanceMatrix.needsUpdate = true;

      // The core: glow, check ring, the mark's red point; the verified moment turns the ring red.
      glow.material.opacity = 0.1 * settle * (1 + 0.15 * Math.sin(now * 1.6)); glow.scale.setScalar(3.2 * L.E / 0.58);
      checkMat.opacity = settle; checkRing.visible = settle > 0.01;
      checkRing.scale.setScalar(L.ringR + 0.14 + 0.06 * Math.sin(Math.PI * ok));
      checkMat.color.setHex(ok > 0.02 ? RED : 0xa3a5aa); checkRing.rotation.z = 0;
      checkRing.quaternion.copy(camera.quaternion);
      dot.visible = ok > 0.01; dot.scale.setScalar(Math.max(0.001, ok * (1 + 0.25 * Math.sin(Math.PI * ok))));
      dotLine.material.opacity = 0.85 * ok;
      coreSh.material.opacity = settle;

      // Overlays: QISC under the core, "Verified" at the top of the check ring.
      v.copy(L.core); v.y = L.core.y - L.E * 2.05; place(ov.x, v, settle);
      v.copy(L.core).addScaledVector(L.up, L.ringR + 0.34); place(ov.ok, v, ok);

      // Captions and, while the person is playing it, haptics at the key moments.
      const k = capAt(rt);
      setCaption(k);
      if (k !== lastCap) { if (playing && lastCap >= 0) (k === 4 || k === 3 ? doubleTick : tick)(); lastCap = k; }
    }

    // HTML labels follow points in the scene; style is written only when it changes.
    function place(el, p, a) {
      if (!el) return;
      tmpP.copy(p).project(camera);
      const x = Math.round((tmpP.x + 1) * 0.5 * L.w), y = Math.round((1 - tmpP.y) * 0.5 * L.h), o = Math.round(clamp(a) * 100) / 100;
      const key = `${x},${y},${o}`;
      if (el._k === key) return; el._k = key;
      el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`; el.style.opacity = o;
    }

    // ---- sizing: pixel ratio capped (2 desktop, 1.5 phone); resize only on real changes --------------------------------
    let running = false, rtShown = still ? 1 : 0;
    const size = { w: 0, h: 0, dpr: 0 };
    const fit = () => {
      const r = stage.getBoundingClientRect(), dpr = Math.min(phone ? 1.5 : 2, devicePixelRatio || 1);
      const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
      if (w === size.w && h === size.h && dpr === size.dpr) return;
      Object.assign(size, { w, h, dpr });
      renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
      layout(w, h);
      renderer.render(scene, camera);
    };
    let fitQueued = 0;
    new ResizeObserver(() => { if (!fitQueued) fitQueued = requestAnimationFrame(() => { fitQueued = 0; fit(); }); }).observe(stage);
    fit();
    reapply = () => { draw(rtShown, 0, 2.2); renderer.render(scene, camera); };

    if (still) { setCaption(4); draw(1, 0, 2.2); renderer.render(scene, camera); fig.classList.add("tt-ready"); return; }

    // ---- scroll -> story time. Anchors are the three headings crossing the reading line; cached on resize. ---------
    let anchors = [[0, 0], [1, 1]];
    const measure = () => {
      const vh = innerHeight, mobile = matchMedia("(max-width: 800px)").matches;
      const pin = fig.closest(".pin"), pinBottom = mobile && pin ? 56 + pin.offsetHeight : 0;
      const read = mobile ? pinBottom + (vh - pinBottom) * 0.45 : vh * 0.5;
      const mid = (el) => { const r = el.getBoundingClientRect(); return r.top + scrollY + r.height / 2; };
      const [h1, h2, h3] = heads.map(mid);
      const a = [[h1 - read - 0.55 * vh, 0], [h1 - read, 0.2], [h2 - read - 0.3 * vh, 0.5], [h2 - read, 0.66], [h3 - read - 0.05 * vh, 0.93], [h3 - read + 0.2 * vh, 1]];
      for (let i = 1; i < a.length; i++) a[i][0] = Math.max(a[i][0], a[i - 1][0] + 1);
      anchors = a;
    };
    let mQueued = 0; const queueMeasure = () => { if (!mQueued) mQueued = requestAnimationFrame(() => { mQueued = 0; measure(); }); };
    new ResizeObserver(queueMeasure).observe(story); addEventListener("resize", queueMeasure, { passive: true });
    measure();
    let pinned = null;
    const target = () => {
      if (pinned != null) return pinned;
      const y = scrollY;
      if (y <= anchors[0][0]) return 0;
      for (let i = 1; i < anchors.length; i++) if (y <= anchors[i][0]) { const [y0, r0] = anchors[i - 1], [y1, r1] = anchors[i]; return lerp(r0, r1, (y - y0) / (y1 - y0)); }
      return 1;
    };
    rtShown = target();

    // ---- replay: plays the whole story in place; scrolling takes over again ------------------------------------------
    let playT = 0, playY = 0;
    playBtn?.addEventListener("click", () => { playing = true; playT = 0; playY = scrollY; rtShown = 0; playBtn.textContent = "Playing"; playBtn.setAttribute("aria-pressed", "true"); });
    const stopPlay = () => { playing = false; playBtn.textContent = "Replay"; playBtn.setAttribute("aria-pressed", "false"); };

    // About 60 renders a second: on 90 to 144 Hz screens the extra frames cost battery and add nothing here.
    let acc = 1;
    onScreenLoop(stage, (dt0, now) => {
      running = true;
      acc += dt0; if (acc < 0.0105) return;   // 60 Hz: every frame; 120 Hz: every other (60); 144 Hz: every other (72)
      const dt = Math.min(0.05, acc); acc = 0;
      if (playing) {
        playT += dt / 9; rtShown = Math.min(1, playT);
        if (Math.abs(scrollY - playY) > 60) stopPlay();
        else if (playT >= 1.25) stopPlay();
      } else rtShown += (target() - rtShown) * (1 - Math.exp(-dt * 5));
      draw(rtShown, dt, now);
      typeStep(dt);
      renderer.render(scene, camera);
    });
    fig.classList.add("tt-ready");
    // A test hook for the preview's own checks (fps, screenshots): pins the story time.
    window.qiscThreeTech.seek = (r) => { pinned = r == null ? null : +r; if (pinned != null) rtShown = pinned; };
  }
}
