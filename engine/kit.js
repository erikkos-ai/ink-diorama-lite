// kit.js — the reusable parts of an Ink Diorama short: time helpers, the one-take camera rail,
// card characters drawn in Canvas2D, glows, rain, sound rings and a stylised sea.
// Rule: every function of time is pure. No Math.random, no clocks, no state carried between frames.
import * as THREE from 'three';
import { LAYER, toon, solid } from './ink.js';

// ---------- time ----------
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smoother = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
export const ramp01 = (t, a, b) => clamp((t - a) / (b - a));
export const ease = (t, a, b) => smoother(ramp01(t, a, b));
export const lerp = (a, b, k) => a + (b - a) * k;
export function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// ---------- one-take camera rail ----------
// keys: [{t, pos:[x,y,z], look:[x,y,z], fov, roll}]  The camera glides between keys with a smootherstep,
// and never stands still: on top of the glide it always creeps forward a little (creep, metres/s).
// kicks: [{t, amp}] impact shakes that flip sign every frame and die in 7 frames.
export class Rail {
  constructor(keys, { creep = 0.12, kicks = [], fps = 30 } = {}) { this.k = keys; this.creep = creep; this.kicks = kicks; this.fps = fps; }
  at(t) {
    const k = this.k; let i = 0;
    while (i < k.length - 2 && t > k[i + 1].t) i++;
    const a = k[i], b = k[i + 1], u = b.ease === 'linear' ? ramp01(t, a.t, b.t) : smoother(ramp01(t, a.t, b.t));
    const V = (p, q) => new THREE.Vector3(lerp(p[0], q[0], u), lerp(p[1], q[1], u), lerp(p[2], q[2], u));
    const pos = V(a.pos, b.pos), look = V(a.look, b.look);
    const fwd = look.clone().sub(pos).normalize();
    pos.addScaledVector(fwd, this.creep * (t - a.t));
    let roll = lerp(a.roll ?? 0, b.roll ?? 0, u);
    const f = Math.round(t * this.fps);
    for (const kk of this.kicks) { const d = f - Math.round(kk.t * this.fps); if (d >= 0 && d < 7) { const s = (d % 2 ? -1 : 1) * kk.amp * (1 - d / 7); pos.y += s * 0.06; roll += s * 0.8; } }
    return { pos, look, fov: lerp(a.fov ?? 40, b.fov ?? 40, u), roll, focus: lerp(a.focus ?? 10, b.focus ?? 10, u), dof: lerp(a.dof ?? 0, b.dof ?? 0, u) };
  }
  apply(cam, t) {
    const c = this.at(t);
    cam.position.copy(c.pos); cam.up.set(0, 1, 0); cam.lookAt(c.look);
    cam.rotateZ(THREE.MathUtils.degToRad(c.roll)); cam.fov = c.fov; cam.updateProjectionMatrix();
    return c;
  }
}

// ---------- card characters ----------
// A Pen draws one pose on a 600x1000 design canvas (feet at y=975). Cards are camera-facing billboards
// with their own plum ink, so the world ink pass never outlines them twice.
export const INK = '#1d1530';
export class Pen {
  constructor(ctx, lw = 9) { this.c = ctx; this.lw = lw; }
  path(pts, fill, close = true, lw = this.lw) {
    const c = this.c; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) { const p = pts[i]; p.length === 4 ? c.quadraticCurveTo(p[0], p[1], p[2], p[3]) : c.lineTo(p[0], p[1]); }
    if (close) c.closePath();
    c.lineJoin = c.lineCap = 'round';
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (lw) { c.strokeStyle = INK; c.lineWidth = lw; c.stroke(); }
  }
  ellipse(x, y, rx, ry, fill, lw = this.lw, rot = 0) { const c = this.c; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); if (fill) { c.fillStyle = fill; c.fill(); } if (lw) { c.strokeStyle = INK; c.lineWidth = lw; c.stroke(); } }
  line(pts, lw = this.lw, col = INK) { const c = this.c; c.beginPath(); c.moveTo(...pts[0]); for (const p of pts.slice(1)) p.length === 4 ? c.quadraticCurveTo(...p) : c.lineTo(...p); c.strokeStyle = col; c.lineWidth = lw; c.lineCap = c.lineJoin = 'round'; c.stroke(); }
  // limb: a soft tapered stroke with an ink edge (drawn as ink then colour on top)
  limb(pts, w, col) { this.line(pts, w + this.lw * 2, INK); this.line(pts, w, col); }
  shade(fn, col = 'rgba(29,21,48,0.18)') { const c = this.c; c.save(); fn(); c.restore(); }
}

export function makeCardTexture(draw, W = 600, H = 1000, scale = 2) {
  const cv = document.createElement('canvas'); cv.width = W * scale; cv.height = H * scale;
  const ctx = cv.getContext('2d'); ctx.scale(scale, scale);
  draw(new Pen(ctx), ctx);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
}

// A Card holds several pose textures and shows one per frame. height in metres (feet at the anchor).
export class Card {
  constructor(poses, height = 1.8, aspect = 0.6) {
    this.poses = poses; this.h = height;
    this.mat = new THREE.MeshBasicMaterial({ map: Object.values(poses)[0], transparent: true, alphaTest: 0.04, depthWrite: false, side: THREE.DoubleSide });
    const g = new THREE.PlaneGeometry(height * aspect, height); g.translate(0, height / 2 - height * 0.025, 0);
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.layers.set(LAYER.CARDS); this.mesh.renderOrder = 9;
    this.mesh.userData.maskMat = new THREE.ShaderMaterial({ uniforms: { map: { value: null } }, side: THREE.DoubleSide, blending: THREE.NoBlending, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform sampler2D map; varying vec2 vUv; void main(){ if (texture2D(map, vUv).a < 0.04) discard; gl_FragColor = vec4(0.); }' });
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(height * 0.17, 24), new THREE.MeshBasicMaterial({ color: 0x0b0f1e, transparent: true, opacity: 0.28, depthWrite: false }));
    this.shadow.rotation.x = -Math.PI / 2; this.shadow.scale.y = 0.45; this.shadow.layers.set(LAYER.FX);
    this.group = new THREE.Group(); this.group.add(this.mesh, this.shadow);
  }
  // pose name, world position of the feet, facing (+1 right / -1 left), light tint, bob (fraction of height)
  set(cam, { pose, pos, face = 1, tint = 1, tintCol = null, bob = 0, lean = 0, visible = true }) {
    this.group.visible = visible; if (!visible) return;
    if (pose && this.poses[pose]) this.mat.map = this.poses[pose];
    this.group.position.set(pos[0], pos[1], pos[2]);
    this.shadow.position.set(0, 0.03, 0);
    // billboard around Y only (characters stay upright)
    const dx = cam.position.x - pos[0], dz = cam.position.z - pos[2];
    this.mesh.rotation.set(0, Math.atan2(dx, dz), 0);
    this.mesh.position.y = bob * this.h;
    this.mesh.scale.x = face; this.mesh.rotation.z = lean;
    this.mat.color.copy(tintCol ?? new THREE.Color(1, 1, 1)).multiplyScalar(tint);
  }
}

// ---------- FX ----------
let GLOWTEX = null;
export function glowTex() {
  if (GLOWTEX) return GLOWTEX;
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d');
  const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 256, 256);
  GLOWTEX = new THREE.CanvasTexture(cv); return GLOWTEX;
}
export function glow(color, size) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.set(size, size, 1); s.layers.set(LAYER.FX); s.renderOrder = 8; return s;
}

// Rain: n streaks in a box that follows the camera; positions are a pure function of t.
export class Rain {
  constructor(n = 1600, box = [40, 30, 40], color = 0xeef0f7, len = 0.9) { this.len = len;
    this.n = n; this.box = box; const r = rng(7);
    this.seed = Array.from({ length: n }, () => [r(), r(), r(), 0.7 + r() * 0.6]);
    this.geo = new THREE.BufferGeometry(); this.geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
    this.mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false });
    this.obj = new THREE.LineSegments(this.geo, this.mat); this.obj.layers.set(LAYER.FX); this.obj.frustumCulled = false;
  }
  update(t, center, amount, wind = 0.35) {
    this.obj.visible = amount > 0.001; this.mat.opacity = 0.8 * amount; if (!this.obj.visible) return;
    const p = this.geo.attributes.position.array, [bx, by, bz] = this.box;
    for (let i = 0; i < this.n; i++) {
      const [a, b, c, sp] = this.seed[i];
      const y = by - ((b * by + t * 22 * sp) % by);
      const x = center.x + (a - 0.5) * bx + y * wind, z = center.z + (c - 0.5) * bz, yy = center.y - by / 2 + y;
      p.set([x, yy, z, x - 0.6 * wind * this.len, yy - this.len, z], i * 6);
    }
    this.geo.attributes.position.needsUpdate = true;
  }
}

// Sound rings: ink circles that spread across the water from a point, one per hit time.
export class Rings {
  constructor(times, origin, { speed = 9, life = 4.2, color = 0xffd43b, width = 0.5 } = {}) {
    this.width = width; this.times = times; this.o = origin; this.speed = speed; this.life = life;
    this.meshes = times.map(() => {
      const m = new THREE.Mesh(new THREE.RingGeometry(1 - width, 1, 128), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
      m.rotation.x = -Math.PI / 2; m.layers.set(LAYER.FX); m.renderOrder = 6; return m;
    });
    this.group = new THREE.Group(); this.meshes.forEach(m => this.group.add(m));
  }
  update(t) {
    this.times.forEach((t0, i) => {
      const m = this.meshes[i], a = t - t0;
      m.visible = a > 0 && a < this.life; if (!m.visible) return;
      const r = 0.6 + a * this.speed, w = this.width;
      m.geometry.dispose(); m.geometry = new THREE.RingGeometry(Math.max(0.05, r - w), r, 160);
      m.position.set(this.o[0], this.o[1], this.o[2]);
      m.material.opacity = 0.95 * (1 - a / this.life) ** 1.3;
    });
  }
}

// A tileable texture of short printed pen strokes (wave ticks on the sea, grass blades on land).
export function strokeTex(base, ink, kind = 'waves', n = 70, size = 512) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const c = cv.getContext('2d'), r = rng(kind === 'waves' ? 3 : 9);
  c.fillStyle = base; c.fillRect(0, 0, size, size); c.strokeStyle = ink; c.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = r() * size, y = r() * size, w = 14 + r() * 26; c.lineWidth = 2.5 + r() * 2.5; c.globalAlpha = 0.45 + r() * 0.4;
    for (const dx of [0, -size, size]) for (const dy of [0, -size, size]) {
      c.beginPath();
      if (kind === 'waves') { c.moveTo(x + dx - w, y + dy); c.quadraticCurveTo(x + dx, y + dy - w * 0.35, x + dx + w, y + dy); }
      else { c.moveTo(x + dx, y + dy); c.lineTo(x + dx + (r() - .5) * 8, y + dy - w * 0.5); }
      c.stroke();
    }
  }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// Sea: a big plane displaced by a sum of travelling waves; crests pick up ink from the normal pass.
export class Sea {
  constructor(size = 420, seg = 220, color = '#3d5be0') {
    this.geo = new THREE.PlaneGeometry(size, size, seg, seg); this.geo.rotateX(-Math.PI / 2);
    this.base = this.geo.attributes.position.array.slice();
    this.mat = toon(color);
    this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.receiveShadow = true; this.mesh.layers.set(LAYER.WORLD);
    this.waves = [[0.11, 0.05, 0.9, 0.0], [0.07, -0.09, 1.3, 1.7], [0.16, 0.12, 0.6, 3.1], [-0.05, 0.19, 1.7, 4.4]];
  }
  heightAt(x, z, t, amp) { let y = 0; for (const [kx, kz, w, ph] of this.waves) y += Math.sin(x * kx + z * kz + t * w + ph); return y * amp * 0.25; }
  update(t, amp) { this.amp = amp;
    const p = this.geo.attributes.position.array, b = this.base;
    for (let i = 0; i < p.length; i += 3) {
      const x = b[i], z = b[i + 2]; let y = 0;
      for (const [kx, kz, w, ph] of this.waves) y += Math.sin(x * kx + z * kz + t * w + ph);
      p[i + 1] = y * amp * 0.25;
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.computeVertexNormals();
  }
}

export { LAYER, toon, solid };
