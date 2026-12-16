// ink.js — the Ink Diorama look in one post pass.
// Layers: 0 = WORLD (gets ink lines, writes depth), 1 = CARDS (2D characters, carry their own ink),
//         2 = FX (glows, rain, rings: no ink, no depth write).
// Pipeline per frame:
//   1. colour pass: all layers -> rtColor (+ depth texture; only WORLD writes depth)
//   2. normal pass: WORLD only, MeshNormalMaterial -> rtNormal
//   3. print pass (fullscreen): ink lines from depth + normal jumps, riso halftone in the shadows,
//      a cobalt second plate under the ink (misregistered by a pixel or two), paper fibre, vignette.
// Every pixel size is given at 1080x1920 and scaled with the output height.
import * as THREE from 'three';

export const LAYER = { WORLD: 0, CARDS: 1, FX: 2 };

const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

const FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tColor, tDepth, tNormal;
uniform vec2 res;
uniform float near, far, px, inkAmt, toneAmt, plateAmt, fogNear, fogFar, seed, focus, dofK, maxCoc, midTone;
uniform vec3 inkCol, plateCol, paperCol;

float lin(float d){ float z = d * 2. - 1.; return 2. * near * far / (far + near - z * (far - near)); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }

// ink strength at uv: relative depth jumps (silhouettes, overlaps) + normal creases
float inkAt(vec2 uv){
  vec2 o = px / res;
  float dc = lin(texture2D(tDepth, uv).r);
  vec3 nc = texture2D(tNormal, uv).rgb * 2. - 1.;
  float e = 0.;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.785398;
    vec2 q = uv + vec2(cos(a), sin(a)) * o;
    float dq = lin(texture2D(tDepth, q).r);
    vec3 nq = texture2D(tNormal, q).rgb * 2. - 1.;
    float dj = abs(dq - dc) / min(dq, dc);
    e = max(e, smoothstep(0.02, 0.05, dj));
    if (length(nq) > 0.5 && length(nc) > 0.5) e = max(e, smoothstep(0.22, 0.45, 1. - dot(normalize(nq), normalize(nc))));
  }
  // lines thin out and fade with distance like a pen would (fog matches the horizon)
  float fogK = smoothstep(fogNear, fogFar, dc);
  return e * (1. - 0.75 * fogK);
}

vec3 toS(vec3 lc){ return mix(lc * 12.92, 1.055 * pow(max(lc, 0.), vec3(1. / 2.4)) - 0.055, step(0.0031308, lc)); }
// circle of confusion in px (at this output size) for a world pixel; cards and sky (mask alpha 0) stay sharp
float cocAt(vec2 uv){
  if (texture2D(tNormal, uv).a < 0.5) return 0.;
  float z = lin(texture2D(tDepth, uv).r);
  return min(maxCoc, dofK * abs(z - focus) / max(z, 0.1)) * res.y / 1920.;
}
void main(){
  vec2 frag = vUv * res;
  float s = res.y / 1920.;
  // depth of field: a 24-tap golden-angle gather; samples only count if they are blurry enough to reach us
  float cc = cocAt(vUv);
  vec3 acc = toS(texture2D(tColor, vUv).rgb); float wsum = 1.;
  if (dofK > 0.) {
    for (int i = 1; i < 24; i++) {
      float r = sqrt(float(i) / 24.), a = float(i) * 2.39996;
      vec2 o = vec2(cos(a), sin(a)) * r * maxCoc * s / res;
      vec2 q = vUv + o;
      float cq = cocAt(q);
      float reach = r * maxCoc * s;
      float w = smoothstep(reach - 1.5, reach + 0.5, max(cq, cc));
      acc += toS(texture2D(tColor, q).rgb) * w; wsum += w;
    }
  }
  vec3 c = acc / wsum;
  float blur = clamp(cc / (6. * s), 0., 1.);
  float L = dot(c, vec3(0.299, 0.587, 0.114));

  // riso halftone: dots of a darker ink of the same hue in the shadow band (screen at 22 deg)
  float cell = 7.0 * s;
  mat2 R = mat2(0.927, -0.375, 0.375, 0.927);
  vec2 g = R * frag / cell;
  vec2 f = fract(g) - 0.5;
  float dark = clamp((0.55 - L) / 0.40, 0., 1.);
  float dotR = sqrt(dark) * 0.62;
  float dotM = 1. - smoothstep(dotR - 0.08, dotR + 0.08, length(f));
  c = mix(c, c * 0.58, dotM * toneAmt * step(0.02, dark));
  // a light screen in the mid-tones too, so every surface reads as printed (finer, lighter)
  vec2 g2 = R * frag / (4.5 * s); vec2 f2 = fract(g2) - 0.5;
  float mid = clamp(1. - abs(L - 0.62) / 0.22, 0., 1.);
  float dm = 1. - smoothstep(0.18, 0.26, length(f2));
  c = mix(c, c * 0.86, dm * mid * midTone);

  // ink + its cobalt second plate (offset down-right, like a two-drum riso print)
  float vis = texture2D(tNormal, vUv).a;
  float ink = inkAt(vUv) * inkAmt * step(0.5, vis);
  vec2 po = vUv - vec2(1.6, -1.6) * s / res;
  float plate = inkAt(po) * plateAmt * step(0.5, texture2D(tNormal, po).a);
  c = mix(c, plateCol, plate * 0.45 * (1. - blur));
  c = mix(c, inkCol, ink * (1. - 0.75 * blur));

  // paper: fibre noise multiply + soft vignette + static grain (fixed per frame seed for print noise)
  float fib = vnoise(frag / (2.2 * s)) * 0.5 + vnoise(frag / (9. * s)) * 0.5;
  c *= mix(0.955, 1.0, fib);
  c = mix(c, c * paperCol, 0.06);
  float vg = smoothstep(1.25, 0.35, length((vUv - 0.5) * vec2(1.0, 1.25)));
  c *= mix(0.84, 1.0, vg);
  c += (hash(frag + seed) - 0.5) * 0.018;
  gl_FragColor = vec4(c, 1.);
}`;

// a hex colour as raw sRGB numbers (the print pass works in display space)
export const raw = hex => { const n = parseInt(hex.slice(1), 16); return new THREE.Vector3((n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };

export class InkPrint {
  constructor(renderer, W, H, opts = {}) {
    this.r = renderer; this.W = W; this.H = H;
    const depth = new THREE.DepthTexture(W, H); depth.type = THREE.UnsignedIntType;
    this.rtColor = new THREE.WebGLRenderTarget(W, H, { samples: 0, depthTexture: depth, type: THREE.HalfFloatType });
    this.rtNormal = new THREE.WebGLRenderTarget(W, H);
    this.normalMat = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide });
    this.u = {
      tColor: { value: this.rtColor.texture }, tDepth: { value: depth }, tNormal: { value: this.rtNormal.texture },
      res: { value: new THREE.Vector2(W, H) }, near: { value: 0.1 }, far: { value: 1000 },
      px: { value: (opts.inkPx ?? 2.6) * H / 1920 }, inkAmt: { value: 1 }, toneAmt: { value: 1 }, plateAmt: { value: 0.9 },
      fogNear: { value: 60 }, fogFar: { value: 260 }, seed: { value: 0 }, focus: { value: 10 }, dofK: { value: 0 }, maxCoc: { value: 14 }, midTone: { value: 0.5 },
      inkCol: { value: raw(opts.ink ?? '#0B0F1E') }, plateCol: { value: raw(opts.plate ?? '#4A63FF') },
      paperCol: { value: raw(opts.paper ?? '#EEF0F7') },
    };
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.u, depthTest: false, depthWrite: false }));
    this.qScene = new THREE.Scene(); this.qScene.add(this.quad);
    this.qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  render(scene, camera, frame = 0) {
    const r = this.r;
    this.u.near.value = camera.near; this.u.far.value = camera.far; this.u.seed.value = (frame % 7) * 13.1;
    if (scene.fog) { this.u.fogNear.value = scene.fog.near; this.u.fogFar.value = scene.fog.far; }
    // 1. colour, all layers
    camera.layers.enableAll();
    r.setRenderTarget(this.rtColor); r.clear(); r.render(scene, camera);
    // 2. normals, world only (background off so the sky reads as "no normal")
    const bg = scene.background, fog = scene.fog;
    scene.background = null; scene.fog = null; scene.overrideMaterial = this.normalMat;
    camera.layers.set(LAYER.WORLD);
    r.setClearColor(0x000000, 0); r.setRenderTarget(this.rtNormal); r.clear(); r.render(scene, camera);
    scene.overrideMaterial = null;
    // card mask: cards write alpha 0 into the normal target (depth-tested against the world), so no world ink lands on them
    r.autoClear = false; camera.layers.set(LAYER.CARDS);
    const swapped = [];
    scene.traverse(o => { if (o.userData.maskMat && o.visible) { swapped.push([o, o.material]); o.userData.maskMat.uniforms.map.value = o.material.map; o.material = o.userData.maskMat; } });
    r.render(scene, camera);
    for (const [o, m] of swapped) o.material = m;
    r.autoClear = true;
    scene.background = bg; scene.fog = fog; camera.layers.enableAll();
    // 3. print
    r.setRenderTarget(null); r.render(this.qScene, this.qCam);
  }
}

// three-band toon ramp: light / mid / shadow, hard steps (cel look). Shadow band is where the halftone lands.
let RAMP = null;
export function ramp() {
  if (RAMP) return RAMP;
  const d = new Uint8Array([70, 70, 70, 255, 165, 165, 165, 255, 255, 255, 255, 255]);
  RAMP = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat);
  RAMP.minFilter = RAMP.magFilter = THREE.NearestFilter; RAMP.needsUpdate = true;
  return RAMP;
}
export const toon = (color, extra = {}) => new THREE.MeshToonMaterial({ color, gradientMap: ramp(), ...extra });

// mark a WORLD object (and children) to cast/receive shadows
export function solid(o, cast = true, recv = true) { o.traverse(m => { if (m.isMesh) { m.castShadow = cast; m.receiveShadow = recv; m.layers.set(LAYER.WORLD); } }); return o; }
export function onLayer(o, l) { o.traverse(m => m.layers.set(l)); return o; }
