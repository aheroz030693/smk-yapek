<?php
/**
 * ==============================================================================
 * MODUL KEAMANAN SIBER TERPADU - SMK YAPEK GOMBONG
 * ==============================================================================
 * Perlindungan terhadap:
 * - XSS (Cross-Site Scripting) & URL berbahaya (javascript:/data:)
 * - CSRF (Cross-Site Request Forgery) dengan token acak & hash_equals
 * - Brute Force Login (pembatasan percobaan & kunci sementara)
 * - Session Hijacking & Idle Timeout (30 menit)
 * - Upload File Berbahaya (validasi MIME asli, ekstensi ganda, batas ukuran, & isi)
 * - CSV / Excel Formula Injection saat ekspor data
 * - Spam Bot (Honeypot & pembatasan pengiriman formulir publik)
 * - Pencatatan Log Aktivitas Keamanan (storage/security.log)
 */

if (!defined('SECURITY_STORAGE_DIR')) {
    define('SECURITY_STORAGE_DIR', __DIR__ . '/storage/');
}
if (!defined('SESSION_IDLE_TIMEOUT')) {
    define('SESSION_IDLE_TIMEOUT', 1800); // 30 menit
}
if (!defined('MAX_LOGIN_ATTEMPTS')) {
    define('MAX_LOGIN_ATTEMPTS', 5);
}
if (!defined('LOGIN_LOCKOUT_SECONDS')) {
    define('LOGIN_LOCKOUT_SECONDS', 900); // 15 menit
}

/**
 * Terapkan HTTP Security Headers standar untuk melindungi browser pengguna.
 */
function apply_security_headers() {
    if (headers_sent()) {
        return;
    }
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: SAMEORIGIN');
    header('Referrer-Policy: strict-origin-when-cross-origin');
    header('Permissions-Policy: camera=(self), microphone=(), geolocation=(), payment=()');
    header('X-XSS-Protection: 0');
    header('Cross-Origin-Opener-Policy: same-origin');
    header("Content-Security-Policy: default-src 'self' https: data:; script-src 'self' 'unsafe-inline' https://cdn.tailwindcss.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' https: data: blob:; media-src 'self' blob: data:; frame-ancestors 'self'; base-uri 'self'; form-action 'self';");
    if (function_exists('header_remove')) {
        @header_remove('X-Powered-By');
    }
}

/**
 * Konfigurasi sesi yang aman sebelum memanggil session_start().
 */
function start_secure_session() {
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    $is_https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (isset($_SERVER['SERVER_PORT']) && (int) $_SERVER['SERVER_PORT'] === 443)
        || (isset($_SERVER['HTTP_X_FORWARDED_PROTO']) && $_SERVER['HTTP_X_FORWARDED_PROTO'] === 'https');

    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    ini_set('session.cookie_httponly', '1');

    if (PHP_VERSION_ID >= 70300) {
        session_set_cookie_params([
            'lifetime' => 0,
            'path' => '/',
            'domain' => '',
            'secure' => $is_https,
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
    } else {
        session_set_cookie_params(0, '/; samesite=Lax', '', $is_https, true);
    }

    session_start();

    // Periksa masa aktif idle sesi admin
    if (isset($_SESSION['admin_logged_in']) && $_SESSION['admin_logged_in'] === true) {
        $last_activity = (int) ($_SESSION['last_activity'] ?? time());
        if ((time() - $last_activity) > SESSION_IDLE_TIMEOUT) {
            security_log_event('SESSION_TIMEOUT', 'Sesi admin berakhir otomatis karena tidak aktif.');
            destroy_secure_session();
            session_start();
            $_SESSION['auth_notice'] = 'Sesi Anda telah berakhir otomatis karena tidak aktif selama 30 menit. Silakan masuk kembali.';
        } else {
            $_SESSION['last_activity'] = time();
        }
    }
}

/**
 * Hancurkan sesi beserta cookie sesi secara menyeluruh.
 */
function destroy_secure_session() {
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(
            session_name(),
            '',
            time() - 42000,
            $params['path'] ?? '/',
            $params['domain'] ?? '',
            (bool) ($params['secure'] ?? false),
            (bool) ($params['httponly'] ?? true)
        );
    }
    if (session_status() === PHP_SESSION_ACTIVE) {
        session_destroy();
    }
}

/**
 * Ambil alamat IP klien secara aman.
 */
function get_client_ip() {
    $ip = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
    return filter_var($ip, FILTER_VALIDATE_IP) ? $ip : '0.0.0.0';
}

/**
 * Catat aktivitas keamanan penting ke storage/security.log (dilindungi .htaccess).
 */
function security_log_event($event_type, $detail = '') {
    try {
        if (!is_dir(SECURITY_STORAGE_DIR)) {
            @mkdir(SECURITY_STORAGE_DIR, 0750, true);
        }
        $log_file = SECURITY_STORAGE_DIR . 'security.log';
        $safe_type = preg_replace('/[^A-Z0-9_]/', '', strtoupper((string) $event_type));
        $safe_detail = str_replace(["\r", "\n"], ' ', substr(trim((string) $detail), 0, 240));
        $line = sprintf("[%s] [%s] [IP:%s] %s\n", date('Y-m-d H:i:s'), $safe_type, get_client_ip(), $safe_detail);
        @file_put_contents($log_file, $line, FILE_APPEND | LOCK_EX);
    } catch (Exception $e) {
        // Jangan gagalkan alur aplikasi bila folder log belum dapat ditulis
    }
}

/**
 * Pemeriksaan ringan terhadap pola serangan umum di query string / URI.
 */
function block_suspicious_request() {
    $query = $_SERVER['QUERY_STRING'] ?? '';
    $uri = $_SERVER['REQUEST_URI'] ?? '';
    $target = rawurldecode($query . ' ' . $uri);

    if (strpos($target, "\0") !== false) {
        security_log_event('NULL_BYTE_BLOCKED', 'Permintaan null-byte diblokir.');
        http_response_code(400);
        exit('Permintaan tidak valid.');
    }

    $patterns = [
        '/\.\.\//',
        '/<\s*script/i',
        '/union\s+(all\s+)?select/i',
        '/base64_encode\s*\(/i',
        '/GLOBALS\[|_REQUEST\[/i',
    ];

    foreach ($patterns as $pattern) {
        if (preg_match($pattern, $target)) {
            security_log_event('SUSPICIOUS_REQUEST_BLOCKED', 'Pola berbahaya terdeteksi pada URL.');
            http_response_code(403);
            exit('Akses ditolak demi keamanan sistem.');
        }
    }
}

/**
 * Hasilkan atau ambil token CSRF aktif untuk sesi saat ini.
 */
function csrf_token() {
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

/**
 * Render input tersembunyi token CSRF untuk semua formulir POST.
 */
function csrf_field() {
    return '<input type="hidden" name="csrf_token" value="' . htmlspecialchars(csrf_token(), ENT_QUOTES, 'UTF-8') . '">';
}

/**
 * Verifikasi token CSRF menggunakan perbandingan tahan timing-attack.
 */
function verify_csrf_token($token = null) {
    $submitted = $token ?? ($_POST['csrf_token'] ?? $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '');
    if (empty($_SESSION['csrf_token']) || !is_string($submitted) || $submitted === '') {
        return false;
    }
    return hash_equals($_SESSION['csrf_token'], $submitted);
}

/**
 * Verifikasi field honeypot anti-spam bot (harus selalu kosong).
 */
function verify_honeypot($field_name = 'website_url') {
    return empty($_POST[$field_name]);
}

/**
 * Simpan dan periksa batas percobaan (rate limit) berbasis file.
 */
function rate_limit_file($bucket_key) {
    if (!is_dir(SECURITY_STORAGE_DIR)) {
        @mkdir(SECURITY_STORAGE_DIR, 0750, true);
    }
    return SECURITY_STORAGE_DIR . 'rl_' . hash('sha256', (string) $bucket_key) . '.json';
}

function check_rate_limit($bucket_key, $max_attempts = MAX_LOGIN_ATTEMPTS, $window_seconds = LOGIN_LOCKOUT_SECONDS) {
    $file = rate_limit_file($bucket_key);
    $now = time();

    if (!file_exists($file)) {
        return ['blocked' => false, 'remaining_seconds' => 0, 'attempts' => 0];
    }

    $data = json_decode((string) @file_get_contents($file), true);
    if (!is_array($data)) {
        return ['blocked' => false, 'remaining_seconds' => 0, 'attempts' => 0];
    }

    $reset_at = (int) ($data['reset_at'] ?? 0);
    $attempts = (int) ($data['attempts'] ?? 0);

    if ($now >= $reset_at) {
        @unlink($file);
        return ['blocked' => false, 'remaining_seconds' => 0, 'attempts' => 0];
    }

    if ($attempts >= $max_attempts) {
        return ['blocked' => true, 'remaining_seconds' => max(1, $reset_at - $now), 'attempts' => $attempts];
    }

    return ['blocked' => false, 'remaining_seconds' => 0, 'attempts' => $attempts];
}

function record_rate_limit_hit($bucket_key, $window_seconds = LOGIN_LOCKOUT_SECONDS) {
    $file = rate_limit_file($bucket_key);
    $now = time();
    $attempts = 1;
    $reset_at = $now + $window_seconds;

    if (file_exists($file)) {
        $data = json_decode((string) @file_get_contents($file), true);
        if (is_array($data) && $now < (int) ($data['reset_at'] ?? 0)) {
            $attempts = (int) ($data['attempts'] ?? 0) + 1;
            $reset_at = (int) $data['reset_at'];
        }
    }

    @file_put_contents($file, json_encode(['attempts' => $attempts, 'reset_at' => $reset_at]), LOCK_EX);
}

function clear_rate_limit($bucket_key) {
    $file = rate_limit_file($bucket_key);
    if (file_exists($file)) {
        @unlink($file);
    }
}

/**
 * Validasi URL gambar/tautan agar aman dari skema javascript:/vbscript:/data:.
 */
function safe_url($url, $fallback = '') {
    $clean = trim((string) $url);
    if ($clean === '') {
        return $fallback;
    }
    if (preg_match('/^(assets|uploads)\/[a-zA-Z0-9._\/-]+$/', $clean) && strpos($clean, '..') === false) {
        return $clean;
    }
    if (filter_var($clean, FILTER_VALIDATE_URL)) {
        $scheme = strtolower((string) parse_url($clean, PHP_URL_SCHEME));
        if (in_array($scheme, ['http', 'https'], true)) {
            return $clean;
        }
    }
    return $fallback;
}

/**
 * Cegah CSV / Excel Formula Injection saat ekspor Spreadsheet.
 */
function sanitize_csv_cell($value) {
    $str = (string) $value;
    if ($str !== '' && in_array($str[0], ['=', '+', '-', '@', "\t", "\r"], true)) {
        return "'" . $str;
    }
    return $str;
}

/**
 * Validasi dan simpan file unggahan gambar secara ketat:
 * - Cek error upload & batas ukuran (default 2 MB)
 * - Tolak ekstensi ganda berbahaya (contoh: shell.php.jpg)
 * - Cek whitelist ekstensi & MIME asli menggunakan finfo_file
 * - Tolak file yang berisi tag skrip PHP/JavaScript di dalamnya
 * - Gunakan nama file acak & pastikan lokasi penyimpanan tetap di dalam folder uploads/
 */
function validate_and_store_upload($file_info, $target_dir, $prefix = 'media', $allowed_exts = ['jpg', 'jpeg', 'png', 'webp'], $max_bytes = 2097152) {
    if (!is_array($file_info) || ($file_info['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        return ['ok' => false, 'error' => 'File tidak valid atau gagal diunggah.'];
    }

    $size = (int) ($file_info['size'] ?? 0);
    if ($size <= 0 || $size > $max_bytes) {
        return ['ok' => false, 'error' => 'Ukuran file melebihi batas aman maksimal ' . round($max_bytes / 1048576, 1) . ' MB.'];
    }

    $orig_name = (string) ($file_info['name'] ?? '');
    if (preg_match('/\.(php|php5|php7|php8|phtml|phar|exe|sh|js|html?|htaccess)\./i', $orig_name)) {
        security_log_event('UPLOAD_BLOCKED', 'Ekstensi ganda berbahaya ditolak: ' . $orig_name);
        return ['ok' => false, 'error' => 'Nama file mengandung ekstensi ganda yang tidak diizinkan.'];
    }

    $ext = strtolower(pathinfo($orig_name, PATHINFO_EXTENSION));
    if (!in_array($ext, $allowed_exts, true)) {
        return ['ok' => false, 'error' => 'Format file tidak didukung. Gunakan: ' . strtoupper(implode(', ', $allowed_exts)) . '.'];
    }

    $tmp_path = (string) ($file_info['tmp_name'] ?? '');
    if (!is_uploaded_file($tmp_path)) {
        return ['ok' => false, 'error' => 'Sumber berkas unggahan tidak valid.'];
    }

    $mime_map = [
        'jpg'  => ['image/jpeg'],
        'jpeg' => ['image/jpeg'],
        'png'  => ['image/png'],
        'webp' => ['image/webp'],
        'gif'  => ['image/gif'],
        'svg'  => ['image/svg+xml', 'text/xml', 'application/xml'],
    ];

    if (class_exists('finfo')) {
        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $detected_mime = strtolower((string) $finfo->file($tmp_path));
        $expected_mimes = $mime_map[$ext] ?? [];
        if (!empty($expected_mimes) && !in_array($detected_mime, $expected_mimes, true)) {
            security_log_event('UPLOAD_MIME_MISMATCH', "Ext={$ext} MIME={$detected_mime}");
            return ['ok' => false, 'error' => 'Isi berkas tidak sesuai dengan format gambar yang diizinkan.'];
        }
    }

    // Periksa isi file terhadap tag skrip berbahaya (penting terutama untuk SVG/polyglot)
    $snippet = (string) @file_get_contents($tmp_path, false, null, 0, 65536);
    if (preg_match('/<\?(php|=)|<\s*script|onerror\s*=|onload\s*=/i', $snippet)) {
        security_log_event('UPLOAD_MALICIOUS_CONTENT', 'Konten skrip berbahaya terdeteksi dalam unggahan.');
        return ['ok' => false, 'error' => 'File ditolak karena terdeteksi mengandung kode skrip berbahaya.'];
    }

    if (!is_dir($target_dir) && !@mkdir($target_dir, 0755, true)) {
        return ['ok' => false, 'error' => 'Folder penyimpanan unggahan tidak dapat dibuat.'];
    }

    $real_base = realpath($target_dir);
    if ($real_base === false) {
        return ['ok' => false, 'error' => 'Direktori penyimpanan tidak valid.'];
    }

    $safe_prefix = preg_replace('/[^a-zA-Z0-9_-]/', '', $prefix) ?: 'media';
    $new_name = $safe_prefix . '_' . bin2hex(random_bytes(10)) . '.' . $ext;
    $destination = $real_base . DIRECTORY_SEPARATOR . $new_name;

    if (strpos($destination, $real_base . DIRECTORY_SEPARATOR) !== 0) {
        return ['ok' => false, 'error' => 'Lokasi penyimpanan berkas tidak diizinkan.'];
    }

    if (!move_uploaded_file($tmp_path, $destination)) {
        return ['ok' => false, 'error' => 'Gagal memindahkan file ke folder uploads.'];
    }

    @chmod($destination, 0644);
    return ['ok' => true, 'filename' => $new_name, 'path' => $destination];
}
