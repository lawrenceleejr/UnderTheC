// What a camera adds, on a flat screen: a shutter that is open for a while, an iris that is open
// for a reason, glass that glows and flares, and film. In a headset your own eyes do all this.
//
// The shutter knows relativity. A pixel is taken back to its place in the world, and from there to
// where it was seen a frame ago, with the head and the velocity of then: so what smears when you
// break into a run is aberration, too.
import {
  BufferAttribute, BufferGeometry, Camera, DepthTexture, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix3, Matrix4, Mesh, NearestFilter, RGBAFormat, Scene, ShaderMaterial, UnsignedIntType,
  Vector2, Vector3, WebGLRenderTarget,
} from 'three';
import { rel, day, COLOUR } from './glsl.js';

const HEAD = /* glsl */ `precision highp float; varying vec2 vUv; uniform sampler2D uTex; uniform vec2 uPx;
float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float noise(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
`;
/** Depth to a place in front of the eye. */
const DEPTH = /* glsl */ `uniform highp sampler2D uDepth; uniform vec2 uNearFar; uniform vec2 uTan;
float zAt(vec2 uv) { float d = texture2D(uDepth, uv).r; return d > 0.99995 ? 1e5 : uNearFar.x * uNearFar.y / (uNearFar.y - d * (uNearFar.y - uNearFar.x)); }
`;
const DOWN = `${HEAD} void main() { vec2 o = uPx * 0.5;
  vec4 a = texture2D(uTex, vUv - o), b = texture2D(uTex, vUv + o), c = texture2D(uTex, vUv + vec2(o.x, -o.y)), d = texture2D(uTex, vUv + vec2(-o.x, o.y));
  // Each sample counts for less the brighter it is, or single pixels would flicker.
  vec4 w = 1.0 / (1.0 + 0.02 * vec4(lum(a.rgb), lum(b.rgb), lum(c.rgb), lum(d.rgb)));
  gl_FragColor = vec4((a.rgb * w.x + b.rgb * w.y + c.rgb * w.z + d.rgb * w.w) / dot(w, vec4(1.0)), 1.0); }`;
const UP = `${HEAD} uniform sampler2D uLow; uniform float uMix; void main() { vec3 s = vec3(0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) s += texture2D(uLow, vUv + vec2(i, j) * uPx).rgb * (i == 0 ? 2.0 : 1.0) * (j == 0 ? 2.0 : 1.0);
  gl_FragColor = vec4(mix(texture2D(uTex, vUv).rgb, s / 16.0, uMix), 1.0); }`;

/** Exposure and focus: one pixel that remembers. */
const METER = `${HEAD}${DEPTH} uniform sampler2D uWas; uniform float uDt, uKey, uFar, uFocus, uMost; void main() {
  float s = 0.0, w = 0.0;
  for (int j = 0; j < 9; j++) for (int i = 0; i < 16; i++) {
    vec2 q = (vec2(i, j) + 0.5) / vec2(16.0, 9.0), e = q - vec2(0.5, 0.46);
    float k = exp(-5.0 * dot(e, e));
    s += k * log2(lum(min(texture2D(uTex, q).rgb, vec3(60.0))) + 0.003); w += k;
  }
  float avg = exp2(s / w);
  // It goes only part of the way: the night stays dark, and the light ahead stays blinding.
  float want = clamp(uKey * pow(0.33 / avg, 0.76), 0.02, uMost);
  float z = 0.0, n = 0.0;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { z += 1.0 / min(zAt(vec2(0.5, 0.47) + vec2(i, j) * vec2(0.016, 0.028)), uFar); n += 1.0; }
  float focus = uFocus > 0.0 ? 1.0 / uFocus : z / n;
  vec4 was = texture2D(uWas, vec2(0.5));
  bool first = was.a < 0.5 || !(was.r > 0.0);
  float a = first ? 1.0 : 1.0 - exp(-uDt * (want < was.r ? 4.5 : 1.8)), b = first ? 1.0 : 1.0 - exp(-uDt * 5.0);
  gl_FragColor = vec4(exp2(mix(log2(first ? want : was.r), log2(want), a)), mix(was.g, focus, b), avg, 1.0);
}`;

const SHUTTER = `${HEAD}${DEPTH}
uniform mat3 uToWorld, uToView, uThen; uniform vec3 uBetaNow, uBetaWas, uEyeNow, uEyeWas; uniform vec2 uGammas; uniform float uOpen, uWalk, uCabin; uniform int uTaps;
void main() {
  vec4 here = texture2D(uTex, vUv);
  float z = zAt(vUv);
  vec2 ndc = vUv * 2.0 - 1.0;
  vec3 q = vec3(ndc * uTan, -1.0), was;
  if (uWalk > 0.5) {
    vec3 e = uToWorld * q * min(z, 1e4);
    float g = uGammas.x, l = length(e);
    vec3 r = e + uBetaNow * (g * g / (g + 1.0) * dot(e, uBetaNow) - g * l); // back to the world
    vec3 r0 = z > 9e4 ? r : r + uEyeNow - uEyeWas;
    g = uGammas.y;
    was = uToView * (r0 + uBetaWas * (g * g / (g + 1.0) * dot(r0, uBetaWas) + g * length(r0)));
  } else was = z < uCabin ? q : uThen * q;
  vec2 v = was.z < -1e-4 ? (ndc - was.xy / -was.z / uTan) * 0.5 * uOpen : vec2(0.0);
  float aspect = uTan.x / uTan.y, len = length(v * vec2(aspect, 1.0));
  v *= min(1.0, 0.055 / max(len, 1e-5));
  if (len < 0.0012) { gl_FragColor = here; return; }
  vec3 s = vec3(0.0); float w = 0.0, j = noise(gl_FragCoord.xy) - 0.5;
  for (int i = 0; i < uTaps; i++) {
    vec2 p = vUv + v * ((float(i) + 0.5 + j) / float(uTaps) - 0.5);
    float k = uWalk > 0.5 || (z < uCabin) == (zAt(p) < uCabin) ? 1.0 : 0.0;
    s += min(texture2D(uTex, p).rgb, vec3(400.0)) * k; w += k;
  }
  gl_FragColor = vec4(w > 0.0 ? s / w : here.rgb, 1.0);
}`;
/** Half the size, with the circle of confusion beside the color: a share of the height, < 0 in front. */
const NEARBY = `${HEAD}${DEPTH} uniform sampler2D uMeter; uniform float uIris; void main() {
  float f = texture2D(uMeter, vec2(0.5)).g, c = 1e9;
  vec2 o = uPx * 0.5;
  for (int i = 0; i < 4; i++) { vec2 p = vUv + o * vec2(i % 2 == 0 ? -1.0 : 1.0, i < 2 ? -1.0 : 1.0); c = min(c, f - 1.0 / zAt(p)); }
  c *= uIris; c = sign(c) * max(abs(c) - (c < 0.0 ? 0.0016 : 0.0004), 0.0); // a little out of focus is still sharp: one wants to read a clock beside one
  gl_FragColor = vec4(min(texture2D(uTex, vUv).rgb, vec3(300.0)), clamp(c, -0.014, 0.010)); }`;
/** How much anything in a tile is out of focus, at most. A tile is as large as one thing can spill over another, */
const TILE = `${HEAD} uniform int uSide; void main() { float m = 0.0; ivec2 at = ivec2(gl_FragCoord.xy) * uSide, end = textureSize(uTex, 0) - 1;
  for (int j = 0; j < uSide; j++) for (int i = 0; i < uSide; i++) m = max(m, abs(texelFetch(uTex, min(at + ivec2(i, j), end), 0).a)); gl_FragColor = vec4(m); }`;
/** so the tiles around it say the rest. */
const AROUND = `${HEAD} void main() { float m = 0.0; ivec2 at = ivec2(gl_FragCoord.xy), end = textureSize(uTex, 0) - 1;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) m = max(m, texelFetch(uTex, clamp(at + ivec2(i, j), ivec2(0), end), 0).r); gl_FragColor = vec4(m); }`;
const BOKEH = `${HEAD} uniform sampler2D uReach; uniform float uAspect, uWide; uniform int uTaps, uSide; void main() {
  vec4 here = texture2D(uTex, vUv); float top = texelFetch(uReach, ivec2(gl_FragCoord.xy) / uSide, 0).r;
  if (top < 0.0008) { gl_FragColor = vec4(here.rgb, abs(here.a)); return; } // all of it is sharp, and the print does not even look here
  vec3 s = here.rgb; float w = 1.0, most = min(uWide, top + 0.0012), a = 6.2831853 * noise(gl_FragCoord.xy), fuzz = 1e-9 + abs(here.a);
  int taps = max(int(ceil(float(uTaps) * most / uWide)), min(uTaps, 12)); // a small disk needs fewer
  for (int i = 0; i < taps; i++) {
    float r = sqrt((float(i) + 0.5) / float(taps)) * most;
    a += 2.39996323;
    vec2 p = vUv + r * vec2(cos(a) / uAspect, sin(a));
    vec4 c = texture2D(uTex, p);
    float reach = c.a > here.a ? min(abs(c.a), abs(here.a) * 2.0) : abs(c.a); // what lies behind does not spill over what is sharp
    float k = smoothstep(r - 0.0012, r + 0.0012, reach);
    s += c.rgb * k; w += k; fuzz = max(fuzz, k * min(abs(c.a), c.a < 0.0 ? 1.0 : abs(here.a)));
  }
  gl_FragColor = vec4(s / w, fuzz);
}`;

/** Only what blinds the film flares; and a lamp that comes at you does. */
const PICK = `${HEAD} uniform sampler2D uMeter; uniform float uFrom; void main() {
  vec3 c = texture2D(uTex, vUv).rgb * texture2D(uMeter, vec2(0.5)).r;
  gl_FragColor = vec4(min(c * smoothstep(uFrom, uFrom * 4.5, lum(c)), vec3(2000.0)), 1.0); }`;
/** Through six blades: every light becomes a hexagon. It adds up copies of the picture, each of them soft enough to reach the next. */
const BRIGHT = `${HEAD} uniform float uAspect; void main() {
  vec3 s = vec3(0.0); float soft = log2(max(0.01125 / uPx.y, 1.0)) + 0.5;
  for (int j = -4; j <= 4; j++) for (int i = -4; i <= 4; i++) {
    vec2 q = vec2(float(i) + 0.5 * float(j), 0.8660254 * float(j)) / 4.0;
    if (abs(i + j) > 4) continue;
    s += textureLod(uTex, vUv + q * 0.045 * vec2(1.0 / uAspect, 1.0), soft).rgb;
  }
  gl_FragColor = vec4(min(s / 61.0, vec3(30.0)), 1.0); }`;
/** And a star of six rays, in two goes: first short ones, in r, g and b; then long ones from those. */
const WAYS = `uniform float uAspect; const float REACH = 0.36, N = 16.0; vec2 way(int k) { float a = 0.32 + float(k) * 1.0471976; return vec2(cos(a) / uAspect, sin(a)) * REACH / N; }`;
const SHORT = `${HEAD} ${WAYS} void main() {
  vec3 s = vec3(0.0);
  for (int k = 0; k < 3; k++) { vec2 d = way(k); for (int i = -5; i <= 5; i++) { float x = float(i) / 6.0; s[k] += lum(texture2D(uTex, vUv + d * x).rgb) * (1.0 - abs(x)) / 6.0; } }
  gl_FragColor = vec4(min(s, vec3(4000.0)), 1.0); }`;
const STREAK = `${HEAD} ${WAYS} uniform sampler2D uPick; void main() {
  vec3 s = vec3(0.0), tint = textureLod(uPick, vec2(0.5), 12.0).rgb; tint /= max(lum(tint), 1e-6); float most = max(tint.r, max(tint.g, tint.b)); tint /= max(1.0, 0.5 * most);
  for (int k = 0; k < 3; k++) { vec2 d = way(k); for (int i = -16; i <= 16; i++) {
    float x = abs(float(i)), in_ = sqrt(max(x - 0.5, 0.0) / N), out_ = sqrt(min(x + 0.5, N) / N);
    s += texture2D(uTex, vUv + d * float(i))[k] * (exp(-6.0 * in_) - exp(-6.0 * out_)) * 3.3333 * (i == 0 ? 2.0 : 1.0) * mix(vec3(1.0), vec3(1.25, 0.95, 0.80), out_);
  } }
  gl_FragColor = vec4(min(s * tint / 75.0, vec3(12.0)), 1.0); }`;
/** Light that goes back and forth between the elements before it reaches the film. */
const GHOSTS = `${HEAD} uniform float uAspect; 
vec3 at(vec2 p, float spread) { vec2 e = p - 0.5; return vec3(texture2D(uTex, 0.5 + e * (1.0 + spread)).r, texture2D(uTex, p).g, texture2D(uTex, 0.5 + e * (1.0 - spread)).b) * smoothstep(0.75, 0.35, max(abs(e.x), abs(e.y))); }
void main() {
  vec2 e = vUv - 0.5; vec3 s = vec3(0.0);
  s += at(0.5 - e * 1.00, 0.020) * vec3(0.10, 0.22, 0.20);
  s += at(0.5 - e * 2.30, 0.050) * vec3(0.30, 0.16, 0.08);
  s += at(0.5 - e * 0.62, 0.016) * vec3(0.07, 0.10, 0.26);
  s += at(0.5 + e * 3.60, 0.070) * vec3(0.12, 0.30, 0.16);
  s += at(0.5 - e * 5.20, 0.090) * vec3(0.42, 0.24, 0.10);
  s += at(0.5 + e * 1.55, 0.030) * vec3(0.12, 0.06, 0.18);
  // One ring, all the way round, in the colors of the rainbow.
  vec2 a = e * vec2(uAspect, 1.0); float r = length(a); vec2 u = a / max(r, 1e-4) / vec2(uAspect, 1.0);
  vec3 ring = vec3(texture2D(uTex, vUv - u * 0.43).r, texture2D(uTex, vUv - u * 0.41).g, texture2D(uTex, vUv - u * 0.39).b);
  s += ring * vec3(0.045, 0.038, 0.050) * smoothstep(0.10, 0.45, r);
  gl_FragColor = vec4(s * 0.15, 1.0); }`;
const PRINT = `${COLOUR} ${HEAD.replace('precision highp float;', '')}
uniform sampler2D uSoft, uGlow, uGhost, uStreak, uMeter, uGrainTex; uniform float uFlare, uBloom, uAspect, uTime, uFade, uEye, uDof, uGrade;
void main() {
  vec3 c = texture2D(uTex, vUv).rgb;
  if (uDof > 0.5) { vec4 s = 0.2 * texture2D(uSoft, vUv); for (int i = 0; i < 4; i++) s += 0.2 * texture2D(uSoft, vUv + 1.6 * uPx * vec2(i % 2 == 0 ? -1.0 : 1.0, i < 2 ? -1.0 : 1.0)); /* it has half the pixels, and grain */ c = mix(c, s.rgb, smoothstep(0.0009, 0.0026, s.a)); }
  float e = texture2D(uMeter, vec2(0.5)).r;
  vec3 g = texture2D(uGlow, vUv).rgb;
  c = mix(c, g, uBloom) * e;
  vec3 f = texture2D(uGhost, vUv).rgb + texture2D(uStreak, vUv).rgb;
  // Dust on the front glass, which one sees only against the light.
  float dirt = texture2D(uGrainTex, vUv * vec2(uAspect, 1.0) * 1.3).r * texture2D(uGrainTex, vUv * vec2(uAspect, 1.0) * 0.47).a;
  c += uFlare * (f + g * e * smoothstep(1.0, 6.0, lum(g) * e) * 0.35 * smoothstep(0.25, 0.6, dirt));
  vec2 q = (vUv - 0.5) * vec2(uAspect, 1.0) / max(uAspect, 1.0);
  float r2 = dot(q, q); c *= 1.0 / ((1.0 + 0.75 * r2) * (1.0 + 0.75 * r2)); // cos⁴
  c *= uFade;
  c = tone(c);
  c = mix(c, c * c * (3.0 - 2.0 * c), uGrade * smoothstep(2.4, 1.0, e)); // the town is printed harder than space: haze takes the black out of it, unless it is dark already
  vec3 k = fract(vec3(gl_FragCoord.xy, 997.0 * fract(uTime)) * 0.1031); k += dot(k, k.zyx + 31.32); // no sine of a large number: some phones get stripes from it
  float n = fract((k.x + k.y) * k.z) - 0.5;
  c += n * (0.022 * (1.0 - c) * sqrt(c + 0.002) + 1.0 / 255.0);
  gl_FragColor = vec4(c, 1.0);
}`;

const triangle = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const target = (type = HalfFloatType, filter = LinearFilter) => new WebGLRenderTarget(4, 4, { type, format: RGBAFormat, depthBuffer: false, minFilter: filter, magFilter: filter });

export class Lens {
  taps = 9; // of the shutter
  bokeh = 40; // of the iris
  levels = 6;
  dof = true;
  iris = 0.010; // the circle of confusion, in heights of the picture, at infinity with the focus at one meter
  focus = 0; // m; 0: whatever is ahead
  far = 60;
  key = 1.05;
  most = 3; // exposure, at the most: space is dark
  fade = 1;
  flare = 1;
  bloom = 0.075;
  shutter = 1;
  grade = 0.45; // on foot, how hard the print is
  glare = 3; // how much brighter than white a thing must be to flare

  constructor(renderer) {
    this.renderer = renderer;
    this.sharp = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4 });
    this.sharp.depthTexture = new DepthTexture(4, 4, UnsignedIntType);
    [this.moved, this.near, this.soft, this.bright, this.streak, this.ghost] = Array.from({ length: 6 }, () => target());
    this.short = target(); this.pick = target(HalfFloatType, LinearMipmapLinearFilter); this.pick.texture.magFilter = LinearFilter; this.pick.texture.generateMipmaps = true;
    [this.tile, this.around] = [0, 0].map(() => target(HalfFloatType, NearestFilter));
    this.meters = [target(HalfFloatType, NearestFilter), target(HalfFloatType, NearestFilter)];
    this.meters.forEach((m) => m.setSize(1, 1));
    this.chain = Array.from({ length: this.levels }, () => ({ down: target(), up: target() }));
    const depth = { uDepth: { value: this.sharp.depthTexture }, uNearFar: { value: new Vector2(0.05, 2500) }, uTan: { value: new Vector2(1, 1) } };
    const aspect = { value: 1 }, meter = { value: null }, glare = { value: 3 }, side = { value: 8 };
    this.shared = { ...depth, aspect, meter, glare, side };
    // Where nothing blinds the film there is no flare, and `flares` are not drawn at all.
    const flares = `uniform sampler2D uPick; varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; vec3 m = textureLod(uPick, vec2(0.5), 12.0).rgb; gl_Position = m.r + m.g + m.b > 0.0 ? vec4(position.xy, 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`, blind = { uPick: { value: this.pick.texture } };
    const pass = (fragmentShader, uniforms = {}) => new ShaderMaterial({
      uniforms: { uTex: { value: null }, uPx: { value: new Vector2() }, ...uniforms }, fragmentShader, depthTest: false, depthWrite: false,
      vertexShader: uniforms.uPick ? flares : 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    });
    const v = (value) => ({ value });
    this.pass = {
      down: pass(DOWN), up: pass(UP, { uLow: v(null), uMix: v(0.6) }),
      meter: pass(METER, { ...depth, uWas: v(null), uDt: v(0), uKey: v(1), uFar: v(60), uFocus: v(0), uMost: v(3) }),
      shutter: pass(SHUTTER, { ...depth, uToWorld: v(new Matrix3()), uToView: v(new Matrix3()), uThen: v(new Matrix3()), uBetaNow: v(new Vector3()), uBetaWas: v(new Vector3()), uEyeNow: v(new Vector3()), uEyeWas: v(new Vector3()), uGammas: v(new Vector2(1, 1)), uOpen: v(0.5), uWalk: v(1), uCabin: v(0), uTaps: v(9) }),
      nearby: pass(NEARBY, { ...depth, uMeter: meter, uIris: v(0.01) }),
      tile: pass(TILE, { uSide: side }), around: pass(AROUND), bokeh: pass(BOKEH, { uAspect: aspect, uTaps: v(40), uWide: v(0.014), uSide: side, uReach: v(this.around.texture) }),
      pick: pass(PICK, { uMeter: meter, uFrom: glare }), bright: pass(BRIGHT, { uAspect: aspect, ...blind }), short: pass(SHORT, { uAspect: aspect, ...blind }), streak: pass(STREAK, { uAspect: aspect, ...blind }), ghosts: pass(GHOSTS, { uAspect: aspect, ...blind }),
      print: pass(PRINT, { uMeter: meter, uAspect: aspect, uSpec: rel.uSpec, uColor: v(1), uBeam: v(1), uExposure: v(1), uPost: v(0), uSoft: v(this.soft.texture), uGlow: v(this.chain[0].up.texture), uGhost: v(this.ghost.texture), uStreak: v(this.streak.texture), uGrainTex: day.uGrain, uFlare: v(1), uBloom: v(0.08), uTime: v(0), uFade: v(1), uDof: v(1), uGrade: v(0) }),
    };
    this.quad = new Mesh(triangle);
    this.quad.frustumCulled = false;
    this.scene = new Scene();
    this.scene.add(this.quad);
    this.camera = new Camera();
    this.was = null;
  }

  setSize(w, h) {
    if (w === this.w && h === this.h) return;
    [this.w, this.h] = [w, h];
    const half = [Math.max(2, w >> 1), Math.max(2, h >> 1)];
    this.sharp.setSize(w, h); this.moved.setSize(w, h);
    this.near.setSize(...half); this.soft.setSize(...half);
    this.chain.forEach((l, i) => { for (const t of [l.down, l.up]) t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))); });
    for (const t of [this.pick, this.short, this.bright, this.streak, this.ghost]) t.setSize(Math.max(2, w >> 2), Math.max(2, h >> 2));
    const side = this.shared.side.value = Math.max(4, Math.ceil(0.0145 * half[1])); for (const t of [this.tile, this.around]) t.setSize(...half.map((n) => Math.ceil(n / side)));
    this.shared.aspect.value = w / h;
  }
  set samples(n) { if (this.sharp.samples !== n) { this.sharp.samples = n; this.sharp.dispose(); } }

  run(name, to, tex, set = {}) {
    const m = this.pass[name];
    if (tex) { m.uniforms.uTex.value = tex; m.uniforms.uPx.value.set(1 / tex.image.width, 1 / tex.image.height); }
    for (const k in set) m.uniforms[k].value = set[k];
    this.quad.material = m;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.scene, this.camera);
  }

  /** `turn`: how the ship is turned, in space; null on foot. `cabin`: m, nearer than this moves with me. */
  render(scene, camera, dt, { turn = null, cabin = 0 } = {}) {
    const r = this.renderer;
    rel.uPost.value = 1;
    r.setRenderTarget(this.sharp);
    r.render(scene, camera);
    rel.uPost.value = 0;

    const { uNearFar, uTan, meter } = this.shared;
    uNearFar.value.set(camera.near, camera.far);
    uTan.value.set(1 / camera.projectionMatrix.elements[0], 1 / camera.projectionMatrix.elements[5]);

    // The shutter.
    const now = { view: new Matrix4().copy(camera.matrixWorld), beta: rel.uBeta.value.clone(), gamma: rel.uGamma.value, eye: new Vector3().setFromMatrixPosition(camera.matrixWorld) };
    if (turn) now.view.premultiply(new Matrix4().makeRotationFromQuaternion(turn));
    let picture = this.sharp.texture;
    const was = this.was;
    if (was && was.walk === !turn && this.shutter > 0 && dt > 0) {
      const u = this.pass.shutter.uniforms;
      u.uToWorld.value.setFromMatrix4(now.view);
      u.uToView.value.setFromMatrix4(was.view).transpose();
      u.uThen.value.copy(u.uToView.value).multiply(u.uToWorld.value);
      u.uBetaNow.value.copy(now.beta); u.uBetaWas.value.copy(was.beta); u.uGammas.value.set(now.gamma, was.gamma);
      u.uEyeNow.value.copy(now.eye); u.uEyeWas.value.copy(was.eye);
      // Open for 1/96 s whatever the frame rate: half of a frame of film.
      this.run('shutter', this.moved, picture, { uOpen: this.shutter * Math.min(1, 1 / 96 / dt) * (dt < 0.05 ? 1 : 0.5), uWalk: turn ? 0 : 1, uCabin: cabin, uTaps: this.taps });
      picture = this.moved.texture;
    }
    now.walk = !turn;
    this.was = now;

    // Glow.
    let from = picture;
    for (const l of this.chain) { this.run('down', l.down, from); from = l.down.texture; }
    for (let i = this.levels - 1; i >= 0; i--) {
      const last = i === this.levels - 1;
      this.run('up', this.chain[i].up, this.chain[i].down.texture, { uLow: last ? this.chain[i].down.texture : this.chain[i + 1].up.texture, uMix: 0.72 });
    }
    // Light and distance.
    const [old, next] = this.meters;
    this.run('meter', next, this.chain[Math.min(3, this.levels - 1)].down.texture, { uWas: old.texture, uDt: dt, uKey: this.key, uFar: this.far, uFocus: this.focus, uMost: this.most });
    this.meters.reverse();
    meter.value = next.texture;
    if (this.dof) {
      this.run('nearby', this.near, picture, { uIris: this.iris });
      this.run('tile', this.tile, this.near.texture); this.run('around', this.around, this.tile.texture);
      this.run('bokeh', this.soft, this.near.texture, { uTaps: this.bokeh, uWide: Math.min(0.014, this.iris * 1.8) /* no wider than anything is blurred, so that all samples count */ });
    }
    this.shared.glare.value = this.glare;
    if (this.flare > 0) {
      this.run('pick', this.pick, this.chain[1].down.texture);
      this.run('bright', this.bright, this.pick.texture);
      this.run('short', this.short, this.pick.texture); this.run('streak', this.streak, this.short.texture);
      this.run('ghosts', this.ghost, this.bright.texture);
    }
    this.time = ((this.time ?? 0) + dt) % 100;
    this.run('print', null, picture, { uFlare: this.flare, uBloom: this.bloom, uTime: this.time, uFade: this.fade, uDof: this.dof ? 1 : 0, uGrade: turn ? 0 : this.grade });
  }
  /** After a cut: nothing to smear from, and the eye starts afresh. */
  cut() { this.was = null; }
}
