<?php
require_once __DIR__ . '/config.php';

$school = get_school_identity($pdo ?? null);

// Ambil Berita Terbaru
$news_items = [];
if (isset($pdo)) {
    try {
        $stmt = $pdo->query("SELECT * FROM berita ORDER BY created_at DESC LIMIT 4");
        $news_items = $stmt->fetchAll();
    } catch (Exception $e) {
        $news_items = [];
    }
}

// Ambil Jurusan
$majors = [];
if (isset($pdo)) {
    try {
        $stmt = $pdo->query("SELECT * FROM jurusan ORDER BY id ASC");
        $majors = $stmt->fetchAll();
    } catch (Exception $e) {
        $majors = [];
    }
}
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title><?= htmlspecialchars($school['name'] ?? 'SMK YAPEK GOMBONG') ?> - Portal Resmi</title>
    <link rel="icon" type="image/png" href="assets/images/logo.png">
    <!-- Tailwind CSS CDN untuk kemudahan instan di XAMPP -->
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&display=swap" rel="stylesheet">
    <style>
        body { font-family: 'Plus Jakarta Sans', sans-serif; }
    </style>
</head>
<body class="bg-slate-50 text-slate-900 antialiased selection:bg-amber-500 selection:text-white">

    <!-- Top Bar -->
    <div class="bg-[#0F4374] text-white text-xs py-2 px-4 border-b border-blue-900">
        <div class="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-4">
                <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-bold">
                    Akreditasi <?= htmlspecialchars($school['accreditation'] ?? 'A (Unggul)') ?>
                </span>
                <span class="text-blue-200">NPSN: <?= htmlspecialchars($school['npsn'] ?? '20305142') ?></span>
                <span class="hidden md:inline text-blue-200">📞 <?= htmlspecialchars($school['phone'] ?? '(0287) 471234') ?></span>
            </div>
            <div class="flex items-center gap-3">
                <a href="admin/login.php" class="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-blue-900 hover:bg-blue-800 text-blue-200 hover:text-white text-xs font-semibold transition">
                    🔒 Portal Admin
                </a>
            </div>
        </div>
    </div>

    <!-- Main Navigation Header -->
    <header class="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-sm">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between">
            <a href="index.php" class="flex items-center gap-3">
                <div class="w-11 h-11 rounded-2xl bg-amber-500/10 border border-amber-500/20 p-1 flex items-center justify-center">
                    <img src="<?= htmlspecialchars($school['logo'] ?? 'assets/images/logo.png') ?>" alt="Logo" class="w-8 h-8 object-contain" onerror="this.src='https://raw.githubusercontent.com/lucide-icons/lucide/main/icons/graduation-cap.svg'">
                </div>
                <div>
                    <div class="font-extrabold text-base sm:text-lg text-[#0F4374] tracking-tight leading-tight">
                        <?= htmlspecialchars($school['name'] ?? 'SMK YAPEK GOMBONG') ?>
                    </div>
                    <div class="text-[11px] font-semibold text-slate-500">
                        <?= htmlspecialchars($school['tagline'] ?? 'Lembaga Pendidikan Kejuruan Berkualitas') ?>
                    </div>
                </div>
            </a>

            <nav class="hidden lg:flex items-center gap-1 font-semibold text-sm text-slate-700">
                <a href="index.php" class="px-3 py-2 rounded-xl text-[#0F4374] bg-blue-50 font-bold">Beranda</a>
                <a href="jurusan.php" class="px-3 py-2 rounded-xl hover:bg-slate-100 transition">Program Keahlian</a>
                <a href="ppdb.php" class="px-3 py-2 rounded-xl hover:bg-slate-100 transition text-amber-600 font-bold">PPDB 2026/2027</a>
                <a href="bkk.php" class="px-3 py-2 rounded-xl hover:bg-slate-100 transition">BKK & Karier</a>
                <a href="sia.php" class="px-3 py-2 rounded-xl hover:bg-slate-100 transition">SIA Siswa</a>
                <a href="kontak.php" class="px-3 py-2 rounded-xl hover:bg-slate-100 transition">Kontak</a>
            </nav>

            <a href="ppdb.php" class="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs sm:text-sm shadow-md transition">
                Daftar Online
            </a>
        </div>
    </header>

    <!-- Hero Section -->
    <section class="relative overflow-hidden bg-gradient-to-b from-blue-50/50 to-white py-16 lg:py-24">
        <div class="max-w-7xl mx-auto px-4 sm:px-6">
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
                <div class="lg:col-span-7 space-y-6">
                    <div class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-700 text-xs font-bold">
                        <span>✨ PPDB TAHUN AJARAN 2026/2027 DIBUKA</span>
                    </div>
                    <h1 class="text-3xl sm:text-5xl lg:text-6xl font-black text-slate-900 leading-tight">
                        Mencetak Insan Vokasi <span class="text-transparent bg-clip-text bg-gradient-to-r from-[#0F4374] to-amber-500">Unggul & Siap Kerja</span> Global
                    </h1>
                    <p class="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
                        Selamat datang di portal resmi <strong><?= htmlspecialchars($school['name'] ?? 'SMK YAPEK GOMBONG') ?></strong>. Lembaga pendidikan kejuruan terkemuka di Kabupaten Kebumen yang memadukan kurikulum industri, teknologi digital, dan akhlak mulia sejak 1967.
                    </p>
                    <div class="flex flex-wrap items-center gap-3 pt-2">
                        <a href="ppdb.php" class="px-6 py-3.5 rounded-xl bg-[#0F4374] hover:bg-blue-900 text-white font-bold text-sm shadow-lg shadow-blue-900/20 transition">
                            Daftar PPDB Sekarang →
                        </a>
                        <a href="jurusan.php" class="px-6 py-3.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 font-bold text-sm shadow-sm transition">
                            Lihat 4 Keahlian
                        </a>
                    </div>
                </div>

                <div class="lg:col-span-5">
                    <div class="relative rounded-3xl overflow-hidden border border-slate-200 shadow-2xl bg-white p-3">
                        <img src="https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=800&q=80" alt="Kampus SMK YAPEK" class="rounded-2xl w-full h-80 object-cover">
                        <div class="p-4 grid grid-cols-2 gap-4 text-center">
                            <div class="p-3 bg-blue-50 rounded-xl">
                                <div class="text-2xl font-black text-[#0F4374]">1.450+</div>
                                <div class="text-xs font-semibold text-slate-600">Siswa Aktif</div>
                            </div>
                            <div class="p-3 bg-amber-50 rounded-xl">
                                <div class="text-2xl font-black text-amber-600">65+</div>
                                <div class="text-xs font-semibold text-slate-600">Mitra Industri (DU/DI)</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </section>

    <!-- Program Keahlian Section -->
    <section class="py-16 bg-white border-y border-slate-200">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
            <div class="text-center max-w-2xl mx-auto space-y-2">
                <span class="text-xs font-bold text-amber-600 uppercase tracking-wider">Kompetensi Kejuruan</span>
                <h2 class="text-3xl font-black text-slate-900">4 Program Keahlian Unggulan</h2>
                <p class="text-sm text-slate-600">Kurikulum berbasis standar industri (Teaching Factory) dengan sertifikasi BNSP resmi.</p>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div class="p-6 rounded-2xl border border-slate-200 bg-slate-50/50 hover:border-amber-500 transition space-y-3">
                    <div class="w-12 h-12 rounded-xl bg-blue-500/10 text-[#0F4374] font-black flex items-center justify-center text-lg">TJKT</div>
                    <h3 class="font-bold text-base text-slate-900">Teknik Komputer & Jaringan</h3>
                    <p class="text-xs text-slate-500 leading-relaxed">Spesialisasi cloud, fiber optik, IoT, dan administrasi server Linux/Windows.</p>
                    <a href="jurusan.php#tjkt" class="text-xs font-bold text-[#0F4374] hover:underline block pt-2">Pelajari Detail →</a>
                </div>
                <div class="p-6 rounded-2xl border border-slate-200 bg-slate-50/50 hover:border-amber-500 transition space-y-3">
                    <div class="w-12 h-12 rounded-xl bg-emerald-500/10 text-emerald-700 font-black flex items-center justify-center text-lg">AKL</div>
                    <h3 class="font-bold text-base text-slate-900">Akuntansi & Keuangan</h3>
                    <p class="text-xs text-slate-500 leading-relaxed">Komputerisasi akuntansi (MYOB/Accurate), perpajakan, dan perbankan modern.</p>
                    <a href="jurusan.php#akl" class="text-xs font-bold text-emerald-700 hover:underline block pt-2">Pelajari Detail →</a>
                </div>
                <div class="p-6 rounded-2xl border border-slate-200 bg-slate-50/50 hover:border-amber-500 transition space-y-3">
                    <div class="w-12 h-12 rounded-xl bg-amber-500/10 text-amber-700 font-black flex items-center justify-center text-lg">PM</div>
                    <h3 class="font-bold text-base text-slate-900">Pemasaran & Bisnis Ritel</h3>
                    <p class="text-xs text-slate-500 leading-relaxed">Digital marketing, e-commerce content creator, dan store management ritel.</p>
                    <a href="jurusan.php#pm" class="text-xs font-bold text-amber-700 hover:underline block pt-2">Pelajari Detail →</a>
                </div>
                <div class="p-6 rounded-2xl border border-slate-200 bg-slate-50/50 hover:border-amber-500 transition space-y-3">
                    <div class="w-12 h-12 rounded-xl bg-purple-500/10 text-purple-700 font-black flex items-center justify-center text-lg">MPLB</div>
                    <h3 class="font-bold text-base text-slate-900">Manajemen Perkantoran</h3>
                    <p class="text-xs text-slate-500 leading-relaxed">Otomatisasi kearsipan digital, kesekretariatan modern, dan layanan bisnis.</p>
                    <a href="jurusan.php#mplb" class="text-xs font-bold text-purple-700 hover:underline block pt-2">Pelajari Detail →</a>
                </div>
            </div>
        </div>
    </section>

    <!-- Berita Terkini -->
    <section class="py-16 bg-slate-50">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
            <div class="flex items-center justify-between">
                <div>
                    <span class="text-xs font-bold text-[#0F4374] uppercase tracking-wider">Kabar Sekolah</span>
                    <h2 class="text-2xl sm:text-3xl font-black text-slate-900">Berita & Kegiatan Terbaru</h2>
                </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
                <?php if (!empty($news_items)): ?>
                    <?php foreach ($news_items as $item): ?>
                    <article class="bg-white rounded-2xl overflow-hidden border border-slate-200 shadow-sm flex flex-col justify-between hover:shadow-md transition">
                        <div>
                            <img src="<?= htmlspecialchars($item['image']) ?>" alt="Thumbnail" class="w-full h-44 object-cover" onerror="this.src='https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=800&q=80'">
                            <div class="p-5 space-y-2">
                                <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-[#0F4374]">
                                    <?= htmlspecialchars($item['category']) ?>
                                </span>
                                <h3 class="font-bold text-sm text-slate-900 line-clamp-2">
                                    <?= htmlspecialchars($item['title']) ?>
                                </h3>
                                <p class="text-xs text-slate-500 line-clamp-3">
                                    <?= htmlspecialchars($item['summary']) ?>
                                </p>
                            </div>
                        </div>
                        <div class="p-5 pt-0 text-[11px] text-slate-400 border-t border-slate-100 flex items-center justify-between">
                            <span><?= date('d M Y', strtotime($item['created_at'])) ?></span>
                            <span class="text-amber-600 font-bold">👁 <?= $item['views'] ?> views</span>
                        </div>
                    </article>
                    <?php endforeach; ?>
                <?php else: ?>
                    <div class="col-span-3 p-6 text-center text-slate-500 bg-white rounded-2xl border border-slate-200">
                        Belum ada data berita. Silakan import file <code>database.sql</code> ke phpMyAdmin Anda.
                    </div>
                <?php endif; ?>
            </div>
        </div>
    </section>

    <!-- Footer -->
    <footer class="bg-slate-900 text-slate-400 py-12 border-t border-slate-800 text-sm">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 md:grid-cols-3 gap-8">
            <div class="space-y-3">
                <h4 class="text-white font-bold text-base"><?= htmlspecialchars($school['name'] ?? 'SMK YAPEK GOMBONG') ?></h4>
                <p class="text-xs leading-relaxed"><?= htmlspecialchars($school['address'] ?? 'Jl. Yapek No. 1, Gombong, Kebumen') ?></p>
                <p class="text-xs">Telp: <?= htmlspecialchars($school['phone'] ?? '(0287) 471234') ?></p>
                <p class="text-xs">Email: <?= htmlspecialchars($school['email'] ?? 'info@smkyapekgombong.sch.id') ?></p>
            </div>
            <div class="space-y-2">
                <h4 class="text-white font-bold text-base">Tautan Pintas</h4>
                <ul class="space-y-1 text-xs">
                    <li><a href="ppdb.php" class="hover:text-amber-400">Pendaftaran PPDB Online</a></li>
                    <li><a href="jurusan.php" class="hover:text-amber-400">Program Keahlian</a></li>
                    <li><a href="bkk.php" class="hover:text-amber-400">Bursa Kerja Khusus (BKK)</a></li>
                    <li><a href="sia.php" class="hover:text-amber-400">SIA Siswa</a></li>
                    <li><a href="admin/login.php" class="hover:text-amber-400">Admin CMS Portal</a></li>
                </ul>
            </div>
            <div class="space-y-2">
                <h4 class="text-white font-bold text-base">Arsitektur Sistem</h4>
                <p class="text-xs leading-relaxed">
                    Sistem ini dibangun dengan <strong>PHP Native & MySQL (PDO)</strong>, bebas dependensi berat, siap dihosting pada server XAMPP, Laragon, cPanel, atau VPS Linux.
                </p>
                <div class="pt-2">
                    <span class="px-2.5 py-1 rounded bg-slate-800 text-amber-400 text-xs font-mono">PHP 7.4 / 8.0+ Ready</span>
                </div>
            </div>
        </div>
        <div class="max-w-7xl mx-auto px-4 sm:px-6 pt-8 mt-8 border-t border-slate-800 text-center text-xs text-slate-500">
            &copy; <?= date('Y') ?> SMK YAPEK Gombong. Hak Cipta Dilindungi Undang-Undang.
        </div>
    </footer>

</body>
</html>
