import React, { useMemo, useState } from 'react';
import {
  Database,
  Table2,
  Download,
  Search,
  Code2,
  Printer,
  FileSpreadsheet,
  FileText,
  Layers,
  ShieldCheck,
  CloudUpload,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Flame,
  RefreshCw,
  LogIn,
} from 'lucide-react';
import {
  PPDBApplicant,
  NewsItem,
  AlumniTestimonial,
  ActivityGalleryItem,
  SchoolIdentity,
  AdminUser,
  HeadmasterProfile,
} from '../../types';
import {
  FIREBASE_DATABASE_ID,
  FIREBASE_PROJECT_ID,
} from '../../firebase';
import { useFirebase } from '../../contexts/FirebaseContext';
import {
  seedPortalDataToFirestore,
  fetchLiveFirestoreCollectionCounts,
  FIRESTORE_SYNC_EVENT,
} from '../../services/firebaseService';
import {
  downloadMysqlXamppSqlFile,
  RAW_MYSQL_XAMPP_SQL,
} from '../../db/mysqlData';
import {
  loadStudentRoster,
  loadPromotionHistory,
  loadAllAttendanceRecords,
  computeMonthlyRecaps,
  loadWaSettings,
  loadWaLogs,
} from '../../data/attendanceData';
import { INITIAL_HEADMASTER_PROFILE, INITIAL_SCHOOL_IDENTITY } from '../../data/schoolData';
import {
  printBorderedReport,
  exportBorderedExcel,
  exportBorderedPdf,
} from '../../utils/reportExport';

interface AdminDatabaseSectionProps {
  newsList: NewsItem[];
  applicants: PPDBApplicant[];
  testimonials: AlumniTestimonial[];
  galleryItems: ActivityGalleryItem[];
  schoolInfo?: SchoolIdentity;
  headmaster?: HeadmasterProfile;
  adminUsers?: AdminUser[];
  onUpdateApplicants?: (updated: PPDBApplicant[]) => void;
  onUpdateNews?: (updated: NewsItem[]) => void;
  onUpdateSchoolInfo?: (updated: SchoolIdentity) => void;
  onUpdateTestimonials?: (updated: AlumniTestimonial[]) => void;
  onUpdateGallery?: (updated: ActivityGalleryItem[]) => void;
  onRefreshFromFirestore?: () => Promise<{ publicOnly: boolean; totalPulled: number }>;
  isDarkMode: boolean;
}

interface CollectionViewData {
  id: string;
  collectionName: string;
  label: string;
  access: string;
  headers: string[];
  rows: (string | number)[][];
}

const FIRESTORE_COLLECTIONS_SCHEMA = [
  {
    group: 'Identitas & Konten Publik',
    access: 'Baca Publik • Tulis Admin',
    items: ['school_identity', 'headmaster_profile', 'news', 'activity_gallery'],
  },
  {
    group: 'PPDB Online (PII Terpisah)',
    access: 'Kirim Publik • Baca/Edit Admin',
    items: ['ppdb_applicants', 'ppdb_status'],
  },
  {
    group: 'Testimoni Alumni',
    access: 'Baca Approved Publik • Moderasi Admin',
    items: ['alumni_testimonials'],
  },
  {
    group: 'Portal SIA & Presensi AI',
    access: 'Data Siswa PII Khusus Admin',
    items: ['sia_students', 'sia_attendance', 'sia_promotions'],
  },
  {
    group: 'Notifikasi WA 08.00 WIB',
    access: 'Khusus Admin Terverifikasi',
    items: ['wa_settings', 'wa_logs'],
  },
  {
    group: 'Keamanan & RBAC',
    access: 'Admin & Log Audit Immutabel',
    items: ['admins', 'security_checklists', 'auth_audit_logs'],
  },
];

export const AdminDatabaseSection: React.FC<AdminDatabaseSectionProps> = ({
  newsList,
  applicants,
  testimonials,
  galleryItems,
  schoolInfo,
  headmaster,
  adminUsers = [],
  onRefreshFromFirestore,
}) => {
  const {
    firestoreConnected,
    firestoreMessage,
    isFirestoreAdmin,
    firebaseUser,
    lastSyncAt,
    recheckConnection,
    signInWithGoogleAdmin,
  } = useFirebase();
  const [activeTab, setActiveTab] = useState<'explorer' | 'schema' | 'sync'>('explorer');
  const [selectedId, setSelectedId] = useState<string>('ppdb_applicants');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSeeding, setIsSeeding] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [isPulling, setIsPulling] = useState(false);
  const [isLinkingGoogle, setIsLinkingGoogle] = useState(false);
  const [syncVersion, setSyncVersion] = useState(0);
  const [liveCounts, setLiveCounts] = useState<Record<string, number> | null>(null);
  const [syncNotice, setSyncNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  React.useEffect(() => {
    const onSync = () => setSyncVersion((v) => v + 1);
    window.addEventListener(FIRESTORE_SYNC_EVENT, onSync);
    return () => window.removeEventListener(FIRESTORE_SYNC_EVENT, onSync);
  }, []);

  React.useEffect(() => {
    if (!firestoreConnected) return;
    let active = true;
    void fetchLiveFirestoreCollectionCounts(isFirestoreAdmin).then((counts) => {
      if (active) setLiveCounts(counts);
    });
    return () => {
      active = false;
    };
  }, [firestoreConnected, isFirestoreAdmin, syncVersion]);

  const studentRoster = useMemo(() => loadStudentRoster(), [syncVersion]);
  const promotionHistory = useMemo(() => loadPromotionHistory(), [syncVersion]);
  const attendanceRecords = useMemo(() => loadAllAttendanceRecords(), [syncVersion]);
  const monthlyRecaps = useMemo(() => computeMonthlyRecaps(attendanceRecords), [attendanceRecords]);
  const waSettings = useMemo(() => loadWaSettings(), [syncVersion]);
  const waLogs = useMemo(() => loadWaLogs(), [syncVersion]);

  const collections = useMemo<CollectionViewData[]>(
    () => [
      {
        id: 'ppdb_applicants',
        collectionName: 'ppdb_applicants',
        label: 'Pendaftar PPDB',
        access: 'PII Khusus Admin',
        headers: ['ID', 'NISN', 'Nama Lengkap', 'Asal Sekolah', 'Jurusan', 'Jalur', 'Rapor', 'Status'],
        rows: applicants.map((a) => [
          a.id,
          a.nisn,
          a.fullName,
          a.originSchool,
          a.firstMajor,
          a.track,
          a.avgReportScore,
          a.status,
        ]),
      },
      {
        id: 'sia_students',
        collectionName: 'sia_students',
        label: 'Siswa SIA',
        access: 'PII Khusus Admin',
        headers: ['ID', 'NIS', 'Nama', 'Kelas', 'Jurusan', 'Tahun Aktif', 'No WA Ortu', 'Status'],
        rows: studentRoster.map((s) => [
          s.id,
          s.nis,
          s.fullName,
          s.className,
          s.majorCode,
          s.academicYear,
          s.parentPhone || '-',
          s.status,
        ]),
      },
      {
        id: 'sia_attendance',
        collectionName: 'sia_attendance',
        label: 'Log Presensi AI',
        access: 'Baca Admin',
        headers: ['ID Siswa', 'Tanggal', 'Bulan', 'Jam', 'Status', 'Metode', 'AI Verified', 'Skor'],
        rows: attendanceRecords.map((r) => [
          r.studentId,
          r.attendanceDate,
          r.attendanceMonth,
          r.checkInTime || '-',
          r.status,
          r.attendanceMethod,
          r.aiVerified ? 'Ya' : 'Tidak',
          r.aiConfidence !== null ? `${r.aiConfidence.toFixed(1)}%` : '-',
        ]),
      },
      {
        id: 'sia_attendance_monthly',
        collectionName: 'sia_attendance (rekap)',
        label: 'Rekap Bulanan',
        access: 'Kalkulasi Otomatis',
        headers: ['Periode', 'Hari', 'Hadir', 'Terlambat', 'Sakit', 'Izin', 'Alpa', '% Hadir'],
        rows: monthlyRecaps.map((m) => [
          m.periodMonth,
          m.totalDays,
          m.totalHadir,
          m.totalTerlambat,
          m.totalSakit,
          m.totalIzin,
          m.totalAlpa,
          `${m.attendancePercentage.toFixed(1)}%`,
        ]),
      },
      {
        id: 'sia_promotions',
        collectionName: 'sia_promotions',
        label: 'Riwayat Kenaikan',
        access: 'Khusus Admin',
        headers: ['NIS', 'Nama Siswa', 'Kelas Asal', 'Kelas Tujuan', 'Aksi', 'Waktu'],
        rows: promotionHistory.map((p) => [
          p.nis,
          p.studentName,
          p.fromClass,
          p.toClass,
          p.actionType,
          p.createdAt,
        ]),
      },
      {
        id: 'wa_logs',
        collectionName: 'wa_logs',
        label: 'Log WA 08.00 WIB',
        access: 'PII Khusus Admin',
        headers: ['Tanggal', 'NIS', 'Nama', 'No WA Ortu', 'Presensi', 'Status Kirim'],
        rows: waLogs.map((l) => [
          l.notificationDate,
          l.nis,
          l.studentName,
          l.parentPhone,
          l.attendanceStatus,
          l.deliveryStatus,
        ]),
      },
      {
        id: 'news',
        collectionName: 'news',
        label: 'Berita & Warta',
        access: 'Publik (published)',
        headers: ['ID', 'Judul', 'Kategori', 'Penulis', 'Tanggal', 'Status'],
        rows: newsList.map((n) => [
          n.id,
          n.title,
          n.category,
          n.author,
          n.date,
          n.status || 'published',
        ]),
      },
      {
        id: 'alumni_testimonials',
        collectionName: 'alumni_testimonials',
        label: 'Testimoni Alumni',
        access: 'Publik (approved)',
        headers: ['ID', 'Nama', 'Angkatan', 'Jurusan', 'Perusahaan', 'Rating', 'Status'],
        rows: testimonials.map((t) => [
          t.id,
          t.name,
          t.graduationYear,
          t.major,
          t.company,
          `${t.rating}/5`,
          t.status,
        ]),
      },
      {
        id: 'activity_gallery',
        collectionName: 'activity_gallery',
        label: 'Galeri Kegiatan',
        access: 'Baca Publik',
        headers: ['ID', 'Judul', 'Jenis', 'Tanggal', 'Lokasi'],
        rows: galleryItems.map((g) => [g.id, g.title, g.activityType, g.date, g.location || '-']),
      },
      {
        id: 'admins',
        collectionName: 'admins',
        label: 'Akun Admin RBAC',
        access: 'Khusus Admin',
        headers: ['ID', 'Nama', 'Email', 'Role', 'Status'],
        rows: adminUsers.map((u) => [u.id, u.name, u.email, u.role, u.status || 'active']),
      },
    ],
    [
      applicants,
      studentRoster,
      attendanceRecords,
      monthlyRecaps,
      promotionHistory,
      waLogs,
      newsList,
      testimonials,
      galleryItems,
      adminUsers,
    ]
  );

  const selected = collections.find((c) => c.id === selectedId) || collections[0];
  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return selected.rows;
    return selected.rows.filter((row) => row.some((c) => String(c).toLowerCase().includes(q)));
  }, [selected, searchQuery]);

  const totalDocs = useMemo(
    () => collections.reduce((acc, c) => acc + c.rows.length, 0),
    [collections]
  );

  const handleSeedToFirestore = async () => {
    setSyncNotice(null);
    if (!isFirestoreAdmin) {
      setSyncNotice({
        type: 'error',
        text: 'Silakan login menggunakan Akun Google Admin (Firebase Auth) terlebih dahulu agar diizinkan menulis data awal ke Cloud Firestore.',
      });
      return;
    }

    setIsSeeding(true);
    try {
      const written = await seedPortalDataToFirestore({
        schoolInfo: schoolInfo || INITIAL_SCHOOL_IDENTITY,
        headmaster: headmaster || INITIAL_HEADMASTER_PROFILE,
        newsList,
        applicants,
        testimonials,
        galleryItems,
        students: studentRoster,
        attendance: attendanceRecords,
        waSettings,
      });
      const counts = await fetchLiveFirestoreCollectionCounts(isFirestoreAdmin);
      setLiveCounts(counts);
      setSyncNotice({
        type: 'success',
        text: `Berhasil menyinkronkan ${written} dokumen awal ke Firebase Cloud Firestore (${FIREBASE_PROJECT_ID}).`,
      });
    } catch (err) {
      setSyncNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menyinkronkan data ke Firestore.',
      });
    } finally {
      setIsSeeding(false);
    }
  };

  const handleTestConnection = async () => {
    setSyncNotice(null);
    setIsTesting(true);
    try {
      const res = await recheckConnection();
      const counts = await fetchLiveFirestoreCollectionCounts(isFirestoreAdmin);
      setLiveCounts(counts);
      const remoteTotal = Object.values(counts).reduce((a, b) => a + b, 0);
      setSyncNotice({
        type: res.connected ? 'success' : 'error',
        text: res.connected
          ? `${res.message} Terdeteksi ${remoteTotal} dokumen live di ${Object.keys(counts).length} koleksi yang dapat diakses.`
          : res.message,
      });
    } catch (err) {
      setSyncNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menguji koneksi Firestore.',
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handlePullFromFirestore = async () => {
    setSyncNotice(null);
    if (!onRefreshFromFirestore) return;
    setIsPulling(true);
    try {
      const res = await onRefreshFromFirestore();
      setSyncVersion((v) => v + 1);
      const counts = await fetchLiveFirestoreCollectionCounts(isFirestoreAdmin);
      setLiveCounts(counts);
      setSyncNotice({
        type: 'success',
        text: res.publicOnly
          ? 'Data publik berhasil ditarik dari Firestore. Tautkan Akun Google Admin untuk menarik koleksi PPDB, SIA & WA.'
          : `Berhasil menarik ${res.totalPulled} dokumen admin terbaru dari Cloud Firestore ke website.`,
      });
    } catch (err) {
      setSyncNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menarik data dari Cloud Firestore.',
      });
    } finally {
      setIsPulling(false);
    }
  };

  const handleLinkGoogleAdmin = async () => {
    setSyncNotice(null);
    setIsLinkingGoogle(true);
    try {
      const admin = await signInWithGoogleAdmin();
      const counts = await fetchLiveFirestoreCollectionCounts(true);
      setLiveCounts(counts);
      setSyncNotice({
        type: 'success',
        text: `Akun Google ${admin.email} berhasil ditautkan! Akses baca/tulis penuh ke Firebase Cloud Firestore aktif.`,
      });
      if (onRefreshFromFirestore) {
        void onRefreshFromFirestore();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menautkan akun Google.';
      if (!msg.toLowerCase().includes('popup-closed')) {
        setSyncNotice({ type: 'error', text: msg });
      }
    } finally {
      setIsLinkingGoogle(false);
    }
  };

  const buildReportOptions = () => ({
    title: `KOLEKSI FIRESTORE: ${selected.collectionName.toUpperCase()}`,
    subtitle: selected.label,
    fileName: `firestore_${selected.id}`,
    headers: selected.headers,
    rows: filteredRows,
    orientation: 'landscape' as const,
    schoolName: schoolInfo?.name || 'SMK YAPEK GOMBONG',
    filterInfo: `Project: ${FIREBASE_PROJECT_ID} • Koleksi: ${selected.collectionName}`,
    summaryItems: [
      { label: 'Engine', value: 'Firebase Firestore' },
      { label: 'Project ID', value: FIREBASE_PROJECT_ID },
      { label: 'Dokumen', value: filteredRows.length },
      { label: 'Akses', value: selected.access },
    ],
  });

  return (
    <div className="space-y-6">
      {/* Banner Utama Firebase Firestore */}
      <div className="rounded-3xl border border-amber-500/30 bg-gradient-to-r from-[#0F4374] via-[#134e85] to-amber-600 text-white p-6 sm:p-8 shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase bg-amber-400 text-slate-950">
                <Flame className="w-3.5 h-3.5" />
                <span>Database Utama: Firebase Cloud Firestore</span>
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                  firestoreConnected
                    ? 'bg-emerald-500/25 text-emerald-100 border border-emerald-300/40'
                    : 'bg-white/15 text-amber-100'
                }`}
              >
                {firestoreMessage}
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
              Pusat Database Firebase Sekolah
            </h2>
            <p className="text-xs sm:text-sm text-blue-100 leading-relaxed">
              Seluruh data portal (PPDB, Siswa SIA, Presensi Kamera AI, Kenaikan Kelas, Notifikasi WA 08.00 WIB, Berita, Galeri, Testimoni, Identitas &amp; Admin RBAC) kini tersimpan di <strong>Cloud Firestore</strong> (<code>{FIREBASE_PROJECT_ID}</code>) dengan aturan keamanan aktif.
            </p>
            <div className="text-[11px] font-mono text-amber-200/95">
              Database ID: {FIREBASE_DATABASE_ID}
              {lastSyncAt ? ` • Sinkronisasi terakhir: ${lastSyncAt}` : ''}
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-2">
              <button
                type="button"
                disabled={isTesting}
                onClick={() => void handleTestConnection()}
                className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5 border border-white/25 disabled:opacity-60"
              >
                {isTesting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />}
                <span>Uji Koneksi Live</span>
              </button>
              {onRefreshFromFirestore && (
                <button
                  type="button"
                  disabled={isPulling}
                  onClick={() => void handlePullFromFirestore()}
                  className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black flex items-center gap-1.5 disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isPulling ? 'animate-spin' : ''}`} />
                  <span>Tarik Data Live</span>
                </button>
              )}
              {!isFirestoreAdmin && (
                <button
                  type="button"
                  disabled={isLinkingGoogle}
                  onClick={() => void handleLinkGoogleAdmin()}
                  className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center gap-1.5 disabled:opacity-60"
                >
                  {isLinkingGoogle ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LogIn className="w-3.5 h-3.5" />}
                  <span>Hubungkan Google Admin</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 flex-shrink-0">
            <div className="p-3.5 rounded-2xl bg-white/10 backdrop-blur border border-white/20 text-center">
              <div className="text-2xl font-black text-amber-300">15</div>
              <div className="text-[10px] font-semibold text-blue-100 uppercase">Koleksi</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-white/10 backdrop-blur border border-white/20 text-center">
              <div className="text-2xl font-black text-emerald-300">
                {liveCounts ? Object.values(liveCounts).reduce((a, b) => a + b, 0) : '—'}
              </div>
              <div className="text-[10px] font-semibold text-blue-100 uppercase">Di Server</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-white/10 backdrop-blur border border-white/20 text-center">
              <div className="text-2xl font-black text-sky-200">{totalDocs}</div>
              <div className="text-[10px] font-semibold text-blue-100 uppercase">Tampilan</div>
            </div>
          </div>
        </div>
      </div>

      {syncNotice && (
        <div
          className={`p-4 rounded-2xl border text-xs font-semibold flex items-start gap-2.5 ${
            syncNotice.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
          }`}
        >
          {syncNotice.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          )}
          <span>{syncNotice.text}</span>
        </div>
      )}

      {!isFirestoreAdmin && (
        <div className="p-4 rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <strong>Mode Baca Publik Aktif</strong> — Anda masuk tanpa sesi Firebase Google Auth{firebaseUser?.email ? ` (${firebaseUser.email})` : ''}. Hubungkan <strong>junimistikos@gmail.com</strong> untuk mengaktifkan akses baca &amp; tulis penuh ke Cloud Firestore.
          </div>
          <button
            type="button"
            disabled={isLinkingGoogle}
            onClick={() => void handleLinkGoogleAdmin()}
            className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black whitespace-nowrap flex items-center gap-1.5 self-start sm:self-auto"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Tautkan junimistikos@gmail.com</span>
          </button>
        </div>
      )}

      {/* Tab Navigasi */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setActiveTab('explorer')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-bold whitespace-nowrap flex items-center gap-2 transition-all ${
            activeTab === 'explorer'
              ? 'bg-[#0F4374] text-white shadow-md'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
          }`}
        >
          <Table2 className="w-4 h-4 text-amber-400" />
          <span>Jelajah Koleksi Firestore</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('schema')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-bold whitespace-nowrap flex items-center gap-2 transition-all ${
            activeTab === 'schema'
              ? 'bg-[#0F4374] text-white shadow-md'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
          }`}
        >
          <Layers className="w-4 h-4 text-amber-400" />
          <span>Struktur &amp; Keamanan Rules</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('sync')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-bold whitespace-nowrap flex items-center gap-2 transition-all ${
            activeTab === 'sync'
              ? 'bg-[#0F4374] text-white shadow-md'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
          }`}
        >
          <CloudUpload className="w-4 h-4 text-amber-400" />
          <span>Sinkronisasi &amp; Cadangan</span>
        </button>
      </div>

      {/* TAB 1: JELAJAH KOLEKSI */}
      {activeTab === 'explorer' && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex flex-wrap gap-2">
              {collections.map((c) => {
                const remoteCount = liveCounts?.[c.id];
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(c.id);
                      setSearchQuery('');
                    }}
                    title={
                      remoteCount !== undefined
                        ? `Tampilan: ${c.rows.length} • Di Cloud Firestore: ${remoteCount}`
                        : `Tampilan: ${c.rows.length}`
                    }
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-all flex items-center gap-1.5 ${
                      selectedId === c.id
                        ? 'bg-[#0F4374] text-white border-[#0F4374]'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <code className="text-[10px]">{c.collectionName}</code>
                    <span className="px-1.5 rounded-full bg-black/15 text-[10px]">{c.rows.length}</span>
                    {remoteCount !== undefined && (
                      <span className="px-1.5 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[9px] font-black">
                        cloud: {remoteCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Cari dokumen di ${selected.collectionName}...`}
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs focus:ring-2 focus:ring-[#0F4374] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => printBorderedReport(buildReportOptions())}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportBorderedExcel(buildReportOptions())}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Excel (.xls)</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportBorderedPdf(buildReportOptions())}
                  className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>PDF</span>
                </button>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 uppercase text-[10px] font-bold">
                <tr>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center w-10">No</th>
                  {selected.headers.map((header) => (
                    <th key={header} className="py-3 px-3.5 border border-slate-200 dark:border-slate-700 whitespace-nowrap">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={selected.headers.length + 1}
                      className="py-8 text-center text-slate-400 border border-slate-200 dark:border-slate-700"
                    >
                      Tidak ada dokumen yang cocok.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row, rIdx) => (
                    <tr
                      key={rIdx}
                      className="odd:bg-white even:bg-slate-50/50 dark:odd:bg-slate-900 dark:even:bg-slate-900/60"
                    >
                      <td className="py-2.5 px-3 border border-slate-200 dark:border-slate-700 text-center font-mono text-slate-500">
                        {rIdx + 1}
                      </td>
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className="py-2.5 px-3.5 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 whitespace-nowrap"
                        >
                          {String(cell)}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="px-5 py-3 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>
              Koleksi: <strong>{selected.collectionName}</strong> • Kebijakan: {selected.access}
            </span>
            <span>Menampilkan {filteredRows.length} dari {selected.rows.length} dokumen</span>
          </div>
        </div>
      )}

      {/* TAB 2: STRUKTUR & RULES */}
      {activeTab === 'schema' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {FIRESTORE_COLLECTIONS_SCHEMA.map((sec) => (
            <div
              key={sec.group}
              className="p-5 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{sec.group}</h3>
                  <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                    {sec.access}
                  </p>
                </div>
                <ShieldCheck className="w-4 h-4 text-[#0F4374] dark:text-sky-400 flex-shrink-0" />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {sec.items.map((item) => (
                  <code
                    key={item}
                    className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[#0F4374] dark:text-sky-300 text-[10px] font-semibold"
                  >
                    /{item}
                  </code>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: SINKRONISASI & CADANGAN */}
      {activeTab === 'sync' && (
        <div className="space-y-4">

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-6 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3 shadow-sm">
              <div className="flex items-center gap-2 font-bold text-sm text-slate-900 dark:text-white">
                <CloudUpload className="w-5 h-5 text-amber-500" />
                <span>Sinkronisasi Data Awal ke Cloud Firestore</span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Unggah data awal identitas sekolah, sambutan kepala sekolah, berita, galeri, testimoni, sampel PPDB, data siswa SIA, dan pengaturan WA 08.00 WIB ke Cloud Firestore (maksimal 10 dokumen per koleksi agar hemat kuota).
              </p>
              <button
                type="button"
                disabled={isSeeding}
                onClick={() => void handleSeedToFirestore()}
                className="w-full py-2.5 px-4 rounded-xl bg-[#0F4374] hover:bg-blue-900 disabled:opacity-60 text-white font-bold text-xs flex items-center justify-center gap-2"
              >
                {isSeeding ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Menyinkronkan ke Firestore...</span>
                  </>
                ) : (
                  <>
                    <Database className="w-4 h-4 text-amber-300" />
                    <span>Seed Data Awal ke Firestore</span>
                  </>
                )}
              </button>
              {!isFirestoreAdmin && (
                <p className="text-[11px] text-amber-600 dark:text-amber-400">
                  * Memerlukan sesi login Google Admin terverifikasi agar Firestore Rules mengizinkan penulisan.
                </p>
              )}
            </div>

            <div className="p-6 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3 shadow-sm">
              <div className="flex items-center gap-2 font-bold text-sm text-slate-900 dark:text-white">
                <Code2 className="w-5 h-5 text-slate-600 dark:text-slate-300" />
                <span>Arsip Skema SQL (Opsional PHP / XAMPP)</span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Database utama aplikasi web ini sudah beralih penuh ke Firebase Firestore. File SQL tetap tersedia apabila Anda memerlukan arsip ekspor untuk versi PHP Native.
              </p>
              <button
                type="button"
                onClick={() => downloadMysqlXamppSqlFile()}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>Unduh Arsip .SQL ({RAW_MYSQL_XAMPP_SQL.split('\n').length} baris)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
