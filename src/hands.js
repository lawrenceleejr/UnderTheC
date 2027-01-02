// Your own hands, as the cameras of the headset see them: the model of the WebXR input profiles (MIT license, see public/controllers), moved by the 25 joints of each hand.
import { grasp } from './helm.js';
import { CanvasTexture, Group, MeshMatcapMaterial, SRGBColorSpace, Vector3 } from 'three';

const _a = new Vector3();
/** Light from above on a soft glove: nothing shines, and the edges are a little brighter, as the fibers stand there. */
let cloth = null;
function glove() {
  if (cloth) return cloth;
  const c = document.createElement('canvas'), g = c.getContext('2d'), N = 256; c.width = c.height = N;
  const all = g.createLinearGradient(70, 0, 170, N); for (const [t, k] of [[0, '#f0e8dc'], [0.38, '#cdc3b6'], [0.72, '#83796f'], [1, '#5a5350']]) all.addColorStop(t, k); g.fillStyle = all; g.fillRect(0, 0, N, N);
  const edge = g.createRadialGradient(128, 128, 84, 128, 128, 128); edge.addColorStop(0, 'rgba(214,220,232,0)'); edge.addColorStop(1, 'rgba(214,220,232,0.34)'); g.fillStyle = edge; g.fillRect(0, 0, N, N);
  cloth = new CanvasTexture(c); cloth.colorSpace = SRGBColorSpace; return cloth;
}
/** One hand. `follow` puts each joint where the headset finds it, and hides the hand while it finds none. */
export function hand(side) {
  const h = new Group(), bones = [], wrist = { value: new Vector3() }, along = { value: new Vector3(0, 0, -1) }; let asked = false, poses = null, rest = null;
  h.visible = false; h.on = 0;
  const skin = new MeshMatcapMaterial({ toneMapped: false, transparent: true });
  // The model ends at the wrist. There it fades, so that no stump is seen.
  skin.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uWrist: wrist, uAlong: along });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uWrist, uAlong; varying float vFrom;').replace('#include <project_vertex>', '#include <project_vertex>\nvFrom = dot((modelMatrix * vec4(transformed, 1.0)).xyz - uWrist, uAlong);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFrom;').replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= smoothstep(-0.030, 0.022, vFrom);');
  };
  const load = async () => {
    asked = true;
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'), { scene } = await new GLTFLoader().loadAsync(`./controllers/hand-${side}.glb`);
    skin.matcap = glove(); scene.traverse((o) => { if (o.isSkinnedMesh) { o.material = skin; o.frustumCulled = false; o.renderOrder = 45; /* nearer than all there is to read, so in front of it */ h.mesh = o; } });
    h.add(scene); h.model = scene;
    rest = {}; scene.traverse((o) => { if (o.isBone || /wrist|thumb|finger/.test(o.name)) rest[o.name] = { p: o.position.clone(), q: o.quaternion.clone() }; });
  };
  h.load = () => { if (!asked) load().catch(() => setTimeout(() => { asked = false; }, 10000)); };
  h.follow = (input, frame, space) => {
    h.seen = false; if (!input) return; h.load(); if (!h.model) return;
    const joints = [...input.values()]; poses ??= new Float32Array(16 * joints.length);
    if (!frame.fillPoses?.(joints, space, poses)) return;
    if (!bones.length) for (const k of input.keys()) bones.push(h.model.getObjectByName(k));
    bones.forEach((b, i) => { if (b) { b.matrix.fromArray(poses, 16 * i); b.matrix.decompose(b.position, b.quaternion, _a); } });
    h.seen = true; h.closed = false; h.position.set(0, 0, 0); h.quaternion.identity();
  };
  /** Closed around what it holds in the ship, whose foot is at `p` and which leans by `q`. */
  h.hold = (p, q) => {
    h.load(); if (!h.model) return; h.seen = true; h.position.copy(p); h.quaternion.copy(q); if (h.closed) return; h.closed = true;
    for (const [n, o] of Object.entries(grasp(side, rest).joints)) { const b = h.model.getObjectByName(n); b.position.copy(o.p); b.quaternion.copy(o.q); }
  };
  /** `bright`: how light it is around you. */
  h.show = (dt, on, bright) => {
    h.on = Math.max(0, Math.min(1, h.on + (on && h.seen ? dt : -dt) / 0.2)); h.visible = h.on > 0 && !!h.model; if (!h.visible) return;
    skin.opacity = h.on; skin.color.setRGB(...bright);
    h.updateWorldMatrix(true, true); const w = h.model.getObjectByName('wrist').matrixWorld; wrist.value.setFromMatrixPosition(w); along.value.set(0, 0, -1).transformDirection(w);
  };
  return h;
}
