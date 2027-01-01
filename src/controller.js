// The controllers one holds, as they really look: the models of the WebXR input profiles (MIT license, see public/controllers).
import { CanvasTexture, Box3, Group, Mesh, MeshBasicMaterial, MeshMatcapMaterial, Quaternion, SRGBColorSpace, TorusGeometry, Vector3 } from 'three';
import { sheet } from './sheet.js';
import { file } from './files.js';

const KNOWN = ['meta-quest-touch-plus', 'oculus-touch-v3', 'meta-quest-touch-pro'], UP = new Vector3(0, 1, 0), FLAT = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2), _q = new Quaternion();
/** Light from above on a dull surface, with a rim of sky. The scenes have lights of their own kind, which these models do not know. */
let shade = null;
function light() {
  if (shade) return shade;
  const c = document.createElement('canvas'), g = c.getContext('2d'), N = 256; c.width = c.height = N; g.fillStyle = '#26221f'; g.fillRect(0, 0, N, N);
  for (const [x, y, r, a, b] of [[128, 128, 128, 'rgba(120,112,104,1)', 'rgba(52,50,54,1)'], [96, 62, 130, 'rgba(255,244,226,0.95)', 'rgba(255,244,226,0)'], [92, 52, 34, 'rgba(255,255,255,0.55)', 'rgba(255,255,255,0)']]) {
    const s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, a); s.addColorStop(1, b); g.fillStyle = s; g.fillRect(0, 0, N, N);
  }
  const rim = g.createRadialGradient(128, 128, 100, 128, 128, 128); rim.addColorStop(0, 'rgba(160,190,230,0)'); rim.addColorStop(1, 'rgba(160,190,230,0.55)'); g.fillStyle = rim; g.fillRect(0, 0, N, N);
  shade = new CanvasTexture(c); shade.colorSpace = SRGBColorSpace; return shade;
}

/** One hand: its model, a ring for the button one is to use, and what its buttons do beside it. */
export function controller(hand, ...names) {
  const c = new Group(), part = {}, spots = c.spots = {}; let asked = null, moves = [];
  const ring = c.ring = new Mesh(new TorusGeometry(1, 0.11, 8, 36).rotateX(Math.PI / 2), new MeshBasicMaterial({ color: 0xffc46b, transparent: true, depthTest: false, toneMapped: false }));
  ring.visible = false; ring.renderOrder = 46; ring.frustumCulled = false; c.add(ring);
  ring.onBeforeRender = (r, s, camera) => { if (ring.faces) ring.quaternion.setFromRotationMatrix(c.matrixWorld).invert().multiply(_q.setFromRotationMatrix(camera.matrixWorld)).multiply(FLAT); ring.scale.setScalar(ring.size * (1 + 0.14 * Math.sin(performance.now() / 180))); ring.updateMatrixWorld(); };
  /** The model that goes with what the headset says it has. */
  c.load = async (profiles) => {
    const name = profiles.find((p) => KNOWN.includes(p)) ?? KNOWN[0]; if (asked === name) return; asked = name;
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'), { scene } = await new GLTFLoader().loadAsync(file(`controllers/${name}-${hand}.glb`));
    c.remove(c.model); c.model = scene; c.add(scene); scene.updateMatrixWorld(true);
    scene.traverse((o) => { part[o.name] = o; if (o.isMesh) { o.renderOrder = 45; o.material = new MeshMatcapMaterial({ matcap: light(), map: o.material.map, toneMapped: false, transparent: true /* drawn late: in front of what there is to read */ }); o.material.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('diffuseColor.rgb * matcapColor.rgb', '(1.25 * diffuseColor.rgb + 0.09) * matcapColor.rgb'); }; /* black plastic shines a little */ o.frustumCulled = false; } });
    const way = (k) => ['value', 'min', 'max'].map((w) => part[`${k}_pressed_${w}`]), [low, high] = hand === 'left' ? ['x_button', 'y_button'] : ['a_button', 'b_button'];
    moves = [['xr_standard_trigger', (p) => p.buttons[0]?.value], ['xr_standard_squeeze', (p) => p.buttons[1]?.value], ['xr_standard_thumbstick', (p) => p.buttons[3]?.value], ['xr_standard_thumbstick_xaxis', (p) => (1 + (p.axes[2] ?? 0)) / 2], ['xr_standard_thumbstick_yaxis', (p) => (1 + (p.axes[3] ?? 0)) / 2], [low, (p) => p.buttons[4]?.value], [high, (p) => p.buttons[5]?.value]]
      .map(([k, of]) => [...way(k), of]).filter(([v, a, b]) => v && a && b);
    // Where the ring goes: round the middle of each thing, across the way in which it gives.
    const turn = c.matrixWorld.clone().invert(), box = new Box3(), at = (o) => o.getWorldPosition(new Vector3()).applyMatrix4(turn), body = new Vector3(0, 0, 0.03);
    for (const [spot, mesh, k] of [['stick', 'thumbstick', null], ['low', low, low], ['high', high, high], ['trigger', 'trigger'], ['grip', 'squeeze']]) {
      if (!part[mesh]) continue;
      const mid = box.setFromObject(part[mesh]).getCenter(new Vector3()).applyMatrix4(turn), size = box.getSize(new Vector3());
      const [, a, b] = way(k ?? low), out = spot === 'trigger' || spot === 'grip' ? mid.clone().sub(body).normalize() : a && b ? at(a).sub(at(b)).normalize() : UP;
      spots[spot] = { mid: mid.clone().addScaledVector(out, 0.003), out, size: 0.62 * Math.max(...size.toArray()) };
    }
  };
  /** Its buttons and its stick move like the real ones. */
  c.feel = (pad) => { for (const [v, a, b, of] of moves) { const k = of(pad) ?? 0; v.position.lerpVectors(a.position, b.position, k); v.quaternion.slerpQuaternions(a.quaternion, b.quaternion, k); } };
  c.point = (what) => { const s = spots[what]; ring.visible = !!s; if (s) { ring.position.copy(s.mid); ring.quaternion.setFromUnitVectors(UP, s.out); ring.size = s.size; ring.faces = what === 'trigger' || what === 'grip'; } };
  const label = c.label = sheet(0.17, 0.073, 680, 292), { g } = label;
  c.write = (...rows) => { rows = rows.filter(Boolean); g.clearRect(0, 0, 680, 292); g.fillStyle = 'rgba(16,13,12,0.72)'; g.beginPath(); g.roundRect(0, 0, 680, 52 + 78 * rows.length, 36); g.fill(); g.fillStyle = '#f5eee6'; g.font = '400 54px Inter, sans-serif'; rows.forEach((t, i) => g.fillText(t, 36, 84 + 78 * i, 615)); label.map.needsUpdate = true; };
  c.write(...names);
  return c;
}
