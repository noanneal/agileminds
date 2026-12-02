import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/* The Agile Minds lens: a two-mirror kaleidoscope.
   Pass 1 draws one wedge of the object cell: 3D glass chips cut from the logo's own shapes, lit from behind.
   Pass 2 folds that wedge with the mirrors and looks at it through a lens (focus, fringe, vignette). */

const HEX = {
  green: "#0C9347", leaf: "#47B449", lime: "#BFD884", red: "#ED4A2C", orange: "#F47522", amber: "#FBB21A",
  purple: "#633089", lilac: "#B987BC", peri: "#8E94CA", blue: "#0656A2", sky: "#6BCCEB", clear: "#E6F3F4",
};

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
const easeOut = (t) => 1 - Math.pow(1 - Math.min(Math.max(t, 0), 1), 3);

function weighted(rand, table) {
  let total = 0;
  for (const [, w] of table) total += w;
  let x = rand() * total;
  for (const [k, w] of table) { x -= w; if (x <= 0) return k; }
  return table[0][0];
}

/* The logo's shapes */
function starShape(rho = 0.95) {
  const r = 1 - rho, P = Math.PI, s = new THREE.Shape();
  s.moveTo(1, r);
  s.absarc(1, 0, r, P / 2, -P / 2, true);
  s.absarc(1, -1, rho, P / 2, P, false);
  s.absarc(0, -1, r, 0, P, true);
  s.absarc(-1, -1, rho, 0, P / 2, false);
  s.absarc(-1, 0, r, -P / 2, P / 2, true);
  s.absarc(-1, 1, rho, -P / 2, 0, false);
  s.absarc(0, 1, r, P, 0, true);
  s.absarc(1, 1, rho, P, P * 1.5, false);
  return s;
}
function petalShape() {
  const R = Math.SQRT2, a = Math.PI / 4, s = new THREE.Shape();
  s.moveTo(0, -1);
  s.absarc(-1, 0, R, -a, a, false);
  s.absarc(1, 0, R, Math.PI - a, Math.PI + a, false);
  return s;
}
function discShape() {
  const s = new THREE.Shape();
  s.absarc(0, 0, 1, 0, Math.PI * 2, false);
  return s;
}
function ringShape() {
  const s = discShape();
  const pts = starShape().getPoints(10).map((p) => new THREE.Vector2(p.x * 0.66, p.y * 0.66));
  s.holes.push(new THREE.Path().setFromPoints(pts));
  return s;
}
function chipGeometry(shape, depth = 0.24) {
  let g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.17, bevelSize: 0.13, bevelSegments: 5, curveSegments: 14 });
  g.deleteAttribute("uv");
  g.deleteAttribute("normal");
  g = mergeVertices(g, 1e-4);
  g.computeVertexNormals();
  g.center();
  g.computeBoundingBox();
  const b = g.boundingBox, k = 1 / Math.max(b.max.x, b.max.y);
  g.scale(k, k, k);
  return g;
}
function roundGeometry(flat) {
  const g = new THREE.SphereGeometry(1, 28, 18);
  g.deleteAttribute("uv");
  if (flat !== 1) { g.scale(1, 1, flat); g.computeVertexNormals(); }
  return g;
}

const CHIP_VS = `
  attribute vec3 aTint; attribute float aDens;
  varying vec3 vN; varying vec3 vTint; varying float vDens; varying vec3 vP;
  void main(){
    vP = position + aTint * 7.0;
    mat4 m = modelViewMatrix * instanceMatrix;
    vN = normalize(mat3(m) * normal);
    vTint = aTint; vDens = aDens;
    gl_Position = projectionMatrix * m * vec4(position, 1.0);
  }`;

/* Light from behind passes through the glass: longer path and steeper faces take more of it. */
const ABSORB_FS = `
  uniform float uRound; uniform float uEdge;
  varying vec3 vN; varying vec3 vTint; varying float vDens; varying vec3 vP;
  void main(){
    float nz = abs(normalize(vN).z);
    float thick = mix(1.0 / clamp(nz, 0.6, 1.0), 0.3 + 0.9 * nz, uRound);
    float streak = 0.5 + 0.5 * sin(dot(vP.xy, vec2(3.1, 4.3)) + 1.6 * sin(vP.y * 3.7 + vP.x * 1.9));
    thick *= 0.82 + 0.36 * streak;
    vec3 T = pow(vTint, vec3(vDens * thick));
    T *= mix(1.0, uEdge, pow(1.0 - nz, 2.6));
    float pipe = smoothstep(0.55, 0.8, nz) * (1.0 - smoothstep(0.8, 0.97, nz));
    T *= 1.0 + mix(0.3 * pipe, 0.12 * pow(nz, 6.0), uRound);
    gl_FragColor = vec4(T, 1.0);
  }`;

/* What the glass surface throws back: two studio lights and a soft sky, plus glints from the inner faces. */
const SPEC_FS = `
  uniform float uGlint;
  varying vec3 vN; varying vec3 vTint;
  const vec3 K1 = vec3(-0.46, 0.60, 0.655);
  const vec3 K2 = vec3(0.62, 0.21, 0.755);
  const vec3 K3 = vec3(0.15, -0.55, 0.82);
  void main(){
    vec3 n = normalize(vN);
    vec3 col;
    if (gl_FrontFacing) {
      vec3 R = vec3(0.0, 0.0, -1.0) + 2.0 * n.z * n;
      float F = 0.04 + 0.96 * pow(1.0 - clamp(n.z, 0.0, 1.0), 5.0);
      float s = 4.5 * pow(max(dot(R, K1), 0.0), 70.0) + 0.9 * pow(max(dot(R, K2), 0.0), 14.0);
      float sky = mix(0.12, 0.9, smoothstep(-0.3, 0.9, R.y));
      col = vec3(s * (0.22 + F)) + vec3(1.0, 0.98, 0.95) * (F * 0.55 + 0.035) * sky;
    } else {
      vec3 nb = -n;
      vec3 R = vec3(0.0, 0.0, -1.0) + 2.0 * nb.z * nb;
      float s = 2.2 * pow(max(dot(R, K3), 0.0), 60.0) + 0.5 * pow(max(dot(R, K1), 0.0), 24.0);
      col = mix(vTint, vec3(1.0), 0.35) * s * 0.6;
    }
    gl_FragColor = vec4(col * uGlint, 1.0);
  }`;

const NB = 12;
const BG_FS = `
  uniform vec4 uCam; uniform float uRot; uniform vec3 uBack; uniform float uWash; uniform sampler2D tFar; uniform float uFarBlur;
  uniform vec3 uBlobP[${NB}]; uniform vec3 uBlobC[${NB}];
  varying vec2 vUv;
  void main(){
    vec2 c = uCam.xy + vUv * uCam.zw;
    float cs = cos(-uRot), sn = sin(-uRot);
    vec2 f = mat2(cs, sn, -sn, cs) * c;
    vec3 col = uBack * (1.05 - 0.09 * dot(c, c));
    for (int i = 0; i < ${NB}; i++) {
      vec2 d = f - uBlobP[i].xy;
      float g = exp(-dot(d, d) / (uBlobP[i].z * uBlobP[i].z));
      col *= mix(vec3(1.0), uBlobC[i], uWash * g);
    }
    vec3 farT = textureLod(tFar, vUv, 1.2).rgb * 0.2;
    for (int i = 0; i < 8; i++) {
      float fi = float(i), ang = fi * 2.39996;
      vec2 o = sqrt((fi + 0.5) / 8.0) * uFarBlur * vec2(cos(ang), sin(ang) * uCam.z / uCam.w);
      farT += textureLod(tFar, vUv + o, 1.2).rgb * 0.1;
    }
    gl_FragColor = vec4(col * farT, 1.0);
  }`;

const QUAD_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const LENS_FS = `
  precision highp float;
  uniform sampler2D tCell; uniform vec4 uCam; uniform vec2 uRes;
  uniform float uPhi; uniform float uSectors; uniform float uAxis;
  uniform float uBlur; uniform float uZoom; uniform float uDist; uniform float uCA;
  uniform float uSeam; uniform float uLoss; uniform float uT; uniform float uMaxLod;
  varying vec2 vUv;

  vec3 scene(vec2 p, float lod){
    float r = min(length(p), 1.03);
    float a0 = mod(atan(p.y, p.x) - uAxis, 6.2831853);
    float a = mod(a0, 2.0 * uPhi);
    a = abs(a - uPhi);
    vec2 c = r * vec2(cos(a), sin(a));
    vec3 col = min(textureLod(tCell, (c - uCam.xy) / uCam.zw, min(lod, uMaxLod)).rgb, vec3(2.2));
    float sd = min(a, uPhi - a) * r;
    float w = 0.0016 + lod * 0.004;
    col *= 1.0 - uSeam * (1.0 - smoothstep(0.0, w, sd)) * smoothstep(0.0, 0.08, r);
    float k = floor(a0 / uPhi);
    col *= pow(1.0 - uLoss, min(k, uSectors - 1.0 - k));
    return col;
  }
  vec3 fringe(vec2 q, float lod){
    float s = uCA * dot(q, q);
    return vec3(scene(q * (1.0 + s), lod).r, scene(q, lod).g, scene(q * (1.0 - s), lod).b);
  }
  float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }

  void main(){
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    float aa = 3.0 / uRes.x;
    float alpha = 1.0 - smoothstep(1.0 - aa, 1.0, r);
    if (alpha <= 0.0) discard;
    vec2 q = p * (1.0 - uDist * (1.0 - r * r)) * uZoom;
    vec3 col;
    if (uBlur > 0.004) {
      float lod = uBlur * 5.2;
      col = fringe(q, lod) * 0.16;
      float spin = hash(gl_FragCoord.xy) * 6.2831853;
      for (int i = 0; i < 12; i++) {
        float fi = float(i);
        float ang = fi * 2.39996 + spin;
        float rad = sqrt((fi + 0.5) / 12.0) * uBlur * 0.07;
        col += scene(q + rad * vec2(cos(ang), sin(ang)), lod) * 0.07;
      }
    } else {
      col = fringe(q, 0.0);
    }
    vec3 g1 = scene(q, 3.0), g2 = scene(q, 5.0);
    col += max(g1 - col, 0.0) * 0.16 + max(g2 - col, 0.0) * 0.10;
    col = mix(col, 1.0 + (col - 1.0) / (1.0 + (col - 1.0) * 1.4), step(1.0, col));
    float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
    float dk = 1.0 - clamp(luma, 0.0, 1.0);
    col = max(mix(vec3(luma), col, 0.94 + 0.3 * dk * dk), 0.0);
    col *= mix(1.0, 0.93, smoothstep(0.5, 1.0, r));
    col *= 1.0 - 0.2 * smoothstep(0.94, 1.0, r);
    float rim = smoothstep(0.962, 0.985, r) * (1.0 - smoothstep(0.988, 1.0, r));
    float lit = dot(p / max(r, 1e-4), normalize(vec2(-0.55, 0.83)));
    col += 0.22 * rim * max(lit, 0.0);
    col *= 1.0 - 0.22 * rim * max(-lit, 0.0);
    col += (hash(gl_FragCoord.xy + fract(uT) * 91.7) - 0.5) * 0.016;
    gl_FragColor = vec4(toSRGB(clamp(col, 0.0, 1.0)), alpha);
  }`;

const TYPE_DEFS = [
  { key: "star", make: () => chipGeometry(starShape()), round: 0, boost: 1.32 },
  { key: "petal", make: () => chipGeometry(petalShape()), round: 0, boost: 1.3 },
  { key: "disc", make: () => chipGeometry(discShape()), round: 0, boost: 0.95 },
  { key: "ring", make: () => chipGeometry(ringShape(), 0.2), round: 0, boost: 1.08 },
  { key: "lentil", make: () => roundGeometry(0.5), round: 1, boost: 0.95 },
  { key: "bead", make: () => roundGeometry(1), round: 1, boost: 1 },
];

function makeChips(seed, bias) {
  const rand = rng(seed), chips = [], Rc = 1.22;
  const LARGE = [["sky", 2.6], ["lilac", 3], ["peri", 3], ["lime", 0.6], ["amber", 1.3], ["clear", 3.2]];
  const MID = [["purple", 3.2], ["blue", 2.2], ["lilac", 1.6], ["peri", 1.6], ["sky", 1.6], ["orange", 2.1], ["red", 2], ["amber", 2.3], ["leaf", 0.6], ["green", 0.5], ["lime", 0.6], ["clear", 1.4]];
  const BEAD = [["purple", 2], ["blue", 1.6], ["red", 2.2], ["amber", 2.6], ["orange", 1.6], ["green", 0.6], ["leaf", 0.6], ["sky", 1], ["clear", 1.4]];
  if (bias) { LARGE.push([bias, 9]); MID.push([bias, 9]); BEAD.push([bias, 4]); }
  const DEEP = { purple: 1, blue: 1, green: 1, red: 1 };
  const place = (sep) => {
    for (let k = 0; k < 500; k++) {
      const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * Rc, x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (!sep) { if (r < 0.19) continue; return [x, y]; }
      let ok = true;
      for (const c of chips) { if (c.sep && Math.hypot(c.x - x, c.y - y) < c.sep + sep) { ok = false; break; } }
      if (ok) return [x, y];
    }
    return null;
  };
  const add = (cls, n) => {
    for (let i = 0; i < n; i++) {
      let type, size, tintKey, dens, sep, A;
      if (cls === "L") {
        type = weighted(rand, [["star", 38], ["petal", 30], ["disc", 6], ["ring", 22], ["lentil", 4]]);
        size = 0.105 + rand() * 0.07; tintKey = weighted(rand, LARGE); dens = 0.5 + rand() * 0.32; sep = size * 0.78; A = 0.12 + rand() * 0.3;
      } else if (cls === "M") {
        type = weighted(rand, [["star", 28], ["petal", 26], ["disc", 12], ["ring", 12], ["lentil", 22]]);
        size = 0.038 + rand() * 0.04; tintKey = weighted(rand, MID); dens = DEEP[tintKey] ? 0.5 + rand() * 0.28 : 0.85 + rand() * 0.4; sep = size * 0.7; A = 0.2 + rand() * 0.45;
      } else {
        type = "bead"; size = 0.009 + rand() * 0.017; tintKey = weighted(rand, BEAD); dens = DEEP[tintKey] ? 0.9 : 1.4; sep = 0; A = 0;
      }
      const at = place(sep);
      if (!at) continue;
      chips.push({
        type, cls, x: at[0], y: at[1], size, sep, dens, tint: new THREE.Color(HEX[tintKey]),
        spin0: rand() * 6.283, spinW: (rand() - 0.5) * 0.5, A, w1: 0.25 + rand() * 0.5, w2: 0.2 + rand() * 0.5, p1: rand() * 6.283, p2: rand() * 6.283,
        flip: cls === "M" && rand() < 0.12 ? 0.12 + rand() * 0.14 : 0, dr: 0.01 + rand() * 0.035, dw: 0.08 + rand() * 0.16, dp: rand() * 6.283,
      });
    }
  };
  const fix = (type, x, y, size, key, dens, A) => chips.push({ type, cls: "F", x, y, size, sep: size * 0.7, dens, tint: new THREE.Color(HEX[key]), spin0: rand() * 6.283, spinW: 0.12, A, w1: 0.4, w2: 0.33, p1: rand() * 6.283, p2: rand() * 6.283, flip: 0, dr: 0.012, dw: 0.1, dp: rand() * 6.283 });
  fix("star", 0, 0, 0.12, bias || "amber", bias && DEEP[bias] ? 0.62 : 0.9, 0.1);
  Object.assign(chips[0], { sep: 0.16, hold: true, dr: 0 });
  fix("petal", -0.17, 0.13, 0.058, "purple", 0.62, 0.3);
  fix("petal", 0.2, -0.1, 0.055, "red", 0.7, 0.3);
  fix("lentil", 0.03, -0.21, 0.036, "blue", 0.75, 0.2);
  add("L", 50); add("M", 170); add("B", 190);
  return chips;
}

function makeFar(seed, bias) {
  const rand = rng(seed), chips = [];
  const TINT = [["sky", 3], ["lilac", 3.2], ["peri", 3], ["amber", 0.3], ["clear", 1.5]];
  if (bias) TINT.push([bias, 5]);
  for (let i = 0; i < 54; i++) {
    const a = rand() * Math.PI * 2, r = 0.26 + Math.sqrt(rand()) * 1.04, key = weighted(rand, TINT);
    chips.push({
      type: weighted(rand, [["star", 40], ["petal", 34], ["disc", 6], ["ring", 20]]), x: Math.cos(a) * r, y: Math.sin(a) * r, size: 0.1 + rand() * 0.13,
      dens: 0.4 + rand() * 0.35, tint: new THREE.Color(HEX[key]),
      spin0: rand() * 6.283, spinW: (rand() - 0.5) * 0.3, A: 0.1 + rand() * 0.3, w1: 0.2 + rand() * 0.3, w2: 0.2 + rand() * 0.3, p1: rand() * 6.283, p2: rand() * 6.283, flip: 0, dr: 0.02, dw: 0.1, dp: rand() * 6.283,
    });
  }
  return chips;
}

function lensScene(canvas, opts) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.maxDpr || 2));
  renderer.setClearColor(0x000000, 0);
  const hdr = renderer.extensions.has("EXT_color_buffer_float") || renderer.extensions.has("EXT_color_buffer_half_float");
  const M = 0.045;

  const cell = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(0, 1, 1, 0, 0.1, 30);
  cam.position.z = 10;
  const group = new THREE.Group();
  cell.add(group);

  const br = rng((opts.seed || 21) + 5);
  const washTints = ["sky", "lilac", "peri", "lime", "sky", "lilac", "amber", "peri", "sky", "lilac", "peri", "lime"];
  const blobP = [], blobC = [];
  for (let i = 0; i < NB; i++) {
    const a = br() * Math.PI * 2, r = Math.sqrt(br()) * 1.05;
    blobP.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0.22 + br() * 0.26));
    blobC.push(new THREE.Color(HEX[washTints[i]]));
  }
  const bgMat = new THREE.ShaderMaterial({
    vertexShader: QUAD_VS, fragmentShader: BG_FS, depthTest: false, depthWrite: false,
    uniforms: { uCam: { value: new THREE.Vector4() }, uRot: { value: 0 }, uBack: { value: new THREE.Color(1.0, 0.982, 0.95) }, uWash: { value: opts.wash ?? 0.3 }, uBlobP: { value: blobP }, uBlobC: { value: blobC }, tFar: { value: null }, uFarBlur: { value: opts.farBlur ?? 0.015 } },
  });
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat);
  bg.frustumCulled = false; bg.renderOrder = -1;
  cell.add(bg);

  const specUniform = { value: opts.glint ?? 1 };
  const geos = {};
  function build(chips, parent, withSpec, edge) {
    const sets = [];
    for (const def of TYPE_DEFS) {
      const list = chips.filter((c) => c.type === def.key);
      if (!list.length) continue;
      const geo = (geos[def.key] || (geos[def.key] = def.make())).clone();
      const tint = new Float32Array(list.length * 3), dens = new Float32Array(list.length);
      list.forEach((c, i) => { c.tint.toArray(tint, i * 3); dens[i] = c.dens * (def.round ? 1 : 0.85 + c.size * 2.2); });
      geo.setAttribute("aTint", new THREE.InstancedBufferAttribute(tint, 3));
      geo.setAttribute("aDens", new THREE.InstancedBufferAttribute(dens, 1));
      const absorb = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({
        vertexShader: CHIP_VS, fragmentShader: ABSORB_FS, uniforms: { uRound: { value: def.round }, uEdge: { value: edge } },
        depthTest: false, depthWrite: false, transparent: true, side: THREE.FrontSide,
        blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      }), list.length);
      absorb.frustumCulled = false; absorb.renderOrder = 1;
      parent.add(absorb);
      if (withSpec) {
        const spec = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({
          vertexShader: CHIP_VS, fragmentShader: SPEC_FS, uniforms: { uGlint: specUniform },
          depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide,
          blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
        }), list.length);
        spec.instanceMatrix = absorb.instanceMatrix;
        spec.frustumCulled = false; spec.renderOrder = 2;
        parent.add(spec);
      }
      sets.push({ def, list, absorb });
    }
    return sets;
  }
  const sets = build(makeChips(opts.seed || 21, opts.bias), group, true, opts.edge ?? 0.62);
  const farScene = new THREE.Scene(), farGroup = new THREE.Group();
  farScene.add(farGroup);
  const farSets = build(makeFar((opts.seed || 21) + 9, opts.bias), farGroup, false, 1);

  let rt = null, rtFar = null;
  const post = new THREE.Scene(), postCam = new THREE.Camera();
  const u = {
    tCell: { value: null }, uCam: { value: new THREE.Vector4() }, uRes: { value: new THREE.Vector2(1, 1) },
    uPhi: { value: 0.5 }, uSectors: { value: 12 }, uAxis: { value: Math.PI / 2 },
    uBlur: { value: 0 }, uZoom: { value: 1 }, uDist: { value: opts.dist ?? 0.07 }, uCA: { value: opts.ca ?? 0.007 },
    uSeam: { value: opts.seam ?? 0.07 }, uLoss: { value: opts.loss ?? 0.008 }, uT: { value: 0 }, uMaxLod: { value: 8 },
  };
  post.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader: LENS_FS, uniforms: u, transparent: true, depthTest: false })));

  let W = 2, H = 2, sectors = 12;
  function configure() {
    const phi = (Math.PI * 2) / sectors;
    const top = Math.sin(Math.min(phi, Math.PI / 2));
    cam.left = -M; cam.right = 1 + M; cam.bottom = -M; cam.top = top + M;
    cam.updateProjectionMatrix();
    const R = Math.min(W, H) / 2;
    const w = Math.max(64, Math.min(2048, Math.round(R * (1 + 2 * M)))), h = Math.max(32, Math.round(w * (top + 2 * M) / (1 + 2 * M)));
    if (rt) rt.dispose();
    rt = new THREE.WebGLRenderTarget(w, h, {
      type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: 4, depthBuffer: false,
      minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true,
    });
    if (rtFar) rtFar.dispose();
    rtFar = new THREE.WebGLRenderTarget(Math.max(32, w >> 1), Math.max(16, h >> 1), {
      type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: false,
      minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true,
    });
    bgMat.uniforms.tFar.value = rtFar.texture;
    u.tCell.value = rt.texture;
    u.uCam.value.set(-M, -M, 1 + 2 * M, top + 2 * M);
    bgMat.uniforms.uCam.value.set(-M, -M, 1 + 2 * M, top + 2 * M);
    u.uPhi.value = phi; u.uSectors.value = sectors;
    u.uMaxLod.value = Math.floor(Math.log2(Math.min(w, h))) - 1;
  }

  const mat = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  function pose(list, tt, theta) {
    for (const set of list) {
      const k = set.def.boost;
      set.list.forEach((c, i) => {
        const tx = c.flip ? tt * c.flip + c.p1 : c.A * Math.sin(tt * c.w1 + c.p1);
        const ty = c.A * Math.sin(tt * c.w2 + c.p2);
        e.set(tx, ty, c.hold ? -theta : c.spin0 + tt * c.spinW, "ZXY");
        q.setFromEuler(e);
        v.set(c.x + c.dr * Math.cos(tt * c.dw + c.dp), c.y + c.dr * Math.sin(tt * c.dw * 0.8 + c.dp), 0);
        sc.setScalar(c.size * k);
        mat.compose(v, q, sc);
        set.absorb.setMatrixAt(i, mat);
      });
      set.absorb.instanceMatrix.needsUpdate = true;
    }
  }
  function frame(s) {
    group.rotation.z = s.theta;
    bgMat.uniforms.uRot.value = s.theta * 0.72;
    cam.position.x = s.panX; cam.position.y = s.panY;
    farGroup.rotation.z = s.theta * 0.7 + 1.3;
    pose(sets, s.tumble, s.theta);
    pose(farSets, s.tumble * 0.6 + 40, 0);
    u.uBlur.value = s.blur; u.uZoom.value = 1 - 0.07 * s.blur; u.uT.value = s.time;
    renderer.setRenderTarget(rtFar);
    renderer.setClearColor(0xffffff, 1);
    renderer.clear();
    renderer.render(farScene, cam);
    renderer.setRenderTarget(rt);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(cell, cam);
    renderer.setRenderTarget(null);
    renderer.render(post, postCam);
  }
  function resize(w, h) {
    renderer.setSize(w, h, false);
    const d = renderer.getPixelRatio();
    W = Math.round(w * d); H = Math.round(h * d);
    u.uRes.value.set(W, H);
    configure();
  }
  function set(next) {
    if (next.sectors && next.sectors !== sectors) { sectors = Math.max(4, Math.round(next.sectors / 2) * 2); configure(); }
    if (next.seam != null) u.uSeam.value = next.seam;
    if (next.glint != null) specUniform.value = next.glint;
    if (next.wash != null) bgMat.uniforms.uWash.value = next.wash;
  }
  sectors = Math.max(4, Math.round((opts.sectors || 12) / 2) * 2);
  return { renderer, frame, resize, set, dispose() { rt && rt.dispose(); rtFar && rtFar.dispose(); renderer.dispose(); } };
}

function mount(canvas, extra = {}) {
  if (canvas.__lens) return canvas.__lens;
  let data = {};
  try { data = canvas.dataset.lensOpts ? JSON.parse(canvas.dataset.lensOpts) : {}; } catch (err) { data = {}; }
  const opts = Object.assign({ sectors: 12, speed: 0.05, seed: 21 }, data, extra);
  const still = opts.freeze ?? window.AMC_LENS_STILL;
  const calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let s;
  try { s = lensScene(canvas, opts); } catch (err) { canvas.dataset.lensError = String(err); return null; }
  const t0 = opts.t0 ?? 54;
  const state = { theta: (opts.speed || 0) * t0, tumble: 0.7 * t0, time: 0, blur: 0, panX: 0, panY: 0 };
  const dial = canvas.parentNode && canvas.parentNode.parentNode ? canvas.parentNode.parentNode.querySelector("[data-lens-dial]") : null;
  const INTRO = 2.8;
  let base = calm ? opts.speed * 0.3 : opts.speed, omega = base, introAt = calm ? -99 : 0, drag = null, tx = 0, ty = 0, visible = true, raf = 0, stopped = false;

  const size = () => { const w = canvas.clientWidth || 300, h = canvas.clientHeight || 300; s.resize(w, h); };
  const draw = () => { s.frame(state); if (dial) dial.style.transform = "rotate(" + (-state.theta).toFixed(4) + "rad)"; };
  size();

  if (still != null) {
    const t = Number(still);
    state.time = t; state.theta = opts.speed * (t0 + t); state.tumble = 0.7 * (t0 + t);
    state.blur = opts.blur ?? Math.pow(1 - easeOut(t / INTRO), 1.4);
    draw();
  } else {
    let last = performance.now(), slow = 0, scale = s.renderer.getPixelRatio();
    const tick = (now) => {
      if (stopped) return;
      raf = requestAnimationFrame(tick);
      const raw = (now - last) / 1000, dt = Math.min(raw, 0.05);
      last = now;
      if (!visible) return;
      if (raw < 0.25) {
        slow = raw > 0.03 ? slow + 1 : Math.max(0, slow - 1);
        if (slow > 40 && scale > 1) { scale = Math.max(1, scale - 0.5); s.renderer.setPixelRatio(scale); size(); slow = 0; }
      }
      state.time += dt;
      if (!drag) { omega += (base - omega) * (1 - Math.exp(-dt * 1.7)); state.theta += omega * dt; }
      state.tumble += dt * (0.7 + Math.min(Math.abs(omega), 3) * 1.2);
      state.panX += (tx - state.panX) * (1 - Math.exp(-dt * 4));
      state.panY += (ty - state.panY) * (1 - Math.exp(-dt * 4));
      state.blur = Math.pow(1 - easeOut((state.time - introAt) / INTRO), 1.4);
      draw();
    };
    raf = requestAnimationFrame(tick);
    const where = (ev) => { const b = canvas.getBoundingClientRect(); return [((ev.clientX - b.left) / b.width) * 2 - 1, ((ev.clientY - b.top) / b.height) * 2 - 1]; };
    canvas.addEventListener("pointerdown", (ev) => { const [x, y] = where(ev); if (Math.hypot(x, y) > 1) return; drag = { a: Math.atan2(y, x), t: performance.now() }; canvas.setPointerCapture && canvas.setPointerCapture(ev.pointerId); canvas.style.cursor = "grabbing"; });
    canvas.addEventListener("pointermove", (ev) => {
      const [x, y] = where(ev);
      if (drag) {
        const a = Math.atan2(y, x), now = performance.now();
        let d = a - drag.a;
        if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2;
        state.theta -= d;
        const dt = Math.max((now - drag.t) / 1000, 0.008);
        omega = Math.max(-3, Math.min(3, omega * 0.6 + (-d / dt) * 0.4));
        drag.a = a; drag.t = now;
      } else { tx = x * 0.035; ty = -y * 0.035; }
    });
    const up = () => { drag = null; canvas.style.cursor = "grab"; };
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("pointerleave", () => { tx = 0; ty = 0; });
    canvas.style.cursor = "grab";
    canvas.style.touchAction = "pan-y";
    if (typeof IntersectionObserver !== "undefined") new IntersectionObserver((en) => { visible = en[0].isIntersecting; }).observe(canvas);
  }
  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => { size(); if (still != null) draw(); }) : null;
  ro && ro.observe(canvas);
  canvas.dataset.lensReady = "1";
  const handle = {
    set(next) { s.set(next); if (next.speed != null) base = calm ? next.speed * 0.3 : next.speed; if (still != null) draw(); },
    refocus() { introAt = state.time; },
    frame: draw,
    spin(amount) { omega += amount; },
    stop() { stopped = true; cancelAnimationFrame(raf); ro && ro.disconnect(); s.dispose(); },
  };
  canvas.__lens = handle;
  return handle;
}

function mountAll(root = document) { root.querySelectorAll("canvas[data-amc-lens]").forEach((c) => mount(c)); }

/* One piece of the lens's glass on white, for small tokens. Multiply it onto the page. */
function chipStill(canvas, o = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 3));
  const w = canvas.clientWidth || 128, h = canvas.clientHeight || 128;
  renderer.setSize(w, h, false);
  const def = TYPE_DEFS.find((d) => d.key === (o.type || "star"));
  const geo = def.make();
  geo.setAttribute("aTint", new THREE.InstancedBufferAttribute(new Float32Array(new THREE.Color(HEX[o.tint] || o.tint || HEX.amber).toArray()), 3));
  geo.setAttribute("aDens", new THREE.InstancedBufferAttribute(new Float32Array([o.dens ?? 1]), 1));
  const blend = { depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
  const absorb = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial(Object.assign({ vertexShader: CHIP_VS, fragmentShader: ABSORB_FS, uniforms: { uRound: { value: def.round }, uEdge: { value: o.edge ?? 0.62 } }, side: THREE.FrontSide, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor }, blend)), 1);
  const spec = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial(Object.assign({ vertexShader: CHIP_VS, fragmentShader: SPEC_FS, uniforms: { uGlint: { value: o.glint ?? 1 } }, side: THREE.DoubleSide, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }, blend)), 1);
  const m = new THREE.Matrix4().compose(new THREE.Vector3(), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.tx ?? 0.22, o.ty ?? -0.2, o.spin ?? 0, "ZXY")), new THREE.Vector3(1, 1, 1));
  absorb.setMatrixAt(0, m);
  spec.instanceMatrix = absorb.instanceMatrix;
  absorb.frustumCulled = spec.frustumCulled = false;
  absorb.renderOrder = 1; spec.renderOrder = 2;
  const scene = new THREE.Scene();
  scene.add(absorb, spec);
  const k = o.pad ?? 1.22;
  const cam = new THREE.OrthographicCamera(-k, k, k, -k, 0.1, 30);
  cam.position.z = 10;
  const d = renderer.getPixelRatio();
  const rt = new THREE.WebGLRenderTarget(Math.round(w * d), Math.round(h * d), { type: THREE.HalfFloatType, samples: 4, depthBuffer: false });
  renderer.setRenderTarget(rt);
  renderer.setClearColor(0xffffff, 1);
  renderer.clear();
  renderer.render(scene, cam);
  renderer.setRenderTarget(null);
  const post = new THREE.Scene();
  post.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    vertexShader: QUAD_VS, uniforms: { t: { value: rt.texture } }, depthTest: false,
    fragmentShader: `uniform sampler2D t; varying vec2 vUv;
      vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
      void main(){ vec3 c = texture2D(t, vUv).rgb; float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); float dk = 1.0 - clamp(l, 0.0, 1.0);
        c = max(mix(vec3(l), c, 0.96 + 0.3 * dk * dk), 0.0); gl_FragColor = vec4(toSRGB(clamp(c, 0.0, 1.0)), 1.0); }`,
  })));
  renderer.render(post, new THREE.Camera());
  canvas.dataset.lensReady = "1";
}

export { mount, mountAll, chipStill };
