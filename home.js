// Capital Sim Lab home: Vector as a point cloud; the sims link (amber) and seven profile links orbit his head.
// All animation runs in the shaders below; the CPU only eases a handful of uniforms.
import * as THREE from './vendor/three-0.160.0.module.min.js';

const canvas = document.getElementById('scene');
const anchors = [...document.querySelectorAll('#links a')];
const N_LOGOS = anchors.length;
const STEP = (Math.PI * 2) / N_LOGOS;
const SIM = anchors.findIndex((a) => a.hasAttribute('data-sim')); // the one link that is ours: drawn in amber
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const DEBUG = /[?&]debug/.test(location.search); // test hooks only
const coarse = matchMedia('(pointer: coarse)').matches;

const HASH = `
float hash(float n){ return fract(sin(n * 0.1031 + 0.11) * 43758.5453123); }
// straight-line noise: joins random heights with sharp corners, for the zigzag of an arc
float zig(float x){ float i = floor(x); return mix(hash(i), hash(i + 1.0), fract(x)) - 0.5; }
`;

const VECTOR_VS = HASH + `
attribute float aB;
attribute float aF;
uniform vec3 uMin, uSize;
uniform float uTime, uPx, uFade1, uFade2, uDensity, uIntro, uScan, uMotion, uFocus, uScatter, uAspect, uAlpha, uCharge;
uniform vec2 uMouse;
varying vec3 vColor;
varying float vAlpha;
varying float vSoft;
void main(){
  float id = float(gl_VertexID);
  float h1 = hash(id), h2 = hash(id + 0.37), h3 = hash(id + 0.71);
  int f = int(aF + 0.5);
  int tier = f & 3;
  int kind = (f >> 2) & 7;
  float fade = tier == 0 ? 1.0 : (tier == 1 ? uFade1 : uFade2);
  vec3 p = uMin + position * uSize;
  // electric arc: a thin jagged bolt that re-strikes many times a second as it travels down,
  // spanning the full width, now and then with a short fork
  float sA = floor(uTime * 12.0) * 7.31, sB = floor(uTime * 30.0) * 3.17;
  float jag = 0.15 * zig(p.x * 3.3 + sA) + 0.075 * zig(p.x * 10.0 + sB) + 0.022 * zig(p.x * 33.0 + sB * 1.7);
  float dA = p.y - uScan - jag;
  float x0 = (hash(sA + 5.0) - 0.5) * 0.9, side = hash(sA + 8.0) < 0.5 ? -1.0 : 1.0;
  float run = (p.x - x0) * side;
  float dB = dA + (hash(sA + 3.0) < 0.5 ? -1.0 : 1.0) * run * 0.55 - 0.05 * zig(p.x * 19.0 + sB + 40.0) * smoothstep(0.0, 0.1, run);
  float flick = 0.65 + 0.35 * hash(sB);
  float arc = exp(-pow(dA / 0.004, 2.0)) * flick;
  arc += 0.6 * exp(-pow(dB / 0.003, 2.0)) * step(0.0, run) * (1.0 - smoothstep(0.1, 0.24, run)) * flick * step(0.6, hash(sA + 2.0));
  float scan = 0.0;
  arc = min(1.0, arc);
  p += uMotion * 0.0022 * vec3(sin(uTime * 0.9 + h1 * 40.0), cos(uTime * 0.8 + h2 * 40.0), sin(uTime * 0.7 + h3 * 40.0));
  // a held press charges the cloud: it trembles and sparks before it lets go
  float ch = uCharge * uCharge;
  p += ch * 0.016 * uMotion * (vec3(hash(id + sB), hash(id + sB + 1.3), hash(id + sB + 2.6)) - 0.5);
  arc = max(arc, step(1.0 - 0.1 * ch, hash(id * 1.37 + sB)));
  float k = clamp(uIntro * 1.6 - h3 * 0.6, 0.0, 1.0);
  k = 1.0 - pow(1.0 - k, 3.0);
  p = mix(p + (vec3(h1, h2, h3) - 0.5) * vec3(2.6, 2.6, 3.0) * uMotion, p, k);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vec4 clip = projectionMatrix * mv;
  // cursor scatter, in screen space
  vec2 ndc = clip.xy / clip.w;
  vec2 d = (ndc - uMouse) * vec2(uAspect, 1.0);
  float dist = length(d);
  float fall = uScatter * exp(-dist * dist / 0.022);
  float ang = (h1 - 0.5) * 1.9;
  vec2 dir = d / (dist + 1e-4);
  dir = vec2(dir.x * cos(ang) - dir.y * sin(ang), dir.x * sin(ang) + dir.y * cos(ang));
  ndc += dir * fall * (0.035 + 0.11 * h2 * h2) / vec2(uAspect, 1.0);
  clip.xy = ndc * clip.w;
  gl_Position = clip;

  float depth = -mv.z;
  float coc = 1.0 + abs(depth - uFocus + 0.18) * 1.7;
  float px = uPx * uDensity * (0.85 + 0.3 * h2) * (uFocus / depth) * coc;
  float a = uAlpha / (coc * coc);
  float b = aB * (0.86 + 0.14 * uMotion * sin(uTime * 1.6 + h1 * 6.283));
  b *= 1.0 + scan * 1.5;
  b = mix(b, 0.95, arc);
  px *= 1.0 + 0.15 * arc;
  b += fall * 0.25;
  vec3 col = vec3(0.953, 0.918, 0.847);
  if (kind == 2) { col = vec3(1.0, 0.702, 0.278); b = 0.22 + 0.75 * b; px *= 1.2; }
  else if (kind == 3) { col = vec3(1.0, 0.78, 0.45); b = min(1.1, b * 1.5); }
  else if (kind == 4) { col = vec3(1.0, 0.76, 0.40); b *= 0.8; }
  else if (kind == 5) { col = vec3(1.0, 0.62, 0.22); px *= 30.0 / uDensity; a = 0.0045 * (0.8 + 0.2 * sin(uTime * 0.8 + h1 * 6.283) * uMotion) + scan * 0.004; b = 1.0; }
  if (kind != 5) { col = mix(col, vec3(0.66, 0.82, 1.0), arc); a = mix(a, max(a, 0.65), arc); }
  if (px < 1.0) { a *= px; px = 1.0; }
  gl_PointSize = px;
  vColor = col * b;
  vAlpha = a * fade * k;
  vSoft = kind == 5 ? 0.0 : clamp(1.0 - (coc - 1.0) * 1.2, 0.15, 0.7);
}`;

const POINT_FS = `
varying vec3 vColor;
varying float vAlpha;
varying float vSoft;
void main(){
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = 1.0 - smoothstep(vSoft, 1.0, d);
  if (vSoft == 0.0) a *= a;
  gl_FragColor = vec4(vColor, a * vAlpha);
}`;

const LOGO_VS = HASH + `
attribute float aB;
attribute float aF;
uniform float uTime, uPx, uAngle, uR, uScale, uMotion, uFocus, uAlpha, uIntro;
uniform float uHover[${N_LOGOS}];
uniform vec3 uCenter, uMin, uSize;
uniform vec4 uHead;
uniform mat3 uTilt;
uniform mat4 uInv;
uniform sampler2D uMask;
varying vec3 vColor;
varying float vAlpha;
varying float vSoft;
void main(){
  float id = float(gl_VertexID);
  float h1 = hash(id), h2 = hash(id + 0.37), h3 = hash(id + 0.71);
  int f = int(aF + 0.5);
  int i = f & 7;
  float edge = float((f >> 3) & 1);
  float hv = uHover[i];
  float ang = uAngle + float(i) * ${STEP.toFixed(7)};
  vec3 c = uCenter + uTilt * vec3(sin(ang) * uR, 0.0, cos(ang) * uR);
  float front = smoothstep(-uR, uR, c.z - uCenter.z);
  vec3 l = position * 2.0 - 1.0;
  vec2 l0 = l.xy;
  // the sims logo is stored as a flat bar with a dot at its end, over an axis. Each 7 s cycle bends the bar into a
  // new random path that always trends up: 8 straight legs between nodes on a rising line plus noise.
  float cyc = uTime / 7.0, seed = floor(cyc) * uMotion + 3.0;
  cyc = fract(cyc);
  float line = float(i == ${SIM}) * smoothstep(-0.76, -0.70, l0.y);
  float u = (l0.x > 0.75 || abs(l0.y) > 0.125) ? 1.0 : clamp((l0.x + 0.85) / 1.6, 0.0, 1.0);
  float j = floor(min(u * 8.0, 7.0)), fr = u * 8.0 - j;
  float n0 = -0.5 + 0.125 * j + (hash(seed * 17.13 + j) - 0.5) * 0.46 * step(0.5, j);
  float n1 = -0.5 + 0.125 * (j + 1.0) + (hash(seed * 17.13 + j + 1.0) - 0.5) * 0.46;
  l.y += line * mix(n0, n1, fr);
  l.z *= 0.16;
  float loose = (1.0 - hv) * (1.0 - 0.75 * edge);
  l += (vec3(h1, h2, h3) - 0.5) * vec3(0.07, 0.07, 0.3) * loose;
  l += uMotion * 0.012 * (1.0 - hv) * vec3(sin(uTime * 1.1 + h1 * 30.0), cos(uTime * 0.9 + h2 * 30.0), sin(uTime * 0.8 + h3 * 30.0));
  float w = (sin(uTime * 0.5 + float(i) * 1.7) * 0.3 * uMotion + (0.5 - front) * 0.35) * (1.0 - hv);
  l = vec3(l.x * cos(w) + l.z * sin(w), l.y, -l.x * sin(w) + l.z * cos(w));
  float k = clamp(uIntro * 1.5 - h3 * 0.5, 0.0, 1.0);
  k = 1.0 - pow(1.0 - k, 3.0);
  l *= mix(4.0, 1.0, k);
  // a logo at the back of the ring is drawn smaller than one at the front, more than the lens alone would give
  vec3 p = c + l * uScale * mix(0.66, 1.14, front) * (1.0 + 0.2 * hv) + vec3(0.0, 0.0, 0.16 * hv);
  // Vector hides what passes behind him: follow the line of sight to this point back to his own plane and look
  // up his silhouette there
  vec3 pl = (uInv * vec4(p, 1.0)).xyz, cl = (uInv * vec4(cameraPosition, 1.0)).xyz;
  vec2 q = cl.xy + (pl.xy - cl.xy) * cl.z / (cl.z - pl.z);
  // his head hides a logo outright; his hair and shoulders, which are only a spray of points, dim it
  float skull = 1.0 - smoothstep(0.86, 1.06, length((q - uHead.xy) / uHead.zw));
  float hid = max(skull, 0.35 * texture2D(uMask, (q - uMin.xy) / uSize.xy).r) * smoothstep(0.03, -0.09, pl.z) * (1.0 - hv);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float depth = -mv.z;
  float coc = 1.0 + abs(depth - uFocus) * 0.8 * (1.0 - hv);
  float px = uPx * (0.75 + 0.5 * h2) * (uFocus / depth) * coc;
  float a = uAlpha / (coc * coc);
  float b = aB * (0.3 + 0.7 * front) * (0.9 + 0.1 * uMotion * sin(uTime * 1.6 + h1 * 6.283));
  b *= 1.0 + 1.1 * hv;
  float sim = float(i == ${SIM});
  b *= 1.0 + sim * (0.18 + 0.3 * edge);
  if (px < 1.0) { a *= px; px = 1.0; }
  gl_PointSize = px;
  vec3 base = mix(vec3(0.953, 0.918, 0.847), vec3(1.0, 0.702, 0.278), sim * 0.9);
  vColor = mix(base, mix(vec3(1.0, 0.80, 0.50), vec3(1.0, 0.86, 0.62), sim), hv * 0.55) * b;
  // that path draws itself left to right, holds, fades and starts again; its axis stays.
  // Hovering it, or reduced motion, shows it whole.
  float head = mix(-1.0, 1.1, smoothstep(0.0, 0.4, cyc));
  float drawn = smoothstep(head, head - 0.05, l0.x) * (1.0 - smoothstep(0.9, 1.0, cyc));
  float tip = drawn * smoothstep(head - 0.3, head, l0.x) * (1.0 - smoothstep(0.4, 0.5, cyc));
  float live = line * uMotion * (1.0 - hv);
  vColor *= 1.0 + 1.4 * tip * live;
  vAlpha = a * k * mix(1.0, drawn, live) * (1.0 - hid);
  vSoft = clamp(1.0 - (coc - 1.0) * 1.2, 0.15, 0.7);
}`;

const DUST_VS = HASH + `
uniform float uTime, uPx, uFocus, uAlpha;
varying vec3 vColor;
varying float vAlpha;
varying float vSoft;
void main(){
  float id = float(gl_VertexID);
  float h1 = hash(id), h2 = hash(id + 0.37);
  vec3 p = position;
  p.x += sin(uTime * 0.05 + h1 * 6.283) * 0.25 + uTime * 0.006 * (h2 - 0.3);
  p.y += uTime * (0.004 + 0.01 * h1) + sin(uTime * 0.07 + h2 * 6.283) * 0.1;
  p.z += cos(uTime * 0.045 + h1 * 9.0) * 0.2;
  p.xy = mod(p.xy + vec2(2.6, 1.8), vec2(5.2, 3.6)) - vec2(2.6, 1.8);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float depth = -mv.z;
  float coc = 1.0 + abs(depth - uFocus) * 2.2;
  float px = uPx * (0.6 + 0.8 * h2) * (uFocus / depth) * coc;
  float a = uAlpha * (0.4 + 0.6 * h1) / (coc * coc) * (0.7 + 0.3 * sin(uTime * 0.6 + h2 * 6.283));
  if (px < 1.0) { a *= px; px = 1.0; }
  gl_PointSize = px;
  vColor = vec3(0.953, 0.918, 0.847);
  vAlpha = a;
  vSoft = 0.2;
}`;

function fail() {
  document.documentElement.classList.remove('gl');
  document.documentElement.classList.add('nogl');
}

// a slow or flaky connection gets three tries before the page gives up on a file
async function get(url, as) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(url);
      return await r[as]();
    } catch (e) {
      if (i === 2) throw e;
      await new Promise((ok) => setTimeout(ok, 700 * (i + 1)));
    }
  }
}
const bin = (url) => get(url, 'arrayBuffer');

// planar file: N*3 uint16 positions, N uint8 brightness, N uint8 flags
function split(buf, n) {
  return {
    pos: new Uint16Array(buf, 0, n * 3),
    b: new Uint8Array(buf, n * 6, n),
    f: new Uint8Array(buf, n * 7, n),
  };
}

function pickTier(gl) {
  let name = '';
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    name = (ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) || '';
  } catch (e) { /* keep the default */ }
  const soft = /swiftshader|llvmpipe|software|basic render/i.test(name);
  const mem = navigator.deviceMemory || 8;
  const cores = navigator.hardwareConcurrency || 8;
  const phone = coarse || Math.min(screen.width, screen.height) < 600;
  // Phones start at the full tier too: iOS reports neither memory nor a GPU name and under-reports cores,
  // so the frame-time check below is what steps a slow phone down.
  if (soft || mem <= 2) return 0;
  if (phone) return mem <= 4 ? 1 : 2;
  if (cores <= 2) return 0;
  return mem <= 4 && cores <= 4 ? 1 : 2;
}

async function start() {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: DEBUG });
  } catch (e) { return fail(); }
  const gl = renderer.getContext();
  if (!renderer.capabilities.isWebGL2) return fail();
  document.documentElement.classList.add('gl');
  renderer.setClearColor(0x000000, 1);

  // Vector's first points are all the scene waits for; the logos join when their file lands
  let manifest, first, logoBuf;
  try {
    manifest = await get('data/manifest.json', 'json');
    logoBuf = bin('data/' + manifest.logos.file);
    logoBuf.catch(() => {});
    first = await bin('data/' + manifest.vector.chunks[0].file);
  } catch (e) { return fail(); }
  document.documentElement.classList.add('ready');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  const V = manifest.vector;
  const total = V.chunks.reduce((s, c) => s + c.count, 0);
  const forced = /[?&]tier=([0-2])/.exec(location.search); // for testing a tier by hand
  let tier = Math.min(forced ? +forced[1] : pickTier(gl), V.chunks.length - 1);
  let dprCap = tier === 0 ? 1.5 : 2;
  let drops = 0;

  // ---- Vector
  const pos = new Uint16Array(total * 3), bri = new Uint8Array(total), flg = new Uint8Array(total);
  const geo = new THREE.BufferGeometry();
  const aPos = new THREE.BufferAttribute(pos, 3, true);
  const aB = new THREE.BufferAttribute(bri, 1, true);
  const aF = new THREE.BufferAttribute(flg, 1, false);
  geo.setAttribute('position', aPos);
  geo.setAttribute('aB', aB);
  geo.setAttribute('aF', aF);
  let loaded = 0;
  function addChunk(buf, n) {
    const s = split(buf, n);
    pos.set(s.pos, loaded * 3); bri.set(s.b, loaded); flg.set(s.f, loaded);
    loaded += n;
    aPos.needsUpdate = aB.needsUpdate = aF.needsUpdate = true;
    geo.setDrawRange(0, loaded);
  }
  addChunk(first, V.chunks[0].count);
  const blend = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending };
  const vu = {
    uMin: { value: new THREE.Vector3(...V.min) }, uSize: { value: new THREE.Vector3(...V.size) },
    uTime: { value: 0 }, uPx: { value: 1 }, uFade1: { value: 0 }, uFade2: { value: 0 }, uDensity: { value: 1 },
    uIntro: { value: 0 }, uScan: { value: -9 }, uMotion: { value: 1 }, uFocus: { value: 1 }, uScatter: { value: 0 },
    uAspect: { value: 1 }, uAlpha: { value: 0.5 }, uCharge: { value: 0 }, uMouse: { value: new THREE.Vector2(9, 9) },
  };
  const vector = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: vu, vertexShader: VECTOR_VS, fragmentShader: POINT_FS, ...blend }));
  vector.frustumCulled = false;
  scene.add(vector);

  // ---- logos
  const L = manifest.logos;
  const hover = new Float32Array(N_LOGOS);
  const tilt = new THREE.Matrix3();
  const lu = {
    uTime: vu.uTime, uPx: { value: 1 }, uAngle: { value: 0 }, uR: { value: 1 }, uScale: { value: 0.13 },
    uMotion: vu.uMotion, uFocus: vu.uFocus, uAlpha: { value: 0.75 }, uIntro: { value: 0 }, uHover: { value: hover },
    uCenter: { value: new THREE.Vector3(...L.center) }, uTilt: { value: tilt },
    uMin: vu.uMin, uSize: vu.uSize, uInv: { value: new THREE.Matrix4() }, uMask: { value: null },
    uHead: { value: new THREE.Vector4(0.0 - V.pivot[0], 0.25 - V.pivot[1], 0.29, 0.5) }, // his skull and face, as an ellipse about the pivot
  };
  // Vector's silhouette, splatted from his first points: what the logos pass behind
  const MW = 128, MH = 160, mask = new Uint8Array(MW * MH);
  {
    const acc = new Float32Array(MW * MH), n = V.chunks[0].count;
    for (let i = 0; i < n; i++) {
      if (((flg[i] >> 2) & 7) === 5) continue; // not the lens glow
      const x = Math.min(MW - 1, (pos[i * 3] / 65535) * MW | 0), y = Math.min(MH - 1, (pos[i * 3 + 1] / 65535) * MH | 0);
      acc[y * MW + x] += 1;
    }
    const blur = new Float32Array(MW * MH);
    for (let y = 1; y < MH - 1; y++) for (let x = 1; x < MW - 1; x++) {
      let t = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) t += acc[(y + dy) * MW + x + dx];
      blur[y * MW + x] = t / 9;
    }
    for (let i = 0; i < mask.length; i++) mask[i] = Math.min(255, blur[i] * 110);
    const tex = new THREE.DataTexture(mask, MW, MH, THREE.RedFormat);
    tex.minFilter = tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    lu.uMask.value = tex;
  }
  let logoT = -1; // when the logos arrived, on the scene's clock
  logoBuf.then((buf) => {
    const ls = split(buf, L.count);
    const lgeo = new THREE.BufferGeometry();
    lgeo.setAttribute('position', new THREE.BufferAttribute(ls.pos, 3, true));
    lgeo.setAttribute('aB', new THREE.BufferAttribute(ls.b, 1, true));
    lgeo.setAttribute('aF', new THREE.BufferAttribute(ls.f, 1, false));
    const logos = new THREE.Points(lgeo, new THREE.ShaderMaterial({ uniforms: lu, vertexShader: LOGO_VS, fragmentShader: POINT_FS, ...blend }));
    logos.frustumCulled = false;
    scene.add(logos);
    logoT = time;
  }).catch(() => {});

  // ---- dust
  const DUST = 20000;
  const dpos = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST; i++) {
    dpos[i * 3] = (Math.random() - 0.5) * 5.2;
    dpos[i * 3 + 1] = (Math.random() - 0.5) * 3.6;
    dpos[i * 3 + 2] = (Math.random() - 0.5) * 4.4 - 0.4;
  }
  const dgeo = new THREE.BufferGeometry();
  dgeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const du = { uTime: vu.uTime, uPx: { value: 1 }, uFocus: vu.uFocus, uAlpha: { value: 0.5 } };
  const dust = new THREE.Points(dgeo, new THREE.ShaderMaterial({ uniforms: du, vertexShader: DUST_VS, fragmentShader: POINT_FS, ...blend }));
  dust.frustumCulled = false;
  scene.add(dust);

  // ---- layout
  let W = 1, H = 1, dpr = 1, pxUnit = 1, ringR = 1, logoScale = 0.13, tiltX = 0.5;
  const center = new THREE.Vector3(...L.center);
  function layout() {
    W = innerWidth; H = innerHeight;
    dpr = Math.min(devicePixelRatio || 1, dprCap);
    renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);
    const aspect = W / H;
    const portrait = aspect < 0.9;
    // on a phone the ring is as wide as the screen allows and sits a little lower, tilted so its far side
    // climbs behind his hair and its near side passes his collar
    ringR = portrait ? 0.64 : 1.02;
    logoScale = portrait ? 0.1 : 0.125;
    tiltX = portrait ? 0.74 : 0.62;
    center.y = lu.uCenter.value.y = L.center[1] - (portrait ? 0.1 : 0);
    const visH = Math.max(2.3, (portrait ? 1.54 : 1.72) / aspect, (2 * ringR + 3.4 * logoScale) / aspect);
    const dist = visH / 2 / Math.tan((camera.fov * Math.PI) / 360);
    camera.aspect = aspect;
    camera.position.set(0, 0, dist);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    pxUnit = (H / visH) * dpr;
    vu.uFocus.value = dist;
    vu.uAspect.value = aspect;
    lu.uR.value = ringR;
    lu.uScale.value = logoScale;
    const e = new THREE.Euler(tiltX, 0, -0.12, 'ZXY');
    tilt.setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(e));
    sizes();
  }
  function sizes() {
    vu.uPx.value = Math.max(0.8 * dpr, pxUnit * 0.0025);
    lu.uPx.value = Math.max(0.9 * dpr, pxUnit * 0.0032);
    du.uPx.value = Math.max(1.4 * dpr, pxUnit * 0.0045);
    const ls = logoScale * pxUnit;
    lu.uAlpha.value = Math.min(0.9, (5.0 * ls * ls) / ((L.count / N_LOGOS) * lu.uPx.value * lu.uPx.value));
  }
  layout();
  addEventListener('resize', layout);

  // ---- input
  const mouse = { x: 0, y: 0, px: 0, py: 0, speed: 0, has: false, down: false };
  const look = { yaw: 0, pitch: 0 };
  const scatter = { v: 0, vel: 0, target: 0, x: 9, y: 9 };
  const ring = { angle: 0.35, vel: 0, target: null, dragging: false, moved: 0, lastX: 0, lastT: 0, id: null, hold: 0, spin: true, touch: false };
  let hovered = -1, focused = -1, suppressClick = false;
  // press and hold on Vector for about two seconds: the cloud charges, lets go, and the lab opens
  const hold = { on: false, t: 0, x: 0, y: 0, charge: 0, leaving: false };

  function setMouse(e) {
    mouse.x = (e.clientX / W) * 2 - 1;
    mouse.y = -((e.clientY / H) * 2 - 1);
    mouse.has = true;
  }
  addEventListener('pointermove', (e) => {
    setMouse(e);
    if (ring.dragging && ring.spin && e.pointerId === ring.id) {
      const dx = e.clientX - ring.lastX;
      const now = performance.now();
      const da = (dx / (ringR * pxUnit / dpr)) * 1.0;
      ring.angle += da;
      ring.moved += Math.abs(dx);
      const dt = Math.max(1, now - ring.lastT) / 1000;
      ring.vel = 0.6 * ring.vel + 0.4 * (da / dt);
      ring.lastX = e.clientX; ring.lastT = now;
      if (ring.moved > 6) document.documentElement.classList.add('drag');
    }
    if (hold.on && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 12) hold.on = false;
  }, { passive: true });
  addEventListener('pointerdown', (e) => {
    if (e.target.closest && e.target.closest('#privacy')) return;
    setMouse(e);
    mouse.down = true;
    // A finger that starts on Vector himself only parts the points; one that starts on a logo or
    // beside him turns the ring. A mouse drag always turns the ring.
    ring.touch = e.pointerType !== 'mouse';
    const u = pxUnit / dpr;
    const ex = (e.clientX - W / 2 - center.x * u) / (0.62 * u), ey = (e.clientY - H / 2 + 0.05 * u) / (0.95 * u);
    const onLink = !!(e.target.closest && e.target.closest('#links a'));
    ring.spin = !ring.touch || onLink || ex * ex + ey * ey > 1;
    hold.on = !onLink && !hold.leaving && ex * ex + ey * ey <= 1;
    hold.t = performance.now(); hold.x = e.clientX; hold.y = e.clientY;
    ring.dragging = true; ring.id = e.pointerId; ring.moved = 0; ring.target = null;
    if (ring.spin) ring.vel = 0;
    ring.lastX = e.clientX; ring.lastT = performance.now();
  }, { passive: true });
  function up(e) {
    if (e.pointerId !== ring.id) return;
    mouse.down = false;
    hold.on = false;
    if (ring.dragging) {
      ring.dragging = false;
      suppressClick = ring.moved > 6;
      if (suppressClick && document.activeElement && document.activeElement.closest('#links')) document.activeElement.blur();
      if (ring.spin && performance.now() - ring.lastT > 80) ring.vel = 0;
      ring.vel = Math.max(-6, Math.min(6, ring.vel));
      if (ring.spin) ring.hold = 2.5;
      document.documentElement.classList.remove('drag');
      setTimeout(() => { suppressClick = false; }, 60);
    }
    if (e.pointerType !== 'mouse') { scatter.target = 0; }
  }
  addEventListener('pointerup', up, { passive: true });
  addEventListener('pointercancel', up, { passive: true });
  document.addEventListener('mouseleave', () => { mouse.has = false; });
  addEventListener('contextmenu', (e) => { if (hold.on || hold.leaving) e.preventDefault(); });
  addEventListener('pageshow', (e) => { if (e.persisted) { hold.leaving = false; hold.on = false; hold.charge = 0; } });
  anchors.forEach((a, i) => {
    a.draggable = false;
    a.addEventListener('click', (e) => { if (suppressClick) e.preventDefault(); });
    a.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hovered = i; });
    a.addEventListener('pointerleave', () => { if (hovered === i) hovered = -1; });
    a.addEventListener('focus', () => {
      // only keyboard focus holds the ring still: a press or a swipe that starts on a logo also focuses it, and
      // that focus used to stop the ring for good
      if (a.matches(':focus-visible')) {
        focused = i;
        const t = -i * STEP;
        ring.target = ring.angle + Math.atan2(Math.sin(t - ring.angle), Math.cos(t - ring.angle));
        ring.vel = 0;
      }
    });
    a.addEventListener('blur', () => { if (focused === i) focused = -1; });
  });

  // ---- tiers: the first chunk is on screen first, the rest fades in behind it
  const fades = [1, 0, 0];
  const want = [1, 0, 0];
  (async () => {
    for (let t = 1; t <= tier; t++) {
      try {
        const buf = await bin('data/' + V.chunks[t].file);
        if (t > tier) break;
        addChunk(buf, V.chunks[t].count);
        want[t] = 1;
      } catch (e) { break; }
    }
  })();

  // ---- frame loop
  const proj = new THREE.Vector3(), ptL = new THREE.Vector3(), camL = new THREE.Vector3(), hidden = new Float32Array(N_LOGOS);
  let last = performance.now(), time = 0, intro = 0, slow = 0, frames = 0, running = true, raf = 0;
  const HEAD = V.pivot;
  vector.position.set(0, 0, 0);

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
    const rawDt = now - last;
    last = now;
    const motion = reduced.matches ? 0 : 1;
    time += dt;
    vu.uTime.value = time;
    vu.uMotion.value = motion;
    if (hold.on && !hold.leaving && now - hold.t > 2000) { hold.leaving = true; hold.on = false; }
    const chT = hold.leaving ? 1 : hold.on ? Math.min(1, Math.max(0, (now - hold.t - 300) / 1700)) : 0;
    hold.charge += (chT - hold.charge) * (1 - Math.exp(-dt * (chT > hold.charge ? 12 : 5)));
    vu.uCharge.value = hold.charge;
    if (hold.leaving) {
      const was = intro;
      intro = Math.max(0, intro - dt / (motion ? 0.75 : 0.25));
      if (was > 0 && intro === 0) location.assign('lab/');
    } else intro = Math.min(1, intro + dt / (motion ? 2.6 : 0.6));
    vu.uIntro.value = intro;
    lu.uIntro.value = logoT < 0 ? 0 : Math.max(0, Math.min(1, intro * 1.4 - 0.4, (time - logoT) / (motion ? 1.6 : 0.4)));
    dust.visible = motion === 1;
    du.uAlpha.value = 0.5 * intro;

    // tiers
    for (let t = 1; t < 3; t++) fades[t] += (want[t] - fades[t]) * Math.min(1, dt * 1.6);
    vu.uFade1.value = fades[1]; vu.uFade2.value = fades[2];
    let vis = 0;
    V.chunks.forEach((c, t) => { vis += c.count * fades[t]; });
    vu.uDensity.value = Math.min(2.3, Math.sqrt(total / vis));
    // keep the summed light per screen area constant across tiers, sizes and pixel ratios
    const vpx = vu.uPx.value * vu.uDensity.value;
    vu.uAlpha.value = Math.min(0.9, (2.1 * pxUnit * pxUnit) / (vis * vpx * vpx));

    // head follows the pointer (or the last touch)
    const ty = mouse.has ? mouse.x * 0.61 : 0;
    const tp = mouse.has ? -mouse.y * 0.26 : 0;
    const ease = 1 - Math.exp(-dt * 4.5);
    look.yaw += (ty - look.yaw) * ease;
    look.pitch += (tp - look.pitch) * ease;
    const idle = motion ? Math.sin(time * 0.35) * 0.035 : 0;
    vector.rotation.set(look.pitch + (motion ? Math.sin(time * 0.27) * 0.012 : 0), look.yaw + idle, 0, 'YXZ');
    vector.position.set(HEAD[0], HEAD[1], HEAD[2]);
    vu.uMin.value.set(V.min[0] - HEAD[0], V.min[1] - HEAD[1], V.min[2] - HEAD[2]);

    // scatter: one spring drives the strength, the cursor uniform trails slightly
    const sp = dt > 0 ? Math.hypot(mouse.x - mouse.px, mouse.y - mouse.py) / dt : 0;
    mouse.px = mouse.x; mouse.py = mouse.y;
    mouse.speed += (sp - mouse.speed) * (1 - Math.exp(-dt * 10));
    scatter.target = motion && mouse.has && !(ring.dragging && !ring.touch && ring.moved > 6) ? Math.min(1, mouse.speed * 0.9) : 0;
    scatter.vel += ((scatter.target - scatter.v) * 70 - scatter.vel * 8) * dt;
    scatter.v += scatter.vel * dt;
    vu.uScatter.value = Math.max(0, scatter.v);
    if (mouse.has) {
      if (scatter.x > 5) { scatter.x = mouse.x; scatter.y = mouse.y; }
      const e2 = 1 - Math.exp(-dt * 14);
      scatter.x += (mouse.x - scatter.x) * e2; scatter.y += (mouse.y - scatter.y) * e2;
      vu.uMouse.value.set(scatter.x, scatter.y);
    }

    // electric arc sweep
    if (motion) {
      const period = 10;
      const ph = (time % period) / period;
      vu.uScan.value = ph < 0.26 ? 1.2 - (ph / 0.26) * 2.5 - HEAD[1] : -9;
    } else vu.uScan.value = -9;

    // ring
    const busy = hovered >= 0 || focused >= 0;
    if (!ring.dragging) {
      if (ring.target !== null) {
        ring.angle += (ring.target - ring.angle) * (1 - Math.exp(-dt * 6));
        if (Math.abs(ring.target - ring.angle) < 0.002) { ring.angle = ring.target; if (focused < 0) ring.target = null; }
      } else {
        ring.hold = Math.max(0, ring.hold - dt);
        const idleV = motion && !busy && ring.hold === 0 ? 0.11 : 0;
        ring.vel += (idleV - ring.vel) * (1 - Math.exp(-dt * (Math.abs(ring.vel) > 0.2 ? 1.6 : 3)));
        ring.angle += ring.vel * dt;
      }
    }
    lu.uAngle.value = ring.angle;

    vector.updateMatrixWorld();
    lu.uInv.value.copy(vector.matrixWorld).invert();
    camL.copy(camera.position).applyMatrix4(lu.uInv.value);
    // hit targets follow the logos; hover state eases
    for (let i = 0; i < N_LOGOS; i++) {
      const on = i === hovered || i === focused ? 1 : 0;
      hover[i] += (on - hover[i]) * (1 - Math.exp(-dt * 9));
      const a = ring.angle + i * STEP;
      proj.set(Math.sin(a) * ringR, 0, Math.cos(a) * ringR).applyMatrix3(tilt).add(center);
      const z = proj.z - center.z;
      const front = Math.min(1, Math.max(0, (z + ringR) / (2 * ringR)));
      const near = front * front * (3 - 2 * front);
      // a logo that is behind him cannot be tapped through him (same test as the shader's)
      ptL.copy(proj).applyMatrix4(lu.uInv.value);
      const t = camL.z / (camL.z - ptL.z);
      const mu = (camL.x + (ptL.x - camL.x) * t - vu.uMin.value.x) / V.size[0], mv = (camL.y + (ptL.y - camL.y) * t - vu.uMin.value.y) / V.size[1];
      const hx = camL.x + (ptL.x - camL.x) * t, hy = camL.y + (ptL.y - camL.y) * t, hd = lu.uHead.value;
      const skull = Math.min(1, Math.max(0, (1.06 - Math.hypot((hx - hd.x) / hd.z, (hy - hd.y) / hd.w)) / 0.2));
      const cover = Math.max(skull, mu < 0 || mu >= 1 || mv < 0 || mv >= 1 ? 0 : 0.35 * mask[(mv * MH | 0) * MW + (mu * MW | 0)] / 255);
      const hid = cover * Math.min(1, Math.max(0, (0.03 - ptL.z) / 0.12)) * (1 - hover[i]);
      proj.project(camera);
      const x = (proj.x * 0.5 + 0.5) * W, y = (-proj.y * 0.5 + 0.5) * H;
      const s = Math.max(44, (logoScale * (0.66 + 0.48 * near) * 2.5 * pxUnit) / dpr) / 64;
      anchors[i].style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${s.toFixed(3)})`;
      anchors[i].style.zIndex = String(10 + Math.round(z * 5));
      anchors[i].style.pointerEvents = hid > 0.5 ? 'none' : '';
      hidden[i] = hid;
    }

    renderer.render(scene, camera);

    // drop a tier if frames stay slow
    if (intro >= 1) {
      frames++;
      slow += ((rawDt > 26 ? 1 : 0) - slow) * 0.02;
      if (!forced && frames > 150 && slow > 0.6) {
        frames = 0; slow = 0;
        // step down: sharpness a little, then points, then sharpness again, then the dust
        drops++;
        if (drops === 1 && dprCap > 1.5) { dprCap = 1.5; layout(); }
        else if (tier > 0) { want[tier] = 0; tier--; }
        else if (dprCap > 1) { dprCap = 1; layout(); }
        else scene.remove(dust);
      }
    }
  }

  function setRunning(on) {
    if (on === running) return;
    running = on;
    if (on) { last = performance.now(); raf = requestAnimationFrame(frame); }
    else cancelAnimationFrame(raf);
  }
  document.addEventListener('visibilitychange', () => setRunning(!document.hidden));
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); setRunning(false); fail(); });
  if (DEBUG) window.__dbg = { look, ring, mouse, vu, lu, hover, fades, frame, hold, hidden, set hovered(i) { hovered = i; }, get tier() { return tier; }, get dpr() { return dpr; } };
  raf = requestAnimationFrame(frame);
}

start().catch(fail);
