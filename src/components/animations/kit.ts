// Kit 3D compartido para las escenas isométricas (Three.js + colores de marca).
import * as THREE from "three";
import { runLoop, makeRnd } from "./loop";
export { THREE };
export * from "./loop";

export const COL = {
  navy: "#001F6B", orange: "#FF6800", amber: "#FFC107", steel: "#B3B3B3", sky: "#8DA0D2",
  slate: "#8790AD", dark: "#0f1d3d", black: "#0b1430", floor: "#cdd0d7",
  wood: "#a5764a", wood2: "#85592f", cart: ["#c99a62", "#d8b078", "#b98750", "#cfa56e"],
};

type V3 = [number, number, number];
export interface StageOpts {
  /** Ancho y alto (en metros de escena) que deben caber en pantalla. */
  w: number; h: number;
  target?: V3; cam?: V3; shadow?: number; seed?: number;
}

export function createStage(root: HTMLElement, o: StageOpts) {
  const canvas = root.querySelector("canvas") as HTMLCanvasElement;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 300);
  const t = o.target ?? [0, 1, 0], c = o.cam ?? [24, 20, 24];
  camera.position.set(t[0] + c[0], t[1] + c[1], t[2] + c[2]);
  camera.lookAt(t[0], t[1], t[2]);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xb8bfd0, 1.5));
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.6);
  sun.position.set(t[0] + 12, t[1] + 22, t[2] + 8);
  sun.target.position.set(t[0], t[1], t[2]);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  const sh = o.shadow ?? Math.max(o.w, o.h);
  Object.assign(sun.shadow.camera, { left: -sh, right: sh, top: sh, bottom: -sh, near: 1, far: 80 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  const rnd = makeRnd(o.seed ?? 7);
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const cache = new Map<string, THREE.MeshStandardMaterial>();
  const M = (hex: string, r = 0.82, m = 0) => {
    const k = `${hex}|${r}|${m}`; let v = cache.get(k);
    if (!v) { v = new THREE.MeshStandardMaterial({ color: hex, roughness: r, metalness: m }); cache.set(k, v); }
    return v;
  };
  const box = (p: THREE.Object3D, hex: string | THREE.Material, w: number, h: number, d: number,
    x: number, y: number, z: number, r = 0.82, m = 0) => {
    const mesh = new THREE.Mesh(unit, typeof hex === "string" ? M(hex, r, m) : hex);
    mesh.scale.set(w, h, d); mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true; p.add(mesh); return mesh;
  };
  const tex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h; draw(cv.getContext("2d")!);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; return tx;
  };

  const render = () => renderer.render(scene, camera);
  const resize = () => {
    const w = root.clientWidth, h = root.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    const asp = w / h, vh = Math.max(o.h, o.w / asp);
    camera.left = -vh * asp / 2; camera.right = vh * asp / 2; camera.top = vh / 2; camera.bottom = -vh / 2;
    camera.updateProjectionMatrix(); render();
  };
  const ro = new ResizeObserver(resize); ro.observe(root); resize();

  const run = (update: (t: number, dt: number) => void, staticT = 0) =>
    runLoop(root, update, { staticT, draw: render, dispose: () => { ro.disconnect(); renderer.dispose(); } });

  return { THREE, scene, camera, renderer, rnd, M, box, tex, unit, run };
}
export type Stage = ReturnType<typeof createStage>;

/** Plataforma azul con filo naranja, piso de concreto y sombra suave. */
export function platform(s: Stage, w: number, d: number, cx = 0, cz = 0) {
  s.box(s.scene, COL.navy, w + 0.4, 0.5, d + 0.4, cx, -0.25, cz, 0.55);
  s.box(s.scene, COL.orange, w + 0.5, 0.08, d + 0.5, cx, -0.3, cz, 0.55);
  const px = 64;
  const ft = s.tex(Math.round(w * px / 4) * 4, Math.round(d * px / 4) * 4, (g) => {
    const W = g.canvas.width, H = g.canvas.height;
    g.fillStyle = COL.floor; g.fillRect(0, 0, W, H);
    for (let i = 0; i < W * H / 200; i++) {
      g.fillStyle = s.rnd() < 0.5 ? "rgba(0,0,0,.04)" : "rgba(255,255,255,.06)";
      g.fillRect(s.rnd() * W, s.rnd() * H, 1 + s.rnd() * 3, 1 + s.rnd() * 2);
    }
    g.strokeStyle = "#9aa0ad"; g.lineWidth = 2;
    const step = px * 4;
    for (let x = step; x < W; x += step) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (let y = step; y < H; y += step) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.4, d + 0.4),
    new THREE.MeshStandardMaterial({ map: ft, roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(cx, 0.003, cz); floor.receiveShadow = true;
  s.scene.add(floor);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.ShadowMaterial({ opacity: 0.14 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(cx, -0.51, cz); ground.receiveShadow = true;
  s.scene.add(ground);
}

/** Tarima con cajas de cartón. Devuelve el grupo (origen = base de la tarima). */
export function pallet(s: Stage, parent: THREE.Object3D, x = 0, y = 0, z = 0, layers = -1) {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  s.box(g, COL.wood, 1.2, 0.04, 1, 0, 0.14, 0, 0.9);
  for (const dz of [-0.4, 0, 0.4]) s.box(g, COL.wood2, 1.1, 0.1, 0.12, 0, 0.07, dz, 0.9);
  const n = layers < 0 ? 1 + Math.floor(s.rnd() * 2) : layers;
  let yy = 0.16;
  for (let l = 0; l < n; l++) {
    const h = 0.32 + s.rnd() * 0.12, two = s.rnd() < 0.5;
    const col = () => COL.cart[Math.floor(s.rnd() * COL.cart.length)];
    if (two) { s.box(g, col(), 0.53, h, 0.9, -0.28, yy + h / 2, 0); s.box(g, col(), 0.53, h, 0.9, 0.28, yy + h / 2, 0); }
    else s.box(g, col(), 1.1, h, 0.9, 0, yy + h / 2, 0);
    yy += h;
  }
  return g;
}

/** Montacargas contrabalanceado. carriage.position.y = .12 + lift/1.15 */
export function forklift(s: Stage) {
  const { box } = s, Y = COL.amber, K = COL.black, G = "#7d858c";
  const g = new THREE.Group(); g.scale.setScalar(1.15);
  box(g, Y, 1.3, 0.5, 1.95, 0, 0.62, -0.2, 0.45, 0.1);
  box(g, Y, 1.3, 0.85, 0.6, 0, 0.95, -1, 0.45, 0.1);
  box(g, Y, 1.1, 0.32, 0.8, 0, 0.98, 0.3, 0.45, 0.1);
  box(g, COL.orange, 1.32, 0.08, 1.97, 0, 0.66, -0.2, 0.5);
  box(g, K, 0.5, 0.14, 0.5, 0, 1.22, -0.4); box(g, K, 0.5, 0.55, 0.1, 0, 1.5, -0.68);
  for (const x of [-0.58, 0.58]) for (const z of [-0.75, 0.5]) box(g, K, 0.07, 1.2, 0.07, x, 1.67, z);
  for (const x of [-0.5, -0.25, 0, 0.25, 0.5]) box(g, K, 0.05, 0.05, 1.35, x, 2.27, -0.12);
  for (const z of [-0.7, -0.3, 0.1, 0.5]) box(g, K, 1.2, 0.05, 0.05, 0, 2.27, z);
  const beaconMat = new THREE.MeshStandardMaterial({ color: COL.orange, emissive: COL.orange, emissiveIntensity: 0.4 });
  box(g, beaconMat, 0.14, 0.12, 0.14, 0, 2.36, -0.7);
  box(g, K, 0.06, 0.5, 0.06, 0, 1.2, 0.38).rotation.x = 0.5;
  const sw = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 8, 24), s.M(K)); sw.position.set(0, 1.45, 0.5); sw.rotation.x = Math.PI / 2 - 0.55; g.add(sw);
  const wheels: THREE.Object3D[] = [];
  for (const [x, z, r] of [[-0.72, 0.62, 0.34], [0.72, 0.62, 0.34], [-0.72, -1, 0.28], [0.72, -1, 0.28]]) {
    const piv = new THREE.Group(); piv.position.set(x, r, z); g.add(piv);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.24, 24), s.M(K, 0.9)); tire.rotation.z = Math.PI / 2; tire.castShadow = true; piv.add(tire);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.5, r * 0.5, 0.26, 16), s.M(COL.sky, 0.4, 0.5)); hub.rotation.z = Math.PI / 2; piv.add(hub);
    wheels.push(piv);
  }
  const mast = new THREE.Group(); mast.position.set(0, 0, 0.95); g.add(mast);
  for (const x of [-0.45, 0.45]) box(mast, K, 0.1, 2.2, 0.12, x, 1.1, 0);
  box(mast, K, 1, 0.1, 0.12, 0, 2.2, 0); box(mast, K, 1, 0.1, 0.12, 0, 0.3, 0); box(mast, G, 0.05, 1.8, 0.05, 0, 1.1, 0.08, 0.7, 0.5);
  const carriage = new THREE.Group(); carriage.position.set(0, 0.12, 0.15); mast.add(carriage);
  box(carriage, "#2a2f35", 1, 0.5, 0.06, 0, 0.3, 0);
  for (const x of [-0.32, 0.32]) { box(carriage, G, 0.12, 0.06, 1.15, x, 0.03, 0.575, 0.4, 0.6); box(carriage, G, 0.12, 0.5, 0.06, x, 0.28, 0.04, 0.4, 0.6); }
  const forkMark = new THREE.Group(); forkMark.position.set(0, 0.06, 0.58); forkMark.scale.setScalar(1 / 1.15); carriage.add(forkMark);
  return { group: g, carriage, forkMark, wheels, beaconMat };
}
