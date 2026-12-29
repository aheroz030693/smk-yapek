-- ==============================================================================
-- DATABASE MYSQL LENGKAP - PORTAL RESMI & SISTEM INFORMASI AKADEMIK (SIA)
-- SMK YAPEK GOMBONG, KABUPATEN KEBUMEN, JAWA TENGAH
-- ==============================================================================
-- Versi Skema       : 3.0.0 (Lengkap Seluruh Fitur Website)
-- Kompatibilitas    : MySQL 5.7+ / MySQL 8.0+ / MariaDB 10.3+ (XAMPP / Laragon / cPanel)
-- Mesin Penyimpanan : InnoDB
-- Karakter Encoding : utf8mb4 / utf8mb4_unicode_ci
-- Total Tabel       : 26 Tabel Relasional
-- Total Views       : 5 SQL Views (Tanpa DEFINER, aman untuk Shared Hosting)
--
-- CARA IMPORT DI PHPMYADMIN (XAMPP / LARAGON / CPANEL):
-- 1. Buka http://localhost/phpmyadmin
-- 2. Klik tab "Import"
-- 3. Pilih file database_mysql_xampp.sql
-- 4. Klik tombol "Import" / "Kirim"
-- Database `smk_yapek_db` akan dibuat otomatis beserta seluruh tabel, relasi, view & data awal.
-- ==============================================================================

SET FOREIGN_KEY_CHECKS = 0;
SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+07:00";

-- ==============================================================================
-- 1. PEMBUATAN & PEMILIHAN DATABASE
-- ==============================================================================
CREATE DATABASE IF NOT EXISTS `smk_yapek_db`
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE `smk_yapek_db`;

-- ==============================================================================
-- GRUP A: PROFIL SEKOLAH, PIMPINAN & PROGRAM KEAHLIAN
-- ==============================================================================

-- TABEL 1: school_identity (Identitas, Kontak, Visi, Misi & Statistik Sekolah)
CREATE TABLE IF NOT EXISTS `school_identity` (
    `id` VARCHAR(50) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `short_name` VARCHAR(50) NOT NULL,
    `motto` VARCHAR(255) DEFAULT NULL,
    `tagline` TEXT DEFAULT NULL,
    `logo` TEXT DEFAULT NULL,
    `npsn` VARCHAR(20) NOT NULL,
    `accreditation` VARCHAR(30) DEFAULT 'A (Unggul)',
    `established_year` VARCHAR(10) DEFAULT '1967',
    `address` TEXT NOT NULL,
    `phone` VARCHAR(50) DEFAULT NULL,
    `alt_phone` VARCHAR(50) DEFAULT NULL,
    `whatsapp` VARCHAR(50) DEFAULT NULL,
    `email` VARCHAR(100) DEFAULT NULL,
    `website` VARCHAR(150) DEFAULT NULL,
    `instagram` VARCHAR(150) DEFAULT NULL,
    `instagram_handle` VARCHAR(50) DEFAULT NULL,
    `vision` TEXT DEFAULT NULL,
    `missions_json` LONGTEXT DEFAULT NULL,
    `stats_json` LONGTEXT DEFAULT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- TABEL 2: headmaster_profile (Profil, NIP & Sambutan Kepala Sekolah)
CREATE TABLE IF NOT EXISTS `headmaster_profile` (
    `id` VARCHAR(50) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `title` VARCHAR(150) NOT NULL,
    `nip` VARCHAR(50) DEFAULT NULL,
    `avatar` TEXT DEFAULT NULL,
    `period` VARCHAR(50) DEFAULT NULL,
    `quote` TEXT DEFAULT NULL,
    `speech_greeting` VARCHAR(255) DEFAULT NULL,
    `speech_content_1` TEXT DEFAULT NULL,
    `speech_content_2` TEXT DEFAULT NULL,
    `speech_closing` TEXT DEFAULT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- TABEL 3: majors (6 Program Kompetensi Keahlian / Jurusan)
CREATE TABLE IF NOT EXISTS `majors` (
    `id` VARCHAR(50) NOT NULL,
    `code` VARCHAR(30) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `english_name` VARCHAR(255) DEFAULT NULL,
    `tagline` VARCHAR(255) DEFAULT NULL,
    `icon_name` VARCHAR(50) NOT NULL,
    `color_hex` VARCHAR(20) NOT NULL,
    `accreditation` VARCHAR(20) DEFAULT 'A',
    `image` TEXT DEFAULT NULL,
    `short_desc` TEXT DEFAULT NULL,
    `description` LONGTEXT DEFAULT NULL,
    `competencies_json` LONGTEXT DEFAULT NULL,
    `career_opportunities_json` LONGTEXT DEFAULT NULL,
    `facilities_json` LONGTEXT DEFAULT NULL,
    `industry_partners_json` LONGTEXT DEFAULT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `idx_major_code` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==============================================================================
-- GRUP B: WARTA BERITA, SLIDER HEADLINE & LAMPIRAN DOKUMEN
-- ==============================================================================

-- TABEL 4: news (Warta Berita, Pengumuman, Prestasi & Slider Headline)
CREATE TABLE IF NOT EXISTS `news` (
    `id` VARCHAR(50) NOT NULL,
    `title` VARCHAR(255) NOT NULL,
    `slug` VARCHAR(255) DEFAULT NULL,
    `category` ENUM('Akademik', 'Prestasi', 'Kegiatan', 'PPDB', 'BKK', 'Pengumuman', 'Kemitraan') NOT NULL DEFAULT 'Kegiatan',
    `date_text` VARCHAR(50) NOT NULL,
    `image` TEXT NOT NULL,
    `summary` TEXT NOT NULL,
    `content` LONGTEXT NOT NULL,
    `author` VARCHAR(150) NOT NULL,
    `views` INT UNSIGNED NOT NULL DEFAULT 0,
    `status` ENUM('published', 'draft', 'archived') NOT NULL DEFAULT 'published',
    `is_headline` TINYINT(1) NOT NULL DEFAULT 0,
    `tags_json` LONGTEXT DEFAULT NULL,
    `related_article_ids_json` LONGTEXT DEFAULT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `idx_news_slug` (`slug`),
    KEY `idx_news_category` (`category`),
    KEY `idx_news_status` (`status`),
    KEY `idx_news_headline` (`is_headline`),
    KEY `idx_news_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- TABEL 5: news_attachments (Berkas Lampiran Berita: PDF, DOCX, XLSX, PPTX, Image)
CREATE TABLE IF NOT EXISTS `news_attachments` (
    `id` VARCHAR(50) NOT NULL,
    `news_id` VARCHAR(50) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `size` VARCHAR(50) DEFAULT NULL,
    `file_type` ENUM('pdf', 'docx', 'doc', 'xlsx', 'xls', 'pptx', 'image', 'other') NOT NULL DEFAULT 'pdf',
    `url` TEXT NOT NULL,
    `upload_date` VARCHAR(50) DEFAULT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_attachment_news_id` (`news_id`),
    CONSTRAINT `fk_attachment_news`
      FOREIGN KEY (`news_id`) REFERENCES `news` (`id`)
      ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- TABEL 6: news_content_images (Galeri Foto Dokumentasi di Dalam Artikel Berita)
CREATE TABLE IF NOT EXISTS `news_content_images` (
    `id` VARCHAR(50) NOT NULL,
    `news_id` VARCHAR(50) NOT NULL,
    `url` TEXT NOT NULL,
    `caption` TEXT DEFAULT NULL,
    `sort_order` INT NOT NULL DEFAULT 0,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_content_image_news_id` (`news_id`),
    CONSTRAINT `fk_content_image_news`
      FOREIGN KEY (`news_id`) REFERENCES `news` (`id`)
      ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==============================================================================
-- GRUP C: PPDB ONLINE (PENERIMAAN PESERTA DIDIK BARU)
-- ==============================================================================

-- TABEL 7: ppdb_applicants (Pendaftar Calon Siswa Baru PPDB Online)
CREATE TABLE IF NOT EXISTS `ppdb_applicants` (
    `id` VARCHAR(50) NOT NULL,
    `nisn` VARCHAR(20) NOT NULL,
    `full_name` VARCHAR(255) NOT NULL,
    `gender` ENUM('Laki-laki', 'Perempuan') NOT NULL,
    `birth_place` VARCHAR(100) DEFAULT NULL,
    `birth_date` DATE DEFAULT NULL,
    `origin_school` VARCHAR(255) DEFAULT NULL,
    `parent_name` VARCHAR(255) DEFAULT NULL,
    `parent_phone` VARCHAR(50) DEFAULT NULL,
    `email` VARCHAR(100) DEFAULT NULL,
    `address` TEXT DEFAULT NULL,
    `first_major` VARCHAR(50) NOT NULL,
    `second_major` VARCHAR(50) DEFAULT NULL,
    `track` ENUM('Reguler', 'Prestasi', 'Afirmasi / KIP') NOT NULL DEFAULT 'Reguler',
    `avg_report_score` DECIMAL(5,2) DEFAULT NULL,
    `status` ENUM('Menunggu Verifikasi', 'Berkas Lengkap', 'Lolos Seleksi Administrasi', 'Diterima', 'Cadangan', 'Ditolak') NOT NULL DEFAULT 'Menunggu Verifikasi',
    `notes` TEXT DEFAULT NULL,
    `verified_by` VARCHAR(150) DEFAULT NULL,
    `verified_at` DATETIME DEFAULT NULL,
    `registered_at` VARCHAR(50) DEFAULT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `idx_ppdb_nisn` (`nisn`),
    KEY `idx_ppdb_status` (`status`),
    KEY `idx_ppdb_first_major` (`first_major`),
    KEY `idx_ppdb_track` (`track`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==============================================================================
-- GRUP D: BURSA KERJA KHUSUS (BKK) & PENYALURAN KERJA
-- ==============================================================================

-- TABEL 8: job_postings (Lowongan Kerja & Magang Industri Mitra BKK)
CREATE TABLE IF NOT EXISTS `job_postings` (
    `id` VARCHAR(50) NOT NULL,
    `title` VARCHAR(255) NOT NULL,
    `company` VARCHAR(255) NOT NULL,
    `logo` TEXT DEFAULT NULL,
    `location` VARCHAR(150) DEFAULT NULL,
    `type` ENUM('Full-time', 'Magang / PKL', 'Kontrak') NOT NULL DEFAULT 'Full-time',
    `majors_required_json` LONGTEXT DEFAULT NULL,
    `salary_range` VARCHAR(100) DEFAULT NULL,
    `deadline` VARCHAR(50) DEFAULT NULL,
    `description` LONGTEXT DEFAULT NULL,
    `requirements_json` LONGTEXT DEFAULT NULL,
    `status` ENUM('Dibuka', 'Proses Seleksi', 'Ditutup') NOT NULL DEFAULT 'Dibuka',
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_job_type` (`type`),
    KEY `idx_job_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- TABEL 9: bkk_applications (Data Pelamar Lowongan Kerja via Portal BKK)
CREATE TABLE IF NOT EXISTS `bkk_applications` (
    `id` VARCHAR(50) NOT NULL,
    `job_id` VARCHAR(50) NOT NULL,
    `applicant_name` VARCHAR(255) NOT NULL,
    `major` VARCHAR(50) NOT NULL,
    `graduation_year` VARCHAR(50) NOT NULL,
    `phone` VARCHAR(50) NOT NULL,
    `email` VARCHAR(100) DEFAULT NULL,
    `cv_url` TEXT DEFAULT NULL,
    `status` ENUM('Dikirim', 'Seleksi Berkas', 'Wawancara', 'Diterima', 'Ditolak') NOT NULL DEFAULT 'Dikirim',
    `applied_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_bkk_app_job` (`job_id`),
    KEY `idx_bkk_app_status` (`status`),
    CONSTRAINT `fk_bkk_application_job`
      FOREIGN KEY (`job_id`) REFERENCES `job_postings` (`id`)
      ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==============================================================================
-- GRUP E: TRACER STUDY ALUMNI & GALERI DOKUMENTASI KEGIATAN
-- ==============================================================================

-- TABEL 10: alumni_testimonials (Kisah Sukses & Moderasi Testimoni Alumni)
CREATE TABLE IF NOT EXISTS `alumni_testimonials` (
    `id` VARCHAR(50) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `graduation_year` INT NOT NULL,
    `major` VARCHAR(150) NOT NULL,
    `role` VARCHAR(150) NOT NULL,
    `company` VARCHAR(255) NOT NULL,
    `location` VARCHAR(150) DEFAULT NULL,
    `quote` TEXT NOT NULL,
    `highlight` VARCHAR(255) DEFAULT NULL,
    `avatar` TEXT DEFAULT NULL,
    `linkedin` VARCHAR(150) DEFAULT NULL,
    `rating` TINYINT UNSIGNED NOT NULL DEFAULT 5,
    `featured` TINYINT(1) NOT NULL DEFAULT 0,
    `status` ENUM('approved', 'pending', 'rejected') NOT NULL DEFAULT 'pending',
    `submitted_at` VARCHAR(50) DEFAULT NULL,
    `shared_at` VARCHAR(50) DEFAULT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_testimonials_status` (`status`),
    KEY `idx_testimonials_year` (`graduation_year`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- TABEL 11: activity_gallery (Galeri Foto Dokumentasi Kegiatan Sekolah)
CREATE TABLE IF NOT EXISTS `activity_gallery` (
    `id` VARCHAR(50) NOT NULL,
    `title` VARCHAR(255) NOT NULL,
    `activity_type` ENUM('Praktik Kejuruan', 'Ekstrakurikuler', 'Upacara & Apel', 'Kunjungan Industri', 'Lomba & Prestasi', 'Sosial & Rohani') NOT NULL,
    `date` VARCHAR(50) NOT NULL,
    `location` VARCHAR(255) DEFAULT NULL,
    `image` TEXT NOT NULL,
    `caption` TEXT DEFAULT NULL,
    `photographer` VARCHAR(150) DEFAULT NULL,
    `featured` TINYINT(1) NOT NULL DEFAULT 0,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_gallery_type` (`activity_type`),
    KEY `idx_gallery_featured` (`featured`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==============================================================================
-- GRUP F: SISTEM INFORMASI AKADEMIK (SIA) SISWA
-- ==============================================================================

-- TABEL 12: sia_students (Data Induk Siswa Aktif Portal SIA)
CREATE TABLE IF NOT EXISTS `sia_students` (
    `id` VARCHAR(50) NOT NULL,
    `nis` VARCHAR(30) DEFAULT NULL COMMENT 'Nomor Induk Siswa (format impor presensi)',
    `nisn` VARCHAR(20) DEFAULT NULL,
    `full_name` VARCHAR(255) NOT NULL,
    `initials` VARCHAR(10) DEFAULT NULL,
    `class_name` VARCHAR(50) NOT NULL,
    `major_id` VARCHAR(50) DEFAULT NULL,
    `homeroom_teacher` VARCHAR(150) DEFAULT NULL,
    `curriculum` VARCHAR(100) DEFAULT 'Kurikulum Merdeka Kejuruan',
    `semester` VARCHAR(50) DEFAULT 'Semester 1 (Ganjil)',
    `academic_year` VARCHAR(20) DEFAULT '2026/2027' COMMENT 'Tahun aktif siswa',
    `parent_name` VARCHAR(150) DEFAULT NULL COMMENT 'Nama orang tua/wali',
    `parent_phone` VARCHAR(30) DEFAULT NULL COMMENT 'No HP/WA Orang Tua format awalan 62 dari impor siswa (contoh: 6281234567890)',
    `face_photo_url` MEDIUMTEXT DEFAULT NULL COMMENT 'Foto referensi wajah siswa untuk deteksi AI',
    `face_enrolled_at` TIMESTAMP NULL DEFAULT NULL COMMENT 'Waktu pendaftaran foto wajah AI',
    `status` ENUM('Aktif', 'Cuti', 'Lulus', 'Pindah') NOT NULL DEFAULT 'Aktif',
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `idx_sia_student_nis` (`nis`),
    UNIQUE KEY `idx_sia_student_nisn` (`nisn`),
    KEY `idx_sia_student_major` (`major_id`),
    KEY `idx_sia_student_class_year` (`class_name`, `academic_year`),
    KEY `idx_sia_student_parent_phone` (`parent_phone`),
    CONSTRAINT `chk_sia_student_parent_phone_62`
      CHECK (`parent_phone` IS NULL OR `parent_phone` = '' OR `parent_phone` REGEXP '^62[0-9]{8,13}$'),
    CONSTRAINT `fk_sia_student_major`
      FOREIGN KEY (`major_id`) REFERENCES `majors` (`id`)
      ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- TABEL 12B: sia_student_promotions (Riwayat Kenaikan Kelas / Pergantian Tahun Ajaran)
CREATE TABLE IF NOT EXISTS `sia_student_promotions` (
    `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `student_id` VARCHAR(50) NOT NULL,
    `nis` VARCHAR(30) DEFAULT NULL,
    `full_name` VARCHAR(255) NOT NULL,
    `from_class` VARCHAR(50) NOT NULL,
    `to_class` VARCHAR(50) NOT NULL,
    `from_academic_year` VARCHAR(20) NOT NULL,
    `to_academic_year` VARCHAR(20) NOT NULL,
    `action_type` ENUM('Naik Kelas', 'Tinggal Kelas', 'Lulus') NOT NULL DEFAULT 'Naik Kelas',
    `promoted_by` VARCHAR(150) DEFAULT NULL,
    `notes` VARCHAR(255) DEFAULT NULL,
    `promoted_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_promotion_student` (`student_id`),
    KEY `idx_promotion_year` (`to_academic_year`),
    CONSTRAINT `fk_promotion_student`
      FOREIGN KEY (`student_id`) REFERENCES `sia_students` (`id`)
      ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- TABEL 12C: wa_notification_settings (Pengaturan Notifikasi WhatsApp Otomatis 08.00 WIB)
CREATE TABLE IF NOT EXISTS `wa_notification_settings` (
    `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `schedule_time` VARCHAR(10) NOT NULL DEFAULT '08:00' COMMENT 'Jam pengiriman otomatis (WIB)',
    `timezone` VARCHAR(40) NOT NULL DEFAULT 'Asia/Jakarta',
    `enabled` TINYINT(1) NOT NULL DEFAULT 1,
    `notify_present` TINYINT(1) NOT NULL DEFAULT 1,
    `notify_absent` TINYINT(1) NOT NULL DEFAULT 1,
    `gateway_provider` VARCHAR(60) NOT NULL DEFAULT 'Simulasi Lokal',
    `template_present` TEXT NOT NULL,
    `template_absent` TEXT NOT NULL,
    `last_run_date` DATE DEFAULT NULL,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- TABEL 12D: wa_notification_logs (Riwayat Pengiriman Notifikasi WA Orang Tua)
CREATE TABLE IF NOT EXISTS `wa_notification_logs` (
    `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `student_id` VARCHAR(50) NOT NULL,
    `nis` VARCHAR(30) DEFAULT NULL,
    `student_name` VARCHAR(255) NOT NULL,
    `class_name` VARCHAR(50) NOT NULL,
    `parent_phone` VARCHAR(30) NOT NULL,
    `notification_date` DATE NOT NULL,
    `scheduled_time` VARCHAR(15) NOT NULL DEFAULT '08:00 WIB',
    `attendance_status` VARCHAR(40) NOT NULL,
    `message_body` TEXT NOT NULL,
    `delivery_status` ENUM('Terkirim', 'Simulasi', 'Antrean', 'Gagal') NOT NULL DEFAULT 'Simulasi',
    `gateway_response` VARCHAR(255) DEFAULT NULL,
    `sent_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `idx_wa_unique_student_date` (`student_id`, `notification_date`),
    KEY `idx_wa_date_status` (`notification_date`, `delivery_status`),
    CONSTRAINT `fk_wa_log_student`
      FOREIGN KEY (`student_id`) REFERENCES `sia_students` (`id`)
      ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- TABEL 13: sia_schedules (Jadwal Pelajaran Mingguan Senin - Jumat)
CREATE TABLE IF NOT EXISTS `sia_schedules` (
    `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `day` ENUM('Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu') NOT NULL,
    `time_range` VARCHAR(50) NOT NULL,
    `subject` VARCHAR(200) NOT NULL,
    `teacher` VARCHAR(150) NOT NULL,
    `room` VARCHAR(100) NOT NULL,
    `major_code` VARCHAR(30) NOT NULL DEFAULT 'Umum',
    `class_name` VARCHAR(50) DEFAULT 'XI TKJ 1',
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_schedule_day` (`day`),
    KEY `idx_schedule_major` (`major_code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- TABEL 14: sia_grades (E-Rapor & Transkrip Nilai Akademik Siswa)
CREATE TABLE IF NOT EXISTS `sia_grades` (
    `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `student_id` VARCHAR(50) NOT NULL,
    `subject_code` VARCHAR(30) NOT NULL,
    `subject_name` VARCHAR(200) NOT NULL,
    `teacher` VARCHAR(150) NOT NULL,
    `kkm` TINYINT UNSIGNED NOT NULL DEFAULT 75,
    `knowledge_score` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    `skill_score` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    `grade` ENUM('A', 'B', 'C', 'D') NOT NULL DEFAULT 'B',
    `status` ENUM('Tuntas', 'Perlu Remedial') NOT NULL DEFAULT 'Tuntas',
    `academic_year` VARCHAR(20) DEFAULT '2026/2027',
    `semester` VARCHAR(30) DEFAULT 'Ganjil',
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `idx_grade_student_subject` (`student_id`, `subject_code`, `academic_year`, `semester`),
    CONSTRAINT `fk_grade_student`
      FOREIGN KEY (`student_id`) REFERENCES `sia_students` (`id`)
      ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- TABEL 15: sia_attendance (Presensi Digital Harian & Kamera AI Siswa)
CREATE TABLE IF NOT EXISTS `sia_attendance` (
    `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `student_id` VARCHAR(50) NOT NULL,
    `attendance_date` DATE NOT NULL,
    `attendance_month` CHAR(7) NOT NULL COMMENT 'Format YYYY-MM untuk akumulasi rekap bulanan',
    `check_in_time` TIME DEFAULT NULL,
    `check_out_time` TIME DEFAULT NULL,
    `status` ENUM('Hadir', 'Terlambat', 'Sakit', 'Izin', 'Alpa') NOT NULL DEFAULT 'Hadir',
    `attendance_method` ENUM('Kamera AI', 'Manual', 'Surat Izin') NOT NULL DEFAULT 'Kamera AI',
    `ai_verified` TINYINT(1) NOT NULL DEFAULT 0,
    `ai_confidence` DECIMAL(5,2) DEFAULT NULL,
    `ai_summary` VARCHAR(255) DEFAULT NULL,
    `snapshot_path` VARCHAR(255) DEFAULT NULL,
    `location` VARCHAR(150) DEFAULT 'Kampus SMK YAPEK Gombong',
    `notes` VARCHAR(255) DEFAULT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `idx_attendance_student_date` (`student_id`, `attendance_date`),
    KEY `idx_attendance_month` (`attendance_month`),
    KEY `idx_attendance_status` (`status`),
    KEY `idx_attendance_ai_verified` (`ai_verified`),
    CONSTRAINT `fk_attendance_student`
      FOREIGN KEY (`student_id`) REFERENCES `sia_students` (`id`)
      ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- TABEL 15B: sia_attendance_monthly_recap (Akumulasi Rekap Presensi Bulanan Otomatis)
CREATE TABLE IF NOT EXISTS `sia_attendance_monthly_recap` (
    `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `student_id` VARCHAR(50) NOT NULL,
    `period_month` CHAR(7) NOT NULL COMMENT 'Format YYYY-MM',
    `academic_year` VARCHAR(20) NOT NULL DEFAULT '2026/2027',
    `total_days` INT UNSIGNED NOT NULL DEFAULT 0,
    `total_hadir` INT UNSIGNED NOT NULL DEFAULT 0,
    `total_terlambat` INT UNSIGNED NOT NULL DEFAULT 0,
    `total_sakit` INT UNSIGNED NOT NULL DEFAULT 0,
    `total_izin` INT UNSIGNED NOT NULL DEFAULT 0,
    `total_alpa` INT UNSIGNED NOT NULL DEFAULT 0,
    `total_ai_verified` INT UNSIGNED NOT NULL DEFAULT 0,
    `avg_ai_confidence` DECIMAL(5,2) DEFAULT NULL,
    `attendance_percentage` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    `last_updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `idx_monthly_recap_student_period` (`student_id`, `period_month`),
    KEY `idx_monthly_recap_period` (`period_month`),
    CONSTRAINT `fk_monthly_recap_student`
      FOREIGN KEY (`student_id`) REFERENCES `sia_students` (`id`)
      ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- TABEL 16: sia_materials (Modul Ajar & Materi E-Learning Siswa)
CREATE TABLE IF NOT EXISTS `sia_materials` (
    `id` VARCHAR(50) NOT NULL,
    `title` VARCHAR(255) NOT NULL,
    `author` VARCHAR(150) NOT NULL,
    `major_code` VARCHAR(30) DEFAULT 'Umum',
    `file_size` VARCHAR(30) NOT NULL,
    `file_ext` VARCHAR(10) NOT NULL DEFAULT 'PDF',
    `file_url` TEXT NOT NULL,
    `download_count` INT UNSIGNED NOT NULL DEFAULT 0,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_material_major` (`major_code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==============================================================================
-- GRUP G: INTEGRASI FEED INSTAGRAM RESMI SEKOLAH
-- ==============================================================================

-- TABEL 17: instagram_profile (Profil Akun Instagram @smkyapekgombong)
CREATE TABLE IF NOT EXISTS `instagram_profile` (
    `username` VARCHAR(100) NOT NULL,
    `full_name` VARCHAR(150) NOT NULL,
    `verified` TINYINT(1) NOT NULL DEFAULT 1,
    `bio` TEXT DEFAULT NULL,
    `posts_count` INT UNSIGNED NOT NULL DEFAULT 0,
    `followers_label` VARCHAR(30) DEFAULT '0',
    `following_count` INT UNSIGNED NOT NULL DEFAULT 0,
    `avatar_url` TEXT DEFAULT NULL,
    `instagram_url` VARCHAR(255) DEFAULT NULL,
    `highlights_json` LONGTEXT DEFAULT NULL,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`username`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- TABEL 18: instagram_posts (Feed Postingan & Reels Instagram Sekolah)
CREATE TABLE IF NOT EXISTS `instagram_posts` (
    `id` VARCHAR(50) NOT NULL,
    `username` VARCHAR(100) NOT NULL DEFAULT 'smkyapekgombong',
    `image_url` TEXT NOT NULL,
    `caption` TEXT NOT NULL,
    `likes` INT UNSIGNED NOT NULL DEFAULT 0,
    `comments_count` INT UNSIGNED NOT NULL DEFAULT 0,
    `timestamp_label` VARCHAR(50) DEFAULT NULL,
    `type` ENUM('photo', 'video', 'carousel') NOT NULL DEFAULT 'photo',
    `category` ENUM('semua', 'kegiatan', 'prestasi', 'bkk', 'ppdb', 'reels') NOT NULL DEFAULT 'kegiatan',
    `tags_json` LONGTEXT DEFAULT NULL,
    `permalink` VARCHAR(255) DEFAULT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_ig_category` (`category`),
    KEY `idx_ig_username` (`username`),
    CONSTRAINT `fk_ig_post_profile`
      FOREIGN KEY (`username`) REFERENCES `instagram_profile` (`username`)
      ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==============================================================================
-- GRUP H: LAYANAN KONTAK, PENGADUAN & HUMAS
-- ==============================================================================

-- TABEL 19: contact_messages (Pesan & Pengajuan Informasi Publik)
CREATE TABLE IF NOT EXISTS `contact_messages` (
    `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(150) NOT NULL,
    `email` VARCHAR(150) DEFAULT NULL,
    `phone` VARCHAR(50) NOT NULL,
    `subject` VARCHAR(150) NOT NULL,
    `message` TEXT NOT NULL,
    `status` ENUM('Baru', 'Dibaca', 'Dibalas', 'Selesai') NOT NULL DEFAULT 'Baru',
    `admin_reply` TEXT DEFAULT NULL,
    `replied_at` TIMESTAMP NULL DEFAULT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_contact_status` (`status`),
    KEY `idx_contact_subject` (`subject`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==============================================================================
-- GRUP I: MANAJEMEN ADMIN CMS, RBAC & VERIFIKASI LOGIN
-- ==============================================================================

-- TABEL 20: admin_roles (Master Peran & Hak Akses Default RBAC)
CREATE TABLE IF NOT EXISTS `admin_roles` (
    `role_name` VARCHAR(80) NOT NULL,
    `description` VARCHAR(255) DEFAULT NULL,
    `default_permissions_json` LONGTEXT NOT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`role_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- TABEL 21: admin_users (Akun Pengelola CMS & Hak Akses RBAC)
CREATE TABLE IF NOT EXISTS `admin_users` (
    `id` VARCHAR(50) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `email` VARCHAR(150) NOT NULL,
    `role` VARCHAR(80) NOT NULL,
    `department` VARCHAR(150) DEFAULT NULL,
    `phone` VARCHAR(50) DEFAULT NULL,
    `status` ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
    `avatar` TEXT DEFAULT NULL,
    `password_hash` VARCHAR(255) NOT NULL,
    `permissions_json` LONGTEXT DEFAULT NULL,
    `last_login` VARCHAR(50) DEFAULT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `idx_admin_email` (`email`),
    KEY `idx_admin_role` (`role`),
    CONSTRAINT `fk_admin_user_role`
      FOREIGN KEY (`role`) REFERENCES `admin_roles` (`role_name`)
      ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- TABEL 22: admin_verification_codes (OTP / Verifikasi Login Portal Admin)
CREATE TABLE IF NOT EXISTS `admin_verification_codes` (
    `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `admin_id` VARCHAR(50) NOT NULL,
    `code` VARCHAR(10) NOT NULL,
    `method` ENUM('email', 'whatsapp', 'authenticator') NOT NULL DEFAULT 'email',
    `is_used` TINYINT(1) NOT NULL DEFAULT 0,
    `expires_at` DATETIME NOT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_verif_admin` (`admin_id`),
    KEY `idx_verif_expires` (`expires_at`),
    CONSTRAINT `fk_verif_admin_user`
      FOREIGN KEY (`admin_id`) REFERENCES `admin_users` (`id`)
      ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==============================================================================
-- GRUP J: ANALITIK & TRAFIK PENGUNJUNG PORTAL
-- ==============================================================================

-- TABEL 23: daily_traffic (Rekap Trafik Kunjungan Harian)
CREATE TABLE IF NOT EXISTS `daily_traffic` (
    `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `date_label` VARCHAR(30) NOT NULL,
    `day_name` VARCHAR(20) NOT NULL,
    `traffic_date` DATE DEFAULT NULL,
    `visitors` INT UNSIGNED NOT NULL DEFAULT 0,
    `pageviews` INT UNSIGNED NOT NULL DEFAULT 0,
    PRIMARY KEY (`id`),
    UNIQUE KEY `idx_daily_traffic_label` (`date_label`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- TABEL 24: traffic_sources (Sumber Asal Pengunjung Portal)
CREATE TABLE IF NOT EXISTS `traffic_sources` (
    `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `source` VARCHAR(150) NOT NULL,
    `visitors` INT UNSIGNED NOT NULL DEFAULT 0,
    `percentage` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    `trend` VARCHAR(20) DEFAULT '0%',
    `color` VARCHAR(20) DEFAULT '#0F4374',
    PRIMARY KEY (`id`),
    UNIQUE KEY `idx_traffic_source_name` (`source`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- TABEL 25: top_pages_traffic (Halaman Paling Populer Portal)
CREATE TABLE IF NOT EXISTS `top_pages_traffic` (
    `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `path` VARCHAR(150) NOT NULL,
    `name` VARCHAR(200) NOT NULL,
    `views` INT UNSIGNED NOT NULL DEFAULT 0,
    `percentage` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    PRIMARY KEY (`id`),
    UNIQUE KEY `idx_top_page_path` (`path`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- TABEL 26: visitor_logs (Log Kunjungan Pengunjung Real-Time)
CREATE TABLE IF NOT EXISTS `visitor_logs` (
    `id` VARCHAR(50) NOT NULL,
    `ip_masked` VARCHAR(50) DEFAULT NULL,
    `page` VARCHAR(150) DEFAULT NULL,
    `source` VARCHAR(100) DEFAULT NULL,
    `device` ENUM('Mobile', 'Desktop', 'Tablet') NOT NULL DEFAULT 'Mobile',
    `city` VARCHAR(100) DEFAULT NULL,
    `visit_time` VARCHAR(50) DEFAULT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_visitor_device` (`device`),
    KEY `idx_visitor_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==============================================================================
-- SQL VIEWS (RINGKASAN LAPORAN & DASHBOARD SIAP PAKAI)
-- ==============================================================================

-- VIEW 1: Ringkasan PPDB per Jurusan Pilihan Pertama & Status Seleksi
CREATE OR REPLACE VIEW `v_ppdb_summary` AS
SELECT
    `first_major` AS `major_code`,
    `status`,
    COUNT(*) AS `total_applicants`,
    ROUND(AVG(`avg_report_score`), 2) AS `avg_score`
FROM `ppdb_applicants`
GROUP BY `first_major`, `status`;

-- VIEW 2: Berita Lengkap Beserta Jumlah Lampiran & Foto Konten
CREATE OR REPLACE VIEW `v_news_summary` AS
SELECT
    n.`id`,
    n.`title`,
    n.`category`,
    n.`date_text`,
    n.`author`,
    n.`views`,
    n.`status`,
    n.`is_headline`,
    (SELECT COUNT(*) FROM `news_attachments` a WHERE a.`news_id` = n.`id`) AS `attachments_count`,
    (SELECT COUNT(*) FROM `news_content_images` c WHERE c.`news_id` = n.`id`) AS `content_images_count`
FROM `news` n;

-- VIEW 3: Lowongan BKK Beserta Jumlah Pelamar Masuk
CREATE OR REPLACE VIEW `v_bkk_jobs_with_applicants` AS
SELECT
    j.`id`,
    j.`title`,
    j.`company`,
    j.`location`,
    j.`type`,
    j.`salary_range`,
    j.`deadline`,
    j.`status`,
    COUNT(a.`id`) AS `total_applicants`
FROM `job_postings` j
LEFT JOIN `bkk_applications` a ON a.`job_id` = j.`id`
GROUP BY j.`id`, j.`title`, j.`company`, j.`location`, j.`type`, j.`salary_range`, j.`deadline`, j.`status`;

-- VIEW 4: Rekap Nilai Rata-rata E-Rapor Siswa
CREATE OR REPLACE VIEW `v_sia_student_grades` AS
SELECT
    s.`id` AS `student_id`,
    s.`nisn`,
    s.`full_name`,
    s.`class_name`,
    g.`academic_year`,
    g.`semester`,
    COUNT(g.`id`) AS `total_subjects`,
    ROUND(AVG((g.`knowledge_score` + g.`skill_score`) / 2), 2) AS `final_average`,
    SUM(CASE WHEN g.`status` = 'Tuntas' THEN 1 ELSE 0 END) AS `passed_subjects`,
    SUM(CASE WHEN g.`status` = 'Perlu Remedial' THEN 1 ELSE 0 END) AS `remedial_subjects`
FROM `sia_students` s
LEFT JOIN `sia_grades` g ON g.`student_id` = s.`id`
GROUP BY s.`id`, s.`nisn`, s.`full_name`, s.`class_name`, g.`academic_year`, g.`semester`;

-- VIEW 5: Rekap Presensi Digital Siswa & Persentase Kehadiran (Total Keseluruhan)
CREATE OR REPLACE VIEW `v_sia_attendance_summary` AS
SELECT
    s.`id` AS `student_id`,
    s.`nisn`,
    s.`full_name`,
    s.`class_name`,
    SUM(CASE WHEN a.`status` = 'Hadir' THEN 1 ELSE 0 END) AS `total_hadir`,
    SUM(CASE WHEN a.`status` = 'Terlambat' THEN 1 ELSE 0 END) AS `total_terlambat`,
    SUM(CASE WHEN a.`status` = 'Sakit' THEN 1 ELSE 0 END) AS `total_sakit`,
    SUM(CASE WHEN a.`status` = 'Izin' THEN 1 ELSE 0 END) AS `total_izin`,
    SUM(CASE WHEN a.`status` = 'Alpa' THEN 1 ELSE 0 END) AS `total_alpa`,
    SUM(CASE WHEN a.`ai_verified` = 1 THEN 1 ELSE 0 END) AS `total_ai_verified`,
    ROUND(
        CASE WHEN COUNT(a.`id`) > 0
             THEN (SUM(CASE WHEN a.`status` IN ('Hadir', 'Terlambat') THEN 1 ELSE 0 END) * 100.0 / COUNT(a.`id`))
             ELSE 0
        END, 2
    ) AS `attendance_percentage`
FROM `sia_students` s
LEFT JOIN `sia_attendance` a ON a.`student_id` = s.`id`
GROUP BY s.`id`, s.`nisn`, s.`full_name`, s.`class_name`;

-- VIEW 6: Akumulasi Rekap Presensi Bulanan Siswa (dengan detail AI Kamera)
CREATE OR REPLACE VIEW `v_sia_monthly_attendance_recap` AS
SELECT
    r.`student_id`,
    s.`nisn`,
    s.`full_name`,
    s.`class_name`,
    r.`period_month`,
    r.`academic_year`,
    r.`total_days`,
    r.`total_hadir`,
    r.`total_terlambat`,
    r.`total_sakit`,
    r.`total_izin`,
    r.`total_alpa`,
    r.`total_ai_verified`,
    r.`avg_ai_confidence`,
    r.`attendance_percentage`,
    r.`last_updated_at`
FROM `sia_attendance_monthly_recap` r
INNER JOIN `sia_students` s ON s.`id` = r.`student_id`
ORDER BY r.`period_month` DESC, s.`full_name` ASC;

-- VIEW 7: Rekap Presensi Bulanan Per Kelas (untuk Backend Admin Presensi)
CREATE OR REPLACE VIEW `v_sia_class_monthly_attendance_recap` AS
SELECT
    s.`class_name`,
    s.`major_id`,
    s.`homeroom_teacher`,
    r.`period_month`,
    COUNT(DISTINCT s.`id`) AS `total_students`,
    COALESCE(SUM(r.`total_days`), 0) AS `total_days`,
    COALESCE(SUM(r.`total_hadir`), 0) AS `total_hadir`,
    COALESCE(SUM(r.`total_terlambat`), 0) AS `total_terlambat`,
    COALESCE(SUM(r.`total_sakit`), 0) AS `total_sakit`,
    COALESCE(SUM(r.`total_izin`), 0) AS `total_izin`,
    COALESCE(SUM(r.`total_alpa`), 0) AS `total_alpa`,
    COALESCE(SUM(r.`total_ai_verified`), 0) AS `total_ai_verified`,
    ROUND(
      CASE
        WHEN COALESCE(SUM(r.`total_days`), 0) > 0
        THEN ((COALESCE(SUM(r.`total_hadir`), 0) + COALESCE(SUM(r.`total_terlambat`), 0)) * 100.0 / SUM(r.`total_days`))
        ELSE 0
      END, 2
    ) AS `attendance_percentage`
FROM `sia_students` s
LEFT JOIN `sia_attendance_monthly_recap` r ON r.`student_id` = s.`id`
GROUP BY s.`class_name`, s.`major_id`, s.`homeroom_teacher`, r.`period_month`
ORDER BY r.`period_month` DESC, s.`class_name` ASC;

-- TRIGGER: Akumulasi Otomatis Rekap Bulanan setiap INSERT / UPDATE Presensi
DROP TRIGGER IF EXISTS `trg_sia_attendance_after_insert`;
DROP TRIGGER IF EXISTS `trg_sia_attendance_after_update`;
DROP TRIGGER IF EXISTS `trg_sia_attendance_after_delete`;

DELIMITER //

CREATE TRIGGER `trg_sia_attendance_after_insert`
AFTER INSERT ON `sia_attendance`
FOR EACH ROW
BEGIN
    INSERT INTO `sia_attendance_monthly_recap` (
        `student_id`, `period_month`, `total_days`, `total_hadir`, `total_terlambat`,
        `total_sakit`, `total_izin`, `total_alpa`, `total_ai_verified`, `avg_ai_confidence`,
        `attendance_percentage`
    )
    SELECT
        NEW.`student_id`,
        NEW.`attendance_month`,
        COUNT(*),
        SUM(CASE WHEN `status` = 'Hadir' THEN 1 ELSE 0 END),
        SUM(CASE WHEN `status` = 'Terlambat' THEN 1 ELSE 0 END),
        SUM(CASE WHEN `status` = 'Sakit' THEN 1 ELSE 0 END),
        SUM(CASE WHEN `status` = 'Izin' THEN 1 ELSE 0 END),
        SUM(CASE WHEN `status` = 'Alpa' THEN 1 ELSE 0 END),
        SUM(CASE WHEN `ai_verified` = 1 THEN 1 ELSE 0 END),
        ROUND(AVG(CASE WHEN `ai_verified` = 1 THEN `ai_confidence` ELSE NULL END), 2),
        ROUND(CASE WHEN COUNT(*) > 0 THEN (SUM(CASE WHEN `status` IN ('Hadir', 'Terlambat') THEN 1 ELSE 0 END) * 100.0 / COUNT(*)) ELSE 0 END, 2)
    FROM `sia_attendance`
    WHERE `student_id` = NEW.`student_id` AND `attendance_month` = NEW.`attendance_month`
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

CREATE TRIGGER `trg_sia_attendance_after_update`
AFTER UPDATE ON `sia_attendance`
FOR EACH ROW
BEGIN
    INSERT INTO `sia_attendance_monthly_recap` (
        `student_id`, `period_month`, `total_days`, `total_hadir`, `total_terlambat`,
        `total_sakit`, `total_izin`, `total_alpa`, `total_ai_verified`, `avg_ai_confidence`,
        `attendance_percentage`
    )
    SELECT
        NEW.`student_id`,
        NEW.`attendance_month`,
        COUNT(*),
        SUM(CASE WHEN `status` = 'Hadir' THEN 1 ELSE 0 END),
        SUM(CASE WHEN `status` = 'Terlambat' THEN 1 ELSE 0 END),
        SUM(CASE WHEN `status` = 'Sakit' THEN 1 ELSE 0 END),
        SUM(CASE WHEN `status` = 'Izin' THEN 1 ELSE 0 END),
        SUM(CASE WHEN `status` = 'Alpa' THEN 1 ELSE 0 END),
        SUM(CASE WHEN `ai_verified` = 1 THEN 1 ELSE 0 END),
        ROUND(AVG(CASE WHEN `ai_verified` = 1 THEN `ai_confidence` ELSE NULL END), 2),
        ROUND(CASE WHEN COUNT(*) > 0 THEN (SUM(CASE WHEN `status` IN ('Hadir', 'Terlambat') THEN 1 ELSE 0 END) * 100.0 / COUNT(*)) ELSE 0 END, 2)
    FROM `sia_attendance`
    WHERE `student_id` = NEW.`student_id` AND `attendance_month` = NEW.`attendance_month`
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

CREATE TRIGGER `trg_sia_attendance_after_delete`
AFTER DELETE ON `sia_attendance`
FOR EACH ROW
BEGIN
    DELETE FROM `sia_attendance_monthly_recap`
    WHERE `student_id` = OLD.`student_id` AND `period_month` = OLD.`attendance_month`;

    INSERT INTO `sia_attendance_monthly_recap` (
        `student_id`, `period_month`, `total_days`, `total_hadir`, `total_terlambat`,
        `total_sakit`, `total_izin`, `total_alpa`, `total_ai_verified`, `avg_ai_confidence`,
        `attendance_percentage`
    )
    SELECT
        OLD.`student_id`,
        OLD.`attendance_month`,
        COUNT(*),
        SUM(CASE WHEN `status` = 'Hadir' THEN 1 ELSE 0 END),
        SUM(CASE WHEN `status` = 'Terlambat' THEN 1 ELSE 0 END),
        SUM(CASE WHEN `status` = 'Sakit' THEN 1 ELSE 0 END),
        SUM(CASE WHEN `status` = 'Izin' THEN 1 ELSE 0 END),
        SUM(CASE WHEN `status` = 'Alpa' THEN 1 ELSE 0 END),
        SUM(CASE WHEN `ai_verified` = 1 THEN 1 ELSE 0 END),
        ROUND(AVG(CASE WHEN `ai_verified` = 1 THEN `ai_confidence` ELSE NULL END), 2),
        ROUND(CASE WHEN COUNT(*) > 0 THEN (SUM(CASE WHEN `status` IN ('Hadir', 'Terlambat') THEN 1 ELSE 0 END) * 100.0 / COUNT(*)) ELSE 0 END, 2)
    FROM `sia_attendance`
    WHERE `student_id` = OLD.`student_id` AND `attendance_month` = OLD.`attendance_month`
    HAVING COUNT(*) > 0;
END//

DELIMITER ;

-- ==============================================================================
-- DATA AWAL LENGKAP (SEED DATA)
-- ==============================================================================

-- 1. IDENTITAS SEKOLAH
INSERT INTO `school_identity` (
    `id`, `name`, `short_name`, `motto`, `tagline`, `logo`, `npsn`, `accreditation`, `established_year`,
    `address`, `phone`, `alt_phone`, `whatsapp`, `email`, `website`, `instagram`, `instagram_handle`,
    `vision`, `missions_json`, `stats_json`
) VALUES (
    'yapek-main',
    'SMK YAPEK GOMBONG',
    'SMK YAGO',
    'Lembaga Pendidikan Kejuruan Berkualitas',
    'Beriman, Kompeten, Kreatif, Mandiri & Berdaya Saing Global',
    '/logo-emblem.svg',
    '20330310',
    'A (Unggul)',
    '1967',
    'Jl. Merbabu No. 64, Wero, Gombong, Kab. Kebumen, Jawa Tengah 54416',
    '(0287) 472316',
    '(0287) 471326',
    '+6281226789020',
    'smkyapekgombong@gmail.com',
    'https://smkyapekgombong.sch.id',
    'https://www.instagram.com/smkyapekgombong/',
    '@smkyapekgombong',
    'Menjadi Lembaga Pendidikan dan Pelatihan Kejuruan yang Unggul, Berakhlak Mulia, Berstandar Nasional dan Berdaya Saing Global pada Tahun 2030.',
    '["Menyelenggarakan proses pembelajaran berbasis industri (Teaching Factory) dan sertifikasi kompetensi BNSP.", "Membina karakter peserta didik yang beriman, bertakwa, disiplin, berjiwa wirausaha dan berakhlak mulia.", "Memperluas jejaring kemitraan strategis dengan dunia usaha dan industri (DU/DI) skala nasional maupun internasional.", "Mengoptimalkan peran Bursa Kerja Khusus (BKK) dalam penyaluran tenaga kerja lulusan yang siap kerja dan mandiri."]',
    '{"students": "1.450+", "alumni": "18.200+", "industryPartners": "65+", "jobPlacementRate": "89.4%", "teachers": "78"}'
) ON DUPLICATE KEY UPDATE `name` = VALUES(`name`), `updated_at` = CURRENT_TIMESTAMP;

-- 2. PROFIL KEPALA SEKOLAH
INSERT INTO `headmaster_profile` (
    `id`, `name`, `title`, `nip`, `avatar`, `period`, `quote`, `speech_greeting`,
    `speech_content_1`, `speech_content_2`, `speech_closing`
) VALUES (
    'kepsek-1',
    'Drs. H. Suwarno, M.M.',
    'Kepala SMK YAPEK Gombong',
    '19680512 199403 1 004',
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=500&q=80',
    '2020 - Sekarang',
    'Mempersiapkan Generasi Berkeahlian Nyata, Siap Kerja dan Berakhlakul Karimah',
    'Assalamu’alaikum Warahmatullahi Wabarakatuh.',
    'Selamat datang di portal resmi SMK YAPEK Gombong. Pendidikan vokasi saat ini dituntut tidak hanya adaptif terhadap lompatan teknologi digital dan otomatisasi industri, melainkan juga harus kokoh menanamkan karakter integritas, kedisiplinan kerja, kejujuran, dan kemandirian berwirausaha bagi setiap peserta didik.',
    'Melalui 6 program kompetensi keahlian unggulan kami, sarana prasarana laboratorium berstandar industri, tenaga pendidik yang tersertifikasi asesor BNSP, serta jejaring kemitraan Bursa Kerja Khusus (BKK) yang terpercaya, kami bertekad mengawal setiap siswa mewujudkan impian karir terbaiknya.',
    'Mari bersama melangkah pasti dan menjemput masa depan gemilang di SMK YAPEK Gombong. SMK Bisa, SMK Hebat, Vokasi Kuat Menguatkan Indonesia! Wassalamu’alaikum Warahmatullahi Wabarakatuh.'
) ON DUPLICATE KEY UPDATE `name` = VALUES(`name`), `updated_at` = CURRENT_TIMESTAMP;

-- 3. ENAM PROGRAM KOMPETENSI KEAHLIAN (JURUSAN)
INSERT INTO `majors` (
    `id`, `code`, `name`, `english_name`, `tagline`, `icon_name`, `color_hex`, `accreditation`,
    `image`, `short_desc`, `description`, `competencies_json`, `career_opportunities_json`,
    `facilities_json`, `industry_partners_json`
) VALUES
(
    'tkj', 'TKJ', 'Teknik Komputer & Jaringan', 'Computer & Network Engineering',
    'Membangun Infrastruktur Digital Masa Depan', 'Network', '#0284c7', 'A',
    'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?auto=format&fit=crop&w=900&q=80',
    'Spesialisasi rekayasa jaringan, konfigurasi server cloud, keamanan siber, dan infrastruktur IT enterprise.',
    'Program Keahlian TKJ SMK YAPEK Gombong membekali peserta didik dengan keahlian praktis merakit komputer, instalasi sistem operasi, routing Mikrotik/Cisco, administrasi server Linux/Windows, fiber optic, dan internet security berstandar industri.',
    '["Mikrotik Certified Network Associate (MTCNA)", "Instalasi & Konfigurasi Jaringan Fiber Optic", "Administrasi Linux Server & Cloud Computing", "Cyber Security & Firewall Management", "Maintenance & Hardware Troubleshooting"]',
    '["Network Administrator & Engineer", "Technical Support Specialist", "Cloud & Server Administrator", "Cyber Security Junior Analyst", "Wirausaha ISP / Teknisi Jaringan"]',
    '["Lab Komputer TKJ Ber-AC & Jaringan Gigabit", "Mikrotik & Cisco Hardware Lab", "Splicer & OTDR Fiber Optic Toolset", "Server Rack & Data Center Mini"]',
    '["PT Telkom Indonesia", "MikroTik Academy", "Biznet Networks", "Lintasarta"]'
),
(
    'akl', 'AKL', 'Akuntansi & Keuangan Lembaga', 'Accounting & Institutional Finance',
    'Presisi Finansial di Era Digital Banking', 'Calculator', '#059669', 'A',
    'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=900&q=80',
    'Pakar pembukuan digital, perpajakan, audit keuangan, dan aplikasi sistem akuntansi akurat.',
    'Jurusan AKL SMK YAPEK Gombong berfokus pada penguasaan siklus akuntansi perusahaan jasa, dagang, dan manufaktur, akuntansi perbankan, perpajakan modern, serta software akuntansi komputer mutakhir seperti Accurate dan MYOB.',
    '["Komputer Akuntansi (Accurate & MYOB)", "Pengelolaan Kas & Pembukuan Keuangan", "Perpajakan PPh, PPN & e-Faktur", "Akuntansi Perbankan & Syariah", "Audit Sederhana & Penyusunan Laporan Keuangan"]',
    '["Staff Accounting & Finance Perusahaan", "Teller & Customer Service Perbankan", "Staff Administrasi Perpajakan", "Kasir & Payroll Officer", "Konsultan Pembukuan Mandiri"]',
    '["Bank Mini YAGO (Mini Bank Praktik Siswa)", "Lab Komputer Akuntansi Terlisensi Accurate", "Ruang Simulasi Transaksi Keuangan"]',
    '["Bank Jateng", "Bank Mandiri", "BPR Kebumen", "Kantor Akuntan Publik (KAP)"]'
),
(
    'otkp', 'MP / OTKP', 'Manajemen Perkantoran & Layanan Bisnis', 'Office Management & Business Services',
    'Profesionalisme Administrasi Korporat', 'Briefcase', '#d97706', 'A',
    'https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&w=900&q=80',
    'Mencetak tenaga administrasi profesional, sekretaris eksekutif, dan pengelola operasional kantor cerdas.',
    'Membekali siswa dengan kompetensi tata kelola surat menyurat digital, kearsipan elektronik (e-filing), public relations, event management, protokoler, serta korespondensi bisnis dwibahasa (Indonesia & Inggris).',
    '["Otomatisasi Tata Kelola Perkantoran Digital", "Manajemen Kearsipan Modern & E-Filing", "Korespondensi Bisnis & Komunikasi Publik", "Pengelolaan Rapat & Protokoler Resmi", "Aplikasi Perkantoran Terpadu (MS 365 & Google Workspace)"]',
    '["Sekretaris Eksekutif & Asisten Manajer", "Staff Administrasi Kantor & Pemerintahan", "Public Relations / Front Office Staff", "Data Entry Operator & Arsiparis Digital", "Event & Meeting Organizer"]',
    '["Ruang Simulasi Perkantoran Modern", "Lab Mesin & Teknologi Kantor", "Smart Meeting & Conference Room"]',
    '["Dinas Tenaga Kerja Kebumen", "PT POS Indonesia", "BUMN & Korporasi Swasta"]'
),
(
    'bdp', 'BDP / PM', 'Pemasaran & Bisnis Digital', 'Digital Business & Marketing',
    'Merajai Ekosistem E-Commerce & Retail Modern', 'ShoppingBag', '#ea580c', 'A',
    'https://images.unsplash.com/photo-1556742049-0a67c5574f73?auto=format&fit=crop&w=900&q=80',
    'Menguasai strategi e-commerce, content marketing, ritel modern, dan kewirausahaan digital.',
    'Mempersiapkan siswa menjadi praktisi pemasaran tangguh di era digital. Mempelajari social media marketing, SEO/SEM, fotografi produk, live streaming commerce, display toko modern, dan manajemen ritel berstandar industri.',
    '["Digital & Social Media Marketing (TikTok Shop, Shopee, IG)", "Copywriting & Content Creation", "Manajemen Ritel Modern & Point of Sale (POS)", "Customer Relationship Management (CRM)", "Wirausaha & E-Commerce Operasional"]',
    '["Digital Marketing Specialist", "Supervisor / Manager Toko Ritel Modern", "Content Creator & Live Streamer Seller", "Sales Executive & Account Officer", "Entrepreneur / Pemilik Bisnis Online"]',
    '["YAGO Business Center & Minimarket Praktik", "Studio Live Streaming & Fotografi Produk", "Lab Digital Marketing & E-Commerce"]',
    '["PT Sumber Alfaria Trijaya (Alfamart)", "PT Indomarco Prismatama (Indomaret)", "Shopee Indonesia"]'
),
(
    'tkkr', 'TKKR', 'Tata Kecantikan Kulit & Rambut', 'Skin Care & Hair Styling',
    'Kreativitas Estetika & Industri Beauty Care', 'Sparkles', '#e11d48', 'A',
    'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=900&q=80',
    'Jurusan unggulan pelopor kecantikan profesional, tata rias artistik, perawatan kulit, dan hair styling modern.',
    'Jurusan TKKR SMK YAPEK Gombong merupakan salah satu program unggulan kebanggaan Kebumen. Dilengkapi salon dan spa kecantikan standar industri untuk pelatihan bridal makeup, facial treatment, body spa, nail art, hingga hair colouring dan hair styling komersial.',
    '["Tata Rias Pengantin Tradisional & Modern (Bridal MUA)", "Perawatan Kulit Wajah & Facial Elektrik", "Pemangkasan, Penataan & Pewarnaan Rambut", "Body Spa, Manicure, Pedicure & Nail Art", "Manajemen Bisnis Salon & Beauty Clinic"]',
    '["Professional Make-Up Artist (MUA)", "Beauty Therapist & Skin Consultant", "Hair Stylist & Salon Director", "Beauty Advisor Brand Kosmetik Ternama", "Owner Beauty Salon, Barbershop & Spa"]',
    '["Beauty Center Salon & Spa Terstandar", "Studio Rias Pengantin & Foto Portofolio", "Peralatan Facial High Frequency & Bed Treatment Modern"]',
    '["PT Paragon Technology (Wardah / Make Over)", "Martha Tilaar", "Rudy Hadisuwarno", "Asosiasi MUA Indonesia"]'
),
(
    'tkr', 'TKR', 'Teknik Kendaraan Ringan Otomotif', 'Light Vehicle Automotive Engineering',
    'Tenaga Penggerak Inovasi Otomotif Modern', 'Wrench', '#4f46e5', 'A',
    'https://images.unsplash.com/photo-1486006920555-c77dce18193b?auto=format&fit=crop&w=900&q=80',
    'Spesialis mesin otomotif modern, Electronic Fuel Injection (EFI), chasis, dan kelistrikan mobil.',
    'Mendidik calon mekanik dan teknisi otomotif andal dengan penguasaan diagnosis komputer (engine scanner), overhaul mesin bensin & diesel, sistem AC mobil, rem ABS, spooring & balancing, serta keselamatan kerja bengkel standar pabrikan.',
    '["Tune-Up & Overhaul Mesin Otomotif (EFI & Diesel)", "Diagnosis Komputer Engine Scanner", "Troubleshooting Kelistrikan Bodi & ECU", "Service Transmisi Otomatis & Manual", "Perawatan Sistem Rem ABS, Kemudi, & Suspensi"]',
    '["Teknisi Mekanik Bengkel Resmi Agen Pemegang Merek (APM)", "Service Advisor Otomotif", "Quality Control Industri Perakitan Mobil", "Teknisi Audio & Kelistrikan Mobil", "Pemilik Bengkel Otomotif Mandiri"]',
    '["Bengkel Otomotif Standar Bengkel Resmi", "Unit Mobil Praktik EFI & Diesel Common Rail", "Car Lift Hidrolik, Scanner Diagnostic, & Tire Changer"]',
    '["PT Astra Honda Motor", "Auto2000", "Suzuki Indomobil", "Bengkel Mitra Terpercaya"]'
) ON DUPLICATE KEY UPDATE `name` = VALUES(`name`), `updated_at` = CURRENT_TIMESTAMP;

-- 4. BERITA & WARTA RESMI SEKOLAH
INSERT INTO `news` (
    `id`, `title`, `slug`, `category`, `date_text`, `image`, `summary`, `content`,
    `author`, `views`, `status`, `is_headline`, `tags_json`, `related_article_ids_json`
) VALUES
(
    'news-1',
    'Penerimaan Peserta Didik Baru (PPDB) SMK YAPEK Gombong Tahun Ajaran 2026/2027 Dibuka',
    'ppdb-smk-yapek-gombong-2026-2027-dibuka',
    'PPDB', '20 September 2026',
    'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=800&q=80',
    'SMK YAPEK Gombong membuka pendaftaran calon peserta didik baru melalui jalur Reguler, Prestasi, dan Afirmasi dengan beasiswa bebas biaya gedung untuk siswa berprestasi.',
    'Gombong, Kebumen — SMK YAPEK Gombong secara resmi membuka Penerimaan Peserta Didik Baru (PPDB) untuk Tahun Ajaran 2026/2027. Pembukaan pendaftaran ini disambut antusias oleh ratusan calon siswa lulusan SMP/MTs di wilayah Kabupaten Kebumen, Banyumas, dan sekitarnya.\n\nKepala SMK YAPEK Gombong, Drs. H. Suwarno, M.M., menyampaikan bahwa pada tahun ajaran ini pihak sekolah menyediakan kuota untuk 6 program keahlian unggulan berakreditasi A, yaitu TKJ, AKL, Manajemen Perkantoran (OTKP), Bisnis Daring & Pemasaran, Tata Kecantikan Kulit dan Rambut (TKKR), serta Teknik Kendaraan Ringan (TKR).\n\n"Kami berkomitmen memberikan akses pendidikan vokasi berkualitas dengan fasilitas laboratorium berstandar industri. Bagi siswa berprestasi peringkat 1 sampai 3 di sekolah asal, kami memberikan beasiswa khusus pembebasan biaya Sumbangan Pengembangan Institusi (SPI)," jelas beliau.',
    'Panitia PPDB 2026', 1420, 'published', 1,
    '["PPDB 2026", "Pendaftaran", "Beasiswa", "Gombong"]', '["news-2", "news-3"]'
),
(
    'news-2',
    'Siswa TKJ SMK YAPEK Raih Juara 1 LKS Tingkat Karesidenan Kedu Bidang Network System',
    'siswa-tkj-juara-1-lks-karesidenan-kedu-2026',
    'Prestasi', '14 September 2026',
    'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80',
    'Prestasi membanggakan kembali diukir oleh ananda Dwi Cahyo siswa kelas XII TKJ yang menyabet medali emas Lomba Kompetensi Siswa (LKS) bidang IT Network System Administration.',
    'Magelang — Kabar membanggakan datang dari ajang Lomba Kompetensi Siswa (LKS) SMK Tingkat Karesidenan Kedu tahun 2026. Dwi Cahyo, siswa kelas XII Teknik Komputer dan Jaringan (TKJ) SMK YAPEK Gombong berhasil menorehkan medali emas setelah menundukkan 18 kontestan perwakilan SMK se-Karesidenan Kedu.\n\nDalam perlombaan ini, para peserta diuji kemampuannya dalam konfigurasi Cisco Router & Switch, routing dinamis BGP/OSPF, virtualisasi Proxmox, keamanan firewall, dan fiber optic troubleshooting.',
    'Humas SMK YAGO', 980, 'published', 1,
    '["Prestasi", "TKJ", "LKS Kedu", "Medali Emas"]', '["news-1", "news-3"]'
),
(
    'news-3',
    'Bursa Kerja Khusus (BKK) YAPEK Gelar Rekrutmen Langsung Bersama PT Astra & Alfamart Group',
    'bkk-yapek-rekrutmen-pt-astra-alfamart-2026',
    'BKK', '08 September 2026',
    'https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=800&q=80',
    'Sebanyak 180 calon lulusan dan alumni mengikuti walk-in interview dan tes psikotes penempatan kerja industri di aula utama SMK YAPEK Gombong.',
    'Gombong — Komitmen SMK YAPEK Gombong dalam menjamin masa depan lulusannya kembali terwujud melalui kegiatan Campus Hiring yang digelar oleh Bursa Kerja Khusus (BKK) YAPEK bekerja sama dengan PT Astra Honda Motor dan PT Sumber Alfaria Trijaya Tbk (Alfamart Group).\n\nTahapan seleksi meliputi verifikasi berkas administrasi, tes potensi akademik, psikotes digital, dan walk-in interview bersama HRD perusahaan mitra.',
    'Koordinator BKK', 1850, 'published', 1,
    '["BKK", "Lowongan Kerja", "Astra", "Alfamart"]', '["news-1", "news-4"]'
),
(
    'news-4',
    'Workshop Beauty Demo & Masterclass Bridal Makeup bersama Brand Kosmetik Nasional',
    'workshop-beauty-demo-masterclass-bridal-tkkr',
    'Kegiatan', '02 September 2026',
    'https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?auto=format&fit=crop&w=800&q=80',
    'Jurusan Tata Kecantikan Kulit dan Rambut (TKKR) menggelar workshop inspiratif tren rias pengantin adat nusantara dan modern glamor bersama praktisi MUA profesional.',
    'Gombong — Ruang Praktik Siswa (RPS) Tata Kecantikan SMK YAPEK Gombong semarak dengan digelarnya Workshop Beauty Demo & Masterclass bertajuk "Eksplorasi Rias Pengantin Nusantara Modern dan Tata Rias Komersial". Sebanyak 75 siswi jurusan TKKR mengikuti setiap sesi praktik langsung.',
    'Ketua Program TKKR', 760, 'published', 0,
    '["Tata Kecantikan", "TKKR", "Workshop", "MUA"]', '["news-1", "news-2"]'
) ON DUPLICATE KEY UPDATE `title` = VALUES(`title`), `updated_at` = CURRENT_TIMESTAMP;

-- 5. LAMPIRAN DOKUMEN BERITA
INSERT INTO `news_attachments` (`id`, `news_id`, `name`, `size`, `file_type`, `url`, `upload_date`) VALUES
('att-1', 'news-1', 'Juknis_PPDB_SMK_YAPEK_2026_2027.pdf', '2.4 MB', 'pdf', '#', '20 Sep 2026'),
('att-2', 'news-1', 'Formulir_Pendaftaran_Siswa_Baru_2026.docx', '485 KB', 'docx', '#', '20 Sep 2026'),
('att-3', 'news-2', 'Berita_Acara_Hasil_Penilaian_LKS_Karesidenan_Kedu.pdf', '1.8 MB', 'pdf', '#', '14 Sep 2026'),
('att-4', 'news-3', 'Daftar_Peserta_Lolos_Seleksi_Campus_Hiring.xlsx', '320 KB', 'xlsx', '#', '08 Sep 2026')
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`);

-- 6. FOTO DOKUMENTASI KONTEN BERITA
INSERT INTO `news_content_images` (`id`, `news_id`, `url`, `caption`, `sort_order`) VALUES
('cimg-1', 'news-1', 'https://images.unsplash.com/photo-1577896851231-70ef18881754?auto=format&fit=crop&w=800&q=80', 'Pelayanan verifikasi berkas PPDB di ruang sekretariat', 1),
('cimg-2', 'news-2', 'https://images.unsplash.com/photo-1567427017947-545c5f8d16ad?auto=format&fit=crop&w=800&q=80', 'Penyerahan medali emas dan trofi juara LKS Karesidenan Kedu', 2)
ON DUPLICATE KEY UPDATE `caption` = VALUES(`caption`);

-- 7. PENDAFTAR PPDB ONLINE
INSERT INTO `ppdb_applicants` (
    `id`, `nisn`, `full_name`, `gender`, `birth_place`, `birth_date`, `origin_school`,
    `parent_name`, `parent_phone`, `email`, `address`, `first_major`, `second_major`,
    `track`, `avg_report_score`, `status`, `notes`, `registered_at`
) VALUES
(
    'YAGO-2026-001', '0089281721', 'Rizky Pratama Yudha', 'Laki-laki', 'Kebumen', '2010-04-15',
    'SMP Negeri 1 Gombong', 'Bambang Sugiono', '081234567890', 'rizky.pratama@gmail.com',
    'Jl. Yos Sudarso No. 12, Wero, Gombong', 'TKJ', 'TKR', 'Prestasi', 88.50,
    'Lolos Seleksi Administrasi', 'Juara 2 OSN Matematika tingkat kecamatan', '2026-09-18 10:30'
),
(
    'YAGO-2026-002', '0091827364', 'Anisa Nur Rahmawati', 'Perempuan', 'Gombong', '2010-08-22',
    'MTs Negeri 1 Kebumen', 'Siti Aminah', '082198765432', 'anisa.nur@gmail.com',
    'Desa Semondo, RT 02/03, Gombong', 'AKL', 'MP / OTKP', 'Reguler', 86.00,
    'Berkas Lengkap', 'Berkas rapor semester 1-5 sudah diverifikasi', '2026-09-19 14:15'
),
(
    'YAGO-2026-003', '0087654321', 'Nabila Putri Anggraeni', 'Perempuan', 'Kebumen', '2010-11-05',
    'SMP Negeri 2 Karanganyar', 'Haryanto', '085712345678', 'nabila.putri@gmail.com',
    'Jl. Raya Karanganyar Km. 3, Kebumen', 'TKKR', 'BDP / PM', 'Afirmasi / KIP', 84.80,
    'Menunggu Verifikasi', 'Menunggu lampiran kartu KIP asli', '2026-09-20 09:00'
) ON DUPLICATE KEY UPDATE `full_name` = VALUES(`full_name`);

-- 8. LOWONGAN BURSA KERJA KHUSUS (BKK)
INSERT INTO `job_postings` (
    `id`, `title`, `company`, `logo`, `location`, `type`, `majors_required_json`,
    `salary_range`, `deadline`, `description`, `requirements_json`, `status`
) VALUES
(
    'job-1', 'Staff Junior Network Engineer & IT Support', 'PT Telkom Akses / Mitra Gombong',
    'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?auto=format&fit=crop&w=150&q=80',
    'Kebumen & Purwokerto', 'Full-time', '["TKJ"]', 'Rp 2.800.000 - Rp 3.800.000', '10 Oktober 2026',
    'Bertanggung jawab melakukan pemeliharaan jaringan kabel fiber optik, setup router ONT, dan konfigurasi akses point pelanggan.',
    '["Lulusan SMK Jurusan TKJ (fresh graduate dipersilakan)", "Memahami dasar TCP/IP, Mikrotik, dan fiber optik", "Memiliki SIM C aktif dan kendaraan sendiri", "Disiplin, jujur, dan berorientasi pada pelayanan"]',
    'Dibuka'
),
(
    'job-2', 'Junior Accounting & Kasir Toko Ritel', 'PT Sumber Alfaria Trijaya Tbk (Alfamart)',
    'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=150&q=80',
    'Gombong, Kebumen & Banyumas', 'Full-time', '["AKL", "BDP / PM"]', 'Rp 2.600.000 - Rp 3.400.000', '15 Oktober 2026',
    'Mengelola transaksi kasir POS, pencatatan stock opname harian, rekonsiliasi kas masuk-keluar, serta laporan harian toko.',
    '["Lulusan SMK Jurusan AKL atau BDP", "Teliti berhitung dan menguasai Excel dasar", "Komunikatif, berpenampilan rapi dan ramah", "Bersedia bekerja dalam sistem shift kerja ritel"]',
    'Dibuka'
),
(
    'job-3', 'Beauty Therapist & Hair Stylist Trainee', 'Glow Beauty Clinic & Salon Premium',
    'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=150&q=80',
    'Kebumen Kota & Gombong', 'Full-time', '["TKKR"]', 'Rp 2.700.000 + Insentif Treatment', '25 Oktober 2026',
    'Melakukan pelayanan facial treatment modern, creambath spa, manicure pedicure, dan penataan rambut konsumen klinik.',
    '["Lulusan SMK Jurusan Tata Kecantikan Kulit & Rambut", "Menyukai dunia estetika dan hospitality", "Memiliki sertifikasi kompetensi keahlian menjadi nilai plus", "Siap mengikuti training SOP klinik kecantikan"]',
    'Dibuka'
),
(
    'job-4', 'Staff Administrasi & Customer Service', 'PT Mandiri Finance Cabang Kebumen',
    'https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&w=150&q=80',
    'Gombong - Kebumen', 'Kontrak', '["MP / OTKP", "AKL"]', 'Rp 2.900.000 - Rp 3.500.000', '30 Oktober 2026',
    'Pengarsipan dokumen nasabah, input data aplikasi pembiayaan, verifikasi kelengkapan berkas, dan menyambut tamu kantor.',
    '["Lulusan SMK Jurusan Manajemen Perkantoran / OTKP", "Cekatan mengetik dan mengoperasikan MS Office", "Kemampuan komunikasi verbal yang santun dan jelas"]',
    'Dibuka'
) ON DUPLICATE KEY UPDATE `title` = VALUES(`title`);

-- 9. CONTOH DATA LAMARAN KERJA BKK
INSERT INTO `bkk_applications` (
    `id`, `job_id`, `applicant_name`, `major`, `graduation_year`, `phone`, `email`, `status`
) VALUES
('bkk-app-1', 'job-1', 'Ahmad Fauzi Alamsyah', 'TKJ', '2026 (Calon Lulusan)', '081234567890', 'ahmad.fauzi@smkyapek.sch.id', 'Seleksi Berkas'),
('bkk-app-2', 'job-2', 'Rina Novita Sari', 'AKL', '2025', '085298765432', 'rina.novita@gmail.com', 'Wawancara')
ON DUPLICATE KEY UPDATE `applicant_name` = VALUES(`applicant_name`);

-- 10. TESTIMONI & TRACER STUDY ALUMNI (10 APPROVED + 2 PENDING MODERASI)
INSERT INTO `alumni_testimonials` (
    `id`, `name`, `graduation_year`, `major`, `role`, `company`, `quote`, `highlight`,
    `avatar`, `rating`, `featured`, `status`, `submitted_at`, `shared_at`
) VALUES
('testi-1', 'Bagas Prasetyo, S.Kom.', 2025, 'Teknik Komputer & Jaringan (TKJ)', 'Junior Cloud & Network Engineer', 'PT Telkom Akses Regional Jawa Tengah', 'Berkat sertifikasi Mikrotik dan kurikulum fiber optic di SMK YAPEK Gombong, saat tes teknis di PT Telkom Akses saya sudah sangat terbiasa dengan konfigurasi routing dan teknik splicing kabel. BKK sekolah sangat proaktif menghubungkan lulusan langsung dengan dunia industri.', 'Diterima kerja sebelum wisuda melalui Campus Hiring BKK YAPEK', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80', 5, 1, 'approved', NULL, '15 Januari 2026'),
('testi-2', 'Rina Novita Sari', 2025, 'Akuntansi & Keuangan Lembaga (AKL)', 'Junior Auditor & Finance Staff', 'Kantor Akuntan Publik (KAP) Semarang', 'Praktik akuntansi komputer dan software Accurate di lab komputer SMK YAPEK benar-benar mencerminkan kondisi riil di kantor audit. Guru-guru AKL sangat telaten membimbing hingga kami mengantongi sertifikasi kompetensi BNSP resmi.', 'Sertifikasi BNSP Teknisi Akuntansi Yunior', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=250&q=80', 5, 1, 'approved', NULL, '20 Januari 2026'),
('testi-3', 'Dimas Arya Saputra', 2024, 'Teknik Kendaraan Ringan (TKR)', 'Diagnostic Master Technician', 'Auto2000 Kebumen & Yogyakarta', 'Fasilitas bengkel dan unit mesin injeksi EFI di SMK YAPEK sangat memadai dan selalu mengikuti perkembangan teknologi mobil modern. Disiplin ala industri dan budaya kerja 5R yang ditanamkan membuat saya cepat beradaptasi dengan ritme kerja bengkel resmi Toyota.', 'Juara 1 LKS Otomotif Karesidenan Kedu 2024', 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=250&q=80', 5, 1, 'approved', NULL, '05 Februari 2026'),
('testi-4', 'Siti Nurhaliza', 2024, 'Tata Kecantikan Kulit & Rambut (TKKR)', 'Founder & Lead Beauty Stylist', 'Eliza Bridal & Beauty Studio Gombong', 'Di jurusan Tata Kecantikan SMK YAPEK, kami tidak hanya diajari teknik rias pengantin modern dan perawatan kulit berstandar salon ternama, tetapi juga manajemen bisnis dan hospitality. Kini saya mandiri membuka studio salon sendiri dan mempekerjakan 4 asisten.', 'Wirausahawan Muda Sukses Beromzet Puluhan Juta', 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=250&q=80', 5, 0, 'approved', NULL, '12 Februari 2026'),
('testi-5', 'Muhammad Farhan', 2023, 'Teknik Komputer & Jaringan (TKJ)', 'Cybersecurity Analyst & Sysadmin', 'Binar Solusi Digital Jakarta', 'Dasar administrasi server Linux, keamanan jaringan, dan problem solving saya dapatkan dari guru-guru hebat di SMK YAPEK. Sekolah ini tidak hanya melatih skill teknis, tapi juga membentuk integritas dan etos pantang menyerah.', 'Bekerja Remote Nasional sambil Melanjutkan Kuliah S1', 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=250&q=80', 5, 0, 'approved', NULL, '18 Februari 2026'),
('testi-6', 'Annisa Dwi Lestari', 2023, 'Bisnis Daring & Pemasaran (BDP)', 'Digital Marketing & Marketplace Specialist', 'PT E-Commerce Kawan Kreatif', 'Pembelajaran live streaming selling, optimasi SEO marketplace, dan periklanan digital di Business Center SMK YAPEK memberi bekal nyata yang sangat dicari perusahaan e-commerce saat ini. YAPEK membuat saya percaya diri bersaing di industri kreatif.', 'Mengelola Akun Bisnis dengan Omzet Ratusan Juta per Bulan', 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=250&q=80', 5, 0, 'approved', NULL, '25 Februari 2026'),
('testi-7', 'Hendra Kurniawan', 2022, 'Manajemen Perkantoran (MP / OTKP)', 'Executive Corporate Secretary Staff', 'PT Pupuk Indonesia (Persero)', 'Kemampuan korespondensi bahasa Inggris, kearsipan digital berbasis cloud, serta etiket protokoler perkantoran yang diajarkan di SMK YAPEK sangat diapresiasi pimpinan kerja saya di BUMN. Terima kasih bapak/ibu guru SMK YAPEK tercinta.', 'Staff Teladan Divisi Kesekretariatan Korporat', 'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?auto=format&fit=crop&w=250&q=80', 5, 0, 'approved', NULL, '01 Maret 2026'),
('testi-8', 'Maya Safitri, S.E.', 2022, 'Akuntansi & Keuangan Lembaga (AKL)', 'Customer Relationship Officer & Teller', 'Bank Mandiri Cabang Cilacap', 'YAPEK membentuk mental tangguh, teliti, dan mengutamakan pelayanan prima (Service Excellence). Yang luar biasa, pengurus BKK sekolah terus memantau dan membimbing perkembangan karir alumni lewat sistem tracer study berkala.', 'Penerima Best Service Frontliner Award 2024', 'https://images.unsplash.com/photo-1567532939604-b6b5b0db2604?auto=format&fit=crop&w=250&q=80', 5, 0, 'approved', NULL, '08 Maret 2026'),
('testi-9', 'Aditya Wibowo', 2021, 'Teknik Kendaraan Ringan (TKR)', 'Quality Control Supervisor', 'PT Astra Honda Motor (AHM) Sunter Jakarta', 'Mulai dari operator lini perakitan, kini saya dipercaya memimpin tim Quality Control. Budaya kerja presisi, keselamatan kerja K3, dan mental disiplin yang ditanamkan sejak kelas X di SMK YAPEK Gombong menjadi fondasi utama keberhasilan saya.', 'Promosi Cepat Menjadi Supervisor QC di Manufaktur Otomotif Terbesar', 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=250&q=80', 5, 0, 'approved', NULL, '12 Maret 2026'),
('testi-10', 'Dwi Septiana', 2021, 'Bisnis Daring & Pemasaran (BDP)', 'Owner & Founder', 'CV Gombong Logistik & Kuliner Nusantara', 'Slogan SMK: Bekerja, Melanjutkan, atau Wirausaha (BMW) benar-benar terwujud nyata di SMK YAPEK. Saya dididik menjadi pribadi bermental mandiri. Usaha yang saya rintis kini mampu membuka lapangan kerja bagi 15 rekan sesama alumni YAPEK.', 'Membuka Lapangan Kerja Baru untuk 15+ Alumni SMK YAPEK', 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=250&q=80', 5, 0, 'approved', NULL, '15 Maret 2026'),
('testi-pending-1', 'Wahyu Ramadhan Pratama', 2025, 'Teknik Komputer & Jaringan (TKJ)', 'Fiber Optic Field Engineer', 'PT Lintasarta Regional Kedu', 'Alhamdulillah seminggu setelah pelepasan wisuda langsung ditempatkan di Lintasarta melalui BKK SMK YAPEK. Pembekalan OTDR dan splicing fiber optik di sekolah sangat presisi sesuai standar lapangan.', 'Lolos Rekrutmen Khusus Mitra Industri YAPEK 2025', 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=250&q=80', 5, 0, 'pending', 'Hari ini, 09:15 WIB', NULL),
('testi-pending-2', 'Tiara Anggraini, A.Md.', 2024, 'Tata Kecantikan Kulit & Rambut (TKKR)', 'Owner & Bridal Makeup Artist', 'Tiara Wedding Gallery Kebumen', 'Terima kasih banyak bapak dan ibu guru jurusan Kecantikan YAPEK. Berkat bimbingan intensif dan fasilitas salon yang sangat lengkap, sekarang saya sudah percaya diri memegang klien pengantin di wilayah Kebumen dan Purworejo.', 'Pemberdayaan Alumni Vokasi Mandiri Berwirausaha', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80', 5, 0, 'pending', 'Kemarin, 14:30 WIB', NULL)
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`);

-- 11. GALERI DOKUMENTASI KEGIATAN SEKOLAH (8 ITEM LENGKAP)
INSERT INTO `activity_gallery` (
    `id`, `title`, `activity_type`, `date`, `location`, `image`, `caption`, `photographer`, `featured`
) VALUES
('gal-1', 'Praktik Uji Diagnostik Sistem Injeksi Otomotif TKR', 'Praktik Kejuruan', '18 September 2026', 'Bengkel Otomotif Modern SMK YAPEK', 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=800&q=80', 'Siswa kelas XII Teknik Kendaraan Ringan (TKR) mempraktikkan diagnosis kelistrikan mesin menggunakan scanner OBD-II berstandar bengkel resmi APM.', 'Tim Dokumentasi Humas', 1),
('gal-2', 'Konfigurasi Server & Fiber Optic di Laboratorium TKJ', 'Praktik Kejuruan', '14 September 2026', 'Laboratorium Cisco & Fiber Optic TKJ', 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=800&q=80', 'Pelaksanaan praktikum splicing kabel fiber optic dan routing Mikrotik bersama instruktur industri mitra telekomunikasi.', 'Humas SMK YAPEK', 1),
('gal-3', 'Latihan Kedisiplinan & Formasi Pasukan Paskibraka', 'Ekstrakurikuler', '10 September 2026', 'Lapangan Upacara Utama SMK YAPEK', 'https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&w=800&q=80', 'Anggota Paskibra SMK YAPEK Gombong rutin mengasah kekompakan formasi baris berbaris dan kepemimpinan berkarakter unggul.', 'Eskul Paskibraka', 0),
('gal-4', 'Upacara Peringatan Hari Kemerdekaan RI Ke-81', 'Upacara & Apel', '17 Agustus 2026', 'Plaza Upacara SMK YAPEK Gombong', 'https://images.unsplash.com/photo-1526976668912-1a811878dd37?auto=format&fit=crop&w=800&q=80', 'Keluarga besar SMK YAPEK Gombong melangsungkan upacara bendera dengan khidmat, diikuti oleh seluruh dewan guru, karyawan, dan 1.400 siswa.', 'Tim Media Sekolah', 1),
('gal-5', 'Kunjungan Industri & Kuliah Lapangan di PT Astra Daihatsu Motor', 'Kunjungan Industri', '28 Agustus 2026', 'Plant Perakitan Otomotif - Karawang', 'https://images.unsplash.com/photo-1565043589221-1a6fd9ae45c7?auto=format&fit=crop&w=800&q=80', 'Edukasi lapangan siswa jurusan otomotif dan kelistrikan untuk menyaksikan langsung teknologi robotika perakitan mobil modern berskala global.', 'Koordinator BKK & Industri', 1),
('gal-6', 'Juara 1 Lomba Kompetensi Siswa (LKS) Bidang IT Network Cabang Dinas IX', 'Lomba & Prestasi', '02 September 2026', 'Gedung Kesenian Daerah Kebumen', 'https://images.unsplash.com/photo-1567427017947-545c5f8d16ad?auto=format&fit=crop&w=800&q=80', 'Kebanggaan SMK YAPEK Gombong berhasil menyabet medali emas LKS IT Network System Administration dan berhak melaju ke tingkat provinsi Jawa Tengah.', 'Waka Kesiswaan', 1),
('gal-7', 'Praktikum Simulasi Transaksi Perbankan & Kasir Jurusan Akuntansi & MP', 'Praktik Kejuruan', '08 September 2026', 'Mini Bank & Business Center SMK YAPEK', 'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=800&q=80', 'Simulasi operasional teller, customer service, dan pencatatan kas harian menggunakan aplikasi MYOB & spreadsheet akuntansi terkomputerisasi.', 'Guru Produktif AKL', 0),
('gal-8', 'Bakti Sosial & Donor Darah Sukarela KSR PMI Bersama Warga Gombong', 'Sosial & Rohani', '05 September 2026', 'Aula Serbaguna SMK YAPEK Gombong', 'https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?auto=format&fit=crop&w=800&q=80', 'Aksi kepedulian kemanusiaan mengumpulkan 120 kantong darah hasil donor siswa dan warga sekitar dalam rangka HUT Yayasan Pendidikan Kebumen.', 'PMR Wira YAPEK', 0)
ON DUPLICATE KEY UPDATE `title` = VALUES(`title`);

-- 12. DATA SISWA SIA
INSERT INTO `sia_students` (
    `id`, `nis`, `nisn`, `full_name`, `initials`, `class_name`, `major_id`,
    `homeroom_teacher`, `curriculum`, `semester`, `academic_year`, `parent_name`, `parent_phone`, `status`
) VALUES
('std-001', '24251001', '0072819283', 'Ahmad Fauzi Alamsyah', 'AF', 'XI TKJ 1', 'tkj', 'Budi Santoso, S.Kom.', 'Kurikulum Merdeka Kejuruan', 'Semester 1 (Ganjil)', '2026/2027', 'H. Hendra Alamsyah', '6281234567891', 'Aktif')
ON DUPLICATE KEY UPDATE `full_name` = VALUES(`full_name`), `nis` = VALUES(`nis`), `parent_phone` = VALUES(`parent_phone`);

-- 12C. PENGATURAN DEFAULT NOTIFIKASI WA OTOMATIS 08.00 WIB
INSERT INTO `wa_notification_settings` (
    `id`, `schedule_time`, `timezone`, `enabled`, `notify_present`, `notify_absent`,
    `gateway_provider`, `template_present`, `template_absent`
) VALUES (
    1, '08:00', 'Asia/Jakarta', 1, 1, 1, 'Simulasi Lokal',
    'Assalamu''alaikum Bapak/Ibu, menginformasikan bahwa ananda {nama} (NIS: {nis}, Kelas: {kelas}) tercatat *{status}* pada {tanggal} pukul {jam} WIB. Terima kasih - {sekolah}.',
    'Assalamu''alaikum Bapak/Ibu, menginformasikan bahwa hingga pukul 08.00 WIB ({tanggal}), ananda {nama} (NIS: {nis}, Kelas: {kelas}) tercatat *{status}*. Mohon konfirmasi kepada wali kelas. Terima kasih - {sekolah}.'
)
ON DUPLICATE KEY UPDATE `schedule_time` = VALUES(`schedule_time`);

-- 13. JADWAL PELAJARAN SIA (12 JADWAL SENIN - JUMAT)
INSERT INTO `sia_schedules` (`id`, `day`, `time_range`, `subject`, `teacher`, `room`, `major_code`, `class_name`) VALUES
(1, 'Senin', '07:00 - 08:30', 'Upacara Bendera & Pembinaan Karakter', 'Tim Kesiswaan', 'Lapangan Utama', 'Umum', 'XI TKJ 1'),
(2, 'Senin', '08:30 - 10:00', 'Administrasi Infrastruktur Jaringan (AIJ)', 'Budi Santoso, S.Kom.', 'Lab TKJ 1', 'TKJ', 'XI TKJ 1'),
(3, 'Senin', '10:15 - 12:15', 'Praktik Konfigurasi Router & Mikrotik', 'Budi Santoso, S.Kom.', 'Lab TKJ 1', 'TKJ', 'XI TKJ 1'),
(4, 'Senin', '13:00 - 14:30', 'Pendidikan Agama & Budi Pekerti', 'Drs. H. Ahmad Munir', 'Ruang Teori XI-1', 'Umum', 'XI TKJ 1'),
(5, 'Selasa', '07:15 - 09:30', 'Teknologi Layanan Jaringan (TLJ)', 'Wahyu Hidayat, M.Kom.', 'Lab TKJ 2', 'TKJ', 'XI TKJ 1'),
(6, 'Selasa', '09:45 - 12:00', 'Bahasa Inggris Kejuruan (Vocational English)', 'Nur Endah, S.Pd.', 'Lab Bahasa', 'Umum', 'XI TKJ 1'),
(7, 'Rabu', '07:15 - 10:15', 'Praktikum Fiber Optik & Splicing', 'Eko Prasetyo, S.T.', 'Lab Hardware TKJ', 'TKJ', 'XI TKJ 1'),
(8, 'Rabu', '10:30 - 12:30', 'Matematika Terapan', 'Siti Aminah, M.Pd.', 'Ruang Teori XI-1', 'Umum', 'XI TKJ 1'),
(9, 'Kamis', '07:15 - 09:45', 'Produk Kreatif & Kewirausahaan (PKK)', 'Dra. Sri Mulyani', 'Business Lab', 'Umum', 'XI TKJ 1'),
(10, 'Kamis', '10:00 - 12:15', 'Administrasi Sistem Jaringan (ASJ Server)', 'Budi Santoso, S.Kom.', 'Lab TKJ 1', 'TKJ', 'XI TKJ 1'),
(11, 'Jumat', '07:00 - 08:30', 'Senam Pagi & Kebersihan Lingkungan (Jumat Bersih)', 'Guru Olahraga & OSIS', 'Area Kampus', 'Umum', 'XI TKJ 1'),
(12, 'Jumat', '08:45 - 11:00', 'Projek Penguatan Profil Pelajar Pancasila (P5)', 'Fasilitator P5', 'Aula Utama', 'Umum', 'XI TKJ 1')
ON DUPLICATE KEY UPDATE `subject` = VALUES(`subject`);

-- 14. E-RAPOR & NILAI AKADEMIK SIA (8 MATA PELAJARAN)
INSERT INTO `sia_grades` (
    `student_id`, `subject_code`, `subject_name`, `teacher`, `kkm`,
    `knowledge_score`, `skill_score`, `grade`, `status`, `academic_year`, `semester`
) VALUES
('std-001', 'C3-TKJ-01', 'Administrasi Infrastruktur Jaringan', 'Budi Santoso, S.Kom.', 75, 89.00, 92.00, 'A', 'Tuntas', '2026/2027', 'Ganjil'),
('std-001', 'C3-TKJ-02', 'Teknologi Layanan Jaringan', 'Wahyu Hidayat, M.Kom.', 75, 86.00, 88.00, 'A', 'Tuntas', '2026/2027', 'Ganjil'),
('std-001', 'C3-TKJ-03', 'Administrasi Sistem Jaringan', 'Budi Santoso, S.Kom.', 75, 84.00, 90.00, 'A', 'Tuntas', '2026/2027', 'Ganjil'),
('std-001', 'C3-PKK-01', 'Produk Kreatif & Kewirausahaan', 'Dra. Sri Mulyani', 75, 88.00, 85.00, 'A', 'Tuntas', '2026/2027', 'Ganjil'),
('std-001', 'A-BIN-01', 'Bahasa Indonesia', 'Dra. Tri Astuti', 75, 82.00, 85.00, 'B', 'Tuntas', '2026/2027', 'Ganjil'),
('std-001', 'A-BIG-01', 'Bahasa Inggris Kejuruan', 'Nur Endah, S.Pd.', 75, 85.00, 88.00, 'A', 'Tuntas', '2026/2027', 'Ganjil'),
('std-001', 'A-MAT-01', 'Matematika', 'Siti Aminah, M.Pd.', 75, 80.00, 82.00, 'B', 'Tuntas', '2026/2027', 'Ganjil'),
('std-001', 'A-PAI-01', 'Pendidikan Agama Islam', 'Drs. H. Ahmad Munir', 75, 90.00, 92.00, 'A', 'Tuntas', '2026/2027', 'Ganjil')
ON DUPLICATE KEY UPDATE `knowledge_score` = VALUES(`knowledge_score`), `skill_score` = VALUES(`skill_score`);

-- 15. CONTOH PRESENSI DIGITAL & KAMERA AI SIA (4 BULAN — TRIGGER OTOMATIS AKUMULASI BULANAN)
INSERT INTO `sia_attendance` (
    `student_id`, `attendance_date`, `attendance_month`, `check_in_time`, `status`,
    `attendance_method`, `ai_verified`, `ai_confidence`, `ai_summary`, `location`, `notes`
) VALUES
('std-001', '2026-09-17', '2026-09', '06:52:00', 'Hadir', 'Kamera AI', 1, 96.40, 'Wajah tunggal terdeteksi jelas, seragam rapi, pencahayaan baik.', 'Kampus SMK YAPEK Gombong', 'Tepat waktu'),
('std-001', '2026-09-18', '2026-09', '06:55:00', 'Hadir', 'Kamera AI', 1, 94.80, 'Wajah tunggal terdeteksi jelas di area gerbang sekolah.', 'Kampus SMK YAPEK Gombong', 'Tepat waktu'),
('std-001', '2026-09-19', '2026-09', NULL, 'Izin', 'Surat Izin', 0, NULL, NULL, 'Rumah', 'Acara keluarga (surat orang tua terlampir)'),
('std-001', '2026-09-21', '2026-09', '06:58:00', 'Hadir', 'Kamera AI', 1, 95.10, 'Kehadiran terverifikasi kamera AI.', 'Kampus SMK YAPEK Gombong', 'Tepat waktu'),
('std-001', '2026-10-05', '2026-10', '06:50:00', 'Hadir', 'Kamera AI', 1, 97.20, 'Wajah tunggal jelas dan pencahayaan optimal.', 'Kampus SMK YAPEK Gombong', 'Tepat waktu'),
('std-001', '2026-10-06', '2026-10', '07:08:00', 'Terlambat', 'Kamera AI', 1, 93.50, 'Wajah terverifikasi, masuk melewati batas 07:00 WIB.', 'Kampus SMK YAPEK Gombong', 'Terlambat 8 menit'),
('std-001', '2026-10-07', '2026-10', NULL, 'Sakit', 'Surat Izin', 0, NULL, NULL, 'Rumah', 'Surat keterangan dokter'),
('std-001', '2026-11-10', '2026-11', '06:48:00', 'Hadir', 'Kamera AI', 1, 96.90, 'Verifikasi kamera AI berhasil, 1 wajah terdeteksi.', 'Kampus SMK YAPEK Gombong', 'Tepat waktu'),
('std-001', '2026-11-11', '2026-11', '06:54:00', 'Hadir', 'Kamera AI', 1, 95.75, 'Wajah tunggal jelas, seragam sekolah terdeteksi.', 'Kampus SMK YAPEK Gombong', 'Tepat waktu'),
('std-001', '2026-11-12', '2026-11', '06:51:00', 'Hadir', 'Kamera AI', 1, 96.20, 'Kehadiran terverifikasi kamera AI.', 'Kampus SMK YAPEK Gombong', 'Tepat waktu'),
('std-001', '2026-12-22', '2026-12', '06:49:00', 'Hadir', 'Kamera AI', 1, 97.10, 'Wajah tunggal jelas, pencahayaan baik.', 'Kampus SMK YAPEK Gombong', 'Tepat waktu'),
('std-001', '2026-12-23', '2026-12', '06:53:00', 'Hadir', 'Kamera AI', 1, 96.40, 'Wajah terverifikasi kamera AI.', 'Kampus SMK YAPEK Gombong', 'Tepat waktu'),
('std-001', '2026-12-24', '2026-12', '06:56:00', 'Hadir', 'Kamera AI', 1, 95.80, 'Verifikasi kamera AI berhasil.', 'Kampus SMK YAPEK Gombong', 'Tepat waktu')
ON DUPLICATE KEY UPDATE
    `status` = VALUES(`status`),
    `attendance_month` = VALUES(`attendance_month`),
    `attendance_method` = VALUES(`attendance_method`),
    `ai_verified` = VALUES(`ai_verified`),
    `ai_confidence` = VALUES(`ai_confidence`),
    `ai_summary` = VALUES(`ai_summary`);

-- 16. MODUL & MATERI E-LEARNING SIA
INSERT INTO `sia_materials` (`id`, `title`, `author`, `major_code`, `file_size`, `file_ext`, `file_url`, `download_count`) VALUES
('mat-1', 'Modul Konfigurasi Routing Dinamis OSPF & BGP', 'Budi Santoso, S.Kom.', 'TKJ', '4.2 MB', 'PDF', '#', 124),
('mat-2', 'Panduan Praktik Penyambungan Kabel Fiber Optik (Splicing)', 'Eko Prasetyo, S.T.', 'TKJ', '6.8 MB', 'PDF', '#', 98),
('mat-3', 'Bahan Ajar Kewirausahaan Digital & Business Model Canvas', 'Dra. Sri Mulyani', 'Umum', '3.1 MB', 'PDF', '#', 215),
('mat-4', 'Vocational English: Job Interview & Resume Preparation', 'Nur Endah, S.Pd.', 'Umum', '2.5 MB', 'PDF', '#', 176)
ON DUPLICATE KEY UPDATE `title` = VALUES(`title`);

-- 17. PROFIL INSTAGRAM RESMI SEKOLAH
INSERT INTO `instagram_profile` (
    `username`, `full_name`, `verified`, `bio`, `posts_count`,
    `followers_label`, `following_count`, `avatar_url`, `instagram_url`, `highlights_json`
) VALUES (
    'smkyapekgombong',
    'SMK YAPEK GOMBONG (OFFICIAL)',
    1,
    '🏫 Lembaga Pendidikan Kejuruan Berkualitas (Est. 1967)\n⭐ Akreditasi A Unggul • NPSN: 20330310\n💼 BKK YAPEK: Penyaluran Kerja Industri Nasional & Global\n📍 Jl. Merbabu No. 64, Gombong, Kebumen',
    1548, '14.8K', 286,
    'https://images.unsplash.com/photo-1546410531-bb4caa6b424d?auto=format&fit=crop&w=300&q=80',
    'https://www.instagram.com/smkyapekgombong/',
    '[{"id":"h1","title":"PPDB 2026","icon":"📝","cover":"https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=200&q=80"},{"id":"h2","title":"Prestasi","icon":"🏆","cover":"https://images.unsplash.com/photo-1567427017947-545c5f8d16ad?auto=format&fit=crop&w=200&q=80"},{"id":"h3","title":"BKK Kerja","icon":"💼","cover":"https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=200&q=80"},{"id":"h4","title":"Praktik Lab","icon":"💻","cover":"https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=200&q=80"},{"id":"h5","title":"Fasilitas","icon":"🏫","cover":"https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=200&q=80"},{"id":"h6","title":"Eskul YAGO","icon":"⚽","cover":"https://images.unsplash.com/photo-1517649763962-0c623266ddc0?auto=format&fit=crop&w=200&q=80"}]'
) ON DUPLICATE KEY UPDATE `full_name` = VALUES(`full_name`);

-- 18. FEED POSTINGAN & REELS INSTAGRAM (9 ITEM)
INSERT INTO `instagram_posts` (
    `id`, `username`, `image_url`, `caption`, `likes`, `comments_count`,
    `timestamp_label`, `type`, `category`, `tags_json`, `permalink`
) VALUES
('ig-1', 'smkyapekgombong', 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=800&q=80', 'KUNJUNGAN INDUSTRI & PENANDATANGANAN MOU KELAS KHUSUS DENGAN MITRA NASIONAL! SMK YAPEK Gombong senantiasa berkomitmen mendekatkan kurikulum kejuruan dengan standar kebutuhan riil dunia usaha dan industri.', 842, 46, '2 jam yang lalu', 'carousel', 'kegiatan', '["#smkyapekgombong","#kunjunganindustri","#smkhebat","#linkandmatch","#kebumen"]', 'https://www.instagram.com/smkyapekgombong/'),
('ig-2', 'smkyapekgombong', 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=800&q=80', 'Pelaksanaan Uji Kompetensi Keahlian (UKK) Mandiri & Sertifikasi BNSP Jurusan TKJ dan TKR. Seluruh asesi diuji langsung oleh tim asesor eksternal industri terakreditasi.', 1215, 88, '1 hari yang lalu', 'photo', 'kegiatan', '["#ukk2026","#sertifikasibnsp","#tkj","#tkr","#smkyapekgombong"]', 'https://www.instagram.com/smkyapekgombong/'),
('ig-3', 'smkyapekgombong', 'https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=800&q=80', 'REKRUTMEN KAMPUS HIRING BKK YAPEK GOMBONG! Sebanyak 120 peserta didik kelas XII dan alumni mengikuti seleksi wawancara kerja langsung PT Astra Honda Motor & PT Telkom Akses di Aula Graha YAPEK.', 1540, 112, '2 hari yang lalu', 'carousel', 'bkk', '["#bkkyapek","#campushiring","#lowongankerjasmk","#lokerjateng","#siapkerja"]', 'https://www.instagram.com/smkyapekgombong/'),
('ig-4', 'smkyapekgombong', 'https://images.unsplash.com/photo-1567427017947-545c5f8d16ad?auto=format&fit=crop&w=800&q=80', 'ALHAMDULILLAH! Tim Siswa SMK YAPEK Gombong berhasil memborong Juara 1 LKS Otomotif & Juara 2 Web Technologies tingkat Karesidenan Kedu 2026.', 2130, 174, '3 hari yang lalu', 'photo', 'prestasi', '["#juaraLKS","#prestasiselamanya","#smkjuara","#kebumenmaju","#yapekgombong"]', 'https://www.instagram.com/smkyapekgombong/'),
('ig-5', 'smkyapekgombong', 'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=800&q=80', 'Pesona Praktek Salon Estetika & Hair Styling Jurusan Tata Kecantikan Kulit & Rambut (TKKR). Menyiapkan beauty stylist andal berjiwa entrepreneur.', 968, 52, '4 hari yang lalu', 'video', 'reels', '["#tatakecantikan","#tkkr","#beautystudio","#smkvokasi","#gombonghits"]', 'https://www.instagram.com/smkyapekgombong/'),
('ig-6', 'smkyapekgombong', 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80', 'PENDAFTARAN SISWA BARU (PPDB) TAHUN AJARAN 2026/2027 TELAH DIBUKA! Dapatkan subsidi biaya seragam & beasiswa prestasi akademik/non-akademik.', 1890, 95, '5 hari yang lalu', 'photo', 'ppdb', '["#ppdb2026","#ppdbsmk","#daftarsmk","#sekolahkebumen","#smkyapekgombong"]', 'https://www.instagram.com/smkyapekgombong/'),
('ig-7', 'smkyapekgombong', 'https://images.unsplash.com/photo-1556742049-0a67c5574f73?auto=format&fit=crop&w=800&q=80', 'Live Commerce Selling Challenge oleh siswa Jurusan Bisnis Daring & Pemasaran (BDP) di Creative Business Center YAPEK.', 742, 39, '6 hari yang lalu', 'video', 'reels', '["#bisnisdigital","#bdp","#livecommerce","#vokasikuat","#smkbisa"]', 'https://www.instagram.com/smkyapekgombong/'),
('ig-8', 'smkyapekgombong', 'https://images.unsplash.com/photo-1517649763962-0c623266ddc0?auto=format&fit=crop&w=800&q=80', 'Semangat Sportivitas YAGO Cup 2026! Pertandingan persahabatan futsal dan bola voli antarkelas menyambut jeda tengah semester.', 1105, 68, '1 minggu yang lalu', 'carousel', 'kegiatan', '["#yagocup","#futsalsmk","#eskulsmk","#kebumensport","#solidaritassmk"]', 'https://www.instagram.com/smkyapekgombong/'),
('ig-9', 'smkyapekgombong', 'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=800&q=80', 'Uji Praktek Komputer Akuntansi MYOB & Accurate bersama siswa Akuntansi & Keuangan Lembaga (AKL).', 880, 42, '1 minggu yang lalu', 'photo', 'kegiatan', '["#akuntansi","#akl","#accurate","#myobaccounting","#smkyapekgombong"]', 'https://www.instagram.com/smkyapekgombong/')
ON DUPLICATE KEY UPDATE `likes` = VALUES(`likes`);

-- 19. CONTOH PESAN KONTAK & PENGADUAN
INSERT INTO `contact_messages` (`id`, `name`, `email`, `phone`, `subject`, `message`, `status`) VALUES
(1, 'Budi Santoso', 'budi.ortu@gmail.com', '081299887766', 'Informasi PPDB 2026/2027', 'Mohon informasi syarat pendaftaran jalur prestasi untuk anak saya yang juara lomba sains SMP.', 'Baru'),
(2, 'HRD PT Mitra Nusantara', 'hrd@mitranusantara.co.id', '02188990011', 'Kerja Sama Industri / BKK', 'Kami berminat mengadakan campus hiring untuk lulusan jurusan TKJ dan TKR bulan depan.', 'Dibaca')
ON DUPLICATE KEY UPDATE `subject` = VALUES(`subject`);

-- 20. MASTER ROLE & HAK AKSES RBAC
INSERT INTO `admin_roles` (`role_name`, `description`, `default_permissions_json`) VALUES
('Super Admin CMS', 'Akses penuh seluruh modul portal, database & manajemen admin.', '["articles","ppdb","gallery","testimonials","headmaster","identity","traffic","database","users"]'),
('Admin Humas & Redaksi', 'Mengelola berita, galeri kegiatan, testimoni & memantau trafik.', '["articles","gallery","testimonials","traffic"]'),
('Kepala Sekolah', 'Akses sambutan kepsek, laporan trafik, berita, galeri & testimoni.', '["headmaster","traffic","articles","gallery","testimonials"]'),
('Admin PPDB & Kesiswaan', 'Mengelola pendaftaran siswa baru PPDB & statistik trafik.', '["ppdb","traffic"]'),
('Admin BKK & Alumni', 'Mengelola testimoni alumni, berita BKK & statistik trafik.', '["testimonials","articles","traffic"]'),
('Admin IT & Operator', 'Mengelola database, identitas sekolah, trafik & akun admin.', '["database","traffic","identity","users"]')
ON DUPLICATE KEY UPDATE `default_permissions_json` = VALUES(`default_permissions_json`);

-- 21. AKUN ADMIN CMS (Gunakan password_hash() PHP untuk produksi)
-- Catatan: Hash di bawah adalah bcrypt hash standar PHP untuk kata sandi contoh 'password'.
-- Segera perbarui melalui password_hash('PASSWORD_KUAT_ANDA', PASSWORD_BCRYPT) di server Anda.
INSERT INTO `admin_users` (
    `id`, `name`, `email`, `role`, `department`, `phone`, `status`, `avatar`,
    `password_hash`, `permissions_json`, `last_login`
) VALUES
('admin-1', 'Admin Utama Humas & IT', 'admin@smkyapekgombong.sch.id', 'Super Admin CMS', 'Unit Sistem Informasi & IT Center', '0812-3456-7890', 'active', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '["articles","ppdb","gallery","testimonials","headmaster","identity","traffic","database","users"]', 'Hari ini, 08:30 WIB'),
('admin-2', 'Drs. H. Suwarno, M.M.', 'kepsek@smkyapekgombong.sch.id', 'Kepala Sekolah', 'Pimpinan & Manajemen Sekolah', '0813-9876-5432', 'active', 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '["headmaster","traffic","articles","gallery","testimonials"]', 'Kemarin, 16:45 WIB'),
('admin-3', 'Tim Redaksi & Humas BKK', 'redaksi@smkyapekgombong.sch.id', 'Admin Humas & Redaksi', 'Humas & Publikasi Digital', '0821-4567-8901', 'active', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=150&q=80', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '["articles","gallery","testimonials","traffic"]', '2 hari yang lalu'),
('admin-4', 'Panitia PPDB 2026/2027', 'ppdb@smkyapekgombong.sch.id', 'Admin PPDB & Kesiswaan', 'Kesiswaan & Panitia PPDB', '0857-1122-3344', 'active', 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '["ppdb","traffic"]', '3 hari yang lalu')
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`), `permissions_json` = VALUES(`permissions_json`);

-- 22. STATISTIK TRAFIK HARIAN (7 HARI)
INSERT INTO `daily_traffic` (`date_label`, `day_name`, `traffic_date`, `visitors`, `pageviews`) VALUES
('15 Sep', 'Sen', '2026-09-15', 1420, 4580),
('16 Sep', 'Sel', '2026-09-16', 1680, 5210),
('17 Sep', 'Rab', '2026-09-17', 1950, 6140),
('18 Sep', 'Kam', '2026-09-18', 1820, 5890),
('19 Sep', 'Jum', '2026-09-19', 2150, 6820),
('20 Sep', 'Sab', '2026-09-20', 2480, 7950),
('21 Sep', 'Min', '2026-09-21', 2790, 8940)
ON DUPLICATE KEY UPDATE `visitors` = VALUES(`visitors`), `pageviews` = VALUES(`pageviews`);

-- 23. SUMBER TRAFIK PENGUNJUNG
INSERT INTO `traffic_sources` (`source`, `visitors`, `percentage`, `trend`, `color`) VALUES
('Pencarian Google (Organik)', 8420, 46.00, '+12.4%', '#0F4374'),
('Instagram @smkyapekgombong', 4890, 27.00, '+24.8%', '#E1306C'),
('WhatsApp Broadcast / Referral', 2750, 15.00, '+8.1%', '#25D366'),
('Akses Langsung (Direct URL)', 1540, 8.00, '+3.2%', '#F59E0B'),
('Media Sosial Lainnya (FB / TikTok)', 720, 4.00, '+5.0%', '#6366F1')
ON DUPLICATE KEY UPDATE `visitors` = VALUES(`visitors`);

-- 24. HALAMAN TERPOPULER PORTAL
INSERT INTO `top_pages_traffic` (`path`, `name`, `views`, `percentage`) VALUES
('/', 'Beranda Utama & Profil Sekolah', 24150, 38.00),
('/ppdb', 'Portal Pendaftaran Siswa Baru (PPDB Online)', 18420, 29.00),
('/majors', '6 Kompetensi Keahlian / Jurusan Unggulan', 9850, 16.00),
('/bkk', 'Bursa Kerja Khusus & Lowongan Kerja Industri', 6340, 10.00),
('#alumni-testimonials', 'Kisah Sukses & Testimoni Alumni', 4210, 7.00)
ON DUPLICATE KEY UPDATE `views` = VALUES(`views`);

-- 25. LOG KUNJUNGAN REAL-TIME PORTAL (7 LOG)
INSERT INTO `visitor_logs` (`id`, `ip_masked`, `page`, `source`, `device`, `city`, `visit_time`) VALUES
('log-1', '182.253.***.24', 'Portal PPDB Online', 'Instagram Stories', 'Mobile', 'Gombong, Kebumen', 'Baru saja'),
('log-2', '114.122.***.89', 'Program Keahlian TKJ', 'Google Search', 'Mobile', 'Purwokerto', '1 menit lalu'),
('log-3', '36.85.***.112', 'Lowongan Kerja PT Telkom Akses', 'WhatsApp Direct', 'Desktop', 'Kebumen Kota', '3 menit lalu'),
('log-4', '125.163.***.45', 'Beranda & Sambutan Kepala Sekolah', 'Direct URL', 'Desktop', 'Cilacap', '5 menit lalu'),
('log-5', '180.246.***.73', 'Testimoni Alumni Sukses', 'Instagram Bio', 'Mobile', 'Kutoarjo, Purworejo', '8 menit lalu'),
('log-6', '223.255.***.19', 'Portal PPDB Online', 'Google Search', 'Mobile', 'Gombong', '12 menit lalu'),
('log-7', '110.138.***.91', 'Program Keahlian TKR', 'Facebook Group', 'Mobile', 'Banyumas', '15 menit lalu')
ON DUPLICATE KEY UPDATE `page` = VALUES(`page`);

SET FOREIGN_KEY_CHECKS = 1;
COMMIT;

-- ==============================================================================
-- SELESAI! 26 TABEL + 5 SQL VIEWS SIAP DIGUNAKAN DI MYSQL / MARIADB / PHPMYADMIN
-- ==============================================================================
