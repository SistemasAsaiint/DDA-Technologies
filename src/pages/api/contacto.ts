// Endpoint del formulario de contacto: recibe la solicitud y la envía por correo a ventas.
import type { APIRoute } from "astro";
import nodemailer from "nodemailer";

export const prerender = false; // esta ruta corre en el servidor

const env = (k: string) => process.env[k] ?? (import.meta.env as Record<string, string | undefined>)[k];

const DESTINO = () => env("CONTACT_TO") || "ventas@advanteqmexico.com";

const json = (status: number, body: object) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const limpiar = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const correoValido = (c: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c);

// Límite simple: 5 envíos cada 10 minutos por IP
const intentos = new Map<string, number[]>();
const limitado = (ip: string) => {
  const ahora = Date.now(), lista = (intentos.get(ip) ?? []).filter((t) => ahora - t < 10 * 60_000);
  lista.push(ahora); intentos.set(ip, lista);
  return lista.length > 5;
};

let transporter: nodemailer.Transporter | null = null;
const getTransporter = () => {
  if (transporter) return transporter;
  const port = Number(env("SMTP_PORT") || 465);
  transporter = nodemailer.createTransport({
    host: env("SMTP_HOST"),
    port,
    secure: port === 465, // 465 = SSL, 587 = STARTTLS
    auth: { user: env("SMTP_USER"), pass: env("SMTP_PASS") },
  });
  return transporter;
};

export const POST: APIRoute = async ({ request, clientAddress }) => {
  let data: Record<string, unknown>;
  try {
    const tipo = request.headers.get("content-type") || "";
    data = tipo.includes("application/json") ? await request.json() : Object.fromEntries(await request.formData());
  } catch {
    return json(400, { ok: false, error: "No se pudo leer el formulario." });
  }

  // Campo trampa para bots: si viene lleno, se responde "ok" sin enviar nada.
  if (limpiar(data.website, 200)) return json(200, { ok: true });

  const nombre = limpiar(data.nombre, 120);
  const empresa = limpiar(data.empresa, 160);
  const correo = limpiar(data.correo, 160).toLowerCase();
  const telefono = limpiar(data.telefono, 40);
  const mensaje = String(data.mensaje ?? "").trim().slice(0, 4000);

  if (!nombre || !correo) return json(400, { ok: false, error: "Escribe tu nombre y tu correo." });
  if (!correoValido(correo)) return json(400, { ok: false, error: "El correo no es válido." });

  let ip = "desconocida";
  try { ip = clientAddress; } catch { /* algunos hostings no la exponen */ }
  if (limitado(ip)) return json(429, { ok: false, error: "Demasiados envíos. Intenta de nuevo en unos minutos." });

  if (!env("SMTP_HOST") || !env("SMTP_USER") || !env("SMTP_PASS")) {
    console.error("[contacto] Faltan variables SMTP_HOST, SMTP_USER o SMTP_PASS");
    return json(500, { ok: false, error: "El envío no está configurado. Escríbenos a ventas@advanteqmexico.com." });
  }

  const fecha = new Date().toLocaleString("es-MX", { timeZone: "America/Mexico_City" });
  const filas: [string, string][] = [
    ["Nombre", nombre], ["Empresa", empresa || "—"], ["Correo", correo], ["Teléfono", telefono || "—"], ["Fecha", fecha],
  ];
  const html = `
  <div style="font-family:Arial,sans-serif;max-width:620px;color:#001F6B">
    <div style="background:#001F6B;color:#fff;padding:18px 22px;border-bottom:4px solid #FF6800">
      <strong style="font-size:18px">Nueva solicitud desde el sitio web</strong>
    </div>
    <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:14px">
      ${filas.map(([k, v]) => `<tr><td style="padding:8px 10px;background:#F2F4FA;font-weight:bold;width:120px">${k}</td><td style="padding:8px 10px;border-bottom:1px solid #e3e7f2">${esc(v)}</td></tr>`).join("")}
    </table>
    <p style="font-weight:bold;margin:0 0 6px">Detalles del proyecto</p>
    <div style="white-space:pre-wrap;background:#F2F4FA;padding:14px;border-left:4px solid #FFC107;font-size:14px">${esc(mensaje || "(sin mensaje)")}</div>
    <p style="font-size:12px;color:#6b7280;margin-top:18px">Responde a este correo para contestarle directamente a ${esc(nombre)}.</p>
  </div>`;
  const text = `${filas.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\nDetalles del proyecto:\n${mensaje || "(sin mensaje)"}`;

  try {
    await getTransporter().sendMail({
      from: `"Sitio web DDA Technologies" <${env("SMTP_USER")}>`,
      to: DESTINO(),
      replyTo: `"${nombre.replace(/"/g, "")}" <${correo}>`,
      subject: `Nueva cotización: ${nombre}${empresa ? ` (${empresa})` : ""}`,
      text,
      html,
    });
    return json(200, { ok: true });
  } catch (err) {
    console.error("[contacto] Error al enviar:", err);
    return json(502, { ok: false, error: "No pudimos enviar tu solicitud. Intenta de nuevo o escríbenos a ventas@advanteqmexico.com." });
  }
};
