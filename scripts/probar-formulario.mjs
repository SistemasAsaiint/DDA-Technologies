import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { rootCertificates } from "node:tls";

const windows = process.platform === "win32";
let php;
try {
  const salida = execFileSync(windows ? "where.exe" : "which", ["php"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  php = realpathSync(salida.split(/\r?\n/)[0]);
} catch {
  console.error("No se encontró PHP. Instálalo, abre una terminal nueva y vuelve a intentarlo.");
  process.exit(1);
}

const config = resolve("..", "dda-config.php");
if (!existsSync(config)) {
  console.error(`Falta ${config}\nCópialo de config/dda-config.example.php y completa los datos.`);
  process.exit(1);
}

const certificados = join(mkdtempSync(join(tmpdir(), "dda-")), "ca.pem");
writeFileSync(certificados, rootCertificates.join("\n"));
const args = ["-d", `openssl.cafile=${certificados}`];
if (windows) args.push("-d", `extension_dir=${join(dirname(php), "ext")}`, "-d", "extension=openssl");

console.log("Abre http://localhost:8000 y envía el formulario. Los errores aparecerán aquí. Ctrl+C para salir.");
spawn(php, [...args, "-S", "localhost:8000", "-t", "dist"], { stdio: "inherit" }).on("exit", (c) => process.exit(c ?? 0));
