# 🚀 SOURCE CODE RESMI SMK YAPEK GOMBONG (PHP NATIVE & MYSQL)

Paket Source Code Portal Resmi, PPDB Online 2026/2027, Sistem Informasi Akademik (SIA), Bursa Kerja Khusus (BKK), dan Content Management System (CMS) Admin SMK YAPEK Gombong berbasis **PHP Native (PDO) & MySQL**.

---

## 📋 Fitur Utama
1. **Frontend Web Modern**:
   - Beranda Interaktif dengan Logo Resmi Sekolah, Slider Berita Headline, dan Statistik.
   - Halaman 4 Program Keahlian (TJKT, AKL, PM, MPLB).
   - Bursa Kerja Khusus (BKK) dengan info lowongan mitra industri terpercaya.
   - Sistem Informasi Akademik (SIA) siswa.
   - Halaman Kontak & Form Pengaduan.

2. **PPDB Online 2026/2027**:
   - Formulir pendaftaran calon peserta didik baru.
   - Pengecekan status kelulusan mandiri menggunakan No. Registrasi / NISN.
   - Notifikasi ke WhatsApp panitia.

3. **Panel Admin CMS**:
   - Autentikasi Admin aman dengan session dan hashing password.
   - Kelola Identitas Sekolah & Upload Logo Resmi (langsung tayang di beranda).
   - Kelola Status Pendaftar PPDB (Diterima, Cadangan, Ditolak).
   - Ekspor data PPDB ke Spreadsheet CSV / Excel (1 klik).
   - Impor data dari file Spreadsheet CSV ke database MySQL.
   - CRUD Berita & Publikasi Kegiatan dengan upload foto.

---

## 🛠️ Cara Instalasi & Menjalankan di XAMPP / Laragon

### Langkah 1: Pindahkan Folder ke Server Lokal
- **XAMPP Windows**: Pindahkan seluruh isi folder ini ke `C:\xampp\htdocs\smk-yapek-gombong\`
- **Laragon Windows**: Pindahkan ke `C:\laragon\www\smk-yapek-gombong\`
- **Linux / Ubuntu**: Pindahkan ke `/var/www/html/smk-yapek-gombong/`

### Langkah 2: Buat & Import Database MySQL
1. Buka browser dan buka **phpMyAdmin** (`http://localhost/phpmyadmin/`).
2. Buat database baru dengan nama `smk_yapek_db`.
3. Klik tab **Import**, pilih berkas `database.sql` yang ada di dalam folder ini, lalu klik **Go** / **Kirim**.
4. Seluruh tabel (`identitas_sekolah`, `users_admin`, `berita`, `pendaftar_ppdb`, `jurusan`, `lowongan_bkk`) beserta data awal akan otomatis terpasang.

### Langkah 3: Konfigurasi Database (Jika Diperlukan)
Buka berkas `config.php`, sesuaikan parameter koneksi jika username/password MySQL Anda berbeda:
```php
define('DB_HOST', 'localhost');
define('DB_USER', 'root');
define('DB_PASS', ''); // kosongkan jika XAMPP default tanpa password
define('DB_NAME', 'smk_yapek_db');
define('BASE_URL', 'http://localhost/smk-yapek-gombong/');
```

### Langkah 4: Buka Website di Browser
- **Halaman Depan (Public)**: `http://localhost/smk-yapek-gombong/`
- **Halaman Formulir PPDB**: `http://localhost/smk-yapek-gombong/ppdb.php`
- **Halaman Login Admin CMS**: `http://localhost/smk-yapek-gombong/admin/login.php`

### 🔑 Akun Login Admin Bawaan
- **Username**: `admin`
- **Password**: `admin123`

---

## 📁 Struktur Berkas Proyek
```
smk-yapek-gombong/
├── config.php                  # Koneksi PDO MySQL & pengaturan global
├── database.sql                # Skema database & data sampel untuk phpMyAdmin
├── index.php                   # Halaman beranda utama
├── ppdb.php                    # Formulir PPDB & pelacak status siswa
├── jurusan.php                 # Informasi 4 program keahlian
├── bkk.php                     # Lowongan kerja & bursa kerja khusus
├── sia.php                     # Sistem informasi akademik
├── kontak.php                  # Kontak & pesan pengaduan
├── .htaccess                   # Konfigurasi Apache rewrite & keamanan
├── README.md                   # Panduan instalasi ini
├── uploads/                    # Folder penyimpanan file logo & gambar berita
└── admin/
    ├── index.php               # Dashboard CMS admin
    ├── login.php               # Form login admin aman
    ├── logout.php              # Logout sesi
    ├── identitas.php           # Pengaturan nama, visi, misi, dan upload logo
    ├── ppdb.php                # Kelola calon siswa & ekspor spreadsheet CSV
    ├── berita.php              # Kelola publikasi berita & upload foto
    └── spreadsheet-sync.php    # Sinkronisasi impor/ekspor data spreadsheet
```

---
Dibuat dengan dedikasi untuk memajukan pendidikan vokasi Indonesia di **SMK YAPEK GOMBONG, KEBUMEN**.
