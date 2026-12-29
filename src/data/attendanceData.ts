/**
 * Data & helper terpadu untuk SIA Presensi Siswa (Frontend & Backend Admin)
 * Disinkronkan via localStorage agar perubahan di frontend langsung terbaca di rekap backend
 * per kelas dan per siswa, serta selaras dengan skema MySQL (sia_students, sia_attendance,
 * sia_attendance_monthly_recap).
 */

export type AttendanceStatus = 'Hadir' | 'Terlambat' | 'Sakit' | 'Izin' | 'Alpa';
export type AttendanceMethod = 'Kamera AI' | 'Manual' | 'Surat Izin';

export interface StudentRosterItem {
  id: string;
  nis: string;
  nisn: string;
  fullName: string;
  initials: string;
  className: string;
  majorCode: string;
  academicYear: string;
  homeroomTeacher: string;
  parentName: string;
  parentPhone: string;
  facePhotoUrl: string | null;
  faceEnrolledAt: string | null;
  status: 'Aktif' | 'Cuti' | 'Lulus' | 'Pindah';
}

export interface WaNotificationSettings {
  enabled: boolean;
  scheduleTime: string; // HH:MM WIB
  notifyPresent: boolean;
  notifyAbsent: boolean;
  templatePresent: string;
  templateAbsent: string;
  lastRunDate: string | null; // YYYY-MM-DD (WIB)
}

export interface WaNotificationLog {
  id: string;
  studentId: string;
  nis: string;
  studentName: string;
  className: string;
  parentPhone: string;
  notificationDate: string; // YYYY-MM-DD
  scheduledTime: string; // 08:00 WIB
  attendanceStatus: string;
  messageBody: string;
  deliveryStatus: 'Terkirim' | 'Simulasi' | 'Antrean' | 'Gagal';
  gatewayResponse: string;
  sentAt: string;
}

export type StudentPromotionAction = 'Naik Kelas' | 'Tinggal Kelas' | 'Lulus' | 'Pindah';

export interface StudentPromotionLog {
  id: string;
  studentId: string;
  nis: string;
  studentName: string;
  fromClass: string;
  toClass: string;
  fromAcademicYear: string;
  toAcademicYear: string;
  actionType: StudentPromotionAction;
  notes: string;
  promotedBy: string;
  createdAt: string;
}

export interface ParsedStudentImportRow {
  rowNumber: number;
  nis: string;
  fullName: string;
  className: string;
  majorCode: string;
  academicYear: string;
  parentPhone: string;
  status: 'valid' | 'duplicate' | 'error';
  message: string;
}

export interface ParsedParentPhoneImportRow {
  rowNumber: number;
  nis: string;
  studentId: string | null;
  studentName: string;
  className: string;
  rawPhone: string;
  normalizedPhone: string;
  parentName: string;
  status: 'valid' | 'not_found' | 'error';
  message: string;
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  attendanceDate: string; // YYYY-MM-DD
  attendanceMonth: string; // YYYY-MM
  checkInTime: string | null; // HH:MM:SS
  status: AttendanceStatus;
  attendanceMethod: AttendanceMethod;
  aiVerified: boolean;
  aiConfidence: number | null;
  aiSummary: string | null;
  snapshotDataUrl: string | null;
  location: string;
  notes: string;
}

export interface MonthlyAttendanceRecap {
  periodMonth: string;
  totalDays: number;
  totalHadir: number;
  totalTerlambat: number;
  totalSakit: number;
  totalIzin: number;
  totalAlpa: number;
  totalAiVerified: number;
  avgAiConfidence: number | null;
  attendancePercentage: number;
}

export interface ClassAttendanceRecap {
  className: string;
  majorCode: string;
  homeroomTeacher: string;
  studentCount: number;
  totalDaysRecorded: number;
  totalHadir: number;
  totalTerlambat: number;
  totalSakit: number;
  totalIzin: number;
  totalAlpa: number;
  totalAiVerified: number;
  attendancePercentage: number;
}

export interface StudentAttendanceSummaryRow {
  student: StudentRosterItem;
  totalDays: number;
  totalHadir: number;
  totalTerlambat: number;
  totalSakit: number;
  totalIzin: number;
  totalAlpa: number;
  totalAiVerified: number;
  avgAiConfidence: number | null;
  attendancePercentage: number;
}

export const ATTENDANCE_STORAGE_KEY = 'smk_yapek_sia_attendance_v2';
export const ROSTER_STORAGE_KEY = 'smk_yapek_sia_roster_v1';
export const PROMOTION_STORAGE_KEY = 'smk_yapek_sia_promotions_v1';
export const WA_SETTINGS_STORAGE_KEY = 'smk_yapek_sia_wa_settings_v1';
export const WA_LOGS_STORAGE_KEY = 'smk_yapek_sia_wa_logs_v1';

export const DEFAULT_WA_SETTINGS: WaNotificationSettings = {
  enabled: true,
  scheduleTime: '08:00',
  notifyPresent: true,
  notifyAbsent: true,
  templatePresent:
    "Assalamu'alaikum Bapak/Ibu, menginformasikan bahwa ananda {nama} (NIS: {nis}, Kelas: {kelas}) tercatat *{status}* pada {tanggal} pukul {jam} WIB. Terima kasih - {sekolah}.",
  templateAbsent:
    "Assalamu'alaikum Bapak/Ibu, menginformasikan bahwa hingga pukul {jadwal} WIB ({tanggal}), ananda {nama} (NIS: {nis}, Kelas: {kelas}) tercatat *{status}*. Mohon konfirmasi kepada wali kelas. Terima kasih - {sekolah}.",
  lastRunDate: null,
};

export const STUDENT_ROSTER: StudentRosterItem[] = [
  {
    id: 'std-001',
    nis: '24251001',
    nisn: '0072819283',
    fullName: 'Ahmad Fauzi Alamsyah',
    initials: 'AF',
    className: 'XI TKJ 1',
    majorCode: 'TKJ',
    academicYear: '2026/2027',
    homeroomTeacher: 'Budi Santoso, S.Kom.',
    parentName: 'H. Hendra Alamsyah',
    parentPhone: '6281234567891',
    facePhotoUrl: null,
    faceEnrolledAt: null,
    status: 'Aktif',
  },
  {
    id: 'std-002',
    nis: '24251002',
    nisn: '0072819290',
    fullName: 'Dewi Lestari Putri',
    initials: 'DL',
    className: 'XI TKJ 1',
    majorCode: 'TKJ',
    academicYear: '2026/2027',
    homeroomTeacher: 'Budi Santoso, S.Kom.',
    parentName: 'Bambang Suryanto',
    parentPhone: '6281234567892',
    facePhotoUrl: null,
    faceEnrolledAt: null,
    status: 'Aktif',
  },
  {
    id: 'std-003',
    nis: '24251003',
    nisn: '0072819312',
    fullName: 'Fajar Nugroho',
    initials: 'FN',
    className: 'XI AKL 1',
    majorCode: 'AKL',
    academicYear: '2026/2027',
    homeroomTeacher: 'Dra. Sri Mulyani',
    parentName: 'Slamet Riyadi',
    parentPhone: '6281234567893',
    facePhotoUrl: null,
    faceEnrolledAt: null,
    status: 'Aktif',
  },
  {
    id: 'std-004',
    nis: '24251004',
    nisn: '0072819345',
    fullName: 'Siti Rahayu Ningsih',
    initials: 'SR',
    className: 'XI AKL 1',
    majorCode: 'AKL',
    academicYear: '2026/2027',
    homeroomTeacher: 'Dra. Sri Mulyani',
    parentName: 'Supriyadi',
    parentPhone: '6281234567894',
    facePhotoUrl: null,
    faceEnrolledAt: null,
    status: 'Aktif',
  },
  {
    id: 'std-005',
    nis: '24251005',
    nisn: '0072819378',
    fullName: 'Bagas Prakoso',
    initials: 'BP',
    className: 'XI TKR 1',
    majorCode: 'TKR',
    academicYear: '2026/2027',
    homeroomTeacher: 'Eko Prasetyo, S.T.',
    parentName: 'Dwi Santoso',
    parentPhone: '6281234567895',
    facePhotoUrl: null,
    faceEnrolledAt: null,
    status: 'Aktif',
  },
  {
    id: 'std-006',
    nis: '24251006',
    nisn: '0072819401',
    fullName: 'Rina Kurniawati',
    initials: 'RK',
    className: 'XI TKR 1',
    majorCode: 'TKR',
    academicYear: '2026/2027',
    homeroomTeacher: 'Eko Prasetyo, S.T.',
    parentName: 'Wahyu Kurniawan',
    parentPhone: '6281234567896',
    facePhotoUrl: null,
    faceEnrolledAt: null,
    status: 'Aktif',
  },
];

export const SEED_ATTENDANCE_RECORDS: AttendanceRecord[] = [
  // std-001 (XI TKJ 1) - 4 bulan sesuai database_mysql_xampp.sql
  { id: 'att-std001-2026-09-17', studentId: 'std-001', attendanceDate: '2026-09-17', attendanceMonth: '2026-09', checkInTime: '06:52:00', status: 'Hadir', attendanceMethod: 'Kamera AI', aiVerified: true, aiConfidence: 96.4, aiSummary: 'Wajah tunggal terdeteksi jelas, seragam rapi, pencahayaan baik.', snapshotDataUrl: null, location: 'Kampus SMK YAPEK Gombong', notes: 'Tepat waktu' },
  { id: 'att-std001-2026-09-18', studentId: 'std-001', attendanceDate: '2026-09-18', attendanceMonth: '2026-09', checkInTime: '06:55:00', status: 'Hadir', attendanceMethod: 'Kamera AI', aiVerified: true, aiConfidence: 94.8, aiSummary: 'Wajah tunggal terdeteksi jelas di area gerbang sekolah.', snapshotDataUrl: null, location: 'Kampus SMK YAPEK Gombong', notes: 'Tepat waktu' },
  { id: 'att-std001-2026-09-19', studentId: 'std-001', attendanceDate: '2026-09-19', attendanceMonth: '2026-09', checkInTime: null, status: 'Izin', attendanceMethod: 'Surat Izin', aiVerified: false, aiConfidence: null, aiSummary: null, snapshotDataUrl: null, location: 'Rumah', notes: 'Acara keluarga (surat orang tua terlampir)' },
  { id: 'att-std001-2026-09-21', studentId: 'std-001', attendanceDate: '2026-09-21', attendanceMonth: '2026-09', checkInTime: '06:58:00', status: 'Hadir', attendanceMethod: 'Kamera AI', aiVerified: true, aiConfidence: 95.1, aiSummary: 'Kehadiran terverifikasi kamera AI.', snapshotDataUrl: null, location: 'Kampus SMK YAPEK Gombong', notes: 'Tepat waktu' },
  { id: 'att-std001-2026-10-05', studentId: 'std-001', attendanceDate: '2026-10-05', attendanceMonth: '2026-10', checkInTime: '06:50:00', status: 'Hadir', attendanceMethod: 'Kamera AI', aiVerified: true, aiConfidence: 97.2, aiSummary: 'Wajah tunggal jelas dan pencahayaan optimal.', snapshotDataUrl: null, location: 'Kampus SMK YAPEK Gombong', notes: 'Tepat waktu' },
  { id: 'att-std001-2026-10-06', studentId: 'std-001', attendanceDate: '2026-10-06', attendanceMonth: '2026-10', checkInTime: '07:08:00', status: 'Terlambat', attendanceMethod: 'Kamera AI', aiVerified: true, aiConfidence: 93.5, aiSummary: 'Wajah terverifikasi, masuk melewati batas 07:00 WIB.', snapshotDataUrl: null, location: 'Kampus SMK YAPEK Gombong', notes: 'Terlambat 8 menit' },
  { id: 'att-std001-2026-10-07', studentId: 'std-001', attendanceDate: '2026-10-07', attendanceMonth: '2026-10', checkInTime: null, status: 'Sakit', attendanceMethod: 'Surat Izin', aiVerified: false, aiConfidence: null, aiSummary: null, snapshotDataUrl: null, location: 'Rumah', notes: 'Surat keterangan dokter' },
  { id: 'att-std001-2026-11-10', studentId: 'std-001', attendanceDate: '2026-11-10', attendanceMonth: '2026-11', checkInTime: '06:48:00', status: 'Hadir', attendanceMethod: 'Kamera AI', aiVerified: true, aiConfidence: 96.9, aiSummary: 'Verifikasi kamera AI berhasil, 1 wajah terdeteksi.', snapshotDataUrl: null, location: 'Kampus SMK YAPEK Gombong', notes: 'Tepat waktu' },
  { id: 'att-std001-2026-11-11', studentId: 'std-001', attendanceDate: '2026-11-11', attendanceMonth: '2026-11', checkInTime: '06:54:00', status: 'Hadir', attendanceMethod: 'Kamera AI', aiVerified: true, aiConfidence: 95.75, aiSummary: 'Wajah tunggal jelas, seragam sekolah terdeteksi.', snapshotDataUrl: null, location: 'Kampus SMK YAPEK Gombong', notes: 'Tepat waktu' },
  { id: 'att-std001-2026-11-12', studentId: 'std-001', attendanceDate: '2026-11-12', attendanceMonth: '2026-11', checkInTime: '06:51:00', status: 'Hadir', attendanceMethod: 'Kamera AI', aiVerified: true, aiConfidence: 96.2, aiSummary: 'Kehadiran terverifikasi kamera AI.', snapshotDataUrl: null, location: 'Kampus SMK YAPEK Gombong', notes: 'Tepat waktu' },
  { id: 'att-std001-2026-12-22', studentId: 'std-001', attendanceDate: '2026-12-22', attendanceMonth: '2026-12', checkInTime: '06:49:00', status: 'Hadir', attendanceMethod: 'Kamera AI', aiVerified: true, aiConfidence: 97.1, aiSummary: 'Wajah tunggal jelas, pencahayaan baik.', snapshotDataUrl: null, location: 'Kampus SMK YAPEK Gombong', notes: 'Tepat waktu' },
  { id: 'att-std001-2026-12-23', studentId: 'std-001', attendanceDate: '2026-12-23', attendanceMonth: '2026-12', checkInTime: '06:53:00', status: 'Hadir', attendanceMethod: 'Kamera AI', aiVerified: true, aiConfidence: 96.4, aiSummary: 'Wajah terverifikasi kamera AI.', snapshotDataUrl: null, location: 'Kampus SMK YAPEK Gombong', notes: 'Tepat waktu' },
  { id: 'att-std001-2026-12-24', studentId: 'std-001', attendanceDate: '2026-12-24', attendanceMonth: '2026-12', checkInTime: '06:56:00', status: 'Hadir', attendanceMethod: 'Kamera AI', aiVerified: true, aiConfidence: 95.8, aiSummary: 'Verifikasi kamera AI berhasil.', snapshotDataUrl: null, location: 'Kampus SMK YAPEK Gombong', notes: 'Tepat waktu' },
  // std-002 (XI TKJ 1)
  { id: 'att-std002-2026-11-11', studentId: 'std-002', attendanceDate: '2026-11-11', attendanceMonth: '2026-11', checkInTime: '06:50:00', status: 'Hadir', attendanceMethod: 'Kamera AI', aiVerified: true, aiConfidence: 97.5, aiSummary: 'Wajah tunggal jelas.', snapshotDataUrl: null, location: 'Kampus SMK YAPEK Gombong', notes: 'Tepat waktu' },
  { id: 'att-std002-2026-12-22', studentId: 'std-002', attendanceDate: '2026-12-22', attendanceMonth: '2026-12', checkInTime: '06:54:00', status: 'Hadir', attendanceMethod: 'Kamera AI', aiVerified: true, aiConfidence: 96.8, aiSummary: 'Verifikasi kamera AI berhasil.', snapshotDataUrl: null, location: 'Kampus SMK YAPEK Gombong', notes: 'Tepat waktu' },
  { id: 'att-std002-2026-12-23', studentId: 'std-002', attendanceDate: '2026-12-23', attendanceMonth: '2026-12', checkInTime: '07:06:00', status: 'Terlambat', attendanceMethod: 'Kamera AI', aiVerified: true, aiConfidence: 94.2, aiSummary: 'Wajah terverifikasi, masuk setelah 07:00 WIB.', snapshotDataUrl: null, location: 'Kampus SMK YAPEK Gombong', notes: 'Terlambat 6 menit' },
  { id: 'att-std002-2026-12-24', studentId: 'std-002', attendanceDate: '2026-12-24', attendanceMonth: '2026-12', checkInTime: '06:57:00', status: 'Hadir', attendanceMethod: 'Kamera AI', aiVerified: true, aiConfidence: 95.9, aiSummary: 'Wajah tunggal jelas.', snapshotDataUrl: null, location: 'Kampus SMK YAPEK Gombong', notes: 'Tepat waktu' },
  // std-003 (XI AKL 1)
  { id: 'att-std003-2026-11-11', studentId: 'std-003', attendanceDate: '2026-11-11', attendanceMonth: '2026-11', checkInTime: '06:47:00', status: 'Hadir', attendanceMethod: 'Kamera AI', aiVerified: true, aiConfidence: 96.1, aiSummary: 'Verifikasi kamera AI berhasil.', snapshotDataUrl: null, location: 'Kampus SMK YAPEK Gombong', notes: 'Tepat waktu' },
  { id: 'att-std003-2026-12-22', studentId: 'std-003', attendanceDate: '2026-12-22', attendanceMonth: '2026-12', checkInTime: '06:52:00', status: 'Hadir', attendanceMethod: 'Kamera AI', aiVerified: true, aiConfidence: 95.6, aiSummary: 'Wajah tunggal jelas.', snapshotDataUrl: null, location: 'Kampus SMK YAPEK Gombong', notes: 'Tepat waktu' },
  { id: 'att-std003-2026-12-23', studentId: 'std-003', attendanceDate: '2026-12-23', attendanceMonth: '2026-12', checkInTime: null, status: 'Sakit', attendanceMethod: 'Surat Izin', aiVerified: false, aiConfidence: null, aiSummary: null, snapshotDataUrl: null, location: 'Rumah', notes: 'Demam ringan, surat dokter' },
  { id: 'att-std003-2026-12-24', studentId: 'std-003', attendanceDate: '2026-12-24', attendanceMonth: '2026-12', checkInTime: '06:55:00', status: 'Hadir', attendanceMethod: 'Kamera AI', aiVerified: true, aiConfidence: 96.3, aiSummary: 'Verifikasi kamera AI berhasil.', snapshotDataUrl: null, location: 'Kampus SMK YAPEK Gombong', notes: 'Tepat waktu' },
  // std-004 (XI AKL 1)
  { id: 'att-std004-2026-12-22', studentId: 'std-004', attendanceDate: '2026-12-22', attendanceMonth: '2026-12', checkInTime: '06:45:00', status: 'Hadir', attendanceMethod: 'Kamera AI', aiVerified: true, aiConfidence: 97.4, aiSummary: 'Wajah tunggal jelas.', snapshotDataUrl: null, location: 'Kampus SMK YAPEK Gombong', notes: 'Tepat waktu' },
  { id: 'att-std004-2026-12-23', studentId: 'std-004', attendanceDate: '2026-12-23', attendanceMonth: '2026-12', checkInTime: '06:51:00', status: 'Hadir', attendanceMethod: 'Kamera AI', aiVerified: true, aiConfidence: 96.7, aiSummary: 'Verifikasi kamera AI berhasil.', snapshotDataUrl: null, location: 'Kampus SMK YAPEK Gombong', notes: 'Tepat waktu' },
  { id: 'att-std004-2026-12-24', studentId: 'std-004', attendanceDate: '2026-12-24', attendanceMonth: '2026-12', checkInTime: null, status: 'Izin', attendanceMethod: 'Surat Izin', aiVerified: false, aiConfidence: null, aiSummary: null, snapshotDataUrl: null, location: 'Rumah', notes: 'Keperluan keluarga' },
  // std-005 (XI TKR 1)
  { id: 'att-std005-2026-12-22', studentId: 'std-005', attendanceDate: '2026-12-22', attendanceMonth: '2026-12', checkInTime: '06:58:00', status: 'Hadir', attendanceMethod: 'Kamera AI', aiVerified: true, aiConfidence: 95.3, aiSummary: 'Wajah tunggal jelas.', snapshotDataUrl: null, location: 'Kampus SMK YAPEK Gombong', notes: 'Tepat waktu' },
  { id: 'att-std005-2026-12-23', studentId: 'std-005', attendanceDate: '2026-12-23', attendanceMonth: '2026-12', checkInTime: null, status: 'Alpa', attendanceMethod: 'Manual', aiVerified: false, aiConfidence: null, aiSummary: null, snapshotDataUrl: null, location: '-', notes: 'Tanpa keterangan' },
  { id: 'att-std005-2026-12-24', studentId: 'std-005', attendanceDate: '2026-12-24', attendanceMonth: '2026-12', checkInTime: '07:12:00', status: 'Terlambat', attendanceMethod: 'Kamera AI', aiVerified: true, aiConfidence: 93.8, aiSummary: 'Masuk setelah 07:00 WIB.', snapshotDataUrl: null, location: 'Kampus SMK YAPEK Gombong', notes: 'Ban motor bocor' },
  // std-006 (XI TKR 1)
  { id: 'att-std006-2026-12-22', studentId: 'std-006', attendanceDate: '2026-12-22', attendanceMonth: '2026-12', checkInTime: '06:49:00', status: 'Hadir', attendanceMethod: 'Kamera AI', aiVerified: true, aiConfidence: 97.0, aiSummary: 'Wajah tunggal jelas.', snapshotDataUrl: null, location: 'Kampus SMK YAPEK Gombong', notes: 'Tepat waktu' },
  { id: 'att-std006-2026-12-23', studentId: 'std-006', attendanceDate: '2026-12-23', attendanceMonth: '2026-12', checkInTime: '06:50:00', status: 'Hadir', attendanceMethod: 'Kamera AI', aiVerified: true, aiConfidence: 96.5, aiSummary: 'Verifikasi kamera AI berhasil.', snapshotDataUrl: null, location: 'Kampus SMK YAPEK Gombong', notes: 'Tepat waktu' },
  { id: 'att-std006-2026-12-24', studentId: 'std-006', attendanceDate: '2026-12-24', attendanceMonth: '2026-12', checkInTime: '06:54:00', status: 'Hadir', attendanceMethod: 'Kamera AI', aiVerified: true, aiConfidence: 96.9, aiSummary: 'Wajah tunggal jelas.', snapshotDataUrl: null, location: 'Kampus SMK YAPEK Gombong', notes: 'Tepat waktu' },
];

const MONTH_NAMES_ID: Record<string, string> = {
  '01': 'Januari',
  '02': 'Februari',
  '03': 'Maret',
  '04': 'April',
  '05': 'Mei',
  '06': 'Juni',
  '07': 'Juli',
  '08': 'Agustus',
  '09': 'September',
  '10': 'Oktober',
  '11': 'November',
  '12': 'Desember',
};

export function formatMonthLabel(ym: string): string {
  if (ym === 'ALL') return 'Semua Bulan';
  const match = /^(\d{4})-(\d{2})$/.exec(ym);
  if (!match) return ym;
  return `${MONTH_NAMES_ID[match[2]] ?? match[2]} ${match[1]}`;
}

export function formatShortMonthLabel(ym: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(ym);
  if (!match) return ym;
  const full = MONTH_NAMES_ID[match[2]] ?? match[2];
  return `${full.slice(0, 3)} ${match[1].slice(2)}`;
}

export function loadAllAttendanceRecords(): AttendanceRecord[] {
  try {
    const raw = localStorage.getItem(ATTENDANCE_STORAGE_KEY);
    if (!raw) return SEED_ATTENDANCE_RECORDS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return SEED_ATTENDANCE_RECORDS;
    }
    return (parsed as AttendanceRecord[]).map((r) => ({
      ...r,
      studentId: r.studentId || 'std-001',
    }));
  } catch {
    return SEED_ATTENDANCE_RECORDS;
  }
}

export function saveAllAttendanceRecords(records: AttendanceRecord[]): void {
  try {
    localStorage.setItem(ATTENDANCE_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Abaikan bila kuota localStorage penuh
  }
}

export function makeStudentInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SW';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function loadStudentRoster(): StudentRosterItem[] {
  try {
    const raw = localStorage.getItem(ROSTER_STORAGE_KEY);
    if (!raw) return STUDENT_ROSTER;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return STUDENT_ROSTER;
    return (parsed as Partial<StudentRosterItem>[])
      .filter((item) => item && typeof item.id === 'string' && typeof item.fullName === 'string')
      .map((item, idx) => {
        const name = item.fullName!.trim();
        return {
          id: item.id!,
          nis: (item.nis || item.nisn || `2425${String(idx + 1).padStart(4, '0')}`).trim(),
          nisn: (item.nisn || '').trim(),
          fullName: name,
          initials: item.initials || makeStudentInitials(name),
          className: (item.className || 'X TKJ 1').trim(),
          majorCode: (item.majorCode || 'TKJ').trim().toUpperCase(),
          academicYear: (item.academicYear || '2026/2027').trim(),
          homeroomTeacher: (item.homeroomTeacher || 'Wali Kelas').trim(),
          parentName: (item.parentName || '').trim(),
          parentPhone: normalizeWaPhone(item.parentPhone || ''),
          facePhotoUrl: typeof item.facePhotoUrl === 'string' && item.facePhotoUrl ? item.facePhotoUrl : null,
          faceEnrolledAt: typeof item.faceEnrolledAt === 'string' ? item.faceEnrolledAt : null,
          status:
            item.status === 'Cuti' || item.status === 'Lulus' || item.status === 'Pindah'
              ? item.status
              : 'Aktif',
        };
      });
  } catch {
    return STUDENT_ROSTER;
  }
}

export function normalizeWaPhone(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('620')) return `62${digits.slice(3)}`;
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export function isValidWaPhone62(phone: string): boolean {
  return /^62[0-9]{8,13}$/.test(phone);
}

export function getJakartaNow(): { date: string; timeHHMM: string; displayTime: string } {
  const now = new Date();
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).formatToParts(now);
    const map: Record<string, string> = {};
    parts.forEach((p) => {
      map[p.type] = p.value;
    });
    const hh = map.hour === '24' ? '00' : map.hour;
    return {
      date: `${map.year}-${map.month}-${map.day}`,
      timeHHMM: `${hh}:${map.minute}`,
      displayTime: `${hh}:${map.minute}:${map.second} WIB`,
    };
  } catch {
    const iso = now.toISOString();
    return { date: iso.slice(0, 10), timeHHMM: iso.slice(11, 16), displayTime: `${iso.slice(11, 19)} WIB` };
  }
}

export function loadWaSettings(): WaNotificationSettings {
  try {
    const raw = localStorage.getItem(WA_SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_WA_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<WaNotificationSettings>;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : DEFAULT_WA_SETTINGS.enabled,
      scheduleTime: /^\d{2}:\d{2}$/.test(parsed.scheduleTime || '')
        ? parsed.scheduleTime!
        : '08:00',
      notifyPresent:
        typeof parsed.notifyPresent === 'boolean'
          ? parsed.notifyPresent
          : DEFAULT_WA_SETTINGS.notifyPresent,
      notifyAbsent:
        typeof parsed.notifyAbsent === 'boolean'
          ? parsed.notifyAbsent
          : DEFAULT_WA_SETTINGS.notifyAbsent,
      templatePresent: parsed.templatePresent?.trim() || DEFAULT_WA_SETTINGS.templatePresent,
      templateAbsent: parsed.templateAbsent?.trim() || DEFAULT_WA_SETTINGS.templateAbsent,
      lastRunDate: parsed.lastRunDate || null,
    };
  } catch {
    return DEFAULT_WA_SETTINGS;
  }
}

export function saveWaSettings(settings: WaNotificationSettings): void {
  try {
    localStorage.setItem(WA_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Abaikan bila kuota penuh
  }
}

export function loadWaLogs(): WaNotificationLog[] {
  try {
    const raw = localStorage.getItem(WA_LOGS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as WaNotificationLog[]) : [];
  } catch {
    return [];
  }
}

export function saveWaLogs(logs: WaNotificationLog[]): void {
  try {
    localStorage.setItem(WA_LOGS_STORAGE_KEY, JSON.stringify(logs.slice(0, 300)));
  } catch {
    // Abaikan bila kuota penuh
  }
}

export function buildWaMessage(
  settings: WaNotificationSettings,
  params: {
    student: StudentRosterItem;
    status: string;
    date: string;
    checkInTime: string | null;
    schoolName: string;
  }
): string {
  const isPresent = params.status === 'Hadir' || params.status === 'Terlambat';
  const tpl = isPresent ? settings.templatePresent : settings.templateAbsent;
  return tpl
    .replace(/\{nama\}/g, params.student.fullName)
    .replace(/\{nis\}/g, params.student.nis)
    .replace(/\{kelas\}/g, params.student.className)
    .replace(/\{jurusan\}/g, params.student.majorCode)
    .replace(/\{status\}/g, params.status)
    .replace(/\{tanggal\}/g, params.date)
    .replace(/\{jam\}/g, params.checkInTime ? params.checkInTime.slice(0, 5) : '-')
    .replace(/\{jadwal\}/g, settings.scheduleTime || '08:00')
    .replace(/\{sekolah\}/g, params.schoolName);
}

export function buildWaShareUrl(parentPhone: string, message: string): string {
  const normalized = normalizeWaPhone(parentPhone);
  if (!normalized || normalized.length < 9) return '#';
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export function saveStudentRoster(roster: StudentRosterItem[]): void {
  try {
    localStorage.setItem(ROSTER_STORAGE_KEY, JSON.stringify(roster));
  } catch {
    // Abaikan bila kuota localStorage penuh
  }
}

export function loadPromotionHistory(): StudentPromotionLog[] {
  try {
    const raw = localStorage.getItem(PROMOTION_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StudentPromotionLog[]) : [];
  } catch {
    return [];
  }
}

export function savePromotionHistory(history: StudentPromotionLog[]): void {
  try {
    localStorage.setItem(PROMOTION_STORAGE_KEY, JSON.stringify(history));
  } catch {
    // Abaikan bila kuota localStorage penuh
  }
}

export function nextAcademicYear(currentYear: string): string {
  const match = /^(\d{4})\s*[/\-]\s*(\d{4})$/.exec(currentYear.trim());
  if (match) {
    const start = Number(match[1]) + 1;
    const end = Number(match[2]) + 1;
    return `${start}/${end}`;
  }
  const nowYear = new Date().getFullYear();
  return `${nowYear + 1}/${nowYear + 2}`;
}

export function suggestPromotionTarget(className: string): {
  toClass: string;
  actionType: StudentPromotionAction;
  newStatus: StudentRosterItem['status'];
} {
  const trimmed = className.trim();
  if (/^XII(\s+|-)/i.test(trimmed)) {
    return { toClass: trimmed, actionType: 'Lulus', newStatus: 'Lulus' };
  }
  if (/^XI(\s+|-)/i.test(trimmed)) {
    return {
      toClass: trimmed.replace(/^XI(\s+|-)/i, 'XII$1'),
      actionType: 'Naik Kelas',
      newStatus: 'Aktif',
    };
  }
  if (/^X(\s+|-)/i.test(trimmed)) {
    return {
      toClass: trimmed.replace(/^X(\s+|-)/i, 'XI$1'),
      actionType: 'Naik Kelas',
      newStatus: 'Aktif',
    };
  }
  if (/^12(\s+|-)/i.test(trimmed)) {
    return { toClass: trimmed, actionType: 'Lulus', newStatus: 'Lulus' };
  }
  if (/^11(\s+|-)/i.test(trimmed)) {
    return {
      toClass: trimmed.replace(/^11(\s+|-)/i, '12$1'),
      actionType: 'Naik Kelas',
      newStatus: 'Aktif',
    };
  }
  if (/^10(\s+|-)/i.test(trimmed)) {
    return {
      toClass: trimmed.replace(/^10(\s+|-)/i, '11$1'),
      actionType: 'Naik Kelas',
      newStatus: 'Aktif',
    };
  }
  return { toClass: trimmed, actionType: 'Naik Kelas', newStatus: 'Aktif' };
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function sanitizeImportedCell(raw: string, maxLen: number): string {
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/^['"`]+/, '')
    .trim()
    .slice(0, maxLen);
}

export function parseStudentImportRows(
  rawText: string,
  existingStudents: StudentRosterItem[]
): ParsedStudentImportRow[] {
  const normalized = rawText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n').filter((line) => line.trim().length > 0);
  if (lines.length === 0) return [];

  // Deteksi delimiter otomatis: tab (copy dari Excel), titik koma (;), atau koma (,)
  const sampleLine = lines[0];
  const delimiter = sampleLine.includes('\t')
    ? '\t'
    : (sampleLine.match(/;/g)?.length ?? 0) > (sampleLine.match(/,/g)?.length ?? 0)
      ? ';'
      : ',';

  const existingNisSet = new Set(existingStudents.map((s) => s.nis.trim().toLowerCase()));
  const seenInBatch = new Set<string>();
  const rows: ParsedStudentImportRow[] = [];

  lines.forEach((line, idx) => {
    const cols = splitDelimitedLine(line, delimiter).map((c) => c.trim());
    const col0Lower = (cols[0] || '').toLowerCase();
    const col1Lower = (cols[1] || '').toLowerCase();

    // Lewati baris header jika terdeteksi
    if (
      idx === 0 &&
      (col0Lower === 'nis' ||
        col0Lower.includes('nomor induk') ||
        col1Lower.includes('nama'))
    ) {
      return;
    }

    const nis = sanitizeImportedCell(cols[0] || '', 30);
    const fullName = sanitizeImportedCell(cols[1] || '', 120);
    const className = sanitizeImportedCell(cols[2] || '', 40);
    const majorCode = sanitizeImportedCell(cols[3] || '', 20).toUpperCase();
    const academicYear = sanitizeImportedCell(cols[4] || '', 20);
    const rawParentPhone = sanitizeImportedCell(cols[5] || '', 40);
    const parentPhone = normalizeWaPhone(rawParentPhone);

    if (!nis || !fullName || !className || !majorCode || !academicYear) {
      rows.push({
        rowNumber: idx + 1,
        nis,
        fullName,
        className,
        majorCode,
        academicYear,
        parentPhone,
        status: 'error',
        message: 'Kolom wajib tidak lengkap (minimal 5 kolom: NIS, Nama, Kelas, Jurusan, Tahun Aktif).',
      });
      return;
    }

    if (rawParentPhone && !isValidWaPhone62(parentPhone)) {
      rows.push({
        rowNumber: idx + 1,
        nis,
        fullName,
        className,
        majorCode,
        academicYear,
        parentPhone,
        status: 'error',
        message: 'No HP Orang Tua harus valid dengan awalan 62 (10–15 digit angka).',
      });
      return;
    }

    const nisKey = nis.toLowerCase();
    if (seenInBatch.has(nisKey)) {
      rows.push({
        rowNumber: idx + 1,
        nis,
        fullName,
        className,
        majorCode,
        academicYear,
        parentPhone,
        status: 'error',
        message: `NIS "${nis}" ganda di dalam file impor.`,
      });
      return;
    }
    seenInBatch.add(nisKey);

    if (existingNisSet.has(nisKey)) {
      rows.push({
        rowNumber: idx + 1,
        nis,
        fullName,
        className,
        majorCode,
        academicYear,
        parentPhone,
        status: 'duplicate',
        message: `NIS "${nis}" sudah terdaftar (akan dilewati atau diperbarui sesuai pilihan).`,
      });
      return;
    }

    rows.push({
      rowNumber: idx + 1,
      nis,
      fullName,
      className,
      majorCode,
      academicYear,
      parentPhone,
      status: 'valid',
      message: parentPhone ? `Siap diimpor (WA: ${parentPhone})` : 'Siap diimpor (tanpa No HP)',
    });
  });

  return rows;
}

export function buildStudentTemplateCsv(): string {
  const header = ['NIS', 'Nama Siswa', 'Kelas', 'Jurusan', 'Tahun Aktif Siswa', 'No WA Orang Tua (62...)'];
  const samples = [
    ['26271001', 'Bima Satria Pratama', 'X TKJ 1', 'TKJ', '2026/2027', '6281234567890'],
    ['26271002', 'Nadia Putri Lestari', 'X AKL 1', 'AKL', '2026/2027', '6281234567899'],
    ['26271003', 'Rizki Ramadhan', 'XI TKR 1', 'TKR', '2026/2027', '6281398765432'],
  ];
  return [header, ...samples].map((row) => row.join(',')).join('\r\n');
}

export function buildParentPhoneTemplateCsv(existingStudents: StudentRosterItem[] = []): string {
  const header = ['NIS', 'No HP Orang Tua (62...)', 'Nama Orang Tua'];
  const samples =
    existingStudents.length > 0
      ? existingStudents.slice(0, 6).map((s) => [
          s.nis,
          normalizeWaPhone(s.parentPhone || '6281234567890'),
          s.parentName || 'Orang Tua / Wali',
        ])
      : [
          ['24251001', '6281234567891', 'H. Hendra Alamsyah'],
          ['24251002', '6281234567892', 'Bambang Suryanto'],
          ['24251003', '6281234567893', 'Slamet Riyadi'],
        ];
  return [header, ...samples].map((row) => row.join(',')).join('\r\n');
}

export function parseParentPhoneImportRows(
  rawText: string,
  existingStudents: StudentRosterItem[]
): ParsedParentPhoneImportRow[] {
  const normalized = rawText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n').filter((line) => line.trim().length > 0);
  if (lines.length === 0) return [];

  const sampleLine = lines[0];
  const delimiter = sampleLine.includes('\t')
    ? '\t'
    : (sampleLine.match(/;/g)?.length ?? 0) > (sampleLine.match(/,/g)?.length ?? 0)
      ? ';'
      : ',';

  const byNis = new Map<string, StudentRosterItem>();
  existingStudents.forEach((s) => {
    byNis.set(s.nis.trim().toLowerCase(), s);
  });

  const rows: ParsedParentPhoneImportRow[] = [];

  lines.forEach((line, idx) => {
    const cols = splitDelimitedLine(line, delimiter).map((c) => c.trim());
    const c0Lower = (cols[0] || '').toLowerCase();
    const c1Lower = (cols[1] || '').toLowerCase();

    if (
      idx === 0 &&
      (c0Lower === 'nis' ||
        c0Lower.includes('nomor induk') ||
        c1Lower.includes('hp') ||
        c1Lower.includes('wa') ||
        c1Lower.includes('telepon'))
    ) {
      return;
    }

    const nis = sanitizeImportedCell(cols[0] || '', 30);
    const rawPhone = sanitizeImportedCell(cols[1] || '', 40);
    const parentName = sanitizeImportedCell(cols[2] || '', 120);
    const normalizedPhone = normalizeWaPhone(rawPhone);

    if (!nis || !rawPhone) {
      rows.push({
        rowNumber: idx + 1,
        nis,
        studentId: null,
        studentName: '-',
        className: '-',
        rawPhone,
        normalizedPhone,
        parentName,
        status: 'error',
        message: 'NIS dan No HP Orang Tua wajib diisi.',
      });
      return;
    }

    if (!isValidWaPhone62(normalizedPhone)) {
      rows.push({
        rowNumber: idx + 1,
        nis,
        studentId: null,
        studentName: '-',
        className: '-',
        rawPhone,
        normalizedPhone,
        parentName,
        status: 'error',
        message: 'Nomor HP harus valid dengan awalan 62 (10–15 digit angka).',
      });
      return;
    }

    const matchedStudent = byNis.get(nis.toLowerCase());
    if (!matchedStudent) {
      rows.push({
        rowNumber: idx + 1,
        nis,
        studentId: null,
        studentName: '-',
        className: '-',
        rawPhone,
        normalizedPhone,
        parentName,
        status: 'not_found',
        message: `NIS "${nis}" belum terdaftar di data siswa.`,
      });
      return;
    }

    rows.push({
      rowNumber: idx + 1,
      nis: matchedStudent.nis,
      studentId: matchedStudent.id,
      studentName: matchedStudent.fullName,
      className: matchedStudent.className,
      rawPhone,
      normalizedPhone,
      parentName,
      status: 'valid',
      message: `Siap diperbarui (${normalizedPhone})`,
    });
  });

  return rows;
}

export function computeMonthlyRecaps(records: AttendanceRecord[]): MonthlyAttendanceRecap[] {
  const buckets = new Map<string, AttendanceRecord[]>();
  for (const r of records) {
    const key = r.attendanceMonth || r.attendanceDate.slice(0, 7);
    const list = buckets.get(key) ?? [];
    list.push(r);
    buckets.set(key, list);
  }

  const recaps: MonthlyAttendanceRecap[] = [];
  buckets.forEach((items, periodMonth) => {
    const totalDays = items.length;
    let totalHadir = 0;
    let totalTerlambat = 0;
    let totalSakit = 0;
    let totalIzin = 0;
    let totalAlpa = 0;
    let totalAiVerified = 0;
    const aiScores: number[] = [];

    for (const item of items) {
      if (item.status === 'Hadir') totalHadir++;
      else if (item.status === 'Terlambat') totalTerlambat++;
      else if (item.status === 'Sakit') totalSakit++;
      else if (item.status === 'Izin') totalIzin++;
      else if (item.status === 'Alpa') totalAlpa++;

      if (item.aiVerified) {
        totalAiVerified++;
        if (typeof item.aiConfidence === 'number' && Number.isFinite(item.aiConfidence)) {
          aiScores.push(item.aiConfidence);
        }
      }
    }

    const avgAiConfidence =
      aiScores.length > 0
        ? Math.round((aiScores.reduce((a, b) => a + b, 0) / aiScores.length) * 100) / 100
        : null;
    const attendancePercentage =
      totalDays > 0 ? Math.round(((totalHadir + totalTerlambat) * 1000) / totalDays) / 10 : 0;

    recaps.push({
      periodMonth,
      totalDays,
      totalHadir,
      totalTerlambat,
      totalSakit,
      totalIzin,
      totalAlpa,
      totalAiVerified,
      avgAiConfidence,
      attendancePercentage,
    });
  });

  return recaps.sort((a, b) => b.periodMonth.localeCompare(a.periodMonth));
}

export function computeClassRecaps(
  records: AttendanceRecord[],
  monthFilter = 'ALL',
  roster: StudentRosterItem[] = STUDENT_ROSTER
): ClassAttendanceRecap[] {
  const filtered =
    monthFilter === 'ALL'
      ? records
      : records.filter((r) => (r.attendanceMonth || r.attendanceDate.slice(0, 7)) === monthFilter);

  const studentById = new Map<string, StudentRosterItem>(roster.map((s) => [s.id, s]));
  const classBuckets = new Map<string, StudentRosterItem[]>();
  for (const s of roster) {
    const list = classBuckets.get(s.className) ?? [];
    list.push(s);
    classBuckets.set(s.className, list);
  }

  const results: ClassAttendanceRecap[] = [];
  classBuckets.forEach((students, className) => {
    const first = students[0];
    const items = filtered.filter((r) => studentById.get(r.studentId)?.className === className);
    let totalHadir = 0;
    let totalTerlambat = 0;
    let totalSakit = 0;
    let totalIzin = 0;
    let totalAlpa = 0;
    let totalAiVerified = 0;

    for (const item of items) {
      if (item.status === 'Hadir') totalHadir++;
      else if (item.status === 'Terlambat') totalTerlambat++;
      else if (item.status === 'Sakit') totalSakit++;
      else if (item.status === 'Izin') totalIzin++;
      else if (item.status === 'Alpa') totalAlpa++;
      if (item.aiVerified) totalAiVerified++;
    }

    const totalDaysRecorded = items.length;
    const attendancePercentage =
      totalDaysRecorded > 0
        ? Math.round(((totalHadir + totalTerlambat) * 1000) / totalDaysRecorded) / 10
        : 0;

    results.push({
      className,
      majorCode: first?.majorCode || '-',
      homeroomTeacher: first?.homeroomTeacher || '-',
      studentCount: students.length,
      totalDaysRecorded,
      totalHadir,
      totalTerlambat,
      totalSakit,
      totalIzin,
      totalAlpa,
      totalAiVerified,
      attendancePercentage,
    });
  });

  return results.sort((a, b) => a.className.localeCompare(b.className));
}

export function computeStudentSummaries(
  records: AttendanceRecord[],
  monthFilter = 'ALL',
  classFilter = 'ALL',
  roster: StudentRosterItem[] = STUDENT_ROSTER
): StudentAttendanceSummaryRow[] {
  const filteredRoster =
    classFilter === 'ALL' ? roster : roster.filter((s) => s.className === classFilter);
  const filteredRecords =
    monthFilter === 'ALL'
      ? records
      : records.filter((r) => (r.attendanceMonth || r.attendanceDate.slice(0, 7)) === monthFilter);

  return filteredRoster
    .map((student) => {
      const items = filteredRecords.filter((r) => r.studentId === student.id);
      let totalHadir = 0;
      let totalTerlambat = 0;
      let totalSakit = 0;
      let totalIzin = 0;
      let totalAlpa = 0;
      let totalAiVerified = 0;
      const aiScores: number[] = [];

      for (const item of items) {
        if (item.status === 'Hadir') totalHadir++;
        else if (item.status === 'Terlambat') totalTerlambat++;
        else if (item.status === 'Sakit') totalSakit++;
        else if (item.status === 'Izin') totalIzin++;
        else if (item.status === 'Alpa') totalAlpa++;
        if (item.aiVerified) {
          totalAiVerified++;
          if (typeof item.aiConfidence === 'number' && Number.isFinite(item.aiConfidence)) {
            aiScores.push(item.aiConfidence);
          }
        }
      }

      const totalDays = items.length;
      const avgAiConfidence =
        aiScores.length > 0
          ? Math.round((aiScores.reduce((a, b) => a + b, 0) / aiScores.length) * 100) / 100
          : null;
      const attendancePercentage =
        totalDays > 0 ? Math.round(((totalHadir + totalTerlambat) * 1000) / totalDays) / 10 : 0;

      return {
        student,
        totalDays,
        totalHadir,
        totalTerlambat,
        totalSakit,
        totalIzin,
        totalAlpa,
        totalAiVerified,
        avgAiConfidence,
        attendancePercentage,
      };
    })
    .sort((a, b) =>
      a.student.className.localeCompare(b.student.className) ||
      a.student.fullName.localeCompare(b.student.fullName)
    );
}
