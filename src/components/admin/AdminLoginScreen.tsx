import React, { useState, useEffect, useRef, useMemo } from 'react';
import { SchoolLogo } from '../SchoolLogo';
import { AdminUser } from '../../types';
import { ADMIN_USERS } from '../../data/schoolData';
import {
  MAX_LOGIN_ATTEMPTS,
  getLoginLockStatus,
  recordFailedLoginAttempt,
  resetLoginAttempts,
  generateSecureDigits,
  generateSecurityCaptcha,
  constantTimeEqual,
  createAdminSessionToken,
  loadAdminAuthLogs,
  recordAdminAuthLog,
  AdminAuthLogEntry,
  safeImageSrc,
} from '../../utils/security';
import {
  ShieldCheck,
  ShieldAlert,
  Lock,
  Mail,
  Eye,
  EyeOff,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  KeyRound,
  RefreshCw,
  Users,
  Clock,
  Fingerprint,
  HelpCircle,
  X,
  Search,
  History,
  UserCheck,
  UserX,
  ArrowRight,
  Loader2,
} from 'lucide-react';

interface AdminLoginScreenProps {
  onLoginSuccess: (user: AdminUser) => void;
  onBackToHome: () => void;
  isDarkMode: boolean;
  adminUsers?: AdminUser[];
}

const MAX_OTP_ATTEMPTS = 3;
const OTP_TTL_SECONDS = 120;

export const AdminLoginScreen: React.FC<AdminLoginScreenProps> = ({
  onLoginSuccess,
  onBackToHome,
  isDarkMode,
  adminUsers = ADMIN_USERS,
}) => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [lockSeconds, setLockSeconds] = useState(0);

  // Tantangan CAPTCHA keamanan
  const [captcha, setCaptcha] = useState(() => generateSecurityCaptcha());
  const [captchaInput, setCaptchaInput] = useState('');

  // Tahap Verifikasi 2FA OTP nyata
  const [stage, setStage] = useState<'credentials' | 'otp' | 'redirecting'>('credentials');
  const [pendingUser, setPendingUser] = useState<AdminUser | null>(null);
  const [expectedOtp, setExpectedOtp] = useState('');
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [otpSecondsLeft, setOtpSecondsLeft] = useState(OTP_TTL_SECONDS);
  const [otpAttemptsLeft, setOtpAttemptsLeft] = useState(MAX_OTP_ATTEMPTS);
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Panel Daftar Akun Admin & Audit Log
  const [accountSearch, setAccountSearch] = useState('');
  const [sideTab, setSideTab] = useState<'accounts' | 'logs'>('accounts');
  const [authLogs, setAuthLogs] = useState<AdminAuthLogEntry[]>(() => loadAdminAuthLogs());
  const [showForgotModal, setShowForgotModal] = useState(false);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  // Countdown lockout brute-force
  useEffect(() => {
    if (lockSeconds <= 0) return;
    const t = setInterval(() => {
      setLockSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [lockSeconds]);

  // Countdown masa berlaku kode OTP
  useEffect(() => {
    if (stage !== 'otp' || otpSecondsLeft <= 0) return;
    const t = setInterval(() => {
      setOtpSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [stage, otpSecondsLeft]);

  // Sinkron status kunci saat email/ID berubah
  useEffect(() => {
    const key = identifier.trim().toLowerCase();
    if (!key) {
      setLockSeconds(0);
      return;
    }
    const status = getLoginLockStatus(key);
    setLockSeconds(status.locked ? status.remainingSeconds : 0);
  }, [identifier]);

  const filteredAccounts = useMemo(() => {
    const q = accountSearch.trim().toLowerCase();
    if (!q) return adminUsers;
    return adminUsers.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q) ||
        (u.department || '').toLowerCase().includes(q)
    );
  }, [adminUsers, accountSearch]);

  const activeAccountCount = useMemo(
    () => adminUsers.filter((u) => u.status !== 'inactive').length,
    [adminUsers]
  );

  const refreshCaptcha = () => {
    setCaptcha(generateSecurityCaptcha());
    setCaptchaInput('');
  };

  const issueNewOtp = (targetUser: AdminUser) => {
    const code = generateSecureDigits(6);
    setPendingUser(targetUser);
    setExpectedOtp(code);
    setOtpDigits(['', '', '', '', '', '']);
    setOtpSecondsLeft(OTP_TTL_SECONDS);
    setOtpAttemptsLeft(MAX_OTP_ATTEMPTS);
    setErrorMsg(null);
    setInfoMsg(`Kode OTP 6 digit baru telah dibuat untuk ${targetUser.email}.`);
    setStage('otp');
    setTimeout(() => otpRefs.current[0]?.focus(), 80);
  };

  const handleSelectAccountEmail = (user: AdminUser) => {
    setIdentifier(user.email);
    setPassword(''); // Demi keamanan, kata sandi tidak pernah diisi otomatis
    setErrorMsg(null);
    setInfoMsg(
      user.status === 'inactive'
        ? `Akun ${user.name} sedang Nonaktif dan tidak dapat digunakan untuk login.`
        : `Email ${user.email} dipilih. Masukkan kata sandi dan jawaban verifikasi keamanan.`
    );
  };

  const handleCredentialsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    // Proteksi honeypot anti-bot
    if (honeypot.trim() !== '') {
      setErrorMsg('Permintaan login tidak valid.');
      return;
    }

    const normalizedKey = identifier.trim().toLowerCase();
    if (!normalizedKey || !password) {
      setErrorMsg('Email / ID admin dan kata sandi wajib diisi.');
      return;
    }

    // Periksa penguncian sementara (anti brute-force)
    const lockStatus = getLoginLockStatus(normalizedKey);
    if (lockStatus.locked) {
      setLockSeconds(lockStatus.remainingSeconds);
      setErrorMsg(
        `Akun dikunci sementara selama ${lockStatus.remainingSeconds} detik karena terlalu banyak percobaan gagal.`
      );
      return;
    }

    // Validasi jawaban CAPTCHA keamanan
    if (captchaInput.trim() !== captcha.answer) {
      refreshCaptcha();
      setErrorMsg('Jawaban verifikasi keamanan (CAPTCHA) tidak sesuai. Silakan coba lagi.');
      return;
    }

    setIsLoading(true);

    setTimeout(() => {
      const matchedUser = adminUsers.find(
        (u) =>
          u.email.trim().toLowerCase() === normalizedKey ||
          u.id.trim().toLowerCase() === normalizedKey
      );

      // Verifikasi terhadap kata sandi yang tersimpan pada daftar akun admin (tanpa fallback sandi lemah)
      const storedPassword = matchedUser?.password ?? '';
      const passwordValid =
        Boolean(matchedUser) &&
        storedPassword.length > 0 &&
        constantTimeEqual(password, storedPassword);

      if (!matchedUser || !passwordValid) {
        setIsLoading(false);
        refreshCaptcha();
        const fail = recordFailedLoginAttempt(normalizedKey);
        if (fail.locked) {
          setLockSeconds(fail.remainingSeconds);
          setAuthLogs(
            recordAdminAuthLog(
              normalizedKey,
              'LOCKOUT',
              `Kunci otomatis ${fail.remainingSeconds} dtk setelah ${MAX_LOGIN_ATTEMPTS}x gagal.`
            )
          );
          setErrorMsg(
            `Terlalu banyak percobaan gagal (${MAX_LOGIN_ATTEMPTS}x). Login dikunci selama ${fail.remainingSeconds} detik.`
          );
        } else {
          setAuthLogs(
            recordAdminAuthLog(
              normalizedKey,
              'LOGIN_FAILED',
              `Kredensial tidak cocok. Sisa percobaan: ${fail.remainingAttempts}x.`
            )
          );
          setErrorMsg(
            `Email/ID atau kata sandi tidak sesuai. Sisa percobaan sebelum kunci sementara: ${fail.remainingAttempts}x.`
          );
        }
        return;
      }

      if (matchedUser.status === 'inactive') {
        setIsLoading(false);
        refreshCaptcha();
        setAuthLogs(
          recordAdminAuthLog(
            matchedUser.email,
            'INACTIVE_BLOCKED',
            'Percobaan login ditolak karena akun berstatus Nonaktif.'
          )
        );
        setErrorMsg(
          `Akun "${matchedUser.name}" sedang berstatus Nonaktif. Hubungi Super Admin CMS untuk mengaktifkan kembali.`
        );
        return;
      }

      // Lulus tahap 1 -> lanjut ke verifikasi OTP 2FA wajib
      resetLoginAttempts(normalizedKey);
      setLockSeconds(0);
      setPassword('');
      setIsLoading(false);
      issueNewOtp(matchedUser);
    }, 320);
  };

  const handleOtpDigitChange = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, '');
    if (!clean) {
      setOtpDigits((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }

    if (clean.length > 1) {
      // Dukungan paste kode 6 digit sekaligus
      const sliced = clean.slice(0, 6).split('');
      setOtpDigits((prev) => {
        const next = [...prev];
        sliced.forEach((d, i) => {
          if (i < 6) next[i] = d;
        });
        return next;
      });
      const focusIdx = Math.min(sliced.length, 5);
      otpRefs.current[focusIdx]?.focus();
      return;
    }

    setOtpDigits((prev) => {
      const next = [...prev];
      next[index] = clean;
      return next;
    });
    if (index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingUser) return;
    setErrorMsg(null);
    setInfoMsg(null);

    if (otpSecondsLeft <= 0) {
      setErrorMsg('Kode OTP telah kedaluwarsa. Klik "Kirim Ulang Kode" untuk membuat kode baru.');
      return;
    }

    const entered = otpDigits.join('');
    if (entered.length !== 6) {
      setErrorMsg('Masukkan lengkap 6 digit kode verifikasi OTP.');
      return;
    }

    if (!constantTimeEqual(entered, expectedOtp)) {
      const remaining = otpAttemptsLeft - 1;
      setOtpAttemptsLeft(remaining);
      setOtpDigits(['', '', '', '', '', '']);
      otpRefs.current[0]?.focus();

      if (remaining <= 0) {
        setAuthLogs(
          recordAdminAuthLog(
            pendingUser.email,
            'OTP_FAILED',
            'Verifikasi dibatalkan setelah 3x kode OTP salah.'
          )
        );
        setPendingUser(null);
        setExpectedOtp('');
        setStage('credentials');
        refreshCaptcha();
        setErrorMsg('Verifikasi 2FA dibatalkan karena 3x kode OTP salah. Silakan login ulang.');
      } else {
        setAuthLogs(
          recordAdminAuthLog(
            pendingUser.email,
            'OTP_FAILED',
            `Kode OTP tidak sesuai. Sisa percobaan: ${remaining}x.`
          )
        );
        setErrorMsg(`Kode OTP tidak sesuai. Sisa percobaan verifikasi: ${remaining}x.`);
      }
      return;
    }

    // Sukses penuh -> buat token sesi aman & catat audit log
    createAdminSessionToken(pendingUser.id, pendingUser.role);
    const loginTimestamp = new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date()) + ' WIB';

    setAuthLogs(
      recordAdminAuthLog(
        pendingUser.email,
        'LOGIN_SUCCESS',
        `Login & verifikasi 2FA berhasil (${pendingUser.role}).`
      )
    );

    const authenticatedUser: AdminUser = {
      ...pendingUser,
      lastLogin: loginTimestamp,
    };

    setStage('redirecting');
    redirectTimerRef.current = setTimeout(() => {
      onLoginSuccess(authenticatedUser);
    }, 800);
  };

  const handleBackToCredentials = () => {
    setStage('credentials');
    setPendingUser(null);
    setExpectedOtp('');
    setOtpDigits(['', '', '', '', '', '']);
    setErrorMsg(null);
    setInfoMsg(null);
    refreshCaptcha();
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const roleBadgeClass = (role: AdminUser['role']) => {
    if (role === 'Super Admin CMS') {
      return 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-sky-300 border-blue-200 dark:border-blue-800';
    }
    if (role === 'Kepala Sekolah') {
      return 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border-amber-200 dark:border-amber-800';
    }
    if (role === 'Admin Humas & Redaksi') {
      return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
    }
    return 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800';
  };

  return (
    <div
      className={`min-h-[88vh] py-10 px-4 sm:px-6 lg:px-8 flex items-center justify-center ${
        isDarkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-100 text-slate-900'
      }`}
    >
      <div className="w-full max-w-5xl space-y-5">
        {/* Bar Navigasi Atas */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-[#0F4374] dark:hover:text-sky-400 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Beranda Website</span>
          </button>

          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] font-bold text-[#0F4374] dark:text-sky-300 shadow-xs">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            <span>Autentikasi Multi-Lapis • {activeAccountCount}/{adminUsers.length} Akun Aktif</span>
          </div>
        </div>

        {/* Grid Utama: Form Login / OTP + Daftar Akun Admin */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* KOLOM KIRI: KARTU LOGIN & VERIFIKASI 2FA */}
          <div className="lg:col-span-6 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 sm:p-9 shadow-xl relative overflow-hidden flex flex-col justify-between">
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#0F4374] via-blue-500 to-amber-400" />

            <div className="space-y-6">
              {/* Header Sekolah */}
              <div className="text-center space-y-2.5">
                <div className="flex justify-center">
                  <SchoolLogo variant={isDarkMode ? 'dark' : 'light'} size="md" />
                </div>
                <div>
                  <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-blue-50 dark:bg-blue-950/70 text-[#0F4374] dark:text-sky-300 border border-blue-200 dark:border-blue-800">
                    Portal Backend Admin CMS
                  </span>
                  <h1 className="mt-2 text-2xl font-black tracking-tight text-slate-900 dark:text-white">
                    {stage === 'credentials'
                      ? 'Login Administrator'
                      : stage === 'otp'
                        ? 'Verifikasi 2FA (OTP)'
                        : 'Akses Diterima'}
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {stage === 'credentials'
                      ? 'Masuk menggunakan akun admin terdaftar beserta verifikasi keamanan berlapis.'
                      : stage === 'otp'
                        ? 'Masukkan 6 digit kode verifikasi keamanan untuk melanjutkan ke dashboard.'
                        : 'Token sesi aman dibuat. Mengalihkan ke dashboard admin...'}
                  </p>
                </div>
              </div>

              {/* Pesan Error / Info */}
              {errorMsg && (
                <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {infoMsg && !errorMsg && (
                <div className="p-3.5 rounded-2xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-sky-800 dark:text-sky-200 text-xs font-semibold flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span>{infoMsg}</span>
                </div>
              )}

              {/* TAHAP 1: KREDENSIAL + CAPTCHA */}
              {stage === 'credentials' && (
                <form onSubmit={handleCredentialsSubmit} className="space-y-4" autoComplete="off">
                  {/* Honeypot tersembunyi anti-bot */}
                  <div className="sr-only" aria-hidden="true">
                    <input
                      type="text"
                      name="website_url"
                      tabIndex={-1}
                      autoComplete="off"
                      value={honeypot}
                      onChange={(e) => setHoneypot(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      Email atau ID Akun Admin
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder="contoh: admin@smkyapekgombong.sch.id"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4374] dark:focus:ring-sky-500"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                        Kata Sandi
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowForgotModal(true)}
                        className="text-[11px] font-semibold text-[#0F4374] dark:text-sky-400 hover:underline inline-flex items-center gap-1"
                      >
                        <HelpCircle className="w-3 h-3" />
                        <span>Lupa sandi?</span>
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Masukkan kata sandi akun"
                        className="w-full pl-10 pr-11 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4374] dark:focus:ring-sky-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                        aria-label="Tampilkan atau sembunyikan kata sandi"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Verifikasi CAPTCHA Keamanan */}
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                        <KeyRound className="w-3.5 h-3.5 text-amber-500" />
                        <span>Verifikasi Keamanan (Anti-Bot)</span>
                      </span>
                      <button
                        type="button"
                        onClick={refreshCaptcha}
                        className="text-[11px] font-bold text-[#0F4374] dark:text-sky-400 hover:underline inline-flex items-center gap-1"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Acak ulang</span>
                      </button>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <div className="px-4 py-2 rounded-xl bg-[#0F4374] text-amber-300 font-mono font-black text-sm tracking-wider select-none flex-shrink-0">
                        {captcha.question}
                      </div>
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        maxLength={4}
                        value={captchaInput}
                        onChange={(e) => setCaptchaInput(e.target.value.replace(/\D/g, ''))}
                        placeholder="Hasil angka"
                        className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-mono text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#0F4374]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading || lockSeconds > 0}
                    className="w-full py-3 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-[#0F4374] to-[#17528a] hover:from-[#0c365d] hover:to-[#0F4374] shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Memeriksa Kredensial...</span>
                      </>
                    ) : lockSeconds > 0 ? (
                      <>
                        <ShieldAlert className="w-4 h-4 text-amber-300" />
                        <span>Terkunci Sementara ({lockSeconds} dtk)</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4 text-amber-400" />
                        <span>Lanjut ke Verifikasi OTP</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>
              )}

              {/* TAHAP 2: VERIFIKASI KODE OTP 2FA */}
              {stage === 'otp' && pendingUser && (
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={safeImageSrc(pendingUser.avatar)}
                        alt={pendingUser.name}
                        className="w-9 h-9 rounded-xl object-cover border border-slate-300 dark:border-slate-600 flex-shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">{pendingUser.name}</div>
                        <div className="text-[11px] font-mono text-slate-500 truncate">
                          {pendingUser.email}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold flex-shrink-0 ${roleBadgeClass(pendingUser.role)}`}
                    >
                      {pendingUser.role}
                    </span>
                  </div>

                  {/* Kotak Simulasi OTP agar pengguna lokal dapat menguji 2FA */}
                  <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs flex items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-amber-900 dark:text-amber-200">
                        Kode OTP Terkirim (Mode Uji Lokal)
                      </div>
                      <div className="text-[11px] text-amber-700 dark:text-amber-300">
                        Masukkan kode 6 digit ini untuk verifikasi 2FA:
                      </div>
                    </div>
                    <div className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 font-mono text-base font-black tracking-widest text-[#0F4374] dark:text-amber-300 select-all">
                      {expectedOtp}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="text-slate-600 dark:text-slate-300 inline-flex items-center gap-1">
                        <Fingerprint className="w-3.5 h-3.5 text-[#0F4374] dark:text-sky-400" />
                        <span>Masukkan Kode 6 Digit</span>
                      </span>
                      <span
                        className={`font-mono inline-flex items-center gap-1 ${
                          otpSecondsLeft <= 20 ? 'text-rose-600' : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        <Clock className="w-3 h-3" />
                        {formatTimer(otpSecondsLeft)}
                      </span>
                    </div>

                    <div className="grid grid-cols-6 gap-2">
                      {otpDigits.map((digit, idx) => (
                        <input
                          key={idx}
                          ref={(el) => {
                            otpRefs.current[idx] = el;
                          }}
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={digit}
                          onChange={(e) => handleOtpDigitChange(idx, e.target.value)}
                          onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                          className="h-12 w-full text-center font-mono text-xl font-black rounded-xl border-2 border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:border-[#0F4374] dark:focus:border-sky-400 focus:outline-none"
                        />
                      ))}
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>Sisa percobaan OTP: <strong>{otpAttemptsLeft}x</strong></span>
                      <button
                        type="button"
                        onClick={() => issueNewOtp(pendingUser)}
                        className="font-bold text-[#0F4374] dark:text-sky-400 hover:underline inline-flex items-center gap-1"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Kirim ulang kode</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleBackToCredentials}
                      className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={otpSecondsLeft <= 0}
                      className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-md"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Verifikasi &amp; Masuk Dashboard</span>
                    </button>
                  </div>
                </form>
              )}

              {/* TAHAP 3: REDIRECT */}
              {stage === 'redirecting' && pendingUser && (
                <div className="py-6 text-center space-y-3">
                  <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center">
                    <CheckCircle2 className="w-9 h-9" />
                  </div>
                  <div className="text-sm font-black text-slate-900 dark:text-white">
                    Selamat datang, {pendingUser.name}
                  </div>
                  <div className="text-xs text-slate-500 inline-flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0F4374]" />
                    <span>Menyiapkan hak akses {pendingUser.role}...</span>
                  </div>
                </div>
              )}
            </div>

            {/* Footer Ringkasan Keamanan */}
            <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-3 gap-2 text-center text-[10px] font-bold text-slate-500">
              <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                <div className="text-[#0F4374] dark:text-sky-400">5× Gagal</div>
                <div>Kunci Otomatis</div>
              </div>
              <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                <div className="text-emerald-600 dark:text-emerald-400">2FA OTP</div>
                <div>Wajib 6 Digit</div>
              </div>
              <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                <div className="text-amber-600 dark:text-amber-400">30 Menit</div>
                <div>Auto-Logout</div>
              </div>
            </div>
          </div>

          {/* KOLOM KANAN: DAFTAR AKUN ADMIN TERDAFTAR & LOG AUDIT LOGIN */}
          <div className="lg:col-span-6 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xl flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#0F4374] dark:text-sky-400" />
                  <span>Daftar Akun Admin Terdaftar</span>
                </h2>
                <p className="text-[11px] text-slate-500">
                  Klik akun untuk mengisi email saja. Kata sandi &amp; OTP tetap wajib diverifikasi.
                </p>
              </div>
              <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setSideTab('accounts')}
                  className={`px-3 py-1 rounded-lg transition-colors ${
                    sideTab === 'accounts'
                      ? 'bg-[#0F4374] text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Akun ({adminUsers.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSideTab('logs')}
                  className={`px-3 py-1 rounded-lg transition-colors inline-flex items-center gap-1 ${
                    sideTab === 'logs'
                      ? 'bg-[#0F4374] text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <History className="w-3 h-3" />
                  <span>Log ({authLogs.length})</span>
                </button>
              </div>
            </div>

            {sideTab === 'accounts' ? (
              <>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={accountSearch}
                    onChange={(e) => setAccountSearch(e.target.value)}
                    placeholder="Cari nama, email, atau peran admin..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs focus:outline-none focus:ring-2 focus:ring-[#0F4374]"
                  />
                </div>

                <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1 flex-1">
                  {filteredAccounts.length === 0 ? (
                    <div className="py-10 text-center text-xs text-slate-400">
                      Tidak ada akun admin yang cocok dengan pencarian.
                    </div>
                  ) : (
                    filteredAccounts.map((user) => {
                      const isActive = user.status !== 'inactive';
                      const isSelected = identifier.trim().toLowerCase() === user.email.toLowerCase();
                      return (
                        <button
                          key={user.id}
                          type="button"
                          onClick={() => handleSelectAccountEmail(user)}
                          className={`w-full text-left p-3 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                            isSelected
                              ? 'border-[#0F4374] bg-blue-50/70 dark:bg-blue-950/40 dark:border-sky-500'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={safeImageSrc(user.avatar)}
                              alt={user.name}
                              className="w-10 h-10 rounded-xl object-cover border border-slate-200 dark:border-slate-700 flex-shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                {user.name}
                              </div>
                              <div className="text-[11px] font-mono text-slate-500 truncate">
                                {user.email}
                              </div>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${roleBadgeClass(user.role)}`}
                                >
                                  {user.role}
                                </span>
                                <span className="text-[10px] text-slate-400">
                                  {(user.permissions || []).length} modul
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex-shrink-0">
                            {isActive ? (
                              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                                <UserCheck className="w-3 h-3" />
                                <span>Aktif</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-[10px] font-bold">
                                <UserX className="w-3 h-3" />
                                <span>Nonaktif</span>
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 space-y-1">
                  <div className="font-bold text-slate-800 dark:text-white">
                    Sinkronisasi Otomatis Hak Akses (RBAC)
                  </div>
                  <p>
                    Setiap penambahan, penonaktifan, atau reset kata sandi akun pada menu <strong>Hak Akses &amp; Akun Admin</strong> langsung berlaku di halaman login ini.
                  </p>
                </div>
              </>
            ) : (
              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1 flex-1">
                {authLogs.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-400">
                    Belum ada riwayat percobaan login yang tercatat.
                  </div>
                ) : (
                  authLogs.map((log) => (
                    <div
                      key={log.id}
                      className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            log.event === 'LOGIN_SUCCESS'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : log.event === 'LOCKOUT' || log.event === 'INACTIVE_BLOCKED'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                          }`}
                        >
                          {log.event}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">{log.timestamp}</span>
                      </div>
                      <div className="font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-200 truncate">
                        {log.email}
                      </div>
                      <div className="text-[11px] text-slate-500">{log.detail}</div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal Panduan Lupa Kata Sandi */}
      {showForgotModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowForgotModal(false)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                Bantuan Reset Kata Sandi
              </h3>
              <button
                type="button"
                onClick={() => setShowForgotModal(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Demi keamanan akun administrator sekolah, reset kata sandi hanya dapat dilakukan oleh <strong>Super Admin CMS</strong> melalui menu <strong>Hak Akses &amp; Akun Admin</strong> (tombol <em>Reset Kata Sandi</em>) atau melalui database MySQL tabel <code>users_admin</code> menggunakan <code>password_hash()</code> pada versi PHP.
            </p>
            <button
              type="button"
              onClick={() => setShowForgotModal(false)}
              className="w-full py-2.5 rounded-xl bg-[#0F4374] text-white text-xs font-bold"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
