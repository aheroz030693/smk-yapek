<?php
require_once __DIR__ . '/../config.php';
check_admin_login();

// Unduh template CSV impor siswa
if (isset($_GET['download_template']) && $_GET['download_template'] === '1') {
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="template_import_siswa.csv"');
    echo "\xEF\xBB\xBF";
    echo "NIS,Nama Siswa,Kelas,Jurusan,Tahun Aktif Siswa,No HP Orang Tua (62...)\r\n";
    echo "26271001,Bima Satria Pratama,X TKJ 1,TKJ,2026/2027,6281234567890\r\n";
    echo "26271002,Nadia Putri Lestari,X AKL 1,AKL,2026/2027,6281234567899\r\n";
    echo "26271003,Rizki Ramadhan,XI TKR 1,TKR,2026/2027,6281398765432\r\n";
    exit;
}

// Unduh template CSV impor khusus No HP / WA Orang Tua (awalan 62)
if (isset($_GET['download_wa_template']) && $_GET['download_wa_template'] === '1') {
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="template_import_no_wa_ortu_62.csv"');
    echo "\xEF\xBB\xBF";
    echo "NIS,No HP Orang Tua (62...),Nama Orang Tua\r\n";
    echo "24251001,6281234567891,H. Hendra Alamsyah\r\n";
    echo "24251002,6281234567892,Bambang Suryanto\r\n";
    echo "24251003,6281234567893,Slamet Riyadi\r\n";
    exit;
}

$allowed_modes = ['per_kelas', 'per_siswa', 'riwayat_naik', 'ai_wajah', 'wa_notif'];
$mode = in_array($_GET['mode'] ?? 'per_kelas', $allowed_modes, true) ? (string) $_GET['mode'] : 'per_kelas';
$month = isset($_GET['month']) && preg_match('/^\d{4}-\d{2}$/', (string) $_GET['month']) ? (string) $_GET['month'] : '';
$class_filter = trim((string) ($_GET['kelas'] ?? ''));
$year_filter = trim((string) ($_GET['tahun'] ?? ''));

$flash_success = '';
$flash_error = '';
$db_error = '';

function make_initials_php(string $name): string {
    $parts = preg_split('/\s+/', trim($name));
    if (!$parts || count($parts) === 0 || $parts[0] === '') return 'SW';
    if (count($parts) === 1) return strtoupper(substr($parts[0], 0, 2));
    return strtoupper(substr($parts[0], 0, 1) . substr($parts[count($parts) - 1], 0, 1));
}

function suggest_next_class_php(string $class_name): array {
    $trimmed = trim($class_name);
    if (preg_match('/^(XII|12)(\s+|-)/i', $trimmed)) {
        return ['to_class' => $trimmed, 'action_type' => 'Lulus'];
    }
    if (preg_match('/^XI(\s+|-)/i', $trimmed)) {
        return ['to_class' => preg_replace('/^XI(\s+|-)/i', 'XII$1', $trimmed), 'action_type' => 'Naik Kelas'];
    }
    if (preg_match('/^X(\s+|-)/i', $trimmed)) {
        return ['to_class' => preg_replace('/^X(\s+|-)/i', 'XI$1', $trimmed), 'action_type' => 'Naik Kelas'];
    }
    if (preg_match('/^11(\s+|-)/', $trimmed)) {
        return ['to_class' => preg_replace('/^11(\s+|-)/', '12$1', $trimmed), 'action_type' => 'Naik Kelas'];
    }
    if (preg_match('/^10(\s+|-)/', $trimmed)) {
        return ['to_class' => preg_replace('/^10(\s+|-)/', '11$1', $trimmed), 'action_type' => 'Naik Kelas'];
    }
    return ['to_class' => $trimmed, 'action_type' => 'Naik Kelas'];
}

function normalize_wa_phone_php(string $raw): string {
    $digits = preg_replace('/\D/', '', $raw) ?? '';
    if ($digits === '') return '';
    if (strpos($digits, '620') === 0) return '62' . substr($digits, 3);
    if (strpos($digits, '0') === 0) return '62' . substr($digits, 1);
    if (strpos($digits, '8') === 0) return '62' . $digits;
    return $digits;
}

function is_valid_wa_phone_62_php(string $phone): bool {
    return (bool) preg_match('/^62[0-9]{8,13}$/', $phone);
}

// Proses aksi POST dengan proteksi CSRF
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($pdo) && $pdo instanceof PDO) {
    if (!verify_csrf_token($_POST['csrf_token'] ?? null)) {
        security_log_event('CSRF_FAIL', 'Token CSRF tidak valid pada admin/presensi.php');
        $flash_error = 'Token keamanan (CSRF) tidak valid. Silakan muat ulang halaman.';
    } else {
        $action = (string) ($_POST['action'] ?? '');

        if ($action === 'import_students') {
            $update_dup = !empty($_POST['update_duplicates']);
            $raw_lines = [];

            if (!empty($_FILES['csv_file']['tmp_name']) && is_uploaded_file($_FILES['csv_file']['tmp_name'])) {
                $fname = (string) ($_FILES['csv_file']['name'] ?? '');
                $fsize = (int) ($_FILES['csv_file']['size'] ?? 0);
                $ext = strtolower(pathinfo($fname, PATHINFO_EXTENSION));
                $has_double_ext = (bool) preg_match('/\.(php|php5|php7|php8|phtml|phar|exe|sh|bat|cmd|js|mjs|html?|htaccess)\./i', $fname);
                if (!in_array($ext, ['csv', 'txt', 'tsv'], true) || $has_double_ext) {
                    $flash_error = 'Format file harus .csv, .txt, atau .tsv tanpa ekstensi ganda.';
                } elseif ($fsize <= 0 || $fsize > 2 * 1024 * 1024) {
                    $flash_error = 'Ukuran file impor maksimal 2 MB.';
                } else {
                    $content = (string) file_get_contents($_FILES['csv_file']['tmp_name']);
                    if (stripos($content, '<?php') !== false || stripos($content, '<script') !== false) {
                        security_log_event('IMPORT_BLOCKED', 'Konten berbahaya pada impor siswa: ' . $fname);
                        $flash_error = 'File ditolak karena mengandung skrip berbahaya.';
                    } else {
                        $content = preg_replace('/^\xEF\xBB\xBF/', '', $content);
                        $raw_lines = preg_split('/\r\n|\r|\n/', $content) ?: [];
                    }
                }
            } elseif (trim((string) ($_POST['csv_text'] ?? '')) !== '') {
                $content = (string) $_POST['csv_text'];
                $raw_lines = preg_split('/\r\n|\r|\n/', $content) ?: [];
            } else {
                $flash_error = 'Silakan unggah file CSV atau tempel data siswa terlebih dahulu.';
            }

            if ($flash_error === '' && count($raw_lines) > 0) {
                $non_empty = array_values(array_filter($raw_lines, static fn($l) => trim($l) !== ''));
                if (count($non_empty) > 0) {
                    $sample = $non_empty[0];
                    $delimiter = strpos($sample, "\t") !== false
                        ? "\t"
                        : (substr_count($sample, ';') > substr_count($sample, ',') ? ';' : ',');

                    $inserted = 0;
                    $updated = 0;
                    $skipped = 0;

                    try {
                        $stmt_find = $pdo->prepare("SELECT id FROM sia_siswa WHERE nis = ? LIMIT 1");
                        $stmt_insert = $pdo->prepare("
                            INSERT INTO sia_siswa (nis, full_name, initials, class_name, major_code, academic_year, homeroom_teacher, parent_phone, status)
                            VALUES (?, ?, ?, ?, ?, ?, 'Wali Kelas', ?, 'Aktif')
                        ");
                        $stmt_update = $pdo->prepare("
                            UPDATE sia_siswa
                            SET full_name = ?, initials = ?, class_name = ?, major_code = ?, academic_year = ?, parent_phone = COALESCE(NULLIF(?, ''), parent_phone), status = 'Aktif'
                            WHERE nis = ?
                        ");

                        foreach ($non_empty as $idx => $line) {
                            $cols = str_getcsv($line, $delimiter);
                            $c0 = trim((string) ($cols[0] ?? ''));
                            $c1 = trim((string) ($cols[1] ?? ''));
                            if ($idx === 0 && (strtolower($c0) === 'nis' || stripos($c1, 'nama') !== false)) {
                                continue;
                            }
                            $nis = mb_substr(ltrim($c0, "'\""), 0, 30);
                            $full_name = mb_substr(trim((string) ($cols[1] ?? '')), 0, 150);
                            $class_name = mb_substr(trim((string) ($cols[2] ?? '')), 0, 50);
                            $major_code = strtoupper(mb_substr(trim((string) ($cols[3] ?? '')), 0, 20));
                            $academic_year = mb_substr(trim((string) ($cols[4] ?? '')), 0, 20);
                            $raw_phone = trim((string) ($cols[5] ?? ''));
                            $parent_phone = normalize_wa_phone_php($raw_phone);

                            if ($nis === '' || $full_name === '' || $class_name === '' || $major_code === '' || $academic_year === '') {
                                $skipped++;
                                continue;
                            }
                            if ($raw_phone !== '' && !is_valid_wa_phone_62_php($parent_phone)) {
                                $skipped++;
                                continue;
                            }

                            $stmt_find->execute([$nis]);
                            $exists = $stmt_find->fetchColumn();
                            $initials = make_initials_php($full_name);

                            if ($exists) {
                                if ($update_dup) {
                                    $stmt_update->execute([$full_name, $initials, $class_name, $major_code, $academic_year, $parent_phone, $nis]);
                                    $updated++;
                                } else {
                                    $skipped++;
                                }
                            } else {
                                $stmt_insert->execute([$nis, $full_name, $initials, $class_name, $major_code, $academic_year, $parent_phone]);
                                $inserted++;
                            }
                        }

                        $mode = 'per_siswa';
                        $flash_success = "Import selesai: {$inserted} siswa baru ditambahkan, {$updated} diperbarui, {$skipped} dilewati.";
                    } catch (Throwable $e) {
                        $flash_error = 'Gagal menyimpan data impor siswa. Pastikan database.sql terbaru sudah diimpor.';
                    }
                }
            }
        } elseif ($action === 'promote_students') {
            $selected_ids = $_POST['student_ids'] ?? [];
            $to_classes = $_POST['to_class'] ?? [];
            $action_types = $_POST['action_type'] ?? [];
            $target_year = mb_substr(trim((string) ($_POST['target_academic_year'] ?? '')), 0, 20);
            $notes = mb_substr(trim((string) ($_POST['notes'] ?? 'Kenaikan kelas pergantian tahun ajaran')), 0, 255);
            $promoted_by = (string) ($_SESSION['admin_name'] ?? 'Admin CMS');

            if ($target_year === '' || !is_array($selected_ids) || count($selected_ids) === 0) {
                $flash_error = 'Pilih minimal 1 siswa dan isi tahun ajaran tujuan.';
            } else {
                try {
                    $pdo->beginTransaction();
                    $stmt_get = $pdo->prepare("SELECT id, nis, full_name, class_name, academic_year FROM sia_siswa WHERE id = ? LIMIT 1");
                    $stmt_upd = $pdo->prepare("UPDATE sia_siswa SET class_name = ?, academic_year = ?, status = ? WHERE id = ?");
                    $stmt_log = $pdo->prepare("
                        INSERT INTO sia_riwayat_kenaikan_kelas
                        (siswa_id, nis, full_name, from_class, to_class, from_academic_year, to_academic_year, action_type, promoted_by, notes)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    ");

                    $processed = 0;
                    foreach ($selected_ids as $raw_id) {
                        $sid = (int) $raw_id;
                        if ($sid <= 0) continue;
                        $stmt_get->execute([$sid]);
                        $stu = $stmt_get->fetch(PDO::FETCH_ASSOC);
                        if (!$stu) continue;

                        $act = (string) ($action_types[$sid] ?? 'Naik Kelas');
                        if (!in_array($act, ['Naik Kelas', 'Tinggal Kelas', 'Lulus'], true)) {
                            $act = 'Naik Kelas';
                        }
                        $to_class = $act === 'Tinggal Kelas'
                            ? (string) $stu['class_name']
                            : mb_substr(trim((string) ($to_classes[$sid] ?? $stu['class_name'])), 0, 50);
                        if ($to_class === '') $to_class = (string) $stu['class_name'];

                        $new_status = $act === 'Lulus' ? 'Lulus' : 'Aktif';
                        $new_year = $act === 'Lulus' ? (string) $stu['academic_year'] : $target_year;

                        $stmt_upd->execute([$to_class, $new_year, $new_status, $sid]);
                        $stmt_log->execute([
                            $sid,
                            $stu['nis'],
                            $stu['full_name'],
                            $stu['class_name'],
                            $to_class,
                            $stu['academic_year'],
                            $target_year,
                            $act,
                            $promoted_by,
                            $notes,
                        ]);
                        $processed++;
                    }
                    $pdo->commit();
                    $flash_success = "{$processed} siswa berhasil diproses ke tahun ajaran {$target_year}.";
                    $mode = 'riwayat_naik';
                } catch (Throwable $e) {
                    if ($pdo->inTransaction()) $pdo->rollBack();
                    $flash_error = 'Gagal memproses kenaikan kelas siswa.';
                }
            }
        } elseif ($action === 'delete_student') {
            $sid = (int) ($_POST['siswa_id'] ?? 0);
            if ($sid > 0) {
                try {
                    $stmt_del = $pdo->prepare("DELETE FROM sia_siswa WHERE id = ?");
                    $stmt_del->execute([$sid]);
                    $flash_success = 'Data siswa beserta riwayat presensinya berhasil dihapus.';
                    $mode = 'per_siswa';
                } catch (Throwable $e) {
                    $flash_error = 'Gagal menghapus data siswa.';
                }
            }
        } elseif ($action === 'upload_face_photo') {
            $sid = (int) ($_POST['siswa_id'] ?? 0);
            $mode = 'ai_wajah';
            if ($sid <= 0 || empty($_FILES['face_photo']['tmp_name'])) {
                $flash_error = 'Pilih siswa dan file foto wajah (JPG/PNG/WebP).';
            } else {
                $face_dir = __DIR__ . '/../uploads/wajah/';
                $res = validate_and_store_upload($_FILES['face_photo'], $face_dir, 'wajah_' . $sid, ['jpg', 'jpeg', 'png', 'webp'], 2097152);
                if (!empty($res['ok']) && !empty($res['filename'])) {
                    $rel_path = 'uploads/wajah/' . $res['filename'];
                    $stmt_face = $pdo->prepare("UPDATE sia_siswa SET face_photo_url = ?, face_enrolled_at = NOW() WHERE id = ?");
                    $stmt_face->execute([$rel_path, $sid]);
                    $flash_success = 'Foto referensi wajah siswa berhasil diunggah & diverifikasi aman.';
                } else {
                    $flash_error = (string) ($res['error'] ?? 'Foto wajah gagal diunggah.');
                }
            }
        } elseif ($action === 'delete_face_photo') {
            $sid = (int) ($_POST['siswa_id'] ?? 0);
            $mode = 'ai_wajah';
            if ($sid > 0) {
                $stmt_face = $pdo->prepare("UPDATE sia_siswa SET face_photo_url = NULL, face_enrolled_at = NULL WHERE id = ?");
                $stmt_face->execute([$sid]);
                $flash_success = 'Foto referensi wajah siswa berhasil dihapus.';
            }
        } elseif ($action === 'save_wa_settings') {
            $mode = 'wa_notif';
            $sched = preg_match('/^\d{2}:\d{2}$/', (string) ($_POST['schedule_time'] ?? '')) ? (string) $_POST['schedule_time'] : '08:00';
            $enabled = !empty($_POST['enabled']) ? 1 : 0;
            $notify_present = !empty($_POST['notify_present']) ? 1 : 0;
            $notify_absent = !empty($_POST['notify_absent']) ? 1 : 0;
            $tpl_present = trim((string) ($_POST['template_present'] ?? ''));
            $tpl_absent = trim((string) ($_POST['template_absent'] ?? ''));
            try {
                $stmt_wa = $pdo->prepare("
                    UPDATE sia_wa_pengaturan
                    SET schedule_time = ?, enabled = ?, notify_present = ?, notify_absent = ?, template_present = ?, template_absent = ?
                    WHERE id = 1
                ");
                $stmt_wa->execute([$sched, $enabled, $notify_present, $notify_absent, $tpl_present, $tpl_absent]);
                $flash_success = "Pengaturan jadwal notifikasi WA otomatis ({$sched} WIB) berhasil disimpan.";
            } catch (Throwable $e) {
                $flash_error = 'Gagal menyimpan pengaturan WA. Pastikan database.sql terbaru sudah diimpor.';
            }
        } elseif ($action === 'update_parent_phone') {
            $mode = 'wa_notif';
            $sid = (int) ($_POST['siswa_id'] ?? 0);
            $raw_ph = trim((string) ($_POST['parent_phone'] ?? ''));
            $phone = normalize_wa_phone_php($raw_ph);
            if ($raw_ph !== '' && !is_valid_wa_phone_62_php($phone)) {
                $flash_error = 'No HP Orang Tua harus valid dengan awalan 62 (10–15 digit angka).';
            } elseif ($sid > 0) {
                $stmt_ph = $pdo->prepare("UPDATE sia_siswa SET parent_phone = ? WHERE id = ?");
                $stmt_ph->execute([$phone, $sid]);
                $flash_success = 'Nomor WhatsApp orang tua berhasil diperbarui (format 62...).';
            }
        } elseif ($action === 'import_parent_phones') {
            $mode = 'wa_notif';
            $raw_lines = [];
            if (!empty($_FILES['wa_csv_file']['tmp_name']) && is_uploaded_file($_FILES['wa_csv_file']['tmp_name'])) {
                $fname = (string) ($_FILES['wa_csv_file']['name'] ?? '');
                $fsize = (int) ($_FILES['wa_csv_file']['size'] ?? 0);
                $ext = strtolower(pathinfo($fname, PATHINFO_EXTENSION));
                $has_double_ext = (bool) preg_match('/\.(php|php5|php7|php8|phtml|phar|exe|sh|bat|cmd|js|mjs|html?|htaccess)\./i', $fname);
                if (!in_array($ext, ['csv', 'txt', 'tsv'], true) || $has_double_ext) {
                    $flash_error = 'Format file harus .csv, .txt, atau .tsv tanpa ekstensi ganda.';
                } elseif ($fsize <= 0 || $fsize > 2 * 1024 * 1024) {
                    $flash_error = 'Ukuran file impor maksimal 2 MB.';
                } else {
                    $content = (string) file_get_contents($_FILES['wa_csv_file']['tmp_name']);
                    if (stripos($content, '<?php') !== false || stripos($content, '<script') !== false) {
                        security_log_event('IMPORT_BLOCKED', 'Konten berbahaya pada impor no WA: ' . $fname);
                        $flash_error = 'File ditolak karena mengandung skrip berbahaya.';
                    } else {
                        $content = preg_replace('/^\xEF\xBB\xBF/', '', $content);
                        $raw_lines = preg_split('/\r\n|\r|\n/', $content) ?: [];
                    }
                }
            } elseif (trim((string) ($_POST['wa_csv_text'] ?? '')) !== '') {
                $raw_lines = preg_split('/\r\n|\r|\n/', (string) $_POST['wa_csv_text']) ?: [];
            } else {
                $flash_error = 'Unggah file CSV atau tempel daftar NIS dan No HP Orang Tua terlebih dahulu.';
            }

            if ($flash_error === '' && count($raw_lines) > 0) {
                $non_empty = array_values(array_filter($raw_lines, static fn($l) => trim($l) !== ''));
                if (count($non_empty) > 0) {
                    $sample = $non_empty[0];
                    $delimiter = strpos($sample, "\t") !== false
                        ? "\t"
                        : (substr_count($sample, ';') > substr_count($sample, ',') ? ';' : ',');
                    $updated_ph = 0;
                    $skipped_ph = 0;
                    try {
                        $stmt_upd_ph = $pdo->prepare("
                            UPDATE sia_siswa
                            SET parent_phone = ?, parent_name = COALESCE(NULLIF(?, ''), parent_name)
                            WHERE nis = ?
                        ");
                        foreach ($non_empty as $idx => $line) {
                            $cols = str_getcsv($line, $delimiter);
                            $c0 = trim((string) ($cols[0] ?? ''));
                            $c1 = trim((string) ($cols[1] ?? ''));
                            if ($idx === 0 && (strtolower($c0) === 'nis' || stripos($c1, 'hp') !== false || stripos($c1, 'wa') !== false)) {
                                continue;
                            }
                            $nis = mb_substr(ltrim($c0, "'\""), 0, 30);
                            $phone = normalize_wa_phone_php($c1);
                            $parent_name = mb_substr(trim((string) ($cols[2] ?? '')), 0, 150);
                            if ($nis === '' || !is_valid_wa_phone_62_php($phone)) {
                                $skipped_ph++;
                                continue;
                            }
                            $stmt_upd_ph->execute([$phone, $parent_name, $nis]);
                            if ($stmt_upd_ph->rowCount() > 0) {
                                $updated_ph++;
                            } else {
                                $skipped_ph++;
                            }
                        }
                        $flash_success = "Impor No HP Orang Tua (62) selesai: {$updated_ph} siswa diperbarui, {$skipped_ph} dilewati/tidak cocok.";
                    } catch (Throwable $e) {
                        $flash_error = 'Gagal menyimpan impor nomor WA. Pastikan database.sql terbaru sudah diimpor.';
                    }
                }
            }
        } elseif ($action === 'trigger_wa_now') {
            $mode = 'wa_notif';
            $today_wa = date('Y-m-d');
            try {
                $wa_cfg = $pdo->query("SELECT * FROM sia_wa_pengaturan WHERE id = 1 LIMIT 1")->fetch(PDO::FETCH_ASSOC);
                if ($wa_cfg) {
                    $gw_url = (string) (getenv('WHATSAPP_GATEWAY_URL') ?: '');
                    $gw_tok = (string) (getenv('WHATSAPP_API_TOKEN') ?: '');
                    $live = strpos($gw_url, 'https://') === 0 && $gw_tok !== '';
                    $school_info = get_school_identity($pdo);
                    $school_label = (string) ($school_info['name'] ?? 'SMK YAPEK GOMBONG');

                    $stmt_q = $pdo->prepare("
                        SELECT s.id AS siswa_id, s.nis, s.full_name, s.class_name, s.parent_phone, p.status AS att_status, p.check_in_time
                        FROM sia_siswa s
                        LEFT JOIN sia_presensi p ON p.siswa_id = s.id AND p.attendance_date = ?
                        WHERE s.status = 'Aktif'
                    ");
                    $stmt_q->execute([$today_wa]);
                    $rows_wa = $stmt_q->fetchAll(PDO::FETCH_ASSOC);

                    $stmt_ins = $pdo->prepare("
                        INSERT INTO sia_wa_log
                        (siswa_id, nis, full_name, class_name, parent_phone, notification_date, scheduled_time, attendance_status, message_body, delivery_status, gateway_response)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        ON DUPLICATE KEY UPDATE delivery_status = VALUES(delivery_status), gateway_response = VALUES(gateway_response), message_body = VALUES(message_body), sent_at = NOW()
                    ");
                    $count_sent = 0;
                    foreach ($rows_wa as $rw) {
                        $st = $rw['att_status'] ? (string) $rw['att_status'] : 'Tidak Hadir';
                        $is_p = in_array($st, ['Hadir', 'Terlambat'], true);
                        if (($is_p && (int) $wa_cfg['notify_present'] !== 1) || (!$is_p && (int) $wa_cfg['notify_absent'] !== 1)) {
                            continue;
                        }
                        $ph = normalize_wa_phone_php((string) ($rw['parent_phone'] ?? ''));
                        $tpl = $is_p ? (string) $wa_cfg['template_present'] : (string) $wa_cfg['template_absent'];
                        $msg = strtr($tpl, [
                            '{nama}' => (string) $rw['full_name'],
                            '{nis}' => (string) ($rw['nis'] ?: '-'),
                            '{kelas}' => (string) $rw['class_name'],
                            '{status}' => $st,
                            '{tanggal}' => $today_wa,
                            '{jam}' => $rw['check_in_time'] ? substr((string) $rw['check_in_time'], 0, 5) : '-',
                            '{jadwal}' => (string) ($wa_cfg['schedule_time'] ?: '08:00'),
                            '{sekolah}' => $school_label,
                        ]);
                        $d_status = ($ph === '' || strlen($ph) < 9) ? 'Gagal' : ($live ? 'Terkirim' : 'Simulasi');
                        $g_resp = ($ph === '' || strlen($ph) < 9)
                            ? 'Nomor WA belum diisi atau tidak valid.'
                            : ($live ? 'Diproses via gateway server.' : 'Dicatat mode simulasi (gunakan tombol Buka WA atau atur WHATSAPP_GATEWAY_URL).');
                        $stmt_ins->execute([
                            (int) $rw['siswa_id'],
                            (string) ($rw['nis'] ?: ''),
                            (string) $rw['full_name'],
                            (string) $rw['class_name'],
                            $ph !== '' ? $ph : '-',
                            $today_wa,
                            ((string) ($wa_cfg['schedule_time'] ?: '08:00')) . ' WIB',
                            $st,
                            $msg,
                            $d_status,
                            $g_resp,
                        ]);
                        $count_sent++;
                    }
                    $pdo->prepare("UPDATE sia_wa_pengaturan SET last_run_date = ? WHERE id = 1")->execute([$today_wa]);
                    $flash_success = "Batch notifikasi WA berhasil dicatat untuk {$count_sent} siswa (mode: " . ($live ? 'Gateway Aktif' : 'Simulasi Lokal') . ").";
                }
            } catch (Throwable $e) {
                $flash_error = 'Gagal memproses batch notifikasi WA.';
            }
        }
    }
}

$class_rows = [];
$student_rows = [];
$promotion_rows = [];
$all_active_students = [];
$classes = [];
$years = [];
$months = [];

if (isset($pdo) && $pdo instanceof PDO) {
    try {
        $months = $pdo->query("SELECT DISTINCT period_month FROM sia_presensi_rekap_bulanan ORDER BY period_month DESC")->fetchAll(PDO::FETCH_COLUMN);
        $classes = $pdo->query("SELECT DISTINCT class_name FROM sia_siswa ORDER BY class_name ASC")->fetchAll(PDO::FETCH_COLUMN);
        $years = $pdo->query("SELECT DISTINCT academic_year FROM sia_siswa WHERE academic_year IS NOT NULL AND academic_year <> '' ORDER BY academic_year DESC")->fetchAll(PDO::FETCH_COLUMN);

        $all_active_students = $pdo->query("SELECT id, nis, full_name, class_name, major_code, academic_year, parent_phone, face_photo_url, face_enrolled_at FROM sia_siswa WHERE status = 'Aktif' ORDER BY class_name ASC, full_name ASC")->fetchAll(PDO::FETCH_ASSOC);

        if ($month !== '') {
            $stmt_c = $pdo->prepare("SELECT * FROM v_rekap_presensi_per_kelas WHERE period_month = ? ORDER BY class_name ASC");
            $stmt_c->execute([$month]);
            $class_rows = $stmt_c->fetchAll(PDO::FETCH_ASSOC);
        } else {
            $class_rows = $pdo->query("SELECT * FROM v_rekap_presensi_per_kelas ORDER BY period_month DESC, class_name ASC")->fetchAll(PDO::FETCH_ASSOC);
        }

        // Query siswa dengan agregasi presensi (agar siswa baru impor tetap tampil walau belum ada presensi)
        $sql_s = "
            SELECT
                s.id AS siswa_id,
                s.nis,
                s.nisn,
                s.full_name,
                s.class_name,
                s.major_code,
                s.academic_year,
                s.status,
                COALESCE(SUM(r.total_days), 0) AS total_days,
                COALESCE(SUM(r.total_hadir), 0) AS total_hadir,
                COALESCE(SUM(r.total_terlambat), 0) AS total_terlambat,
                COALESCE(SUM(r.total_sakit), 0) AS total_sakit,
                COALESCE(SUM(r.total_izin), 0) AS total_izin,
                COALESCE(SUM(r.total_alpa), 0) AS total_alpa,
                COALESCE(SUM(r.total_ai_verified), 0) AS total_ai_verified,
                ROUND(CASE WHEN COALESCE(SUM(r.total_days), 0) > 0 THEN ((COALESCE(SUM(r.total_hadir), 0) + COALESCE(SUM(r.total_terlambat), 0)) * 100.0 / SUM(r.total_days)) ELSE 0 END, 1) AS attendance_percentage
            FROM sia_siswa s
            LEFT JOIN sia_presensi_rekap_bulanan r
                ON r.siswa_id = s.id" . ($month !== '' ? " AND r.period_month = ?" : "") . "
            WHERE 1=1
        ";
        $params = [];
        if ($month !== '') $params[] = $month;
        if ($class_filter !== '') {
            $sql_s .= " AND s.class_name = ?";
            $params[] = $class_filter;
        }
        if ($year_filter !== '') {
            $sql_s .= " AND s.academic_year = ?";
            $params[] = $year_filter;
        }
        $sql_s .= " GROUP BY s.id, s.nis, s.nisn, s.full_name, s.class_name, s.major_code, s.academic_year, s.status ORDER BY s.class_name ASC, s.full_name ASC";
        $stmt_s = $pdo->prepare($sql_s);
        $stmt_s->execute($params);
        $student_rows = $stmt_s->fetchAll(PDO::FETCH_ASSOC);

        $promotion_rows = $pdo->query("SELECT * FROM sia_riwayat_kenaikan_kelas ORDER BY promoted_at DESC, id DESC LIMIT 200")->fetchAll(PDO::FETCH_ASSOC);
        $wa_settings = $pdo->query("SELECT * FROM sia_wa_pengaturan WHERE id = 1 LIMIT 1")->fetch(PDO::FETCH_ASSOC) ?: null;
        $wa_logs = $pdo->query("SELECT * FROM sia_wa_log ORDER BY notification_date DESC, id DESC LIMIT 100")->fetchAll(PDO::FETCH_ASSOC);
    } catch (Throwable $e) {
        $db_error = 'Pastikan database.sql terbaru (30 tabel, 7 views, 3 triggers) sudah diimpor.';
    }
}

if (isset($_GET['export']) && $_GET['export'] === 'excel') {
    header('Content-Type: application/vnd.ms-excel; charset=utf-8');
    header('Content-Disposition: attachment; filename="rekap_presensi_' . $mode . '_' . date('Y-m-d') . '.xls"');
    echo "\xEF\xBB\xBF";
    echo '<html><head><meta charset="UTF-8"><style>table{border-collapse:collapse;}th,td{border:0.5pt solid #334155;padding:6px;font-family:Calibri,Arial,sans-serif;font-size:11px;}th{background:#0F4374;color:#fff;font-weight:700;}</style></head><body>';
    if ($mode === 'per_kelas') {
        echo '<h3>REKAP PRESENSI PER KELAS - SMK YAPEK GOMBONG</h3><table><thead><tr><th>No</th><th>Kelas</th><th>Periode</th><th>Wali Kelas</th><th>Hadir</th><th>Terlambat</th><th>Sakit</th><th>Izin</th><th>Alpa</th><th>AI Verified</th><th>% Hadir</th></tr></thead><tbody>';
        foreach ($class_rows as $i => $r) {
            echo '<tr><td>' . ($i + 1) . '</td>';
            foreach (['class_name', 'period_month', 'homeroom_teacher', 'total_hadir', 'total_terlambat', 'total_sakit', 'total_izin', 'total_alpa', 'total_ai_verified', 'attendance_percentage'] as $col) {
                echo '<td>' . htmlspecialchars(sanitize_csv_cell($r[$col] ?? '-'), ENT_QUOTES, 'UTF-8') . '</td>';
            }
            echo '</tr>';
        }
    } elseif ($mode === 'riwayat_naik') {
        echo '<h3>RIWAYAT KENAIKAN KELAS - SMK YAPEK GOMBONG</h3><table><thead><tr><th>No</th><th>Waktu</th><th>NIS</th><th>Nama Siswa</th><th>Kelas Asal</th><th>Kelas Tujuan</th><th>Tahun Asal</th><th>Tahun Tujuan</th><th>Aksi</th><th>Catatan</th></tr></thead><tbody>';
        foreach ($promotion_rows as $i => $r) {
            echo '<tr><td>' . ($i + 1) . '</td>';
            foreach (['promoted_at', 'nis', 'full_name', 'from_class', 'to_class', 'from_academic_year', 'to_academic_year', 'action_type', 'notes'] as $col) {
                echo '<td style="mso-number-format:\'@\';">' . htmlspecialchars(sanitize_csv_cell($r[$col] ?? '-'), ENT_QUOTES, 'UTF-8') . '</td>';
            }
            echo '</tr>';
        }
    } else {
        echo '<h3>REKAP PRESENSI PER SISWA - SMK YAPEK GOMBONG</h3><table><thead><tr><th>No</th><th>NIS</th><th>Nama Siswa</th><th>Kelas</th><th>Jurusan</th><th>Tahun Aktif</th><th>Status</th><th>Hadir</th><th>Terlambat</th><th>Sakit</th><th>Izin</th><th>Alpa</th><th>% Hadir</th></tr></thead><tbody>';
        foreach ($student_rows as $i => $r) {
            echo '<tr><td>' . ($i + 1) . '</td>';
            foreach (['nis', 'full_name', 'class_name', 'major_code', 'academic_year', 'status', 'total_hadir', 'total_terlambat', 'total_sakit', 'total_izin', 'total_alpa', 'attendance_percentage'] as $col) {
                echo '<td style="mso-number-format:\'@\';">' . htmlspecialchars(sanitize_csv_cell($r[$col] ?? '-'), ENT_QUOTES, 'UTF-8') . '</td>';
            }
            echo '</tr>';
        }
    }
    echo '</tbody></table></body></html>';
    exit;
}

$default_next_year = (date('Y') + 1) . '/' . (date('Y') + 2);
if (count($years) > 0 && preg_match('/^(\d{4})\s*\/\s*(\d{4})$/', (string) $years[0], $ym)) {
    $default_next_year = ((int) $ym[1] + 1) . '/' . ((int) $ym[2] + 1);
}
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Rekap Presensi, Import &amp; Kenaikan Kelas - SMK YAPEK GOMBONG</title>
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
            <span class="text-white font-bold">Presensi, Import Siswa &amp; Kenaikan Kelas</span>
        </div>
        <div class="flex flex-wrap items-center gap-2 text-xs">
            <button type="button" onclick="openModal('modalImport')" class="px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 font-black">⬆ Import Siswa</button>
            <button type="button" onclick="openModal('modalPromote')" class="px-3 py-1.5 rounded-lg bg-sky-500 text-white font-bold">↗ Naik Kelas</button>
            <button type="button" onclick="window.print()" class="px-3 py-1.5 rounded-lg bg-white text-[#0F4374] font-bold">🖨 Cetak / PDF</button>
            <a href="presensi.php?mode=<?= urlencode($mode) ?>&month=<?= urlencode($month) ?>&kelas=<?= urlencode($class_filter) ?>&tahun=<?= urlencode($year_filter) ?>&export=excel" class="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold">📊 Excel</a>
            <a href="logout.php" class="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold">Logout</a>
        </div>
    </header>

    <div class="max-w-7xl mx-auto p-4 sm:p-8 space-y-5">
        <?php if ($flash_success !== ''): ?>
            <div class="no-print p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold"><?= htmlspecialchars($flash_success, ENT_QUOTES, 'UTF-8') ?></div>
        <?php endif; ?>
        <?php if ($flash_error !== ''): ?>
            <div class="no-print p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold"><?= htmlspecialchars($flash_error, ENT_QUOTES, 'UTF-8') ?></div>
        <?php endif; ?>
        <?php if ($db_error !== ''): ?>
            <div class="no-print p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold"><?= htmlspecialchars($db_error, ENT_QUOTES, 'UTF-8') ?></div>
        <?php endif; ?>

        <div class="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
                <div>
                    <h1 class="text-xl font-black text-slate-900">
                        <?= $mode === 'per_kelas' ? 'Rekap Presensi Per Kelas' : ($mode === 'riwayat_naik' ? 'Riwayat Kenaikan Kelas & Kelulusan' : ($mode === 'ai_wajah' ? 'Foto Referensi AI Wajah Siswa' : ($mode === 'wa_notif' ? 'Notifikasi WA Orang Tua (08.00 WIB)' : 'Rekap Presensi & Data Per Siswa'))) ?>
                    </h1>
                    <p class="text-xs text-slate-500">Database MySQL: <code>sia_siswa</code>, <code>sia_presensi_rekap_bulanan</code>, <code>sia_wa_pengaturan</code> &amp; <code>sia_wa_log</code></p>
                </div>
                <div class="no-print flex flex-wrap items-center gap-2 text-xs">
                    <a href="presensi.php?mode=per_kelas" class="px-3 py-1.5 rounded-xl font-bold <?= $mode === 'per_kelas' ? 'bg-[#0F4374] text-white' : 'bg-slate-100 text-slate-700' ?>">Per Kelas</a>
                    <a href="presensi.php?mode=per_siswa" class="px-3 py-1.5 rounded-xl font-bold <?= $mode === 'per_siswa' ? 'bg-[#0F4374] text-white' : 'bg-slate-100 text-slate-700' ?>">Per Siswa</a>
                    <a href="presensi.php?mode=riwayat_naik" class="px-3 py-1.5 rounded-xl font-bold <?= $mode === 'riwayat_naik' ? 'bg-[#0F4374] text-white' : 'bg-slate-100 text-slate-700' ?>">Riwayat Naik Kelas</a>
                    <a href="presensi.php?mode=ai_wajah" class="px-3 py-1.5 rounded-xl font-bold <?= $mode === 'ai_wajah' ? 'bg-[#0F4374] text-white' : 'bg-slate-100 text-slate-700' ?>">AI Wajah</a>
                    <a href="presensi.php?mode=wa_notif" class="px-3 py-1.5 rounded-xl font-bold <?= $mode === 'wa_notif' ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-700' ?>">WA 08.00 WIB</a>

                    <?php if ($mode === 'per_kelas' || $mode === 'per_siswa'): ?>
                        <form method="GET" class="flex flex-wrap items-center gap-1.5">
                            <input type="hidden" name="mode" value="<?= htmlspecialchars($mode, ENT_QUOTES, 'UTF-8') ?>">
                            <select name="month" class="px-2 py-1.5 rounded-xl border">
                                <option value="">Semua Bulan</option>
                                <?php foreach ($months as $m): ?>
                                    <option value="<?= htmlspecialchars($m, ENT_QUOTES, 'UTF-8') ?>" <?= $month === $m ? 'selected' : '' ?>><?= htmlspecialchars($m, ENT_QUOTES, 'UTF-8') ?></option>
                                <?php endforeach; ?>
                            </select>
                            <?php if ($mode === 'per_siswa'): ?>
                                <select name="tahun" class="px-2 py-1.5 rounded-xl border">
                                    <option value="">Semua Tahun</option>
                                    <?php foreach ($years as $y): ?>
                                        <option value="<?= htmlspecialchars($y, ENT_QUOTES, 'UTF-8') ?>" <?= $year_filter === $y ? 'selected' : '' ?>><?= htmlspecialchars($y, ENT_QUOTES, 'UTF-8') ?></option>
                                    <?php endforeach; ?>
                                </select>
                                <select name="kelas" class="px-2 py-1.5 rounded-xl border">
                                    <option value="">Semua Kelas</option>
                                    <?php foreach ($classes as $c): ?>
                                        <option value="<?= htmlspecialchars($c, ENT_QUOTES, 'UTF-8') ?>" <?= $class_filter === $c ? 'selected' : '' ?>><?= htmlspecialchars($c, ENT_QUOTES, 'UTF-8') ?></option>
                                    <?php endforeach; ?>
                                </select>
                            <?php endif; ?>
                            <button type="submit" class="px-3 py-1.5 rounded-xl bg-amber-400 text-slate-950 font-bold">Filter</button>
                        </form>
                    <?php endif; ?>
                </div>
            </div>

            <div class="overflow-x-auto">
                <?php if ($mode === 'per_kelas'): ?>
                    <table class="w-full text-left text-xs border-collapse">
                        <thead>
                            <tr class="bg-slate-100 text-slate-700 uppercase text-[10px]">
                                <th class="p-2.5 border border-slate-300 text-center">No</th>
                                <th class="p-2.5 border border-slate-300">Kelas</th>
                                <th class="p-2.5 border border-slate-300 text-center">Periode</th>
                                <th class="p-2.5 border border-slate-300">Wali Kelas</th>
                                <th class="p-2.5 border border-slate-300 text-center">Hadir</th>
                                <th class="p-2.5 border border-slate-300 text-center">Terlambat</th>
                                <th class="p-2.5 border border-slate-300 text-center">Sakit</th>
                                <th class="p-2.5 border border-slate-300 text-center">Izin</th>
                                <th class="p-2.5 border border-slate-300 text-center">Alpa</th>
                                <th class="p-2.5 border border-slate-300 text-center">AI</th>
                                <th class="p-2.5 border border-slate-300 text-center">% Hadir</th>
                            </tr>
                        </thead>
                        <tbody>
                            <?php foreach ($class_rows as $i => $r): ?>
                                <tr>
                                    <td class="p-2.5 border border-slate-200 text-center"><?= $i + 1 ?></td>
                                    <td class="p-2.5 border border-slate-200 font-bold text-[#0F4374]">
                                        <a href="presensi.php?mode=per_siswa&kelas=<?= urlencode($r['class_name']) ?>&month=<?= urlencode((string) ($r['period_month'] ?? '')) ?>" class="hover:underline">
                                            <?= htmlspecialchars($r['class_name'], ENT_QUOTES, 'UTF-8') ?>
                                        </a>
                                    </td>
                                    <td class="p-2.5 border border-slate-200 text-center"><?= htmlspecialchars((string) ($r['period_month'] ?? '-'), ENT_QUOTES, 'UTF-8') ?></td>
                                    <td class="p-2.5 border border-slate-200"><?= htmlspecialchars((string) $r['homeroom_teacher'], ENT_QUOTES, 'UTF-8') ?></td>
                                    <td class="p-2.5 border border-slate-200 text-center font-bold text-emerald-700"><?= (int) $r['total_hadir'] ?></td>
                                    <td class="p-2.5 border border-slate-200 text-center font-bold text-amber-700"><?= (int) $r['total_terlambat'] ?></td>
                                    <td class="p-2.5 border border-slate-200 text-center"><?= (int) $r['total_sakit'] ?></td>
                                    <td class="p-2.5 border border-slate-200 text-center"><?= (int) $r['total_izin'] ?></td>
                                    <td class="p-2.5 border border-slate-200 text-center"><?= (int) $r['total_alpa'] ?></td>
                                    <td class="p-2.5 border border-slate-200 text-center"><?= (int) $r['total_ai_verified'] ?></td>
                                    <td class="p-2.5 border border-slate-200 text-center font-black"><?= number_format((float) $r['attendance_percentage'], 1) ?>%</td>
                                </tr>
                            <?php endforeach; ?>
                        </tbody>
                    </table>
                <?php elseif ($mode === 'riwayat_naik'): ?>
                    <table class="w-full text-left text-xs border-collapse">
                        <thead>
                            <tr class="bg-slate-100 text-slate-700 uppercase text-[10px]">
                                <th class="p-2.5 border border-slate-300 text-center">No</th>
                                <th class="p-2.5 border border-slate-300">Waktu</th>
                                <th class="p-2.5 border border-slate-300">NIS</th>
                                <th class="p-2.5 border border-slate-300">Nama Siswa</th>
                                <th class="p-2.5 border border-slate-300 text-center">Kelas Asal</th>
                                <th class="p-2.5 border border-slate-300 text-center">Kelas Tujuan</th>
                                <th class="p-2.5 border border-slate-300 text-center">Tahun Ajaran</th>
                                <th class="p-2.5 border border-slate-300 text-center">Aksi</th>
                                <th class="p-2.5 border border-slate-300">Catatan</th>
                            </tr>
                        </thead>
                        <tbody>
                            <?php if (count($promotion_rows) === 0): ?>
                                <tr><td colspan="9" class="p-6 text-center text-slate-400 border">Belum ada riwayat kenaikan kelas.</td></tr>
                            <?php else: ?>
                                <?php foreach ($promotion_rows as $i => $r): ?>
                                    <tr>
                                        <td class="p-2.5 border border-slate-200 text-center"><?= $i + 1 ?></td>
                                        <td class="p-2.5 border border-slate-200 whitespace-nowrap"><?= htmlspecialchars((string) $r['promoted_at'], ENT_QUOTES, 'UTF-8') ?></td>
                                        <td class="p-2.5 border border-slate-200 font-mono"><?= htmlspecialchars((string) ($r['nis'] ?? '-'), ENT_QUOTES, 'UTF-8') ?></td>
                                        <td class="p-2.5 border border-slate-200 font-bold"><?= htmlspecialchars((string) $r['full_name'], ENT_QUOTES, 'UTF-8') ?></td>
                                        <td class="p-2.5 border border-slate-200 text-center"><?= htmlspecialchars((string) $r['from_class'], ENT_QUOTES, 'UTF-8') ?></td>
                                        <td class="p-2.5 border border-slate-200 text-center font-bold text-[#0F4374]"><?= htmlspecialchars((string) $r['to_class'], ENT_QUOTES, 'UTF-8') ?></td>
                                        <td class="p-2.5 border border-slate-200 text-center font-mono"><?= htmlspecialchars($r['from_academic_year'] . ' → ' . $r['to_academic_year'], ENT_QUOTES, 'UTF-8') ?></td>
                                        <td class="p-2.5 border border-slate-200 text-center font-bold"><?= htmlspecialchars((string) $r['action_type'], ENT_QUOTES, 'UTF-8') ?></td>
                                        <td class="p-2.5 border border-slate-200"><?= htmlspecialchars((string) ($r['notes'] ?? '-'), ENT_QUOTES, 'UTF-8') ?></td>
                                    </tr>
                                <?php endforeach; ?>
                            <?php endif; ?>
                        </tbody>
                    </table>
                <?php elseif ($mode === 'ai_wajah'): ?>
                    <p class="text-xs text-slate-600 mb-3">Unggah foto wajah referensi tiap siswa (JPG/PNG/WebP maks. 2 MB) ke folder aman <code>uploads/wajah/</code> untuk kebutuhan verifikasi AI Wajah.</p>
                    <table class="w-full text-left text-xs border-collapse">
                        <thead>
                            <tr class="bg-slate-100 text-slate-700 uppercase text-[10px]">
                                <th class="p-2.5 border border-slate-300 text-center">Foto</th>
                                <th class="p-2.5 border border-slate-300">NIS</th>
                                <th class="p-2.5 border border-slate-300">Nama Siswa</th>
                                <th class="p-2.5 border border-slate-300 text-center">Kelas</th>
                                <th class="p-2.5 border border-slate-300">Unggah Foto Baru</th>
                            </tr>
                        </thead>
                        <tbody>
                            <?php foreach ($all_active_students as $s): ?>
                                <tr>
                                    <td class="p-2.5 border border-slate-200 text-center">
                                        <?php if (!empty($s['face_photo_url'])): ?>
                                            <img src="../<?= htmlspecialchars((string) $s['face_photo_url'], ENT_QUOTES, 'UTF-8') ?>" alt="Wajah" class="w-12 h-12 rounded-xl object-cover mx-auto border">
                                        <?php else: ?>
                                            <span class="text-[10px] text-slate-400">Belum ada</span>
                                        <?php endif; ?>
                                    </td>
                                    <td class="p-2.5 border border-slate-200 font-mono"><?= htmlspecialchars((string) ($s['nis'] ?: '-'), ENT_QUOTES, 'UTF-8') ?></td>
                                    <td class="p-2.5 border border-slate-200 font-bold">
                                        <?= htmlspecialchars((string) $s['full_name'], ENT_QUOTES, 'UTF-8') ?>
                                        <?php if (!empty($s['face_enrolled_at'])): ?>
                                            <div class="text-[10px] text-slate-400 font-normal">Terdaftar: <?= htmlspecialchars((string) $s['face_enrolled_at'], ENT_QUOTES, 'UTF-8') ?></div>
                                        <?php endif; ?>
                                    </td>
                                    <td class="p-2.5 border border-slate-200 text-center"><?= htmlspecialchars((string) $s['class_name'], ENT_QUOTES, 'UTF-8') ?></td>
                                    <td class="p-2.5 border border-slate-200">
                                        <form method="POST" enctype="multipart/form-data" class="flex flex-wrap items-center gap-2">
                                            <input type="hidden" name="csrf_token" value="<?= htmlspecialchars(csrf_token(), ENT_QUOTES, 'UTF-8') ?>">
                                            <input type="hidden" name="action" value="upload_face_photo">
                                            <input type="hidden" name="siswa_id" value="<?= (int) $s['id'] ?>">
                                            <input type="file" name="face_photo" accept=".jpg,.jpeg,.png,.webp" required class="text-[11px]">
                                            <button type="submit" class="px-3 py-1 rounded-lg bg-[#0F4374] text-white text-[11px] font-bold">Simpan</button>
                                        </form>
                                        <?php if (!empty($s['face_photo_url'])): ?>
                                            <form method="POST" class="mt-1.5">
                                                <input type="hidden" name="csrf_token" value="<?= htmlspecialchars(csrf_token(), ENT_QUOTES, 'UTF-8') ?>">
                                                <input type="hidden" name="action" value="delete_face_photo">
                                                <input type="hidden" name="siswa_id" value="<?= (int) $s['id'] ?>">
                                                <button type="submit" class="px-2.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold">Hapus Foto</button>
                                            </form>
                                        <?php endif; ?>
                                    </td>
                                </tr>
                            <?php endforeach; ?>
                        </tbody>
                    </table>
                <?php elseif ($mode === 'wa_notif'): ?>
                    <div class="space-y-5">
                        <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-3">
                            <div class="flex flex-wrap items-center justify-between gap-2">
                                <span class="font-bold text-slate-900">Pengaturan Jadwal Otomatis (Cron: <code>cron_wa_08.php</code>)</span>
                                <form method="POST">
                                    <input type="hidden" name="csrf_token" value="<?= htmlspecialchars(csrf_token(), ENT_QUOTES, 'UTF-8') ?>">
                                    <input type="hidden" name="action" value="trigger_wa_now">
                                    <button type="submit" class="px-3.5 py-2 rounded-xl bg-emerald-600 text-white font-bold">Kirim / Catat Batch Sekarang</button>
                                </form>
                            </div>
                            <form method="POST" class="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <input type="hidden" name="csrf_token" value="<?= htmlspecialchars(csrf_token(), ENT_QUOTES, 'UTF-8') ?>">
                                <input type="hidden" name="action" value="save_wa_settings">
                                <div>
                                    <label class="block font-bold mb-1">Jam Kirim (WIB)</label>
                                    <input type="time" name="schedule_time" value="<?= htmlspecialchars((string) ($wa_settings['schedule_time'] ?? '08:00'), ENT_QUOTES, 'UTF-8') ?>" class="px-3 py-1.5 border rounded-xl font-mono font-bold">
                                </div>
                                <div class="flex flex-wrap items-center gap-3 pt-4">
                                    <label class="font-bold"><input type="checkbox" name="enabled" value="1" <?= !isset($wa_settings['enabled']) || (int) $wa_settings['enabled'] === 1 ? 'checked' : '' ?>> Aktif</label>
                                    <label><input type="checkbox" name="notify_present" value="1" <?= !isset($wa_settings['notify_present']) || (int) $wa_settings['notify_present'] === 1 ? 'checked' : '' ?>> Hadir/Terlambat</label>
                                    <label><input type="checkbox" name="notify_absent" value="1" <?= !isset($wa_settings['notify_absent']) || (int) $wa_settings['notify_absent'] === 1 ? 'checked' : '' ?>> Tidak Hadir</label>
                                </div>
                                <div>
                                    <label class="block font-bold mb-1">Template Hadir</label>
                                    <textarea name="template_present" rows="2" class="w-full p-2 border rounded-xl"><?= htmlspecialchars((string) ($wa_settings['template_present'] ?? ''), ENT_QUOTES, 'UTF-8') ?></textarea>
                                </div>
                                <div>
                                    <label class="block font-bold mb-1">Template Tidak Hadir</label>
                                    <textarea name="template_absent" rows="2" class="w-full p-2 border rounded-xl"><?= htmlspecialchars((string) ($wa_settings['template_absent'] ?? ''), ENT_QUOTES, 'UTF-8') ?></textarea>
                                </div>
                                <div class="md:col-span-2">
                                    <button type="submit" class="px-4 py-2 rounded-xl bg-[#0F4374] text-white font-bold">Simpan Pengaturan WA</button>
                                </div>
                            </form>
                        </div>

                        <div>
                            <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
                                <h3 class="text-xs font-black uppercase text-slate-700">Nomor WA Orang Tua Per Siswa (Format 62...)</h3>
                                <button type="button" onclick="openModal('modalImportWa')" class="px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 text-[11px] font-black">⬆ Impor No HP (62)</button>
                            </div>
                            <table class="w-full text-left text-xs border-collapse">
                                <thead>
                                    <tr class="bg-slate-100 text-[10px] uppercase">
                                        <th class="p-2 border border-slate-300">NIS</th>
                                        <th class="p-2 border border-slate-300">Nama Siswa</th>
                                        <th class="p-2 border border-slate-300 text-center">Kelas</th>
                                        <th class="p-2 border border-slate-300">No WA Orang Tua</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <?php foreach ($all_active_students as $s): ?>
                                        <tr>
                                            <td class="p-2 border border-slate-200 font-mono"><?= htmlspecialchars((string) ($s['nis'] ?: '-'), ENT_QUOTES, 'UTF-8') ?></td>
                                            <td class="p-2 border border-slate-200 font-bold"><?= htmlspecialchars((string) $s['full_name'], ENT_QUOTES, 'UTF-8') ?></td>
                                            <td class="p-2 border border-slate-200 text-center"><?= htmlspecialchars((string) $s['class_name'], ENT_QUOTES, 'UTF-8') ?></td>
                                            <td class="p-2 border border-slate-200">
                                                <form method="POST" class="flex items-center gap-2">
                                                    <input type="hidden" name="csrf_token" value="<?= htmlspecialchars(csrf_token(), ENT_QUOTES, 'UTF-8') ?>">
                                                    <input type="hidden" name="action" value="update_parent_phone">
                                                    <input type="hidden" name="siswa_id" value="<?= (int) $s['id'] ?>">
                                                    <input type="tel" name="parent_phone" value="<?= htmlspecialchars((string) ($s['parent_phone'] ?? ''), ENT_QUOTES, 'UTF-8') ?>" placeholder="62812..." class="px-2 py-1 border rounded-lg font-mono text-[11px]">
                                                    <button type="submit" class="px-2.5 py-1 rounded-lg bg-[#0F4374] text-white text-[10px] font-bold">Simpan</button>
                                                </form>
                                            </td>
                                        </tr>
                                    <?php endforeach; ?>
                                </tbody>
                            </table>
                        </div>

                        <div>
                            <h3 class="text-xs font-black uppercase text-slate-700 mb-2">Riwayat Log WA (sia_wa_log)</h3>
                            <table class="w-full text-left text-xs border-collapse">
                                <thead>
                                    <tr class="bg-slate-100 text-[10px] uppercase">
                                        <th class="p-2 border border-slate-300">Tanggal</th>
                                        <th class="p-2 border border-slate-300">Siswa</th>
                                        <th class="p-2 border border-slate-300">No WA</th>
                                        <th class="p-2 border border-slate-300 text-center">Presensi</th>
                                        <th class="p-2 border border-slate-300 text-center">Status Kirim</th>
                                        <th class="p-2 border border-slate-300">Keterangan</th>
                                        <th class="p-2 border border-slate-300 text-center">Manual</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <?php if (empty($wa_logs)): ?>
                                        <tr><td colspan="7" class="p-4 text-center text-slate-400 border">Belum ada log pengiriman WA.</td></tr>
                                    <?php else: ?>
                                        <?php foreach ($wa_logs as $wl): $ph_clean = normalize_wa_phone_php((string) $wl['parent_phone']); ?>
                                            <tr>
                                                <td class="p-2 border border-slate-200 font-mono whitespace-nowrap"><?= htmlspecialchars((string) $wl['notification_date'], ENT_QUOTES, 'UTF-8') ?></td>
                                                <td class="p-2 border border-slate-200 font-bold"><?= htmlspecialchars((string) $wl['full_name'], ENT_QUOTES, 'UTF-8') ?></td>
                                                <td class="p-2 border border-slate-200 font-mono"><?= htmlspecialchars((string) $wl['parent_phone'], ENT_QUOTES, 'UTF-8') ?></td>
                                                <td class="p-2 border border-slate-200 text-center font-bold"><?= htmlspecialchars((string) $wl['attendance_status'], ENT_QUOTES, 'UTF-8') ?></td>
                                                <td class="p-2 border border-slate-200 text-center font-bold"><?= htmlspecialchars((string) $wl['delivery_status'], ENT_QUOTES, 'UTF-8') ?></td>
                                                <td class="p-2 border border-slate-200 text-[11px]"><?= htmlspecialchars((string) ($wl['gateway_response'] ?? '-'), ENT_QUOTES, 'UTF-8') ?></td>
                                                <td class="p-2 border border-slate-200 text-center">
                                                    <?php if ($ph_clean !== '' && strlen($ph_clean) >= 9): ?>
                                                        <a href="https://wa.me/<?= urlencode($ph_clean) ?>?text=<?= urlencode((string) $wl['message_body']) ?>" target="_blank" rel="noopener noreferrer" class="px-2 py-1 rounded bg-emerald-600 text-white text-[10px] font-bold">Buka WA</a>
                                                    <?php else: ?>
                                                        <span class="text-slate-400">-</span>
                                                    <?php endif; ?>
                                                </td>
                                            </tr>
                                        <?php endforeach; ?>
                                    <?php endif; ?>
                                </tbody>
                            </table>
                        </div>
                    </div>
                <?php else: ?>
                    <table class="w-full text-left text-xs border-collapse">
                        <thead>
                            <tr class="bg-slate-100 text-slate-700 uppercase text-[10px]">
                                <th class="p-2.5 border border-slate-300 text-center">No</th>
                                <th class="p-2.5 border border-slate-300">NIS</th>
                                <th class="p-2.5 border border-slate-300">Nama Siswa</th>
                                <th class="p-2.5 border border-slate-300 text-center">Kelas</th>
                                <th class="p-2.5 border border-slate-300 text-center">Jurusan</th>
                                <th class="p-2.5 border border-slate-300 text-center">Tahun Aktif</th>
                                <th class="p-2.5 border border-slate-300 text-center">Status</th>
                                <th class="p-2.5 border border-slate-300 text-center">H</th>
                                <th class="p-2.5 border border-slate-300 text-center">T</th>
                                <th class="p-2.5 border border-slate-300 text-center">S</th>
                                <th class="p-2.5 border border-slate-300 text-center">I</th>
                                <th class="p-2.5 border border-slate-300 text-center">A</th>
                                <th class="p-2.5 border border-slate-300 text-center">% Hadir</th>
                                <th class="no-print p-2.5 border border-slate-300 text-center">Aksi</th>
                            </tr>
                        </thead>
                        <tbody>
                            <?php if (count($student_rows) === 0): ?>
                                <tr><td colspan="14" class="p-6 text-center text-slate-400 border">Belum ada data siswa.</td></tr>
                            <?php else: ?>
                                <?php foreach ($student_rows as $i => $r): ?>
                                    <tr>
                                        <td class="p-2.5 border border-slate-200 text-center"><?= $i + 1 ?></td>
                                        <td class="p-2.5 border border-slate-200 font-mono"><?= htmlspecialchars((string) ($r['nis'] ?: $r['nisn'] ?: '-'), ENT_QUOTES, 'UTF-8') ?></td>
                                        <td class="p-2.5 border border-slate-200 font-bold"><?= htmlspecialchars((string) $r['full_name'], ENT_QUOTES, 'UTF-8') ?></td>
                                        <td class="p-2.5 border border-slate-200 text-center"><?= htmlspecialchars((string) $r['class_name'], ENT_QUOTES, 'UTF-8') ?></td>
                                        <td class="p-2.5 border border-slate-200 text-center font-bold"><?= htmlspecialchars((string) ($r['major_code'] ?? '-'), ENT_QUOTES, 'UTF-8') ?></td>
                                        <td class="p-2.5 border border-slate-200 text-center font-mono"><?= htmlspecialchars((string) ($r['academic_year'] ?? '-'), ENT_QUOTES, 'UTF-8') ?></td>
                                        <td class="p-2.5 border border-slate-200 text-center font-semibold"><?= htmlspecialchars((string) ($r['status'] ?? 'Aktif'), ENT_QUOTES, 'UTF-8') ?></td>
                                        <td class="p-2.5 border border-slate-200 text-center font-bold text-emerald-700"><?= (int) $r['total_hadir'] ?></td>
                                        <td class="p-2.5 border border-slate-200 text-center font-bold text-amber-700"><?= (int) $r['total_terlambat'] ?></td>
                                        <td class="p-2.5 border border-slate-200 text-center"><?= (int) $r['total_sakit'] ?></td>
                                        <td class="p-2.5 border border-slate-200 text-center"><?= (int) $r['total_izin'] ?></td>
                                        <td class="p-2.5 border border-slate-200 text-center"><?= (int) $r['total_alpa'] ?></td>
                                        <td class="p-2.5 border border-slate-200 text-center font-black"><?= number_format((float) $r['attendance_percentage'], 1) ?>%</td>
                                        <td class="no-print p-2.5 border border-slate-200 text-center whitespace-nowrap">
                                            <button
                                                type="button"
                                                onclick="confirmDeleteStudent(<?= (int) $r['siswa_id'] ?>, <?= htmlspecialchars(json_encode((string) $r['full_name']), ENT_QUOTES, 'UTF-8') ?>, <?= htmlspecialchars(json_encode((string) ($r['nis'] ?: '-')), ENT_QUOTES, 'UTF-8') ?>)"
                                                class="px-2.5 py-1 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-700 text-[10px] font-bold"
                                            >Hapus</button>
                                        </td>
                                    </tr>
                                <?php endforeach; ?>
                            <?php endif; ?>
                        </tbody>
                    </table>
                <?php endif; ?>
            </div>
        </div>
    </div>

    <!-- MODAL IMPORT SISWA -->
    <div id="modalImport" class="hidden fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 no-print">
        <div class="bg-white rounded-3xl max-w-2xl w-full p-6 space-y-4 shadow-2xl">
            <div class="flex items-center justify-between border-b pb-3">
                <h2 class="text-lg font-black text-slate-900">Import Data Siswa (CSV / Excel)</h2>
                <button type="button" onclick="closeModal('modalImport')" class="text-slate-500 font-bold text-lg">×</button>
            </div>
            <p class="text-xs text-slate-600">Urutan kolom wajib: <strong>NIS, Nama Siswa, Kelas, Jurusan, Tahun Aktif Siswa</strong> • Kolom ke-6: <strong>No HP Orang Tua (awalan 62)</strong>. Awalan <code>08...</code> / <code>+62...</code> otomatis dinormalisasi ke <code>62...</code>.</p>
            <a href="presensi.php?download_template=1" class="inline-block px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-bold">⬇ Unduh Template CSV</a>
            <form method="POST" enctype="multipart/form-data" class="space-y-3 text-xs">
                <input type="hidden" name="csrf_token" value="<?= htmlspecialchars(csrf_token(), ENT_QUOTES, 'UTF-8') ?>">
                <input type="hidden" name="action" value="import_students">
                <div>
                    <label class="block font-bold mb-1">Unggah File CSV / TXT (maks. 2 MB)</label>
                    <input type="file" name="csv_file" accept=".csv,.txt,.tsv" class="w-full p-2 border rounded-xl">
                </div>
                <div>
                    <label class="block font-bold mb-1">Atau Tempel Data dari Excel / CSV</label>
                    <textarea name="csv_text" rows="5" placeholder="NIS,Nama Siswa,Kelas,Jurusan,Tahun Aktif Siswa,No HP Orang Tua (62...)&#10;26271001,Bima Satria,X TKJ 1,TKJ,2026/2027,6281234567890" class="w-full p-2.5 border rounded-xl font-mono"></textarea>
                </div>
                <label class="flex items-center gap-2 font-semibold">
                    <input type="checkbox" name="update_duplicates" value="1">
                    <span>Perbarui data siswa jika NIS sudah terdaftar</span>
                </label>
                <div class="flex justify-end gap-2 pt-2 border-t">
                    <button type="button" onclick="closeModal('modalImport')" class="px-4 py-2 rounded-xl border font-bold">Batal</button>
                    <button type="submit" class="px-4 py-2 rounded-xl bg-[#0F4374] text-white font-bold">Proses Import</button>
                </div>
            </form>
        </div>
    </div>

    <!-- MODAL NAIK KELAS -->
    <div id="modalPromote" class="hidden fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 no-print overflow-y-auto">
        <div class="bg-white rounded-3xl max-w-4xl w-full p-6 space-y-4 shadow-2xl my-auto max-h-[90vh] overflow-y-auto">
            <div class="flex items-center justify-between border-b pb-3">
                <h2 class="text-lg font-black text-slate-900">Naik Kelas &amp; Pergantian Tahun Ajaran</h2>
                <button type="button" onclick="closeModal('modalPromote')" class="text-slate-500 font-bold text-lg">×</button>
            </div>
            <form method="POST" class="space-y-4 text-xs">
                <input type="hidden" name="csrf_token" value="<?= htmlspecialchars(csrf_token(), ENT_QUOTES, 'UTF-8') ?>">
                <input type="hidden" name="action" value="promote_students">
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label class="block font-bold mb-1">Tahun Ajaran Tujuan *</label>
                        <input type="text" name="target_academic_year" required value="<?= htmlspecialchars($default_next_year, ENT_QUOTES, 'UTF-8') ?>" class="w-full p-2 border rounded-xl font-mono font-bold">
                    </div>
                    <div>
                        <label class="block font-bold mb-1">Catatan</label>
                        <input type="text" name="notes" value="Kenaikan kelas otomatis pergantian tahun ajaran" class="w-full p-2 border rounded-xl">
                    </div>
                </div>
                <div class="overflow-x-auto max-h-72 border rounded-2xl">
                    <table class="w-full text-left border-collapse">
                        <thead class="bg-slate-100 uppercase text-[10px]">
                            <tr>
                                <th class="p-2 border text-center">Pilih</th>
                                <th class="p-2 border">NIS</th>
                                <th class="p-2 border">Nama Siswa</th>
                                <th class="p-2 border text-center">Kelas Asal</th>
                                <th class="p-2 border">Aksi</th>
                                <th class="p-2 border">Kelas Tujuan</th>
                            </tr>
                        </thead>
                        <tbody>
                            <?php foreach ($all_active_students as $s): $sug = suggest_next_class_php((string) $s['class_name']); $sid = (int) $s['id']; ?>
                                <tr>
                                    <td class="p-2 border text-center"><input type="checkbox" name="student_ids[]" value="<?= $sid ?>" checked></td>
                                    <td class="p-2 border font-mono"><?= htmlspecialchars((string) ($s['nis'] ?? '-'), ENT_QUOTES, 'UTF-8') ?></td>
                                    <td class="p-2 border font-bold"><?= htmlspecialchars((string) $s['full_name'], ENT_QUOTES, 'UTF-8') ?></td>
                                    <td class="p-2 border text-center"><?= htmlspecialchars((string) $s['class_name'], ENT_QUOTES, 'UTF-8') ?></td>
                                    <td class="p-2 border">
                                        <select name="action_type[<?= $sid ?>]" class="p-1 border rounded-lg">
                                            <option value="Naik Kelas" <?= $sug['action_type'] === 'Naik Kelas' ? 'selected' : '' ?>>Naik Kelas</option>
                                            <option value="Tinggal Kelas">Tinggal Kelas</option>
                                            <option value="Lulus" <?= $sug['action_type'] === 'Lulus' ? 'selected' : '' ?>>Lulus</option>
                                        </select>
                                    </td>
                                    <td class="p-2 border">
                                        <input type="text" name="to_class[<?= $sid ?>]" value="<?= htmlspecialchars((string) $sug['to_class'], ENT_QUOTES, 'UTF-8') ?>" class="w-full p-1 border rounded-lg">
                                    </td>
                                </tr>
                            <?php endforeach; ?>
                        </tbody>
                    </table>
                </div>
                <div class="flex justify-end gap-2 pt-2 border-t">
                    <button type="button" onclick="closeModal('modalPromote')" class="px-4 py-2 rounded-xl border font-bold">Batal</button>
                    <button type="submit" class="px-4 py-2 rounded-xl bg-sky-600 text-white font-bold">Simpan Kenaikan Kelas</button>
                </div>
            </form>
        </div>
    </div>

    <!-- MODAL KONFIRMASI HAPUS SISWA -->
    <div id="modalDelete" class="hidden fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 no-print">
        <div class="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h2 class="text-base font-black text-slate-900">Hapus Data Siswa?</h2>
            <p class="text-xs text-slate-600">Siswa <strong id="delStudentName"></strong> (NIS: <strong id="delStudentNis"></strong>) beserta seluruh riwayat presensinya akan dihapus permanen.</p>
            <form method="POST" class="flex justify-end gap-2">
                <input type="hidden" name="csrf_token" value="<?= htmlspecialchars(csrf_token(), ENT_QUOTES, 'UTF-8') ?>">
                <input type="hidden" name="action" value="delete_student">
                <input type="hidden" name="siswa_id" id="delStudentId" value="">
                <button type="button" onclick="closeModal('modalDelete')" class="px-4 py-2 rounded-xl border text-xs font-bold">Batal</button>
                <button type="submit" class="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold">Hapus Permanen</button>
            </form>
        </div>
    </div>

    <!-- MODAL IMPOR NO HP / WA ORANG TUA (FORMAT 62) -->
    <div id="modalImportWa" class="hidden fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 no-print">
        <div class="bg-white rounded-3xl max-w-2xl w-full p-6 space-y-4 shadow-2xl">
            <div class="flex items-center justify-between border-b pb-3">
                <h2 class="text-lg font-black text-slate-900">Impor No HP / WA Orang Tua (Awalan 62)</h2>
                <button type="button" onclick="closeModal('modalImportWa')" class="text-slate-500 font-bold text-lg">×</button>
            </div>
            <p class="text-xs text-slate-600">Urutan kolom wajib: <strong>NIS, No HP Orang Tua (62...)</strong> (opsional kolom ke-3: <strong>Nama Orang Tua</strong>). Awalan <code>08...</code> / <code>+62...</code> otomatis diubah menjadi <code>62...</code>.</p>
            <a href="presensi.php?download_wa_template=1" class="inline-block px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-bold">⬇ Unduh Template CSV WA (62)</a>
            <form method="POST" enctype="multipart/form-data" class="space-y-3 text-xs">
                <input type="hidden" name="csrf_token" value="<?= htmlspecialchars(csrf_token(), ENT_QUOTES, 'UTF-8') ?>">
                <input type="hidden" name="action" value="import_parent_phones">
                <div>
                    <label class="block font-bold mb-1">Unggah File CSV / TXT (maks. 2 MB)</label>
                    <input type="file" name="wa_csv_file" accept=".csv,.txt,.tsv" class="w-full p-2 border rounded-xl">
                </div>
                <div>
                    <label class="block font-bold mb-1">Atau Tempel Data dari Excel / CSV</label>
                    <textarea name="wa_csv_text" rows="5" placeholder="NIS,No HP Orang Tua (62...),Nama Orang Tua&#10;24251001,6281234567891,H. Hendra Alamsyah&#10;24251002,081234567892,Bambang Suryanto" class="w-full p-2.5 border rounded-xl font-mono"></textarea>
                </div>
                <div class="flex justify-end gap-2 pt-2 border-t">
                    <button type="button" onclick="closeModal('modalImportWa')" class="px-4 py-2 rounded-xl border font-bold">Batal</button>
                    <button type="submit" class="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold">Proses Impor No WA</button>
                </div>
            </form>
        </div>
    </div>

    <script>
        function openModal(id) { document.getElementById(id).classList.remove('hidden'); }
        function closeModal(id) { document.getElementById(id).classList.add('hidden'); }
        function confirmDeleteStudent(id, name, nis) {
            document.getElementById('delStudentId').value = String(id);
            document.getElementById('delStudentName').textContent = name;
            document.getElementById('delStudentNis').textContent = nis;
            openModal('modalDelete');
        }
    </script>
</body>
</html>
