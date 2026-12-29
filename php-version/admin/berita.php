<?php
require_once __DIR__ . '/../config.php';
check_admin_login();

$msg = '';
$msg_type = 'success';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!verify_csrf_token()) {
        security_log_event('CSRF_BLOCKED', 'CSRF ditolak pada admin/berita.php');
        $msg = 'Token keamanan tidak valid. Muat ulang halaman lalu coba kembali.';
        $msg_type = 'error';
    } else {
        $action = $_POST['action'] ?? '';

        // Hapus Berita melalui POST + CSRF (mencegah serangan CSRF via tautan GET)
        if ($action === 'delete_news') {
            $del_id = (int) ($_POST['id'] ?? 0);
            if ($del_id > 0 && isset($pdo) && $pdo) {
                try {
                    $stmt = $pdo->prepare("DELETE FROM berita WHERE id = ?");
                    $stmt->execute([$del_id]);
                    security_log_event('NEWS_DELETED', "Berita ID={$del_id} dihapus oleh " . ($_SESSION['admin_user'] ?? 'admin'));
                    $msg = 'Berita berhasil dihapus.';
                } catch (Exception $e) {
                    $msg = 'Gagal menghapus berita.';
                    $msg_type = 'error';
                }
            }
        }

        // Tambah Berita Baru
        if ($action === 'add_news') {
            $title = sanitize($_POST['title'] ?? '');
            $category = sanitize($_POST['category'] ?? 'Kegiatan');
            $allowed_categories = ['Kegiatan', 'Prestasi', 'Akademik', 'Pengumuman', 'BKK'];
            if (!in_array($category, $allowed_categories, true)) {
                $category = 'Kegiatan';
            }
            $summary = sanitize($_POST['summary'] ?? '');
            $content = sanitize($_POST['content'] ?? '');
            $author = sanitize($_POST['author'] ?? 'Humas SMK YAPEK');
            $image = 'assets/images/logo-emblem.svg';
            $upload_error = '';

            if (isset($_FILES['image_file']) && ($_FILES['image_file']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
                $res = validate_and_store_upload(
                    $_FILES['image_file'],
                    __DIR__ . '/../uploads/berita/',
                    'news',
                    ['jpg', 'jpeg', 'png', 'webp'],
                    2097152
                );
                if ($res['ok']) {
                    $image = 'uploads/berita/' . $res['filename'];
                } else {
                    $upload_error = $res['error'];
                }
            } elseif (!empty($_POST['image_url'])) {
                $safe_img = safe_url($_POST['image_url'], '');
                if ($safe_img !== '') {
                    $image = $safe_img;
                } else {
                    $upload_error = 'URL gambar tidak valid. Gunakan https:// atau jalur folder uploads/.';
                }
            }

            if ($upload_error !== '') {
                $msg = $upload_error;
                $msg_type = 'error';
            } elseif ($title !== '' && isset($pdo) && $pdo) {
                $slug = strtolower(trim((string) preg_replace('/[^A-Za-z0-9-]+/', '-', $title))) . '-' . time();
                try {
                    $stmt = $pdo->prepare("INSERT INTO berita (title, slug, category, summary, content, image, author) VALUES (?, ?, ?, ?, ?, ?, ?)");
                    $stmt->execute([$title, $slug, $category, $summary, $content, $image, $author]);
                    security_log_event('NEWS_CREATED', "Berita baru diterbitkan oleh " . ($_SESSION['admin_user'] ?? 'admin'));
                    $msg = 'Berita baru berhasil diterbitkan!';
                } catch (Exception $e) {
                    $msg = 'Gagal menyimpan berita.';
                    $msg_type = 'error';
                }
            }
        }
    }
}

$all_news = [];
if (isset($pdo) && $pdo) {
    try {
        $stmt = $pdo->query("SELECT * FROM berita ORDER BY created_at DESC");
        $all_news = $stmt->fetchAll();
    } catch (Exception $e) {
        $all_news = [];
    }
}
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Kelola Berita - SMK YAPEK GOMBONG</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
    <style> body { font-family: 'Plus Jakarta Sans', sans-serif; } </style>
</head>
<body class="bg-slate-100 text-slate-800 antialiased min-h-screen">

    <header class="bg-[#0F4374] text-white py-3.5 px-4 sm:px-8 flex items-center justify-between shadow-md">
        <div class="flex items-center gap-3">
            <a href="index.php" class="text-amber-400 font-bold hover:underline">← Dashboard</a>
            <span class="text-slate-300">/</span>
            <span class="text-white font-bold">Kelola Berita & Artikel</span>
        </div>
        <div class="text-xs">
            <a href="logout.php" class="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold transition">Logout</a>
        </div>
    </header>

    <div class="max-w-7xl mx-auto p-4 sm:p-8 space-y-6">
        <?php if (!empty($msg)): ?>
            <div class="p-4 rounded-2xl border text-sm font-semibold <?= $msg_type === 'error' ? 'bg-rose-50 border-rose-300 text-rose-800' : 'bg-emerald-50 border-emerald-300 text-emerald-800' ?>">
                <?= htmlspecialchars($msg, ENT_QUOTES, 'UTF-8') ?>
            </div>
        <?php endif; ?>

        <div class="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
            <h2 class="text-lg font-bold text-slate-900 border-b pb-2">➕ Terbitkan Berita / Artikel Baru</h2>
            <form method="POST" action="berita.php" enctype="multipart/form-data" class="space-y-4">
                <?= csrf_field() ?>
                <input type="hidden" name="action" value="add_news">
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div class="sm:col-span-2">
                        <label class="block text-xs font-bold text-slate-700 mb-1">Judul Berita</label>
                        <input type="text" name="title" required maxlength="180" placeholder="Judul artikel atau pengumuman..." class="w-full px-4 py-2 rounded-xl border border-slate-300 text-sm">
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-slate-700 mb-1">Kategori</label>
                        <select name="category" class="w-full px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold">
                            <option value="Kegiatan">Kegiatan</option>
                            <option value="Prestasi">Prestasi</option>
                            <option value="Akademik">Akademik</option>
                            <option value="Pengumuman">Pengumuman</option>
                            <option value="BKK">BKK</option>
                        </select>
                    </div>
                </div>

                <div>
                    <label class="block text-xs font-bold text-slate-700 mb-1">Ringkasan Singkat (Lead)</label>
                    <textarea name="summary" rows="2" maxlength="400" placeholder="Ringkasan 1-2 kalimat untuk kartu berita..." class="w-full px-4 py-2 rounded-xl border border-slate-300 text-sm"></textarea>
                </div>

                <div>
                    <label class="block text-xs font-bold text-slate-700 mb-1">Isi Berita Lengkap</label>
                    <textarea name="content" rows="4" placeholder="Tuliskan isi berita lengkap di sini..." class="w-full px-4 py-2 rounded-xl border border-slate-300 text-sm"></textarea>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label class="block text-xs font-bold text-slate-700 mb-1">Foto Sampul (JPG, PNG, WebP maks. 2 MB)</label>
                        <input type="file" name="image_file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" class="text-xs text-slate-600 file:mr-4 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-[#0F4374] file:text-white">
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-slate-700 mb-1">Atau URL Gambar Eksternal (https://)</label>
                        <input type="text" name="image_url" placeholder="https://..." class="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs">
                    </div>
                </div>

                <button type="submit" class="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-sm shadow-md transition">
                    Tayangkan Berita
                </button>
            </form>
        </div>

        <div class="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
            <h2 class="text-lg font-bold text-slate-900 border-b pb-2">Daftar Berita Aktif (<?= count($all_news) ?> Artikel)</h2>
            <div class="overflow-x-auto">
                <table class="w-full text-left text-xs border-collapse">
                    <thead>
                        <tr class="bg-slate-50 text-slate-500 border-b">
                            <th class="p-3">Judul Berita</th>
                            <th class="p-3">Kategori</th>
                            <th class="p-3">Penulis</th>
                            <th class="p-3">Tanggal</th>
                            <th class="p-3">Views</th>
                            <th class="p-3 text-right">Aksi</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100">
                        <?php if (!empty($all_news)): ?>
                            <?php foreach ($all_news as $news): ?>
                            <tr>
                                <td class="p-3 font-semibold text-slate-900 max-w-xs truncate"><?= htmlspecialchars($news['title'], ENT_QUOTES, 'UTF-8') ?></td>
                                <td class="p-3"><span class="px-2 py-0.5 rounded bg-blue-50 text-[#0F4374] font-bold"><?= htmlspecialchars($news['category'], ENT_QUOTES, 'UTF-8') ?></span></td>
                                <td class="p-3 text-slate-600"><?= htmlspecialchars($news['author'], ENT_QUOTES, 'UTF-8') ?></td>
                                <td class="p-3 text-slate-500"><?= date('d/m/Y', strtotime($news['created_at'])) ?></td>
                                <td class="p-3 font-mono font-bold text-amber-600"><?= (int) $news['views'] ?></td>
                                <td class="p-3 text-right">
                                    <form method="POST" action="berita.php" class="inline" onsubmit="return confirm('Yakin ingin menghapus berita ini?')">
                                        <?= csrf_field() ?>
                                        <input type="hidden" name="action" value="delete_news">
                                        <input type="hidden" name="id" value="<?= (int) $news['id'] ?>">
                                        <button type="submit" class="px-2.5 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs">
                                            Hapus
                                        </button>
                                    </form>
                                </td>
                            </tr>
                            <?php endforeach; ?>
                        <?php else: ?>
                            <tr><td colspan="6" class="p-4 text-center text-slate-400">Belum ada berita yang diterbitkan.</td></tr>
                        <?php endif; ?>
                    </tbody>
                </table>
            </div>
        </div>
    </div>

</body>
</html>
