<?php

ini_set('display_errors', '0'); // un aviso de PHP rompería la respuesta JSON

function responder(int $status, array $body): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($body, JSON_UNESCAPED_UNICODE);
    exit;
}

// Guarda el motivo de un fallo
function registrar(string $motivo): void
{
    $linea = '[' . date('Y-m-d H:i:s T') . '] ' . trim(preg_replace('/\s+/', ' ', $motivo)) . "\n";
    if (!@error_log($linea, 3, dirname(__DIR__, 2) . '/dda-contacto.log')) {
        error_log('[contacto] ' . $motivo);
    }
}

function campo(string $nombre): string
{
    $valor = $_POST[$nombre] ?? '';
    // Se descartan arreglos y texto que no sea UTF-8 válido
    return is_string($valor) && preg_match('//u', $valor) ? $valor : '';
}

function recortar(string $texto, int $max): string
{
    return preg_match('/^.{0,' . $max . '}/us', $texto, $m) ? $m[0] : '';
}

function limpiar(string $texto, int $max): string
{
    return recortar(trim(preg_replace('/[\s\x00-\x1F\x7F]+/u', ' ', $texto)), $max);
}

function esc(string $texto): string
{
    return htmlspecialchars($texto, ENT_QUOTES, 'UTF-8');
}

function ipVisitante(): string
{
    $ip = $_SERVER['REMOTE_ADDR'] ?? 'desconocida';
    $publica = filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE);
    if ((!$publica || $ip === ($_SERVER['SERVER_ADDR'] ?? '')) && !empty($_SERVER['HTTP_X_FORWARDED_FOR'])) {
        $lista = explode(',', $_SERVER['HTTP_X_FORWARDED_FOR']);
        $ip = trim(end($lista));
    }
    return $ip;
}

// Límite simple: 5 envíos cada 10 minutos por IP
function limitado(string $ip): bool
{
    $archivo = sys_get_temp_dir() . '/dda-contacto-' . hash('sha256', __DIR__ . $ip);
    $f = @fopen($archivo, 'c+');
    if (!$f) {
        return false;
    }
    flock($f, LOCK_EX);
    $ahora = time();
    $previos = json_decode((string) stream_get_contents($f), true);
    $lista = array_values(array_filter(is_array($previos) ? $previos : [], function ($t) use ($ahora) {
        return $ahora - $t < 600;
    }));
    $lista[] = $ahora;
    ftruncate($f, 0);
    rewind($f);
    fwrite($f, json_encode($lista));
    fclose($f);
    return count($lista) > 5;
}

// Codifica acentos en los encabezados, en tramos cortos como pide el estándar
function encabezado(string $texto): string
{
    $tramos = [];
    $actual = '';
    foreach (preg_split('//u', $texto, -1, PREG_SPLIT_NO_EMPTY) as $letra) {
        if (strlen($actual . $letra) > 42) {
            $tramos[] = $actual;
            $actual = '';
        }
        $actual .= $letra;
    }
    $tramos[] = $actual;
    return implode("\r\n ", array_map(function ($t) {
        return '=?UTF-8?B?' . base64_encode($t) . '?=';
    }, $tramos));
}

/** Envía una orden al servidor de correo y comprueba el código de respuesta. */
function smtp($con, ?string $orden, int $esperado, string $paso): string
{
    if ($orden !== null) {
        fwrite($con, $orden . "\r\n");
    }
    $respuesta = '';
    do {
        $linea = fgets($con, 1024);
        if ($linea === false) {
            throw new RuntimeException("$paso: el servidor de correo no respondió");
        }
        $respuesta .= $linea;
    } while (isset($linea[3]) && $linea[3] === '-');

    if ((int) substr($linea, 0, 3) !== $esperado) {
        throw new RuntimeException("$paso: " . trim($respuesta));
    }
    return $respuesta;
}

function enviarCorreo(array $cfg, string $para, string $mensaje): void
{
    $puerto = (int) ($cfg['SMTP_PORT'] ?? 465);
    $host = $cfg['SMTP_HOST'];
    $contexto = stream_context_create(['ssl' => ['peer_name' => $host]]);
    $avisos = [];
    set_error_handler(function ($nivel, $aviso) use (&$avisos) {
        $avisos[] = $aviso;
        return true;
    });
    $con = stream_socket_client(
        ($puerto === 465 ? 'ssl' : 'tcp') . "://$host:$puerto", // 465 = SSL, 587 = STARTTLS
        $errno, $error, 15, STREAM_CLIENT_CONNECT, $contexto
    );
    restore_error_handler();
    if (!$con) {
        throw new RuntimeException("conexión a $host:$puerto: $error ($errno) " . implode(' | ', $avisos));
    }
    stream_set_timeout($con, 15);

    try {
        $saludo = 'EHLO ddatechnologies.com.mx';
        smtp($con, null, 220, 'conexión');
        smtp($con, $saludo, 250, 'EHLO');
        if ($puerto !== 465) {
            smtp($con, 'STARTTLS', 220, 'STARTTLS');
            if (!@stream_socket_enable_crypto($con, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) {
                throw new RuntimeException('STARTTLS: no se pudo cifrar la conexión');
            }
            smtp($con, $saludo, 250, 'EHLO');
        }
        smtp($con, 'AUTH LOGIN', 334, 'autenticación');
        smtp($con, base64_encode($cfg['SMTP_USER']), 334, 'usuario');
        smtp($con, base64_encode($cfg['SMTP_PASS']), 235, 'contraseña');
        smtp($con, "MAIL FROM:<{$cfg['SMTP_USER']}>", 250, 'remitente');
        smtp($con, "RCPT TO:<$para>", 250, 'destinatario');
        smtp($con, 'DATA', 354, 'DATA');
        smtp($con, $mensaje . "\r\n.", 250, 'mensaje');
        fwrite($con, "QUIT\r\n");
    } finally {
        fclose($con);
    }
}

/* ───────── Petición ───────── */
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    responder(405, ['ok' => false, 'error' => 'Método no permitido.']);
}

// Solo se aceptan envíos hechos desde este mismo sitio
$origen = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origen !== '') {
    $hostOrigen = preg_replace('/^www\./', '', strtolower((string) parse_url($origen, PHP_URL_HOST)));
    $hostSitio = preg_replace('/^www\.|:\d+$/', '', strtolower($_SERVER['HTTP_HOST'] ?? ''));
    if ($hostOrigen !== $hostSitio && $hostOrigen !== 'ddatechnologies.com.mx') {
        responder(403, ['ok' => false, 'error' => 'Envío no permitido.']);
    }
}

// Campo trampa para bots: si viene lleno, se responde "ok" sin enviar nada.
if (limpiar(campo('website'), 200) !== '') {
    responder(200, ['ok' => true]);
}

$nombre = limpiar(campo('nombre'), 120);
$empresa = limpiar(campo('empresa'), 160);
$correo = strtolower(limpiar(campo('correo'), 160));
$telefono = limpiar(campo('telefono'), 40);
$mensaje = recortar(trim(campo('mensaje')), 4000);

if ($nombre === '' || $correo === '') {
    responder(400, ['ok' => false, 'error' => 'Escribe tu nombre y tu correo.']);
}
if (!filter_var($correo, FILTER_VALIDATE_EMAIL)) {
    responder(400, ['ok' => false, 'error' => 'El correo no es válido.']);
}
if (limitado(ipVisitante())) {
    responder(429, ['ok' => false, 'error' => 'Demasiados envíos. Intenta de nuevo en unos minutos.']);
}

$archivoConfig = dirname(__DIR__, 2) . '/dda-config.php';
try {
    $cfg = is_readable($archivoConfig) ? require $archivoConfig : [];
} catch (Throwable $e) { // por ejemplo, una coma o un => faltante
    registrar('dda-config.php tiene un error: ' . $e->getMessage() . ' (línea ' . $e->getLine() . ')');
    $cfg = [];
}
if (!is_array($cfg) || empty($cfg['SMTP_HOST']) || empty($cfg['SMTP_USER']) || empty($cfg['SMTP_PASS'])) {
    registrar("Falta $archivoConfig o sus datos SMTP_HOST, SMTP_USER o SMTP_PASS");
    responder(500, ['ok' => false, 'error' => 'El envío no está configurado. Escríbenos a ventas@advanteqmexico.com.']);
}

/* ───────── Correo ───────── */
$fecha = (new DateTime('now', new DateTimeZone('America/Mexico_City')))->format('d/m/Y, H:i:s');
$filas = [
    'Nombre' => $nombre,
    'Empresa' => $empresa !== '' ? $empresa : '—',
    'Correo' => $correo,
    'Teléfono' => $telefono !== '' ? $telefono : '—',
    'Fecha' => $fecha,
];
$detalle = $mensaje !== '' ? $mensaje : '(sin mensaje)';

$filasHtml = '';
$texto = '';
foreach ($filas as $k => $v) {
    $filasHtml .= '<tr><td style="padding:8px 10px;background:#F2F4FA;font-weight:bold;width:120px">' . $k
        . '</td><td style="padding:8px 10px;border-bottom:1px solid #e3e7f2">' . esc($v) . '</td></tr>';
    $texto .= "$k: $v\n";
}
$texto .= "\nDetalles del proyecto:\n$detalle";

$html = '
<div style="font-family:Arial,sans-serif;max-width:620px;color:#001F6B">
  <div style="background:#001F6B;color:#fff;padding:18px 22px;border-bottom:4px solid #FF6800">
    <strong style="font-size:18px">Nueva solicitud desde el sitio web</strong>
  </div>
  <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:14px">' . $filasHtml . '</table>
  <p style="font-weight:bold;margin:0 0 6px">Detalles del proyecto</p>
  <div style="white-space:pre-wrap;background:#F2F4FA;padding:14px;border-left:4px solid #FFC107;font-size:14px">' . esc($detalle) . '</div>
  <p style="font-size:12px;color:#6b7280;margin-top:18px">Responde a este correo para contestarle directamente a ' . esc($nombre) . '.</p>
</div>';

try {
    $para = !empty($cfg['CONTACT_TO']) ? $cfg['CONTACT_TO'] : 'ventas@advanteqmexico.com';
    $limite = 'dda-' . bin2hex(random_bytes(12));
    $parte = function (string $tipo, string $contenido) use ($limite): string {
        return "--$limite\r\nContent-Type: $tipo; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
            . chunk_split(base64_encode($contenido));
    };
    $asunto = "Nueva cotización: $nombre" . ($empresa !== '' ? " ($empresa)" : '');

    enviarCorreo($cfg, $para, implode("\r\n", [
        'Date: ' . date('r'),
        'Message-ID: <' . bin2hex(random_bytes(16)) . '@ddatechnologies.com.mx>',
        'From: "Sitio web DDA Technologies" <' . $cfg['SMTP_USER'] . '>',
        "To: <$para>",
        'Reply-To: ' . encabezado($nombre) . " <$correo>",
        'Subject: ' . encabezado($asunto),
        'MIME-Version: 1.0',
        "Content-Type: multipart/alternative; boundary=\"$limite\"",
        '',
        $parte('text/plain', $texto) . $parte('text/html', $html) . "--$limite--",
    ]));
} catch (Throwable $e) {
    registrar('Error al enviar: ' . $e->getMessage());
    responder(502, ['ok' => false, 'error' => 'No pudimos enviar tu solicitud. Intenta de nuevo o escríbenos a ventas@advanteqmexico.com.']);
}

responder(200, ['ok' => true]);
