/**
 * Kumpulan Berkas Source Code PHP Native & MySQL (Single Source of Truth dari /php-version/)
 * Lengkap dengan modul keamanan siber (security.php, CSRF, brute-force limiter, validasi upload, .htaccess).
 */

import phpConfig from '../../php-version/config.php?raw';
import phpSecurity from '../../php-version/security.php?raw';
import phpDatabaseSql from '../../php-version/database.sql?raw';
import phpIndex from '../../php-version/index.php?raw';
import phpPpdb from '../../php-version/ppdb.php?raw';
import phpSia from '../../php-version/sia.php?raw';
import phpJurusan from '../../php-version/jurusan.php?raw';
import phpBkk from '../../php-version/bkk.php?raw';
import phpKontak from '../../php-version/kontak.php?raw';
import phpAdminLogin from '../../php-version/admin/login.php?raw';
import phpAdminLogout from '../../php-version/admin/logout.php?raw';
import phpAdminIndex from '../../php-version/admin/index.php?raw';
import phpAdminIdentitas from '../../php-version/admin/identitas.php?raw';
import phpAdminBerita from '../../php-version/admin/berita.php?raw';
import phpAdminPpdb from '../../php-version/admin/ppdb.php?raw';
import phpAdminPresensi from '../../php-version/admin/presensi.php?raw';
import phpCronWa from '../../php-version/cron_wa_08.php?raw';
import phpHtaccess from '../../php-version/.htaccess?raw';
import phpStorageHtaccess from '../../php-version/storage/.htaccess?raw';

export interface PhpFileItem {
  path: string;
  name: string;
  category: 'core' | 'database' | 'frontend' | 'admin' | 'docs';
  description: string;
  content: string;
}

const README_CONTENT = `# PANDUAN INSTALASI & KEAMANAN - SMK YAPEK GOMBONG (PHP & MySQL)

## Langkah Cepat XAMPP / cPanel
1. Ekstrak file ZIP ini ke folder \`htdocs/smk-yapek-gombong/\`
2. Buka phpMyAdmin (\`http://localhost/phpmyadmin\`)
3. Buat database baru bernama \`smk_yapek_db\`
4. Impor berkas \`database.sql\` (30 tabel + 7 SQL Views + 3 Triggers rekap bulanan SIA, AI Wajah & WA 08.00 WIB)
5. Akses portal di browser:
   - Website Publik: \`http://localhost/smk-yapek-gombong/\`
   - SIA Presensi Kamera & Rekap Bulanan: \`http://localhost/smk-yapek-gombong/sia.php\`
   - Panel Admin CMS (PPDB, Presensi Per Kelas/Siswa, Berita): \`http://localhost/smk-yapek-gombong/admin/login.php\`

## Perlindungan Keamanan Siber yang Sudah Aktif
- **Modul \`security.php\`**: Header keamanan HTTP, sesi cookie \`HttpOnly\` + \`SameSite=Lax\`, dan auto-logout idle 30 menit.
- **Anti Brute-Force & Bot**: Kunci sementara 15 menit setelah 5 kali gagal login + honeypot anti-spam pada formulir login & PPDB.
- **Proteksi CSRF**: Semua formulir POST (login, identitas, berita, hapus artikel, ubah status PPDB) wajib memverifikasi token CSRF acak.
- **Proteksi Upload Media**: Validasi ekstensi, deteksi MIME asli (\`finfo_file\`), blokir ekstensi ganda (\`.php.jpg\`), batas ukuran 2 MB, dan pemindaian tag skrip.
- **Keamanan Ekspor CSV**: Menetralkan karakter awal formula spreadsheet (\`=\`, \`+\`, \`-\`, \`@\`).
- **Proteksi Apache (\`.htaccess\`)**: Blokir akses langsung ke \`config.php\`, \`security.php\`, \`database.sql\`, folder \`storage/\`, dan blokir eksekusi skrip di \`uploads/\`.
- **Log Keamanan**: Aktivitas login gagal, blokir CSRF, dan unggahan mencurigakan dicatat di \`storage/security.log\`.

## Checklist Sebelum Dipublikasikan ke Server Online
1. Atur \`APP_ENV=production\` dan gunakan password database kuat melalui Environment Variable (\`DB_HOST\`, \`DB_USER\`, \`DB_PASS\`, \`DB_NAME\`).
2. Ganti kata sandi bawaan di tabel \`users_admin\` menggunakan hash \`password_hash('password_baru', PASSWORD_DEFAULT)\`.
3. Aktifkan SSL/HTTPS di hosting/cPanel Anda agar cookie sesi selalu terenkripsi.
4. Periksa berkas \`storage/security.log\` secara berkala dan lakukan backup database rutin.
`;

export const PHP_PROJECT_FILES: PhpFileItem[] = [
  {
    path: 'config.php',
    name: 'config.php',
    category: 'core',
    description: 'Konfigurasi PDO & MySQLi, mode lingkungan, sesi aman & pemuat security.php',
    content: phpConfig,
  },
  {
    path: 'security.php',
    name: 'security.php',
    category: 'core',
    description: 'Modul keamanan siber: headers, CSRF, brute-force limiter, validasi upload, anti-CSV injection & log',
    content: phpSecurity,
  },
  {
    path: 'database.sql',
    name: 'database.sql',
    category: 'database',
    description: 'Skema lengkap 30 tabel MySQL, 7 SQL Views, 3 Triggers rekap bulanan SIA, foto AI wajah & notifikasi WA 08.00 WIB',
    content: phpDatabaseSql,
  },
  {
    path: 'index.php',
    name: 'index.php',
    category: 'frontend',
    description: 'Halaman Beranda Utama lengkap dengan profil sekolah, berita, dan jurusan',
    content: phpIndex,
  },
  {
    path: 'ppdb.php',
    name: 'ppdb.php',
    category: 'frontend',
    description: 'Formulir pendaftaran PPDB dengan proteksi CSRF, honeypot anti-bot & rate limit',
    content: phpPpdb,
  },
  {
    path: 'sia.php',
    name: 'sia.php',
    category: 'frontend',
    description: 'Portal SIA Siswa dengan presensi kamera, simpan ke uploads/presensi/, rekap otomatis bulanan & ekspor CSV',
    content: phpSia,
  },
  {
    path: 'jurusan.php',
    name: 'jurusan.php',
    category: 'frontend',
    description: 'Halaman daftar Program Keahlian & kompetensi kejuruan SMK YAPEK Gombong',
    content: phpJurusan,
  },
  {
    path: 'bkk.php',
    name: 'bkk.php',
    category: 'frontend',
    description: 'Halaman Bursa Kerja Khusus (BKK) dan informasi lowongan alumni',
    content: phpBkk,
  },
  {
    path: 'kontak.php',
    name: 'kontak.php',
    category: 'frontend',
    description: 'Halaman informasi kontak, alamat, jam layanan & lokasi sekolah',
    content: phpKontak,
  },
  {
    path: 'admin/login.php',
    name: 'admin/login.php',
    category: 'admin',
    description: 'Login admin aman dengan password_verify, CSRF, lockout 15 menit & session regeneration',
    content: phpAdminLogin,
  },
  {
    path: 'admin/logout.php',
    name: 'admin/logout.php',
    category: 'admin',
    description: 'Penghancuran sesi & cookie aman disertai pencatatan log logout',
    content: phpAdminLogout,
  },
  {
    path: 'admin/index.php',
    name: 'admin/index.php',
    category: 'admin',
    description: 'Dashboard CMS Admin menampilkan statistik pendaftar, berita, dan quick links',
    content: phpAdminIndex,
  },
  {
    path: 'admin/identitas.php',
    name: 'admin/identitas.php',
    category: 'admin',
    description: 'Identitas & logo sekolah dengan CSRF, validasi MIME upload & sanitasi URL aman',
    content: phpAdminIdentitas,
  },
  {
    path: 'admin/berita.php',
    name: 'admin/berita.php',
    category: 'admin',
    description: 'Kelola berita dengan hapus via POST + CSRF, validasi gambar & sanitasi teks',
    content: phpAdminBerita,
  },
  {
    path: 'admin/ppdb.php',
    name: 'admin/ppdb.php',
    category: 'admin',
    description: 'Rekap PPDB dengan aksi Verifikasi, Edit, Hapus, cetak/PDF & ekspor Excel (.xls) berborder rapi',
    content: phpAdminPpdb,
  },
  {
    path: 'admin/presensi.php',
    name: 'admin/presensi.php',
    category: 'admin',
    description: 'Rekap presensi backend per kelas/siswa dengan import CSV siswa, naik kelas, hapus siswa, foto AI wajah & notifikasi WA 08.00 WIB',
    content: phpAdminPresensi,
  },
  {
    path: 'cron_wa_08.php',
    name: 'cron_wa_08.php',
    category: 'core',
    description: 'Skrip Cron Job otomatis pukul 08.00 WIB untuk mengirim notifikasi kehadiran WA ke orang tua',
    content: phpCronWa,
  },
  {
    path: '.htaccess',
    name: '.htaccess',
    category: 'docs',
    description: 'Konfigurasi keamanan Apache: security headers, blokir file sensitif & pola eksploitasi',
    content: phpHtaccess,
  },
  {
    path: 'storage/.htaccess',
    name: 'storage/.htaccess',
    category: 'docs',
    description: 'Proteksi penuh folder storage/security.log & rate-limit dari akses browser',
    content: phpStorageHtaccess,
  },
  {
    path: 'README.md',
    name: 'README.md',
    category: 'docs',
    description: 'Panduan instalasi XAMPP/cPanel dan checklist keamanan siber sebelum rilis',
    content: README_CONTENT,
  },
];
