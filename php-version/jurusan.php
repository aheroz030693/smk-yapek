<?php
require_once __DIR__ . '/config.php';
$school = get_school_identity($pdo ?? null);
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Program Keahlian - <?= htmlspecialchars($school['name'] ?? 'SMK YAPEK GOMBONG') ?></title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&display=swap" rel="stylesheet">
    <style> body { font-family: 'Plus Jakarta Sans', sans-serif; } </style>
</head>
<body class="bg-slate-50 text-slate-900 antialiased">

    <!-- Header -->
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

    <div class="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-12">
        <div class="text-center space-y-3 max-w-2xl mx-auto">
            <span class="px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 uppercase">Kompetensi Industri</span>
            <h1 class="text-3xl sm:text-4xl font-black text-slate-900">4 Program Keahlian Unggulan</h1>
            <p class="text-sm text-slate-600">Seluruh program keahlian berakreditasi A, dilengkapi laboratorium komputer canggih, dan mitra industri terkemuka.</p>
        </div>

        <div class="space-y-8">
            <!-- 1. TJKT -->
            <div id="tjkt" class="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div class="lg:col-span-8 space-y-3">
                    <span class="px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-100 text-[#0F4374]">Akreditasi A</span>
                    <h2 class="text-2xl font-black text-slate-900">Teknik Komputer & Jaringan (TJKT)</h2>
                    <p class="text-sm text-slate-600 leading-relaxed">
                        Fokus pada penguasaan instalasi jaringan fiber optik, routerboard Mikrotik/Cisco, server Linux & Windows Server, cloud computing, serta keamanan siber (cybersecurity).
                    </p>
                    <div class="text-xs space-y-1 text-slate-700">
                        <div><strong>Prospek Kerja:</strong> Network Administrator, Cloud Specialist, IT Support, Fiber Optic Engineer.</div>
                        <div><strong>Mitra Industri:</strong> PT Telkom Indonesia, Biznet, Mikrotik Academy.</div>
                    </div>
                </div>
                <div class="lg:col-span-4">
                    <a href="ppdb.php" class="block w-full py-3 text-center rounded-xl bg-[#0F4374] text-white font-bold text-xs hover:bg-blue-900 transition">
                        Pilih Jurusan TJKT di PPDB →
                    </a>
                </div>
            </div>

            <!-- 2. AKL -->
            <div id="akl" class="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div class="lg:col-span-8 space-y-3">
                    <span class="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-100 text-emerald-800">Akreditasi A</span>
                    <h2 class="text-2xl font-black text-slate-900">Akuntansi & Keuangan Lembaga (AKL)</h2>
                    <p class="text-sm text-slate-600 leading-relaxed">
                        Mencetak tenaga akuntansi yang mahir mengoperasikan software akuntansi komputer modern (MYOB, Accurate, Zahir Accounting), perpajakan digital, dan operasional perbankan.
                    </p>
                    <div class="text-xs space-y-1 text-slate-700">
                        <div><strong>Prospek Kerja:</strong> Staff Akuntansi Perusahaan, Kasir Perbankan, Junior Auditor, Asisten Konsultan Pajak.</div>
                        <div><strong>Mitra Industri:</strong> Bank Mandiri, Bank Jateng, Kantor Akuntan Publik.</div>
                    </div>
                </div>
                <div class="lg:col-span-4">
                    <a href="ppdb.php" class="block w-full py-3 text-center rounded-xl bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700 transition">
                        Pilih Jurusan AKL di PPDB →
                    </a>
                </div>
            </div>

            <!-- 3. PM -->
            <div id="pm" class="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div class="lg:col-span-8 space-y-3">
                    <span class="px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-100 text-amber-800">Akreditasi A</span>
                    <h2 class="text-2xl font-black text-slate-900">Pemasaran & Bisnis Ritel (PM)</h2>
                    <p class="text-sm text-slate-600 leading-relaxed">
                        Mempelajari strategi digital marketing (SEO, Meta Ads, TikTok Shop), manajemen toko ritel modern (Point of Sales & Visual Merchandising), serta public speaking dan negosiasi bisnis.
                    </p>
                    <div class="text-xs space-y-1 text-slate-700">
                        <div><strong>Prospek Kerja:</strong> Digital Marketer, Store Supervisor, Merchandiser, E-Commerce Specialist, Entrepreneur.</div>
                        <div><strong>Mitra Industri:</strong> Indomaret Group, Alfamart Group, Tokopedia Partner.</div>
                    </div>
                </div>
                <div class="lg:col-span-4">
                    <a href="ppdb.php" class="block w-full py-3 text-center rounded-xl bg-amber-500 text-slate-950 font-bold text-xs hover:bg-amber-600 transition">
                        Pilih Jurusan PM di PPDB →
                    </a>
                </div>
            </div>

            <!-- 4. MPLB -->
            <div id="mplb" class="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div class="lg:col-span-8 space-y-3">
                    <span class="px-2.5 py-1 rounded-lg text-xs font-bold bg-purple-100 text-purple-800">Akreditasi A</span>
                    <h2 class="text-2xl font-black text-slate-900">Manajemen Perkantoran & Layanan Bisnis (MPLB)</h2>
                    <p class="text-sm text-slate-600 leading-relaxed">
                        Mempersiapkan tenaga administrasi perkantoran modern yang unggul dalam tata kelola kearsipan digital, otomatisasi perkantoran, komunikasi bisnis bahasa Inggris, dan keprotokolan.
                    </p>
                    <div class="text-xs space-y-1 text-slate-700">
                        <div><strong>Prospek Kerja:</strong> Sekretaris Eksekutif, Staf Administrasi Umum, Customer Service Representative, Arsiparis Digital.</div>
                        <div><strong>Mitra Industri:</strong> PT Astra International, Dinas Pemerintahan Kabupaten Kebumen.</div>
                    </div>
                </div>
                <div class="lg:col-span-4">
                    <a href="ppdb.php" class="block w-full py-3 text-center rounded-xl bg-purple-700 text-white font-bold text-xs hover:bg-purple-800 transition">
                        Pilih Jurusan MPLB di PPDB →
                    </a>
                </div>
            </div>
        </div>
    </div>

</body>
</html>
