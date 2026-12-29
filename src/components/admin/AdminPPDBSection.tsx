import React, { useMemo, useState } from 'react';
import {
  Users,
  Search,
  Printer,
  FileSpreadsheet,
  FileText,
  Edit3,
  Trash2,
  ShieldCheck,
  Plus,
  X,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { PPDBApplicant } from '../../types';
import { sanitizeTextInput } from '../../utils/security';
import {
  printBorderedReport,
  exportBorderedExcel,
  exportBorderedPdf,
} from '../../utils/reportExport';

interface AdminPPDBSectionProps {
  applicants: PPDBApplicant[];
  onUpdateApplicants: (updated: PPDBApplicant[]) => void;
  currentAdminName?: string;
  schoolName?: string;
  isDarkMode: boolean;
}

const PPDB_STATUSES: PPDBApplicant['status'][] = [
  'Menunggu Verifikasi',
  'Berkas Lengkap',
  'Lolos Seleksi Administrasi',
  'Diterima',
  'Cadangan',
  'Ditolak',
];

const MAJOR_OPTIONS = ['TKJ', 'AKL', 'MP / OTKP', 'BDP', 'TKKR', 'TKR'];
const TRACK_OPTIONS: PPDBApplicant['track'][] = ['Reguler', 'Prestasi', 'Afirmasi / KIP'];

function getStatusClass(status: PPDBApplicant['status']): string {
  switch (status) {
    case 'Diterima':
      return 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
    case 'Lolos Seleksi Administrasi':
      return 'bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800';
    case 'Berkas Lengkap':
      return 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800';
    case 'Cadangan':
      return 'bg-orange-100 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800';
    case 'Ditolak':
      return 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800';
    default:
      return 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800';
  }
}

export const AdminPPDBSection: React.FC<AdminPPDBSectionProps> = ({
  applicants,
  onUpdateApplicants,
  currentAdminName = 'Admin PPDB',
  schoolName = 'SMK YAPEK GOMBONG',
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [majorFilter, setMajorFilter] = useState<string>('ALL');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Modals
  const [editingItem, setEditingItem] = useState<PPDBApplicant | null>(null);
  const [isAddMode, setIsAddMode] = useState(false);
  const [verifyItem, setVerifyItem] = useState<PPDBApplicant | null>(null);
  const [verifyStatus, setVerifyStatus] = useState<PPDBApplicant['status']>('Berkas Lengkap');
  const [verifyNotes, setVerifyNotes] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<PPDBApplicant | null>(null);

  const [formState, setFormState] = useState<PPDBApplicant>({
    id: '',
    nisn: '',
    fullName: '',
    gender: 'Laki-laki',
    birthPlace: '',
    birthDate: '',
    originSchool: '',
    parentName: '',
    parentPhone: '',
    email: '',
    address: '',
    firstMajor: 'TKJ',
    secondMajor: 'TKR',
    track: 'Reguler',
    avgReportScore: 80,
    status: 'Menunggu Verifikasi',
    notes: '',
    registeredAt: '',
  });

  const filteredApplicants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return applicants.filter((app) => {
      if (statusFilter !== 'ALL' && app.status !== statusFilter) return false;
      if (majorFilter !== 'ALL' && app.firstMajor !== majorFilter) return false;
      if (!q) return true;
      return (
        app.fullName.toLowerCase().includes(q) ||
        app.nisn.toLowerCase().includes(q) ||
        app.id.toLowerCase().includes(q) ||
        app.originSchool.toLowerCase().includes(q)
      );
    });
  }, [applicants, searchQuery, statusFilter, majorFilter]);

  const counts = useMemo(() => {
    return {
      total: applicants.length,
      waiting: applicants.filter((a) => a.status === 'Menunggu Verifikasi').length,
      verified: applicants.filter(
        (a) => a.status === 'Berkas Lengkap' || a.status === 'Lolos Seleksi Administrasi'
      ).length,
      accepted: applicants.filter((a) => a.status === 'Diterima').length,
      other: applicants.filter((a) => a.status === 'Cadangan' || a.status === 'Ditolak').length,
    };
  }, [applicants]);

  const openAddModal = () => {
    setIsAddMode(true);
    setEditingItem(null);
    const now = new Date();
    const regNo = `YAGO-${now.getFullYear()}-${String(applicants.length + 1).padStart(3, '0')}`;
    setFormState({
      id: regNo,
      nisn: '',
      fullName: '',
      gender: 'Laki-laki',
      birthPlace: 'Kebumen',
      birthDate: '2010-05-01',
      originSchool: '',
      parentName: '',
      parentPhone: '',
      email: '',
      address: '',
      firstMajor: 'TKJ',
      secondMajor: 'TKR',
      track: 'Reguler',
      avgReportScore: 82,
      status: 'Menunggu Verifikasi',
      notes: '',
      registeredAt: `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`,
    });
  };

  const openEditModal = (app: PPDBApplicant) => {
    setIsAddMode(false);
    setEditingItem(app);
    setFormState({ ...app, notes: app.notes || '' });
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = sanitizeTextInput(formState.fullName.trim(), 150);
    const cleanNisn = sanitizeTextInput(formState.nisn.trim(), 20);
    if (!cleanName || !cleanNisn) {
      setNotice({ type: 'error', text: 'NISN dan Nama Lengkap wajib diisi.' });
      return;
    }

    const updatedRecord: PPDBApplicant = {
      ...formState,
      fullName: cleanName,
      nisn: cleanNisn,
      originSchool: sanitizeTextInput(formState.originSchool.trim(), 150),
      parentName: sanitizeTextInput(formState.parentName.trim(), 150),
      parentPhone: sanitizeTextInput(formState.parentPhone.trim(), 30),
      email: sanitizeTextInput(formState.email.trim(), 100),
      address: sanitizeTextInput(formState.address.trim(), 300),
      notes: sanitizeTextInput((formState.notes || '').trim(), 300),
      avgReportScore: Number(formState.avgReportScore) || 0,
    };

    if (isAddMode) {
      onUpdateApplicants([updatedRecord, ...applicants]);
      setNotice({
        type: 'success',
        text: `Pendaftar baru ${cleanName} (${updatedRecord.id}) berhasil ditambahkan.`,
      });
    } else if (editingItem) {
      onUpdateApplicants(
        applicants.map((item) => (item.id === editingItem.id ? updatedRecord : item))
      );
      setNotice({
        type: 'success',
        text: `Data pendaftar ${cleanName} (${updatedRecord.id}) berhasil diperbarui.`,
      });
    }

    setEditingItem(null);
    setIsAddMode(false);
  };

  const openVerifyModal = (app: PPDBApplicant) => {
    setVerifyItem(app);
    setVerifyStatus(app.status);
    setVerifyNotes(app.notes || '');
  };

  const handleConfirmVerify = (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyItem) return;
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 16);
    onUpdateApplicants(
      applicants.map((item) =>
        item.id === verifyItem.id
          ? {
              ...item,
              status: verifyStatus,
              notes: sanitizeTextInput(verifyNotes.trim(), 300),
              verifiedBy: currentAdminName,
              verifiedAt: nowStr,
            }
          : item
      )
    );
    setNotice({
      type: 'success',
      text: `Status verifikasi ${verifyItem.fullName} diubah menjadi "${verifyStatus}".`,
    });
    setVerifyItem(null);
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    onUpdateApplicants(applicants.filter((item) => item.id !== deleteTarget.id));
    setNotice({
      type: 'success',
      text: `Data pendaftar ${deleteTarget.fullName} (${deleteTarget.id}) telah dihapus.`,
    });
    setDeleteTarget(null);
  };

  const buildRecapReport = () => ({
    title: 'REKAPITULASI PENDAFTAR PPDB 2026/2027',
    subtitle: `Status: ${statusFilter === 'ALL' ? 'Semua Status' : statusFilter} • Jurusan: ${majorFilter === 'ALL' ? 'Semua Jurusan' : majorFilter}`,
    fileName: `rekap_ppdb_${statusFilter === 'ALL' ? 'semua' : statusFilter}`,
    headers: [
      'No',
      'No. Registrasi',
      'NISN',
      'Nama Lengkap',
      'L/P',
      'Asal Sekolah',
      'Jurusan 1',
      'Jurusan 2',
      'Jalur',
      'Nilai Rapor',
      'No. HP Ortu',
      'Status Verifikasi',
      'Diverifikasi Oleh',
    ],
    rows: filteredApplicants.map((app, idx) => [
      idx + 1,
      app.id,
      app.nisn,
      app.fullName,
      app.gender === 'Laki-laki' ? 'L' : 'P',
      app.originSchool,
      app.firstMajor,
      app.secondMajor,
      app.track,
      app.avgReportScore,
      app.parentPhone,
      app.status,
      app.verifiedBy || '-',
    ]),
    centerColumns: [0, 4, 6, 7, 8, 9, 11],
    orientation: 'landscape' as const,
    schoolName,
    filterInfo: `Total ditampilkan: ${filteredApplicants.length} dari ${applicants.length} pendaftar`,
    summaryItems: [
      { label: 'Total Pendaftar', value: counts.total },
      { label: 'Menunggu Verifikasi', value: counts.waiting },
      { label: 'Lengkap / Lolos', value: counts.verified },
      { label: 'Diterima', value: counts.accepted },
      { label: 'Cadangan / Ditolak', value: counts.other },
    ],
    signatureRight: { title: 'Ketua Panitia PPDB', name: currentAdminName, nip: schoolName },
  });

  const handlePrintApplicantSlip = (app: PPDBApplicant) => {
    printBorderedReport({
      title: 'BUKTI VERIFIKASI PENDAFTARAN PPDB',
      subtitle: `Nomor Registrasi: ${app.id}`,
      fileName: `bukti_ppdb_${app.id}`,
      headers: ['Data Calon Peserta Didik', 'Keterangan'],
      rows: [
        ['Nomor Registrasi', app.id],
        ['NISN', app.nisn],
        ['Nama Lengkap', app.fullName],
        ['Jenis Kelamin', app.gender],
        ['Tempat / Tanggal Lahir', `${app.birthPlace || '-'}, ${app.birthDate || '-'}`],
        ['Asal Sekolah', app.originSchool],
        ['Pilihan Jurusan 1', app.firstMajor],
        ['Pilihan Jurusan 2', app.secondMajor || '-'],
        ['Jalur Pendaftaran', app.track],
        ['Nilai Rata-rata Rapor', app.avgReportScore],
        ['Nama Orang Tua / Wali', app.parentName],
        ['No. WhatsApp Orang Tua', app.parentPhone],
        ['Email', app.email || '-'],
        ['Alamat', app.address || '-'],
        ['Status Verifikasi', app.status],
        ['Catatan Panitia', app.notes || '-'],
        ['Diverifikasi Oleh', app.verifiedBy ? `${app.verifiedBy} (${app.verifiedAt || '-'})` : 'Belum Diverifikasi'],
        ['Tanggal Daftar', app.registeredAt],
      ],
      orientation: 'portrait',
      schoolName,
      signatureRight: { title: 'Panitia Verifikasi PPDB', name: app.verifiedBy || currentAdminName },
    });
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#0F4374] to-[#17528a] text-white shadow-lg">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-400 text-slate-950 uppercase inline-flex items-center gap-1">
              <Users className="w-3 h-3" />
              <span>Rekapitulasi PPDB 2026/2027</span>
            </span>
            <span className="text-xs text-blue-200">{applicants.length} Berkas Terdaftar</span>
          </div>
          <h2 className="text-2xl font-black">Data Calon Peserta Didik Baru (PPDB)</h2>
          <p className="text-xs text-blue-100">
            Dilengkapi menu aksi Edit, Hapus, Verifikasi Pendaftaran, serta cetak &amp; ekspor Excel/PDF berborder rapi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openAddModal}
            className="px-3.5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah</span>
          </button>
          <button
            type="button"
            onClick={() => printBorderedReport(buildRecapReport())}
            className="px-3.5 py-2.5 rounded-xl bg-white text-[#0F4374] hover:bg-blue-50 font-bold text-xs flex items-center gap-1.5 shadow-sm"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak</span>
          </button>
          <button
            type="button"
            onClick={() => exportBorderedExcel(buildRecapReport())}
            className="px-3.5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Excel (.xls)</span>
          </button>
          <button
            type="button"
            onClick={() => exportBorderedPdf(buildRecapReport())}
            className="px-3.5 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm"
          >
            <FileText className="w-4 h-4" />
            <span>PDF</span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-semibold flex items-center justify-between gap-2 ${
            notice.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
          }`}
        >
          <span className="flex items-center gap-2">
            {notice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : (
              <AlertTriangle className="w-4 h-4" />
            )}
            {notice.text}
          </span>
          <button type="button" onClick={() => setNotice(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* KPI Ringkas */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-2xl font-black text-[#0F4374] dark:text-sky-400">{counts.total}</div>
          <div className="text-[11px] font-bold text-slate-500">Total Pendaftar</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-2xl font-black text-amber-500">{counts.waiting}</div>
          <div className="text-[11px] font-bold text-slate-500">Menunggu Verifikasi</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-2xl font-black text-sky-600">{counts.verified}</div>
          <div className="text-[11px] font-bold text-slate-500">Lengkap / Lolos</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-2xl font-black text-emerald-600">{counts.accepted}</div>
          <div className="text-[11px] font-bold text-slate-500">Diterima</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-2xl font-black text-rose-600">{counts.other}</div>
          <div className="text-[11px] font-bold text-slate-500">Cadangan / Ditolak</div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama, NISN, no. registrasi, atau asal sekolah..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs focus:ring-2 focus:ring-[#0F4374] focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={majorFilter}
            onChange={(e) => setMajorFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold"
          >
            <option value="ALL">Semua Jurusan</option>
            {MAJOR_OPTIONS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold"
          >
            <option value="ALL">Semua Status</option>
            {PPDB_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tabel Rekap PPDB dengan Menu Aksi */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 uppercase text-[10px] font-bold">
              <tr>
                <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">No</th>
                <th className="py-3 px-4 border border-slate-200 dark:border-slate-700">No. Reg &amp; Nama</th>
                <th className="py-3 px-3 border border-slate-200 dark:border-slate-700">NISN</th>
                <th className="py-3 px-3 border border-slate-200 dark:border-slate-700">Asal Sekolah</th>
                <th className="py-3 px-3 border border-slate-200 dark:border-slate-700">Pilihan Jurusan</th>
                <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">Jalur &amp; Rapor</th>
                <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">Status Verifikasi</th>
                <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">Menu Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredApplicants.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-8 text-center text-slate-400 border border-slate-200 dark:border-slate-700"
                  >
                    Belum ada data pendaftar yang cocok dengan filter.
                  </td>
                </tr>
              ) : (
                filteredApplicants.map((app, idx) => (
                  <tr
                    key={app.id}
                    className="hover:bg-sky-50/50 dark:hover:bg-slate-800/40"
                  >
                    <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center font-mono text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-4 border border-slate-200 dark:border-slate-700">
                      <div className="font-bold text-slate-900 dark:text-white">{app.fullName}</div>
                      <div className="text-[10px] font-mono text-slate-400">{app.id}</div>
                    </td>
                    <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 font-mono">
                      {app.nisn}
                    </td>
                    <td className="py-3 px-3 border border-slate-200 dark:border-slate-700">
                      {app.originSchool}
                    </td>
                    <td className="py-3 px-3 border border-slate-200 dark:border-slate-700">
                      <span className="font-bold text-[#0F4374] dark:text-sky-300">
                        {app.firstMajor}
                      </span>
                      <span className="block text-[10px] text-slate-400">
                        Pil. 2: {app.secondMajor || '-'}
                      </span>
                    </td>
                    <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">
                      <span className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                        {app.track}
                      </span>
                      <span className="block text-[10px] text-slate-500 mt-0.5 font-semibold">
                        {app.avgReportScore}
                      </span>
                    </td>
                    <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-full border text-[10px] font-bold ${getStatusClass(
                          app.status
                        )}`}
                      >
                        {app.status}
                      </span>
                      {app.verifiedBy && (
                        <span className="block text-[9px] text-slate-400 mt-0.5">
                          oleh {app.verifiedBy}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openVerifyModal(app)}
                          className="p-1.5 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-700"
                          title="Verifikasi Pendaftaran"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(app)}
                          className="p-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-700"
                          title="Edit Data Pendaftar"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePrintApplicantSlip(app)}
                          className="p-1.5 rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-700"
                          title="Cetak Bukti Pendaftaran"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(app)}
                          className="p-1.5 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-700"
                          title="Hapus Pendaftar"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL VERIFIKASI PENDAFTARAN */}
      {verifyItem && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setVerifyItem(null)}
        >
          <form
            onSubmit={handleConfirmVerify}
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Verifikasi Pendaftaran
                </h3>
                <p className="text-xs text-slate-500">
                  {verifyItem.fullName} ({verifyItem.id})
                </p>
              </div>
              <button type="button" onClick={() => setVerifyItem(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Status Verifikasi</label>
                <select
                  value={verifyStatus}
                  onChange={(e) => setVerifyStatus(e.target.value as PPDBApplicant['status'])}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-semibold"
                >
                  {PPDB_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Catatan Verifikator</label>
                <textarea
                  rows={3}
                  maxLength={300}
                  value={verifyNotes}
                  onChange={(e) => setVerifyNotes(e.target.value)}
                  placeholder="Contoh: Berkas KK, Ijazah/SKL, dan rapor lengkap terverifikasi."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setVerifyItem(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                Simpan Verifikasi
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL TAMBAH / EDIT PENDAFTAR */}
      {(editingItem || isAddMode) && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => {
            setEditingItem(null);
            setIsAddMode(false);
          }}
        >
          <form
            onSubmit={handleSaveForm}
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 max-w-2xl w-full p-6 space-y-4 shadow-2xl my-auto max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                {isAddMode ? 'Tambah Pendaftar PPDB' : `Edit Pendaftar (${formState.id})`}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEditingItem(null);
                  setIsAddMode(false);
                }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold mb-1">NISN *</label>
                <input
                  type="text"
                  required
                  value={formState.nisn}
                  onChange={(e) => setFormState({ ...formState, nisn: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Nama Lengkap *</label>
                <input
                  type="text"
                  required
                  value={formState.fullName}
                  onChange={(e) => setFormState({ ...formState, fullName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Jenis Kelamin</label>
                <select
                  value={formState.gender}
                  onChange={(e) =>
                    setFormState({ ...formState, gender: e.target.value as 'Laki-laki' | 'Perempuan' })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="Laki-laki">Laki-laki</option>
                  <option value="Perempuan">Perempuan</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Asal Sekolah</label>
                <input
                  type="text"
                  value={formState.originSchool}
                  onChange={(e) => setFormState({ ...formState, originSchool: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Jurusan Pilihan 1</label>
                <select
                  value={formState.firstMajor}
                  onChange={(e) => setFormState({ ...formState, firstMajor: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  {MAJOR_OPTIONS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Jurusan Pilihan 2</label>
                <select
                  value={formState.secondMajor}
                  onChange={(e) => setFormState({ ...formState, secondMajor: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  {MAJOR_OPTIONS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Jalur</label>
                <select
                  value={formState.track}
                  onChange={(e) =>
                    setFormState({ ...formState, track: e.target.value as PPDBApplicant['track'] })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  {TRACK_OPTIONS.map((tr) => (
                    <option key={tr} value={tr}>
                      {tr}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Rata-rata Rapor</label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={100}
                  value={formState.avgReportScore}
                  onChange={(e) =>
                    setFormState({ ...formState, avgReportScore: parseFloat(e.target.value) || 0 })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Nama Orang Tua</label>
                <input
                  type="text"
                  value={formState.parentName}
                  onChange={(e) => setFormState({ ...formState, parentName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">No. HP / WhatsApp Ortu</label>
                <input
                  type="text"
                  value={formState.parentPhone}
                  onChange={(e) => setFormState({ ...formState, parentPhone: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Email</label>
                <input
                  type="email"
                  value={formState.email}
                  onChange={(e) => setFormState({ ...formState, email: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Status Verifikasi</label>
                <select
                  value={formState.status}
                  onChange={(e) =>
                    setFormState({ ...formState, status: e.target.value as PPDBApplicant['status'] })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  {PPDB_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold mb-1">Alamat</label>
                <input
                  type="text"
                  value={formState.address}
                  onChange={(e) => setFormState({ ...formState, address: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold mb-1">Catatan Verifikasi</label>
                <textarea
                  rows={2}
                  value={formState.notes || ''}
                  onChange={(e) => setFormState({ ...formState, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setEditingItem(null);
                  setIsAddMode(false);
                }}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#0F4374] hover:bg-blue-900 text-white text-xs font-bold"
              >
                Simpan Perubahan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL KONFIRMASI HAPUS */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 max-w-sm w-full p-6 space-y-4 shadow-2xl text-center"
          >
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 mx-auto flex items-center justify-center">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                Hapus Data Pendaftar?
              </h3>
              <p className="text-xs text-slate-500">
                Data <strong>{deleteTarget.fullName}</strong> ({deleteTarget.id}) akan dihapus dari rekap PPDB.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
