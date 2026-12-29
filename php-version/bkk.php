<?php
require_once __DIR__ . '/config.php';
$school = get_school_identity($pdo ?? null);

$jobs = [];
if (isset($pdo)) {
    try {
        $stmt = $pdo->query("SELECT * FROM lowongan_bkk WHERE status = 'Dibuka' ORDER BY created_at DESC");
        $jobs = $stmt->fetchAll();
    } catch (Exception $e) {
        $jobs = [];
    }
}
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Bursa Kerja Khusus (BKK) - <?= htmlspecialchars($school['name'] ?? 'SMK YAPEK GOMBONG') ?></title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&display=swap" rel="stylesheet">
    <style> body { font-family: 'Plus Jakarta Sans', sans-serif; } </style>
</head>
<body class="bg-slate-50 text-slate-900 antialiased">

    <header class="bg-white border-b border-slate-200 py-4 px-4 sm:px-6 shadow-sm sticky top-0 z-30">
        <div class="max-w-7xl mx-auto flex items-center justify-between">
            <a href="index.php" class="flex items-center gap-3">
                <span class="text-xl font-black text-[#0F4374]">← <?= htmlspecialchars($school['name'] ?? 'SMK YAPEK GOMBONG') ?></span>
            </a>
            <div class="flex items-center gap-4 text-xs font-bold">
                <a href="index.php" class="text-slate-600 hover:text-[#0F4374]">Beranda</a>
                <a href="ppdb.php" class="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950">Daftar PPDB</a>
            </div>
        </div>
    </header>

    <div class="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-8">
        <div class="p-8 rounded-3xl bg-gradient-to-r from-emerald-800 to-teal-700 text-white space-y-2 shadow-lg">
            <span class="px-3 py-1 rounded-full text-xs font-bold bg-amber-400 text-slate-950 uppercase">Penyaluran Kerja</span>
            <h1 class="text-2xl sm:text-4xl font-black">Bursa Kerja Khusus (BKK) YAPEK</h1>
            <p class="text-sm text-emerald-100">Unit resmi penghubung alumni SMK YAPEK Gombong langsung ke 65+ mitra industri terpercaya di Indonesia.</p>
        </div>

        <div class="space-y-4">
            <h2 class="text-xl font-bold text-slate-900">Lowongan Kerja & Campus Hiring Terbuka</h2>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
                <?php if (!empty($jobs)): ?>
                    <?php foreach ($jobs as $job): ?>
                    <div class="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between space-y-4 hover:border-emerald-500 transition">
                        <div class="space-y-2">
                            <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                <?= htmlspecialchars($job['job_type']) ?>
                            </span>
                            <h3 class="font-bold text-base text-slate-900"><?= htmlspecialchars($job['title']) ?></h3>
                            <div class="text-xs font-semibold text-[#0F4374]"><?= htmlspecialchars($job['company']) ?></div>
                            <div class="text-xs text-slate-500">📍 <?= htmlspecialchars($job['location']) ?></div>
                            <p class="text-xs text-slate-600 leading-relaxed pt-1"><?= htmlspecialchars($job['requirements']) ?></p>
                        </div>
                        <div class="pt-4 border-t border-slate-100 flex items-center justify-between">
                            <div class="text-xs font-bold text-emerald-700"><?= htmlspecialchars($job['salary_range']) ?></div>
                            <a href="https://wa.me/<?= htmlspecialchars($school['whatsapp'] ?? '6281234567890') ?>?text=Halo%20Admin%20BKK%20SMK%20YAPEK,%20saya%20tertarik%20melamar%20posisi%20<?= urlencode($job['title']) ?>" target="_blank" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition">
                                Lamar via BKK
                            </a>
                        </div>
                    </div>
                    <?php endforeach; ?>
                <?php else: ?>
                    <div class="col-span-3 p-6 text-center text-slate-500 bg-white rounded-2xl border border-slate-200">
                        Belum ada lowongan baru saat ini. Silakan pantau berkala atau hubungi tim BKK.
                    </div>
                <?php endif; ?>
            </div>
        </div>
    </div>

</body>
</html>
