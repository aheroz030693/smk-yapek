/**
 * Utilitas Keamanan Siber Client-Side - SMK YAPEK Gombong Portal
 * Menyediakan sanitasi URL, validasi unggahan file, proteksi formula CSV,
 * pembatasan percobaan login (anti brute-force), dan evaluasi kekuatan kata sandi.
 */

export const MAX_LOGIN_ATTEMPTS = 5;
export const LOGIN_LOCKOUT_MS = 60_000; // 60 detik penguncian sementara
export const SESSION_IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 menit

interface LoginAttemptRecord {
  attempts: number;
  lockedUntil: number;
}

const LOGIN_RATE_PREFIX = 'smk_yapek_rl_';

/**
 * Validasi tautan/URL agar aman dari skema javascript:, vbscript:, atau data: berbahaya.
 */
export function safeHref(rawUrl: string | undefined, fallback = '#'): string {
  if (!rawUrl) return fallback;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed === '#') return fallback;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;

  try {
    const parsed = new URL(trimmed, window.location.origin);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'mailto:' || parsed.protocol === 'tel:') {
      return trimmed;
    }
    return fallback;
  } catch {
    return fallback;
  }
}

/**
 * Validasi URL sumber gambar (mengizinkan https/http, path relatif lokal, dan data:image aman tanpa SVG skrip).
 */
export function safeImageSrc(rawUrl: string | null | undefined, fallback = '/logo-emblem.svg'): string {
  if (!rawUrl) return fallback;
  const trimmed = rawUrl.trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)) return trimmed;
  if (/^data:image\/svg\+xml/i.test(trimmed)) {
    const lower = trimmed.toLowerCase();
    if (lower.includes('<script') || lower.includes('onerror=') || lower.includes('onload=')) {
      return fallback;
    }
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return trimmed;
    return fallback;
  } catch {
    return fallback;
  }
}

/**
 * Bersihkan input teks dari karakter kontrol & null-byte.
 */
export function sanitizeTextInput(value: string, maxLength = 500): string {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').slice(0, maxLength);
}

/**
 * Netralkan karakter pemicu formula Excel/Google Sheets saat ekspor CSV.
 */
export function sanitizeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (str.length > 0 && /^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

/**
 * Periksa apakah nama file mengandung ekstensi ganda berbahaya (misalnya shell.php.jpg).
 */
export function hasDangerousDoubleExtension(fileName: string): boolean {
  return /\.(php|php5|php7|php8|phtml|phar|exe|sh|bat|cmd|js|mjs|html?|htaccess)\./i.test(fileName);
}

/**
 * Validasi nama file & ekstensi terhadap daftar putih yang aman.
 */
export function checkFileSafety(
  fileName: string,
  allowedExtensions: string[] = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'pdf', 'doc', 'docx', 'xls', 'xlsx', 'pptx']
): { safe: boolean; reason: string; ext: string } {
  const cleanName = fileName.trim();
  if (!cleanName) {
    return { safe: false, reason: 'Nama berkas tidak boleh kosong.', ext: '' };
  }
  if (cleanName.includes('..') || /[\\/:*?"<>|\u0000]/.test(cleanName)) {
    return { safe: false, reason: 'Nama berkas mengandung karakter jalur yang tidak diizinkan.', ext: '' };
  }
  if (hasDangerousDoubleExtension(cleanName)) {
    return { safe: false, reason: 'Terdeteksi ekstensi ganda berbahaya (contoh: .php.jpg).', ext: '' };
  }
  const parts = cleanName.split('.');
  const ext = parts.length > 1 ? parts.pop()!.toLowerCase() : '';
  if (!ext || !allowedExtensions.includes(ext)) {
    return {
      safe: false,
      reason: `Ekstensi ".${ext || 'kosong'}" tidak termasuk format yang diizinkan (${allowedExtensions.join(', ')}).`,
      ext,
    };
  }
  return { safe: true, reason: 'Format dan nama berkas lolos pemeriksaan keamanan.', ext };
}

/**
 * Validasi file unggahan berdasarkan nama, ekstensi, ukuran, dan magic bytes header.
 */
export async function validateUploadedFile(
  file: File,
  allowedExtensions: string[],
  maxBytes = 5 * 1024 * 1024
): Promise<{ safe: boolean; reason: string }> {
  const nameCheck = checkFileSafety(file.name, allowedExtensions);
  if (!nameCheck.safe) return { safe: false, reason: nameCheck.reason };

  if (file.size <= 0 || file.size > maxBytes) {
    return {
      safe: false,
      reason: `Ukuran file melebihi batas aman maksimal ${(maxBytes / (1024 * 1024)).toFixed(1)} MB.`,
    };
  }

  // Verifikasi signature byte awal untuk format gambar umum & PDF
  const headerBuf = await file.slice(0, 12).arrayBuffer();
  const bytes = new Uint8Array(headerBuf);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  if (nameCheck.ext === 'png' && !hex.startsWith('89504e47')) {
    return { safe: false, reason: 'Isi file bukan gambar PNG yang valid.' };
  }
  if ((nameCheck.ext === 'jpg' || nameCheck.ext === 'jpeg') && !hex.startsWith('ffd8ff')) {
    return { safe: false, reason: 'Isi file bukan gambar JPEG yang valid.' };
  }
  if (nameCheck.ext === 'pdf' && !hex.startsWith('25504446')) {
    return { safe: false, reason: 'Isi file bukan dokumen PDF yang valid.' };
  }

  return { safe: true, reason: 'Berkas terverifikasi aman.' };
}

/**
 * Evaluasi kekuatan kata sandi untuk panduan admin.
 */
export function evaluatePasswordStrength(password: string): {
  score: number;
  label: 'Lemah' | 'Sedang' | 'Kuat' | 'Sangat Kuat';
  tips: string[];
} {
  let score = 0;
  const tips: string[] = [];

  if (password.length >= 8) score++;
  else tips.push('Minimal 8 karakter');

  if (password.length >= 12) score++;
  else if (password.length >= 8) tips.push('Gunakan 12+ karakter agar lebih kuat');

  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  else tips.push('Kombinasikan huruf besar dan kecil');

  if (/\d/.test(password)) score++;
  else tips.push('Tambahkan angka');

  if (/[^A-Za-z0-9]/.test(password)) score++;
  else tips.push('Tambahkan simbol (!@#$%)');

  const label: 'Lemah' | 'Sedang' | 'Kuat' | 'Sangat Kuat' =
    score <= 2 ? 'Lemah' : score === 3 ? 'Sedang' : score === 4 ? 'Kuat' : 'Sangat Kuat';

  return { score, label, tips };
}

// ====================================================
// Pembatasan Percobaan Login (Anti Brute-Force UX)
// ====================================================

function getRateLimitKey(email: string): string {
  return `${LOGIN_RATE_PREFIX}${email.trim().toLowerCase() || 'global'}`;
}

function readAttemptRecord(key: string): LoginAttemptRecord {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return { attempts: 0, lockedUntil: 0 };
    const parsed = JSON.parse(raw) as Partial<LoginAttemptRecord>;
    return {
      attempts: Number(parsed.attempts) || 0,
      lockedUntil: Number(parsed.lockedUntil) || 0,
    };
  } catch {
    return { attempts: 0, lockedUntil: 0 };
  }
}

export function getLoginLockStatus(email: string): {
  locked: boolean;
  attempts: number;
  remainingSeconds: number;
} {
  const key = getRateLimitKey(email);
  const record = readAttemptRecord(key);
  const now = Date.now();

  if (record.lockedUntil > now) {
    return {
      locked: true,
      attempts: record.attempts,
      remainingSeconds: Math.max(1, Math.ceil((record.lockedUntil - now) / 1000)),
    };
  }

  if (record.lockedUntil > 0 && now >= record.lockedUntil) {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore
    }
    return { locked: false, attempts: 0, remainingSeconds: 0 };
  }

  return { locked: false, attempts: record.attempts, remainingSeconds: 0 };
}

export function recordFailedLoginAttempt(email: string): {
  locked: boolean;
  attempts: number;
  remainingSeconds: number;
  remainingAttempts: number;
} {
  const key = getRateLimitKey(email);
  const current = readAttemptRecord(key);
  const nextAttempts = current.attempts + 1;
  const shouldLock = nextAttempts >= MAX_LOGIN_ATTEMPTS;
  const lockedUntil = shouldLock ? Date.now() + LOGIN_LOCKOUT_MS : 0;

  try {
    localStorage.setItem(key, JSON.stringify({ attempts: nextAttempts, lockedUntil }));
  } catch {
    // ignore
  }

  return {
    locked: shouldLock,
    attempts: nextAttempts,
    remainingSeconds: shouldLock ? Math.ceil(LOGIN_LOCKOUT_MS / 1000) : 0,
    remainingAttempts: Math.max(0, MAX_LOGIN_ATTEMPTS - nextAttempts),
  };
}

export function resetLoginAttempts(email: string): void {
  try {
    localStorage.removeItem(getRateLimitKey(email));
  } catch {
    // ignore
  }
}

// ====================================================
// Utilitas Autentikasi 2FA, CAPTCHA, Token Sesi & Audit
// ====================================================

export const ADMIN_AUTH_LOG_KEY = 'smk_yapek_admin_auth_log_v1';
export const ADMIN_SESSION_TOKEN_KEY = 'smk_yapek_admin_session_token';

export interface AdminAuthLogEntry {
  id: string;
  timestamp: string;
  email: string;
  event: 'LOGIN_SUCCESS' | 'LOGIN_FAILED' | 'OTP_FAILED' | 'LOCKOUT' | 'INACTIVE_BLOCKED';
  detail: string;
}

export function generateSecureDigits(length = 6): string {
  const digits: string[] = [];
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const arr = new Uint32Array(length);
    window.crypto.getRandomValues(arr);
    for (let i = 0; i < length; i++) {
      digits.push(String(arr[i] % 10));
    }
    return digits.join('');
  }
  for (let i = 0; i < length; i++) {
    digits.push(String(Math.floor(Math.random() * 10)));
  }
  return digits.join('');
}

export function generateSessionToken(): string {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const bytes = new Uint8Array(24);
    window.crypto.getRandomValues(bytes);
    return Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`;
}

export function createAdminSessionToken(userId: string, role: string): string {
  const token = generateSessionToken();
  try {
    sessionStorage.setItem(
      ADMIN_SESSION_TOKEN_KEY,
      JSON.stringify({
        token,
        userId,
        role,
        issuedAt: Date.now(),
        expiresAt: Date.now() + SESSION_IDLE_TIMEOUT_MS,
      })
    );
  } catch {
    // ignore storage errors
  }
  return token;
}

export function constantTimeEqual(a: string, b: string): boolean {
  const len = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < len; i++) {
    const ca = i < a.length ? a.charCodeAt(i) : 0;
    const cb = i < b.length ? b.charCodeAt(i) : 0;
    diff |= ca ^ cb;
  }
  return diff === 0;
}

export function generateSecurityCaptcha(): { question: string; answer: string } {
  const rand = (min: number, max: number): number => {
    if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
      const buf = new Uint32Array(1);
      window.crypto.getRandomValues(buf);
      return min + (buf[0] % (max - min + 1));
    }
    return min + Math.floor(Math.random() * (max - min + 1));
  };
  const a = rand(12, 45);
  const b = rand(3, 18);
  const useSub = rand(0, 1) === 1 && a > b;
  if (useSub) {
    return { question: `${a} − ${b} = ?`, answer: String(a - b) };
  }
  return { question: `${a} + ${b} = ?`, answer: String(a + b) };
}

export function loadAdminAuthLogs(): AdminAuthLogEntry[] {
  try {
    const raw = localStorage.getItem(ADMIN_AUTH_LOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AdminAuthLogEntry[]) : [];
  } catch {
    return [];
  }
}

export function recordAdminAuthLog(
  email: string,
  event: AdminAuthLogEntry['event'],
  detail: string
): AdminAuthLogEntry[] {
  const entry: AdminAuthLogEntry = {
    id: `log-${Date.now()}-${generateSecureDigits(4)}`,
    timestamp: new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date()),
    email: sanitizeTextInput(email || 'anonim', 120),
    event,
    detail: sanitizeTextInput(detail, 180),
  };
  const next = [entry, ...loadAdminAuthLogs()].slice(0, 25);
  try {
    localStorage.setItem(ADMIN_AUTH_LOG_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

