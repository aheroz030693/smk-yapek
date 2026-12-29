/**
 * Skrip SQL Khusus MySQL / MariaDB / XAMPP phpMyAdmin
 * SMK YAPEK Gombong Portal & SIA System
 *
 * Sumber tunggal: /database_mysql_xampp.sql (30 Tabel + 7 SQL Views + 3 Triggers)
 */

import rawMysqlXamppSql from '../../database_mysql_xampp.sql?raw';

export const RAW_MYSQL_XAMPP_SQL = rawMysqlXamppSql;

/**
 * Trigger download of any text/PHP/SQL file
 */
export const downloadFileContent = (content: string, filename: string, mimeType = 'text/plain;charset=utf-8;') => {
  if (typeof window === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

/**
 * Trigger download of the MySQL/XAMPP database SQL file
 */
export const downloadMysqlXamppSqlFile = (filename = 'database_mysql_xampp.sql') => {
  downloadFileContent(RAW_MYSQL_XAMPP_SQL, filename, 'application/sql;charset=utf-8;');
};

export const RAW_PHP_KONEKSI = `<?php
/**
 * Konfigurasi Koneksi Database MySQL / XAMPP (100% Tanpa API)
 * SMK YAPEK Gombong Portal & Sistem Informasi
 * 
 * Pengaturan default XAMPP:
 * Host: localhost
 * User: root
 * Password: (kosong)
 * Port: 3306
 * Database: smk_yapek_db
 */

$db_host = 'localhost';
$db_port = '3306';
$db_name = 'smk_yapek_db';
$db_user = 'root';
$db_pass = ''; // Kosongkan untuk bawaan instalasi XAMPP baru

try {
    $dsn = "mysql:host={$db_host};port={$db_port};dbname={$db_name};charset=utf8mb4";
    $pdo = new PDO($dsn, $db_user, $db_pass, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ]);
} catch (PDOException $e) {
    echo "<h2>Gagal Terhubung ke MySQL XAMPP: " . htmlspecialchars($e->getMessage()) . "</h2>";
    echo "<p>Pastikan modul MySQL di XAMPP Control Panel telah di-Start dan database smk_yapek_db telah di-import di phpMyAdmin.</p>";
    exit;
}
?>`;

export const RAW_PHP_PPDB = `<?php
/**
 * FORM PENDAFTARAN PPDB ONLINE (PHP NATIVE + MYSQL - TANPA API)
 * SMK YAPEK GOMBONG
 */
require_once __DIR__ . '/koneksi.php';

$success = '';
$error = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $nisn = trim($_POST['nisn'] ?? '');
    $nama = trim($_POST['full_name'] ?? '');
    $jk = $_POST['gender'] ?? 'Laki-laki';
    $jurusan1 = $_POST['first_major'] ?? 'TKJ';
    $jurusan2 = $_POST['second_major'] ?? '';
    $asal_smp = trim($_POST['origin_school'] ?? '');
    $ortu = trim($_POST['parent_name'] ?? '');
    $hp = trim($_POST['parent_phone'] ?? '');

    if (empty($nisn) || empty($nama)) {
        $error = 'NISN dan Nama Lengkap wajib diisi!';
    } else {
        try {
            $id = 'PPDB-' . date('Ymd') . '-' . rand(1000, 9999);
            $stmt = $pdo->prepare("INSERT INTO ppdb_applicants (id, nisn, full_name, gender, origin_school, parent_name, parent_phone, first_major, second_major, status, registered_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Menunggu Verifikasi', ?)");
            $stmt->execute([$id, $nisn, $nama, $jk, $asal_smp, $ortu, $hp, $jurusan1, $jurusan2, date('d F Y')]);
            $success = "Pendaftaran calon siswa <strong>$nama</strong> berhasil disimpan ke MySQL!";
        } catch (PDOException $e) {
            $error = 'Gagal menyimpan: ' . $e->getMessage();
        }
    }
}
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>PPDB Online SMK YAPEK Gombong (MySQL Native)</title>
    <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-50 p-6">
    <div class="max-w-2xl mx-auto bg-white p-8 rounded-3xl border shadow-sm">
        <h1 class="text-2xl font-black text-[#0F4374] mb-2">Formulir PPDB Online</h1>
        <p class="text-xs text-slate-500 mb-6">Disimpan langsung ke database MySQL lokal tanpa API.</p>
        <?php if ($success): ?><div class="p-4 bg-emerald-100 text-emerald-800 rounded-xl mb-4 font-bold"><?= $success ?></div><?php endif; ?>
        <?php if ($error): ?><div class="p-4 bg-rose-100 text-rose-800 rounded-xl mb-4 font-bold"><?= $error ?></div><?php endif; ?>
        <form method="POST" class="space-y-4 text-xs">
            <div><label class="block font-bold mb-1">NISN *</label><input type="text" name="nisn" required class="w-full p-2.5 border rounded-xl"></div>
            <div><label class="block font-bold mb-1">Nama Lengkap *</label><input type="text" name="full_name" required class="w-full p-2.5 border rounded-xl"></div>
            <div><label class="block font-bold mb-1">Jenis Kelamin</label><select name="gender" class="w-full p-2.5 border rounded-xl"><option>Laki-laki</option><option>Perempuan</option></select></div>
            <div><label class="block font-bold mb-1">Pilihan Jurusan</label><select name="first_major" class="w-full p-2.5 border rounded-xl"><option value="TKJ">Teknik Komputer dan Jaringan</option><option value="AKL">Akuntansi dan Keuangan Lembaga</option><option value="OTKP">Otomatisasi Tata Kelola Perkantoran</option><option value="BDP">Bisnis Daring dan Pemasaran</option><option value="TKKR">Teknik Ketenagalistrikan</option><option value="TKR">Teknik Kendaraan Ringan</option></select></div>
            <div><label class="block font-bold mb-1">Asal SMP/MTs</label><input type="text" name="origin_school" class="w-full p-2.5 border rounded-xl"></div>
            <div><label class="block font-bold mb-1">Nama Orang Tua</label><input type="text" name="parent_name" class="w-full p-2.5 border rounded-xl"></div>
            <div><label class="block font-bold mb-1">No. WhatsApp Orang Tua</label><input type="tel" name="parent_phone" class="w-full p-2.5 border rounded-xl"></div>
            <button type="submit" class="w-full py-3 bg-[#0F4374] text-white rounded-xl font-bold">Kirim Pendaftaran ke MySQL</button>
        </form>
    </div>
</body>
</html>`;
