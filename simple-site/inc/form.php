<?php
declare(strict_types=1);
// Shared handling for the appointment and contact forms: CSRF token, honeypot, minimum fill time,
// per-session rate limit, validation and sending by email. Nothing is stored on the server.

function form_start(): void {
    if (session_status() !== PHP_SESSION_ACTIVE) {
        session_set_cookie_params(['httponly' => true, 'samesite' => 'Lax', 'secure' => !empty($_SERVER['HTTPS'])]);
        session_start();
    }
    if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(16));
}
function form_hidden(): string {
    $_SESSION['form_t'] = time();
    return '<input type="hidden" name="csrf" value="' . e($_SESSION['csrf']) . '">'
         . '<div class="hp" aria-hidden="true"><label>وب‌سایت<input name="website" tabindex="-1" autocomplete="off"></label></div>';
}
function clean(string $k, int $max, bool $multiline = false): string {
    $v = trim((string) ($_POST[$k] ?? ''));
    $v = str_replace(["\r\n", "\r"], "\n", $v);
    if (!$multiline) $v = trim(preg_replace('/\s+/u', ' ', $v));
    return mb_substr($v, 0, $max);
}
/** @return array{ok:bool, errors:string[]} */
function form_send(string $subject, array $fields, ?string $replyTo): array {
    global $C;
    if (!hash_equals($_SESSION['csrf'] ?? '', (string) ($_POST['csrf'] ?? ''))) return ['ok' => false, 'errors' => ['صفحه منقضی شده است؛ لطفاً دوباره ارسال کنید.']];
    if (($_POST['website'] ?? '') !== '' || time() - (int) ($_SESSION['form_t'] ?? 0) < 3) return ['ok' => true, 'errors' => []]; // bot: pretend success
    $now = time();
    $_SESSION['sent'] = array_values(array_filter($_SESSION['sent'] ?? [], fn($t) => $t > $now - 3600));
    if (count($_SESSION['sent']) >= 3) return ['ok' => false, 'errors' => ['تعداد درخواست‌ها زیاد است؛ لطفاً کمی بعد دوباره تلاش کنید.']];
    if ($C['mail_to'] === '') return ['ok' => false, 'errors' => ['ارسال فرم هنوز فعال نشده است. لطفاً از راه‌های تماس در پایین صفحه با ما در ارتباط باشید.']];
    $body = '';
    foreach ($fields as $label => $value) $body .= $label . ': ' . ($value === '' ? '-' : $value) . "\n";
    $body .= "\nزمان ارسال: " . date('Y-m-d H:i') . "\n";
    $headers = [
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: 8bit',
        'From: ' . mb_encode_mimeheader($C['brand'], 'UTF-8') . ' <' . $C['mail_from'] . '>',
    ];
    if ($replyTo && filter_var($replyTo, FILTER_VALIDATE_EMAIL)) $headers[] = 'Reply-To: ' . $replyTo;
    $ok = mail($C['mail_to'], mb_encode_mimeheader($subject, 'UTF-8'), $body, implode("\r\n", $headers), '-f' . $C['mail_from']);
    if (!$ok) return ['ok' => false, 'errors' => ['ارسال پیام ناموفق بود. لطفاً از راه‌های تماس در پایین صفحه با ما در ارتباط باشید.']];
    $_SESSION['sent'][] = $now;
    return ['ok' => true, 'errors' => []];
}
function latin_digits(string $s): string {
    return strtr($s, ['۰'=>'0','۱'=>'1','۲'=>'2','۳'=>'3','۴'=>'4','۵'=>'5','۶'=>'6','۷'=>'7','۸'=>'8','۹'=>'9','٠'=>'0','١'=>'1','٢'=>'2','٣'=>'3','٤'=>'4','٥'=>'5','٦'=>'6','٧'=>'7','٨'=>'8','٩'=>'9']);
}
function valid_phone(string $p): bool {
    $p = latin_digits($p);
    return (bool) preg_match('/^\+?[0-9 \-]{8,20}$/', $p);
}
