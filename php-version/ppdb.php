<?php
require_once __DIR__ . '/config.php';

$school = get_school_identity($pdo ?? null);
$success_msg = '';
$error_msg = '';
$check_result = null;
$client_ip = get_client_ip();

// Handle Form Pendaftaran PPDB Baru (CSRF + Honeypot + Rate Limit + Prepared Statement)
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['action']) && $_POST['action'] === 'register') {
    $rate_key = 'ppdb_reg_' . $client_ip;
    $limit = check_rate_limit($rate_key, 10, 600);

    if (!verify_csrf_token()) {
        $error_msg = 'Sesi formulir kedaluwarsa. Muat ulang halaman lalu kirim kembali.';
    } elseif (!verify_honeypot()) {
        security_log_event('BOT_PPDB_BLOCKED', 'Pengiriman bot terdeteksi pada formulir PPDB.');
        $error_msg = 'Pengiriman tidak dapat diproses.';
    } elseif ($limit['blocked']) {
        $error_msg = 'Batas pengiriman formulir tercapai. Silakan tunggu beberapa menit sebelum mencoba lagi.';
    } else {
        $full_name = sanitize($_POST['full_name'] ?? '');
        $nisn = preg_replace('/[^0-9]/', '', (string) ($_POST['nisn'] ?? ''));
        $gender = ($_POST['gender'] ?? 'Laki-laki') === 'Perempuan' ? 'Perempuan' : 'Laki-laki';
        $origin_school = sanitize($_POST['origin_school'] ?? '');
        $chosen_major = sanitize($_POST['chosen_major'] ?? '');
        $second_major = sanitize($_POST['second_major'] ?? '');
        $parent_name = sanitize($_POST['parent_name'] ?? '');
        $parent_phone = preg_replace('/[^0-9+]/', '', (string) ($_POST['parent_phone'] ?? ''));
        $email = filter_var(trim((string) ($_POST['email'] ?? '')), FILTER_VALIDATE_EMAIL) ?: '';
        $address = sanitize($_POST['address'] ?? '');
        $average_score = max(0, min(100, (float) ($_POST['average_score'] ?? 0)));

        if ($full_name === '' || strlen($nisn) < 8 || $origin_school === '' || $chosen_major === '' || $parent_phone === '') {
            $error_msg = 'Mohon lengkapi semua kolom wajib (*) dengan format yang benar.';
        } else {
            record_rate_limit_hit($rate_key, 600);
            $reg_number = 'PPDB' . date('Y') . '-' . str_pad((string) random_int(100, 9999), 4, '0', STR_PAD_LEFT);
            if (isset($pdo) && $pdo) {
                try {
                    $stmt = $pdo->prepare("INSERT INTO pendaftar_ppdb (registration_number, full_name, nisn, gender, origin_school, chosen_major, second_major, parent_name, parent_phone, email, address, average_score, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending')");
                    $stmt->execute([$reg_number, $full_name, $nisn, $gender, $origin_school, $chosen_major, $second_major, $parent_name, $parent_phone, $email, $address, $average_score]);
                    $success_msg = "Selamat! Pendaftaran berhasil dikirim. Nomor Registrasi Anda: $reg_number. Simpan nomor ini untuk cek status kelulusan.";
                } catch (Exception $e) {
                    $error_msg = 'Gagal menyimpan pendaftaran. Silakan coba beberapa saat lagi.';
                }
            } else {
                $success_msg = "Simulasi pendaftaran berhasil (Database belum terkoneksi). Nomor: $reg_number";
            }
        }
    }
}

// Handle Cek Status PPDB (CSRF + Rate Limit + Prepared Statement)
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['action']) && $_POST['action'] === 'check_status') {
    $check_limit = check_rate_limit('ppdb_check_' . $client_ip, 20, 300);
    if (!verify_csrf_token()) {
        $error_msg = 'Sesi formulir kedaluwarsa. Muat ulang halaman lalu coba kembali.';
    } elseif ($check_limit['blocked']) {
        $error_msg = 'Terlalu banyak pencarian status. Tunggu beberapa menit sebelum mencoba lagi.';
    } else {
        $search_query = trim((string) ($_POST['search_query'] ?? ''));
        record_rate_limit_hit('ppdb_check_' . $client_ip, 300);
        if ($search_query !== '' && isset($pdo) && $pdo) {
            try {
                $stmt = $pdo->prepare("SELECT registration_number, full_name, chosen_major, status FROM pendaftar_ppdb WHERE registration_number = ? OR nisn = ? LIMIT 1");
                $stmt->execute([$search_query, $search_query]);
                $check_result = $stmt->fetch();
                if (!$check_result) {
                    $error_msg = 'Data pendaftar dengan nomor registrasi atau NISN tersebut tidak ditemukan.';
                }
            } catch (Exception $e) {
                $error_msg = 'Gagal mencari data pendaftar.';
            }
        }
    }
}
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Pendaftaran PPDB 2026/2027 - <?= htmlspecialchars($school['name'] ?? 'SMK YAPEK GOMBONG', ENT_QUOTES, 'UTF-8') ?></title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
    <style> body { font-family: 'Plus Jakarta Sans', sans-serif; } </style>
</head>
<body class="bg-slate-50 text-slate-900 antialiased">

    <header class="bg-white border-b border-slate-200 py-4 px-4 sm:px-6 shadow-sm">
        <div class="max-w-7xl mx-auto flex items-center justify-between">
            <a href="index.php" class="flex items-center gap-3">
                <span class="text-xl font-black text-[#0F4374]">← <?= htmlspecialchars($school['name'] ?? 'SMK YAPEK GOMBONG', ENT_QUOTES, 'UTF-8') ?></span>
            </a>
            <a href="index.php" class="text-xs font-bold text-slate-600 hover:text-[#0F4374]">Kembali ke Beranda</a>
        </div>
    </header>

    <div class="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div class="p-8 rounded-3xl bg-gradient-to-r from-[#0F4374] to-[#1c5f9e] text-white space-y-2 shadow-lg">
            <span class="px-3 py-1 rounded-full text-xs font-bold bg-amber-400 text-slate-950 uppercase">Formulir Resmi</span>
            <h1 class="text-2xl sm:text-4xl font-black">PPDB Online Tahun Ajaran 2026/2027</h1>
            <p class="text-sm text-blue-100">Daftarkan diri Anda secara mandiri dari rumah. Dilindungi validasi data dan filter anti-spam otomatis.</p>
        </div>

        <?php if (!empty($success_msg)): ?>
            <div class="p-5 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-sm shadow-sm font-semibold">
                <?= htmlspecialchars($success_msg, ENT_QUOTES, 'UTF-8') ?>
            </div>
        <?php endif; ?>

        <?php if (!empty($error_msg)): ?>
            <div class="p-5 rounded-2xl bg-rose-50 border border-rose-300 text-rose-800 text-sm shadow-sm font-semibold">
                <?= htmlspecialchars($error_msg, ENT_QUOTES, 'UTF-8') ?>
            </div>
        <?php endif; ?>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div class="lg:col-span-8 bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
                <h2 class="text-xl font-bold text-slate-900 border-b pb-3">Isi Formulir Calon Siswa Baru</h2>
                <form method="POST" action="ppdb.php" class="space-y-4">
                    <?= csrf_field() ?>
                    <input type="hidden" name="action" value="register">
                    <div style="position:absolute;left:-9999px;" aria-hidden="true">
                        <input type="text" name="website_url" tabindex="-1" autocomplete="off">
                    </div>

                    <div>
                        <label class="block text-xs font-bold text-slate-700 mb-1">Nama Lengkap Siswa *</label>
                        <input type="text" name="full_name" required maxlength="120" placeholder="Contoh: Muhammad Rizki" class="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-[#0F4374] focus:outline-none">
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label class="block text-xs font-bold text-slate-700 mb-1">NISN (10 Digit) *</label>
                            <input type="text" name="nisn" required placeholder="0081234567" maxlength="10" pattern="[0-9]{8,10}" class="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-[#0F4374] focus:outline-none">
                        </div>
                        <div>
                            <label class="block text-xs font-bold text-slate-700 mb-1">Jenis Kelamin *</label>
                            <select name="gender" class="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-[#0F4374] focus:outline-none">
                                <option value="Laki-laki">Laki-laki</option>
                                <option value="Perempuan">Perempuan</option>
                            </select>
                        </div>
                    </div>

                    <div>
                        <label class="block text-xs font-bold text-slate-700 mb-1">Asal Sekolah (SMP/MTs) *</label>
                        <input type="text" name="origin_school" required maxlength="120" placeholder="Contoh: SMP Negeri 1 Gombong" class="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-[#0F4374] focus:outline-none">
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label class="block text-xs font-bold text-slate-700 mb-1">Pilihan Jurusan Utama *</label>
                            <select name="chosen_major" required class="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-[#0F4374] focus:ring-2 focus:ring-[#0F4374] focus:outline-none">
                                <option value="Teknik Jaringan Komputer & Telekomunikasi (TJKT)">1. Teknik Komputer &amp; Jaringan (TJKT)</option>
                                <option value="Akuntansi & Keuangan Lembaga (AKL)">2. Akuntansi &amp; Keuangan (AKL)</option>
                                <option value="Pemasaran & Bisnis Ritel (PM)">3. Pemasaran &amp; Bisnis Ritel (PM)</option>
                                <option value="Manajemen Perkantoran (MPLB)">4. Manajemen Perkantoran (MPLB)</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-xs font-bold text-slate-700 mb-1">Nilai Rata-rata Rapor (Sem 1-5)</label>
                            <input type="number" step="0.01" min="0" max="100" name="average_score" placeholder="Contoh: 85.50" class="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-[#0F4374] focus:outline-none">
                        </div>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label class="block text-xs font-bold text-slate-700 mb-1">Nama Orang Tua / Wali *</label>
                            <input type="text" name="parent_name" required maxlength="120" placeholder="Nama Ayah / Ibu" class="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-[#0F4374] focus:outline-none">
                        </div>
                        <div>
                            <label class="block text-xs font-bold text-slate-700 mb-1">Nomor WhatsApp Aktif *</label>
                            <input type="text" name="parent_phone" required maxlength="16" placeholder="081234567890" class="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-[#0F4374] focus:outline-none">
                        </div>
                    </div>

                    <div>
                        <label class="block text-xs font-bold text-slate-700 mb-1">Alamat Tempat Tinggal Lengkap *</label>
                        <textarea name="address" required rows="3" maxlength="350" placeholder="RT/RW, Desa/Kelurahan, Kecamatan, Kabupaten" class="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-[#0F4374] focus:outline-none"></textarea>
                    </div>

                    <button type="submit" class="w-full py-3.5 rounded-xl bg-[#0F4374] hover:bg-blue-900 text-white font-bold text-sm shadow-md transition">
                        Kirim Pendaftaran PPDB 2026/2027
                    </button>
                </form>
            </div>

            <div class="lg:col-span-4 space-y-6">
                <div class="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                    <h3 class="text-base font-bold text-slate-900 border-b pb-2">🔍 Cek Status Kelulusan</h3>
                    <p class="text-xs text-slate-500">Masukkan No. Registrasi atau NISN yang didaftarkan.</p>
                    <form method="POST" action="ppdb.php" class="space-y-3">
                        <?= csrf_field() ?>
                        <input type="hidden" name="action" value="check_status">
                        <input type="text" name="search_query" required maxlength="32" placeholder="PPDB2026-XXXX atau NISN" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none">
                        <button type="submit" class="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs shadow-sm transition">
                            Cek Hasil Seleksi
                        </button>
                    </form>

                    <?php if ($check_result): ?>
                        <div class="p-4 rounded-2xl bg-blue-50 border border-blue-200 space-y-2 mt-4 text-xs">
                            <div class="font-bold text-slate-900"><?= htmlspecialchars($check_result['full_name'], ENT_QUOTES, 'UTF-8') ?></div>
                            <div class="text-slate-600">No. Reg: <strong><?= htmlspecialchars($check_result['registration_number'], ENT_QUOTES, 'UTF-8') ?></strong></div>
                            <div class="text-slate-600">Jurusan: <strong><?= htmlspecialchars($check_result['chosen_major'], ENT_QUOTES, 'UTF-8') ?></strong></div>
                            <div class="pt-2">
                                <span class="px-3 py-1 rounded-full text-xs font-bold <?= $check_result['status'] === 'Diterima' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800' ?>">
                                    Status: <?= htmlspecialchars($check_result['status'], ENT_QUOTES, 'UTF-8') ?>
                                </span>
                            </div>
                        </div>
                    <?php endif; ?>
                </div>

                <div class="bg-amber-50 p-6 rounded-3xl border border-amber-200 space-y-2 text-xs text-amber-900">
                    <div class="font-bold text-sm">Butuh Bantuan Panitia?</div>
                    <p>Hubungi WhatsApp Panitia PPDB SMK YAPEK Gombong untuk panduan atau verifikasi berkas:</p>
                    <a href="https://wa.me/<?= preg_replace('/[^0-9]/', '', (string) ($school['whatsapp'] ?? '6281234567890')) ?>" target="_blank" rel="noopener noreferrer" class="inline-block font-bold text-emerald-700 hover:underline pt-1">
                        💬 Chat WhatsApp Panitia PPDB
                    </a>
                </div>
            </div>
        </div>
    </div>

</body>
</html>
