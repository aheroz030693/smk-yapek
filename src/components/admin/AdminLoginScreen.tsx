import React, { useState, useEffect, useMemo } from 'react';
import { SchoolLogo } from '../SchoolLogo';
import { AdminUser } from '../../types';
import { ADMIN_USERS, DEFAULT_ROLE_PERMISSIONS } from '../../data/schoolData';
import { useFirebase } from '../../contexts/FirebaseContext';
import { BOOTSTRAP_SUPER_ADMIN_EMAIL } from '../../firebase';
import { recordAuthAuditLogToFirestore } from '../../services/firebaseService';
import {
  loadAdminAuthLogs,
  recordAdminAuthLog,
  AdminAuthLogEntry,
  safeImageSrc,
} from '../../utils/security';
import {
  ShieldCheck,
  Lock,
  Eye,
  EyeOff,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Users,
  Search,
  History,
  UserCheck,
  UserX,
  Loader2,
  Database,
  Globe,
} from 'lucide-react';

interface AdminLoginScreenProps {
  onLoginSuccess: (user: AdminUser) => void;
  onBackToHome: () => void;
  isDarkMode: boolean;
  adminUsers?: AdminUser[];
}

export const AdminLoginScreen: React.FC<AdminLoginScreenProps> = ({
  onLoginSuccess,
  onBackToHome,
  isDarkMode,
  adminUsers = ADMIN_USERS,
}) => {
  const { signInWithGoogleAdmin, setServerAdminToken, firestoreConnected } = useFirebase();

  const [authTab, setAuthTab] = useState<'google' | 'passcode'>('google');
  const [passcodeStatus, setPasscodeStatus] = useState<'loading' | 'configured' | 'unset'>('loading');
  const [passcodeSource, setPasscodeSource] = useState<'env' | 'claimed' | 'unset'>('unset');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const [accountSearch, setAccountSearch] = useState('');
  const [sideTab, setSideTab] = useState<'accounts' | 'logs'>('accounts');
  const [authLogs, setAuthLogs] = useState<AdminAuthLogEntry[]>(() => loadAdminAuthLogs());

  useEffect(() => {
    let active = true;
    fetch('/api/admin/auth/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) {
          if (active) setPasscodeStatus('unset');
          return;
        }
        setPasscodeSource(data.source || 'unset');
        setPasscodeStatus(data.configured ? 'configured' : 'unset');
      })
      .catch(() => {
        if (active) setPasscodeStatus('unset');
      });
    return () => {
      active = false;
    };
  }, []);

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

  const pushAudit = (email: string, event: AdminAuthLogEntry['event'], detail: string) => {
    const updated = recordAdminAuthLog(email, event, detail);
    setAuthLogs(updated);
    if (updated[0]) {
      void recordAuthAuditLogToFirestore(updated[0]);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setIsLoading(true);
    try {
      const admin = await signInWithGoogleAdmin();
      pushAudit(admin.email, 'LOGIN_SUCCESS', 'Login berhasil melalui Firebase Google Sign-In.');
      setInfoMsg(`Berhasil masuk sebagai ${admin.name} (${admin.role}).`);
      onLoginSuccess(admin);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk dengan Google.';
      if (!msg.toLowerCase().includes('popup-closed')) {
        pushAudit('google-oauth', 'LOGIN_FAILED', msg.slice(0, 180));
        setErrorMsg(msg);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handlePasscodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (passcodeStatus === 'unset') {
      if (password.length < 8) {
        setErrorMsg('Sandi Super Admin minimal harus 8 karakter.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Konfirmasi sandi tidak cocok.');
        return;
      }
      setIsLoading(true);
      try {
        const res = await fetch('/api/admin/auth/claim', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password }),
        });
        const data = await res.json();
        if (!res.ok || !data?.success) {
          setErrorMsg(data?.error || 'Gagal menyimpan sandi Super Admin.');
          return;
        }
        setServerAdminToken(data.token || null);
        setPasscodeStatus('configured');
        setPasscodeSource('claimed');
        setPassword('');
        setConfirmPassword('');
        pushAudit(
          BOOTSTRAP_SUPER_ADMIN_EMAIL,
          'LOGIN_SUCCESS',
          'Pengaturan awal sandi Super Admin server-side berhasil.'
        );
        onLoginSuccess({
          id: 'super-admin-server',
          name: 'Super Admin SMK YAPEK',
          email: BOOTSTRAP_SUPER_ADMIN_EMAIL,
          role: 'Super Admin CMS',
          avatar: '/logo-emblem.svg',
          department: 'Unit Sistem Informasi & IT Center',
          status: 'active',
          permissions: DEFAULT_ROLE_PERMISSIONS['Super Admin CMS'],
          lastLogin: new Intl.DateTimeFormat('id-ID', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          }).format(new Date()) + ' WIB',
        });
      } catch {
        setErrorMsg('Tidak dapat menghubungi server autentikasi.');
      } finally {
        setIsLoading(false);
      }
      return;
    }

    if (!password) {
      setErrorMsg('Masukkan sandi Super Admin.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch('/api/admin/auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (data?.needsSetup) {
        setPasscodeStatus('unset');
        setErrorMsg(data.error);
        return;
      }
      if (!res.ok || !data?.success) {
        pushAudit(
          BOOTSTRAP_SUPER_ADMIN_EMAIL,
          'LOGIN_FAILED',
          data?.error || 'Sandi Super Admin tidak cocok.'
        );
        setErrorMsg(data?.error || 'Sandi Super Admin tidak sesuai.');
        return;
      }

      setServerAdminToken(data.token || null);
      setPassword('');
      pushAudit(
        BOOTSTRAP_SUPER_ADMIN_EMAIL,
        'LOGIN_SUCCESS',
        'Login sandi Super Admin server-side berhasil.'
      );
      onLoginSuccess({
        id: 'super-admin-server',
        name: 'Super Admin SMK YAPEK',
        email: BOOTSTRAP_SUPER_ADMIN_EMAIL,
        role: 'Super Admin CMS',
        avatar: '/logo-emblem.svg',
        department: 'Unit Sistem Informasi & IT Center',
        status: 'active',
        permissions: DEFAULT_ROLE_PERMISSIONS['Super Admin CMS'],
        lastLogin: new Intl.DateTimeFormat('id-ID', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }).format(new Date()) + ' WIB',
      });
    } catch {
      setErrorMsg('Gagal memverifikasi sandi ke server.');
    } finally {
      setIsLoading(false);
    }
  };

  const roleBadgeClass = (role: AdminUser['role']) => {
    if (role === 'Super Admin CMS') {
      return 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-sky-300 border-blue-200 dark:border-blue-800';
    }
    if (role === 'Kepala Sekolah') {
      return 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border-amber-200 dark:border-amber-800';
    }
    return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
  };

  return (
    <div
      className={`min-h-[88vh] py-10 px-4 sm:px-6 lg:px-8 flex items-center justify-center ${
        isDarkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-100 text-slate-900'
      }`}
    >
      <div className="w-full max-w-5xl space-y-5">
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
            <Database className={`w-3.5 h-3.5 ${firestoreConnected ? 'text-emerald-500' : 'text-amber-500'}`} />
            <span>
              {firestoreConnected ? 'Firebase Firestore Aktif' : 'Menghubungkan Firebase...'} • {activeAccountCount}/{adminUsers.length} Akun
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* KOLOM KIRI: LOGIN FIREBASE & SANDI SUPER ADMIN */}
          <div className="lg:col-span-6 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 sm:p-9 shadow-xl relative overflow-hidden flex flex-col justify-between">
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#0F4374] via-amber-400 to-emerald-500" />

            <div className="space-y-6">
              <div className="text-center space-y-2.5">
                <div className="flex justify-center">
                  <SchoolLogo variant={isDarkMode ? 'dark' : 'light'} size="md" />
                </div>
                <div>
                  <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-blue-50 dark:bg-blue-950/70 text-[#0F4374] dark:text-sky-300 border border-blue-200 dark:border-blue-800">
                    Firebase Auth • Cloud Firestore
                  </span>
                  <h1 className="mt-2 text-2xl font-black tracking-tight text-slate-900 dark:text-white">
                    Login Administrator
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Masuk dengan akun Google terdaftar untuk akses penuh Cloud Firestore, atau gunakan sandi Super Admin server.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('google');
                    setErrorMsg(null);
                  }}
                  className={`py-2 rounded-xl flex items-center justify-center gap-1.5 transition-all ${
                    authTab === 'google'
                      ? 'bg-[#0F4374] text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Google (Utama)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('passcode');
                    setErrorMsg(null);
                  }}
                  className={`py-2 rounded-xl flex items-center justify-center gap-1.5 transition-all ${
                    authTab === 'passcode'
                      ? 'bg-[#0F4374] text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Sandi Super Admin</span>
                </button>
              </div>

              {errorMsg && (
                <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {infoMsg && !errorMsg && (
                <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-semibold flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span>{infoMsg}</span>
                </div>
              )}

              {authTab === 'google' ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 text-xs text-slate-700 dark:text-slate-200 space-y-1.5">
                    <div className="font-bold text-[#0F4374] dark:text-sky-300 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4" />
                      <span>Akses Penuh Cloud Firestore (Direkomendasikan)</span>
                    </div>
                    <p className="text-[11px] leading-relaxed">
                      Akun Super Admin awal: <code className="font-mono font-bold">{BOOTSTRAP_SUPER_ADMIN_EMAIL}</code>. Staff lain dapat ditambahkan pada menu <strong>Hak Akses &amp; Akun Admin</strong>.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleGoogleSignIn()}
                    disabled={isLoading}
                    className="w-full py-3.5 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-[#0F4374] to-[#17528a] hover:from-[#0c365d] hover:to-[#0F4374] shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Menghubungkan ke Firebase Auth...</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4 text-amber-400" />
                        <span>Hubungkan Google Admin ({BOOTSTRAP_SUPER_ADMIN_EMAIL})</span>
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <form onSubmit={(e) => void handlePasscodeSubmit(e)} className="space-y-4" autoComplete="off">
                  <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed">
                    {passcodeStatus === 'loading' ? (
                      <span>Memeriksa konfigurasi sandi server...</span>
                    ) : passcodeStatus === 'unset' ? (
                      <span>
                        <strong>Pengaturan Awal:</strong> Atur sandi Super Admin sekali ini (disimpan terenkripsi <code>scrypt</code> di server). Untuk produksi, tambahkan secret <code>SUPER_ADMIN_PASSWORD</code> di <strong>Settings → Secrets</strong>.
                      </span>
                    ) : (
                      <span>
                        Verifikasi sandi dilakukan secara aman di server ({passcodeSource === 'env' ? 'Environment Secret' : 'Sandi Terklaim'}). Untuk menulis langsung ke Firestore, gunakan juga tab <strong>Google (Utama)</strong>.
                      </span>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      {passcodeStatus === 'unset' ? 'Buat Sandi Super Admin Baru' : 'Sandi Super Admin'}
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Masukkan sandi Super Admin"
                        className="w-full pl-10 pr-11 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4374]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        aria-label="Tampilkan atau sembunyikan sandi"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {passcodeStatus === 'unset' && (
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                        Ulangi Sandi Super Admin
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Ketik ulang sandi"
                          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F4374]"
                        />
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isLoading || passcodeStatus === 'loading'}
                    className="w-full py-3 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-[#0F4374] to-[#17528a] hover:from-[#0c365d] hover:to-[#0F4374] shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Memverifikasi...</span>
                      </>
                    ) : (
                      <>
                        <KeyRound className="w-4 h-4 text-amber-400" />
                        <span>
                          {passcodeStatus === 'unset'
                            ? 'Simpan & Masuk Dashboard'
                            : 'Verifikasi & Masuk Dashboard'}
                        </span>
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-3 gap-2 text-center text-[10px] font-bold text-slate-500">
              <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                <div className="text-[#0F4374] dark:text-sky-400">Firebase</div>
                <div>Cloud Firestore</div>
              </div>
              <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                <div className="text-emerald-600 dark:text-emerald-400">scrypt + HMAC</div>
                <div>Server Verified</div>
              </div>
              <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                <div className="text-amber-600 dark:text-amber-400">30 Menit</div>
                <div>Auto-Logout</div>
              </div>
            </div>
          </div>

          {/* KOLOM KANAN: DAFTAR AKUN & LOG AUDIT */}
          <div className="lg:col-span-6 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xl flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#0F4374] dark:text-sky-400" />
                  <span>Direktori Akun Admin</span>
                </h2>
                <p className="text-[11px] text-slate-500">
                  Hak akses (RBAC) dikendalikan langsung oleh aturan keamanan Firestore.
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
                  {filteredAccounts.map((user) => {
                    const isActive = user.status !== 'inactive';
                    return (
                      <div
                        key={user.id}
                        className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-between gap-3"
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
                              <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${roleBadgeClass(user.role)}`}>
                                {user.role}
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
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1 flex-1">
                {authLogs.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-400">
                    Belum ada riwayat login yang tercatat.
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
    </div>
  );
};
