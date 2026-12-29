-- ==============================================================================
-- DATABASE MYSQL LENGKAP - VERSI PHP NATIVE (SMK YAPEK GOMBONG)
-- ==============================================================================
-- Kompatibilitas    : MySQL 5.7+ / MySQL 8.0+ / MariaDB 10.3+ (XAMPP / Laragon / cPanel)
-- Mesin Penyimpanan : InnoDB
-- Karakter Encoding : utf8mb4 / utf8mb4_unicode_ci
-- Total Tabel       : 26 Tabel Relasional Lengkap Seluruh Fitur Website
-- Total Views       : 5 SQL Views Laporan (Tanpa DEFINER)
--
-- CARA IMPORT:
-- 1. Buka http://localhost/phpmyadmin
-- 2. Klik tab "Import", pilih file database.sql ini, lalu klik "Import" / "Kirim".
-- ==============================================================================

SET FOREIGN_KEY_CHECKS = 0;
SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+07:00";

CREATE DATABASE IF NOT EXISTS `smk_yapek_db`
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE `smk_yapek_db`;

-- --------------------------------------------------------
-- 1. Tabel Identitas Sekolah (identitas_sekolah)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `identitas_sekolah` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(150) NOT NULL DEFAULT 'SMK YAPEK GOMBONG',
  `short_name` VARCHAR(50) DEFAULT 'SMK YAGO',
  `tagline` VARCHAR(255) DEFAULT 'Lembaga Pendidikan Kejuruan Berkualitas',
  `motto` VARCHAR(255) DEFAULT 'Beriman, Kompeten, Kreatif, Mandiri & Berdaya Saing Global',
  `npsn` VARCHAR(30) DEFAULT '20330310',
  `accreditation` VARCHAR(30) DEFAULT 'A (Unggul)',
  `headmaster_name` VARCHAR(150) DEFAULT 'Drs. H. Suwarno, M.M.',
  `headmaster_nip` VARCHAR(50) DEFAULT '19680512 199403 1 004',
  `established_year` VARCHAR(10) DEFAULT '1967',
  `address` TEXT,
  `village` VARCHAR(100) DEFAULT 'Wero',
  `district` VARCHAR(100) DEFAULT 'Gombong',
  `regency` VARCHAR(100) DEFAULT 'Kabupaten Kebumen',
  `province` VARCHAR(100) DEFAULT 'Jawa Tengah',
  `postal_code` VARCHAR(10) DEFAULT '54416',
  `phone` VARCHAR(30) DEFAULT '(0287) 472316',
  `alt_phone` VARCHAR(30) DEFAULT '(0287) 471326',
  `whatsapp` VARCHAR(30) DEFAULT '6281226789020',
  `email` VARCHAR(100) DEFAULT 'smkyapekgombong@gmail.com',
  `website` VARCHAR(100) DEFAULT 'https://smkyapekgombong.sch.id',
  `instagram` VARCHAR(100) DEFAULT '@smkyapekgombong',
  `facebook` VARCHAR(100) DEFAULT 'SMK YAPEK Gombong Official',
  `youtube` VARCHAR(100) DEFAULT 'SMK YAPEK Gombong TV',
  `logo` VARCHAR(255) DEFAULT 'assets/images/logo.png',
  `vision` TEXT,
  `missions` LONGTEXT,
  `total_students` VARCHAR(30) DEFAULT '1.450+',
  `total_alumni` VARCHAR(30) DEFAULT '18.200+',
  `total_teachers` VARCHAR(30) DEFAULT '78',
  `total_industry_partners` VARCHAR(30) DEFAULT '65+',
  `job_absorption_rate` VARCHAR(30) DEFAULT '89.4%',
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- 2. Tabel Profil Kepala Sekolah (kepala_sekolah)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `kepala_sekolah` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(150) NOT NULL,
  `title` VARCHAR(150) NOT NULL,
  `nip` VARCHAR(50) DEFAULT NULL,
  `avatar` TEXT DEFAULT NULL,
  `period` VARCHAR(50) DEFAULT NULL,
  `quote` TEXT DEFAULT NULL,
  `speech_greeting` VARCHAR(255) DEFAULT NULL,
  `speech_content_1` TEXT DEFAULT NULL,
  `speech_content_2` TEXT DEFAULT NULL,
  `speech_closing` TEXT DEFAULT NULL,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- 3. Tabel Master Role RBAC (admin_roles)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `admin_roles` (
  `role_name` VARCHAR(60) NOT NULL,
  `description` VARCHAR(255) DEFAULT NULL,
  `default_permissions_json` LONGTEXT NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`role_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- 4. Tabel Akun Admin CMS (users_admin)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `users_admin` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `username` VARCHAR(50) NOT NULL UNIQUE,
  `email` VARCHAR(150) UNIQUE DEFAULT NULL,
  `password` VARCHAR(255) NOT NULL,
  `name` VARCHAR(100) NOT NULL,
  `role` VARCHAR(60) DEFAULT 'Super Admin',
  `department` VARCHAR(150) DEFAULT NULL,
  `phone` VARCHAR(50) DEFAULT NULL,
  `avatar` TEXT DEFAULT NULL,
  `status` ENUM('active', 'inactive') DEFAULT 'active',
  `permissions_json` LONGTEXT DEFAULT NULL,
  `last_login` VARCHAR(50) DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- 5. Tabel Verifikasi / OTP Login Admin (admin_verifikasi)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `admin_verifikasi` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `admin_id` INT NOT NULL,
  `code` VARCHAR(10) NOT NULL,
  `method` ENUM('email', 'whatsapp', 'authenticator') DEFAULT 'email',
  `is_used` TINYINT(1) DEFAULT 0,
  `expires_at` DATETIME NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_php_verif_admin`
    FOREIGN KEY (`admin_id`) REFERENCES `users_admin` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- 6. Tabel Berita & Pengumuman (berita)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `berita` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `title` VARCHAR(255) NOT NULL,
  `slug` VARCHAR(255) NOT NULL UNIQUE,
  `category` ENUM('Prestasi', 'Akademik', 'Kegiatan', 'Pengumuman', 'PPDB', 'BKK') DEFAULT 'Kegiatan',
  `summary` TEXT,
  `content` LONGTEXT,
  `image` TEXT,
  `author` VARCHAR(100) DEFAULT 'Humas SMK YAPEK',
  `views` INT UNSIGNED DEFAULT 0,
  `status` ENUM('published', 'draft', 'archived') DEFAULT 'published',
  `is_headline` TINYINT(1) DEFAULT 0,
  `tags_json` LONGTEXT DEFAULT NULL,
  `related_article_ids_json` LONGTEXT DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY `idx_berita_cat` (`category`),
  KEY `idx_berita_status` (`status`),
  KEY `idx_berita_headline` (`is_headline`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- 7. Tabel Lampiran Dokumen Berita (lampiran_berita)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `lampiran_berita` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `berita_id` INT NOT NULL,
  `name` VARCHAR(255) NOT NULL,
  `file_type` ENUM('pdf', 'docx', 'doc', 'xlsx', 'xls', 'pptx', 'image', 'other') DEFAULT 'pdf',
  `file_size` VARCHAR(50) DEFAULT NULL,
  `url` TEXT NOT NULL,
  `upload_date` VARCHAR(50) DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_php_lampiran_berita`
    FOREIGN KEY (`berita_id`) REFERENCES `berita` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- 8. Tabel Foto Dokumentasi Konten Berita (foto_berita)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `foto_berita` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `berita_id` INT NOT NULL,
  `url` TEXT NOT NULL,
  `caption` TEXT DEFAULT NULL,
  `sort_order` INT DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_php_foto_berita`
    FOREIGN KEY (`berita_id`) REFERENCES `berita` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- 9. Tabel Program Keahlian / Jurusan (jurusan)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `jurusan` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `code` VARCHAR(20) NOT NULL UNIQUE,
  `name` VARCHAR(150) NOT NULL,
  `accreditation` VARCHAR(20) DEFAULT 'A',
  `short_desc` TEXT DEFAULT NULL,
  `description` LONGTEXT,
  `icon_name` VARCHAR(50) DEFAULT 'Network',
  `color_hex` VARCHAR(20) DEFAULT '#0F4374',
  `image` TEXT DEFAULT NULL,
  `skills_json` LONGTEXT DEFAULT NULL,
  `facilities_json` LONGTEXT DEFAULT NULL,
  `career_opportunities` TEXT,
  `industry_partners` TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- 10. Tabel Pendaftar PPDB Online (pendaftar_ppdb)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `pendaftar_ppdb` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `registration_number` VARCHAR(50) NOT NULL UNIQUE,
  `full_name` VARCHAR(150) NOT NULL,
  `nisn` VARCHAR(30) NOT NULL,
  `gender` ENUM('Laki-laki', 'Perempuan') NOT NULL,
  `birth_place` VARCHAR(100) DEFAULT NULL,
  `birth_date` DATE DEFAULT NULL,
  `origin_school` VARCHAR(150) NOT NULL,
  `chosen_major` VARCHAR(100) NOT NULL,
  `second_major` VARCHAR(100) DEFAULT NULL,
  `track` ENUM('Reguler', 'Prestasi', 'Afirmasi / KIP') DEFAULT 'Reguler',
  `parent_name` VARCHAR(150) NOT NULL,
  `parent_phone` VARCHAR(30) NOT NULL,
  `email` VARCHAR(100) DEFAULT NULL,
  `address` TEXT NOT NULL,
  `average_score` DECIMAL(5,2) DEFAULT 0.00,
  `status` ENUM('Pending', 'Diverifikasi', 'Lolos Seleksi Administrasi', 'Diterima', 'Cadangan', 'Ditolak') DEFAULT 'Pending',
  `notes` TEXT,
  `verified_by` VARCHAR(150) DEFAULT NULL,
  `verified_at` DATETIME DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY `idx_ppdb_nisn` (`nisn`),
  KEY `idx_ppdb_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- 11. Tabel Lowongan Bursa Kerja Khusus (lowongan_bkk)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `lowongan_bkk` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `title` VARCHAR(200) NOT NULL,
  `company` VARCHAR(150) NOT NULL,
  `logo` TEXT DEFAULT NULL,
  `location` VARCHAR(100) NOT NULL,
  `job_type` ENUM('Full Time', 'Magang Industri', 'Kontrak') DEFAULT 'Full Time',
  `majors_required_json` LONGTEXT DEFAULT NULL,
  `salary_range` VARCHAR(100) DEFAULT 'UMR + Tunjangan',
  `description` TEXT DEFAULT NULL,
  `requirements` TEXT,
  `deadline` DATE,
  `status` ENUM('Dibuka', 'Proses Seleksi', 'Ditutup') DEFAULT 'Dibuka',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- 12. Tabel Lamaran Kerja BKK (lamaran_bkk)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `lamaran_bkk` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `lowongan_id` INT NOT NULL,
  `applicant_name` VARCHAR(150) NOT NULL,
  `major` VARCHAR(50) NOT NULL,
  `graduation_year` VARCHAR(50) NOT NULL,
  `phone` VARCHAR(40) NOT NULL,
  `email` VARCHAR(100) DEFAULT NULL,
  `cv_url` TEXT DEFAULT NULL,
  `status` ENUM('Dikirim', 'Seleksi Berkas', 'Wawancara', 'Diterima', 'Ditolak') DEFAULT 'Dikirim',
  `applied_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_php_lamaran_lowongan`
    FOREIGN KEY (`lowongan_id`) REFERENCES `lowongan_bkk` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- 13. Tabel Testimoni & Tracer Study Alumni (testimoni_alumni)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `testimoni_alumni` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(150) NOT NULL,
  `graduation_year` INT NOT NULL,
  `major` VARCHAR(150) NOT NULL,
  `role` VARCHAR(150) NOT NULL,
  `company` VARCHAR(200) NOT NULL,
  `avatar` TEXT DEFAULT NULL,
  `content` TEXT NOT NULL,
  `highlight` VARCHAR(255) DEFAULT NULL,
  `rating` TINYINT UNSIGNED DEFAULT 5,
  `featured` TINYINT(1) DEFAULT 0,
  `status` ENUM('approved', 'pending', 'rejected') DEFAULT 'pending',
  `submitted_at` VARCHAR(50) DEFAULT NULL,
  `shared_at` VARCHAR(50) DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY `idx_testi_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- 14. Tabel Galeri Kegiatan Sekolah (galeri_kegiatan)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `galeri_kegiatan` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `title` VARCHAR(255) NOT NULL,
  `activity_type` ENUM('Praktik Kejuruan', 'Ekstrakurikuler', 'Upacara & Apel', 'Kunjungan Industri', 'Lomba & Prestasi', 'Sosial & Rohani') NOT NULL,
  `date_text` VARCHAR(50) NOT NULL,
  `location` VARCHAR(200) DEFAULT NULL,
  `image` TEXT NOT NULL,
  `caption` TEXT DEFAULT NULL,
  `photographer` VARCHAR(150) DEFAULT NULL,
  `featured` TINYINT(1) DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY `idx_galeri_type` (`activity_type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- 15. Tabel Data Siswa SIA (sia_siswa)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `sia_siswa` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `nis` VARCHAR(30) DEFAULT NULL UNIQUE COMMENT 'Nomor Induk Siswa',
  `nisn` VARCHAR(20) DEFAULT NULL UNIQUE,
  `full_name` VARCHAR(150) NOT NULL,
  `initials` VARCHAR(10) DEFAULT NULL,
  `class_name` VARCHAR(50) NOT NULL,
  `major_code` VARCHAR(20) DEFAULT NULL,
  `homeroom_teacher` VARCHAR(150) DEFAULT NULL,
  `curriculum` VARCHAR(100) DEFAULT 'Kurikulum Merdeka Kejuruan',
  `academic_year` VARCHAR(20) DEFAULT '2026/2027' COMMENT 'Tahun aktif siswa',
  `parent_name` VARCHAR(150) DEFAULT NULL COMMENT 'Nama orang tua/wali',
  `parent_phone` VARCHAR(30) DEFAULT NULL COMMENT 'No HP/WA Orang Tua format awalan 62 dari impor siswa (contoh: 6281234567890)',
  `face_photo_url` MEDIUMTEXT DEFAULT NULL COMMENT 'Foto referensi wajah siswa untuk deteksi AI',
  `face_enrolled_at` TIMESTAMP NULL DEFAULT NULL,
  `status` ENUM('Aktif', 'Cuti', 'Lulus', 'Pindah') DEFAULT 'Aktif',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY `idx_php_siswa_class_year` (`class_name`, `academic_year`),
  KEY `idx_php_siswa_parent_phone` (`parent_phone`),
  CONSTRAINT `chk_php_siswa_parent_phone_62`
    CHECK (`parent_phone` IS NULL OR `parent_phone` = '' OR `parent_phone` REGEXP '^62[0-9]{8,13}$')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- 15B. Tabel Riwayat Kenaikan Kelas (sia_riwayat_kenaikan_kelas)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `sia_riwayat_kenaikan_kelas` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `siswa_id` INT UNSIGNED NOT NULL,
  `nis` VARCHAR(30) DEFAULT NULL,
  `full_name` VARCHAR(150) NOT NULL,
  `from_class` VARCHAR(50) NOT NULL,
  `to_class` VARCHAR(50) NOT NULL,
  `from_academic_year` VARCHAR(20) NOT NULL,
  `to_academic_year` VARCHAR(20) NOT NULL,
  `action_type` ENUM('Naik Kelas', 'Tinggal Kelas', 'Lulus') DEFAULT 'Naik Kelas',
  `promoted_by` VARCHAR(150) DEFAULT NULL,
  `notes` VARCHAR(255) DEFAULT NULL,
  `promoted_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY `idx_php_prom_siswa` (`siswa_id`),
  CONSTRAINT `fk_php_prom_siswa`
    FOREIGN KEY (`siswa_id`) REFERENCES `sia_siswa` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- 15C. Tabel Pengaturan Notifikasi WA Otomatis 08.00 WIB (sia_wa_pengaturan)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `sia_wa_pengaturan` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `schedule_time` VARCHAR(10) NOT NULL DEFAULT '08:00',
  `timezone` VARCHAR(40) NOT NULL DEFAULT 'Asia/Jakarta',
  `enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `notify_present` TINYINT(1) NOT NULL DEFAULT 1,
  `notify_absent` TINYINT(1) NOT NULL DEFAULT 1,
  `gateway_provider` VARCHAR(60) NOT NULL DEFAULT 'Simulasi Lokal',
  `template_present` TEXT NOT NULL,
  `template_absent` TEXT NOT NULL,
  `last_run_date` DATE DEFAULT NULL,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- 15D. Tabel Riwayat Notifikasi WA Orang Tua (sia_wa_log)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `sia_wa_log` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `siswa_id` INT UNSIGNED NOT NULL,
  `nis` VARCHAR(30) DEFAULT NULL,
  `full_name` VARCHAR(150) NOT NULL,
  `class_name` VARCHAR(50) NOT NULL,
  `parent_phone` VARCHAR(30) NOT NULL,
  `notification_date` DATE NOT NULL,
  `scheduled_time` VARCHAR(15) NOT NULL DEFAULT '08:00 WIB',
  `attendance_status` VARCHAR(40) NOT NULL,
  `message_body` TEXT NOT NULL,
  `delivery_status` ENUM('Terkirim', 'Simulasi', 'Antrean', 'Gagal') DEFAULT 'Simulasi',
  `gateway_response` VARCHAR(255) DEFAULT NULL,
  `sent_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `idx_php_wa_unique_date` (`siswa_id`, `notification_date`),
  CONSTRAINT `fk_php_wa_log_siswa`
    FOREIGN KEY (`siswa_id`) REFERENCES `sia_siswa` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- 16. Tabel Jadwal Pelajaran SIA (sia_jadwal)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `sia_jadwal` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `day` ENUM('Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu') NOT NULL,
  `time_range` VARCHAR(50) NOT NULL,
  `subject` VARCHAR(200) NOT NULL,
  `teacher` VARCHAR(150) NOT NULL,
  `room` VARCHAR(100) NOT NULL,
  `major_code` VARCHAR(30) DEFAULT 'Umum',
  `class_name` VARCHAR(50) DEFAULT 'XI TKJ 1'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- 17. Tabel E-Rapor & Nilai Akademik SIA (sia_nilai)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `sia_nilai` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `siswa_id` INT UNSIGNED NOT NULL,
  `subject_code` VARCHAR(30) NOT NULL,
  `subject_name` VARCHAR(200) NOT NULL,
  `teacher` VARCHAR(150) NOT NULL,
  `kkm` TINYINT UNSIGNED DEFAULT 75,
  `knowledge_score` DECIMAL(5,2) DEFAULT 0.00,
  `skill_score` DECIMAL(5,2) DEFAULT 0.00,
  `grade` ENUM('A', 'B', 'C', 'D') DEFAULT 'B',
  `status` ENUM('Tuntas', 'Perlu Remedial') DEFAULT 'Tuntas',
  `academic_year` VARCHAR(20) DEFAULT '2026/2027',
  `semester` VARCHAR(30) DEFAULT 'Ganjil',
  UNIQUE KEY `idx_php_nilai_uniq` (`siswa_id`, `subject_code`, `academic_year`, `semester`),
  CONSTRAINT `fk_php_nilai_siswa`
    FOREIGN KEY (`siswa_id`) REFERENCES `sia_siswa` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- 18. Tabel Presensi Digital & Kamera AI SIA (sia_presensi)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `sia_presensi` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `siswa_id` INT UNSIGNED NOT NULL,
  `attendance_date` DATE NOT NULL,
  `attendance_month` CHAR(7) NOT NULL COMMENT 'Format YYYY-MM untuk akumulasi rekap bulanan',
  `check_in_time` TIME DEFAULT NULL,
  `check_out_time` TIME DEFAULT NULL,
  `status` ENUM('Hadir', 'Terlambat', 'Sakit', 'Izin', 'Alpa') DEFAULT 'Hadir',
  `attendance_method` ENUM('Kamera AI', 'Manual', 'Surat Izin') DEFAULT 'Kamera AI',
  `ai_verified` TINYINT(1) DEFAULT 0,
  `ai_confidence` DECIMAL(5,2) DEFAULT NULL,
  `ai_summary` VARCHAR(255) DEFAULT NULL,
  `snapshot_path` VARCHAR(255) DEFAULT NULL,
  `location` VARCHAR(150) DEFAULT 'Kampus SMK YAPEK Gombong',
  `notes` VARCHAR(255) DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `idx_php_presensi_uniq` (`siswa_id`, `attendance_date`),
  KEY `idx_php_presensi_month` (`attendance_month`),
  CONSTRAINT `fk_php_presensi_siswa`
    FOREIGN KEY (`siswa_id`) REFERENCES `sia_siswa` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- 18B. Tabel Akumulasi Rekap Presensi Bulanan (sia_presensi_rekap_bulanan)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `sia_presensi_rekap_bulanan` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `siswa_id` INT UNSIGNED NOT NULL,
  `period_month` CHAR(7) NOT NULL COMMENT 'Format YYYY-MM',
  `academic_year` VARCHAR(20) DEFAULT '2026/2027',
  `total_days` INT UNSIGNED DEFAULT 0,
  `total_hadir` INT UNSIGNED DEFAULT 0,
  `total_terlambat` INT UNSIGNED DEFAULT 0,
  `total_sakit` INT UNSIGNED DEFAULT 0,
  `total_izin` INT UNSIGNED DEFAULT 0,
  `total_alpa` INT UNSIGNED DEFAULT 0,
  `total_ai_verified` INT UNSIGNED DEFAULT 0,
  `avg_ai_confidence` DECIMAL(5,2) DEFAULT NULL,
  `attendance_percentage` DECIMAL(5,2) DEFAULT 0.00,
  `last_updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `idx_php_rekap_bulanan_uniq` (`siswa_id`, `period_month`),
  KEY `idx_php_rekap_period` (`period_month`),
  CONSTRAINT `fk_php_rekap_siswa`
    FOREIGN KEY (`siswa_id`) REFERENCES `sia_siswa` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- 19. Tabel Materi & E-Learning SIA (sia_materi)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `sia_materi` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `title` VARCHAR(255) NOT NULL,
  `author` VARCHAR(150) NOT NULL,
  `major_code` VARCHAR(30) DEFAULT 'Umum',
  `file_size` VARCHAR(30) NOT NULL,
  `file_ext` VARCHAR(10) DEFAULT 'PDF',
  `file_url` TEXT NOT NULL,
  `download_count` INT UNSIGNED DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- 20. Tabel Profil Instagram Resmi (instagram_profil)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `instagram_profil` (
  `username` VARCHAR(100) NOT NULL,
  `full_name` VARCHAR(150) NOT NULL,
  `verified` TINYINT(1) DEFAULT 1,
  `bio` TEXT DEFAULT NULL,
  `posts_count` INT UNSIGNED DEFAULT 0,
  `followers_label` VARCHAR(30) DEFAULT '0',
  `following_count` INT UNSIGNED DEFAULT 0,
  `avatar_url` TEXT DEFAULT NULL,
  `instagram_url` VARCHAR(255) DEFAULT NULL,
  `highlights_json` LONGTEXT DEFAULT NULL,
  PRIMARY KEY (`username`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- 21. Tabel Feed Postingan Instagram (instagram_posts)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `instagram_posts` (
  `id` VARCHAR(50) NOT NULL,
  `username` VARCHAR(100) DEFAULT 'smkyapekgombong',
  `image_url` TEXT NOT NULL,
  `caption` TEXT NOT NULL,
  `likes` INT UNSIGNED DEFAULT 0,
  `comments_count` INT UNSIGNED DEFAULT 0,
  `timestamp_label` VARCHAR(50) DEFAULT NULL,
  `type` ENUM('photo', 'video', 'carousel') DEFAULT 'photo',
  `category` ENUM('semua', 'kegiatan', 'prestasi', 'bkk', 'ppdb', 'reels') DEFAULT 'kegiatan',
  `tags_json` LONGTEXT DEFAULT NULL,
  `permalink` VARCHAR(255) DEFAULT NULL,
  PRIMARY KEY (`id`),
  CONSTRAINT `fk_php_ig_profile`
    FOREIGN KEY (`username`) REFERENCES `instagram_profil` (`username`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- 22. Tabel Pesan & Pengaduan Kontak (pesan_kontak)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `pesan_kontak` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(150) NOT NULL,
  `email` VARCHAR(150) DEFAULT NULL,
  `phone` VARCHAR(50) NOT NULL,
  `subject` VARCHAR(150) NOT NULL,
  `message` TEXT NOT NULL,
  `status` ENUM('Baru', 'Dibaca', 'Dibalas', 'Selesai') DEFAULT 'Baru',
  `admin_reply` TEXT DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- 23. Tabel Trafik Harian (trafik_harian)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `trafik_harian` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `date_label` VARCHAR(30) NOT NULL UNIQUE,
  `day_name` VARCHAR(20) NOT NULL,
  `traffic_date` DATE DEFAULT NULL,
  `visitors` INT UNSIGNED DEFAULT 0,
  `pageviews` INT UNSIGNED DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- 24. Tabel Sumber Trafik (sumber_trafik)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `sumber_trafik` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `source` VARCHAR(150) NOT NULL UNIQUE,
  `visitors` INT UNSIGNED DEFAULT 0,
  `percentage` DECIMAL(5,2) DEFAULT 0.00,
  `trend` VARCHAR(20) DEFAULT '0%',
  `color` VARCHAR(20) DEFAULT '#0F4374'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- 25. Tabel Halaman Populer (halaman_populer)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `halaman_populer` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `path` VARCHAR(150) NOT NULL UNIQUE,
  `name` VARCHAR(200) NOT NULL,
  `views` INT UNSIGNED DEFAULT 0,
  `percentage` DECIMAL(5,2) DEFAULT 0.00
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- 26. Tabel Log Pengunjung Real-Time (log_pengunjung)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `log_pengunjung` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `ip_masked` VARCHAR(50) DEFAULT NULL,
  `page` VARCHAR(150) DEFAULT NULL,
  `source` VARCHAR(100) DEFAULT NULL,
  `device` ENUM('Mobile', 'Desktop', 'Tablet') DEFAULT 'Mobile',
  `city` VARCHAR(100) DEFAULT NULL,
  `visit_time` VARCHAR(50) DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==============================================================================
-- SQL VIEWS (RINGKASAN LAPORAN & DASHBOARD)
-- ==============================================================================
CREATE OR REPLACE VIEW `v_rekap_ppdb` AS
SELECT `chosen_major`, `status`, COUNT(*) AS `total_pendaftar`, ROUND(AVG(`average_score`), 2) AS `rata_rata_nilai`
FROM `pendaftar_ppdb`
GROUP BY `chosen_major`, `status`;

CREATE OR REPLACE VIEW `v_ringkasan_berita` AS
SELECT b.`id`, b.`title`, b.`category`, b.`author`, b.`views`, b.`status`, b.`is_headline`,
  (SELECT COUNT(*) FROM `lampiran_berita` l WHERE l.`berita_id` = b.`id`) AS `jumlah_lampiran`,
  (SELECT COUNT(*) FROM `foto_berita` f WHERE f.`berita_id` = b.`id`) AS `jumlah_foto`
FROM `berita` b;

CREATE OR REPLACE VIEW `v_lowongan_bkk_pelamar` AS
SELECT l.`id`, l.`title`, l.`company`, l.`location`, l.`job_type`, l.`salary_range`, l.`deadline`, l.`status`,
  COUNT(a.`id`) AS `total_pelamar`
FROM `lowongan_bkk` l
LEFT JOIN `lamaran_bkk` a ON a.`lowongan_id` = l.`id`
GROUP BY l.`id`, l.`title`, l.`company`, l.`location`, l.`job_type`, l.`salary_range`, l.`deadline`, l.`status`;

CREATE OR REPLACE VIEW `v_rekap_nilai_siswa` AS
SELECT s.`id` AS `siswa_id`, s.`nisn`, s.`full_name`, s.`class_name`,
  COUNT(n.`id`) AS `jumlah_mapel`,
  ROUND(AVG((n.`knowledge_score` + n.`skill_score`) / 2), 2) AS `rata_rata_akhir`
FROM `sia_siswa` s
LEFT JOIN `sia_nilai` n ON n.`siswa_id` = s.`id`
GROUP BY s.`id`, s.`nisn`, s.`full_name`, s.`class_name`;

CREATE OR REPLACE VIEW `v_rekap_presensi_siswa` AS
SELECT s.`id` AS `siswa_id`, s.`nisn`, s.`full_name`, s.`class_name`,
  SUM(CASE WHEN p.`status` = 'Hadir' THEN 1 ELSE 0 END) AS `total_hadir`,
  SUM(CASE WHEN p.`status` = 'Terlambat' THEN 1 ELSE 0 END) AS `total_terlambat`,
  SUM(CASE WHEN p.`status` = 'Sakit' THEN 1 ELSE 0 END) AS `total_sakit`,
  SUM(CASE WHEN p.`status` = 'Izin' THEN 1 ELSE 0 END) AS `total_izin`,
  SUM(CASE WHEN p.`status` = 'Alpa' THEN 1 ELSE 0 END) AS `total_alpa`,
  SUM(CASE WHEN p.`ai_verified` = 1 THEN 1 ELSE 0 END) AS `total_ai_verified`
FROM `sia_siswa` s
LEFT JOIN `sia_presensi` p ON p.`siswa_id` = s.`id`
GROUP BY s.`id`, s.`nisn`, s.`full_name`, s.`class_name`;

CREATE OR REPLACE VIEW `v_rekap_presensi_bulanan` AS
SELECT r.`siswa_id`, s.`nisn`, s.`full_name`, s.`class_name`,
  r.`period_month`, r.`academic_year`, r.`total_days`,
  r.`total_hadir`, r.`total_terlambat`, r.`total_sakit`, r.`total_izin`, r.`total_alpa`,
  r.`total_ai_verified`, r.`avg_ai_confidence`, r.`attendance_percentage`, r.`last_updated_at`
FROM `sia_presensi_rekap_bulanan` r
INNER JOIN `sia_siswa` s ON s.`id` = r.`siswa_id`
ORDER BY r.`period_month` DESC, s.`full_name` ASC;

CREATE OR REPLACE VIEW `v_rekap_presensi_per_kelas` AS
SELECT s.`class_name`, s.`major_code`, s.`homeroom_teacher`, r.`period_month`,
  COUNT(DISTINCT s.`id`) AS `total_siswa`,
  COALESCE(SUM(r.`total_days`), 0) AS `total_days`,
  COALESCE(SUM(r.`total_hadir`), 0) AS `total_hadir`,
  COALESCE(SUM(r.`total_terlambat`), 0) AS `total_terlambat`,
  COALESCE(SUM(r.`total_sakit`), 0) AS `total_sakit`,
  COALESCE(SUM(r.`total_izin`), 0) AS `total_izin`,
  COALESCE(SUM(r.`total_alpa`), 0) AS `total_alpa`,
  COALESCE(SUM(r.`total_ai_verified`), 0) AS `total_ai_verified`,
  ROUND(CASE WHEN COALESCE(SUM(r.`total_days`), 0) > 0 THEN ((COALESCE(SUM(r.`total_hadir`), 0) + COALESCE(SUM(r.`total_terlambat`), 0)) * 100.0 / SUM(r.`total_days`)) ELSE 0 END, 2) AS `attendance_percentage`
FROM `sia_siswa` s
LEFT JOIN `sia_presensi_rekap_bulanan` r ON r.`siswa_id` = s.`id`
GROUP BY s.`class_name`, s.`major_code`, s.`homeroom_teacher`, r.`period_month`
ORDER BY r.`period_month` DESC, s.`class_name` ASC;

DROP TRIGGER IF EXISTS `trg_php_presensi_after_insert`;
DROP TRIGGER IF EXISTS `trg_php_presensi_after_update`;
DROP TRIGGER IF EXISTS `trg_php_presensi_after_delete`;

DELIMITER //

CREATE TRIGGER `trg_php_presensi_after_insert`
AFTER INSERT ON `sia_presensi`
FOR EACH ROW
BEGIN
  INSERT INTO `sia_presensi_rekap_bulanan` (
    `siswa_id`, `period_month`, `total_days`, `total_hadir`, `total_terlambat`,
    `total_sakit`, `total_izin`, `total_alpa`, `total_ai_verified`, `avg_ai_confidence`,
    `attendance_percentage`
  )
  SELECT
    NEW.`siswa_id`, NEW.`attendance_month`, COUNT(*),
    SUM(CASE WHEN `status` = 'Hadir' THEN 1 ELSE 0 END),
    SUM(CASE WHEN `status` = 'Terlambat' THEN 1 ELSE 0 END),
    SUM(CASE WHEN `status` = 'Sakit' THEN 1 ELSE 0 END),
    SUM(CASE WHEN `status` = 'Izin' THEN 1 ELSE 0 END),
    SUM(CASE WHEN `status` = 'Alpa' THEN 1 ELSE 0 END),
    SUM(CASE WHEN `ai_verified` = 1 THEN 1 ELSE 0 END),
    ROUND(AVG(CASE WHEN `ai_verified` = 1 THEN `ai_confidence` ELSE NULL END), 2),
    ROUND(CASE WHEN COUNT(*) > 0 THEN (SUM(CASE WHEN `status` IN ('Hadir', 'Terlambat') THEN 1 ELSE 0 END) * 100.0 / COUNT(*)) ELSE 0 END, 2)
  FROM `sia_presensi`
  WHERE `siswa_id` = NEW.`siswa_id` AND `attendance_month` = NEW.`attendance_month`
  ON DUPLICATE KEY UPDATE
    `total_days` = VALUES(`total_days`),
    `total_hadir` = VALUES(`total_hadir`),
    `total_terlambat` = VALUES(`total_terlambat`),
    `total_sakit` = VALUES(`total_sakit`),
    `total_izin` = VALUES(`total_izin`),
    `total_alpa` = VALUES(`total_alpa`),
    `total_ai_verified` = VALUES(`total_ai_verified`),
    `avg_ai_confidence` = VALUES(`avg_ai_confidence`),
    `attendance_percentage` = VALUES(`attendance_percentage`);
END//

CREATE TRIGGER `trg_php_presensi_after_update`
AFTER UPDATE ON `sia_presensi`
FOR EACH ROW
BEGIN
  INSERT INTO `sia_presensi_rekap_bulanan` (
    `siswa_id`, `period_month`, `total_days`, `total_hadir`, `total_terlambat`,
    `total_sakit`, `total_izin`, `total_alpa`, `total_ai_verified`, `avg_ai_confidence`,
    `attendance_percentage`
  )
  SELECT
    NEW.`siswa_id`, NEW.`attendance_month`, COUNT(*),
    SUM(CASE WHEN `status` = 'Hadir' THEN 1 ELSE 0 END),
    SUM(CASE WHEN `status` = 'Terlambat' THEN 1 ELSE 0 END),
    SUM(CASE WHEN `status` = 'Sakit' THEN 1 ELSE 0 END),
    SUM(CASE WHEN `status` = 'Izin' THEN 1 ELSE 0 END),
    SUM(CASE WHEN `status` = 'Alpa' THEN 1 ELSE 0 END),
    SUM(CASE WHEN `ai_verified` = 1 THEN 1 ELSE 0 END),
    ROUND(AVG(CASE WHEN `ai_verified` = 1 THEN `ai_confidence` ELSE NULL END), 2),
    ROUND(CASE WHEN COUNT(*) > 0 THEN (SUM(CASE WHEN `status` IN ('Hadir', 'Terlambat') THEN 1 ELSE 0 END) * 100.0 / COUNT(*)) ELSE 0 END, 2)
  FROM `sia_presensi`
  WHERE `siswa_id` = NEW.`siswa_id` AND `attendance_month` = NEW.`attendance_month`
  ON DUPLICATE KEY UPDATE
    `total_days` = VALUES(`total_days`),
    `total_hadir` = VALUES(`total_hadir`),
    `total_terlambat` = VALUES(`total_terlambat`),
    `total_sakit` = VALUES(`total_sakit`),
    `total_izin` = VALUES(`total_izin`),
    `total_alpa` = VALUES(`total_alpa`),
    `total_ai_verified` = VALUES(`total_ai_verified`),
    `avg_ai_confidence` = VALUES(`avg_ai_confidence`),
    `attendance_percentage` = VALUES(`attendance_percentage`);
END//

CREATE TRIGGER `trg_php_presensi_after_delete`
AFTER DELETE ON `sia_presensi`
FOR EACH ROW
BEGIN
  DELETE FROM `sia_presensi_rekap_bulanan`
  WHERE `siswa_id` = OLD.`siswa_id` AND `period_month` = OLD.`attendance_month`;

  INSERT INTO `sia_presensi_rekap_bulanan` (
    `siswa_id`, `period_month`, `total_days`, `total_hadir`, `total_terlambat`,
    `total_sakit`, `total_izin`, `total_alpa`, `total_ai_verified`, `avg_ai_confidence`,
    `attendance_percentage`
  )
  SELECT
    OLD.`siswa_id`, OLD.`attendance_month`, COUNT(*),
    SUM(CASE WHEN `status` = 'Hadir' THEN 1 ELSE 0 END),
    SUM(CASE WHEN `status` = 'Terlambat' THEN 1 ELSE 0 END),
    SUM(CASE WHEN `status` = 'Sakit' THEN 1 ELSE 0 END),
    SUM(CASE WHEN `status` = 'Izin' THEN 1 ELSE 0 END),
    SUM(CASE WHEN `status` = 'Alpa' THEN 1 ELSE 0 END),
    SUM(CASE WHEN `ai_verified` = 1 THEN 1 ELSE 0 END),
    ROUND(AVG(CASE WHEN `ai_verified` = 1 THEN `ai_confidence` ELSE NULL END), 2),
    ROUND(CASE WHEN COUNT(*) > 0 THEN (SUM(CASE WHEN `status` IN ('Hadir', 'Terlambat') THEN 1 ELSE 0 END) * 100.0 / COUNT(*)) ELSE 0 END, 2)
  FROM `sia_presensi`
  WHERE `siswa_id` = OLD.`siswa_id` AND `attendance_month` = OLD.`attendance_month`
  HAVING COUNT(*) > 0;
END//

DELIMITER ;

-- ==============================================================================
-- SEED DATA LENGKAP
-- ==============================================================================

INSERT INTO `identitas_sekolah` (`id`, `name`, `short_name`, `tagline`, `motto`, `npsn`, `accreditation`, `headmaster_name`, `headmaster_nip`, `established_year`, `address`, `phone`, `alt_phone`, `whatsapp`, `email`, `vision`, `missions`) VALUES
(1, 'SMK YAPEK GOMBONG', 'SMK YAGO', 'Lembaga Pendidikan Kejuruan Berkualitas', 'Beriman, Kompeten, Kreatif, Mandiri & Berdaya Saing Global', '20330310', 'A (Unggul)', 'Drs. H. Suwarno, M.M.', '19680512 199403 1 004', '1967', 'Jl. Merbabu No. 64, Wero, Gombong, Kab. Kebumen, Jawa Tengah 54416', '(0287) 472316', '(0287) 471326', '6281226789020', 'smkyapekgombong@gmail.com', 'Menjadi Lembaga Pendidikan dan Pelatihan Kejuruan yang Unggul, Berakhlak Mulia, Berstandar Nasional dan Berdaya Saing Global pada Tahun 2030.', '["Menyelenggarakan proses pembelajaran berbasis industri (Teaching Factory) dan sertifikasi kompetensi BNSP.","Membina karakter peserta didik yang beriman, bertakwa, disiplin, berjiwa wirausaha dan berakhlak mulia.","Memperluas jejaring kemitraan strategis dengan dunia usaha dan industri (DU/DI) skala nasional maupun internasional.","Mengoptimalkan peran Bursa Kerja Khusus (BKK) dalam penyaluran tenaga kerja lulusan yang siap kerja dan mandiri."]')
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`);

INSERT INTO `kepala_sekolah` (`id`, `name`, `title`, `nip`, `avatar`, `period`, `quote`, `speech_greeting`, `speech_content_1`, `speech_content_2`, `speech_closing`) VALUES
(1, 'Drs. H. Suwarno, M.M.', 'Kepala SMK YAPEK Gombong', '19680512 199403 1 004', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=500&q=80', '2020 - Sekarang', 'Mempersiapkan Generasi Berkeahlian Nyata, Siap Kerja dan Berakhlakul Karimah', 'Assalamu’alaikum Warahmatullahi Wabarakatuh.', 'Selamat datang di portal resmi SMK YAPEK Gombong. Pendidikan vokasi saat ini dituntut tidak hanya adaptif terhadap lompatan teknologi digital dan otomatisasi industri, melainkan juga harus kokoh menanamkan karakter integritas, kedisiplinan kerja, kejujuran, dan kemandirian berwirausaha bagi setiap peserta didik.', 'Melalui 6 program kompetensi keahlian unggulan kami, sarana prasarana laboratorium berstandar industri, tenaga pendidik yang tersertifikasi asesor BNSP, serta jejaring kemitraan Bursa Kerja Khusus (BKK) yang terpercaya, kami bertekad mengawal setiap siswa mewujudkan impian karir terbaiknya.', 'Mari bersama melangkah pasti dan menjemput masa depan gemilang di SMK YAPEK Gombong. Wassalamu’alaikum Warahmatullahi Wabarakatuh.')
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`);

INSERT INTO `admin_roles` (`role_name`, `description`, `default_permissions_json`) VALUES
('Super Admin', 'Akses penuh seluruh modul portal CMS & database.', '["articles","ppdb","gallery","testimonials","headmaster","identity","traffic","database","users"]'),
('Operator PPDB', 'Mengelola pendaftaran & verifikasi PPDB.', '["ppdb","traffic"]'),
('Editor Berita', 'Mengelola berita, galeri & testimoni alumni.', '["articles","gallery","testimonials","traffic"]'),
('Kepala Sekolah', 'Melihat laporan, sambutan kepsek & publikasi.', '["headmaster","traffic","articles","gallery","testimonials"]'),
('Staf BKK', 'Mengelola lowongan & pelamar BKK.', '["testimonials","articles","traffic"]')
ON DUPLICATE KEY UPDATE `default_permissions_json` = VALUES(`default_permissions_json`);

-- Catatan keamanan: bcrypt hash contoh di bawah untuk kata sandi 'password'; login.php mendukung fallback demo 'admin123'.
-- Di server produksi, ganti password via password_hash('PASSWORD_KUAT', PASSWORD_BCRYPT) & hapus fallback plaintext.
INSERT INTO `users_admin` (`id`, `username`, `email`, `password`, `name`, `role`, `department`, `phone`, `status`, `permissions_json`) VALUES
(1, 'admin', 'admin@smkyapekgombong.sch.id', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'Admin Utama Humas & IT', 'Super Admin', 'Unit Sistem Informasi & IT Center', '0812-3456-7890', 'active', '["articles","ppdb","gallery","testimonials","headmaster","identity","traffic","database","users"]'),
(2, 'kepsek', 'kepsek@smkyapekgombong.sch.id', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'Drs. H. Suwarno, M.M.', 'Kepala Sekolah', 'Pimpinan & Manajemen Sekolah', '0813-9876-5432', 'active', '["headmaster","traffic","articles","gallery","testimonials"]'),
(3, 'redaksi', 'redaksi@smkyapekgombong.sch.id', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'Tim Redaksi & Humas', 'Editor Berita', 'Humas & Publikasi Digital', '0821-4567-8901', 'active', '["articles","gallery","testimonials","traffic"]'),
(4, 'operator', 'ppdb@smkyapekgombong.sch.id', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'Panitia PPDB 2026/2027', 'Operator PPDB', 'Kesiswaan & Panitia PPDB', '0857-1122-3344', 'active', '["ppdb","traffic"]')
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`);

INSERT INTO `jurusan` (`id`, `code`, `name`, `accreditation`, `short_desc`, `description`, `icon_name`, `color_hex`, `image`, `career_opportunities`, `industry_partners`) VALUES
(1, 'TKJ', 'Teknik Komputer & Jaringan', 'A', 'Rekayasa jaringan, server cloud, fiber optic & keamanan siber.', 'Membekali peserta didik dengan keahlian merakit komputer, routing Mikrotik/Cisco, administrasi server Linux/Windows, fiber optic, dan internet security.', 'Network', '#0284c7', 'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?auto=format&fit=crop&w=900&q=80', 'Network Engineer, Cloud Administrator, IT Support, Cyber Security Analyst', 'PT Telkom Indonesia, MikroTik Academy, Biznet Networks, Lintasarta'),
(2, 'AKL', 'Akuntansi & Keuangan Lembaga', 'A', 'Pembukuan digital, perpajakan, audit keuangan & Accurate/MYOB.', 'Fokus pada siklus akuntansi jasa, dagang, manufaktur, akuntansi perbankan, perpajakan e-Faktur, serta software akuntansi Accurate dan MYOB.', 'Calculator', '#059669', 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=900&q=80', 'Staff Accounting, Teller Bank, Staf Perpajakan, Payroll Officer', 'Bank Jateng, Bank Mandiri, BPR Kebumen, KAP'),
(3, 'MP', 'Manajemen Perkantoran & Layanan Bisnis', 'A', 'Administrasi profesional, sekretaris eksekutif & e-filing.', 'Membekali kompetensi surat menyurat digital, kearsipan elektronik, public relations, protokoler, dan korespondensi bisnis dwibahasa.', 'Briefcase', '#d97706', 'https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&w=900&q=80', 'Sekretaris Eksekutif, Staf Administrasi, Front Office, Arsiparis Digital', 'Dinas Tenaga Kerja Kebumen, PT POS Indonesia, BUMN & Swasta'),
(4, 'PM', 'Pemasaran & Bisnis Digital', 'A', 'Strategi e-commerce, content marketing & ritel modern.', 'Mempelajari social media marketing, SEO/SEM, fotografi produk, live streaming commerce, dan manajemen ritel berstandar industri.', 'ShoppingBag', '#ea580c', 'https://images.unsplash.com/photo-1556742049-0a67c5574f73?auto=format&fit=crop&w=900&q=80', 'Digital Marketing Specialist, Store Supervisor, Content Creator, Entrepreneur', 'Alfamart Group, Indomaret Group, Shopee Indonesia'),
(5, 'TKKR', 'Tata Kecantikan Kulit & Rambut', 'A', 'Tata rias artistik, perawatan kulit, spa & hair styling.', 'Program unggulan dilengkapi salon & spa standar industri untuk bridal makeup, facial treatment, body spa, nail art, dan hair colouring.', 'Sparkles', '#e11d48', 'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=900&q=80', 'MUA Profesional, Beauty Therapist, Hair Stylist, Owner Salon & Spa', 'PT Paragon (Wardah), Martha Tilaar, Rudy Hadisuwarno'),
(6, 'TKR', 'Teknik Kendaraan Ringan Otomotif', 'A', 'Mesin otomotif EFI, sasis, kelistrikan mobil & diagnostik scanner.', 'Mendidik calon mekanik andal dalam diagnosis engine scanner OBD-II, overhaul mesin bensin/diesel, AC mobil, dan rem ABS.', 'Wrench', '#4f46e5', 'https://images.unsplash.com/photo-1486006920555-c77dce18193b?auto=format&fit=crop&w=900&q=80', 'Mekanik Bengkel Resmi, Service Advisor, QC Otomotif, Pemilik Bengkel', 'PT Astra Honda Motor, Auto2000, Suzuki Indomobil')
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`);

INSERT INTO `berita` (`id`, `title`, `slug`, `category`, `summary`, `content`, `image`, `author`, `views`, `is_headline`) VALUES
(1, 'Penerimaan Peserta Didik Baru (PPDB) SMK YAPEK Gombong Tahun Ajaran 2026/2027 Dibuka', 'ppdb-tahun-ajaran-2026-2027-dibuka', 'PPDB', 'SMK YAPEK Gombong membuka pendaftaran calon peserta didik baru melalui jalur Reguler, Prestasi, dan Afirmasi KIP.', 'Pendaftaran dibuka secara daring maupun luring di Sekretariat PPDB Jl. Merbabu No. 64 Wero, Gombong. Tersedia beasiswa bebas SPI bagi siswa berprestasi.', 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=800&q=80', 'Panitia PPDB 2026', 1420, 1),
(2, 'Siswa TKJ SMK YAPEK Raih Juara 1 LKS Tingkat Karesidenan Kedu Bidang Network System', 'siswa-smk-yapek-raih-juara-1-lks-2026', 'Prestasi', 'Dwi Cahyo siswa kelas XII TKJ menyabet medali emas LKS bidang IT Network System Administration.', 'Prestasi membanggakan diraih di ajang LKS tingkat Karesidenan Kedu tahun 2026 dan melaju ke tingkat Provinsi Jawa Tengah.', 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80', 'Humas SMK YAGO', 980, 1),
(3, 'Campus Hiring BKK YAPEK Bersama PT Astra & Alfamart Group', 'campus-hiring-bkk-astra-otoparts', 'BKK', '180 calon lulusan dan alumni mengikuti rekrutmen kerja massal dan walk-in interview di aula utama.', 'Bursa Kerja Khusus (BKK) YAPEK rutin menggelar penyaluran kerja industri tiap kuartal demi menjaga serapan lulusan di atas 89%.', 'https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=800&q=80', 'Koordinator BKK', 1850, 1),
(4, 'Workshop Beauty Demo & Masterclass Bridal Makeup Jurusan TKKR', 'workshop-beauty-demo-masterclass-tkkr', 'Kegiatan', 'Jurusan Tata Kecantikan Kulit & Rambut menggelar workshop rias pengantin modern bersama MUA profesional.', 'Sebanyak 75 siswi mengikuti sesi praktik langsung teknik skin preparation, blending complexion, dan sanggul modern.', 'https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?auto=format&fit=crop&w=800&q=80', 'Ketua Program TKKR', 760, 0)
ON DUPLICATE KEY UPDATE `title` = VALUES(`title`);

INSERT INTO `lampiran_berita` (`id`, `berita_id`, `name`, `file_type`, `file_size`, `url`, `upload_date`) VALUES
(1, 1, 'Juknis_PPDB_SMK_YAPEK_2026_2027.pdf', 'pdf', '2.4 MB', '#', '20 Sep 2026'),
(2, 1, 'Formulir_Pendaftaran_Siswa_Baru_2026.docx', 'docx', '485 KB', '#', '20 Sep 2026'),
(3, 2, 'Berita_Acara_Hasil_Penilaian_LKS_Karesidenan_Kedu.pdf', 'pdf', '1.8 MB', '#', '14 Sep 2026'),
(4, 3, 'Daftar_Peserta_Lolos_Seleksi_Campus_Hiring.xlsx', 'xlsx', '320 KB', '#', '08 Sep 2026')
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`);

INSERT INTO `foto_berita` (`id`, `berita_id`, `url`, `caption`, `sort_order`) VALUES
(1, 1, 'https://images.unsplash.com/photo-1577896851231-70ef18881754?auto=format&fit=crop&w=800&q=80', 'Pelayanan verifikasi berkas PPDB di ruang sekretariat', 1),
(2, 2, 'https://images.unsplash.com/photo-1567427017947-545c5f8d16ad?auto=format&fit=crop&w=800&q=80', 'Penyerahan medali emas juara LKS Karesidenan Kedu', 2)
ON DUPLICATE KEY UPDATE `caption` = VALUES(`caption`);

INSERT INTO `pendaftar_ppdb` (`registration_number`, `full_name`, `nisn`, `gender`, `birth_place`, `birth_date`, `origin_school`, `chosen_major`, `second_major`, `track`, `parent_name`, `parent_phone`, `email`, `address`, `average_score`, `status`) VALUES
('YAGO-2026-001', 'Rizky Pratama Yudha', '0089281721', 'Laki-laki', 'Kebumen', '2010-04-15', 'SMP Negeri 1 Gombong', 'TKJ', 'TKR', 'Prestasi', 'Bambang Sugiono', '081234567890', 'rizky.pratama@gmail.com', 'Jl. Yos Sudarso No. 12, Wero, Gombong', 88.50, 'Lolos Seleksi Administrasi'),
('YAGO-2026-002', 'Anisa Nur Rahmawati', '0091827364', 'Perempuan', 'Gombong', '2010-08-22', 'MTs Negeri 1 Kebumen', 'AKL', 'MP', 'Reguler', 'Siti Aminah', '082198765432', 'anisa.nur@gmail.com', 'Desa Semondo RT 02/03, Gombong', 86.00, 'Diverifikasi'),
('YAGO-2026-003', 'Nabila Putri Anggraeni', '0087654321', 'Perempuan', 'Kebumen', '2010-11-05', 'SMP Negeri 2 Karanganyar', 'TKKR', 'PM', 'Afirmasi / KIP', 'Haryanto', '085712345678', 'nabila.putri@gmail.com', 'Jl. Raya Karanganyar Km. 3, Kebumen', 84.80, 'Pending')
ON DUPLICATE KEY UPDATE `full_name` = VALUES(`full_name`);

INSERT INTO `lowongan_bkk` (`id`, `title`, `company`, `location`, `job_type`, `salary_range`, `requirements`, `deadline`, `status`) VALUES
(1, 'Staff Junior Network Engineer & IT Support', 'PT Telkom Akses / Mitra Gombong', 'Kebumen & Purwokerto', 'Full Time', 'Rp 2.800.000 - Rp 3.800.000', 'Lulusan SMK TKJ, memahami TCP/IP, Mikrotik & fiber optik, memiliki SIM C aktif.', '2026-10-10', 'Dibuka'),
(2, 'Junior Accounting & Kasir Toko Ritel', 'PT Sumber Alfaria Trijaya Tbk (Alfamart)', 'Gombong, Kebumen & Banyumas', 'Full Time', 'Rp 2.600.000 - Rp 3.400.000', 'Lulusan SMK AKL/PM, teliti berhitung & menguasai Excel dasar.', '2026-10-15', 'Dibuka'),
(3, 'Beauty Therapist & Hair Stylist Trainee', 'Glow Beauty Clinic & Salon Premium', 'Kebumen Kota & Gombong', 'Full Time', 'Rp 2.700.000 + Insentif', 'Lulusan SMK TKKR, menyukai dunia estetika dan hospitality.', '2026-10-25', 'Dibuka'),
(4, 'Staff Administrasi & Customer Service', 'PT Mandiri Finance Cabang Kebumen', 'Gombong - Kebumen', 'Kontrak', 'Rp 2.900.000 - Rp 3.500.000', 'Lulusan SMK MP/AKL, cekatan mengetik & mengoperasikan MS Office.', '2026-10-30', 'Dibuka')
ON DUPLICATE KEY UPDATE `title` = VALUES(`title`);

INSERT INTO `lamaran_bkk` (`id`, `lowongan_id`, `applicant_name`, `major`, `graduation_year`, `phone`, `email`, `status`) VALUES
(1, 1, 'Ahmad Fauzi Alamsyah', 'TKJ', '2026 (Calon Lulusan)', '081234567890', 'ahmad.fauzi@smkyapek.sch.id', 'Seleksi Berkas'),
(2, 2, 'Rina Novita Sari', 'AKL', '2025', '085298765432', 'rina.novita@gmail.com', 'Wawancara')
ON DUPLICATE KEY UPDATE `applicant_name` = VALUES(`applicant_name`);

INSERT INTO `testimoni_alumni` (`id`, `name`, `graduation_year`, `major`, `role`, `company`, `avatar`, `content`, `highlight`, `rating`, `featured`, `status`, `shared_at`) VALUES
(1, 'Bagas Prasetyo, S.Kom.', 2025, 'TKJ', 'Junior Cloud & Network Engineer', 'PT Telkom Akses Regional Jawa Tengah', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80', 'Berkat sertifikasi Mikrotik dan kurikulum fiber optic di SMK YAPEK Gombong, saat tes teknis saya sudah sangat terbiasa.', 'Diterima kerja sebelum wisuda', 5, 1, 'approved', '15 Januari 2026'),
(2, 'Rina Novita Sari', 2025, 'AKL', 'Junior Auditor & Finance Staff', 'KAP Semarang', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=250&q=80', 'Praktik software Accurate di lab komputer SMK YAPEK benar-benar mencerminkan kondisi riil di kantor audit.', 'Sertifikasi BNSP Teknisi Akuntansi Yunior', 5, 1, 'approved', '20 Januari 2026'),
(3, 'Dimas Arya Saputra', 2024, 'TKR', 'Diagnostic Master Technician', 'Auto2000 Kebumen & Yogyakarta', 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=250&q=80', 'Fasilitas bengkel dan unit mesin injeksi EFI sangat memadai mengikuti teknologi mobil modern.', 'Juara 1 LKS Otomotif Karesidenan Kedu 2024', 5, 1, 'approved', '05 Februari 2026'),
(4, 'Wahyu Ramadhan Pratama', 2025, 'TKJ', 'Fiber Optic Field Engineer', 'PT Lintasarta Regional Kedu', 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=250&q=80', 'Pembekalan OTDR dan splicing fiber optik di sekolah sangat presisi sesuai standar lapangan.', 'Lolos Rekrutmen Khusus Mitra Industri', 5, 0, 'pending', NULL)
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`);

INSERT INTO `galeri_kegiatan` (`id`, `title`, `activity_type`, `date_text`, `location`, `image`, `caption`, `photographer`, `featured`) VALUES
(1, 'Praktik Uji Diagnostik Sistem Injeksi Otomotif TKR', 'Praktik Kejuruan', '18 September 2026', 'Bengkel Otomotif Modern SMK YAPEK', 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=800&q=80', 'Siswa kelas XII TKR mempraktikkan diagnosis kelistrikan mesin dengan scanner OBD-II.', 'Tim Dokumentasi Humas', 1),
(2, 'Konfigurasi Server & Fiber Optic di Laboratorium TKJ', 'Praktik Kejuruan', '14 September 2026', 'Lab Cisco & Fiber Optic TKJ', 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=800&q=80', 'Praktikum splicing kabel fiber optic dan routing Mikrotik bersama instruktur industri.', 'Humas SMK YAPEK', 1),
(3, 'Upacara Peringatan Hari Kemerdekaan RI Ke-81', 'Upacara & Apel', '17 Agustus 2026', 'Plaza Upacara SMK YAPEK Gombong', 'https://images.unsplash.com/photo-1526976668912-1a811878dd37?auto=format&fit=crop&w=800&q=80', 'Keluarga besar SMK YAPEK Gombong melangsungkan upacara bendera dengan khidmat.', 'Tim Media Sekolah', 1),
(4, 'Kunjungan Industri di PT Astra Daihatsu Motor', 'Kunjungan Industri', '28 Agustus 2026', 'Plant Perakitan - Karawang', 'https://images.unsplash.com/photo-1565043589221-1a6fd9ae45c7?auto=format&fit=crop&w=800&q=80', 'Edukasi lapangan menyaksikan langsung teknologi robotika perakitan mobil modern.', 'Koordinator BKK', 1)
ON DUPLICATE KEY UPDATE `title` = VALUES(`title`);

INSERT INTO `sia_siswa` (`id`, `nis`, `nisn`, `full_name`, `initials`, `class_name`, `major_code`, `homeroom_teacher`, `academic_year`, `parent_name`, `parent_phone`) VALUES
(1, '24251001', '0072819283', 'Ahmad Fauzi Alamsyah', 'AF', 'XI TKJ 1', 'TKJ', 'Budi Santoso, S.Kom.', '2026/2027', 'H. Hendra Alamsyah', '6281234567891')
ON DUPLICATE KEY UPDATE `full_name` = VALUES(`full_name`), `nis` = VALUES(`nis`), `parent_phone` = VALUES(`parent_phone`);

INSERT INTO `sia_wa_pengaturan` (`id`, `schedule_time`, `timezone`, `enabled`, `notify_present`, `notify_absent`, `gateway_provider`, `template_present`, `template_absent`) VALUES
(1, '08:00', 'Asia/Jakarta', 1, 1, 1, 'Simulasi Lokal',
 'Assalamu''alaikum Bapak/Ibu, menginformasikan bahwa ananda {nama} (NIS: {nis}, Kelas: {kelas}) tercatat *{status}* pada {tanggal} pukul {jam} WIB. Terima kasih - {sekolah}.',
 'Assalamu''alaikum Bapak/Ibu, menginformasikan bahwa hingga pukul 08.00 WIB ({tanggal}), ananda {nama} (NIS: {nis}, Kelas: {kelas}) tercatat *{status}*. Mohon konfirmasi kepada wali kelas. Terima kasih - {sekolah}.')
ON DUPLICATE KEY UPDATE `schedule_time` = VALUES(`schedule_time`);

INSERT INTO `sia_jadwal` (`id`, `day`, `time_range`, `subject`, `teacher`, `room`, `major_code`, `class_name`) VALUES
(1, 'Senin', '07:00 - 08:30', 'Upacara Bendera & Pembinaan Karakter', 'Tim Kesiswaan', 'Lapangan Utama', 'Umum', 'XI TKJ 1'),
(2, 'Senin', '08:30 - 10:00', 'Administrasi Infrastruktur Jaringan (AIJ)', 'Budi Santoso, S.Kom.', 'Lab TKJ 1', 'TKJ', 'XI TKJ 1'),
(3, 'Selasa', '07:15 - 09:30', 'Teknologi Layanan Jaringan (TLJ)', 'Wahyu Hidayat, M.Kom.', 'Lab TKJ 2', 'TKJ', 'XI TKJ 1'),
(4, 'Rabu', '07:15 - 10:15', 'Praktikum Fiber Optik & Splicing', 'Eko Prasetyo, S.T.', 'Lab Hardware TKJ', 'TKJ', 'XI TKJ 1'),
(5, 'Kamis', '07:15 - 09:45', 'Produk Kreatif & Kewirausahaan (PKK)', 'Dra. Sri Mulyani', 'Business Lab', 'Umum', 'XI TKJ 1'),
(6, 'Jumat', '08:45 - 11:00', 'Projek Penguatan Profil Pelajar Pancasila (P5)', 'Fasilitator P5', 'Aula Utama', 'Umum', 'XI TKJ 1')
ON DUPLICATE KEY UPDATE `subject` = VALUES(`subject`);

INSERT INTO `sia_nilai` (`siswa_id`, `subject_code`, `subject_name`, `teacher`, `kkm`, `knowledge_score`, `skill_score`, `grade`, `status`) VALUES
(1, 'C3-TKJ-01', 'Administrasi Infrastruktur Jaringan', 'Budi Santoso, S.Kom.', 75, 89.00, 92.00, 'A', 'Tuntas'),
(1, 'C3-TKJ-02', 'Teknologi Layanan Jaringan', 'Wahyu Hidayat, M.Kom.', 75, 86.00, 88.00, 'A', 'Tuntas'),
(1, 'C3-TKJ-03', 'Administrasi Sistem Jaringan', 'Budi Santoso, S.Kom.', 75, 84.00, 90.00, 'A', 'Tuntas'),
(1, 'A-BIN-01', 'Bahasa Indonesia', 'Dra. Tri Astuti', 75, 82.00, 85.00, 'B', 'Tuntas'),
(1, 'A-PAI-01', 'Pendidikan Agama Islam', 'Drs. H. Ahmad Munir', 75, 90.00, 92.00, 'A', 'Tuntas')
ON DUPLICATE KEY UPDATE `knowledge_score` = VALUES(`knowledge_score`);

INSERT INTO `sia_presensi` (`siswa_id`, `attendance_date`, `attendance_month`, `check_in_time`, `status`, `attendance_method`, `ai_verified`, `ai_confidence`, `ai_summary`, `location`, `notes`) VALUES
(1, '2026-09-18', '2026-09', '06:55:00', 'Hadir', 'Kamera AI', 1, 95.40, 'Wajah tunggal terdeteksi jelas.', 'Kampus SMK YAPEK Gombong', 'Tepat waktu'),
(1, '2026-09-19', '2026-09', NULL, 'Izin', 'Surat Izin', 0, NULL, NULL, 'Rumah', 'Acara keluarga'),
(1, '2026-09-21', '2026-09', '06:55:00', 'Hadir', 'Kamera AI', 1, 96.10, 'Kehadiran terverifikasi kamera AI.', 'Kampus SMK YAPEK Gombong', 'Tepat waktu'),
(1, '2026-10-06', '2026-10', '07:08:00', 'Terlambat', 'Kamera AI', 1, 93.20, 'Wajah terverifikasi, masuk setelah 07:00 WIB.', 'Kampus SMK YAPEK Gombong', 'Terlambat 8 menit'),
(1, '2026-10-07', '2026-10', '06:51:00', 'Hadir', 'Kamera AI', 1, 96.80, 'Verifikasi kamera AI berhasil.', 'Kampus SMK YAPEK Gombong', 'Tepat waktu'),
(1, '2026-11-11', '2026-11', '06:52:00', 'Hadir', 'Kamera AI', 1, 96.50, 'Wajah tunggal jelas dan pencahayaan baik.', 'Kampus SMK YAPEK Gombong', 'Tepat waktu'),
(1, '2026-12-22', '2026-12', '06:49:00', 'Hadir', 'Kamera AI', 1, 97.10, 'Kehadiran terverifikasi kamera AI.', 'Kampus SMK YAPEK Gombong', 'Tepat waktu'),
(1, '2026-12-23', '2026-12', '06:53:00', 'Hadir', 'Kamera AI', 1, 96.20, 'Wajah tunggal jelas.', 'Kampus SMK YAPEK Gombong', 'Tepat waktu')
ON DUPLICATE KEY UPDATE `status` = VALUES(`status`), `attendance_month` = VALUES(`attendance_month`), `ai_verified` = VALUES(`ai_verified`);

INSERT INTO `sia_materi` (`id`, `title`, `author`, `major_code`, `file_size`, `file_ext`, `file_url`) VALUES
(1, 'Modul Konfigurasi Routing Dinamis OSPF & BGP', 'Budi Santoso, S.Kom.', 'TKJ', '4.2 MB', 'PDF', '#'),
(2, 'Panduan Praktik Penyambungan Kabel Fiber Optik (Splicing)', 'Eko Prasetyo, S.T.', 'TKJ', '6.8 MB', 'PDF', '#'),
(3, 'Bahan Ajar Kewirausahaan Digital & Business Model Canvas', 'Dra. Sri Mulyani', 'Umum', '3.1 MB', 'PDF', '#'),
(4, 'Vocational English: Job Interview & Resume Preparation', 'Nur Endah, S.Pd.', 'Umum', '2.5 MB', 'PDF', '#')
ON DUPLICATE KEY UPDATE `title` = VALUES(`title`);

INSERT INTO `instagram_profil` (`username`, `full_name`, `verified`, `bio`, `posts_count`, `followers_label`, `following_count`, `avatar_url`, `instagram_url`) VALUES
('smkyapekgombong', 'SMK YAPEK GOMBONG (OFFICIAL)', 1, 'Lembaga Pendidikan Kejuruan Berkualitas (Est. 1967) | Akreditasi A Unggul | NPSN: 20330310', 1548, '14.8K', 286, 'https://images.unsplash.com/photo-1546410531-bb4caa6b424d?auto=format&fit=crop&w=300&q=80', 'https://www.instagram.com/smkyapekgombong/')
ON DUPLICATE KEY UPDATE `full_name` = VALUES(`full_name`);

INSERT INTO `instagram_posts` (`id`, `username`, `image_url`, `caption`, `likes`, `comments_count`, `timestamp_label`, `type`, `category`, `permalink`) VALUES
('ig-1', 'smkyapekgombong', 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=800&q=80', 'Kunjungan Industri & Penandatanganan MoU Kelas Khusus dengan Mitra Nasional!', 842, 46, '2 jam yang lalu', 'carousel', 'kegiatan', 'https://www.instagram.com/smkyapekgombong/'),
('ig-2', 'smkyapekgombong', 'https://images.unsplash.com/photo-1567427017947-545c5f8d16ad?auto=format&fit=crop&w=800&q=80', 'Tim Siswa SMK YAPEK Gombong meraih Juara 1 LKS Otomotif tingkat Karesidenan Kedu 2026.', 2130, 174, '3 hari yang lalu', 'photo', 'prestasi', 'https://www.instagram.com/smkyapekgombong/')
ON DUPLICATE KEY UPDATE `likes` = VALUES(`likes`);

INSERT INTO `pesan_kontak` (`id`, `name`, `email`, `phone`, `subject`, `message`, `status`) VALUES
(1, 'Budi Santoso', 'budi.ortu@gmail.com', '081299887766', 'Informasi PPDB 2026/2027', 'Mohon informasi syarat pendaftaran jalur prestasi.', 'Baru')
ON DUPLICATE KEY UPDATE `subject` = VALUES(`subject`);

INSERT INTO `trafik_harian` (`date_label`, `day_name`, `traffic_date`, `visitors`, `pageviews`) VALUES
('15 Sep', 'Sen', '2026-09-15', 1420, 4580),
('16 Sep', 'Sel', '2026-09-16', 1680, 5210),
('17 Sep', 'Rab', '2026-09-17', 1950, 6140),
('18 Sep', 'Kam', '2026-09-18', 1820, 5890),
('19 Sep', 'Jum', '2026-09-19', 2150, 6820),
('20 Sep', 'Sab', '2026-09-20', 2480, 7950),
('21 Sep', 'Min', '2026-09-21', 2790, 8940)
ON DUPLICATE KEY UPDATE `visitors` = VALUES(`visitors`);

INSERT INTO `sumber_trafik` (`source`, `visitors`, `percentage`, `trend`, `color`) VALUES
('Pencarian Google (Organik)', 8420, 46.00, '+12.4%', '#0F4374'),
('Instagram @smkyapekgombong', 4890, 27.00, '+24.8%', '#E1306C'),
('WhatsApp Broadcast / Referral', 2750, 15.00, '+8.1%', '#25D366'),
('Akses Langsung (Direct URL)', 1540, 8.00, '+3.2%', '#F59E0B')
ON DUPLICATE KEY UPDATE `visitors` = VALUES(`visitors`);

INSERT INTO `halaman_populer` (`path`, `name`, `views`, `percentage`) VALUES
('/', 'Beranda Utama & Profil Sekolah', 24150, 38.00),
('/ppdb', 'Portal Pendaftaran Siswa Baru (PPDB Online)', 18420, 29.00),
('/majors', '6 Kompetensi Keahlian / Jurusan Unggulan', 9850, 16.00),
('/bkk', 'Bursa Kerja Khusus & Lowongan Kerja Industri', 6340, 10.00)
ON DUPLICATE KEY UPDATE `views` = VALUES(`views`);

INSERT INTO `log_pengunjung` (`id`, `ip_masked`, `page`, `source`, `device`, `city`, `visit_time`) VALUES
(1, '182.253.***.24', 'Portal PPDB Online', 'Instagram Stories', 'Mobile', 'Gombong, Kebumen', 'Baru saja'),
(2, '114.122.***.89', 'Program Keahlian TKJ', 'Google Search', 'Mobile', 'Purwokerto', '1 menit lalu'),
(3, '36.85.***.112', 'Lowongan Kerja PT Telkom Akses', 'WhatsApp Direct', 'Desktop', 'Kebumen Kota', '3 menit lalu')
ON DUPLICATE KEY UPDATE `page` = VALUES(`page`);

SET FOREIGN_KEY_CHECKS = 1;
COMMIT;
