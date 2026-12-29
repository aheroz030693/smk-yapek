<?php
require_once __DIR__ . '/config.php';

$school = get_school_identity($pdo ?? null);
$db_ready = isset($pdo) && $pdo instanceof PDO;

$notice = '';
$error = '';
$selected_month = isset($_GET['month']) && preg_match('/^\d{4}-\d{2}$/', (string) $_GET['month'])
    ? (string) $_GET['month']
    : date('Y-m');

$student = [
    'id' => 1,
    'nisn' => '0072819283',
    'full_name' => 'Ahmad Fauzi Alamsyah',
    'class_name' => 'XI TKJ 1',
    'homeroom_teacher' => 'Budi Santoso, S.Kom.',
];

if ($db_ready) {
    try {
        $stmt_student = $pdo->query("SELECT id, nisn, full_name, class_name, homeroom_teacher FROM sia_siswa ORDER BY id ASC LIMIT 1");
        $row = $stmt_student ? $stmt_student->fetch(PDO::FETCH_ASSOC) : false;
        if ($row) {
            $student = $row;
        }
    } catch (Throwable $e) {
        $error = 'Tabel SIA belum tersedia. Pastikan Anda sudah mengimpor database.sql terbaru.';
    }
}

$student_id = (int) ($student['id'] ?? 1);

/**
 * Simpan foto snapshot webcam base64 ke uploads/presensi/ dengan validasi ketat.
 */
function save_camera_snapshot_base64($data_url, $target_dir) {
    if (!is_string($data_url) || $data_url === '') {
        return ['ok' => false, 'error' => 'Snapshot kamera kosong.'];
    }
    if (!preg_match('/^data:image\/(jpeg|jpg|png|webp);base64,(.+)$/s', $data_url, $matches)) {
        return ['ok' => false, 'error' => 'Format foto kamera tidak valid. Gunakan JPEG, PNG, atau WebP.'];
    }
    $ext = strtolower($matches[1]) === 'jpg' ? 'jpeg' : strtolower($matches[1]);
    $raw_b64 = preg_replace('/\s+/', '', $matches[2]);
    if (strlen($raw_b64) > 2800000) {
        return ['ok' => false, 'error' => 'Ukuran foto kamera melebihi batas maksimal 2 MB.'];
    }
    $binary = base64_decode($raw_b64, true);
    if ($binary === false || strlen($binary) === 0 || strlen($binary) > 2097152) {
        return ['ok' => false, 'error' => 'Data foto kamera tidak dapat diproses.'];
    }
    if (preg_match('/<\?(php|=)|<\s*script/i', substr($binary, 0, 8192))) {
        security_log_event('UPLOAD_MALICIOUS_CONTENT', 'Snapshot kamera SIA terdeteksi mencurigakan.');
        return ['ok' => false, 'error' => 'Berkas ditolak demi keamanan sistem.'];
    }
    if (class_exists('finfo')) {
        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $mime = strtolower((string) $finfo->buffer($binary));
        $allowed_mimes = ['image/jpeg', 'image/png', 'image/webp'];
        if (!in_array($mime, $allowed_mimes, true)) {
            return ['ok' => false, 'error' => 'Isi snapshot bukan gambar yang valid.'];
        }
    }
    if (!is_dir($target_dir) && !@mkdir($target_dir, 0755, true)) {
        return ['ok' => false, 'error' => 'Folder uploads/presensi/ tidak dapat dibuat.'];
    }
    $real_base = realpath($target_dir);
    if ($real_base === false) {
        return ['ok' => false, 'error' => 'Direktori unggahan presensi tidak valid.'];
    }
    $filename = 'presensi_' . date('Ymd') . '_' . bin2hex(random_bytes(8)) . '.' . ($ext === 'jpeg' ? 'jpg' : $ext);
    $destination = $real_base . DIRECTORY_SEPARATOR . $filename;
    if (strpos($destination, $real_base . DIRECTORY_SEPARATOR) !== 0) {
        return ['ok' => false, 'error' => 'Lokasi penyimpanan tidak valid.'];
    }
    if (@file_put_contents($destination, $binary, LOCK_EX) === false) {
        return ['ok' => false, 'error' => 'Gagal menyimpan snapshot ke server.'];
    }
    @chmod($destination, 0644);
    return ['ok' => true, 'relative_path' => 'uploads/presensi/' . $filename];
}

// ==============================================================================
// EKSPOR REKAP BULANAN KE CSV (ANTI FORMULA INJECTION)
// ==============================================================================
if (isset($_GET['export']) && $_GET['export'] === 'csv' && $db_ready) {
    $exp_month = isset($_GET['month']) && preg_match('/^\d{4}-\d{2}$/', (string) $_GET['month'])
        ? (string) $_GET['month']
        : $selected_month;

    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="rekap_presensi_' . $exp_month . '.csv"');
    $out = fopen('php://output', 'w');
    if ($out !== false) {
        fwrite($out, "\xEF\xBB\xBF");
        fputcsv($out, ['NISN', 'Nama Siswa', 'Kelas', 'Tanggal', 'Bulan', 'Jam Masuk', 'Status', 'Metode', 'Verifikasi AI', 'Kepercayaan AI (%)', 'Ringkasan AI', 'Catatan']);
        $stmt_exp = $pdo->prepare(
            "SELECT s.nisn, s.full_name, s.class_name, p.attendance_date, p.attendance_month, p.check_in_time,
                    p.status, p.attendance_method, p.ai_verified, p.ai_confidence, p.ai_summary, p.notes
             FROM sia_presensi p
             INNER JOIN sia_siswa s ON s.id = p.siswa_id
             WHERE p.siswa_id = :sid AND p.attendance_month = :month
             ORDER BY p.attendance_date DESC"
        );
        $stmt_exp->execute([':sid' => $student_id, ':month' => $exp_month]);
        while ($r = $stmt_exp->fetch(PDO::FETCH_ASSOC)) {
            fputcsv($out, [
                sanitize_csv_cell($r['nisn']),
                sanitize_csv_cell($r['full_name']),
                sanitize_csv_cell($r['class_name']),
                sanitize_csv_cell($r['attendance_date']),
                sanitize_csv_cell($r['attendance_month']),
                sanitize_csv_cell($r['check_in_time'] ?? '-'),
                sanitize_csv_cell($r['status']),
                sanitize_csv_cell($r['attendance_method']),
                (int) $r['ai_verified'] === 1 ? 'Ya' : 'Tidak',
                $r['ai_confidence'] !== null ? sanitize_csv_cell($r['ai_confidence']) : '-',
                sanitize_csv_cell($r['ai_summary'] ?? '-'),
                sanitize_csv_cell($r['notes'] ?? '-'),
            ]);
        }
        fclose($out);
    }
    exit;
}

// ==============================================================================
// PROSES POST PRESENSI KAMERA / PENGAJUAN IZIN & SAKIT
// ==============================================================================
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!verify_csrf_token()) {
        security_log_event('CSRF_BLOCKED', 'Form presensi SIA ditolak karena token CSRF tidak valid.');
        $error = 'Permintaan tidak dapat diverifikasi (token keamanan kedaluwarsa). Muat ulang halaman lalu coba lagi.';
    } elseif (!verify_honeypot()) {
        $error = 'Pengiriman ditolak oleh proteksi anti-bot.';
    } elseif (!$db_ready) {
        $error = 'Koneksi database MySQL belum aktif. Periksa pengaturan di config.php.';
    } else {
        $action = (string) ($_POST['action'] ?? '');
        $today = date('Y-m-d');
        $month = date('Y-m');
        $now_time = date('H:i:s');

        if ($action === 'checkin_camera') {
            $snapshot_path = null;
            $upload_dir = __DIR__ . '/uploads/presensi';

            if (!empty($_POST['snapshot_data'])) {
                $saved = save_camera_snapshot_base64((string) $_POST['snapshot_data'], $upload_dir);
                if (!$saved['ok']) {
                    $error = $saved['error'];
                } else {
                    $snapshot_path = $saved['relative_path'];
                }
            } elseif (isset($_FILES['snapshot_file']) && ($_FILES['snapshot_file']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
                $saved = validate_and_store_upload($_FILES['snapshot_file'], $upload_dir, 'presensi', ['jpg', 'jpeg', 'png', 'webp'], 2097152);
                if (!$saved['ok']) {
                    $error = $saved['error'];
                } else {
                    $snapshot_path = 'uploads/presensi/' . $saved['filename'];
                }
            } else {
                $error = 'Ambil foto dari kamera atau unggah foto wajah terlebih dahulu.';
            }

            if ($error === '') {
                $status = ($now_time > '07:00:00') ? 'Terlambat' : 'Hadir';
                $notes = ($status === 'Terlambat')
                    ? 'Masuk melewati batas 07:00 WIB (' . date('H:i') . ' WIB)'
                    : 'Hadir tepat waktu (' . date('H:i') . ' WIB)';

                $stmt = $pdo->prepare(
                    "INSERT INTO sia_presensi (
                        siswa_id, attendance_date, attendance_month, check_in_time, status,
                        attendance_method, ai_verified, ai_confidence, ai_summary, snapshot_path, location, notes
                    ) VALUES (
                        :sid, :adate, :amonth, :ctime, :status,
                        'Kamera AI', 0, NULL, :summary, :spath, 'Kampus SMK YAPEK Gombong', :notes
                    )
                    ON DUPLICATE KEY UPDATE
                        check_in_time = VALUES(check_in_time),
                        status = VALUES(status),
                        attendance_method = VALUES(attendance_method),
                        ai_summary = VALUES(ai_summary),
                        snapshot_path = VALUES(snapshot_path),
                        notes = VALUES(notes)"
                );
                $stmt->execute([
                    ':sid' => $student_id,
                    ':adate' => $today,
                    ':amonth' => $month,
                    ':ctime' => $now_time,
                    ':status' => $status,
                    ':summary' => 'Foto tersimpan di server PHP; menunggu verifikasi AI/wali kelas.',
                    ':spath' => $snapshot_path,
                    ':notes' => $notes,
                ]);
                $selected_month = $month;
                $notice = "Presensi tanggal {$today} berhasil disimpan ({$status}). Rekap bulanan {$month} diperbarui otomatis oleh trigger MySQL.";
            }
        } elseif ($action === 'submit_leave') {
            $leave_status = (string) ($_POST['leave_status'] ?? '');
            $leave_note = trim(strip_tags((string) ($_POST['leave_note'] ?? '')));
            if (!in_array($leave_status, ['Sakit', 'Izin'], true)) {
                $error = 'Pilih status Sakit atau Izin yang valid.';
            } elseif ($leave_note === '') {
                $error = 'Keterangan alasan tidak hadir wajib diisi.';
            } else {
                $stmt = $pdo->prepare(
                    "INSERT INTO sia_presensi (
                        siswa_id, attendance_date, attendance_month, check_in_time, status,
                        attendance_method, ai_verified, ai_confidence, ai_summary, location, notes
                    ) VALUES (
                        :sid, :adate, :amonth, NULL, :status,
                        'Surat Izin', 0, NULL, NULL, 'Rumah', :notes
                    )
                    ON DUPLICATE KEY UPDATE
                        check_in_time = NULL,
                        status = VALUES(status),
                        attendance_method = 'Surat Izin',
                        ai_verified = 0,
                        ai_confidence = NULL,
                        ai_summary = NULL,
                        notes = VALUES(notes)"
                );
                $stmt->execute([
                    ':sid' => $student_id,
                    ':adate' => $today,
                    ':amonth' => $month,
                    ':status' => $leave_status,
                    ':notes' => mb_substr($leave_note, 0, 240),
                ]);
                $selected_month = $month;
                $notice = "Pengajuan {$leave_status} untuk tanggal {$today} berhasil dicatat dan diakumulasikan ke rekap bulan {$month}.";
            }
        }
    }
}

// ==============================================================================
// AMBIL DATA REKAP BULANAN & LOG PRESENSI DARI DATABASE
// ==============================================================================
$monthly_recaps = [];
$daily_logs = [];
$selected_recap = null;

if ($db_ready) {
    try {
        $stmt_recap = $pdo->prepare(
            "SELECT period_month, total_days, total_hadir, total_terlambat, total_sakit, total_izin, total_alpa,
                    total_ai_verified, avg_ai_confidence, attendance_percentage, last_updated_at
             FROM v_rekap_presensi_bulanan
             WHERE siswa_id = :sid
             ORDER BY period_month DESC"
        );
        $stmt_recap->execute([':sid' => $student_id]);
        $monthly_recaps = $stmt_recap->fetchAll(PDO::FETCH_ASSOC);

        foreach ($monthly_recaps as $mr) {
            if ($mr['period_month'] === $selected_month) {
                $selected_recap = $mr;
                break;
            }
        }
        if ($selected_recap === null && !empty($monthly_recaps) && !isset($_GET['month'])) {
            $selected_month = $monthly_recaps[0]['period_month'];
            $selected_recap = $monthly_recaps[0];
        }

        $stmt_logs = $pdo->prepare(
            "SELECT attendance_date, check_in_time, status, attendance_method, ai_verified,
                    ai_confidence, ai_summary, snapshot_path, location, notes
             FROM sia_presensi
             WHERE siswa_id = :sid AND attendance_month = :month
             ORDER BY attendance_date DESC"
        );
        $stmt_logs->execute([':sid' => $student_id, ':month' => $selected_month]);
        $daily_logs = $stmt_logs->fetchAll(PDO::FETCH_ASSOC);
    } catch (Throwable $e) {
        $error = $error ?: 'Gagal memuat rekap bulanan. Pastikan database.sql terbaru sudah diimpor (termasuk view & trigger).';
    }
}

function month_label_id($ym) {
    $names = [
        '01' => 'Januari', '02' => 'Februari', '03' => 'Maret', '04' => 'April',
        '05' => 'Mei', '06' => 'Juni', '07' => 'Juli', '08' => 'Agustus',
        '09' => 'September', '10' => 'Oktober', '11' => 'November', '12' => 'Desember',
    ];
    if (!preg_match('/^(\d{4})-(\d{2})$/', (string) $ym, $m)) {
        return (string) $ym;
    }
    return ($names[$m[2]] ?? $m[2]) . ' ' . $m[1];
}
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>SIA Presensi Kamera AI - <?= sanitize($school['name'] ?? 'SMK YAPEK GOMBONG') ?></title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&display=swap" rel="stylesheet">
    <style> body { font-family: 'Plus Jakarta Sans', sans-serif; } </style>
</head>
<body class="bg-slate-50 text-slate-900 antialiased">

    <header class="bg-white border-b border-slate-200 py-4 px-4 sm:px-6 shadow-sm sticky top-0 z-30">
        <div class="max-w-7xl mx-auto flex items-center justify-between gap-4">
            <a href="index.php" class="text-lg sm:text-xl font-black text-[#0F4374]">
                ← <?= sanitize($school['name'] ?? 'SMK YAPEK GOMBONG') ?>
            </a>
            <div class="flex items-center gap-3 text-xs font-bold">
                <a href="ppdb.php" class="text-slate-600 hover:text-[#0F4374]">PPDB</a>
                <a href="index.php" class="text-slate-600 hover:text-[#0F4374]">Beranda</a>
            </div>
        </div>
    </header>

    <main class="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <!-- Banner Identitas Siswa -->
        <section class="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#0F4374] to-sky-700 text-white shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div class="space-y-2">
                <span class="inline-block px-3 py-1 rounded-full text-[11px] font-bold bg-amber-400 text-slate-950 uppercase">
                    SIA Siswa • Presensi Kamera & Rekap Bulanan
                </span>
                <h1 class="text-2xl sm:text-3xl font-black"><?= sanitize($student['full_name']) ?></h1>
                <p class="text-xs sm:text-sm text-sky-100">
                    Kelas: <strong><?= sanitize($student['class_name']) ?></strong> • NISN: <strong><?= sanitize($student['nisn']) ?></strong> • Wali Kelas: <?= sanitize($student['homeroom_teacher']) ?>
                </p>
            </div>
            <div class="bg-white/10 backdrop-blur border border-white/20 rounded-2xl px-5 py-3 text-center">
                <div class="text-[10px] uppercase tracking-wider text-sky-200 font-bold">Kehadiran <?= sanitize(month_label_id($selected_month)) ?></div>
                <div class="text-3xl font-black text-amber-300">
                    <?= $selected_recap ? number_format((float) $selected_recap['attendance_percentage'], 1) : '0.0' ?>%
                </div>
            </div>
        </section>

        <?php if ($notice !== ''): ?>
            <div class="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                <?= sanitize($notice) ?>
            </div>
        <?php endif; ?>

        <?php if ($error !== ''): ?>
            <div class="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                <?= sanitize($error) ?>
            </div>
        <?php endif; ?>

        <?php if (!$db_ready): ?>
            <div class="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                Database MySQL belum terhubung. Impor berkas <code>database.sql</code> ke phpMyAdmin dan sesuaikan kredensial pada <code>config.php</code> untuk mengaktifkan pencatatan presensi &amp; rekap otomatis bulanan.
            </div>
        <?php endif; ?>

        <!-- Grid Kamera Presensi + Form Izin/Sakit -->
        <section class="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div class="lg:col-span-2 bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                <div class="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                    <div>
                        <h2 class="text-base font-bold text-slate-900">Presensi Kamera Hari Ini</h2>
                        <p class="text-xs text-slate-500">Batas tepat waktu: <strong>07:00 WIB</strong> • Foto disimpan aman di <code>uploads/presensi/</code>.</p>
                    </div>
                    <span class="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-[11px] font-bold">
                        <?= date('d/m/Y H:i') ?> WIB
                    </span>
                </div>

                <div class="relative rounded-2xl overflow-hidden bg-slate-900 aspect-video flex items-center justify-center">
                    <video id="cameraVideo" autoplay playsinline muted class="w-full h-full object-cover hidden"></video>
                    <img id="snapshotPreview" alt="Preview snapshot presensi" class="w-full h-full object-cover hidden">
                    <div id="cameraPlaceholder" class="text-center text-slate-300 text-xs px-6 space-y-2">
                        <p class="font-bold text-white text-sm">Kamera Belum Aktif</p>
                        <p>Klik tombol Aktifkan Kamera di bawah atau unggah foto wajah melalui formulir.</p>
                    </div>
                </div>
                <canvas id="captureCanvas" class="hidden"></canvas>

                <div class="flex flex-wrap gap-2">
                    <button type="button" id="btnStartCam" class="px-4 py-2 rounded-xl bg-[#0F4374] hover:bg-blue-900 text-white text-xs font-bold">
                        Aktifkan Kamera
                    </button>
                    <button type="button" id="btnCapture" disabled class="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 disabled:opacity-40 text-slate-950 text-xs font-bold">
                        Ambil Foto
                    </button>
                    <button type="button" id="btnRetake" class="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold hidden">
                        Ulangi Foto
                    </button>
                </div>

                <form method="POST" enctype="multipart/form-data" class="space-y-3 pt-2 border-t border-slate-100">
                    <?= csrf_field() ?>
                    <input type="hidden" name="action" value="checkin_camera">
                    <input type="hidden" name="snapshot_data" id="snapshotDataInput" value="">
                    <input type="text" name="website_url" tabindex="-1" autocomplete="off" class="hidden" aria-hidden="true">

                    <div>
                        <label class="block text-[11px] font-bold text-slate-600 mb-1">Alternatif Unggah Foto (JPG/PNG/WebP, maks 2 MB)</label>
                        <input type="file" name="snapshot_file" accept="image/jpeg,image/png,image/webp" class="w-full text-xs text-slate-600">
                    </div>

                    <button type="submit" class="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm">
                        Simpan Kehadiran &amp; Perbarui Rekap Bulanan
                    </button>
                </form>
            </div>

            <div class="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                <h2 class="text-base font-bold text-slate-900 border-b pb-3">Pengajuan Izin / Sakit</h2>
                <form method="POST" class="space-y-4">
                    <?= csrf_field() ?>
                    <input type="hidden" name="action" value="submit_leave">
                    <input type="text" name="website_url" tabindex="-1" autocomplete="off" class="hidden" aria-hidden="true">

                    <div>
                        <label class="block text-xs font-bold text-slate-700 mb-1">Status Ketidakhadiran</label>
                        <select name="leave_status" required class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs">
                            <option value="Sakit">Sakit</option>
                            <option value="Izin">Izin</option>
                        </select>
                    </div>

                    <div>
                        <label class="block text-xs font-bold text-slate-700 mb-1">Keterangan / Alasan</label>
                        <textarea name="leave_note" rows="4" required maxlength="240" placeholder="Contoh: Istirahat sakit dengan surat dokter" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"></textarea>
                    </div>

                    <button type="submit" class="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold">
                        Kirim Pengajuan Hari Ini
                    </button>
                </form>
                <p class="text-[11px] text-slate-500">
                    Catatan: Pada versi PHP standalone ini, foto kehadiran tersimpan untuk verifikasi admin/wali kelas. Untuk verifikasi wajah AI otomatis secara real-time, gunakan endpoint API pada aplikasi utama.
                </p>
            </div>
        </section>

        <!-- Ringkasan Rekap Bulanan Terakumulasi -->
        <section class="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-5">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-4">
                <div>
                    <h2 class="text-base font-bold text-slate-900">Rekap Akumulasi Kehadiran Bulanan</h2>
                    <p class="text-xs text-slate-500">Diakumulasi otomatis oleh trigger MySQL ke tabel <code>sia_presensi_rekap_bulanan</code>.</p>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                    <form method="GET" class="flex items-center gap-2">
                        <label for="monthFilter" class="text-xs font-bold text-slate-600">Bulan:</label>
                        <input id="monthFilter" type="month" name="month" value="<?= sanitize($selected_month) ?>" class="px-3 py-1.5 rounded-xl border border-slate-300 text-xs">
                        <button type="submit" class="px-3 py-1.5 rounded-xl bg-[#0F4374] text-white text-xs font-bold">Tampilkan</button>
                    </form>
                    <a href="sia.php?export=csv&month=<?= urlencode($selected_month) ?>" class="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold">
                        Ekspor CSV
                    </a>
                </div>
            </div>

            <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-center">
                <div class="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
                    <div class="text-2xl font-black text-emerald-700"><?= (int) ($selected_recap['total_hadir'] ?? 0) ?></div>
                    <div class="text-[11px] font-bold text-emerald-800">Hadir</div>
                </div>
                <div class="p-4 rounded-2xl bg-amber-50 border border-amber-200">
                    <div class="text-2xl font-black text-amber-700"><?= (int) ($selected_recap['total_terlambat'] ?? 0) ?></div>
                    <div class="text-[11px] font-bold text-amber-800">Terlambat</div>
                </div>
                <div class="p-4 rounded-2xl bg-sky-50 border border-sky-200">
                    <div class="text-2xl font-black text-sky-700"><?= (int) ($selected_recap['total_sakit'] ?? 0) ?></div>
                    <div class="text-[11px] font-bold text-sky-800">Sakit</div>
                </div>
                <div class="p-4 rounded-2xl bg-indigo-50 border border-indigo-200">
                    <div class="text-2xl font-black text-indigo-700"><?= (int) ($selected_recap['total_izin'] ?? 0) ?></div>
                    <div class="text-[11px] font-bold text-indigo-800">Izin</div>
                </div>
                <div class="p-4 rounded-2xl bg-rose-50 border border-rose-200">
                    <div class="text-2xl font-black text-rose-700"><?= (int) ($selected_recap['total_alpa'] ?? 0) ?></div>
                    <div class="text-[11px] font-bold text-rose-800">Alpa</div>
                </div>
                <div class="p-4 rounded-2xl bg-slate-100 border border-slate-200">
                    <div class="text-2xl font-black text-slate-800"><?= (int) ($selected_recap['total_ai_verified'] ?? 0) ?></div>
                    <div class="text-[11px] font-bold text-slate-600">Terverifikasi AI</div>
                </div>
            </div>

            <!-- Tabel Perbandingan Multi-Bulan -->
            <div class="overflow-x-auto">
                <table class="w-full text-left text-xs border-t border-slate-100">
                    <thead class="bg-slate-50 text-slate-500 uppercase text-[10px]">
                        <tr>
                            <th class="py-3 px-4">Periode Bulan</th>
                            <th class="py-3 px-3 text-center">Total Hari</th>
                            <th class="py-3 px-3 text-center">Hadir</th>
                            <th class="py-3 px-3 text-center">Terlambat</th>
                            <th class="py-3 px-3 text-center">Sakit</th>
                            <th class="py-3 px-3 text-center">Izin</th>
                            <th class="py-3 px-3 text-center">Alpa</th>
                            <th class="py-3 px-3 text-center">AI Verified</th>
                            <th class="py-3 px-3 text-center">Persentase</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100">
                        <?php if (empty($monthly_recaps)): ?>
                            <tr>
                                <td colspan="9" class="py-6 text-center text-slate-400">Belum ada data rekap bulanan yang tersimpan.</td>
                            </tr>
                        <?php else: ?>
                            <?php foreach ($monthly_recaps as $mr): ?>
                                <tr class="<?= $mr['period_month'] === $selected_month ? 'bg-sky-50/70' : '' ?>">
                                    <td class="py-3 px-4 font-bold text-[#0F4374]">
                                        <a href="sia.php?month=<?= urlencode($mr['period_month']) ?>" class="hover:underline">
                                            <?= sanitize(month_label_id($mr['period_month'])) ?>
                                        </a>
                                    </td>
                                    <td class="py-3 px-3 text-center font-semibold"><?= (int) $mr['total_days'] ?></td>
                                    <td class="py-3 px-3 text-center text-emerald-700 font-bold"><?= (int) $mr['total_hadir'] ?></td>
                                    <td class="py-3 px-3 text-center text-amber-700 font-bold"><?= (int) $mr['total_terlambat'] ?></td>
                                    <td class="py-3 px-3 text-center text-sky-700"><?= (int) $mr['total_sakit'] ?></td>
                                    <td class="py-3 px-3 text-center text-indigo-700"><?= (int) $mr['total_izin'] ?></td>
                                    <td class="py-3 px-3 text-center text-rose-700"><?= (int) $mr['total_alpa'] ?></td>
                                    <td class="py-3 px-3 text-center"><?= (int) $mr['total_ai_verified'] ?></td>
                                    <td class="py-3 px-3 text-center font-black"><?= number_format((float) $mr['attendance_percentage'], 1) ?>%</td>
                                </tr>
                            <?php endforeach; ?>
                        <?php endif; ?>
                    </tbody>
                </table>
            </div>
        </section>

        <!-- Log Presensi Harian -->
        <section class="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
            <h2 class="text-base font-bold text-slate-900">Riwayat Harian — <?= sanitize(month_label_id($selected_month)) ?></h2>
            <div class="overflow-x-auto">
                <table class="w-full text-left text-xs">
                    <thead class="bg-slate-50 text-slate-500 uppercase text-[10px]">
                        <tr>
                            <th class="py-3 px-4">Tanggal</th>
                            <th class="py-3 px-3">Jam Masuk</th>
                            <th class="py-3 px-3">Status</th>
                            <th class="py-3 px-3">Metode</th>
                            <th class="py-3 px-3">Verifikasi AI</th>
                            <th class="py-3 px-3">Catatan / Ringkasan</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100">
                        <?php if (empty($daily_logs)): ?>
                            <tr>
                                <td colspan="6" class="py-6 text-center text-slate-400">Belum ada log kehadiran pada bulan ini.</td>
                            </tr>
                        <?php else: ?>
                            <?php foreach ($daily_logs as $log): ?>
                                <tr>
                                    <td class="py-3 px-4 font-bold whitespace-nowrap"><?= sanitize($log['attendance_date']) ?></td>
                                    <td class="py-3 px-3 whitespace-nowrap"><?= sanitize($log['check_in_time'] ?? '-') ?></td>
                                    <td class="py-3 px-3 font-bold"><?= sanitize($log['status']) ?></td>
                                    <td class="py-3 px-3"><?= sanitize($log['attendance_method']) ?></td>
                                    <td class="py-3 px-3">
                                        <?php if ((int) $log['ai_verified'] === 1): ?>
                                            <span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                                                AI <?= $log['ai_confidence'] !== null ? number_format((float) $log['ai_confidence'], 1) . '%' : '' ?>
                                            </span>
                                        <?php else: ?>
                                            <span class="text-slate-400">Manual / Menunggu</span>
                                        <?php endif; ?>
                                    </td>
                                    <td class="py-3 px-3 text-slate-600"><?= sanitize($log['ai_summary'] ?: ($log['notes'] ?? '-')) ?></td>
                                </tr>
                            <?php endforeach; ?>
                        <?php endif; ?>
                    </tbody>
                </table>
            </div>
        </section>
    </main>

    <script>
        (function () {
            var video = document.getElementById('cameraVideo');
            var canvas = document.getElementById('captureCanvas');
            var preview = document.getElementById('snapshotPreview');
            var placeholder = document.getElementById('cameraPlaceholder');
            var btnStart = document.getElementById('btnStartCam');
            var btnCapture = document.getElementById('btnCapture');
            var btnRetake = document.getElementById('btnRetake');
            var inputData = document.getElementById('snapshotDataInput');
            var stream = null;

            function stopStream() {
                if (stream) {
                    stream.getTracks().forEach(function (t) { t.stop(); });
                    stream = null;
                }
            }

            if (btnStart) {
                btnStart.addEventListener('click', function () {
                    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                        placeholder.innerHTML = '<p class="font-bold text-amber-300">Browser tidak mendukung kamera langsung.</p><p>Silakan gunakan kolom unggah foto di bawah.</p>';
                        return;
                    }
                    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } })
                        .then(function (s) {
                            stopStream();
                            stream = s;
                            video.srcObject = s;
                            video.classList.remove('hidden');
                            preview.classList.add('hidden');
                            placeholder.classList.add('hidden');
                            btnCapture.disabled = false;
                            btnRetake.classList.add('hidden');
                        })
                        .catch(function () {
                            placeholder.innerHTML = '<p class="font-bold text-rose-300">Izin kamera ditolak atau tidak tersedia.</p><p>Gunakan unggah foto sebagai alternatif.</p>';
                        });
                });
            }

            if (btnCapture) {
                btnCapture.addEventListener('click', function () {
                    if (!stream) return;
                    canvas.width = video.videoWidth || 640;
                    canvas.height = video.videoHeight || 480;
                    var ctx = canvas.getContext('2d');
                    if (ctx) {
                        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                        var dataUrl = canvas.toDataURL('image/jpeg', 0.85);
                        inputData.value = dataUrl;
                        preview.src = dataUrl;
                        preview.classList.remove('hidden');
                        video.classList.add('hidden');
                        btnRetake.classList.remove('hidden');
                        btnCapture.disabled = true;
                        stopStream();
                    }
                });
            }

            if (btnRetake) {
                btnRetake.addEventListener('click', function () {
                    inputData.value = '';
                    preview.classList.add('hidden');
                    btnStart.click();
                });
            }

            window.addEventListener('beforeunload', stopStream);
        })();
    </script>
</body>
</html>
