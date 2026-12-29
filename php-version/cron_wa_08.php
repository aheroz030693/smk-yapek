<?php
/**
 * ==============================================================================
 * CRON JOB NOTIFIKASI WHATSAPP ORANG TUA OTOMATIS (08.00 WIB)
 * ==============================================================================
 * Jalankan setiap hari pukul 08.00 WIB:
 * - cPanel / Linux Cron:
 *   0 8 * * * /usr/bin/php /path/ke/smk-yapek-gombong/cron_wa_08.php >> /dev/null 2>&1
 * - Windows Task Scheduler (XAMPP):
 *   Program: C:\xampp\php\php.exe
 *   Arguments: C:\xampp\htdocs\smk-yapek-gombong\cron_wa_08.php
 *
 * Variabel Lingkungan Opsional (untuk pengiriman langsung via gateway HTTPS):
 * - WHATSAPP_GATEWAY_URL   (contoh: https://api.provider-wa.id/send)
 * - WHATSAPP_API_TOKEN     (token autentikasi gateway)
 * - CRON_SECRET            (token opsional jika dipicu via URL web)
 */

date_default_timezone_set('Asia/Jakarta');

$is_cli = PHP_SAPI === 'cli';
if (!$is_cli) {
    $expected_secret = (string) (getenv('CRON_SECRET') ?: '');
    $given_secret = (string) ($_GET['token'] ?? '');
    if ($expected_secret === '' || !hash_equals($expected_secret, $given_secret)) {
        http_response_code(403);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['success' => false, 'error' => 'Akses cron ditolak.']);
        exit;
    }
}

require_once __DIR__ . '/config.php';

if (!isset($pdo) || !($pdo instanceof PDO)) {
    $msg = 'Koneksi database PDO tidak tersedia.';
    if ($is_cli) fwrite(STDERR, $msg . PHP_EOL);
    else { http_response_code(500); echo json_encode(['success' => false, 'error' => $msg]); }
    exit(1);
}

function normalize_wa_number_cron(string $raw): string {
    $digits = preg_replace('/\D/', '', $raw) ?? '';
    if ($digits === '') return '';
    if (strpos($digits, '620') === 0) return '62' . substr($digits, 3);
    if (strpos($digits, '0') === 0) return '62' . substr($digits, 1);
    if (strpos($digits, '8') === 0) return '62' . $digits;
    return $digits;
}

function format_wa_template_cron(string $tpl, array $vars): string {
    $map = [
        '{nama}' => (string) ($vars['nama'] ?? ''),
        '{nis}' => (string) ($vars['nis'] ?? ''),
        '{kelas}' => (string) ($vars['kelas'] ?? ''),
        '{status}' => (string) ($vars['status'] ?? ''),
        '{tanggal}' => (string) ($vars['tanggal'] ?? ''),
        '{jam}' => (string) ($vars['jam'] ?? '-'),
        '{jadwal}' => (string) ($vars['jadwal'] ?? '08:00'),
        '{sekolah}' => (string) ($vars['sekolah'] ?? 'SMK YAPEK GOMBONG'),
    ];
    return strtr($tpl, $map);
}

$today = date('Y-m-d');
$school = get_school_identity($pdo);
$school_name = (string) ($school['name'] ?? 'SMK YAPEK GOMBONG');

$settings = $pdo->query("SELECT * FROM sia_wa_pengaturan WHERE id = 1 LIMIT 1")->fetch(PDO::FETCH_ASSOC);
if (!$settings) {
    $msg = 'Pengaturan sia_wa_pengaturan belum tersedia. Impor database.sql terbaru.';
    if ($is_cli) echo $msg . PHP_EOL;
    else echo json_encode(['success' => false, 'error' => $msg]);
    exit;
}

if ((int) $settings['enabled'] !== 1) {
    $msg = 'Notifikasi WA otomatis sedang dinonaktifkan.';
    if ($is_cli) echo $msg . PHP_EOL;
    else echo json_encode(['success' => true, 'skipped' => true, 'message' => $msg]);
    exit;
}

$schedule_time = (string) ($settings['schedule_time'] ?: '08:00');
$notify_present = (int) $settings['notify_present'] === 1;
$notify_absent = (int) $settings['notify_absent'] === 1;
$tpl_present = (string) $settings['template_present'];
$tpl_absent = (string) $settings['template_absent'];

$gateway_url = (string) (getenv('WHATSAPP_GATEWAY_URL') ?: '');
$gateway_token = (string) (getenv('WHATSAPP_API_TOKEN') ?: '');
$can_send_live = strpos($gateway_url, 'https://') === 0 && $gateway_token !== '';

$stmt_students = $pdo->prepare("
    SELECT
        s.id AS siswa_id,
        s.nis,
        s.full_name,
        s.class_name,
        s.parent_phone,
        p.status AS att_status,
        p.check_in_time
    FROM sia_siswa s
    LEFT JOIN sia_presensi p
        ON p.siswa_id = s.id AND p.attendance_date = ?
    WHERE s.status = 'Aktif'
    ORDER BY s.class_name ASC, s.full_name ASC
");
$stmt_students->execute([$today]);
$students = $stmt_students->fetchAll(PDO::FETCH_ASSOC);

$stmt_exists = $pdo->prepare("SELECT id FROM sia_wa_log WHERE siswa_id = ? AND notification_date = ? LIMIT 1");
$stmt_insert = $pdo->prepare("
    INSERT INTO sia_wa_log
    (siswa_id, nis, full_name, class_name, parent_phone, notification_date, scheduled_time, attendance_status, message_body, delivery_status, gateway_response)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
");

$processed = 0;
$sent_live = 0;
$simulated = 0;
$failed = 0;
$skipped = 0;

foreach ($students as $row) {
    $siswa_id = (int) $row['siswa_id'];
    $stmt_exists->execute([$siswa_id, $today]);
    if ($stmt_exists->fetchColumn()) {
        $skipped++;
        continue;
    }

    $status = $row['att_status'] ? (string) $row['att_status'] : 'Tidak Hadir';
    $is_present = in_array($status, ['Hadir', 'Terlambat'], true);
    if (($is_present && !$notify_present) || (!$is_present && !$notify_absent)) {
        $skipped++;
        continue;
    }

    $phone = normalize_wa_number_cron((string) ($row['parent_phone'] ?? ''));
    $check_in = $row['check_in_time'] ? substr((string) $row['check_in_time'], 0, 5) : '-';
    $message = format_wa_template_cron($is_present ? $tpl_present : $tpl_absent, [
        'nama' => $row['full_name'],
        'nis' => $row['nis'] ?: '-',
        'kelas' => $row['class_name'],
        'status' => $status,
        'tanggal' => $today,
        'jam' => $check_in,
        'jadwal' => $schedule_time,
        'sekolah' => $school_name,
    ]);

    $delivery_status = 'Simulasi';
    $gateway_response = 'Dicatat di mode simulasi (atur WHATSAPP_GATEWAY_URL & WHATSAPP_API_TOKEN untuk kirim otomatis).';

    if ($phone === '' || strlen($phone) < 9 || strlen($phone) > 16) {
        $delivery_status = 'Gagal';
        $gateway_response = 'Nomor WA orang tua belum diisi atau tidak valid.';
        $failed++;
    } elseif ($can_send_live) {
        $ch = curl_init($gateway_url);
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 12,
            CURLOPT_HTTPHEADER => [
                'Content-Type: application/json',
                'Authorization: ' . $gateway_token,
            ],
            CURLOPT_POSTFIELDS => json_encode([
                'target' => $phone,
                'message' => $message,
            ]),
        ]);
        $resp_body = curl_exec($ch);
        $http_code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $curl_err = curl_error($ch);
        curl_close($ch);

        if ($resp_body !== false && $http_code >= 200 && $http_code < 300) {
            $delivery_status = 'Terkirim';
            $gateway_response = "HTTP {$http_code} terkirim via gateway.";
            $sent_live++;
        } else {
            $delivery_status = 'Gagal';
            $gateway_response = $curl_err !== '' ? "cURL error: {$curl_err}" : "HTTP {$http_code} ditolak gateway.";
            $failed++;
        }
    } else {
        $simulated++;
    }

    $stmt_insert->execute([
        $siswa_id,
        (string) ($row['nis'] ?: ''),
        (string) $row['full_name'],
        (string) $row['class_name'],
        $phone !== '' ? $phone : '-',
        $today,
        $schedule_time . ' WIB',
        $status,
        $message,
        $delivery_status,
        substr($gateway_response, 0, 250),
    ]);
    $processed++;
}

$stmt_upd_settings = $pdo->prepare("UPDATE sia_wa_pengaturan SET last_run_date = ? WHERE id = 1");
$stmt_upd_settings->execute([$today]);

$summary = [
    'success' => true,
    'date' => $today,
    'live_mode' => $can_send_live,
    'processed' => $processed,
    'sent_live' => $sent_live,
    'simulated' => $simulated,
    'failed' => $failed,
    'skipped' => $skipped,
];

if ($is_cli) {
    echo json_encode($summary, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE) . PHP_EOL;
} else {
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($summary, JSON_UNESCAPED_UNICODE);
}
