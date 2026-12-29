<?php
require_once __DIR__ . '/../config.php';
check_admin_login();

$msg = '';
$msg_type = 'success';
$allowed_statuses = ['Pending', 'Diverifikasi', 'Lolos Seleksi Administrasi', 'Diterima', 'Cadangan', 'Ditolak'];
$allowed_majors = ['TKJ', 'AKL', 'MP / OTKP', 'BDP', 'TKKR', 'TKR'];
$admin_name = (string) ($_SESSION['admin_name'] ?? $_SESSION['admin_user'] ?? 'Admin PPDB');

if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($pdo) && $pdo instanceof PDO) {
    if (!verify_csrf_token()) {
        security_log_event('CSRF_BLOCKED', 'CSRF ditolak pada admin/ppdb.php');
        $msg = 'Token keamanan tidak valid. Muat ulang halaman lalu coba kembali.';
        $msg_type = 'error';
    } else {
        $action = (string) ($_POST['action'] ?? '');
        $id = (int) ($_POST['id'] ?? 0);

        if ($action === 'update_status' && $id > 0) {
            $status = trim((string) ($_POST['status'] ?? 'Pending'));
            $notes = mb_substr(trim(strip_tags((string) ($_POST['notes'] ?? ''))), 0, 300);
            if (!in_array($status, $allowed_statuses, true)) {
                $msg = 'Status seleksi tidak valid.';
                $msg_type = 'error';
            } else {
                try {
                    $stmt = $pdo->prepare("UPDATE pendaftar_ppdb SET status = ?, notes = ?, verified_by = ?, verified_at = NOW() WHERE id = ?");
                    $stmt->execute([$status, $notes, $admin_name, $id]);
                    security_log_event('PPDB_VERIFIED', "ID={$id} -> {$status} oleh {$admin_name}");
                    $msg = "Verifikasi pendaftar #{$id} diperbarui menjadi: {$status}.";
                } catch (Exception $e) {
                    $msg = 'Gagal memperbarui verifikasi pendaftar.';
                    $msg_type = 'error';
                }
            }
        } elseif ($action === 'edit' && $id > 0) {
            $full_name = mb_substr(trim(strip_tags((string) ($_POST['full_name'] ?? ''))), 0, 150);
            $nisn = mb_substr(trim(strip_tags((string) ($_POST['nisn'] ?? ''))), 0, 30);
            $origin_school = mb_substr(trim(strip_tags((string) ($_POST['origin_school'] ?? ''))), 0, 150);
            $chosen_major = trim((string) ($_POST['chosen_major'] ?? 'TKJ'));
            $parent_name = mb_substr(trim(strip_tags((string) ($_POST['parent_name'] ?? ''))), 0, 150);
            $parent_phone = mb_substr(trim(strip_tags((string) ($_POST['parent_phone'] ?? ''))), 0, 30);
            $avg_score = (float) ($_POST['average_score'] ?? 0);
            $status = trim((string) ($_POST['status'] ?? 'Pending'));
            $notes = mb_substr(trim(strip_tags((string) ($_POST['notes'] ?? ''))), 0, 300);

            if ($full_name === '' || $nisn === '' || !in_array($status, $allowed_statuses, true)) {
                $msg = 'Data edit tidak valid. Pastikan NISN, Nama, dan Status terisi benar.';
                $msg_type = 'error';
            } else {
                try {
                    $stmt = $pdo->prepare("UPDATE pendaftar_ppdb SET full_name = ?, nisn = ?, origin_school = ?, chosen_major = ?, parent_name = ?, parent_phone = ?, average_score = ?, status = ?, notes = ? WHERE id = ?");
                    $stmt->execute([$full_name, $nisn, $origin_school, $chosen_major, $parent_name, $parent_phone, $avg_score, $status, $notes, $id]);
                    $msg = "Data pendaftar {$full_name} berhasil diperbarui.";
                } catch (Exception $e) {
                    $msg = 'Gagal menyimpan perubahan data pendaftar.';
                    $msg_type = 'error';
                }
            }
        } elseif ($action === 'delete' && $id > 0) {
            try {
                $stmt = $pdo->prepare("DELETE FROM pendaftar_ppdb WHERE id = ?");
                $stmt->execute([$id]);
                security_log_event('PPDB_DELETED', "ID={$id} dihapus oleh {$admin_name}");
                $msg = "Data pendaftar #{$id} berhasil dihapus.";
            } catch (Exception $e) {
                $msg = 'Gagal menghapus data pendaftar.';
                $msg_type = 'error';
            }
        }
    }
}

$applicants = [];
if (isset($pdo) && $pdo instanceof PDO) {
    try {
        $stmt = $pdo->query("SELECT * FROM pendaftar_ppdb ORDER BY created_at DESC");
        $applicants = $stmt->fetchAll(PDO::FETCH_ASSOC);
    } catch (Exception $e) {
        $applicants = [];
    }
}

// Ekspor Excel (.xls) berborder rapi (aman dari formula injection)
if (isset($_GET['export']) && $_GET['export'] === 'excel') {
    header('Content-Type: application/vnd.ms-excel; charset=utf-8');
    header('Content-Disposition: attachment; filename="rekap_ppdb_' . date('Y-m-d') . '.xls"');
    header('X-Content-Type-Options: nosniff');
    echo "\xEF\xBB\xBF";
    echo '<html><head><meta charset="UTF-8"><style>table{border-collapse:collapse;}th,td{border:0.5pt solid #334155;padding:6px;font-family:Calibri,Arial,sans-serif;font-size:11px;}th{background:#0F4374;color:#fff;font-weight:700;}</style></head><body>';
    echo '<h3>REKAPITULASI PENDAFTAR PPDB - SMK YAPEK GOMBONG</h3><table><thead><tr><th>No</th><th>No. Registrasi</th><th>Nama Lengkap</th><th>NISN</th><th>Asal Sekolah</th><th>Jurusan</th><th>Nama Ortu</th><th>No. WhatsApp</th><th>Nilai Rapor</th><th>Status</th><th>Diverifikasi Oleh</th></tr></thead><tbody>';
    foreach ($applicants as $i => $row) {
        echo '<tr>';
        echo '<td>' . ($i + 1) . '</td>';
        foreach (['registration_number', 'full_name', 'nisn', 'origin_school', 'chosen_major', 'parent_name', 'parent_phone', 'average_score', 'status', 'verified_by'] as $col) {
            echo '<td style="mso-number-format:\'@\';">' . htmlspecialchars(sanitize_csv_cell($row[$col] ?? '-'), ENT_QUOTES, 'UTF-8') . '</td>';
        }
        echo '</tr>';
    }
    echo '</tbody></table></body></html>';
    exit;
}
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Kelola PPDB - SMK YAPEK GOMBONG</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
    <style>
        body { font-family: 'Plus Jakarta Sans', sans-serif; }
        @media print {
            .no-print { display: none !important; }
            body { background: #fff !important; }
            table { border-collapse: collapse !important; width: 100% !important; }
            th, td { border: 1px solid #1e293b !important; padding: 6px !important; font-size: 10px !important; }
            th { background: #0F4374 !important; color: #fff !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
    </style>
</head>
<body class="bg-slate-100 text-slate-800 antialiased min-h-screen">

    <header class="no-print bg-[#0F4374] text-white py-3.5 px-4 sm:px-8 flex flex-wrap items-center justify-between gap-3 shadow-md">
        <div class="flex items-center gap-3 text-sm">
            <a href="index.php" class="text-amber-400 font-bold hover:underline">← Dashboard</a>
            <span class="text-slate-300">/</span>
            <span class="text-white font-bold">Rekapitulasi Pendaftar PPDB</span>
        </div>
        <div class="flex items-center gap-2 text-xs">
            <button type="button" onclick="window.print()" class="px-3 py-1.5 rounded-lg bg-white text-[#0F4374] font-bold">🖨️ Cetak / PDF</button>
            <a href="ppdb.php?export=excel" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold">📊 Ekspor Excel</a>
            <a href="logout.php" class="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold">Logout</a>
        </div>
    </header>

    <div class="max-w-7xl mx-auto p-4 sm:p-8 space-y-6">
        <?php if (!empty($msg)): ?>
            <div class="no-print p-4 rounded-2xl border text-sm font-semibold <?= $msg_type === 'error' ? 'bg-rose-50 border-rose-300 text-rose-800' : 'bg-emerald-50 border-emerald-300 text-emerald-800' ?>">
                <?= htmlspecialchars($msg, ENT_QUOTES, 'UTF-8') ?>
            </div>
        <?php endif; ?>

        <div class="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
            <div class="border-b pb-3">
                <h1 class="text-xl font-black text-slate-900">Rekap Pendaftar PPDB (<?= count($applicants) ?> Data)</h1>
                <p class="text-xs text-slate-500">SMK YAPEK Gombong • Dilengkapi aksi Verifikasi, Edit, Hapus, Cetak Printer, Excel &amp; PDF berborder rapi.</p>
            </div>

            <div class="overflow-x-auto">
                <table class="w-full text-left text-xs border-collapse">
                    <thead>
                        <tr class="bg-slate-100 text-slate-700 uppercase text-[10px]">
                            <th class="p-2.5 border border-slate-300 text-center">No</th>
                            <th class="p-2.5 border border-slate-300">No. Reg &amp; Nama</th>
                            <th class="p-2.5 border border-slate-300">NISN</th>
                            <th class="p-2.5 border border-slate-300">Asal Sekolah</th>
                            <th class="p-2.5 border border-slate-300">Jurusan</th>
                            <th class="p-2.5 border border-slate-300 text-center">Rapor</th>
                            <th class="p-2.5 border border-slate-300 text-center">Status Verifikasi</th>
                            <th class="no-print p-2.5 border border-slate-300 text-center">Menu Aksi</th>
                        </tr>
                    </thead>
                    <tbody>
                        <?php if (!empty($applicants)): ?>
                            <?php foreach ($applicants as $i => $app): ?>
                            <tr class="hover:bg-slate-50">
                                <td class="p-2.5 border border-slate-200 text-center"><?= $i + 1 ?></td>
                                <td class="p-2.5 border border-slate-200">
                                    <div class="font-bold text-slate-900"><?= htmlspecialchars($app['full_name'], ENT_QUOTES, 'UTF-8') ?></div>
                                    <div class="font-mono text-[10px] text-slate-400"><?= htmlspecialchars($app['registration_number'], ENT_QUOTES, 'UTF-8') ?></div>
                                </td>
                                <td class="p-2.5 border border-slate-200 font-mono"><?= htmlspecialchars($app['nisn'], ENT_QUOTES, 'UTF-8') ?></td>
                                <td class="p-2.5 border border-slate-200"><?= htmlspecialchars($app['origin_school'], ENT_QUOTES, 'UTF-8') ?></td>
                                <td class="p-2.5 border border-slate-200 font-bold text-[#0F4374]"><?= htmlspecialchars($app['chosen_major'], ENT_QUOTES, 'UTF-8') ?></td>
                                <td class="p-2.5 border border-slate-200 text-center"><?= htmlspecialchars((string) $app['average_score'], ENT_QUOTES, 'UTF-8') ?></td>
                                <td class="p-2.5 border border-slate-200 text-center">
                                    <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100"><?= htmlspecialchars($app['status'], ENT_QUOTES, 'UTF-8') ?></span>
                                    <?php if (!empty($app['verified_by'])): ?>
                                        <div class="text-[9px] text-slate-400">oleh <?= htmlspecialchars($app['verified_by'], ENT_QUOTES, 'UTF-8') ?></div>
                                    <?php endif; ?>
                                </td>
                                <td class="no-print p-2.5 border border-slate-200 text-center whitespace-nowrap">
                                    <div class="inline-flex items-center gap-1">
                                        <form method="POST" action="ppdb.php" class="inline-flex items-center gap-1">
                                            <?= csrf_field() ?>
                                            <input type="hidden" name="action" value="update_status">
                                            <input type="hidden" name="id" value="<?= (int) $app['id'] ?>">
                                            <select name="status" class="px-1.5 py-1 rounded border border-slate-300 text-[10px] bg-white">
                                                <?php foreach ($allowed_statuses as $st): ?>
                                                    <option value="<?= htmlspecialchars($st, ENT_QUOTES, 'UTF-8') ?>" <?= $app['status'] === $st ? 'selected' : '' ?>><?= htmlspecialchars($st, ENT_QUOTES, 'UTF-8') ?></option>
                                                <?php endforeach; ?>
                                            </select>
                                            <button type="submit" class="px-2 py-1 rounded bg-emerald-600 text-white font-bold text-[10px]">Verifikasi</button>
                                        </form>
                                        <button type="button" onclick='openEditModal(<?= json_encode($app, JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_AMP) ?>)' class="px-2 py-1 rounded bg-amber-500 text-slate-950 font-bold text-[10px]">Edit</button>
                                        <form method="POST" action="ppdb.php" onsubmit="return confirm('Hapus data pendaftar ini?');" class="inline">
                                            <?= csrf_field() ?>
                                            <input type="hidden" name="action" value="delete">
                                            <input type="hidden" name="id" value="<?= (int) $app['id'] ?>">
                                            <button type="submit" class="px-2 py-1 rounded bg-rose-600 text-white font-bold text-[10px]">Hapus</button>
                                        </form>
                                    </div>
                                </td>
                            </tr>
                            <?php endforeach; ?>
                        <?php else: ?>
                            <tr><td colspan="8" class="p-6 text-center text-slate-400 border border-slate-200">Belum ada data pendaftar.</td></tr>
                        <?php endif; ?>
                    </tbody>
                </table>
            </div>
        </div>
    </div>

    <!-- Modal Edit Pendaftar -->
    <div id="editModal" class="no-print hidden fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
        <form method="POST" action="ppdb.php" class="bg-white rounded-3xl max-w-xl w-full p-6 space-y-3 shadow-2xl">
            <?= csrf_field() ?>
            <input type="hidden" name="action" value="edit">
            <input type="hidden" name="id" id="edit_id">
            <h2 class="text-base font-black text-slate-900 border-b pb-2">Edit Data Pendaftar PPDB</h2>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div><label class="block font-bold mb-1">Nama Lengkap</label><input type="text" name="full_name" id="edit_name" required class="w-full p-2 border rounded-xl"></div>
                <div><label class="block font-bold mb-1">NISN</label><input type="text" name="nisn" id="edit_nisn" required class="w-full p-2 border rounded-xl"></div>
                <div><label class="block font-bold mb-1">Asal Sekolah</label><input type="text" name="origin_school" id="edit_school" class="w-full p-2 border rounded-xl"></div>
                <div><label class="block font-bold mb-1">Jurusan</label><select name="chosen_major" id="edit_major" class="w-full p-2 border rounded-xl"><?php foreach ($allowed_majors as $m): ?><option value="<?= htmlspecialchars($m, ENT_QUOTES, 'UTF-8') ?>"><?= htmlspecialchars($m, ENT_QUOTES, 'UTF-8') ?></option><?php endforeach; ?></select></div>
                <div><label class="block font-bold mb-1">Nama Ortu</label><input type="text" name="parent_name" id="edit_parent" class="w-full p-2 border rounded-xl"></div>
                <div><label class="block font-bold mb-1">No. WhatsApp</label><input type="text" name="parent_phone" id="edit_phone" class="w-full p-2 border rounded-xl"></div>
                <div><label class="block font-bold mb-1">Nilai Rapor</label><input type="number" step="0.1" name="average_score" id="edit_score" class="w-full p-2 border rounded-xl"></div>
                <div><label class="block font-bold mb-1">Status</label><select name="status" id="edit_status" class="w-full p-2 border rounded-xl"><?php foreach ($allowed_statuses as $st): ?><option value="<?= htmlspecialchars($st, ENT_QUOTES, 'UTF-8') ?>"><?= htmlspecialchars($st, ENT_QUOTES, 'UTF-8') ?></option><?php endforeach; ?></select></div>
                <div class="sm:col-span-2"><label class="block font-bold mb-1">Catatan</label><textarea name="notes" id="edit_notes" rows="2" class="w-full p-2 border rounded-xl"></textarea></div>
            </div>
            <div class="flex justify-end gap-2 pt-2">
                <button type="button" onclick="document.getElementById('editModal').classList.add('hidden')" class="px-4 py-2 rounded-xl border text-xs font-bold">Batal</button>
                <button type="submit" class="px-4 py-2 rounded-xl bg-[#0F4374] text-white text-xs font-bold">Simpan Perubahan</button>
            </div>
        </form>
    </div>

    <script>
        function openEditModal(app) {
            document.getElementById('edit_id').value = app.id || '';
            document.getElementById('edit_name').value = app.full_name || '';
            document.getElementById('edit_nisn').value = app.nisn || '';
            document.getElementById('edit_school').value = app.origin_school || '';
            document.getElementById('edit_major').value = app.chosen_major || 'TKJ';
            document.getElementById('edit_parent').value = app.parent_name || '';
            document.getElementById('edit_phone').value = app.parent_phone || '';
            document.getElementById('edit_score').value = app.average_score || 0;
            document.getElementById('edit_status').value = app.status || 'Pending';
            document.getElementById('edit_notes').value = app.notes || '';
            document.getElementById('editModal').classList.remove('hidden');
        }
    </script>
</body>
</html>
