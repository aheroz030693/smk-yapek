import React, { useMemo, useState } from 'react';
import {
  Database,
  Table2,
  Download,
  Copy,
  Check,
  Search,
  Code2,
  Server,
  Printer,
  FileSpreadsheet,
  FileText,
  Layers,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import {
  PPDBApplicant,
  NewsItem,
  AlumniTestimonial,
  ActivityGalleryItem,
  SchoolIdentity,
  AdminUser,
} from '../../types';
import {
  downloadMysqlXamppSqlFile,
  RAW_MYSQL_XAMPP_SQL,
  RAW_PHP_KONEKSI,
  RAW_PHP_PPDB,
  downloadFileContent,
} from '../../db/mysqlData';
import {
  loadStudentRoster,
  loadPromotionHistory,
  loadAllAttendanceRecords,
  computeMonthlyRecaps,
  loadWaSettings,
  loadWaLogs,
} from '../../data/attendanceData';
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
  adminUsers?: AdminUser[];
  onUpdateApplicants?: (updated: PPDBApplicant[]) => void;
  onUpdateNews?: (updated: NewsItem[]) => void;
  onUpdateSchoolInfo?: (updated: SchoolIdentity) => void;
  onUpdateTestimonials?: (updated: AlumniTestimonial[]) => void;
  onUpdateGallery?: (updated: ActivityGalleryItem[]) => void;
  isDarkMode: boolean;
}

interface MysqlTableViewData {
  id: string;
  tableName: string;
  label: string;
  group: string;
  headers: string[];
  rows: (string | number)[][];
}

const SCHEMA_GROUPS = [
  { group: 'Profil & Jurusan', items: ['school_identity', 'headmaster_profile', 'majors'] },
  { group: 'Berita & Lampiran', items: ['news', 'news_attachments', 'news_content_images'] },
  { group: 'PPDB & BKK', items: ['ppdb_applicants', 'job_postings', 'bkk_applications'] },
  { group: 'Alumni & Galeri', items: ['alumni_testimonials', 'activity_gallery'] },
  {
    group: 'Portal Akademik (SIA)',
    items: [
      'sia_students',
      'sia_student_promotions',
      'sia_schedules',
      'sia_grades',
      'sia_attendance',
      'sia_attendance_monthly_recap',
      'wa_notification_settings',
      'wa_notification_logs',
      'sia_materials',
    ],
  },
  { group: 'Instagram & Kontak', items: ['instagram_profile', 'instagram_posts', 'contact_messages'] },
  { group: 'Admin RBAC & OTP', items: ['admin_roles', 'admin_users', 'admin_verification_codes'] },
  { group: 'Analitik & Trafik', items: ['daily_traffic', 'traffic_sources', 'top_pages_traffic', 'visitor_logs'] },
  {
    group: '7 SQL Views Laporan',
    items: [
      'v_ppdb_summary',
      'v_news_summary',
      'v_bkk_jobs_with_applicants',
      'v_sia_student_grades',
      'v_sia_attendance_summary',
      'v_sia_monthly_attendance_recap',
      'v_sia_class_monthly_attendance_recap',
    ],
  },
  {
    group: '3 Triggers Otomatis',
    items: [
      'trg_sia_attendance_after_insert',
      'trg_sia_attendance_after_update',
      'trg_sia_attendance_after_delete',
    ],
  },
];

export const AdminDatabaseSection: React.FC<AdminDatabaseSectionProps> = ({
  newsList,
  applicants,
  testimonials,
  galleryItems,
  schoolInfo,
  adminUsers = [],
}) => {
  const [activeTab, setActiveTab] = useState<'explorer' | 'schema' | 'sql_download'>('explorer');
  const [selectedTableId, setSelectedTableId] = useState<string>('ppdb_applicants');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const studentRoster = useMemo(() => loadStudentRoster(), []);
  const promotionHistory = useMemo(() => loadPromotionHistory(), []);
  const attendanceRecords = useMemo(() => loadAllAttendanceRecords(), []);
  const monthlyRecaps = useMemo(() => computeMonthlyRecaps(attendanceRecords), [attendanceRecords]);
  const waSettings = useMemo(() => loadWaSettings(), []);
  const waLogs = useMemo(() => loadWaLogs(), []);

  const tables = useMemo<MysqlTableViewData[]>(
    () => [
      {
        id: 'ppdb_applicants',
        tableName: 'ppdb_applicants',
        label: 'Pendaftar PPDB',
        group: 'Kesiswaan',
        headers: ['ID Registrasi', 'NISN', 'Nama Lengkap', 'Asal Sekolah', 'Jurusan 1', 'Jalur', 'Rapor', 'Status', 'Diverifikasi Oleh'],
        rows: applicants.map((a) => [
          a.id,
          a.nisn,
          a.fullName,
          a.originSchool,
          a.firstMajor,
          a.track,
          a.avgReportScore,
          a.status,
          a.verifiedBy || '-',
        ]),
      },
      {
        id: 'sia_students',
        tableName: 'sia_students',
        label: 'Data Siswa SIA',
        group: 'Akademik',
        headers: ['ID Siswa', 'NIS', 'Nama Lengkap', 'Kelas', 'Jurusan', 'Tahun Aktif', 'No WA Ortu', 'Foto AI', 'Wali Kelas', 'Status'],
        rows: studentRoster.map((s) => [
          s.id,
          s.nis,
          s.fullName,
          s.className,
          s.majorCode,
          s.academicYear,
          s.parentPhone || '-',
          s.facePhotoUrl ? 'Terdaftar' : 'Belum',
          s.homeroomTeacher,
          s.status,
        ]),
      },
      {
        id: 'sia_student_promotions',
        tableName: 'sia_student_promotions',
        label: 'Riwayat Kenaikan Kelas',
        group: 'Akademik',
        headers: ['ID', 'NIS', 'Nama Siswa', 'Kelas Asal', 'Kelas Tujuan', 'Tahun Asal', 'Tahun Tujuan', 'Aksi', 'Waktu'],
        rows: promotionHistory.map((p) => [
          p.id,
          p.nis,
          p.studentName,
          p.fromClass,
          p.toClass,
          p.fromAcademicYear,
          p.toAcademicYear,
          p.actionType,
          p.createdAt,
        ]),
      },
      {
        id: 'sia_attendance',
        tableName: 'sia_attendance',
        label: 'Log Presensi Harian',
        group: 'Akademik',
        headers: ['ID Siswa', 'Tanggal', 'Bulan', 'Jam Masuk', 'Status', 'Metode', 'AI Verified', 'Skor AI (%)'],
        rows: attendanceRecords.map((r) => [
          r.studentId,
          r.attendanceDate,
          r.attendanceMonth,
          r.checkInTime || '-',
          r.status,
          r.attendanceMethod,
          r.aiVerified ? 'Ya' : 'Tidak',
          r.aiConfidence !== null ? r.aiConfidence.toFixed(1) : '-',
        ]),
      },
      {
        id: 'sia_attendance_monthly_recap',
        tableName: 'sia_attendance_monthly_recap',
        label: 'Rekap Presensi Bulanan',
        group: 'Akademik',
        headers: ['Periode', 'Total Hari', 'Hadir', 'Terlambat', 'Sakit', 'Izin', 'Alpa', 'AI Verified', '% Hadir'],
        rows: monthlyRecaps.map((m) => [
          m.periodMonth,
          m.totalDays,
          m.totalHadir,
          m.totalTerlambat,
          m.totalSakit,
          m.totalIzin,
          m.totalAlpa,
          m.totalAiVerified,
          `${m.attendancePercentage.toFixed(1)}%`,
        ]),
      },
      {
        id: 'wa_notification_settings',
        tableName: 'wa_notification_settings',
        label: 'Pengaturan WA 08.00 WIB',
        group: 'Akademik',
        headers: ['Jadwal (WIB)', 'Zona Waktu', 'Aktif', 'Kirim Hadir', 'Kirim Tidak Hadir', 'Terakhir Jalan'],
        rows: [[
          waSettings.scheduleTime,
          'Asia/Jakarta',
          waSettings.enabled ? 'Ya' : 'Tidak',
          waSettings.notifyPresent ? 'Ya' : 'Tidak',
          waSettings.notifyAbsent ? 'Ya' : 'Tidak',
          waSettings.lastRunDate || 'Belum',
        ]],
      },
      {
        id: 'wa_notification_logs',
        tableName: 'wa_notification_logs',
        label: 'Log Notifikasi WA Ortu',
        group: 'Akademik',
        headers: ['Tanggal', 'Jadwal', 'NIS', 'Nama Siswa', 'Kelas', 'No WA Ortu', 'Presensi', 'Status Kirim'],
        rows: waLogs.map((l) => [
          l.notificationDate,
          l.scheduledTime,
          l.nis,
          l.studentName,
          l.className,
          l.parentPhone,
          l.attendanceStatus,
          l.deliveryStatus,
        ]),
      },
      {
        id: 'news',
        tableName: 'news',
        label: 'Berita & Warta',
        group: 'Publikasi',
        headers: ['ID', 'Judul Berita', 'Kategori', 'Penulis', 'Tanggal', 'Views', 'Status'],
        rows: newsList.map((n) => [
          n.id,
          n.title,
          n.category,
          n.author,
          n.date,
          n.views,
          n.status || 'published',
        ]),
      },
      {
        id: 'alumni_testimonials',
        tableName: 'alumni_testimonials',
        label: 'Testimoni Alumni',
        group: 'Alumni',
        headers: ['ID', 'Nama Alumni', 'Angkatan', 'Jurusan', 'Perusahaan', 'Rating', 'Status'],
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
        tableName: 'activity_gallery',
        label: 'Galeri Kegiatan',
        group: 'Dokumentasi',
        headers: ['ID', 'Judul Kegiatan', 'Jenis', 'Tanggal', 'Lokasi'],
        rows: galleryItems.map((g) => [g.id, g.title, g.activityType, g.date, g.location || '-']),
      },
      {
        id: 'admin_users',
        tableName: 'admin_users',
        label: 'Akun Admin RBAC',
        group: 'Sistem',
        headers: ['ID', 'Nama', 'Email', 'Role', 'Unit Kerja', 'Status'],
        rows: adminUsers.map((u) => [
          u.id,
          u.name,
          u.email,
          u.role,
          u.department || '-',
          u.status || 'active',
        ]),
      },
    ],
    [applicants, studentRoster, promotionHistory, attendanceRecords, monthlyRecaps, waSettings, waLogs, newsList, testimonials, galleryItems, adminUsers]
  );

  const selectedTable = tables.find((t) => t.id === selectedTableId) || tables[0];

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return selectedTable.rows;
    return selectedTable.rows.filter((row) =>
      row.some((cell) => String(cell).toLowerCase().includes(q))
    );
  }, [selectedTable, searchQuery]);

  const totalRowsAll = useMemo(
    () => tables.reduce((acc, tbl) => acc + tbl.rows.length, 0),
    [tables]
  );

  const handleCopy = (text: string, key: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const buildReportOptions = () => ({
    title: `DATA TABEL MYSQL: ${selectedTable.tableName.toUpperCase()}`,
    subtitle: selectedTable.label,
    fileName: `mysql_${selectedTable.tableName}`,
    headers: selectedTable.headers,
    rows: filteredRows,
    orientation: 'landscape' as const,
    schoolName: schoolInfo?.name || 'SMK YAPEK GOMBONG',
    filterInfo: `Database: smk_yapek_db • Tabel: ${selectedTable.tableName} • Total: ${filteredRows.length} baris`,
    summaryItems: [
      { label: 'Database', value: 'smk_yapek_db' },
      { label: 'Engine', value: 'MySQL / InnoDB' },
      { label: 'Jumlah Kolom', value: selectedTable.headers.length },
      { label: 'Jumlah Baris', value: filteredRows.length },
    ],
  });

  return (
    <div className="space-y-6">
      {/* Header Banner MySQL */}
      <div className="rounded-3xl border border-[#0F4374]/25 bg-gradient-to-r from-[#0F4374] to-[#17528a] text-white p-6 sm:p-8 shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase bg-amber-400 text-slate-950">
                <Database className="w-3.5 h-3.5" />
                <span>Database Engine Utama: MySQL / MariaDB</span>
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white/15 text-sky-100">
                XAMPP • Laragon • cPanel
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
              Pusat Database MySQL Sekolah
            </h2>
            <p className="text-xs sm:text-sm text-blue-100 leading-relaxed">
              Seluruh modul portal (PPDB, Presensi Kamera &amp; Deteksi AI Wajah, Notifikasi WA 08.00 WIB, Import &amp; Kenaikan Kelas Siswa, Berita, Galeri, Testimoni, dan Akun Admin) menggunakan skema relasional <strong>MySQL InnoDB</strong> (<code>smk_yapek_db</code>) lengkap dengan <strong>30 tabel</strong>, <strong>7 SQL Views</strong>, dan <strong>3 Triggers</strong>.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 flex-shrink-0">
            <div className="p-3.5 rounded-2xl bg-white/10 backdrop-blur border border-white/20 text-center">
              <div className="text-2xl font-black text-amber-300">30</div>
              <div className="text-[10px] font-semibold text-blue-100 uppercase">Tabel MySQL</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-white/10 backdrop-blur border border-white/20 text-center">
              <div className="text-2xl font-black text-emerald-300">7</div>
              <div className="text-[10px] font-semibold text-blue-100 uppercase">SQL Views</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-white/10 backdrop-blur border border-white/20 text-center">
              <div className="text-2xl font-black text-sky-200">{totalRowsAll}</div>
              <div className="text-[10px] font-semibold text-blue-100 uppercase">Baris Aktif</div>
            </div>
          </div>
        </div>
      </div>

      {/* Navigasi Tab Database MySQL */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setActiveTab('explorer')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-bold whitespace-nowrap flex items-center gap-2 transition-all ${
            activeTab === 'explorer'
              ? 'bg-[#0F4374] text-white shadow-md'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Table2 className="w-4 h-4 text-amber-400" />
          <span>Jelajah Data Tabel MySQL</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('schema')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-bold whitespace-nowrap flex items-center gap-2 transition-all ${
            activeTab === 'schema'
              ? 'bg-[#0F4374] text-white shadow-md'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Layers className="w-4 h-4 text-amber-400" />
          <span>Struktur 30 Tabel, 7 Views &amp; 3 Triggers</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('sql_download')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-bold whitespace-nowrap flex items-center gap-2 transition-all ${
            activeTab === 'sql_download'
              ? 'bg-[#0F4374] text-white shadow-md'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Code2 className="w-4 h-4 text-amber-400" />
          <span>Unduh SQL &amp; Koneksi PHP</span>
        </button>
      </div>

      {/* TAB 1: JELAJAH DATA TABEL MYSQL */}
      {activeTab === 'explorer' && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex flex-wrap gap-2">
              {tables.map((tbl) => (
                <button
                  key={tbl.id}
                  type="button"
                  onClick={() => {
                    setSelectedTableId(tbl.id);
                    setSearchQuery('');
                  }}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-all flex items-center gap-1.5 ${
                    selectedTableId === tbl.id
                      ? 'bg-[#0F4374] text-white border-[#0F4374]'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                  }`}
                >
                  <code className="text-[10px]">{tbl.tableName}</code>
                  <span className="px-1.5 py-0.2 rounded-full bg-black/15 text-[10px]">
                    {tbl.rows.length}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Cari data di tabel ${selectedTable.tableName}...`}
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
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center w-10">
                    No
                  </th>
                  {selectedTable.headers.map((header) => (
                    <th
                      key={header}
                      className="py-3 px-3.5 border border-slate-200 dark:border-slate-700 whitespace-nowrap"
                    >
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={selectedTable.headers.length + 1}
                      className="py-8 text-center text-slate-400 border border-slate-200 dark:border-slate-700"
                    >
                      Tidak ada baris data yang cocok dengan pencarian.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row, rIdx) => (
                    <tr
                      key={rIdx}
                      className="hover:bg-sky-50/50 dark:hover:bg-slate-800/50 odd:bg-white even:bg-slate-50/50 dark:odd:bg-slate-900 dark:even:bg-slate-900/60"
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
              Tabel aktif: <strong>smk_yapek_db.{selectedTable.tableName}</strong> ({selectedTable.group})
            </span>
            <span>Menampilkan {filteredRows.length} dari {selectedTable.rows.length} baris</span>
          </div>
        </div>
      )}

      {/* TAB 2: STRUKTUR SKEMA MYSQL */}
      {activeTab === 'schema' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {SCHEMA_GROUPS.map((sec) => (
            <div
              key={sec.group}
              className="p-5 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">{sec.group}</h3>
                <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                  {sec.items.length}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {sec.items.map((item) => (
                  <code
                    key={item}
                    className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[#0F4374] dark:text-sky-300 text-[10px] font-semibold"
                  >
                    {item}
                  </code>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: UNDUH SQL & KONEKSI PHP */}
      {activeTab === 'sql_download' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-5 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3 shadow-sm">
              <div className="flex items-center gap-2 font-bold text-sm text-slate-900 dark:text-white">
                <Database className="w-4 h-4 text-[#0F4374] dark:text-sky-400" />
                <span>database_mysql_xampp.sql</span>
              </div>
              <p className="text-xs text-slate-500">
                Skema lengkap 30 tabel InnoDB, 7 SQL Views (termasuk rekap per kelas &amp; bulanan), 3 Triggers otomatis, deteksi AI wajah siswa, notifikasi WA 08.00 WIB, dan data awal.
              </p>
              <button
                type="button"
                onClick={() => downloadMysqlXamppSqlFile()}
                className="w-full py-2.5 px-3 rounded-xl bg-[#0F4374] hover:bg-blue-900 text-white font-bold text-xs flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>Unduh File .SQL</span>
              </button>
            </div>

            <div className="p-5 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3 shadow-sm">
              <div className="flex items-center gap-2 font-bold text-sm text-slate-900 dark:text-white">
                <Server className="w-4 h-4 text-emerald-600" />
                <span>koneksi.php (PDO MySQL)</span>
              </div>
              <p className="text-xs text-slate-500">
                Koneksi database MySQL native PHP PDO menggunakan prepared statements untuk XAMPP, Laragon, maupun cPanel.
              </p>
              <button
                type="button"
                onClick={() =>
                  downloadFileContent(RAW_PHP_KONEKSI, 'koneksi.php', 'application/x-httpd-php;charset=utf-8;')
                }
                className="w-full py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>Unduh koneksi.php</span>
              </button>
            </div>

            <div className="p-5 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3 shadow-sm">
              <div className="flex items-center gap-2 font-bold text-sm text-slate-900 dark:text-white">
                <ShieldCheck className="w-4 h-4 text-amber-500" />
                <span>ppdb.php (Form MySQL)</span>
              </div>
              <p className="text-xs text-slate-500">
                Contoh formulir pendaftaran PPDB yang menyimpan langsung ke tabel <code>ppdb_applicants</code> di MySQL.
              </p>
              <button
                type="button"
                onClick={() =>
                  downloadFileContent(RAW_PHP_PPDB, 'ppdb.php', 'application/x-httpd-php;charset=utf-8;')
                }
                className="w-full py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>Unduh ppdb.php</span>
              </button>
            </div>
          </div>

          <div className="p-5 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
              <Terminal className="w-4 h-4 text-[#0F4374]" />
              <span>Panduan Impor Cepat MySQL / XAMPP</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
              <div className="p-3 rounded-xl bg-slate-950 text-emerald-300 flex items-center justify-between gap-2">
                <span className="truncate">mysql -u root -p smk_yapek_db &lt; database_mysql_xampp.sql</span>
                <button
                  type="button"
                  onClick={() => handleCopy('mysql -u root -p smk_yapek_db < database_mysql_xampp.sql', 'cli')}
                  className="text-slate-300 hover:text-white flex-shrink-0"
                  title="Salin perintah"
                >
                  {copiedKey === 'cli' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 text-sky-300 flex items-center justify-between gap-2">
                <span className="truncate">mysql://root:@localhost:3306/smk_yapek_db</span>
                <button
                  type="button"
                  onClick={() => handleCopy('mysql://root:@localhost:3306/smk_yapek_db', 'uri')}
                  className="text-slate-300 hover:text-white flex-shrink-0"
                  title="Salin URI"
                >
                  {copiedKey === 'uri' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Code2 className="w-4 h-4 text-[#0F4374]" />
                <span>Pratinjau database_mysql_xampp.sql (30 Tabel + 7 Views + 3 Triggers)</span>
              </span>
              <button
                type="button"
                onClick={() => handleCopy(RAW_MYSQL_XAMPP_SQL, 'sql')}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold flex items-center gap-1.5"
              >
                {copiedKey === 'sql' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Tersalin!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Salin SQL Lengkap</span>
                  </>
                )}
              </button>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4 font-mono text-[11px] text-sky-300 max-h-80 overflow-auto">
              <pre>{RAW_MYSQL_XAMPP_SQL}</pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
