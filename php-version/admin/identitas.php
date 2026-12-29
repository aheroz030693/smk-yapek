<?php
require_once __DIR__ . '/../config.php';
check_admin_login();

$school = get_school_identity($pdo ?? null);
$msg = '';
$msg_type = 'success';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!verify_csrf_token()) {
        security_log_event('CSRF_BLOCKED', 'CSRF ditolak pada admin/identitas.php');
        $msg = 'Token keamanan tidak valid. Muat ulang halaman lalu coba kembali.';
        $msg_type = 'error';
    } else {
        $name = sanitize($_POST['name'] ?? '');
        $tagline = sanitize($_POST['tagline'] ?? '');
        $motto = sanitize($_POST['motto'] ?? '');
        $npsn = sanitize($_POST['npsn'] ?? '');
        $accreditation = sanitize($_POST['accreditation'] ?? '');
        $phone = sanitize($_POST['phone'] ?? '');
        $whatsapp = preg_replace('/[^0-9]/', '', (string) ($_POST['whatsapp'] ?? ''));
        $email = filter_var(trim((string) ($_POST['email'] ?? '')), FILTER_VALIDATE_EMAIL) ?: ($school['email'] ?? '');
        $address = sanitize($_POST['address'] ?? '');
        $vision = sanitize($_POST['vision'] ?? '');
        $logo_url = $school['logo'] ?? 'assets/images/logo.png';
        $upload_error = '';

        // Validasi ketat upload logo (MIME asli, ekstensi ganda, batas 2MB, anti-skrip)
        if (isset($_FILES['logo_file']) && ($_FILES['logo_file']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
            $res = validate_and_store_upload(
                $_FILES['logo_file'],
                __DIR__ . '/../uploads/logo/',
                'logo',
                ['png', 'jpg', 'jpeg', 'webp'],
                2097152
            );
            if ($res['ok']) {
                $logo_url = 'uploads/logo/' . $res['filename'];
            } else {
                $upload_error = $res['error'];
            }
        } elseif (!empty($_POST['logo_url'])) {
            $validated = safe_url($_POST['logo_url'], '');
            if ($validated !== '') {
                $logo_url = $validated;
            } else {
                $upload_error = 'URL logo tidak valid. Gunakan alamat https:// atau jalur folder uploads/.';
            }
        }

        if ($upload_error !== '') {
            $msg = $upload_error;
            $msg_type = 'error';
        } elseif (isset($pdo) && $pdo) {
            try {
                $stmt = $pdo->prepare("UPDATE identitas_sekolah SET name = ?, tagline = ?, motto = ?, npsn = ?, accreditation = ?, phone = ?, whatsapp = ?, email = ?, address = ?, vision = ?, logo = ? WHERE id = 1");
                $stmt->execute([$name, $tagline, $motto, $npsn, $accreditation, $phone, $whatsapp, $email, $address, $vision, $logo_url]);
                security_log_event('IDENTITY_UPDATED', 'Identitas sekolah diperbarui oleh ' . ($_SESSION['admin_user'] ?? 'admin'));
                $msg = 'Identitas sekolah dan logo berhasil diperbarui!';
                $school = get_school_identity($pdo);
            } catch (Exception $e) {
                $msg = 'Gagal menyimpan perubahan identitas sekolah.';
                $msg_type = 'error';
            }
        } else {
            $msg = 'Database belum terkoneksi. Pastikan MySQL aktif dan database.sql sudah diimpor.';
            $msg_type = 'error';
        }
    }
}
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Kelola Identitas & Logo - SMK YAPEK GOMBONG</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
    <style> body { font-family: 'Plus Jakarta Sans', sans-serif; } </style>
</head>
<body class="bg-slate-100 text-slate-800 antialiased min-h-screen">

    <header class="bg-[#0F4374] text-white py-3.5 px-4 sm:px-8 flex items-center justify-between shadow-md">
        <div class="flex items-center gap-3">
            <a href="index.php" class="text-amber-400 font-bold hover:underline">← Dashboard</a>
            <span class="text-slate-300">/</span>
            <span class="text-white font-bold">Identitas Sekolah & Logo</span>
        </div>
        <div class="text-xs">
            <a href="logout.php" class="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold transition">Logout</a>
        </div>
    </header>

    <div class="max-w-4xl mx-auto p-4 sm:p-8 space-y-6">
        <?php if (!empty($msg)): ?>
            <div class="p-4 rounded-2xl border text-sm font-semibold <?= $msg_type === 'error' ? 'bg-rose-50 border-rose-300 text-rose-800' : 'bg-emerald-50 border-emerald-300 text-emerald-800' ?>">
                <?= htmlspecialchars($msg, ENT_QUOTES, 'UTF-8') ?>
            </div>
        <?php endif; ?>

        <div class="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
            <div class="border-b pb-4">
                <h1 class="text-2xl font-black text-slate-900">Kelola Identitas & Logo Sekolah</h1>
                <p class="text-xs text-slate-500">Dilindungi token CSRF, validasi MIME gambar asli, dan penyaringan URL aman.</p>
            </div>

            <form method="POST" action="identitas.php" enctype="multipart/form-data" class="space-y-6">
                <?= csrf_field() ?>
                <div class="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
                    <label class="block text-xs font-bold text-slate-800 uppercase tracking-wider">Logo Sekolah (Tampil di Beranda & Navbar)</label>
                    <div class="flex flex-col sm:flex-row items-center gap-6">
                        <div class="w-24 h-24 rounded-2xl bg-white border border-slate-300 p-2 flex items-center justify-center shadow-inner overflow-hidden">
                            <img src="../<?= htmlspecialchars(safe_url($school['logo'] ?? 'assets/images/logo.png', 'assets/images/logo.png'), ENT_QUOTES, 'UTF-8') ?>" alt="Logo Preview" class="w-full h-full object-contain">
                        </div>
                        <div class="space-y-2 flex-1">
                            <div>
                                <label class="block text-xs text-slate-600 font-semibold mb-1">Pilih File Logo Baru (PNG, JPG, WebP maks. 2 MB):</label>
                                <input type="file" name="logo_file" accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp" class="text-xs text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#0F4374] file:text-white hover:file:bg-blue-900">
                            </div>
                            <div class="pt-1">
                                <label class="block text-[11px] text-slate-500">Atau masukkan URL gambar logo (https://):</label>
                                <input type="text" name="logo_url" value="<?= htmlspecialchars($school['logo'] ?? '', ENT_QUOTES, 'UTF-8') ?>" placeholder="https://domain.com/logo.png" class="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs">
                            </div>
                        </div>
                    </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label class="block text-xs font-bold text-slate-700 mb-1">Nama Resmi Sekolah</label>
                        <input type="text" name="name" value="<?= htmlspecialchars($school['name'] ?? 'SMK YAPEK GOMBONG', ENT_QUOTES, 'UTF-8') ?>" required class="w-full px-4 py-2 rounded-xl border border-slate-300 text-sm">
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-slate-700 mb-1">NPSN</label>
                        <input type="text" name="npsn" value="<?= htmlspecialchars($school['npsn'] ?? '20305142', ENT_QUOTES, 'UTF-8') ?>" required class="w-full px-4 py-2 rounded-xl border border-slate-300 text-sm">
                    </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label class="block text-xs font-bold text-slate-700 mb-1">Akreditasi</label>
                        <input type="text" name="accreditation" value="<?= htmlspecialchars($school['accreditation'] ?? 'A (Unggul)', ENT_QUOTES, 'UTF-8') ?>" class="w-full px-4 py-2 rounded-xl border border-slate-300 text-sm">
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-slate-700 mb-1">Nomor WhatsApp Resmi</label>
                        <input type="text" name="whatsapp" value="<?= htmlspecialchars($school['whatsapp'] ?? '6281234567890', ENT_QUOTES, 'UTF-8') ?>" class="w-full px-4 py-2 rounded-xl border border-slate-300 text-sm">
                    </div>
                </div>

                <div>
                    <label class="block text-xs font-bold text-slate-700 mb-1">Motto Sekolah</label>
                    <input type="text" name="motto" value="<?= htmlspecialchars($school['motto'] ?? '', ENT_QUOTES, 'UTF-8') ?>" class="w-full px-4 py-2 rounded-xl border border-slate-300 text-sm">
                </div>

                <div>
                    <label class="block text-xs font-bold text-slate-700 mb-1">Alamat Lengkap</label>
                    <textarea name="address" rows="2" class="w-full px-4 py-2 rounded-xl border border-slate-300 text-sm"><?= htmlspecialchars($school['address'] ?? '', ENT_QUOTES, 'UTF-8') ?></textarea>
                </div>

                <div>
                    <label class="block text-xs font-bold text-slate-700 mb-1">Visi Sekolah</label>
                    <textarea name="vision" rows="3" class="w-full px-4 py-2 rounded-xl border border-slate-300 text-sm"><?= htmlspecialchars($school['vision'] ?? '', ENT_QUOTES, 'UTF-8') ?></textarea>
                </div>

                <button type="submit" class="px-6 py-3 rounded-xl bg-[#0F4374] hover:bg-blue-900 text-white font-bold text-sm shadow-md transition">
                    Simpan Perubahan Identitas &amp; Logo
                </button>
            </form>
        </div>
    </div>

</body>
</html>
