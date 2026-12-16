// story.js — "The Keeper Who Never Saw the Sea", an Ink Diorama short. 30 s, 1080x1920, one continuous shot.
// Everything here is a pure function of t (seconds). Times come from the narration's word timings (narration.words.json, made by tools/voice.py).
import * as THREE from 'three';
import { InkPrint, LAYER, toon, solid } from '../../engine/ink.js';
import { Rail, Rain, Rings, Sea, glow, strokeTex, ease, ramp01, lerp, clamp, rng } from '../../engine/kit.js';
import { C, makeKeeper, makeTownsfolk, makeFisherman } from './cast.js';

export const DURATION = 30.0;

// ---------- cue sheet: every visual event keyed to a word (word time - 0..3 frames) ----------
export const CUE = {
  blind: 4.45, enter: 5.6, climb0: 6.3, climb1: 10.0, light: 10.2,
  storm0: 13.1, thunder: 13.85, broke: 15.72, boat: 16.75, town: 19.7, ran: 20.25, didnt: 21.8,
  grab: 23.15, strikes: [24.62, 25.92, 27.22, 28.52], see: 25.6, hear: 29.1,
};

// ---------- the boat's course: toward the rocks, then (after the first ring reaches it) away to the harbour ----------
export function boatAt(t) {
  if (t < 25.4) { const k = ramp01(t, 0, 25.4), kk = 1 - (1 - k) ** 1.6; return new THREE.Vector3(lerp(40, 17.5, kk), 0, lerp(86, 36, kk)); }
  const u = ease(t, 25.4, 31.5), P = [[17.5, 36], [15.6, 31.6], [7, 29.5], [-12, 31]];
  const b = (i) => (1 - u) ** 3 * P[0][i] + 3 * (1 - u) ** 2 * u * P[1][i] + 3 * (1 - u) * u * u * P[2][i] + u ** 3 * P[3][i];
  return new THREE.Vector3(b(0), 0, b(1));
}
// the boat comes straight at us; we stand just behind the rocks it's heading for
const boatKey = (t, pos, fov) => { const p = boatAt(t); return { t, pos, look: [p.x - 1.5, -0.2, p.z - 4], fov, focus: p.distanceTo(new THREE.Vector3(...pos)), dof: 7 }; };

// the last shot: beside the boat, on the fisherman, the lighthouse behind him
const finKey = (t, dx, up, back) => { const p = boatAt(t); return { t, pos: [p.x + 1.9 + dx, up, p.z + back], look: [p.x + 1.9, 1.9, p.z], fov: 38, focus: back, dof: 10 }; };

// ---------- camera: ONE take, no cuts. Glides between story beats; every hold creeps. ----------
// focus = metres to the subject, dof = lens blur strength (0 on wides). The climb (6.3-10 s) is a procedural spin (see seek).
const RAIL = new Rail([
  { t: 0.0, pos: [15, 2.0, 46], look: [0, 10, 0], fov: 36, focus: 45, dof: 0 },
  { t: 2.9, pos: [3.7, 2.3, 9.6], look: [1.2, 2.0, 3.8], fov: 32, focus: 6.2, dof: 8 },
  { t: 4.6, pos: [1.9, 2.62, 6.0], look: [1.2, 2.52, 3.8], fov: 30, focus: 2.3, dof: 16 },
  { t: 5.9, pos: [2.5, 2.8, 7.6], look: [0.8, 2.3, 1.6], fov: 40, focus: 5.0, dof: 10 },
  { t: 6.3, pos: [2.5, 2.8, 7.6], look: [0.8, 2.3, 1.6], fov: 50, focus: 4.0, dof: 10 },
  { t: 9.0, pos: [3.6, 15.6, 8.8], look: [0.4, 15.4, 0.6], fov: 46, focus: 8.5, dof: 8 },
  { t: 10.0, pos: [2.3, 20.9, 6.2], look: [0.2, 20.2, 1.0], fov: 46, focus: 4.5, dof: 10 },
  { t: 10.7, pos: [1.6, 22.4, 5.0], look: [-0.25, 20.25, 1.2], fov: 40, focus: 4.3, dof: 10 },
  { t: 12.9, pos: [24, 27, 42], look: [0, 17, 2], fov: 40, focus: 50, dof: 0 },
  { t: 15.2, pos: [1.5, 22.3, 4.9], look: [-0.25, 20.3, 1.2], fov: 40, focus: 4.2, dof: 10 },
  boatKey(17.3, [10.6, 2.7, 12.6], 34),
  boatKey(19.0, [10.9, 2.6, 13.4], 34),
  { t: 20.0, pos: [-14.2, 2.6, 16.4], look: [-21.6, 1.6, 8.6], fov: 38, focus: 9, dof: 7 },
  { t: 21.1, pos: [-15.0, 2.3, 15.0], look: [-21.0, 1.7, 9.4], fov: 36, focus: 8, dof: 8 },
  { t: 21.95, pos: [4.65, 2.62, 8.75], look: [3.4, 2.5, 6.2], fov: 30, focus: 2.8, dof: 16 },
  { t: 23.5, pos: [6.5, 3.0, 10.6], look: [3.8, 2.8, 6.3], fov: 38, focus: 5.2, dof: 10 },
  { t: 25.3, pos: [6.1, 2.9, 9.9], look: [3.8, 2.8, 6.3], fov: 38, focus: 4.6, dof: 10 },
  { t: 26.7, pos: [11, 13, 24], look: [6, 0, 13], fov: 44, focus: 14, dof: 0 },
  finKey(28.35, 1.3, 2.3, 6.2), finKey(30.0, 1.5, 2.5, 5.6),
], { creep: 0.14, kicks: [{ t: CUE.thunder, amp: 1 }, { t: CUE.broke, amp: 1.4 }, ...CUE.strikes.map(t => ({ t, amp: 0.5 }))] });

// ---------- light: dusk (0-13 s) -> storm night (13-30 s) ----------
const DUSK = { top: '#6A78F2', hor: '#FFB48A', sun: '#FFD3A2', sunI: 2.7, hemiSky: '#E2D6FF', hemiGnd: '#4A63FF', hemiI: 1.2, fog: '#F8C29E', sea: '#4560E0', tint: [1, 0.95, 0.88] };
const STORM = { top: '#3B2F94', hor: '#E8738A', sun: '#D2C6FF', sunI: 1.5, hemiSky: '#B9AEFF', hemiGnd: '#3A3696', hemiI: 1.35, fog: '#8A6FC6', sea: '#4A4FC4', tint: [0.9, 0.86, 1.0] };
const mixC = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k);

export function build(canvas, W, H) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const print = new InkPrint(renderer, W, H, { inkPx: 4.2 });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, W / H, 0.1, 900);
  scene.fog = new THREE.Fog(DUSK.fog, 70, 300);

  // sky: a gradient canvas repainted per frame
  const skyCv = document.createElement('canvas'); skyCv.width = 4; skyCv.height = 256;
  const skyTex = new THREE.CanvasTexture(skyCv); skyTex.colorSpace = THREE.SRGBColorSpace; scene.background = skyTex;

  const sun = new THREE.DirectionalLight(DUSK.sun, DUSK.sunI); sun.position.set(-40, 34, 36); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 160 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006;
  sun.target.position.set(-6, 0, 8); scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(DUSK.hemiSky, DUSK.hemiGnd, DUSK.hemiI); scene.add(hemi);
  const lampLight = new THREE.PointLight('#FFD43B', 0, 40, 1.6); lampLight.position.set(0, 20.4, 0); scene.add(lampLight);
  const stairLight = new THREE.PointLight('#FFC46B', 0, 9, 1.2); scene.add(stairLight);
  const inside = new THREE.PointLight('#FFD9A0', 5, 9, 1.0); inside.position.set(0, 3.2, -0.6); scene.add(inside);
  const townLight = new THREE.PointLight('#FFB84D', 0, 22, 1.5); townLight.position.set(-22, 4, 10); scene.add(townLight);

  const R = rng(11);
  const jitter = (geo, amt, seed) => { const r = rng(seed), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { p.setXYZ(i, p.getX(i) + (r() - .5) * amt, p.getY(i) + (r() - .5) * amt * 0.6, p.getZ(i) + (r() - .5) * amt); } geo.computeVertexNormals(); return geo; };

  // ---- sea ----
  const sea = new Sea(520, 230, DUSK.sea); sea.mat.emissiveMap = strokeTex('#000000', '#ffffff', 'waves', 60); sea.mat.emissiveMap.repeat.set(70, 70); sea.mat.emissive.set('#ffffff'); sea.mat.emissiveIntensity = 0.35; scene.add(sea.mesh);

  // ---- the headland ----
  const land = new THREE.Group();
  const rockG = jitter(new THREE.CylinderGeometry(8.6, 10.2, 4.2, 16, 2), 1.0, 3); rockG.translate(0, -1.1, 0);
  land.add(new THREE.Mesh(rockG, toon(C.rock, { flatShading: true })));
  const gt = strokeTex('#ffffff', '#2f6e4e', 'grass', 160); gt.repeat.set(6, 6);
  const grass = new THREE.Mesh(jitter(new THREE.CylinderGeometry(8.4, 8.8, 0.5, 16, 1), 0.35, 4), toon(C.green, { flatShading: true, map: gt })); grass.position.y = 0.8; land.add(grass);
  scene.add(solid(land));

  // ---- the lighthouse: a cutaway (front opened like a doll's house), coral and paper bands ----
  const tower = new THREE.Group(); const GAP = 0.72;
  const bands = 6, H0 = 1.0, H1 = 19.2;
  for (let i = 0; i < bands; i++) {
    const y0 = lerp(H0, H1, i / bands), y1 = lerp(H0, H1, (i + 1) / bands), r0 = lerp(3.3, 2.5, i / bands), r1 = lerp(3.3, 2.5, (i + 1) / bands);
    const g = new THREE.CylinderGeometry(r1, r0, y1 - y0, 48, 1, true, GAP, Math.PI * 2 - GAP * 2); g.translate(0, (y0 + y1) / 2, 0);
    tower.add(new THREE.Mesh(g, toon(i % 2 ? C.paper : C.coral, { side: THREE.DoubleSide })));
  }
  // wall thickness edges on the cut so it reads as a cut-away model
  for (const s of [-1, 1]) {
    const a = GAP * s; const sh = new THREE.Shape(); sh.moveTo(3.3, H0); sh.lineTo(2.5, H1); sh.lineTo(2.2, H1); sh.lineTo(2.95, H0);
    const g = new THREE.ShapeGeometry(sh); const m = new THREE.Mesh(g, toon(C.paper, { side: THREE.DoubleSide })); m.rotation.y = a - Math.PI / 2; tower.add(m);
  }
  const inner = new THREE.CylinderGeometry(2.25, 3.0, H1 - H0, 48, 1, true, GAP, Math.PI * 2 - GAP * 2); inner.translate(0, (H0 + H1) / 2, 0);
  tower.add(new THREE.Mesh(inner, toon('#F2DDA4', { side: THREE.BackSide })));
  // spiral stairs around a column
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, H1 - H0, 8), toon(C.ink)); col.position.y = (H0 + H1) / 2; tower.add(col);
  const STEPS = 44, STEP_A = 0.3;
  const stepG = new THREE.BoxGeometry(1.9, 0.16, 0.62);
  for (let i = 0; i < STEPS; i++) {
    const a = 0.55 + i * STEP_A, y = 1.2 + i * (H1 - 1.1) / (STEPS - 1), r = lerp(2.75, 2.1, y / H1) / 2 + 0.25;
    const s = new THREE.Mesh(stepG, toon(i % 2 ? C.deep : C.cobalt)); s.position.set(Math.sin(a) * (r + 0.25), y, Math.cos(a) * (r + 0.25)); s.rotation.y = a + Math.PI / 2; tower.add(s);
  }
  // the number on the top landing: "212"
  const numCv = document.createElement('canvas'); numCv.width = 512; numCv.height = 256; const nc = numCv.getContext('2d');
  nc.fillStyle = '#0B0F1E'; nc.font = '900 190px Unbounded, Arial Black, sans-serif'; nc.textAlign = 'center'; nc.textBaseline = 'middle'; nc.fillText('212', 256, 140);
  const numTex = new THREE.CanvasTexture(numCv); numTex.colorSpace = THREE.SRGBColorSpace;
  const num = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.85), new THREE.MeshBasicMaterial({ map: numTex, transparent: true, depthWrite: false })); num.position.set(-0.9, 18.1, -2.0); num.rotation.y = 0.42; num.layers.set(LAYER.FX); scene.add(num);
  // gallery, lamp room, roof
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(3.25, 3.25, 0.35, 48), toon(C.deep)); floor.position.y = H1 + 0.05; tower.add(floor);
  const rail = new THREE.Mesh(new THREE.TorusGeometry(3.15, 0.07, 6, 64), toon(C.ink)); rail.rotation.x = Math.PI / 2; rail.position.y = H1 + 1.15; tower.add(rail);
  for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.0, 5), toon(C.ink)); p.position.set(Math.sin(a) * 3.15, H1 + 0.7, Math.cos(a) * 3.15); tower.add(p); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.2; const p = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.5, 0.09), toon(C.ink)); p.position.set(Math.sin(a) * 1.65, H1 + 1.45, Math.cos(a) * 1.65); tower.add(p); }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.1, 1.6, 24), toon(C.deep)); roof.position.y = H1 + 3.5; tower.add(roof);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), toon(C.ink)); ball.position.y = H1 + 4.4; tower.add(ball);
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 0.9, 12), toon(C.ink)); ped.position.y = H1 + 0.65; tower.add(ped);
  scene.add(solid(tower));
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.65, 2.4, 32, 1, true), new THREE.MeshBasicMaterial({ color: '#cfe0ff', transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }));
  glass.position.y = H1 + 1.45; glass.layers.set(LAYER.FX); scene.add(glass);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.5, 24, 16), new THREE.MeshBasicMaterial({ color: '#7d6c3a' })); lamp.position.set(0, 20.4, 0); lamp.layers.set(LAYER.WORLD); scene.add(lamp);
  const lampGlow = glow('#FFD43B', 9); lampGlow.position.copy(lamp.position); scene.add(lampGlow);
  const beamG = new THREE.ConeGeometry(4.5, 70, 32, 1, true); beamG.translate(0, -35, 0); beamG.rotateX(-Math.PI / 2);
  const beam = new THREE.Mesh(beamG, new THREE.MeshBasicMaterial({ color: '#FFD43B', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  beam.position.copy(lamp.position); beam.layers.set(LAYER.FX); scene.add(beam);
  // shards for the broken lamp
  const shards = Array.from({ length: 14 }, (_, i) => { const r = rng(40 + i); const m = new THREE.Mesh(new THREE.TetrahedronGeometry(0.12 + r() * 0.12), new THREE.MeshBasicMaterial({ color: '#dfe8ff' })); m.userData = { v: [(r() - .5) * 6, 2 + r() * 3, (r() - .2) * 6], s: r() * 9 }; m.layers.set(LAYER.FX); scene.add(m); return m; });

  // ---- the bell on its frame at the sea-side edge, the cane leaning on it ----
  const BELL = new THREE.Vector3(4.6, 1.0, 6.6);
  const frame = new THREE.Group(); frame.position.copy(BELL); frame.rotation.y = -0.65;
  for (const x of [-1.0, 1.0]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.4, 0.22), toon('#9a5d3c')); p.position.set(x, 1.7, 0); frame.add(p); }
  const beamT = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.26, 0.3), toon('#9a5d3c')); beamT.position.y = 3.35; frame.add(beamT);
  const bellPivot = new THREE.Group(); bellPivot.position.y = 3.2; frame.add(bellPivot);
  const prof = [[0, -1.25], [0.78, -1.25], [0.72, -1.1], [0.58, -0.7], [0.5, -0.2], [0.42, 0.05], [0.2, 0.15], [0, 0.17]].map(([x, y]) => new THREE.Vector2(x, y));
  const bellM = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), toon(C.yellow, { side: THREE.DoubleSide })); bellM.position.y = 0.0; bellPivot.add(bellM);
  const clap = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), toon(C.ink)); clap.position.y = -1.15; bellPivot.add(clap);
  const lever = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 1.2), toon(C.ink)); lever.position.set(0, 0.15, 0.55); bellPivot.add(lever);
  const cane = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.5, 6), toon(C.white)); cane.position.set(1.18, 0.72, 0.2); cane.rotation.z = 0.18; frame.add(cane);
  const caneTip = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.037, 0.2, 6), toon(C.coral)); caneTip.position.set(1.05, 0.06, 0.2); caneTip.rotation.z = 0.18; frame.add(caneTip);
  scene.add(solid(frame));
  const rope = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: '#E9D3A0', linewidth: 2 }));
  rope.layers.set(LAYER.FX); rope.frustumCulled = false; scene.add(rope);
  const rings = new Rings(CUE.strikes, [BELL.x, 0.25, BELL.z], { speed: 16, life: 4.6, width: 0.55 }); scene.add(rings.group);

  // ---- the rocks the boat is heading for ----
  const ROCKS = new THREE.Vector3(12, 0, 22);
  const rocks = new THREE.Group();
  for (let i = 0; i < 9; i++) { const r = rng(60 + i); const g = jitter(new THREE.DodecahedronGeometry(0.5 + r() * 0.9, 0), 0.3, 70 + i); g.computeBoundingSphere(); const m = new THREE.Mesh(g, toon('#7E8AB8', { flatShading: true })); m.position.set(ROCKS.x + (r() - .5) * 9, -0.3 + r() * 0.5, ROCKS.z + (r() - .5) * 6); m.scale.y = 0.8 + r() * 0.8; rocks.add(m); }
  scene.add(solid(rocks));
  const foam = rocks.children.map((rk, i) => { const m = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.1, 40), new THREE.MeshBasicMaterial({ color: C.paper, transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.set(rk.position.x, 0.35, rk.position.z); m.layers.set(LAYER.FX); scene.add(m); return m; });

  // ---- the fishing boat ----
  const boat = new THREE.Group();
  const hullSh = new THREE.Shape(); hullSh.moveTo(-1.3, 0.9); hullSh.lineTo(1.3, 0.9); hullSh.quadraticCurveTo(1.15, -0.2, 0, -0.45); hullSh.quadraticCurveTo(-1.15, -0.2, -1.3, 0.9);
  const hullG = new THREE.ExtrudeGeometry(hullSh, { depth: 5.2, bevelEnabled: false }); hullG.translate(0, 0, -2.6);
  const hp = hullG.attributes.position; for (let i = 0; i < hp.count; i++) { const z = hp.getZ(i), k = clamp((z - 1.2) / 1.4); hp.setX(i, hp.getX(i) * (1 - 0.85 * k)); } hullG.computeVertexNormals();
  boat.add(new THREE.Mesh(hullG, toon(C.coral)));
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 1.3), toon(C.paper)); cabin.position.set(0, 1.45, 0.1); boat.add(cabin);
  const croof = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.16, 1.5), toon(C.deep)); croof.position.set(0, 2.05, 0.1); boat.add(croof);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.6, 6), toon(C.ink)); mast.position.set(0, 2.6, 1.5); boat.add(mast);
  scene.add(solid(boat));
  const boatGlow = glow('#FFD43B', 2.4); scene.add(boatGlow);
  const boatLamp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshBasicMaterial({ color: '#FFD43B' })); boatLamp.layers.set(LAYER.FX); scene.add(boatLamp);

  // ---- the town across the water ----
  const TOWN = new THREE.Vector3(-26, 0, 6);
  const town = new THREE.Group();
  const tl = new THREE.Mesh(jitter(new THREE.CylinderGeometry(12, 13.5, 3.4, 18, 1), 0.8, 90), toon(C.rock, { flatShading: true })); tl.position.set(TOWN.x, -0.7, TOWN.z); town.add(tl);
  const tg = new THREE.Mesh(jitter(new THREE.CylinderGeometry(11.8, 12, 0.5, 18, 1), 0.3, 91), toon(C.sand, { flatShading: true })); tg.position.set(TOWN.x, 0.95, TOWN.z); town.add(tg);
  const windows = [];
  const HOUSES = [[-30, 0, 1.2, C.paper, C.deep], [-25.5, -2, 0.6, C.coral, C.ink], [-21, 1.0, -0.4, C.sand, C.deep], [-33, 6, 0.8, C.yellow, C.deep], [-28, 9.5, 0.3, C.paper, C.coral], [-31, -3.5, -0.6, C.cobalt, C.ink], [-34.5, 1.5, 1.0, C.coral, C.deep]];
  for (const [x, z, ry, wall, roofC] of HOUSES) {
    const r = rng(Math.abs(x * 13 + z));
    const h = new THREE.Group(); h.position.set(x, 1.2, z); h.rotation.y = ry;
    const w = 2.6 + r() * 1.4, d = 2.4 + r() * 1.0, hh = 2.2 + r() * 1.4;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), toon(wall)); body.position.y = hh / 2; h.add(body);
    const rs = new THREE.Shape(); rs.moveTo(-w / 2 - 0.2, 0); rs.lineTo(0, 1.5); rs.lineTo(w / 2 + 0.2, 0);
    const rg = new THREE.ExtrudeGeometry(rs, { depth: d + 0.3, bevelEnabled: false }); rg.translate(0, hh, -(d + 0.3) / 2);
    h.add(new THREE.Mesh(rg, toon(roofC)));
    const ch = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.0, 0.4), toon(C.ink)); ch.position.set(w * 0.25, hh + 1.0, 0); h.add(ch);
    for (const wx of [-w / 4, w / 4]) { const win = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.65), new THREE.MeshBasicMaterial({ color: '#3a3f6a' })); win.position.set(wx, hh * 0.58, d / 2 + 0.01); h.add(win); windows.push(win); }
    town.add(h);
  }
  scene.add(solid(town));

  // ---- cast ----
  const keeper = makeKeeper(); scene.add(keeper.group);
  const fisher = makeFisherman(); scene.add(fisher.group);
  const folk = makeTownsfolk(); folk.forEach(f => scene.add(f.group));
  const torches = folk.map(() => { const g = glow('#FFB23B', 1.8); scene.add(g); return g; });
  const flames = folk.map(() => { const m = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.38, 8), new THREE.MeshBasicMaterial({ color: '#FFD43B' })); m.layers.set(LAYER.FX); scene.add(m); return m; });
  const rain = new Rain(2600, [46, 34, 46], 0xeef0f7, 1.5); scene.add(rain.obj);

  // ---------- paths ----------
  const stairAt = (k) => { const i = k * (STEPS - 1), a = 0.55 + i * STEP_A, y = 1.2 + i * (H1 - 1.1) / (STEPS - 1) + 0.08, r = 1.45; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
  const FOLK = [[-25.0, 5.0, -21.0, 8.6, 0.0], [-24.0, 3.5, -20.0, 7.6, 0.12], [-25.5, 7.5, -21.6, 10.6, 0.25], [-26.0, 9.5, -22.4, 12.2, 0.05], [-23.0, 6.0, -19.4, 9.6, 0.35], [-24.5, 1.5, -20.6, 5.4, 0.2], [-27.0, 4.0, -22.8, 7.0, 0.4], [-23.5, 9.5, -20.2, 12.6, 0.3]];

  // ---------- one frame ----------
  function seek(t) {
    const night = ease(t, CUE.storm0, CUE.storm0 + 1.6);
    const flash = Math.max(0, 1 - Math.abs(t - CUE.thunder) * 9) + Math.max(0, 1 - Math.abs(t - CUE.thunder - 0.25) * 12) * 0.6;
    const L = (k) => mixC(DUSK[k], STORM[k], night);
    // sky + fog
    const sc = skyCv.getContext('2d'), gr = sc.createLinearGradient(0, 0, 0, 256);
    const top = L('top').lerp(new THREE.Color('#C9D2FF'), flash * 0.7), hor = L('hor').lerp(new THREE.Color('#EEF0F7'), flash * 0.6);
    gr.addColorStop(0, '#' + top.getHexString()); gr.addColorStop(0.72, '#' + hor.getHexString()); gr.addColorStop(1, '#' + hor.getHexString());
    sc.fillStyle = gr; sc.fillRect(0, 0, 4, 256); skyTex.needsUpdate = true;
    scene.fog.color.copy(L('fog')); scene.fog.near = lerp(70, 40, night); scene.fog.far = lerp(300, 190, night);
    sun.color.copy(L('sun')); sun.intensity = lerp(DUSK.sunI, STORM.sunI, night) + flash * 2.5;
    hemi.color.copy(L('hemiSky')); hemi.groundColor.copy(L('hemiGnd')); hemi.intensity = lerp(DUSK.hemiI, STORM.hemiI, night) + flash;
    sea.mat.color.copy(L('sea'));
    sea.update(t, lerp(0.7, 2.3, night));

    // lamp: lit at 10.2, breaks at 15.72 (three flickers, then dark)
    let lit = ease(t, CUE.light, CUE.light + 0.35);
    if (t > CUE.broke) { const d = t - CUE.broke, fl = [1, 0, 0.8, 0, 0, 0.5, 0, 0]; lit = d < 0.53 ? fl[Math.floor(d * 15)] ?? 0 : 0; }
    lamp.material.color.copy(mixC('#7d6c3a', '#FFF3B0', lit));
    lampGlow.material.opacity = lit; lampGlow.scale.setScalar(8 + 2 * Math.sin(t * 7));
    lampLight.intensity = lit * 60;
    beam.material.opacity = lit * lerp(0.16, 0.24, night) * ease(t, CUE.light, CUE.light + 0.8);
    beam.rotation.y = (t - CUE.light) * 0.95 + 2.2;
    shards.forEach(m => { const d = t - CUE.broke; m.visible = d > 0 && d < 2.5; if (!m.visible) return; const [vx, vy, vz] = m.userData.v; m.position.set(vx * d, 20.6 + vy * d - 4.9 * d * d, vz * d); m.rotation.set(d * m.userData.s, d * 3, 0); });

    // town windows: glow at dusk, brighter at night; torches 19.7+
    const win = mixC('#3a3f6a', '#FFD43B', clamp(0.35 + night));
    windows.forEach((w, i) => w.material.color.copy(win).multiplyScalar(i % 3 === 1 ? 0.7 : 1));
    townLight.intensity = night * 14 * ease(t, CUE.town, CUE.ran + 0.6);

    // camera
    const cam = RAIL.apply(camera, t);
    print.u.focus.value = cam.focus; print.u.dofK.value = cam.dof;
    if (t > CUE.climb0 - 0.5 && t < CUE.climb1 + 0.7) {
      // the climb: the camera stands on the far side of the stairwell and turns with him as he spirals up
      const k = clamp(ramp01(t, CUE.climb0, CUE.climb1)), i = k * (STEPS - 1), a = 0.55 + i * STEP_A, y = 1.2 + i * (H1 - 1.1) / (STEPS - 1);
      const kp = new THREE.Vector3(Math.sin(a) * 1.45, y + 1.05, Math.cos(a) * 1.45);
      const cp = new THREE.Vector3(Math.sin(a + 2.6) * 0.8, y + 1.55, Math.cos(a + 2.6) * 0.8);
      const w = ease(t, CUE.climb0 - 0.5, CUE.climb0 + 0.3) * (1 - ease(t, CUE.climb1 - 1.1, CUE.climb1 - 0.1));
      camera.position.lerp(cp, w); const lk = cam.look.clone().lerp(kp, w); camera.lookAt(lk);
      camera.fov = lerp(cam.fov, 58, w); camera.updateProjectionMatrix();
      print.u.focus.value = lerp(cam.focus, camera.position.distanceTo(kp), w); print.u.dofK.value = lerp(cam.dof, 7, w);
    }

    // keeper
    const tint = new THREE.Color(...DUSK.tint).lerp(new THREE.Color(...STORM.tint), night);
    if (t < CUE.enter + 0.4) {
      const tap = t > CUE.blind - 0.1 && t < CUE.blind + 0.8 ? Math.abs(Math.sin((t - CUE.blind) * 9)) * 0.012 : 0;
      keeper.set(camera, { pose: 'stand', pos: [1.2, 1.02, 3.8], face: 1, tint: 1, tintCol: tint, bob: tap + Math.sin(t * 2.2) * 0.004 });
    } else if (t < CUE.climb0) {
      const k = ease(t, CUE.enter + 0.4, CUE.climb0), s = stairAt(0);
      keeper.set(camera, { pose: Math.floor(t * 6) % 2 ? 'step1' : 'step2', pos: [lerp(1.2, s[0], k), lerp(1.02, s[1], k), lerp(3.8, s[2], k)], face: -1, tintCol: tint, bob: Math.abs(Math.sin(t * 9.4)) * 0.03 });
    } else if (t < CUE.climb1) {
      const k = ramp01(t, CUE.climb0, CUE.climb1), s = stairAt(k), s2 = stairAt(Math.min(1, k + 0.01));
      const v = new THREE.Vector3(s2[0] - s[0], 0, s2[2] - s[2]).applyQuaternion(camera.quaternion.clone().invert());
      keeper.set(camera, { pose: Math.floor(t * 6.5) % 2 ? 'step1' : 'step2', pos: s, face: v.x >= 0 ? 1 : -1, tintCol: tint, bob: Math.abs(Math.sin(t * 10.2)) * 0.035, lean: 0.05 });
    } else if (t < 17.2) {
      const pose = t < CUE.light + 0.5 ? 'reach' : (t > CUE.broke && t < CUE.broke + 1.2 ? 'startle' : 'stand');
      const warm = mixC('#ffffff', '#ffe7a0', lit * 0.6);
      const top = stairAt(1), g = ease(t, CUE.climb1, CUE.climb1 + 0.35);
      keeper.set(camera, { pose: g < 1 ? (Math.floor(t * 6.5) % 2 ? 'step1' : 'step2') : pose, pos: [lerp(top[0], -0.45, g), lerp(top[1], H1 + 0.23, g), lerp(top[2], 1.85, g)], face: 1, tintCol: tint.clone().multiply(warm).multiplyScalar(1 + lit * 0.35) });
    } else if (t < 21.5) {
      keeper.set(camera, { visible: false, pos: [0, 0, 0] });
    } else {
      const ph = (t - 24.0) / 1.3; // one pull cycle per strike
      let pose = t < CUE.grab ? 'stand' : 'pullUp';
      if (t > CUE.strikes[0] - 0.25) pose = (ph % 1 + 1) % 1 < 0.5 ? 'pullDown' : 'pullUp';
      if (t > CUE.hear - 0.35) pose = 'happy';
      const lean = pose === 'pullDown' ? -0.09 : 0;
      keeper.set(camera, { pose, pos: [3.4, 1.02, 6.2], face: 1, tintCol: tint, lean, bob: pose === 'pullDown' ? -0.02 : 0 });
    }

    // bell swing: strikes at the extremes of the swing
    const sw = t < 24.0 ? 0 : 0.5 * Math.sin(Math.PI * 2 * (t - 24.0) / 2.6 - 0.0) * ease(t, 24.0, 24.6);
    bellPivot.rotation.x = sw; clap.position.z = -sw * 0.25;
    frame.updateMatrixWorld(true);
    const ropeTop = new THREE.Vector3(-1.0, 3.3, 0); frame.localToWorld(ropeTop);
    const pm = keeper.mat.map, P = keeper.poses;
    const handY = pm === P.pullUp ? (975 - 120) / 1000 : pm === P.pullDown || pm === P.happy ? (975 - 575) / 1000 : 0.5;
    const hand = new THREE.Vector3(3.4, 1.02 + 1.75 * handY + keeper.mesh.position.y, 6.2);
    rope.visible = t > 21.5;
    rope.geometry.setFromPoints([ropeTop, t > CUE.grab - 0.05 ? hand : new THREE.Vector3(ropeTop.x, 1.4, ropeTop.z)]);
    rings.update(t);
    { const k = clamp(ramp01(t, CUE.climb0, CUE.climb1)), sp = stairAt(k); stairLight.position.set(sp[0] * 0.4, sp[1] + 1.8, sp[2] * 0.4 + 0.3);
      stairLight.intensity = 9 * ease(t, CUE.enter, CUE.climb0) * (1 - ease(t, CUE.climb1 + 0.4, CUE.climb1 + 1.2)); }

    // boat: lamp swings with the swell, heads for the rocks, then turns away after the first ring reaches it
    const bt = { p: boatAt(t) }, b2 = { p: boatAt(t + 0.05) };
    const sw2 = lerp(0.3, 1.3, night);
    boat.position.set(bt.p.x, sea.heightAt(bt.p.x, bt.p.z, t, sea.amp) - 0.15, bt.p.z);
    boat.rotation.set(Math.sin(t * 1.7) * 0.06 * sw2, Math.atan2(b2.p.x - bt.p.x, b2.p.z - bt.p.z), Math.sin(t * 2.3 + 1) * 0.09 * sw2);
    boat.updateMatrixWorld(true);
    const lampP = new THREE.Vector3(0, 4.3, 1.5); boat.localToWorld(lampP); boatLamp.position.copy(lampP); boatGlow.position.copy(lampP);
    const deck = new THREE.Vector3(0.0, 0.95, -1.75); boat.localToWorld(deck);
    const heard = t > CUE.strikes[0] + 1.9;
    fisher.set(camera, { pose: heard ? 'hear' : 'worry', pos: deck.toArray(), face: 1, tintCol: tint.clone().multiplyScalar(1.05), lean: boat.rotation.z * 0.6 });
    boatGlow.material.opacity = 0.9; boatGlow.scale.setScalar(2.2 + Math.sin(t * 5) * 0.2);

    // townsfolk: run to the shore with torches from "town" on
    folk.forEach((f, i) => {
      const [x0, z0, x1, z1, dl] = FOLK[i]; const k = ease(t, CUE.town + dl, CUE.didnt + 0.9 + dl);
      const on = t > CUE.town - 0.3;
      const pos = [lerp(x0, x1, k), 1.2, lerp(z0, z1, k)];
      const running = k > 0.01 && k < 0.99;
      f.set(camera, { visible: on, pose: running && Math.floor(t * 7 + i) % 2 ? 'run2' : 'run1', pos, face: 1, tintCol: tint.clone().multiplyScalar(1.15), bob: running ? Math.abs(Math.sin(t * 11 + i)) * 0.04 : 0 });
      // torch flame at the card's top-right (design px 456,236)
      const fl = flames[i], g = torches[i]; fl.visible = g.visible = on;
      if (on) { const right = new THREE.Vector3(1, 0, 0).applyQuaternion(f.mesh.getWorldQuaternion(new THREE.Quaternion())); const p = new THREE.Vector3(...pos).addScaledVector(right, (456 - 300) / 600 * 1.55 * 0.6).add(new THREE.Vector3(0, (975 - 236) / 1000 * 1.55 + f.mesh.position.y + 0.12, 0)); fl.position.copy(p); g.position.copy(p); g.material.opacity = 0.85 + Math.sin(t * 19 + i) * 0.15; fl.scale.y = 1 + Math.sin(t * 23 + i * 2) * 0.25; }
    });

    foam.forEach((m, i) => { const k = 1.1 + 0.35 * Math.sin(t * 2.4 + i * 1.7); m.scale.setScalar(k * rocks.children[i].geometry.boundingSphere.radius * (1.1 + 0.3 * night)); m.material.opacity = 0.25 + 0.2 * night; });
    // the last shot: settle in front of the fisherman, the lighthouse (and the keeper at his bell) behind him
    { const w = ease(t, 26.9, 28.4);
      if (w > 0) {
        const fp = fisher.group.position.clone(), away = new THREE.Vector3(fp.x - 2, 0, fp.z - 4).normalize(), side = new THREE.Vector3(-away.z, 0, away.x);
        const cp = fp.clone().addScaledVector(away, 4.6 - 0.25 * ramp01(t, 28.4, 30)).addScaledVector(side, -0.9); cp.y = fp.y + 1.55;
        const lk = fp.clone().add(new THREE.Vector3(0, 1.75, 0)).addScaledVector(away, -6);
        const cur = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).multiplyScalar(12).add(camera.position);
        camera.position.lerp(cp, w); camera.lookAt(cur.lerp(lk, w)); camera.fov = lerp(camera.fov, 40, w); camera.updateProjectionMatrix();
        print.u.focus.value = lerp(print.u.focus.value, 4.6, w); print.u.dofK.value = lerp(print.u.dofK.value, 6, w);
        for (const c of [fisher, keeper]) { const g = c.group.position; c.mesh.rotation.y = Math.atan2(camera.position.x - g.x, camera.position.z - g.z); }
      } }
    rain.update(t, camera.position, ease(t, CUE.storm0 + 0.2, CUE.storm0 + 1.6));
    const NOINK = new URLSearchParams(location.search).has('noink'); print.u.inkAmt.value = NOINK ? 0 : 1; print.u.plateAmt.value = NOINK ? 0 : 0.9; print.u.toneAmt.value = NOINK ? 0 : 1; print.u.midTone.value = NOINK ? 0 : 0.5;
    print.render(scene, camera, Math.round(t * 30));
  }
  return { seek };
}
