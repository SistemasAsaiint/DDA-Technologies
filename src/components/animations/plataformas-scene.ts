import { createStage, pallet, forklift, mountAll, ease, lerp, COL, type Stage } from "./kit";
import * as THREE from "three";

const RED = "#d7261e", BLUE = "#1f4fb8", WOOD = "#d9b27a";
type Build = { group: THREE.Group; update: (t: number) => void };

/* ───────── Equipos ───────── */
const tijera = (s: Stage): Build => {
  const g = new THREE.Group(), { box } = s;
  box(g, RED, 1.6, 0.45, 2.6, 0, 0.5, 0, 0.5);
  box(g, COL.dark, 1.62, 0.1, 2.62, 0, 0.32, 0, 0.6);
  for (const x of [-0.85, 0.85]) for (const z of [-0.9, 0.9]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.22, 20), s.M(COL.black, 0.9));
    w.rotation.z = Math.PI / 2; w.position.set(x, 0.28, z); w.castShadow = true; g.add(w);
  }
  const LEN = 2.3, N = 3, BASE = 0.75, arms: THREE.Mesh[][] = [];
  for (let i = 0; i < N; i++) {
    const pair: THREE.Mesh[] = [];
    for (let k = 0; k < 2; k++) for (const x of [-0.62, 0.62]) pair.push(box(g, COL.black, 0.09, 0.09, LEN, x, 0, 0, 0.5, 0.4));
    arms.push(pair);
  }
  const deck = new THREE.Group(); g.add(deck);
  box(deck, RED, 1.7, 0.12, 2.7, 0, 0.06, 0, 0.5);
  for (const [x, z] of [[-0.82, -1.3], [0.82, -1.3], [-0.82, 1.3], [0.82, 1.3], [-0.82, 0], [0.82, 0]]) box(deck, RED, 0.06, 1, 0.06, x, 0.6, z, 0.5);
  for (const y of [0.6, 1.08]) {
    for (const x of [-0.82, 0.82]) box(deck, RED, 0.06, 0.06, 2.66, x, y, 0, 0.5);
    for (const z of [-1.3, 1.3]) box(deck, RED, 1.7, 0.06, 0.06, 0, y, z, 0.5);
  }
  return { group: g, update(t) {
    const h = lerp(0.18, 0.62, 0.5 - 0.5 * Math.cos(t * 0.9)), th = Math.asin(h / LEN);
    arms.forEach((pair, i) => pair.forEach((m, j) => { m.position.y = BASE + h * (i + 0.5); m.rotation.x = (j < 2 ? 1 : -1) * th; }));
    deck.position.y = BASE + h * N;
  } };
};

const apilador = (s: Stage): Build => {
  const g = new THREE.Group(), { box } = s;
  for (const x of [-0.42, 0.42]) {
    box(g, COL.black, 0.16, 0.12, 1.5, x, 0.08, 0.55, 0.6);
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.12, 14), s.M(COL.steel, 0.5));
    w.rotation.z = Math.PI / 2; w.position.set(x, 0.09, 1.2); g.add(w);
  }
  box(g, COL.amber, 1, 1.0, 0.75, 0, 0.6, -0.55, 0.45);
  box(g, COL.black, 1.02, 0.1, 0.77, 0, 1.12, -0.55, 0.6);
  box(g, COL.orange, 1.02, 0.08, 0.77, 0, 0.32, -0.55, 0.5);
  for (const x of [-0.36, 0.36]) box(g, COL.amber, 0.12, 3.3, 0.14, x, 1.75, -0.1, 0.45);
  box(g, COL.amber, 0.84, 0.12, 0.14, 0, 3.38, -0.1, 0.45);
  box(g, COL.black, 0.07, 1.1, 0.07, 0, 1.6, -1.05, 0.5).rotation.x = -0.35;
  box(g, COL.black, 0.5, 0.07, 0.07, 0, 2.12, -1.22, 0.5);
  const car = new THREE.Group(); car.position.set(0, 0.12, 0.02); g.add(car);
  box(car, "#2a2f35", 0.86, 0.55, 0.06, 0, 0.32, 0);
  for (const x of [-0.24, 0.24]) box(car, COL.steel, 0.12, 0.05, 1.2, x, 0.03, 0.62, 0.4, 0.6);
  pallet(s, car, 0, 0.06, 0.66, 2);
  return { group: g, update(t) { car.position.y = 0.12 + 1.6 * (0.5 - 0.5 * Math.cos(t * 0.8)); } };
};

const montacargas = (s: Stage): Build => {
  const fk = forklift(s);
  pallet(s, fk.forkMark, 0, 0, 0, 2);
  const g = new THREE.Group(); fk.group.position.z = -0.45; g.add(fk.group);
  return { group: g, update(t) {
    fk.carriage.position.y = 0.12 + (2.1 * (0.5 - 0.5 * Math.cos(t * 0.75))) / 1.15;
    fk.beaconMat.emissiveIntensity = 0.3 + 1.4 * Math.max(0, Math.sin(t * 7));
  } };
};

/* ───────── Racks (mismos modelos del carrusel de productos) ───────── */
const racks: Record<string, (s: Stage) => Build> = {
  selectivo(s) {
    const g = new THREE.Group(), { box } = s;
    const L = 2.8, D = 1.1, LV = [0.15, 1.35, 2.55];
    for (const x of [-L / 2, L / 2]) {
      for (const z of [-D / 2, D / 2]) box(g, BLUE, 0.12, 3.7, 0.12, x, 1.85, z, 0.5, 0.3);
      for (const [y0, y1] of [[0.4, 1.4], [1.4, 2.4], [2.4, 3.4]]) {
        const a = new THREE.Vector3(x, y0, -D / 2), b = new THREE.Vector3(x, y1, D / 2);
        const m = box(g, BLUE, 0.05, 0.05, a.distanceTo(b), 0, 0, 0, 0.5, 0.3);
        m.position.copy(a.clone().add(b).multiplyScalar(0.5));
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), b.clone().sub(a).normalize());
      }
    }
    for (const y of [...LV, 3.65]) for (const z of [-D / 2, D / 2]) box(g, COL.orange, L, 0.14, 0.08, 0, y, z, 0.5);
    const moving: THREE.Group[] = [];
    LV.forEach((y, l) => [-0.7, 0.7].forEach((x, i) => {
      const p = pallet(s, g, x, y + 0.07, 0, l === 2 && i === 1 ? 2 : 1 + ((l + i) % 2));
      if (l === 2 && i === 1) moving.push(p);
    }));
    return { group: g, update(t) {
      // Una tarima entra y sale de su posición
      const c = t % 6, k = c < 1.2 ? 1 - ease(c / 1.2) : c < 4 ? 0 : ease((c - 4) / 1.2);
      moving[0].position.z = k * 2.2; moving[0].visible = k < 0.99;
    } };
  },

  mezzanine(s) {
    const g = new THREE.Group(), { box } = s;
    const W = 3.6, D = 2.8, H = 2.1;
    for (const x of [-W / 2 + 0.1, 0, W / 2 - 0.1]) for (const z of [-D / 2 + 0.1, D / 2 - 0.1]) {
      box(g, BLUE, 0.16, H, 0.16, x, H / 2, z, 0.5, 0.3);
      box(g, COL.steel, 0.34, 0.04, 0.34, x, 0.02, z, 0.5, 0.4);
    }
    for (const z of [-D / 2 + 0.1, D / 2 - 0.1]) box(g, BLUE, W, 0.22, 0.14, 0, H - 0.11, z, 0.5, 0.3);
    box(g, "#a9b0bb", W + 0.1, 0.12, D + 0.1, 0, H + 0.06, 0, 0.7, 0.2);
    // Barandal en tres lados (el frente +x queda libre para la escalera)
    const rail = (len: number, x: number, z: number, alongX: boolean) => {
      for (const y of [0.55, 1.0]) box(g, COL.amber, alongX ? len : 0.06, 0.06, alongX ? 0.06 : len, x, H + y, z, 0.5);
      const n = Math.round(len / 0.6);
      for (let i = 0; i <= n; i++) {
        const o = -len / 2 + (len * i) / n;
        box(g, COL.amber, 0.06, 1, 0.06, alongX ? x + o : x, H + 0.5, alongX ? z : z + o, 0.5);
      }
    };
    rail(W, 0, -D / 2, true); rail(D, -W / 2, 0, false); rail(W - 1.1, -0.55, D / 2, true);
    // Escalera
    const steps = 9, sx = W / 2 - 0.55, run = 0.22;
    for (let i = 0; i < steps; i++) box(g, COL.amber, 0.8, 0.06, 0.24, sx, (H / steps) * (i + 1), D / 2 + 0.12 + (steps - 1 - i) * run, 0.5);
    for (const x of [sx - 0.42, sx + 0.42]) {
      const a = new THREE.Vector3(x, 0.05, D / 2 + 0.12 + (steps - 0.5) * run), b = new THREE.Vector3(x, H + 0.05, D / 2);
      for (const dy of [0, 0.9]) {
        const m = box(g, COL.amber, 0.06, 0.08, a.distanceTo(b), 0, 0, 0, 0.5);
        m.position.copy(a.clone().add(b).multiplyScalar(0.5)).add(new THREE.Vector3(0, dy, 0));
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), b.clone().sub(a).normalize());
      }
    }
    pallet(s, g, -0.9, H + 0.12, -0.5, 1); pallet(s, g, 0.6, H + 0.12, -0.6, 2);
    const low = pallet(s, g, 0, 0, 0.2, 1);
    return { group: g, update(t) { low.rotation.y = Math.sin(t * 0.6) * 0.15; } };
  },

  cantilever(s) {
    const g = new THREE.Group(), { box } = s;
    const cols = [-1.2, 1.2], LV = [0.9, 1.9, 2.9];
    for (const x of cols) {
      box(g, BLUE, 0.22, 3.6, 0.3, x, 1.8, -0.6, 0.5, 0.3);
      box(g, BLUE, 0.22, 0.2, 2.2, x, 0.1, 0.1, 0.5, 0.3);
      for (const y of LV) { const a = box(g, COL.orange, 0.14, 0.12, 1.4, x, y, 0.15, 0.5); a.rotation.x = -0.06; }
    }
    box(g, BLUE, 2.6, 0.14, 0.14, 0, 3.3, -0.6, 0.5, 0.3);
    box(g, BLUE, 2.6, 0.14, 0.14, 0, 1.4, -0.6, 0.5, 0.3);
    const bundles: THREE.Group[] = [];
    LV.forEach((y) => {
      const b = new THREE.Group(); b.position.set(0, y + 0.12, 0.2); g.add(b);
      for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) box(b, c % 2 ? WOOD : "#c99a62", 3.2, 0.14, 0.24, 0, r * 0.15 + 0.07, -0.36 + c * 0.25, 0.85);
      bundles.push(b);
    });
    return { group: g, update(t) {
      const c = t % 6, k = c < 1.3 ? 1 - ease(c / 1.3) : c < 4 ? 0 : ease((c - 4) / 1.3);
      bundles[2].position.z = 0.2 + k * 2.4; bundles[2].visible = k < 0.99;
    } };
  },

};

const builders: Record<string, (s: Stage) => Build> = { tijera, apilador, montacargas, ...racks };
// Tamaño de cada equipo sobre su plataforma
const ESCALA: Record<string, number> = { tijera: 1.35, apilador: 1.35, montacargas: 1.35, selectivo: 1, mezzanine: 0.95, cantilever: 1 };

/* ───────── Plataforma de cada equipo (como en las imágenes) ───────── */
let glowCache: THREE.Texture | null = null;
const glowTex = (s: Stage) => glowCache ??= s.tex(256, 256, (c) => {
  // marco cuadrado difuminado: brilla alrededor de la base de la plataforma
  const img = c.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const dx = Math.max(0, Math.abs(x - 127.5) - 86), dy = Math.max(0, Math.abs(y - 127.5) - 86);
    const d = Math.hypot(dx, dy), inside = Math.abs(x - 127.5) < 86 && Math.abs(y - 127.5) < 86;
    const a = inside ? 0.55 : Math.max(0, 1 - d / 40) ** 2 * 0.55;
    const i = (y * 256 + x) * 4; img.data[i] = 255; img.data[i + 1] = 110; img.data[i + 2] = 20; img.data[i + 3] = a * 255;
  }
  c.putImageData(img, 0, 0);
});
const peana = (s: Stage) => {
  const g = new THREE.Group(), { box } = s;
  box(g, COL.navy, 6.3, 0.42, 6.3, 0, -0.62, 0, 0.55);                       // base
  // Franja de neón y resplandor hacia abajo
  const neon = new THREE.MeshBasicMaterial({ color: COL.orange, toneMapped: false });
  const strip = new THREE.Mesh(new THREE.BoxGeometry(6.44, 0.09, 6.44), neon);
  strip.position.y = -0.38; g.add(strip);
  const halo = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.16, 6.6),
    new THREE.MeshBasicMaterial({ color: "#ff7a1a", transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  halo.position.y = -0.38; g.add(halo);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 9.5),
    new THREE.MeshBasicMaterial({ map: glowTex(s), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  glow.rotation.x = -Math.PI / 2; glow.position.y = -0.86; g.add(glow);
  box(g, COL.navy, 6.4, 0.3, 6.4, 0, -0.2, 0, 0.55);
  box(g, "#e4e7ee", 6.4, 0.12, 6.4, 0, 0.0, 0, 0.85);                        // cubierta clara
  const table = new THREE.Group(); g.add(table);
  const disk = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.14, 64), s.M(COL.navy, 0.5));
  disk.position.y = 0.11; disk.receiveShadow = true; table.add(disk);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.05, 8, 96), s.M(COL.orange, 0.4));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.18; table.add(ring);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    box(table, COL.amber, 0.22, 0.02, 0.06, Math.cos(a) * 2.33, 0.19, Math.sin(a) * 2.33).rotation.y = -a;
  }
  pallet(s, g, -2.55, 0.04, 2.55, 1).rotation.y = 0.15;
  pallet(s, g, 2.55, 0.04, -2.55, 1).rotation.y = -0.1;
  for (const [x, z] of [[2.75, 2.75], [2.3, 2.85], [2.85, 2.3]]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.38, 16), s.M(COL.orange, 0.6));
    cone.position.set(x, 0.23, z); cone.castShadow = true; g.add(cone);
  }
  return { g, table };
};

mountAll("[data-plataformas-scene]", (root) => {
  const keys = (root.dataset.equipos || "tijera,apilador,montacargas").split(",").map((k) => k.trim()).filter((k) => builders[k]).slice(0, 3);
  // Los racks son más altos: se deja más espacio arriba
  const altos = keys.some((k) => k in racks);
  const s = createStage(root, { w: 21.5, h: altos ? 13 : 12, target: [0, altos ? 0.5 : -0.3, 0], cam: [24, 17, 24], seed: 53, shadow: 16 });
  const N = 3;  // siempre 3 plataformas

  const carrusel = new THREE.Group(); s.scene.add(carrusel);
  const items = keys.map((key, i) => {
    const b = builders[key];
    const { g, table } = peana(s);
    const prod = b(s); prod.group.position.y = 0.18; prod.group.scale.setScalar(ESCALA[key] ?? 1.2); table.add(prod.group);
    carrusel.add(g);
    return { g, table, prod, base: (i * 2 * Math.PI) / N };
  });

  // Estado del carrusel
  let active = 2, ang = 0, from = 0, to = 0, tStart = -10, shownAt = 0, paused = false, now = 0;
  const DUR = 1.1, INTERVAL = Math.max(3, Number(root.dataset.intervalo) || 6);
  const angleFor = (i: number) => -items[i].base;     // giro del carrusel para que i quede al frente
  to = from = ang = angleFor(active);

  const go = (i: number) => {
    const next = ((i % N) + N) % N;
    shownAt = now;
    if (next === active) return;
    let target = angleFor(next);
    while (target - ang > Math.PI) target -= 2 * Math.PI;
    while (target - ang < -Math.PI) target += 2 * Math.PI;
    from = ang; to = target; tStart = now; active = next;
  };
  root.addEventListener("pointerenter", () => (paused = true));
  root.addEventListener("pointerleave", () => (paused = false));

  const camDir = new THREE.Vector3(1, 0, 1).normalize();
  const right = new THREE.Vector3(1, 0, -1).normalize();
  const RX = 7.6, RZ = 4.6;
  const wp = new THREE.Vector3();

  s.run((t, dt) => {
    now = t;
    if (paused) shownAt += dt;
    if (dt && t - shownAt > INTERVAL) go(active + 1);

    ang = lerp(from, to, ease((t - tStart) / DUR));
    items.forEach((it) => {
      // θ = 0 al frente; ±120° atrás a la izquierda y a la derecha
      const th = it.base + ang;
      wp.copy(right).multiplyScalar(Math.sin(th) * RX).addScaledVector(camDir, Math.cos(th) * RZ);
      it.g.position.copy(wp);
      const depth = (Math.cos(th) + 1) / 2;                  // 0 = atrás, 1 = al frente
      it.g.scale.setScalar(lerp(0.78, 1.15, depth));
      it.table.rotation.y = t * 0.35;
      it.prod.update(t);
    });
  }, 2);
});
