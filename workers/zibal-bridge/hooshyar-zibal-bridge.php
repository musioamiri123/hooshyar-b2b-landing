<?php
/**
 * HooshYar AI <-> JetAcc (jetacc.ir) Secure Zibal Payment Bridge
 * ----------------------------------------------------------------------------
 * Drop this single standalone PHP file into the web root of jetacc.ir
 * (e.g., public_html/hooshyar-zibal-bridge.php, next to wp-config.php).
 *
 * Why this bridge exists:
 * 1. Zibal requires payment requests & verifications to originate from the
 *    merchant's whitelisted Static IPv4 server (jetacc.ir).
 * 2. Zibal requires `callbackUrl` to belong to the registered merchant domain
 *    (https://jetacc.ir/...).
 * 3. All traffic between HooshYar's Cloudflare Worker and this bridge is
 *    authenticated with HMAC-SHA256 + 5-minute replay protection.
 *
 * Requirements: PHP 7.4+ with cURL extension (standard on WordPress/Nginx hosts).
 * Zero WordPress core edits or plugins required.
 */

declare(strict_types=1);

// ============================================================================
// CONFIGURATION (Replace placeholders before uploading to jetacc.ir)
// ============================================================================
const ZIBAL_MERCHANT     = 'PUT_YOUR_ZIBAL_MERCHANT_HERE'; // e.g. 24-hex Zibal merchant on jeeet.ir
const BRIDGE_SECRET      = 'PUT_YOUR_BRIDGE_SECRET_HERE';  // Must match Cloudflare KV `secret:zibal_bridge_secret`
const CALLBACK_BASE_URL  = 'https://jeeet.ir/hooshyar-zibal-bridge.php'; // Must match merchant domain in Zibal
const WORKER_WEBHOOK_URL = 'https://hooshyar-telegram-bot.mostafahz1392.workers.dev/api/pay/zibal/webhook';
const RETURN_BASE_URL    = 'https://hooshyar-telegram-bot.mostafahz1392.workers.dev/api/pay/zibal/return';
const MAX_CLOCK_SKEW_SEC = 300;
const MIN_AMOUNT_RIAL    = 10000;       // 1,000 Toman
const MAX_AMOUNT_RIAL    = 2000000000;  // 200,000,000 Toman
const ORDER_ID_REGEX     = '/^(?:ORD|HY-PAY)-[A-Z0-9]{6,20}$/';

// Never expose PHP notices/warnings in JSON output
ini_set('display_errors', '0');
error_reporting(0);

function jsonOut(array $data, int $status = 200): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, no-cache, must-revalidate');
    header('X-Robots-Tag: noindex, nofollow');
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

function isConfigured(): bool {
    return ZIBAL_MERCHANT !== ''
        && strpos(ZIBAL_MERCHANT, 'PUT_YOUR_') === false
        && BRIDGE_SECRET !== ''
        && strpos(BRIDGE_SECRET, 'PUT_YOUR_') === false
        && strlen(BRIDGE_SECRET) >= 32;
}

function verifyHmacRequest(string $message): bool {
    $tsStr = getHeaderVal('X-Hooshyar-Ts');
    $sig   = strtolower(getHeaderVal('X-Hooshyar-Sig'));
    if ($tsStr === '' || !ctype_digit($tsStr) || $sig === '') {
        return false;
    }
    $ts = (int) $tsStr;
    if (abs(time() - $ts) > MAX_CLOCK_SKEW_SEC) {
        return false;
    }
    $expected = hash_hmac('sha256', $tsStr . '.' . $message, BRIDGE_SECRET);
    return hash_equals($expected, $sig);
}

function buildSelfUrl(): string {
    if (CALLBACK_BASE_URL !== '') {
        return CALLBACK_BASE_URL;
    }
    $host = $_SERVER['HTTP_HOST'] ?? 'jeeet.ir';
    $host = preg_replace('/[^a-zA-Z0-9.\-:]/', '', (string) $host);
    $path = strtok((string) ($_SERVER['REQUEST_URI'] ?? '/hooshyar-zibal-bridge.php'), '?');
    if ($path === false || $path === '') {
        $path = '/hooshyar-zibal-bridge.php';
    }
    return 'https://' . $host . $path;
}

function httpPostJson(string $url, array $payload, array $extraHeaders = [], int $timeout = 18): array {
    $raw = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($raw === false) {
        return ['httpCode' => 0, 'body' => '', 'json' => null, 'error' => 'json_encode_failed'];
    }
    $headers = array_merge([
        'Content-Type: application/json; charset=utf-8',
        'Accept: application/json',
        'User-Agent: HooshYar-Zibal-Bridge/1.0',
    ], $extraHeaders);

    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => $raw,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER     => $headers,
        CURLOPT_TIMEOUT        => $timeout,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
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
    $raw = json_encode($event, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($raw === false) {
        return ['httpCode' => 0, 'error' => 'encode_failed'];
    }
    $ts  = (string) time();
    $sig = hash_hmac('sha256', $ts . '.' . $raw, BRIDGE_SECRET);
    return httpPostJson(WORKER_WEBHOOK_URL, $event, [
        'X-Hooshyar-Ts: ' . $ts,
        'X-Hooshyar-Sig: ' . $sig,
    ], 15);
}

function redirectToShop(array $params): void {
    $sep = strpos(RETURN_BASE_URL, '?') === false ? '?' : '&';
    $url = RETURN_BASE_URL . $sep . http_build_query($params, '', '&', PHP_QUERY_RFC3986);
    header('Cache-Control: no-store, no-cache, must-revalidate');
    header('Location: ' . $url, true, 302);
    exit;
}

if (!isConfigured()) {
    jsonOut(['ok' => false, 'error' => 'bridge_not_configured'], 503);
}

$action = isset($_GET['action']) ? trim((string) $_GET['action']) : '';
$method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));

// ============================================================================
// 1. HEALTH / CONNECTIVITY PING (Authenticated)
// ============================================================================
if ($action === 'ping' && $method === 'GET') {
    if (!verifyHmacRequest('ping')) {
        jsonOut(['ok' => false, 'error' => 'unauthorized'], 401);
    }
    jsonOut([
        'ok'                 => true,
        'bridge'             => 'hooshyar-zibal-bridge',
        'version'            => '1.0.0',
        'merchantConfigured' => true,
        'sandboxMode'        => (ZIBAL_MERCHANT === 'zibal'),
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
    $description = mb_substr(trim((string) ($data['description'] ?? 'سفارش هوش‌یار')), 0, 240, 'UTF-8');
    $mobile      = preg_replace('/[^0-9+]/', '', (string) ($data['mobile'] ?? ''));

    if (!preg_match(ORDER_ID_REGEX, $orderId)) {
        jsonOut(['ok' => false, 'error' => 'invalid_order_id'], 400);
    }
    if ($amountRial < MIN_AMOUNT_RIAL || $amountRial > MAX_AMOUNT_RIAL) {
        jsonOut(['ok' => false, 'error' => 'invalid_amount_rial'], 400);
    }

    $cbSig       = hash_hmac('sha256', 'cb:' . $orderId . ':' . $amountRial, BRIDGE_SECRET);
    $callbackUrl = buildSelfUrl() . '?' . http_build_query([
        'action'  => 'callback',
        'orderId' => $orderId,
        'amt'     => $amountRial,
        'sig'     => $cbSig,
    ], '', '&', PHP_QUERY_RFC3986);

    $zibalPayload = [
        'merchant'    => ZIBAL_MERCHANT,
        'amount'      => $amountRial,
        'callbackUrl' => $callbackUrl,
        'orderId'     => $orderId,
        'description' => $description,
    ];
    if ($mobile !== '' && strlen($mobile) >= 10 && strlen($mobile) <= 14) {
        $zibalPayload['mobile'] = $mobile;
    }

    $resp = httpPostJson('https://gateway.zibal.ir/v1/request', $zibalPayload);
    $z    = $resp['json'];
    $code = is_array($z) ? (int) ($z['result'] ?? 0) : 0;

    if ($code === 100 && !empty($z['trackId'])) {
        $trackId = (string) $z['trackId'];
        jsonOut([
            'ok'          => true,
            'orderId'     => $orderId,
            'trackId'     => $trackId,
            'paymentUrl'  => 'https://gateway.zibal.ir/start/' . rawurlencode($trackId),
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
// 3. ZIBAL CALLBACK & SERVER-SIDE VERIFY (Browser returns from Shaparak/Zibal)
// ============================================================================
if ($action === 'callback' && $method === 'GET') {
    $orderId    = trim((string) ($_GET['orderId'] ?? ''));
    $amt        = isset($_GET['amt']) && ctype_digit((string) $_GET['amt']) ? (int) $_GET['amt'] : 0;
    $sig        = strtolower(trim((string) ($_GET['sig'] ?? '')));
    $trackIdStr = trim((string) ($_GET['trackId'] ?? ''));
    $success    = trim((string) ($_GET['success'] ?? '0'));
    $cbStatus   = trim((string) ($_GET['status'] ?? ''));

    if (!preg_match(ORDER_ID_REGEX, $orderId) || $amt < MIN_AMOUNT_RIAL || $sig === '') {
        redirectToShop(['payment' => 'failed', 'reason' => 'invalid_callback']);
    }

    $expectedSig = hash_hmac('sha256', 'cb:' . $orderId . ':' . $amt, BRIDGE_SECRET);
    if (!hash_equals($expectedSig, $sig)) {
        redirectToShop(['payment' => 'failed', 'order' => $orderId, 'reason' => 'invalid_signature']);
    }

    if ($success !== '1' || $trackIdStr === '' || !ctype_digit($trackIdStr)) {
        notifyWorkerWebhook([
            'orderId'        => $orderId,
            'trackId'        => $trackIdStr,
            'verified'       => false,
            'cancelled'      => true,
            'zibalResult'    => 0,
            'zibalStatus'    => $cbStatus,
            'paidAmountRial' => 0,
        ]);
        redirectToShop([
            'payment' => 'cancelled',
            'order'   => $orderId,
            'track'   => $trackIdStr,
            'status'  => $cbStatus,
        ]);
    }

    // Verify transaction server-to-server from jetacc.ir's whitelisted Static IP
    $verifyResp = httpPostJson('https://gateway.zibal.ir/v1/verify', [
        'merchant' => ZIBAL_MERCHANT,
        'trackId'  => (int) $trackIdStr,
    ]);
    $v           = $verifyResp['json'];
    $zibalResult = is_array($v) ? (int) ($v['result'] ?? 0) : 0;
    $paidAmount  = is_array($v) && isset($v['amount']) ? (int) $v['amount'] : 0;
    $refNumber   = is_array($v) && isset($v['refNumber']) ? (string) $v['refNumber'] : '';
    $cardNumber  = is_array($v) && isset($v['cardNumber']) ? (string) $v['cardNumber'] : '';
    $paidAt      = is_array($v) && isset($v['paidAt']) ? (string) $v['paidAt'] : '';
    $vStatus     = is_array($v) && isset($v['status']) ? (string) $v['status'] : $cbStatus;

    $isValidResult = ($zibalResult === 100 || $zibalResult === 201);
    $amountMatches = ($paidAmount === 0 || $paidAmount === $amt);
    $verified      = ($isValidResult && $amountMatches);

    notifyWorkerWebhook([
        'orderId'        => $orderId,
        'trackId'        => $trackIdStr,
        'verified'       => $verified,
        'cancelled'      => false,
        'zibalResult'    => $zibalResult,
        'zibalStatus'    => $vStatus,
        'refNumber'      => $refNumber,
        'cardNumber'     => $cardNumber,
        'paidAmountRial' => $paidAmount > 0 ? $paidAmount : $amt,
        'paidAt'         => $paidAt,
    ]);

    if ($verified) {
        redirectToShop([
            'payment' => 'success',
            'order'   => $orderId,
            'ref'     => $refNumber,
            'track'   => $trackIdStr,
        ]);
    }

    redirectToShop([
        'payment' => 'failed',
        'order'   => $orderId,
        'track'   => $trackIdStr,
        'code'    => (string) $zibalResult,
    ]);
}

jsonOut(['ok' => false, 'error' => 'not_found'], 404);
