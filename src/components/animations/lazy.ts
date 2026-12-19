/** Ejecuta `load` cuando la página ya cargó y el navegador está libre, para no retrasar el contenido. */
export function whenIdle(load: () => unknown) {
  const run = () =>
    "requestIdleCallback" in window ? requestIdleCallback(() => load(), { timeout: 2000 }) : setTimeout(load, 200);
  if (document.readyState === "complete") run();
  else window.addEventListener("load", run, { once: true });
}
