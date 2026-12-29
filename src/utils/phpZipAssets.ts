import type JSZip from 'jszip';
import logoEmblemSvg from '../../public/logo-emblem.svg?raw';
import logoLightSvg from '../../public/logo-light.svg?raw';
import logoDarkSvg from '../../public/logo-dark.svg?raw';
import {
  ActivityGalleryItem,
  AdminUser,
  AlumniTestimonial,
  HeadmasterProfile,
  NewsItem,
  SchoolIdentity,
} from '../types';
import {
  buildParentPhoneTemplateCsv,
  buildStudentTemplateCsv,
  computeMonthlyRecaps,
  loadAllAttendanceRecords,
  loadPromotionHistory,
  loadStudentRoster,
  loadWaLogs,
  loadWaSettings,
} from '../data/attendanceData';
import { RAW_MYSQL_XAMPP_SQL } from '../db/mysqlData';

export interface MediaSourceState {
  schoolInfo: SchoolIdentity;
  headmaster: HeadmasterProfile;
  newsList: NewsItem[];
  galleryItems: ActivityGalleryItem[];
  testimonials: AlumniTestimonial[];
  adminUsers: AdminUser[];
}

export type BundledAssetKind =
  | 'logo'
  | 'icon'
  | 'ornament'
  | 'upload'
  | 'attachment'
  | 'data'
  | 'external'
  | 'security';

export interface BundledAssetItem {
  path: string;
  name: string;
  kind: BundledAssetKind;
  description: string;
  sourceLabel: string;
  mimeType: string;
  previewUrl?: string;
  textContent?: string;
  dataUrl?: string;
  remoteUrl?: string;
  rasterize?: { svg: string; width: number; height: number };
}

export interface ZipAssetStats {
  logosAndIcons: number;
  ornaments: number;
  uploadedFiles: number;
  attachments: number;
  dataFiles: number;
  externalFetched: number;
  externalSkipped: number;
}

const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
  'image/x-icon': 'ico',
  'image/vnd.microsoft.icon': 'ico',
  'application/pdf': 'pdf',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.ms-excel': 'xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'application/vnd.ms-powerpoint': 'pptx',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'text/plain': 'txt',
};

const UPLOADS_HTACCESS = `# Keamanan Folder Uploads - SMK YAPEK Gombong
# Mencegah eksekusi skrip PHP atau file berbahaya di dalam folder media upload
Options -Indexes

<FilesMatch "\\.(php|php5|php7|php8|phtml|phar|cgi|pl|py|sh|exe)$">
    Require all denied
</FilesMatch>

<IfModule mod_headers.c>
    Header set X-Content-Type-Options "nosniff"
</IfModule>
`;

const SITE_WEBMANIFEST = JSON.stringify(
  {
    name: 'SMK YAPEK Gombong',
    short_name: 'SMK YAGO',
    description: 'Portal Resmi & Sistem Informasi Akademik SMK YAPEK Gombong',
    start_url: './index.php',
    display: 'standalone',
    background_color: '#0F4374',
    theme_color: '#0F4374',
    icons: [
      { src: 'assets/icons/icon-192x192.png', sizes: '192x192', type: 'image/png' },
      { src: 'assets/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
      { src: 'assets/icons/favicon.svg', sizes: 'any', type: 'image/svg+xml' },
    ],
  },
  null,
  2
);

const buildMajorIconSvg = (bgColor: string, label: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
  <rect x="4" y="4" width="120" height="120" rx="28" fill="${bgColor}" />
  <rect x="12" y="12" width="104" height="104" rx="22" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="3" />
  <text x="64" y="72" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="${label.length > 3 ? 28 : 34}" font-weight="800" fill="#FFFFFF" letter-spacing="1">${label}</text>
</svg>`;

const ORNAMENT_BATIK_PATTERN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
  <defs>
    <pattern id="kawung" width="60" height="60" patternUnits="userSpaceOnUse">
      <rect width="60" height="60" fill="#0F4374" />
      <g fill="none" stroke="#F59E0B" stroke-opacity="0.28" stroke-width="1.4">
        <ellipse cx="30" cy="14" rx="10" ry="14" />
        <ellipse cx="30" cy="46" rx="10" ry="14" />
        <ellipse cx="14" cy="30" rx="14" ry="10" />
        <ellipse cx="46" cy="30" rx="14" ry="10" />
        <circle cx="30" cy="30" r="3" fill="#F59E0B" fill-opacity="0.45" />
      </g>
      <circle cx="0" cy="0" r="2.2" fill="#FFFFFF" fill-opacity="0.25" />
      <circle cx="60" cy="0" r="2.2" fill="#FFFFFF" fill-opacity="0.25" />
      <circle cx="0" cy="60" r="2.2" fill="#FFFFFF" fill-opacity="0.25" />
      <circle cx="60" cy="60" r="2.2" fill="#FFFFFF" fill-opacity="0.25" />
    </pattern>
  </defs>
  <rect width="120" height="120" fill="url(#kawung)" />
</svg>`;

const ORNAMENT_HERO_WAVE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 160" width="1440" height="160" preserveAspectRatio="none">
  <path d="M0,64 C240,144 480,0 720,64 C960,128 1200,16 1440,72 L1440,160 L0,160 Z" fill="#F59E0B" fill-opacity="0.22" />
  <path d="M0,96 C300,24 540,152 840,88 C1140,24 1300,120 1440,92 L1440,160 L0,160 Z" fill="#0F4374" fill-opacity="0.65" />
  <path d="M0,120 C360,72 720,160 1080,108 C1260,82 1360,116 1440,120 L1440,160 L0,160 Z" fill="#FFFFFF" />
</svg>`;

const ORNAMENT_CARD_CORNER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
  <path d="M6,6 L114,6 L114,14 L14,14 L14,114 L6,114 Z" fill="#0F4374" />
  <path d="M22,22 L92,22 L92,27 L27,27 L27,92 L22,92 Z" fill="#F59E0B" />
  <polygon points="36,36 52,36 36,52" fill="#0F4374" fill-opacity="0.8" />
  <circle cx="44" cy="44" r="3" fill="#F59E0B" />
</svg>`;

const ORNAMENT_REPORT_BORDER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1120" width="800" height="1120">
  <rect x="20" y="20" width="760" height="1080" fill="none" stroke="#0F4374" stroke-width="6" rx="8" />
  <rect x="34" y="34" width="732" height="1052" fill="none" stroke="#F59E0B" stroke-width="2" rx="4" />
  <g fill="#0F4374">
    <rect x="16" y="16" width="36" height="8" rx="2" />
    <rect x="16" y="16" width="8" height="36" rx="2" />
    <rect x="748" y="16" width="36" height="8" rx="2" />
    <rect x="776" y="16" width="8" height="36" rx="2" />
    <rect x="16" y="1096" width="36" height="8" rx="2" />
    <rect x="16" y="1068" width="8" height="36" rx="2" />
    <rect x="748" y="1096" width="36" height="8" rx="2" />
    <rect x="776" y="1068" width="8" height="36" rx="2" />
  </g>
  <g fill="#F59E0B">
    <polygon points="400,26 410,34 400,42 390,34" />
    <polygon points="400,1078 410,1086 400,1094 390,1086" />
  </g>
</svg>`;

const ORNAMENT_DIVIDER_GOLD_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 36" width="640" height="36">
  <line x1="20" y1="18" x2="278" y2="18" stroke="#0F4374" stroke-width="2" stroke-opacity="0.35" />
  <line x1="362" y1="18" x2="620" y2="18" stroke="#0F4374" stroke-width="2" stroke-opacity="0.35" />
  <line x1="120" y1="18" x2="278" y2="18" stroke="#F59E0B" stroke-width="2.5" />
  <line x1="362" y1="18" x2="520" y2="18" stroke="#F59E0B" stroke-width="2.5" />
  <polygon points="320,4 334,18 320,32 306,18" fill="#0F4374" />
  <polygon points="320,10 328,18 320,26 312,18" fill="#F59E0B" />
  <circle cx="292" cy="18" r="3" fill="#F59E0B" />
  <circle cx="348" cy="18" r="3" fill="#F59E0B" />
</svg>`;

const ORNAMENT_SCHOOL_SEAL_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240">
  <circle cx="120" cy="120" r="108" fill="none" stroke="#0F4374" stroke-width="4" />
  <circle cx="120" cy="120" r="98" fill="none" stroke="#F59E0B" stroke-width="2" stroke-dasharray="6 4" />
  <circle cx="120" cy="120" r="70" fill="none" stroke="#0F4374" stroke-width="2" />
  <text x="120" y="54" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="13" font-weight="800" fill="#0F4374" letter-spacing="2">SMK YAPEK GOMBONG</text>
  <text x="120" y="196" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="12" font-weight="700" fill="#0F4374" letter-spacing="2">TERAKREDITASI A</text>
  <polygon points="120,86 128,108 152,108 132,122 140,144 120,130 100,144 108,122 88,108 112,108" fill="#F59E0B" stroke="#0F4374" stroke-width="1.5" />
  <text x="120" y="162" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="10" font-weight="700" fill="#0F4374" letter-spacing="1.2">KEBUMEN • JATENG</text>
</svg>`;

const README_STRUKTUR_ASET = `REKAP STRUKTUR ASET, ORNAMEN, DATA & MEDIA - SMK YAPEK GOMBONG
==============================================================

1. assets/images/
   Logo resmi sekolah dalam format SVG (emblem, terang, gelap) dan PNG 256x256.

2. assets/icons/
   Favicon SVG/PNG, ikon PWA/iOS (180x180, 192x192), site.webmanifest,
   serta 6 ikon lencana Program Keahlian (TKJ, AKL, OTKP, BDP, TKKR, TKR).

3. assets/ornaments/
   Ornamen vektor SVG siap pakai untuk desain web, kartu, sertifikat & cetak laporan:
   - ornament-batik-pattern.svg : Motif geometris kawung latar header/banner
   - ornament-hero-wave.svg     : Transisi gelombang hero section
   - ornament-card-corner.svg   : Ornamen sudut kartu & piagam
   - ornament-report-border.svg : Bingkai cetak laporan / sertifikat A4
   - ornament-divider-gold.svg  : Garis pemisah judul bernuansa emas
   - ornament-school-seal.svg   : Stempel / segel vektor resmi sekolah

4. uploads/
   Seluruh file unggahan & media (dilengkapi .htaccess keamanan & MANIFEST_MEDIA.json):
   - uploads/logo/      : Logo kustom hasil upload admin
   - uploads/profil/    : Foto kepala sekolah
   - uploads/berita/    : Gambar sampul & konten artikel berita
   - uploads/galeri/    : Dokumentasi foto kegiatan sekolah
   - uploads/lampiran/  : Berkas lampiran pengumuman/berita
   - uploads/testimoni/ : Foto alumni
   - uploads/admin/     : Foto profil akun admin
   - uploads/wajah/     : Foto referensi wajah AI siswa (NIS)
   - uploads/presensi/  : Snapshot tangkapan kamera presensi AI

5. data/
   Ekspor data terstruktur, skema database, dan template impor CSV:
   - database_mysql_xampp.sql        : Skema 30 tabel MySQL lengkap untuk XAMPP/phpMyAdmin
   - siswa_dan_presensi.json         : Roster siswa, log presensi, rekap bulanan, riwayat naik kelas & log WA
   - portal_data_lengkap.json        : Data identitas sekolah, berita, galeri, testimoni & metadata admin (tanpa kata sandi)
   - template_import_siswa.csv       : Template impor data siswa (6 kolom termasuk No HP Ortu 62...)
   - template_import_no_wa_ortu_62.csv : Template impor khusus No HP WA orang tua berawalan 62
   - README_STRUKTUR_ASET.txt        : Dokumen indeks ini
`;

const sanitizeUrlForJson = (val: string | null | undefined, fileRef?: string): string | null => {
  if (!val) return fileRef ?? null;
  if (val.startsWith('data:')) {
    return fileRef ? fileRef : '[base64-disertakan-di-folder-uploads]';
  }
  return val;
};

const sanitizeFileName = (raw: string, fallback: string): string => {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  return cleaned || fallback;
};

const getExtFromMimeOrUrl = (mimeType?: string, url?: string, fallback = 'jpg'): string => {
  if (mimeType) {
    const cleanMime = mimeType.split(';')[0].trim().toLowerCase();
    if (MIME_TO_EXT[cleanMime]) return MIME_TO_EXT[cleanMime];
  }
  if (url) {
    const cleanUrl = url.split('?')[0].split('#')[0];
    const match = cleanUrl.match(/\.([a-zA-Z0-9]{2,5})$/);
    if (match) return match[1].toLowerCase();
  }
  return fallback;
};

const isDataUrl = (val?: string): val is string =>
  typeof val === 'string' && val.startsWith('data:');

const isRemoteHttpUrl = (val?: string): val is string =>
  typeof val === 'string' && /^https?:\/\//i.test(val);

export const parseDataUrl = (
  dataUrl: string
): { mimeType: string; base64: string; ext: string } | null => {
  const match = dataUrl.match(/^data:([^;,]+)?(?:;charset=[^;,]+)?(;base64)?,(.*)$/s);
  if (!match) return null;
  const mimeType = (match[1] || 'application/octet-stream').toLowerCase();
  const isBase64 = Boolean(match[2]);
  const rawPayload = match[3] || '';
  let base64: string;
  if (isBase64) {
    base64 = rawPayload.replace(/\s+/g, '');
  } else {
    const bytes = new TextEncoder().encode(decodeURIComponent(rawPayload));
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    base64 = btoa(binary);
  }
  return {
    mimeType,
    base64,
    ext: getExtFromMimeOrUrl(mimeType, undefined, 'bin'),
  };
};

const svgToDataUrl = (svg: string): string =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

export const rasterizeSvgToPngBlob = (
  svgContent: string,
  width: number,
  height: number
): Promise<Blob | null> => {
  return new Promise((resolve) => {
    try {
      const img = new Image();
      const svgBlob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
      const objectUrl = URL.createObjectURL(svgBlob);

      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            URL.revokeObjectURL(objectUrl);
            resolve(null);
            return;
          }
          // Preserve emblem aspect ratio cleanly centered
          const scale = Math.min(width / img.naturalWidth, height / img.naturalHeight);
          const drawW = (img.naturalWidth || width) * (Number.isFinite(scale) ? scale : 1);
          const drawH = (img.naturalHeight || height) * (Number.isFinite(scale) ? scale : 1);
          const offsetX = (width - drawW) / 2;
          const offsetY = (height - drawH) / 2;
          ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
          canvas.toBlob(
            (blob) => {
              URL.revokeObjectURL(objectUrl);
              resolve(blob);
            },
            'image/png',
            1.0
          );
        } catch {
          URL.revokeObjectURL(objectUrl);
          resolve(null);
        }
      };

      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        resolve(null);
      };

      img.src = objectUrl;
    } catch {
      resolve(null);
    }
  });
};

const fetchRemoteBlobWithTimeout = async (
  url: string,
  timeoutMs = 4500
): Promise<{ blob: Blob; ext: string } | null> => {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { mode: 'cors', signal: controller.signal });
    if (!res.ok) return null;
    const blob = await res.blob();
    if (!blob || blob.size === 0) return null;
    const ext = getExtFromMimeOrUrl(blob.type, url, 'jpg');
    return { blob, ext };
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
};

/**
 * Kumpulkan seluruh file logo, ikon, gambar upload, lampiran dokumen,
 * dan referensi media eksternal dari state aplikasi saat ini.
 */
export function collectBundledAssets(state: MediaSourceState): BundledAssetItem[] {
  const items: BundledAssetItem[] = [];
  const seenPaths = new Set<string>();

  const pushUnique = (item: BundledAssetItem) => {
    if (seenPaths.has(item.path)) return;
    seenPaths.add(item.path);
    items.push(item);
  };

  // 1. Logo & Ikon Bawaan Sekolah (SVG + PNG hasil render otomatis)
  const emblemPreview = svgToDataUrl(logoEmblemSvg);
  pushUnique({
    path: 'assets/images/logo-emblem.svg',
    name: 'logo-emblem.svg',
    kind: 'logo',
    description: 'Logo lambang (emblem) resmi SMK YAPEK Gombong format vektor SVG',
    sourceLabel: 'Aset Bawaan',
    mimeType: 'image/svg+xml',
    previewUrl: emblemPreview,
    textContent: logoEmblemSvg,
  });
  pushUnique({
    path: 'assets/images/logo-light.svg',
    name: 'logo-light.svg',
    kind: 'logo',
    description: 'Logo lengkap SMK YAPEK Gombong untuk latar terang (header/cetak)',
    sourceLabel: 'Aset Bawaan',
    mimeType: 'image/svg+xml',
    previewUrl: svgToDataUrl(logoLightSvg),
    textContent: logoLightSvg,
  });
  pushUnique({
    path: 'assets/images/logo-dark.svg',
    name: 'logo-dark.svg',
    kind: 'logo',
    description: 'Logo lengkap SMK YAPEK Gombong untuk latar gelap (footer/dark mode)',
    sourceLabel: 'Aset Bawaan',
    mimeType: 'image/svg+xml',
    previewUrl: svgToDataUrl(logoDarkSvg),
    textContent: logoDarkSvg,
  });
  pushUnique({
    path: 'assets/images/logo.png',
    name: 'logo.png',
    kind: 'logo',
    description: 'Logo utama PNG 256×256 (dipakai otomatis oleh config.php & index.php)',
    sourceLabel: 'Generate Otomatis dari SVG',
    mimeType: 'image/png',
    previewUrl: emblemPreview,
    rasterize: { svg: logoEmblemSvg, width: 256, height: 256 },
  });

  // 2. Favicon & App Icons
  pushUnique({
    path: 'assets/icons/favicon.svg',
    name: 'favicon.svg',
    kind: 'icon',
    description: 'Favicon vektor SVG untuk tab browser',
    sourceLabel: 'Aset Bawaan',
    mimeType: 'image/svg+xml',
    previewUrl: emblemPreview,
    textContent: logoEmblemSvg,
  });
  pushUnique({
    path: 'assets/icons/favicon-32x32.png',
    name: 'favicon-32x32.png',
    kind: 'icon',
    description: 'Favicon PNG 32×32 untuk kompatibilitas semua browser',
    sourceLabel: 'Generate Otomatis',
    mimeType: 'image/png',
    previewUrl: emblemPreview,
    rasterize: { svg: logoEmblemSvg, width: 32, height: 32 },
  });
  pushUnique({
    path: 'assets/icons/apple-touch-icon.png',
    name: 'apple-touch-icon.png',
    kind: 'icon',
    description: 'Ikon bookmark/layar utama perangkat iOS 180×180',
    sourceLabel: 'Generate Otomatis',
    mimeType: 'image/png',
    previewUrl: emblemPreview,
    rasterize: { svg: logoEmblemSvg, width: 180, height: 180 },
  });
  pushUnique({
    path: 'assets/icons/icon-192x192.png',
    name: 'icon-192x192.png',
    kind: 'icon',
    description: 'Ikon aplikasi Android/PWA 192×192',
    sourceLabel: 'Generate Otomatis',
    mimeType: 'image/png',
    previewUrl: emblemPreview,
    rasterize: { svg: logoEmblemSvg, width: 192, height: 192 },
  });
  pushUnique({
    path: 'assets/icons/site.webmanifest',
    name: 'site.webmanifest',
    kind: 'icon',
    description: 'Manifest ikon & identitas PWA portal sekolah',
    sourceLabel: 'Aset Bawaan',
    mimeType: 'application/manifest+json',
    textContent: SITE_WEBMANIFEST,
  });

  // 3. Ikon 6 Program Keahlian (SVG)
  const majorIcons = [
    { file: 'icon-tkj.svg', color: '#0284c7', label: 'TKJ', name: 'Teknik Komputer & Jaringan' },
    { file: 'icon-akl.svg', color: '#059669', label: 'AKL', name: 'Akuntansi & Keuangan Lembaga' },
    { file: 'icon-otkp.svg', color: '#d97706', label: 'OTKP', name: 'Manajemen Perkantoran' },
    { file: 'icon-bdp.svg', color: '#ea580c', label: 'BDP', name: 'Pemasaran & Bisnis Digital' },
    { file: 'icon-tkkr.svg', color: '#e11d48', label: 'TKKR', name: 'Tata Kecantikan Kulit & Rambut' },
    { file: 'icon-tkr.svg', color: '#4f46e5', label: 'TKR', name: 'Teknik Kendaraan Ringan' },
  ];
  majorIcons.forEach((mi) => {
    const svg = buildMajorIconSvg(mi.color, mi.label);
    pushUnique({
      path: `assets/icons/${mi.file}`,
      name: mi.file,
      kind: 'icon',
      description: `Ikon lencana jurusan ${mi.name}`,
      sourceLabel: 'Ikon Jurusan',
      mimeType: 'image/svg+xml',
      previewUrl: svgToDataUrl(svg),
      textContent: svg,
    });
  });

  // 3b. Ornamen Grafis SVG siap pakai (Header, Banner, Kartu, Bingkai Cetak, Segel)
  const ornaments = [
    {
      file: 'ornament-batik-pattern.svg',
      svg: ORNAMENT_BATIK_PATTERN_SVG,
      description: 'Motif pola kawung geometris navy-emas untuk latar header & kartu',
    },
    {
      file: 'ornament-hero-wave.svg',
      svg: ORNAMENT_HERO_WAVE_SVG,
      description: 'Ornamen gelombang berlapis untuk pemisah hero section',
    },
    {
      file: 'ornament-card-corner.svg',
      svg: ORNAMENT_CARD_CORNER_SVG,
      description: 'Ornamen sudut kartu, sertifikat & pengumuman resmi',
    },
    {
      file: 'ornament-report-border.svg',
      svg: ORNAMENT_REPORT_BORDER_SVG,
      description: 'Bingkai dekoratif A4 untuk cetak laporan, SK & kwitansi PPDB',
    },
    {
      file: 'ornament-divider-gold.svg',
      svg: ORNAMENT_DIVIDER_GOLD_SVG,
      description: 'Garis pemisah judul bernuansa emas & biru navy',
    },
    {
      file: 'ornament-school-seal.svg',
      svg: ORNAMENT_SCHOOL_SEAL_SVG,
      description: 'Segel / watermark vektor resmi SMK YAPEK Gombong',
    },
  ];
  ornaments.forEach((orn) => {
    pushUnique({
      path: `assets/ornaments/${orn.file}`,
      name: orn.file,
      kind: 'ornament',
      description: orn.description,
      sourceLabel: 'Ornamen Desain',
      mimeType: 'image/svg+xml',
      previewUrl: svgToDataUrl(orn.svg),
      textContent: orn.svg,
    });
  });

  // 4. Keamanan folder uploads/.htaccess
  pushUnique({
    path: 'uploads/.htaccess',
    name: '.htaccess',
    kind: 'security',
    description: 'Proteksi folder uploads agar file skrip berbahaya tidak bisa dieksekusi',
    sourceLabel: 'Keamanan Server',
    mimeType: 'text/plain',
    textContent: UPLOADS_HTACCESS,
  });

  // Helper untuk mengklasifikasikan file upload (data URL) vs URL eksternal
  const registerMedia = (
    rawUrl: string | undefined,
    targetFolder: string,
    baseName: string,
    kind: BundledAssetKind,
    description: string,
    sourceLabel: string
  ) => {
    if (!rawUrl || rawUrl === '#' || rawUrl.startsWith('/logo-')) return;

    if (isDataUrl(rawUrl)) {
      const parsed = parseDataUrl(rawUrl);
      if (!parsed) return;
      const safeName = sanitizeFileName(baseName, 'media');
      const fileName = safeName.includes('.') ? safeName : `${safeName}.${parsed.ext}`;
      pushUnique({
        path: `${targetFolder}/${fileName}`,
        name: fileName,
        kind,
        description,
        sourceLabel,
        mimeType: parsed.mimeType,
        previewUrl: parsed.mimeType.startsWith('image/') ? rawUrl : undefined,
        dataUrl: rawUrl,
      });
    } else if (isRemoteHttpUrl(rawUrl)) {
      const ext = getExtFromMimeOrUrl(undefined, rawUrl, 'jpg');
      const safeName = sanitizeFileName(baseName, 'image');
      const fileName = safeName.includes('.') ? safeName : `${safeName}.${ext}`;
      pushUnique({
        path: `${targetFolder}/${fileName}`,
        name: fileName,
        kind: 'external',
        description: `${description} (URL eksternal)`,
        sourceLabel,
        mimeType: `image/${ext === 'jpg' ? 'jpeg' : ext}`,
        previewUrl: rawUrl,
        remoteUrl: rawUrl,
      });
    }
  };

  // 5. Logo Sekolah hasil upload admin
  registerMedia(
    state.schoolInfo?.logo,
    'uploads/logo',
    'logo-sekolah-custom',
    'upload',
    'Logo sekolah hasil unggahan Admin Identitas',
    'Identitas Sekolah'
  );

  // 6. Foto Profil Kepala Sekolah
  registerMedia(
    state.headmaster?.avatar,
    'uploads/profil',
    'kepala-sekolah',
    'upload',
    `Foto profil ${state.headmaster?.name || 'Kepala Sekolah'}`,
    'Profil Kepsek'
  );

  // 7. Media & Lampiran Berita
  state.newsList.forEach((news) => {
    registerMedia(
      news.image,
      'uploads/berita',
      `berita-${news.id}`,
      'upload',
      `Gambar sampul berita: ${news.title}`,
      'Berita Sekolah'
    );

    news.contentImages?.forEach((img, idx) => {
      registerMedia(
        img.url,
        'uploads/berita',
        `konten-${news.id}-${idx + 1}`,
        'upload',
        img.caption || `Foto konten berita ${news.title}`,
        'Foto Berita'
      );
    });

    news.attachments?.forEach((att) => {
      if (att.url && att.url !== '#') {
        registerMedia(
          att.url,
          'uploads/lampiran',
          att.name || `lampiran-${att.id}.${att.fileType}`,
          'attachment',
          `Lampiran berita: ${att.name} (${att.fileSize})`,
          'Lampiran Berita'
        );
      }
    });
  });

  // 8. Foto Galeri Kegiatan Sekolah
  state.galleryItems.forEach((gal) => {
    registerMedia(
      gal.image,
      'uploads/galeri',
      `galeri-${gal.id}`,
      'upload',
      `Dokumentasi galeri: ${gal.title}`,
      'Galeri Kegiatan'
    );
  });

  // 9. Avatar Testimoni Alumni
  state.testimonials.forEach((testi) => {
    registerMedia(
      testi.avatar,
      'uploads/testimoni',
      `alumni-${testi.id}`,
      'upload',
      `Foto alumni: ${testi.name}`,
      'Testimoni Alumni'
    );
  });

  // 10. Avatar Akun Admin
  state.adminUsers.forEach((adm) => {
    registerMedia(
      adm.avatar,
      'uploads/admin',
      `admin-${adm.id}`,
      'upload',
      `Foto profil admin: ${adm.name}`,
      'Akun Admin'
    );
  });

  // 11. Foto Referensi Wajah AI Siswa & Snapshot Kamera Presensi (dari localStorage SIA)
  const studentRoster = loadStudentRoster();
  const attendanceRecords = loadAllAttendanceRecords();
  const promotionHistory = loadPromotionHistory();
  const monthlyRecaps = computeMonthlyRecaps(attendanceRecords);
  const waSettings = loadWaSettings();
  const waLogs = loadWaLogs();

  const studentFaceRefs = new Map<string, string>();
  studentRoster.forEach((stu) => {
    if (stu.facePhotoUrl) {
      const safeNis = sanitizeFileName(stu.nis || stu.id, 'siswa');
      const ext = isDataUrl(stu.facePhotoUrl)
        ? parseDataUrl(stu.facePhotoUrl)?.ext || 'jpg'
        : getExtFromMimeOrUrl(undefined, stu.facePhotoUrl, 'jpg');
      const expectedPath = `uploads/wajah/wajah-${safeNis}.${ext}`;
      studentFaceRefs.set(stu.id, expectedPath);
      registerMedia(
        stu.facePhotoUrl,
        'uploads/wajah',
        `wajah-${safeNis}`,
        'upload',
        `Foto referensi wajah AI: ${stu.fullName} (${stu.nis})`,
        'Wajah AI SIA'
      );
    }
  });

  const attendanceSnapshotRefs = new Map<string, string>();
  attendanceRecords.forEach((rec) => {
    if (rec.snapshotDataUrl) {
      const safeId = sanitizeFileName(rec.id, 'presensi');
      const ext = isDataUrl(rec.snapshotDataUrl)
        ? parseDataUrl(rec.snapshotDataUrl)?.ext || 'jpg'
        : getExtFromMimeOrUrl(undefined, rec.snapshotDataUrl, 'jpg');
      const expectedPath = `uploads/presensi/presensi-${safeId}.${ext}`;
      attendanceSnapshotRefs.set(rec.id, expectedPath);
      registerMedia(
        rec.snapshotDataUrl,
        'uploads/presensi',
        `presensi-${safeId}`,
        'upload',
        `Snapshot presensi kamera ${rec.attendanceDate} (${rec.status})`,
        'Kamera Presensi SIA'
      );
    }
  });

  // 12. Paket Data Terstruktur, Template CSV & Skema SQL (folder data/)
  const siaJsonPayload = JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      summary: {
        totalStudents: studentRoster.length,
        totalAttendanceRecords: attendanceRecords.length,
        totalMonthlyRecaps: monthlyRecaps.length,
        totalPromotionLogs: promotionHistory.length,
        totalWaLogs: waLogs.length,
        enrolledFacePhotos: studentFaceRefs.size,
      },
      students: studentRoster.map((stu) => ({
        ...stu,
        facePhotoUrl: sanitizeUrlForJson(stu.facePhotoUrl, studentFaceRefs.get(stu.id)),
      })),
      attendanceRecords: attendanceRecords.map((rec) => ({
        ...rec,
        snapshotDataUrl: sanitizeUrlForJson(
          rec.snapshotDataUrl,
          attendanceSnapshotRefs.get(rec.id)
        ),
      })),
      monthlyRecaps,
      promotionHistory,
      waNotificationSettings: waSettings,
      waNotificationLogs: waLogs,
    },
    null,
    2
  );

  // Pastikan data sensitif (kata sandi/token admin) TIDAK pernah ikut diekspor ke JSON
  const sanitizedAdmins = state.adminUsers.map((adm) => ({
    id: adm.id,
    name: adm.name,
    email: adm.email,
    role: adm.role,
    department: adm.department ?? null,
    phone: adm.phone ?? null,
    status: adm.status ?? 'active',
    permissions: adm.permissions ?? [],
    lastLogin: adm.lastLogin ?? null,
    createdAt: adm.createdAt ?? null,
    avatar: sanitizeUrlForJson(adm.avatar, `uploads/admin/admin-${sanitizeFileName(adm.id, 'adm')}`),
  }));

  const portalJsonPayload = JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      schoolInfo: {
        ...state.schoolInfo,
        logo: sanitizeUrlForJson(state.schoolInfo?.logo, 'uploads/logo/logo-sekolah-custom'),
      },
      headmaster: {
        ...state.headmaster,
        avatar: sanitizeUrlForJson(state.headmaster?.avatar, 'uploads/profil/kepala-sekolah'),
      },
      newsList: state.newsList.map((n) => ({
        ...n,
        image: sanitizeUrlForJson(n.image, `uploads/berita/berita-${sanitizeFileName(n.id, 'news')}`),
        contentImages: n.contentImages?.map((ci, idx) => ({
          ...ci,
          url: sanitizeUrlForJson(
            ci.url,
            `uploads/berita/konten-${sanitizeFileName(n.id, 'news')}-${idx + 1}`
          ),
        })),
        attachments: n.attachments?.map((att) => ({
          ...att,
          url: sanitizeUrlForJson(
            att.url,
            `uploads/lampiran/${sanitizeFileName(att.name || att.id, 'lampiran')}`
          ),
        })),
      })),
      galleryItems: state.galleryItems.map((g) => ({
        ...g,
        image: sanitizeUrlForJson(g.image, `uploads/galeri/galeri-${sanitizeFileName(g.id, 'gal')}`),
      })),
      testimonials: state.testimonials.map((t) => ({
        ...t,
        avatar: sanitizeUrlForJson(
          t.avatar,
          `uploads/testimoni/alumni-${sanitizeFileName(t.id, 'alumni')}`
        ),
      })),
      adminUsersMetadata: sanitizedAdmins,
    },
    null,
    2
  );

  pushUnique({
    path: 'data/database_mysql_xampp.sql',
    name: 'database_mysql_xampp.sql',
    kind: 'data',
    description: 'Skema lengkap 30 tabel MySQL siap impor ke phpMyAdmin (XAMPP)',
    sourceLabel: 'Database MySQL',
    mimeType: 'application/sql',
    textContent: RAW_MYSQL_XAMPP_SQL,
  });
  pushUnique({
    path: 'data/siswa_dan_presensi.json',
    name: 'siswa_dan_presensi.json',
    kind: 'data',
    description: 'Rekap data siswa, presensi kamera AI, akumulasi bulanan, naik kelas & log WA 08.00 WIB',
    sourceLabel: 'Data SIA',
    mimeType: 'application/json',
    textContent: siaJsonPayload,
  });
  pushUnique({
    path: 'data/portal_data_lengkap.json',
    name: 'portal_data_lengkap.json',
    kind: 'data',
    description: 'Rekap identitas sekolah, berita, galeri, testimoni & metadata admin (tanpa kata sandi)',
    sourceLabel: 'Data Portal',
    mimeType: 'application/json',
    textContent: portalJsonPayload,
  });
  pushUnique({
    path: 'data/template_import_siswa.csv',
    name: 'template_import_siswa.csv',
    kind: 'data',
    description: 'Template impor data siswa CSV 6 kolom (NIS, Nama, Kelas, Jurusan, Tahun Aktif, No HP Ortu 62...)',
    sourceLabel: 'Template CSV',
    mimeType: 'text/csv',
    textContent: `\uFEFF${buildStudentTemplateCsv()}`,
  });
  pushUnique({
    path: 'data/template_import_no_wa_ortu_62.csv',
    name: 'template_import_no_wa_ortu_62.csv',
    kind: 'data',
    description: 'Template impor No HP WhatsApp orang tua berawalan 62 (NIS, No HP 62..., Nama Orang Tua)',
    sourceLabel: 'Template CSV',
    mimeType: 'text/csv',
    textContent: `\uFEFF${buildParentPhoneTemplateCsv(studentRoster)}`,
  });
  pushUnique({
    path: 'data/README_STRUKTUR_ASET.txt',
    name: 'README_STRUKTUR_ASET.txt',
    kind: 'data',
    description: 'Indeks lengkap struktur folder aset, ornamen, upload media & data',
    sourceLabel: 'Panduan Paket',
    mimeType: 'text/plain',
    textContent: README_STRUKTUR_ASET,
  });

  return items;
}

/**
 * Masukkan seluruh aset (logo, ikon, ornamen, data, PNG hasil generate, file upload, dan opsional gambar eksternal)
 * beserta MANIFEST_MEDIA.json ke dalam folder root ZIP.
 */
export async function addAssetsToZip(
  rootFolder: JSZip,
  assets: BundledAssetItem[],
  includeExternal: boolean,
  onProgress?: (label: string, current: number, total: number) => void
): Promise<ZipAssetStats> {
  const stats: ZipAssetStats = {
    logosAndIcons: 0,
    ornaments: 0,
    uploadedFiles: 0,
    attachments: 0,
    dataFiles: 0,
    externalFetched: 0,
    externalSkipped: 0,
  };

  const manifestEntries: Array<{
    path: string;
    kind: BundledAssetKind;
    source: string;
    description: string;
    included: boolean;
    note?: string;
    originalUrl?: string;
  }> = [];

  const externalFailedUrls: string[] = [];

  // Pastikan struktur folder upload & aset selalu ada walaupun belum ada file di kategori tersebut
  [
    'assets/ornaments',
    'data',
    'uploads/logo',
    'uploads/profil',
    'uploads/berita',
    'uploads/galeri',
    'uploads/lampiran',
    'uploads/testimoni',
    'uploads/admin',
    'uploads/wajah',
    'uploads/presensi',
  ].forEach((dir) => rootFolder.folder(dir));

  const total = assets.length;

  for (let i = 0; i < total; i++) {
    const asset = assets[i];
    onProgress?.(asset.name, i + 1, total);

    // 1. File teks (SVG, ornamen, data JSON/CSV/SQL, .htaccess, manifest)
    if (typeof asset.textContent === 'string') {
      rootFolder.file(asset.path, asset.textContent);
      if (asset.kind === 'logo' || asset.kind === 'icon') stats.logosAndIcons++;
      else if (asset.kind === 'ornament') stats.ornaments++;
      else if (asset.kind === 'data') stats.dataFiles++;
      manifestEntries.push({
        path: asset.path,
        kind: asset.kind,
        source: asset.sourceLabel,
        description: asset.description,
        included: true,
      });
      continue;
    }

    // 2. PNG hasil rasterisasi dari SVG
    if (asset.rasterize) {
      const pngBlob = await rasterizeSvgToPngBlob(
        asset.rasterize.svg,
        asset.rasterize.width,
        asset.rasterize.height
      );
      if (pngBlob) {
        rootFolder.file(asset.path, pngBlob);
        stats.logosAndIcons++;
        manifestEntries.push({
          path: asset.path,
          kind: asset.kind,
          source: asset.sourceLabel,
          description: asset.description,
          included: true,
        });
      } else {
        // Fallback jika canvas gagal: simpan versi SVG agar file tetap ada
        manifestEntries.push({
          path: asset.path,
          kind: asset.kind,
          source: asset.sourceLabel,
          description: asset.description,
          included: false,
          note: 'Rasterisasi PNG dilewati oleh browser; gunakan logo-emblem.svg',
        });
      }
      continue;
    }

    // 3. File hasil upload lokal (Base64 Data URL)
    if (asset.dataUrl) {
      const parsed = parseDataUrl(asset.dataUrl);
      if (parsed) {
        rootFolder.file(asset.path, parsed.base64, { base64: true });
        if (asset.kind === 'attachment') {
          stats.attachments++;
        } else {
          stats.uploadedFiles++;
        }
        manifestEntries.push({
          path: asset.path,
          kind: asset.kind,
          source: asset.sourceLabel,
          description: asset.description,
          included: true,
        });
      }
      continue;
    }

    // 4. Gambar dari URL eksternal (opsional diunduh ke folder uploads/)
    if (asset.remoteUrl) {
      if (!includeExternal) {
        stats.externalSkipped++;
        externalFailedUrls.push(`${asset.path} <- ${asset.remoteUrl} (dilewati oleh pengguna)`);
        manifestEntries.push({
          path: asset.path,
          kind: 'external',
          source: asset.sourceLabel,
          description: asset.description,
          included: false,
          originalUrl: asset.remoteUrl,
          note: 'Opsi unduh gambar eksternal tidak dicentang',
        });
        continue;
      }

      const fetched = await fetchRemoteBlobWithTimeout(asset.remoteUrl);
      if (fetched) {
        rootFolder.file(asset.path, fetched.blob);
        stats.externalFetched++;
        manifestEntries.push({
          path: asset.path,
          kind: 'external',
          source: asset.sourceLabel,
          description: asset.description,
          included: true,
          originalUrl: asset.remoteUrl,
        });
      } else {
        stats.externalSkipped++;
        externalFailedUrls.push(`${asset.path} <- ${asset.remoteUrl} (gagal diunduh / CORS)`);
        manifestEntries.push({
          path: asset.path,
          kind: 'external',
          source: asset.sourceLabel,
          description: asset.description,
          included: false,
          originalUrl: asset.remoteUrl,
          note: 'Server gambar menolak CORS atau timeout — gunakan URL asli',
        });
      }
    }
  }

  // Tambahkan manifest JSON indeks seluruh aset media & ikon
  rootFolder.file(
    'uploads/MANIFEST_MEDIA.json',
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        summary: stats,
        assets: manifestEntries,
      },
      null,
      2
    )
  );

  // Tambahkan daftar URL eksternal jika ada yang dilewati/gagal
  if (externalFailedUrls.length > 0) {
    rootFolder.file(
      'uploads/DAFTAR_URL_GAMBAR_EKSTERNAL.txt',
      [
        'DAFTAR URL GAMBAR EKSTERNAL (TIDAK TERUNDUH KE ZIP)',
        '==================================================',
        'Gambar berikut tetap dapat diakses melalui URL aslinya selama terhubung internet:',
        '',
        ...externalFailedUrls,
        '',
      ].join('\n')
    );
  }

  return stats;
}
