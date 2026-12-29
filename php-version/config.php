<?php
/**
 * ==============================================================================
 * KONFIGURASI DATABASE & SISTEM UTAMA - SMK YAPEK GOMBONG
 * ==============================================================================
 * File ini mengatur koneksi database PDO & MySQLi, sesi aman, proteksi siber,
 * serta fungsi bantu. Cocok untuk XAMPP, Laragon, cPanel Hosting, maupun VPS Linux.
 */

// Muat modul keamanan siber terpadu
require_once __DIR__ . '/security.php';

// Terapkan header keamanan HTTP & filter permintaan mencurigakan
apply_security_headers();
block_suspicious_request();

// Aktifkan sesi aman (HttpOnly, SameSite, Strict Mode, Idle Timeout)
start_secure_session();

// Mode lingkungan: gunakan 'production' di server live agar detail error tidak bocor
if (!defined('APP_ENV')) {
    define('APP_ENV', getenv('APP_ENV') ?: 'production');
}
if (APP_ENV === 'development') {
    error_reporting(E_ALL);
    ini_set('display_errors', '1');
} else {
    error_reporting(E_ALL);
    ini_set('display_errors', '0');
    ini_set('log_errors', '1');
}

// Pengaturan Zona Waktu
date_default_timezone_set('Asia/Jakarta');

// Parameter Koneksi Database (disarankan gunakan Environment Variable di server live)
define('DB_HOST', getenv('DB_HOST') ?: 'localhost');
define('DB_USER', getenv('DB_USER') ?: 'root');
define('DB_PASS', getenv('DB_PASS') !== false ? getenv('DB_PASS') : '');
define('DB_NAME', getenv('DB_NAME') ?: 'smk_yapek_db');
define('DB_PORT', (int) (getenv('DB_PORT') ?: 3306));

// Base URL Aplikasi (Sesuaikan dengan folder XAMPP htdocs Anda)
define('BASE_URL', getenv('APP_BASE_URL') ?: 'http://localhost/smk-yapek-gombong/');
define('UPLOAD_DIR', __DIR__ . '/uploads/');

// Inisialisasi Koneksi PDO (Prepared Statements wajib untuk cegah SQL Injection)
$pdo = null;
try {
    $pdo = new PDO(
        "mysql:host=" . DB_HOST . ";port=" . DB_PORT . ";dbname=" . DB_NAME . ";charset=utf8mb4",
        DB_USER,
        DB_PASS,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]
    );
} catch (PDOException $e) {
    security_log_event('DB_CONNECTION_ERROR', 'Koneksi PDO gagal.');
    $db_error = APP_ENV === 'development'
        ? "Gagal terhubung ke MySQL Database: " . $e->getMessage()
        : "Layanan database sementara tidak dapat diakses. Hubungi administrator.";
}

// Inisialisasi Koneksi MySQLi (Alternatif)
$mysqli = @new mysqli(DB_HOST, DB_USER, DB_PASS, DB_NAME, DB_PORT);
if ($mysqli->connect_error) {
    $mysqli_error = APP_ENV === 'development' ? $mysqli->connect_error : 'Koneksi MySQLi tidak tersedia.';
} else {
    $mysqli->set_charset("utf8mb4");
}

/**
 * Sanitasi output teks untuk mencegah XSS
 */
function sanitize($data) {
    return htmlspecialchars(trim((string) $data), ENT_QUOTES, 'UTF-8');
}

/**
 * Cek apakah admin sedang login & sesi masih valid
 */
function check_admin_login() {
    if (!isset($_SESSION['admin_logged_in']) || $_SESSION['admin_logged_in'] !== true) {
        header("Location: " . BASE_URL . "admin/login.php");
        exit;
    }
    $_SESSION['last_activity'] = time();
}

/**
 * Ambil Identitas Sekolah
 */
function get_school_identity($pdo) {
    if (!$pdo) {
        return [
            'name' => 'SMK YAPEK GOMBONG',
            'motto' => 'Mencetak Generasi Berkarakter, Kompeten & Siap Kerja',
            'npsn' => '20305142',
            'accreditation' => 'A (Unggul)',
            'address' => 'Jl. Yapek No. 1, Gombong, Kabupaten Kebumen, Jawa Tengah 54411',
            'phone' => '(0287) 471234',
            'email' => 'info@smkyapekgombong.sch.id',
            'logo' => 'assets/images/logo.png'
        ];
    }
    try {
        $stmt = $pdo->query("SELECT * FROM identitas_sekolah LIMIT 1");
        $res = $stmt->fetch();
        return $res ?: [];
    } catch (Exception $e) {
        return [];
    }
}
