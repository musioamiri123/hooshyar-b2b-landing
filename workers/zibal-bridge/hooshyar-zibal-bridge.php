<?php
/**
 * HooshYar AI <-> jeeet.ir Hardened Zibal Payment Bridge (v2.0.0)
 * ----------------------------------------------------------------------------
 * Deploy outside release folders at:
 *   /var/www/hooshyar-bridge/hooshyar-zibal-bridge.php
 *
 * Load runtime secrets from outside webroot (chmod 0640, root:www-data):
 *   /etc/hooshyar-bridge/env.php
 *     putenv("HOOSHYAR_ZIBAL_MERCHANT=...");
 *     putenv("HOOSHYAR_BRIDGE_SECRET=...");
 *     putenv("HOOSHYAR_RETURN_ALLOWLIST=https://hooshyar-telegram-bot.mostafahz1392.workers.dev/api/pay/zibal/return,https://hooshyar-ai.pages.dev/,https://musioamiri123.github.io/hooshyar-b2b-landing/");
 *
 * Security & Protocol v2 guarantees (1-to-1 with Cloudflare Worker zibal-bridge.js):
 * 1. HMAC-SHA256 + 300s timestamp window + atomic single-use Nonce replay protection:
 *      Headers: X-Hooshyar-Ts, X-Hooshyar-Nonce, X-Hooshyar-Sig
 *      Sig = HMAC_SHA256(HOOSHYAR_BRIDGE_SECRET, "{ts}.{nonce}.{message}")
 *      - GET  ?action=ping              => message = "ping"
 *      - POST ?action=request           => message = exact raw HTTP request body
 *      - GET  ?action=status&orderId=X  => message = "status:{orderId}"
 * 2. Authoritative server-side order state persisted in /var/lib/hooshyar-bridge/orders/
 *    with flock() concurrency locking and atomic temp-file renames.
 * 3. Strict amount reconciliation on Zibal /v1/verify (never marks paid on mismatch,
 *    network ambiguity => status "review", duplicate callbacks handled idempotently).
 * 4. Strict returnUrl allowlist check (no open redirects) & zero cardNumber persistence.
 */

declare(strict_types=1);

// Never expose PHP notices/warnings in JSON responses
ini_set('display_errors', '0');
error_reporting(0);

// Load external secrets outside webroot when available
$envFile = getenv('HOOSHYAR_ENV_FILE') ?: '/etc/hooshyar-bridge/env.php';
if (is_string($envFile) && $envFile !== '' && is_file($envFile) && is_readable($envFile)) {
    require_once $envFile;
}

const BRIDGE_VERSION       = '2.0.0';
const MAX_CLOCK_SKEW_SEC   = 300;
const NONCE_TTL_SEC        = 600;
const MIN_AMOUNT_RIAL      = 10000;       // 1,000 Toman
const MAX_AMOUNT_RIAL      = 2000000000;  // 200,000,000 Toman
const ORDER_ID_REGEX       = '/^(?:ORD|HY-PAY)-[A-Z0-9]{6,24}$/';
const NONCE_REGEX          = '/^[a-zA-Z0-9_-]{16,64}$/';
const DEFAULT_CALLBACK_URL = 'https://shop.jeeet.ir/hooshyar-zibal-bridge.php';
const DEFAULT_WEBHOOK_URL  = 'https://hooshyar-telegram-bot.mostafahz1392.workers.dev/api/pay/zibal/webhook';
const DEFAULT_RETURN_URL   = 'https://hooshyar-telegram-bot.mostafahz1392.workers.dev/api/pay/zibal/return';
const DEFAULT_ALLOWLIST    = 'https://hooshyar-telegram-bot.mostafahz1392.workers.dev/api/pay/zibal/return,https://hooshyar-ai.pages.dev/,https://musioamiri123.github.io/hooshyar-b2b-landing/';
const DEFAULT_STATE_DIR    = '/var/lib/hooshyar-bridge';
const DEFAULT_ZIBAL_BASE   = 'https://gateway.zibal.ir';

function cfgEnv(string $key, string $default = ''): string {
    $val = getenv($key);
    if ($val === false || $val === null) {
        return $default;
    }
    return trim((string) $val);
}

function getMerchant(): string {
    return cfgEnv('HOOSHYAR_ZIBAL_MERCHANT', '');
}

function getBridgeSecret(): string {
    return cfgEnv('HOOSHYAR_BRIDGE_SECRET', '');
}

function getStateDir(): string {
    $dir = cfgEnv('HOOSHYAR_STATE_DIR', DEFAULT_STATE_DIR);
    return rtrim($dir !== '' ? $dir : DEFAULT_STATE_DIR, '/');
}

function getZibalBase(): string {
    $base = cfgEnv('HOOSHYAR_ZIBAL_API_BASE', DEFAULT_ZIBAL_BASE);
    return rtrim($base !== '' ? $base : DEFAULT_ZIBAL_BASE, '/');
}

function getReturnAllowlist(): array {
    $raw = cfgEnv('HOOSHYAR_RETURN_ALLOWLIST', DEFAULT_ALLOWLIST);
    $parts = array_filter(array_map('trim', explode(',', $raw)), static fn($v) => $v !== '');
    $clean = [];
    foreach ($parts as $prefix) {
        if (stripos($prefix, 'https://') === 0 || stripos($prefix, 'http://127.0.0.1:') === 0) {
            $clean[] = $prefix;
        }
    }
    return $clean;
}

function isReturnUrlAllowed(string $url): bool {
    if ($url === '' || preg_match('/[\r\n\x00-\x1F]/', $url)) {
        return false;
    }
    $parsed = parse_url($url);
    if (!is_array($parsed) || empty($parsed['scheme']) || empty($parsed['host'])) {
        return false;
    }
    $scheme = strtolower((string) $parsed['scheme']);
    if ($scheme !== 'https' && !($scheme === 'http' && ($parsed['host'] === '127.0.0.1' || $parsed['host'] === 'localhost'))) {
        return false;
    }
    foreach (getReturnAllowlist() as $prefix) {
        if (strpos($url, $prefix) === 0) {
            return true;
        }
    }
    return false;
}

function getDefaultReturnUrl(): string {
    $allowlist = getReturnAllowlist();
    if (!empty($allowlist)) {
        return $allowlist[0];
    }
    return DEFAULT_RETURN_URL;
}

function isConfigured(): bool {
    $merchant = getMerchant();
    $secret   = getBridgeSecret();
    return $merchant !== ''
        && strpos($merchant, 'PUT_YOUR_') === false
        && strpos($merchant, 'MERCHANT_CODE_HERE') === false
        && $secret !== ''
        && strpos($secret, 'PUT_YOUR_') === false
        && strpos($secret, 'BRIDGE_SECRET_HERE') === false
        && strlen($secret) >= 32;
}

function jsonOut(array $data, int $status = 200): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, no-cache, must-revalidate');
    header('X-Robots-Tag: noindex, nofollow');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function getHeaderVal(string $name): string {
    $key = 'HTTP_' . strtoupper(str_replace('-', '_', $name));
    if (isset($_SERVER[$key])) {
        return trim((string) $_SERVER[$key]);
    }
    if (function_exists('getallheaders')) {
        foreach (getallheaders() as $k => $v) {
            if (strtolower((string) $k) === strtolower($name)) {
                return trim((string) $v);
            }
        }
    }
    return '';
}

function ensureStateSubdir(string $sub): string {
    $dir = getStateDir() . '/' . trim($sub, '/');
    if (!is_dir($dir)) {
        @mkdir($dir, 0750, true);
    }
    return $dir;
}

function cleanupExpiredNonces(string $nonceDir): void {
    // Lightweight probabilistic sweep (~5% of requests)
    if (random_int(1, 20) !== 1) {
        return;
    }
    $files = @glob($nonceDir . '/*.nonce');
    if (!is_array($files)) {
        return;
    }
    $cutoff = time() - NONCE_TTL_SEC;
    foreach ($files as $f) {
        $mtime = @filemtime($f);
        if ($mtime !== false && $mtime < $cutoff) {
            @unlink($f);
        }
    }
}

function reserveAtomicNonce(string $nonce): bool {
    $nonceDir = ensureStateSubdir('nonces');
    if (!is_dir($nonceDir) || !is_writable($nonceDir)) {
        return false;
    }
    cleanupExpiredNonces($nonceDir);
    $file = $nonceDir . '/' . hash('sha256', $nonce) . '.nonce';
    $fp = @fopen($file, 'xb');
    if ($fp === false) {
        return false; // Replay detected (atomic O_CREAT|O_EXCL failed)
    }
    @fwrite($fp, (string) time());
    @fclose($fp);
    @chmod($file, 0640);
    return true;
}

function verifyHmacRequest(string $message): bool {
    $secret = getBridgeSecret();
    if ($secret === '' || strlen($secret) < 32) {
        return false;
    }
    $tsStr = getHeaderVal('X-Hooshyar-Ts');
    $nonce = getHeaderVal('X-Hooshyar-Nonce');
    $sig   = strtolower(getHeaderVal('X-Hooshyar-Sig'));

    if ($tsStr === '' || !ctype_digit($tsStr) || $sig === '' || !preg_match(NONCE_REGEX, $nonce)) {
        return false;
    }
    $ts = (int) $tsStr;
    if (abs(time() - $ts) > MAX_CLOCK_SKEW_SEC) {
        return false;
    }

    $expected = hash_hmac('sha256', $tsStr . '.' . $nonce . '.' . $message, $secret);
    if (!hash_equals($expected, $sig)) {
        return false;
    }

    // Consume nonce atomically only after cryptographic verification passes
    return reserveAtomicNonce($nonce);
}

function buildSelfUrl(): string {
    $configured = cfgEnv('HOOSHYAR_CALLBACK_BASE', '');
    if ($configured === '') {
        $configured = cfgEnv('HOOSHYAR_CALLBACK_BASE_URL', DEFAULT_CALLBACK_URL);
    }
    if ($configured !== '') {
        return $configured;
    }
    $host = $_SERVER['HTTP_HOST'] ?? 'shop.jeeet.ir';
    $host = preg_replace('/[^a-zA-Z0-9.\-:]/', '', (string) $host);
    $path = strtok((string) ($_SERVER['REQUEST_URI'] ?? '/hooshyar-zibal-bridge.php'), '?');
    if ($path === false || $path === '') {
        $path = '/hooshyar-zibal-bridge.php';
    }
    return 'https://' . $host . $path;
}

function orderFilePath(string $orderId): string {
    $dir = ensureStateSubdir('orders');
    return $dir . '/' . $orderId . '.json';
}

function orderLockPath(string $orderId): string {
    $dir = ensureStateSubdir('orders');
    return $dir . '/' . $orderId . '.lock';
}

function loadOrderRecord(string $orderId): ?array {
    $path = orderFilePath($orderId);
    if (!is_file($path) || !is_readable($path)) {
        return null;
    }
    $raw = @file_get_contents($path);
    if (!is_string($raw) || $raw === '') {
        return null;
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : null;
}

function saveOrderRecord(string $orderId, array $record): bool {
    // Strip any card number defensively (PCI/privacy invariant)
    unset($record['cardNumber'], $record['zibalCardNumber']);
    $path = orderFilePath($orderId);
    $dir  = dirname($path);
    if (!is_dir($dir) || !is_writable($dir)) {
        return false;
    }
    $json = json_encode($record, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === false) {
        return false;
    }
    $tmp = $path . '.tmp.' . bin2hex(random_bytes(6));
    if (@file_put_contents($tmp, $json, LOCK_EX) === false) {
        @unlink($tmp);
        return false;
    }
    @chmod($tmp, 0640);
    if (!@rename($tmp, $path)) {
        @unlink($tmp);
        return false;
    }
    return true;
}

function httpPostJson(string $url, array $payload, array $extraHeaders = [], int $timeout = 18): array {
    $raw = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($raw === false) {
        return ['httpCode' => 0, 'body' => '', 'json' => null, 'error' => 'json_encode_failed'];
    }
    $headers = array_merge([
        'Content-Type: application/json; charset=utf-8',
        'Accept: application/json',
        'User-Agent: HooshYar-Zibal-Bridge/' . BRIDGE_VERSION,
    ], $extraHeaders);

    $ch = curl_init($url);
    $isLocalTest = (stripos($url, 'http://127.0.0.1:') === 0 || stripos($url, 'http://localhost:') === 0);
    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => $raw,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER     => $headers,
        CURLOPT_TIMEOUT        => $timeout,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_SSL_VERIFYPEER => !$isLocalTest,
        CURLOPT_SSL_VERIFYHOST => $isLocalTest ? 0 : 2,
    ]);
    $body     = curl_exec($ch);
    $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $curlErr  = curl_error($ch);
    curl_close($ch);

    $decoded = is_string($body) ? json_decode($body, true) : null;
    return [
        'httpCode' => $httpCode,
        'body'     => is_string($body) ? $body : '',
        'json'     => is_array($decoded) ? $decoded : null,
        'error'    => $curlErr,
    ];
}

function notifyWorkerWebhook(array $event): array {
    $webhookUrl = cfgEnv('HOOSHYAR_WORKER_WEBHOOK_URL', DEFAULT_WEBHOOK_URL);
    $secret     = getBridgeSecret();
    if ($webhookUrl === '' || $secret === '') {
        return ['httpCode' => 0, 'error' => 'webhook_skipped'];
    }
    unset($event['cardNumber'], $event['zibalCardNumber']);
    $raw = json_encode($event, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($raw === false) {
        return ['httpCode' => 0, 'error' => 'encode_failed'];
    }
    $ts    = (string) time();
    $nonce = bin2hex(random_bytes(16));
    $sig   = hash_hmac('sha256', $ts . '.' . $nonce . '.' . $raw, $secret);
    return httpPostJson($webhookUrl, $event, [
        'X-Hooshyar-Ts: ' . $ts,
        'X-Hooshyar-Nonce: ' . $nonce,
        'X-Hooshyar-Sig: ' . $sig,
    ], 15);
}

function redirectToReturn(string $baseUrl, array $params): void {
    $targetBase = isReturnUrlAllowed($baseUrl) ? $baseUrl : getDefaultReturnUrl();
    $sep = strpos($targetBase, '?') === false ? '?' : '&';
    $url = $targetBase . $sep . http_build_query($params, '', '&', PHP_QUERY_RFC3986);
    header('Cache-Control: no-store, no-cache, must-revalidate');
    header('X-Content-Type-Options: nosniff');
    header('Location: ' . $url, true, 302);
    exit;
}

if (!isConfigured()) {
    jsonOut(['ok' => false, 'error' => 'bridge_not_configured'], 503);
}

$action = isset($_GET['action']) ? trim((string) $_GET['action']) : '';
$method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));

// ============================================================================
// 1. HEALTH / CONNECTIVITY PING (Authenticated HMAC + Nonce)
// ============================================================================
if ($action === 'ping' && $method === 'GET') {
    if (!verifyHmacRequest('ping')) {
        jsonOut(['ok' => false, 'error' => 'unauthorized'], 401);
    }
    $stateDir = getStateDir();
    jsonOut([
        'ok'                 => true,
        'bridge'             => 'hooshyar-zibal-bridge',
        'version'            => BRIDGE_VERSION,
        'protocol'           => 'v2-hmac-nonce',
        'merchantConfigured' => true,
        'sandboxMode'        => (getMerchant() === 'zibal'),
        'allowlistCount'     => count(getReturnAllowlist()),
        'stateDirWritable'   => (is_dir($stateDir) && is_writable($stateDir)),
        'host'               => $_SERVER['HTTP_HOST'] ?? '',
        'php'                => PHP_VERSION,
        'time'               => time(),
    ]);
}

// ============================================================================
// 2. CREATE ZIBAL PAYMENT REQUEST (Authenticated POST from Cloudflare Worker)
// ============================================================================
if ($action === 'request' && $method === 'POST') {
    $rawBody = (string) file_get_contents('php://input');
    if (!verifyHmacRequest($rawBody)) {
        jsonOut(['ok' => false, 'error' => 'unauthorized'], 401);
    }

    $data = json_decode($rawBody, true);
    if (!is_array($data)) {
        jsonOut(['ok' => false, 'error' => 'invalid_json'], 400);
    }

    $orderId     = trim((string) ($data['orderId'] ?? ''));
    $amountRial  = (int) ($data['amountRial'] ?? 0);
    $returnUrl   = trim((string) ($data['returnUrl'] ?? getDefaultReturnUrl()));
    $description = mb_substr(trim((string) ($data['description'] ?? 'سفارش هوش‌یار')), 0, 240, 'UTF-8');
    $mobile      = preg_replace('/[^0-9+]/', '', (string) ($data['mobile'] ?? ''));

    if (!preg_match(ORDER_ID_REGEX, $orderId)) {
        jsonOut(['ok' => false, 'error' => 'invalid_order_id'], 400);
    }
    if ($amountRial < MIN_AMOUNT_RIAL || $amountRial > MAX_AMOUNT_RIAL) {
        jsonOut(['ok' => false, 'error' => 'invalid_amount_rial'], 400);
    }
    if (!isReturnUrlAllowed($returnUrl)) {
        jsonOut(['ok' => false, 'error' => 'invalid_return_url'], 400);
    }

    $existing = loadOrderRecord($orderId);
    if (is_array($existing) && ($existing['status'] ?? '') === 'verified') {
        jsonOut(['ok' => false, 'error' => 'order_already_paid'], 409);
    }

    $cbSig       = hash_hmac('sha256', 'cb:' . $orderId . ':' . $amountRial, getBridgeSecret());
    $callbackUrl = buildSelfUrl() . '?' . http_build_query([
        'action'  => 'callback',
        'orderId' => $orderId,
        'amt'     => $amountRial,
        'sig'     => $cbSig,
    ], '', '&', PHP_QUERY_RFC3986);

    $zibalPayload = [
        'merchant'    => getMerchant(),
        'amount'      => $amountRial,
        'callbackUrl' => $callbackUrl,
        'orderId'     => $orderId,
        'description' => $description,
    ];
    if ($mobile !== '' && strlen($mobile) >= 10 && strlen($mobile) <= 14) {
        $zibalPayload['mobile'] = $mobile;
    }

    $zibalBase = getZibalBase();
    $resp = httpPostJson($zibalBase . '/v1/request', $zibalPayload);
    $z    = $resp['json'];
    $code = is_array($z) ? (int) ($z['result'] ?? 0) : 0;

    if ($code === 100 && !empty($z['trackId'])) {
        $trackId = (string) $z['trackId'];
        $nowIso  = gmdate('c');
        $saved = saveOrderRecord($orderId, [
            'orderId'     => $orderId,
            'status'      => 'pending',
            'amountRial'  => $amountRial,
            'trackId'     => $trackId,
            'returnUrl'   => $returnUrl,
            'refNumber'   => '',
            'zibalResult' => 100,
            'paidAt'      => '',
            'createdAt'   => $existing['createdAt'] ?? $nowIso,
            'updatedAt'   => $nowIso,
        ]);
        if (!$saved) {
            jsonOut(['ok' => false, 'error' => 'state_persist_failed'], 500);
        }
        jsonOut([
            'ok'          => true,
            'orderId'     => $orderId,
            'trackId'     => $trackId,
            'paymentUrl'  => $zibalBase . '/start/' . rawurlencode($trackId),
            'zibalResult' => 100,
        ]);
    }

    jsonOut([
        'ok'           => false,
        'error'        => 'zibal_request_failed',
        'httpCode'     => $resp['httpCode'],
        'zibalResult'  => $code,
        'zibalMessage' => is_array($z) ? (string) ($z['message'] ?? '') : $resp['error'],
    ], 502);
}

// ============================================================================
// 3. AUTHORITATIVE ORDER STATUS RECONCILIATION (Authenticated GET from Worker)
// ============================================================================
if ($action === 'status' && $method === 'GET') {
    $orderId = trim((string) ($_GET['orderId'] ?? ''));
    if (!preg_match(ORDER_ID_REGEX, $orderId)) {
        jsonOut(['ok' => false, 'error' => 'invalid_order_id'], 400);
    }
    if (!verifyHmacRequest('status:' . $orderId)) {
        jsonOut(['ok' => false, 'error' => 'unauthorized'], 401);
    }
    $record = loadOrderRecord($orderId);
    if (!is_array($record)) {
        jsonOut(['ok' => false, 'error' => 'not_found'], 404);
    }
    jsonOut([
        'ok'          => true,
        'orderId'     => (string) ($record['orderId'] ?? $orderId),
        'status'      => (string) ($record['status'] ?? 'pending'),
        'amountRial'  => (int) ($record['amountRial'] ?? 0),
        'trackId'     => (string) ($record['trackId'] ?? ''),
        'refNumber'   => (string) ($record['refNumber'] ?? ''),
        'zibalResult' => (int) ($record['zibalResult'] ?? 0),
        'paidAt'      => (string) ($record['paidAt'] ?? ''),
        'updatedAt'   => (string) ($record['updatedAt'] ?? ''),
    ]);
}

// ============================================================================
// 4. ZIBAL CALLBACK & SERVER-SIDE VERIFY (Browser returns from Shaparak/Zibal)
// ============================================================================
if ($action === 'callback' && $method === 'GET') {
    $orderId    = trim((string) ($_GET['orderId'] ?? ''));
    $amt        = isset($_GET['amt']) && ctype_digit((string) $_GET['amt']) ? (int) $_GET['amt'] : 0;
    $sig        = strtolower(trim((string) ($_GET['sig'] ?? '')));
    $trackIdStr = trim((string) ($_GET['trackId'] ?? ''));
    $success    = trim((string) ($_GET['success'] ?? '0'));
    $cbStatus   = trim((string) ($_GET['status'] ?? ''));

    if ($orderId === '' || $amt < MIN_AMOUNT_RIAL || $sig === '') {
        jsonOut(['ok' => false, 'status' => 'failed', 'error' => 'missing_callback_params'], 400);
    }
    if (!preg_match(ORDER_ID_REGEX, $orderId)) {
        jsonOut(['ok' => false, 'status' => 'failed', 'error' => 'invalid_order_id'], 400);
    }

    $expectedSig = hash_hmac('sha256', 'cb:' . $orderId . ':' . $amt, getBridgeSecret());
    if (!hash_equals($expectedSig, $sig)) {
        redirectToReturn(getDefaultReturnUrl(), [
            'orderId' => $orderId,
            'status'  => 'failed',
            'reason'  => 'invalid_signature',
        ]);
    }

    $lockFp = @fopen(orderLockPath($orderId), 'c+');
    if ($lockFp !== false) {
        @flock($lockFp, LOCK_EX);
    }

    $releaseLock = static function () use ($lockFp): void {
        if ($lockFp !== false) {
            @flock($lockFp, LOCK_UN);
            @fclose($lockFp);
        }
    };

    $record = loadOrderRecord($orderId);
    $returnBase = is_array($record) && !empty($record['returnUrl'])
        ? (string) $record['returnUrl']
        : getDefaultReturnUrl();
    $expectedAmt = is_array($record) && !empty($record['amountRial'])
        ? (int) $record['amountRial']
        : $amt;

    // Reject tampered amount compared to stored authoritative order
    if (is_array($record) && (int) ($record['amountRial'] ?? 0) !== $amt) {
        $releaseLock();
        redirectToReturn($returnBase, [
            'orderId' => $orderId,
            'status'  => 'review',
            'reason'  => 'amount_mismatch',
        ]);
    }

    // Idempotent handling of duplicate callback for an already-verified transaction
    if (is_array($record) && ($record['status'] ?? '') === 'verified') {
        $releaseLock();
        redirectToReturn($returnBase, [
            'orderId' => $orderId,
            'status'  => 'paid',
        ]);
    }

    // Handle cancellation / user abort before Shaparak payment
    if ($success !== '1' || $trackIdStr === '' || !ctype_digit($trackIdStr)) {
        $nowIso = gmdate('c');
        $updated = is_array($record) ? $record : [
            'orderId'    => $orderId,
            'amountRial' => $expectedAmt,
            'returnUrl'  => $returnBase,
            'createdAt'  => $nowIso,
        ];
        $updated['status']      = 'cancelled';
        $updated['trackId']     = $trackIdStr !== '' ? $trackIdStr : (string) ($updated['trackId'] ?? '');
        $updated['zibalResult'] = 0;
        $updated['updatedAt']   = $nowIso;
        saveOrderRecord($orderId, $updated);

        notifyWorkerWebhook([
            'orderId'        => $orderId,
            'trackId'        => $updated['trackId'],
            'verified'       => false,
            'cancelled'      => true,
            'zibalResult'    => 0,
            'zibalStatus'    => $cbStatus,
            'paidAmountRial' => 0,
        ]);

        $releaseLock();
        redirectToReturn($returnBase, [
            'orderId' => $orderId,
            'status'  => 'cancelled',
        ]);
    }

    // Verify stored trackId matches callback trackId when present
    if (is_array($record) && !empty($record['trackId']) && (string) $record['trackId'] !== $trackIdStr) {
        $record['status']    = 'review';
        $record['updatedAt'] = gmdate('c');
        saveOrderRecord($orderId, $record);
        $releaseLock();
        redirectToReturn($returnBase, [
            'orderId' => $orderId,
            'status'  => 'review',
            'reason'  => 'track_mismatch',
        ]);
    }

    // Server-to-server verify from jeeet.ir Static IP
    $verifyResp = httpPostJson(getZibalBase() . '/v1/verify', [
        'merchant' => getMerchant(),
        'trackId'  => (int) $trackIdStr,
    ]);
    $v           = $verifyResp['json'];
    $zibalResult = is_array($v) ? (int) ($v['result'] ?? 0) : 0;
    $paidAmount  = is_array($v) && isset($v['amount']) ? (int) $v['amount'] : 0;
    $refNumber   = is_array($v) && isset($v['refNumber']) ? (string) $v['refNumber'] : '';
    $paidAt      = is_array($v) && isset($v['paidAt']) ? (string) $v['paidAt'] : '';
    $vStatus     = is_array($v) && isset($v['status']) ? (string) $v['status'] : $cbStatus;
    $nowIso      = gmdate('c');

    $updated = is_array($record) ? $record : [
        'orderId'    => $orderId,
        'amountRial' => $expectedAmt,
        'returnUrl'  => $returnBase,
        'createdAt'  => $nowIso,
    ];
    $updated['trackId']     = $trackIdStr;
    $updated['zibalResult'] = $zibalResult;
    $updated['updatedAt']   = $nowIso;

    // Network / gateway ambiguity after success=1 => mark for manual review, NEVER auto-verify
    if ($verifyResp['httpCode'] < 200 || $verifyResp['httpCode'] >= 500 || !is_array($v)) {
        $updated['status'] = 'review';
        saveOrderRecord($orderId, $updated);
        notifyWorkerWebhook([
            'orderId'        => $orderId,
            'trackId'        => $trackIdStr,
            'verified'       => false,
            'review'         => true,
            'cancelled'      => false,
            'zibalResult'    => $zibalResult,
            'zibalStatus'    => $vStatus,
            'paidAmountRial' => 0,
        ]);
        $releaseLock();
        redirectToReturn($returnBase, [
            'orderId' => $orderId,
            'status'  => 'review',
        ]);
    }

    // Strict verification: result 100 requires exact amount match; result 201 requires exact amount match (or prior verified state)
    $strictVerified = false;
    $needsReview    = false;
    if ($zibalResult === 100) {
        if ($paidAmount === $expectedAmt) {
            $strictVerified = true;
        } else {
            $needsReview = true;
        }
    } elseif ($zibalResult === 201) {
        if ($paidAmount === $expectedAmt || ($paidAmount === 0 && ($record['status'] ?? '') === 'verified')) {
            $strictVerified = true;
        } else {
            $needsReview = true;
        }
    }

    if ($strictVerified) {
        $updated['status']    = 'verified';
        $updated['refNumber'] = $refNumber !== '' ? $refNumber : (string) ($updated['refNumber'] ?? '');
        $updated['paidAt']    = $paidAt !== '' ? $paidAt : $nowIso;
        saveOrderRecord($orderId, $updated);

        notifyWorkerWebhook([
            'orderId'        => $orderId,
            'trackId'        => $trackIdStr,
            'verified'       => true,
            'cancelled'      => false,
            'zibalResult'    => $zibalResult,
            'zibalStatus'    => $vStatus,
            'refNumber'      => $updated['refNumber'],
            'paidAmountRial' => $expectedAmt,
            'paidAt'         => $updated['paidAt'],
        ]);

        $releaseLock();
        redirectToReturn($returnBase, [
            'orderId' => $orderId,
            'status'  => 'paid',
        ]);
    }

    if ($needsReview) {
        $updated['status'] = 'review';
        saveOrderRecord($orderId, $updated);

        notifyWorkerWebhook([
            'orderId'        => $orderId,
            'trackId'        => $trackIdStr,
            'verified'       => false,
            'review'         => true,
            'cancelled'      => false,
            'zibalResult'    => $zibalResult,
            'zibalStatus'    => $vStatus,
            'paidAmountRial' => $paidAmount,
        ]);

        $releaseLock();
        redirectToReturn($returnBase, [
            'orderId' => $orderId,
            'status'  => 'review',
        ]);
    }

    $updated['status'] = 'failed';
    saveOrderRecord($orderId, $updated);

    notifyWorkerWebhook([
        'orderId'        => $orderId,
        'trackId'        => $trackIdStr,
        'verified'       => false,
        'cancelled'      => false,
        'zibalResult'    => $zibalResult,
        'zibalStatus'    => $vStatus,
        'paidAmountRial' => 0,
    ]);

    $releaseLock();
    redirectToReturn($returnBase, [
        'orderId' => $orderId,
        'status'  => 'failed',
        'code'    => (string) $zibalResult,
    ]);
}

jsonOut(['ok' => false, 'error' => 'not_found'], 404);
