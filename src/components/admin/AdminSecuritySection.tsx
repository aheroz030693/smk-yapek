import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Lock,
  CheckCircle2,
  AlertTriangle,
  Link2,
  FileWarning,
  KeyRound,
  Download,
  RefreshCw,
  Server,
} from 'lucide-react';
import {
  MAX_LOGIN_ATTEMPTS,
  SESSION_IDLE_TIMEOUT_MS,
  checkFileSafety,
  evaluatePasswordStrength,
  safeHref,
} from '../../utils/security';
import { useFirebase } from '../../contexts/FirebaseContext';
import { saveSecurityChecklistToFirestore } from '../../services/firebaseService';

interface SecurityStatusResponse {
  status: string;
  headers: {
    xContentTypeOptions: string;
    referrerPolicy: string;
    permissionsPolicy: string;
    poweredByHidden: boolean;
  };
  protections: {
    apiRateLimitPerMinute: number;
    dbTestRateLimitPerMinute: number;
    requestSizeLimit: string;
    dbHostAllowlistActive: boolean;
    fileDownloadAllowlistActive: boolean;
    pathConfinementActive: boolean;
    safeErrorMode: boolean;
  };
}

interface AdminSecuritySectionProps {
  isDarkMode: boolean;
  onOpenPhpDownload?: () => void;
}

const CHECKLIST_STORAGE_KEY = 'smk_yapek_security_checklist';

const DEFAULT_CHECKLIST = [
  { id: 'change_db_pass', label: 'Ganti username/password database bawaan XAMPP di server online', done: false },
  { id: 'change_admin_pass', label: 'Ubah kata sandi akun admin di database menggunakan password_hash()', done: false },
  { id: 'enable_https', label: 'Aktifkan sertifikat SSL / HTTPS di domain sekolah', done: false },
  { id: 'prod_env', label: 'Pastikan mode APP_ENV=production agar pesan error internal tidak tampil ke publik', done: false },
  { id: 'review_log', label: 'Tinjau aturan keamanan firestore.rules dan lakukan backup berkala database sekolah', done: false },
];

export const AdminSecuritySection: React.FC<AdminSecuritySectionProps> = ({
  isDarkMode,
  onOpenPhpDownload,
}) => {
  const { isFirestoreAdmin } = useFirebase();
  const [serverStatus, setServerStatus] = useState<SecurityStatusResponse | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);

  // Interactive safety tester states
  const [testUrl, setTestUrl] = useState('https://smkyapekgombong.sch.id/ppdb');
  const [testFileName, setTestFileName] = useState('foto-kegiatan.jpg');
  const [testPassword, setTestPassword] = useState('');

  // Release checklist persisted locally
  const [checklist, setChecklist] = useState<typeof DEFAULT_CHECKLIST>(() => {
    try {
      const saved = localStorage.getItem(CHECKLIST_STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // fallback
    }
    return DEFAULT_CHECKLIST;
  });

  const loadServerStatus = async () => {
    setStatusLoading(true);
    try {
      const res = await fetch('/api/security/status');
      if (res.ok) {
        const data = (await res.json()) as SecurityStatusResponse;
        setServerStatus(data);
      }
    } catch {
      // ignore if offline
    } finally {
      setStatusLoading(false);
    }
  };

  useEffect(() => {
    void loadServerStatus();
  }, []);

  const toggleChecklist = (id: string) => {
    setChecklist((prev) => {
      const updated = prev.map((item) => (item.id === id ? { ...item, done: !item.done } : item));
      try {
        localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // ignore
      }
      if (isFirestoreAdmin) {
        void saveSecurityChecklistToFirestore(updated).catch(() => {});
      }
      return updated;
    });
  };

  const urlResult = safeHref(testUrl, '');
  const isUrlSafe = testUrl.trim() !== '' && urlResult !== '';
  const fileResult = checkFileSafety(testFileName);
  const pwStrength = testPassword ? evaluatePasswordStrength(testPassword) : null;
  const completedCount = checklist.filter((c) => c.done).length;

  const cardCls = `rounded-3xl border p-5 sm:p-6 shadow-sm ${
    isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
  }`;

  const safeguards = [
    {
      title: 'Kunci Login Otomatis',
      desc: `Akun terkunci sementara setelah ${MAX_LOGIN_ATTEMPTS} kali percobaan login gagal untuk menahan tebakan kata sandi berulang.`,
    },
    {
      title: 'Batas Sesi Tidak Aktif',
      desc: `Sesi admin keluar otomatis setelah ${Math.round(SESSION_IDLE_TIMEOUT_MS / 60000)} menit tanpa aktivitas agar akun aman di komputer bersama.`,
    },
    {
      title: 'Perlindungan Formulir & Bot',
      desc: 'Paket PHP menggunakan token validasi formulir acak dan kolom jebakan bot tersembunyi pada login serta PPDB.',
    },
    {
      title: 'Validasi Unggahan Media',
      desc: 'File upload diperiksa ekstensi, tipe MIME asli, batas ukuran, ekstensi ganda, dan konten skrip berbahaya.',
    },
    {
      title: 'Proteksi Database & CSV',
      desc: 'Semua query PHP memakai prepared statements serta menetralkan karakter pemicu formula saat ekspor CSV.',
    },
    {
      title: 'Perlindungan Folder Server',
      desc: 'File .htaccess memblokir akses langsung ke config.php, security.php, database.sql, storage/, dan eksekusi skrip di uploads/.',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-[#0F4374] via-[#15528a] to-slate-900 text-white p-6 sm:p-7 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-bold text-amber-300 uppercase tracking-wider">
            <ShieldCheck className="w-4 h-4" />
            <span>Pusat Keamanan Portal &amp; Paket PHP</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black">Perlindungan dari Serangan Siber</h2>
          <p className="text-xs sm:text-sm text-blue-100 max-w-2xl">
            Ringkasan lapisan pengamanan yang aktif pada server portal, Firebase Cloud Firestore, panel admin, formulir PPDB, unggahan media, serta arsip paket PHP.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => void loadServerStatus()}
            disabled={statusLoading}
            className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${statusLoading ? 'animate-spin' : ''}`} />
            <span>Periksa Server</span>
          </button>
          {onOpenPhpDownload && (
            <button
              onClick={onOpenPhpDownload}
              className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh Paket PHP Aman</span>
            </button>
          )}
        </div>
      </div>

      {/* Safeguard Summary Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {safeguards.map((item) => (
          <div key={item.title} className={cardCls}>
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex-shrink-0">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">{item.title}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{item.desc}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Live Server Configuration */}
      <div className={cardCls}>
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Server className="w-5 h-5 text-[#0F4374] dark:text-sky-400" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Konfigurasi Perlindungan Server Aktif
            </h3>
          </div>
          <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
            {serverStatus ? 'Terhubung' : 'Memuat...'}
          </span>
        </div>

        {serverStatus ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <span className="text-slate-500 dark:text-slate-400 block text-[11px]">Batas Request API</span>
              <strong className="text-slate-900 dark:text-white text-sm">
                {serverStatus.protections.apiRateLimitPerMinute} / menit
              </strong>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <span className="text-slate-500 dark:text-slate-400 block text-[11px]">Batas Uji Koneksi DB</span>
              <strong className="text-slate-900 dark:text-white text-sm">
                {serverStatus.protections.dbTestRateLimitPerMinute} / menit
              </strong>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <span className="text-slate-500 dark:text-slate-400 block text-[11px]">Batas Ukuran Payload</span>
              <strong className="text-slate-900 dark:text-white text-sm">
                {serverStatus.protections.requestSizeLimit}
              </strong>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <span className="text-slate-500 dark:text-slate-400 block text-[11px]">Header &amp; Filter File</span>
              <strong className="text-emerald-600 dark:text-emerald-400 text-sm">
                {serverStatus.headers.poweredByHidden && serverStatus.protections.pathConfinementActive
                  ? 'Aktif Penuh'
                  : 'Sebagian'}
              </strong>
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Menunggu respons status perlindungan dari server lokal.
          </p>
        )}
      </div>

      {/* Interactive Safety Tester */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className={cardCls}>
          <div className="flex items-center gap-2 mb-4">
            <Lock className="w-5 h-5 text-[#0F4374] dark:text-sky-400" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Uji Keamanan Input (URL, Berkas &amp; Sandi)
            </h3>
          </div>

          <div className="space-y-4 text-xs">
            {/* URL Tester */}
            <div className="space-y-1.5">
              <label className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5" />
                <span>Cek Keamanan Tautan / URL</span>
              </label>
              <input
                type="text"
                value={testUrl}
                onChange={(e) => setTestUrl(e.target.value)}
                placeholder="Contoh: https://... atau javascript:alert(1)"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F4374]"
              />
              {testUrl.trim() !== '' && (
                <div
                  className={`p-2 rounded-xl flex items-center gap-2 font-semibold ${
                    isUrlSafe
                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'bg-rose-500/10 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {isUrlSafe ? (
                    <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                  )}
                  <span>
                    {isUrlSafe
                      ? 'Tautan aman untuk ditampilkan.'
                      : 'Tautan diblokir karena menggunakan skema yang tidak diizinkan.'}
                  </span>
                </div>
              )}
            </div>

            {/* Filename Tester */}
            <div className="space-y-1.5">
              <label className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <FileWarning className="w-3.5 h-3.5" />
                <span>Cek Nama Berkas Unggahan</span>
              </label>
              <input
                type="text"
                value={testFileName}
                onChange={(e) => setTestFileName(e.target.value)}
                placeholder="Contoh: pengumuman.pdf atau shell.php.jpg"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F4374]"
              />
              {testFileName.trim() !== '' && (
                <div
                  className={`p-2 rounded-xl flex items-center gap-2 font-semibold ${
                    fileResult.safe
                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'bg-rose-500/10 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {fileResult.safe ? (
                    <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                  )}
                  <span>{fileResult.reason}</span>
                </div>
              )}
            </div>

            {/* Password Strength Checker */}
            <div className="space-y-1.5">
              <label className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5" />
                <span>Uji Kekuatan Kata Sandi Admin Baru</span>
              </label>
              <input
                type="password"
                value={testPassword}
                onChange={(e) => setTestPassword(e.target.value)}
                placeholder="Ketik contoh kata sandi untuk diuji (tidak disimpan)"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F4374]"
              />
              {pwStrength && (
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between font-bold">
                    <span className="text-slate-500 dark:text-slate-400">Kekuatan:</span>
                    <span
                      className={
                        pwStrength.score <= 2
                          ? 'text-rose-500'
                          : pwStrength.score === 3
                            ? 'text-amber-500'
                            : 'text-emerald-500'
                      }
                    >
                      {pwStrength.label}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        pwStrength.score <= 2
                          ? 'bg-rose-500'
                          : pwStrength.score === 3
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                      }`}
                      style={{ width: `${Math.min(100, pwStrength.score * 20)}%` }}
                    />
                  </div>
                  {pwStrength.tips.length > 0 && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Saran: {pwStrength.tips.join(' • ')}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Deployment Hardening Checklist */}
        <div className={cardCls}>
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Daftar Periksa Sebelum Go-Live
            </h3>
            <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-blue-500/15 text-[#0F4374] dark:text-sky-300">
              {completedCount}/{checklist.length} selesai
            </span>
          </div>

          <div className="space-y-2.5">
            {checklist.map((item) => (
              <label
                key={item.id}
                className={`flex items-start gap-3 p-3 rounded-2xl border cursor-pointer transition-colors ${
                  item.done
                    ? 'bg-emerald-500/10 border-emerald-500/30'
                    : isDarkMode
                      ? 'bg-slate-800/50 border-slate-700 hover:bg-slate-800'
                      : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <input
                  type="checkbox"
                  checked={item.done}
                  onChange={() => toggleChecklist(item.id)}
                  className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span
                  className={`text-xs leading-relaxed ${
                    item.done
                      ? 'text-emerald-800 dark:text-emerald-200 line-through'
                      : 'text-slate-700 dark:text-slate-200 font-medium'
                  }`}
                >
                  {item.label}
                </span>
              </label>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
