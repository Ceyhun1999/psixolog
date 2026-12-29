<?php
/**
 * Приём заявок с сайта: отправка в Telegram и на почту.
 * Перед запуском заполните три значения ниже.
 */
const TG_BOT_TOKEN = '';   // токен бота от @BotFather
const TG_CHAT_ID   = '';   // id чата Елены (узнать: написать боту и открыть /getUpdates)
const MAIL_TO      = 'elena.dolmat28@bk.ru';   // сюда приходят заявки

header('Content-Type: application/json; charset=utf-8');

function done(int $code, array $body): void {
    http_response_code($code);
    echo json_encode($body, JSON_UNESCAPED_UNICODE);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    done(405, ['ok' => false, 'error' => 'method']);
}

// Ловушка для ботов: человек это поле не видит
if (!empty($_POST['website'])) {
    done(200, ['ok' => true]);
}

$clean = static function (string $key, int $max): string {
    $v = trim((string)($_POST[$key] ?? ''));
    $v = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F]/u', '', $v);
    return mb_substr($v, 0, $max);
};

$name    = $clean('name', 80);
$phone   = $clean('phone_full', 30) ?: $clean('phone', 30);
$contact = $clean('contact', 20);
$format  = $clean('format', 80);
$message = $clean('message', 2000);
$source  = $clean('source', 600);
$consent = !empty($_POST['consent']);

if ($name === '' || $message === '' || !$consent || !preg_match('/^\+?[0-9 ()\-]{7,30}$/', $phone)) {
    done(422, ['ok' => false, 'error' => 'validation']);
}

$text = "Новая заявка с сайта\n\n"
      . "Имя: {$name}\n"
      . "Телефон: {$phone}\n"
      . 'Способ связи: ' . (in_array($contact, ['Telegram', 'WhatsApp', 'MAX'], true) ? $contact : 'не выбран') . "\n"
      . 'Формат: ' . ($format !== '' ? $format : 'не выбран') . "\n\n"
      . "Запрос:\n{$message}\n\n"
      . 'Согласие на обработку данных: да, ' . date('d.m.Y H:i T')
      . ($source !== '' ? "\n\nРеклама:\n{$source}" : '');

$sent = false;

if (TG_BOT_TOKEN !== '' && TG_CHAT_ID !== '') {
    $ch = curl_init('https://api.telegram.org/bot' . TG_BOT_TOKEN . '/sendMessage');
    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => ['chat_id' => TG_CHAT_ID, 'text' => $text],
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 10,
    ]);
    $answer = curl_exec($ch);
    $status = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    $sent = $answer !== false && $status === 200;
}

if (MAIL_TO !== '') {
    $subject = '=?UTF-8?B?' . base64_encode('Заявка с сайта') . '?=';
    $headers = "Content-Type: text/plain; charset=utf-8\r\n";
    $sent = mail(MAIL_TO, $subject, $text, $headers) || $sent;
}

if (!$sent) {
    done(502, ['ok' => false, 'error' => 'delivery']);
}

done(200, ['ok' => true]);
