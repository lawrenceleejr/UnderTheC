// How much of the sun's disk every point of the ground sees, drawn once as the page loads. Shadows on the ground are what one
// looks at in the town: from a map like this they come with a single read, smooth from near and from afar, and the further
// away the thing that casts one, the softer is its edge. Walls and columns ask the map of shadows itself (glsl.js).
import { DoubleSide, LinearFilter, LinearMipmapLinearFilter, Mesh, OrthographicCamera, RedFormat, Scene, ShaderMaterial, Vector3, WebGLRenderTarget } from 'three';
import { HALF, SUN } from './daylight.js';
import { day, ON_FLOOR, ON_MAP, v3 } from './glsl.js';

const [WIDE, LONG] = [2048, 4096];
/** What counts as ground, in a shader: the field, and stone and boards that one can walk on. */
export const FLOOR = (mat, p, n) => `(${mat} == 0 || (${mat} == 1 || ${mat} == 8) && ${n}.y > 0.8 && ${p}.y < 0.6)`;

/** `near` and `far`: the maps of shadows of the town and of the country, each with how far toward the sun what casts them is. */
export function sunOnFloor(renderer, geometry, near, far) {
  const target = new WebGLRenderTarget(WIDE, LONG, { format: RedFormat, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: 4 });
  const { uShadow, uShadow2, uToSun, uToSun2, uField } = day, side = new Vector3(0, 1, 0).cross(new Vector3(...SUN)).normalize(), up = new Vector3(...SUN).cross(side);
  const mesh = new Mesh(geometry, new ShaderMaterial({
    uniforms: { uShadow, uShadow2, uToSun, uToSun2, uField, uHigh: { value: near.high.texture }, uHigh2: { value: far.high.texture }, uLeast: { value: 1.4 * (112 / near.high.width) } },
    vertexShader: /* glsl */ `
attribute vec4 aPos, aNor; varying vec3 vP, vN; flat varying int vMat;
${ON_FLOOR}
void main() {
  int w = int(aPos.w * 32767.0 + 0.5); vMat = w % 100; vN = aNor.xyz; vP = aPos.xyz * (w > 99 ? ${(2 * HALF).toFixed(1)} : ${HALF.toFixed(1)});
  if (vMat == 1) vP.xz += 0.03 * vN.xz; // stones close the joints between them, which would darken their edges
  gl_Position = vec4(onFloor(vP.xz) * 2.0 - 1.0, -vP.y / 64.0, 1.0); // the map looks down, and what lies on top counts
}`,
    fragmentShader: /* glsl */ `
precision highp sampler2DShadow;
uniform sampler2DShadow uShadow, uShadow2; uniform highp sampler2D uHigh, uHigh2; uniform mat4 uToSun, uToSun2; uniform vec3 uField; uniform float uLeast;
varying vec3 vP, vN; flat varying int vMat;
const vec3 SUN = ${v3(SUN)}, SIDE = ${v3(side)}, UP = ${v3(up)};
${ON_MAP}
${ON_FLOOR}
vec2 disk(float i, float n) { float a = 2.39996 * i; return sqrt((i + 0.5) / n) * vec2(cos(a), sin(a)); }
/** s: the place on the map, per: how much of the map a meter is, across and up, and toward the sun; least: m, the softest edge that hides the texels. */
float soft(sampler2DShadow map, sampler2D high, vec3 s, vec3 per, vec2 slope, float least) {
  float mine = (0.5 - s.z) / per.z, sum = 0.0, n = 0.0, most = max(0.5, 2.0 * least);
  for (int i = 0; i < 16; i++) { // what stands in the way, and how far off is it?
    vec2 o = disk(float(i), 16.0) * most; float d = texture2D(high, s.xy + o * per.xy).r - mine + dot(o, slope);
    if (d > 0.10) { sum += d; n += 1.0; }
  }
  if (n < 0.5 || n > 15.5) return n < 0.5 ? 1.0 : 0.0;
  float r = clamp(0.016 * sum / n, least, most), lit = 0.0; // the haze makes the sun a few times as wide as it is
  for (int i = 0; i < 24; i++) { vec2 o = disk(float(i), 24.0) * r; lit += texture(map, vec3(s.xy + o * per.xy, s.z + dot(o, slope) * per.z)); }
  return lit / 24.0;
}
void main() {
  if (!${FLOOR('vMat', 'vP', 'vN')}) discard;
  // The map bends straight lines a little: this is the point that its texel stands for.
  vec2 e = vec2(0.01, 0.0), q = vP.xz; q += (gl_FragCoord.xy / vec2(${WIDE}.0, ${LONG}.0) - onFloor(q)) * 0.02 / vec2(onFloor(q + e).x - onFloor(q - e).x, onFloor(q + e.yx).y - onFloor(q - e.yx).y);
  vec3 n = normalize(vN), p = vec3(q.x, vP.y, q.y) + n * 0.03, s; vec2 slope = vec2(dot(n, SIDE), dot(n, UP)) / max(dot(n, SUN), 0.1); // m away from the sun for a meter across the map
  float lit = onMap(p, s) ? soft(uShadow, uHigh, s, vec3(vec2(1.0 / 112.0), 1.0 / 229.0), slope, uLeast) : 1.0;
  if (!onMap(p, s)) { s = (uToSun2 * vec4(p, 1.0)).xyz - vec3(0.0, 0.0, 0.0009); if (max(abs(s.x - 0.5), abs(s.y - 0.5)) < 0.495) lit = soft(uShadow2, uHigh2, s, vec3(1.0 / 470.0, 1.0 / 300.0, 1.0 / 659.0), slope, 0.32); }
  gl_FragColor = vec4(lit);
}`, side: DoubleSide }));
  mesh.frustumCulled = false; const scene = new Scene(); scene.add(mesh);
  renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, new OrthographicCamera());
  mesh.material.dispose();
  const map = target.texture; renderer.setRenderTarget(null); target.textures = []; target.dispose(); // the map stays, and the 32 MB of depth go
  return map;
}
