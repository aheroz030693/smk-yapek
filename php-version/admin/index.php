<?php
require_once __DIR__ . '/../config.php';
check_admin_login();

$school = get_school_identity($pdo ?? null);

$count_berita = 0;
$count_ppdb = 0;
$count_bkk = 0;
$recent_applicants = [];

if (isset($pdo)) {
    try {
        $count_berita = $pdo->query("SELECT COUNT(*) FROM berita")->fetchColumn();
        $count_ppdb = $pdo->query("SELECT COUNT(*) FROM pendaftar_ppdb")->fetchColumn();
        $count_bkk = $pdo->query("SELECT COUNT(*) FROM lowongan_bkk")->fetchColumn();

        $stmt = $pdo->query("SELECT * FROM pendaftar_ppdb ORDER BY created_at DESC LIMIT 5");
        $recent_applicants = $stmt->fetchAll();
    } catch (Exception $e) {
        // Fallback
    }
}
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Dashboard Admin - <?= htmlspecialchars($school['name'] ?? 'SMK YAPEK GOMBONG') ?></title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&display=swap" rel="stylesheet">
    <style> body { font-family: 'Plus Jakarta Sans', sans-serif; } </style>
</head>
<body class="bg-slate-100 text-slate-800 antialiased flex flex-col min-h-screen">

    <!-- Top Admin Header -->
    <header class="bg-[#0F4374] text-white py-3.5 px-4 sm:px-8 flex items-center justify-between shadow-md">
        <div class="flex items-center gap-3">
            <span class="text-lg font-black text-amber-400">⚡ SMK YAPEK CMS</span>
            <span class="text-xs bg-blue-900/80 px-2.5 py-0.5 rounded-full text-blue-200">Panel PHP Native</span>
        </div>
        <div class="flex items-center gap-4 text-xs">
            <span>Halo, <strong><?= htmlspecialchars($_SESSION['admin_name'] ?? 'Administrator') ?></strong> (<?= htmlspecialchars($_SESSION['admin_role'] ?? 'Super Admin') ?>)</span>
            <a href="../index.php" target="_blank" class="text-blue-200 hover:text-white font-semibold">Lihat Web ↗</a>
            <a href="logout.php" class="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold transition">Logout</a>
        </div>
    </header>

    <div class="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <!-- Sidebar Navigation -->
        <aside class="lg:col-span-3 space-y-2">
            <nav class="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-1 text-sm font-semibold">
                <a href="index.php" class="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-blue-50 text-[#0F4374] font-bold">
                    <span>📊 Ringkasan Dashboard</span>
                </a>
                <a href="identitas.php" class="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-slate-600 hover:bg-slate-50 transition">
                    <span>🏫 Identitas & Logo Sekolah</span>
                </a>
                <a href="ppdb.php" class="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-slate-600 hover:bg-slate-50 transition">
                    <span>📝 Kelola Pendaftar PPDB</span>
                </a>
                <a href="berita.php" class="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-slate-600 hover:bg-slate-50 transition">
                    <span>📰 Kelola Berita & Artikel</span>
                </a>
                <a href="presensi.php" class="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-slate-600 hover:bg-slate-50 transition">
                    <span>📷 Rekap Presensi Kelas &amp; Siswa</span>
                </a>
            </nav>

            <div class="bg-blue-900 text-white p-5 rounded-2xl shadow-sm text-xs space-y-2">
                <div class="font-bold text-amber-400">💡 Informasi Server PHP</div>
                <p>PHP Versi: <strong><?= phpversion() ?></strong></p>
                <p>Database: <strong><?= defined('DB_NAME') ? DB_NAME : 'smk_yapek_db' ?></strong></p>
                <p>Driver: <strong>PDO MySQL</strong></p>
            </div>
        </aside>

        <!-- Main Dashboard Content -->
        <main class="lg:col-span-9 space-y-6">
            <div class="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
                <div>
                    <h1 class="text-2xl font-black text-slate-900">Dashboard Utama</h1>
                    <p class="text-xs text-slate-500">Kelola seluruh konten website dan penerimaan peserta didik baru dari satu tempat.</p>
                </div>
                <div class="flex items-center gap-2">
                    <a href="identitas.php" class="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs transition">
                        Ganti Logo / Profil
                    </a>
                </div>
            </div>

            <!-- Stats Counters -->
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-5">
                <div class="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-2">
                    <span class="text-xs font-bold text-slate-400 uppercase">Pendaftar PPDB</span>
                    <div class="text-3xl font-black text-[#0F4374]"><?= $count_ppdb ?></div>
                    <p class="text-[11px] text-slate-500">Total formulir masuk</p>
                </div>
                <div class="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-2">
                    <span class="text-xs font-bold text-slate-400 uppercase">Berita & Informasi</span>
                    <div class="text-3xl font-black text-amber-600"><?= $count_berita ?></div>
                    <p class="text-[11px] text-slate-500">Artikel aktif ditayangkan</p>
                </div>
                <div class="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-2">
                    <span class="text-xs font-bold text-slate-400 uppercase">Lowongan BKK</span>
                    <div class="text-3xl font-black text-emerald-600"><?= $count_bkk ?></div>
                    <p class="text-[11px] text-slate-500">Campus hiring aktif</p>
                </div>
            </div>

            <!-- Recent PPDB Applicants Table -->
            <div class="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                <div class="flex items-center justify-between">
                    <h2 class="text-base font-bold text-slate-900">5 Pendaftar PPDB Terbaru</h2>
                    <a href="ppdb.php" class="text-xs font-bold text-[#0F4374] hover:underline">Lihat Semua Data →</a>
                </div>

                <div class="overflow-x-auto">
                    <table class="w-full text-left text-xs border-collapse">
                        <thead>
                            <tr class="bg-slate-50 text-slate-500 border-b">
                                <th class="p-3">No. Registrasi</th>
                                <th class="p-3">Nama Lengkap</th>
                                <th class="p-3">Asal Sekolah</th>
                                <th class="p-3">Jurusan</th>
                                <th class="p-3">Status</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100">
                            <?php if (!empty($recent_applicants)): ?>
                                <?php foreach ($recent_applicants as $app): ?>
                                <tr>
                                    <td class="p-3 font-mono font-bold text-[#0F4374]"><?= htmlspecialchars($app['registration_number']) ?></td>
                                    <td class="p-3 font-semibold text-slate-800"><?= htmlspecialchars($app['full_name']) ?></td>
                                    <td class="p-3 text-slate-600"><?= htmlspecialchars($app['origin_school']) ?></td>
                                    <td class="p-3 text-slate-600"><?= htmlspecialchars($app['chosen_major']) ?></td>
                                    <td class="p-3">
                                        <span class="px-2 py-0.5 rounded text-[10px] font-bold <?= $app['status'] === 'Diterima' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800' ?>">
                                            <?= htmlspecialchars($app['status']) ?>
                                        </span>
                                    </td>
                                </tr>
                                <?php endforeach; ?>
                            <?php else: ?>
                                <tr>
                                    <td colspan="5" class="p-4 text-center text-slate-400">Belum ada data pendaftar baru.</td>
                                </tr>
                            <?php endif; ?>
                        </tbody>
                    </table>
                </div>
            </div>
        </main>
    </div>

</body>
</html>
