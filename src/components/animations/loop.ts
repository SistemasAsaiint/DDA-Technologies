// Utilidades de animación compartidas (sin dependencias).
export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const ease = (v: number) => { v = clamp01(v); return v * v * (3 - 2 * v); };
export const seg = (t: number, a: number, b: number) => ease((t - a) / (b - a));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

export function makeRnd(seed = 7) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Corre `update(t, dt)` en cada frame solo cuando el elemento está en pantalla,
 * la pestaña está visible y el usuario no pidió reducir movimiento.
 * Con movimiento reducido dibuja un solo cuadro en `staticT`.
 */
export function runLoop(
  root: HTMLElement,
  update: (t: number, dt: number) => void,
  opts: { staticT?: number; draw?: () => void; dispose?: () => void } = {}
) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const draw = opts.draw ?? (() => {});
  let time = 0, last = 0, raf = 0, visible = true, dead = false;

  const frame = (now: number) => {
    if (!root.isConnected) { kill(); return; }
    if (!visible || document.hidden || reduced.matches) { raf = 0; last = 0; return; }
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now; time += dt;
    update(time, dt); draw();
    raf = requestAnimationFrame(frame);
  };
  const start = () => {
    if (dead || raf || !visible || document.hidden || reduced.matches) return;
    last = 0; raf = requestAnimationFrame(frame);
  };
  const still = () => { update(opts.staticT ?? 0, 0); draw(); };
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; start(); });
  const kill = () => {
    dead = true; cancelAnimationFrame(raf); raf = 0; io.disconnect();
    document.removeEventListener("visibilitychange", start);
    opts.dispose?.();
  };
  io.observe(root);
  document.addEventListener("visibilitychange", start);
  reduced.addEventListener("change", () => { if (reduced.matches) still(); else start(); });

  if (reduced.matches) still(); else { update(0, 0); draw(); start(); }
  root.classList.add("ready");
}

/** Arranca `boot` para cada elemento con el selector, también tras navegación de Astro. */
export function mountAll(selector: string, boot: (el: HTMLElement) => void) {
  const go = () => document.querySelectorAll<HTMLElement>(selector).forEach((el) => {
    if (el.dataset.booted) return;
    el.dataset.booted = "1";
    boot(el);
  });
  go();
  document.addEventListener("astro:page-load", go);
}

/** Crea un elemento SVG con atributos. */
export const svgEl = (name: string, attrs: Record<string, string | number>, parent?: Element) => {
  const e = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const k in attrs) e.setAttribute(k, String(attrs[k]));
  parent?.appendChild(e);
  return e;
};

export const BRAND = {
  navy: "#001F6B", deep: "#000F3D", panel: "#0A2A82", orange: "#FF6800", amber: "#FFC107",
  steel: "#B3B3B3", sky: "#8DA0D2", slate: "#8790AD", paper: "#E8ECF8", text: "#DCE3F7",
  carton: "#C8A26A",
};
