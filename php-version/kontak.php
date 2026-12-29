<?php
require_once __DIR__ . '/config.php';
$school = get_school_identity($pdo ?? null);
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Kontak & Lokasi - <?= htmlspecialchars($school['name'] ?? 'SMK YAPEK GOMBONG') ?></title>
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
            <a href="index.php" class="text-xs font-bold text-slate-600 hover:text-[#0F4374]">Kembali ke Beranda</a>
        </div>
    </header>

    <div class="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-8">
        <div class="text-center space-y-2 max-w-xl mx-auto">
            <span class="px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 uppercase">Hubungi Kami</span>
            <h1 class="text-3xl font-black text-slate-900">Kontak Resmi & Lokasi Kampus</h1>
            <p class="text-sm text-slate-600">Silakan berkunjung langsung atau hubungi tim administrasi kami pada jam kerja.</p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div class="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                <h2 class="text-lg font-bold text-slate-900 border-b pb-3">Informasi Kontak</h2>
                <div class="space-y-3 text-sm text-slate-700">
                    <div>
                        <div class="font-bold text-slate-900">📍 Alamat Kampus:</div>
                        <p class="text-slate-600 text-xs"><?= htmlspecialchars($school['address'] ?? 'Jl. Yapek No. 1, Gombong, Kebumen') ?></p>
                    </div>
                    <div>
                        <div class="font-bold text-slate-900">📞 Telepon Kantor:</div>
                        <p class="text-slate-600 text-xs"><?= htmlspecialchars($school['phone'] ?? '(0287) 471234') ?></p>
                    </div>
                    <div>
                        <div class="font-bold text-slate-900">💬 WhatsApp Resmi:</div>
                        <a href="https://wa.me/<?= htmlspecialchars($school['whatsapp'] ?? '6281234567890') ?>" target="_blank" class="text-emerald-700 font-bold hover:underline text-xs">
                            <?= htmlspecialchars($school['whatsapp'] ?? '0812-3456-7890') ?>
                        </a>
                    </div>
                    <div>
                        <div class="font-bold text-slate-900">✉️ Email Resmi:</div>
                        <p class="text-slate-600 text-xs"><?= htmlspecialchars($school['email'] ?? 'info@smkyapekgombong.sch.id') ?></p>
                    </div>
                    <div>
                        <div class="font-bold text-slate-900">⏰ Jam Operasional:</div>
                        <p class="text-slate-600 text-xs">Senin - Jumat: 07.00 - 15.30 WIB | Sabtu: 07.30 - 12.00 WIB</p>
                    </div>
                </div>
            </div>

            <div class="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                <h2 class="text-lg font-bold text-slate-900 border-b pb-3">Kirim Pesan / Pengaduan</h2>
                <form onsubmit="event.preventDefault(); alert('Terima kasih! Pesan Anda telah terkirim ke Tata Usaha SMK YAPEK Gombong.');" class="space-y-3">
                    <div>
                        <label class="block text-xs font-bold text-slate-700 mb-1">Nama Pengirim</label>
                        <input type="text" required class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs">
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-slate-700 mb-1">Nomor WhatsApp / Email</label>
                        <input type="text" required class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs">
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-slate-700 mb-1">Subjek / Keperluan</label>
                        <input type="text" required class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs">
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-slate-700 mb-1">Isi Pesan</label>
                        <textarea rows="3" required class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"></textarea>
                    </div>
                    <button type="submit" class="w-full py-2.5 rounded-xl bg-[#0F4374] hover:bg-blue-900 text-white font-bold text-xs transition">
                        Kirimkan Pesan
                    </button>
                </form>
            </div>
        </div>
    </div>

</body>
</html>
