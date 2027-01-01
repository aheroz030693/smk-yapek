import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Users,
  UserCheck,
  Search,
  Printer,
  FileSpreadsheet,
  FileText,
  ChevronRight,
  Plus,
  Trash2,
  X,
  Eye,
  CalendarDays,
  CheckCircle2,
  Edit3,
  Upload,
  ArrowUpRight,
  History,
  Download,
  AlertTriangle,
  GraduationCap,
  ScanFace,
  MessageCircle,
} from 'lucide-react';
import {
  AttendanceRecord,
  AttendanceStatus,
  StudentRosterItem,
  StudentPromotionAction,
  StudentPromotionLog,
  loadAllAttendanceRecords,
  saveAllAttendanceRecords,
  loadStudentRoster,
  saveStudentRoster,
  loadPromotionHistory,
  savePromotionHistory,
  computeClassRecaps,
  computeStudentSummaries,
  formatMonthLabel,
  makeStudentInitials,
  nextAcademicYear,
  suggestPromotionTarget,
  parseStudentImportRows,
  buildStudentTemplateCsv,
} from '../../data/attendanceData';
import { checkFileSafety, safeImageSrc, sanitizeTextInput } from '../../utils/security';
import {
  printBorderedReport,
  exportBorderedExcel,
  exportBorderedPdf,
} from '../../utils/reportExport';
import { AdminFaceDetectionPanel } from './AdminFaceDetectionPanel';
import { AdminWaNotificationPanel } from './AdminWaNotificationPanel';
import { useFirebase } from '../../contexts/FirebaseContext';
import {
  syncStudentsToFirestore,
  syncAttendanceToFirestore,
  syncPromotionsToFirestore,
  FIRESTORE_SYNC_EVENT,
} from '../../services/firebaseService';

interface AdminAttendanceSectionProps {
  schoolName?: string;
  isDarkMode: boolean;
}

const STATUS_BADGE: Record<AttendanceStatus, string> = {
  Hadir: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  Terlambat: 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  Sakit: 'bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800',
  Izin: 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
  Alpa: 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800',
};

const STUDENT_STATUS_BADGE: Record<StudentRosterItem['status'], string> = {
  Aktif: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  Cuti: 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  Lulus: 'bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800',
  Pindah: 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700',
};

const DEFAULT_TEACHER_BY_MAJOR: Record<string, string> = {
  TKJ: 'Budi Santoso, S.Kom.',
  AKL: 'Dra. Sri Mulyani',
  TKR: 'Eko Prasetyo, S.T.',
  OTKP: 'Ratna Sari, S.Pd.',
  BDP: 'Hendra Wijaya, S.E.',
  TKKR: 'Agus Setiawan, S.T.',
};

interface PromotionDraftRow {
  selected: boolean;
  toClass: string;
  actionType: StudentPromotionAction;
}

export const AdminAttendanceSection: React.FC<AdminAttendanceSectionProps> = ({
  schoolName = 'SMK YAPEK GOMBONG',
}) => {
  const { isFirestoreAdmin } = useFirebase();
  const [students, setStudents] = useState<StudentRosterItem[]>(() => loadStudentRoster());
  const [records, setRecords] = useState<AttendanceRecord[]>(() => loadAllAttendanceRecords());
  const [promotions, setPromotions] = useState<StudentPromotionLog[]>(() => loadPromotionHistory());
  const prevStudentsRef = useRef<StudentRosterItem[]>(students);
  const prevRecordsRef = useRef<AttendanceRecord[]>(records);
  const prevPromotionsRef = useRef<StudentPromotionLog[]>(promotions);

  const [viewMode, setViewMode] = useState<'per_kelas' | 'per_siswa' | 'riwayat_naik' | 'ai_wajah' | 'wa_notif'>('per_kelas');
  const [monthFilter, setMonthFilter] = useState<string>('ALL');
  const [yearFilter, setYearFilter] = useState<string>('ALL');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Modal detail siswa & kelola presensi harian
  const [selectedStudent, setSelectedStudent] = useState<StudentRosterItem | null>(null);
  const [previewSnapshot, setPreviewSnapshot] = useState<AttendanceRecord | null>(null);
  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [formDate, setFormDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [formTime, setFormTime] = useState<string>('06:55');
  const [formStatus, setFormStatus] = useState<AttendanceStatus>('Hadir');
  const [formNotes, setFormNotes] = useState<string>('');

  // Modal Import Siswa
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [updateDuplicates, setUpdateDuplicates] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const importFileInputRef = useRef<HTMLInputElement | null>(null);

  // Modal Naik Kelas / Ganti Tahun Ajaran
  const [isPromoteOpen, setIsPromoteOpen] = useState(false);
  const [promoteSourceYear, setPromoteSourceYear] = useState('ALL');
  const [promoteSourceClass, setPromoteSourceClass] = useState('ALL');
  const [promoteTargetYear, setPromoteTargetYear] = useState(() => nextAcademicYear('2026/2027'));
  const [promoteNotes, setPromoteNotes] = useState('Kenaikan kelas otomatis pergantian tahun ajaran');
  const [promotionDrafts, setPromotionDrafts] = useState<Record<string, PromotionDraftRow>>({});

  // Modal Konfirmasi Hapus Siswa
  const [studentToDelete, setStudentToDelete] = useState<StudentRosterItem | null>(null);

  useEffect(() => {
    saveAllAttendanceRecords(records);
    const prev = prevRecordsRef.current;
    prevRecordsRef.current = records;
    if (isFirestoreAdmin && prev !== records) {
      void syncAttendanceToFirestore(prev, records).catch(() => {});
    }
  }, [records, isFirestoreAdmin]);

  useEffect(() => {
    saveStudentRoster(students);
    const prev = prevStudentsRef.current;
    prevStudentsRef.current = students;
    if (isFirestoreAdmin && prev !== students) {
      void syncStudentsToFirestore(prev, students).catch(() => {});
    }
  }, [students, isFirestoreAdmin]);

  useEffect(() => {
    savePromotionHistory(promotions);
    const prev = prevPromotionsRef.current;
    prevPromotionsRef.current = promotions;
    if (isFirestoreAdmin && prev !== promotions) {
      void syncPromotionsToFirestore(prev, promotions).catch(() => {});
    }
  }, [promotions, isFirestoreAdmin]);

  useEffect(() => {
    const onFirestoreSync = () => {
      const nextStudents = loadStudentRoster();
      const nextRecords = loadAllAttendanceRecords();
      const nextPromotions = loadPromotionHistory();
      prevStudentsRef.current = nextStudents;
      prevRecordsRef.current = nextRecords;
      prevPromotionsRef.current = nextPromotions;
      setStudents(nextStudents);
      setRecords(nextRecords);
      setPromotions(nextPromotions);
    };
    window.addEventListener(FIRESTORE_SYNC_EVENT, onFirestoreSync);
    return () => window.removeEventListener(FIRESTORE_SYNC_EVENT, onFirestoreSync);
  }, []);

  const availableMonths = useMemo(() => {
    const set = new Set<string>(records.map((r) => r.attendanceMonth || r.attendanceDate.slice(0, 7)));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [records]);

  const availableYears = useMemo(() => {
    return Array.from(new Set(students.map((s) => s.academicYear).filter(Boolean))).sort((a, b) =>
      b.localeCompare(a)
    );
  }, [students]);

  const rosterByYear = useMemo(() => {
    if (yearFilter === 'ALL') return students;
    return students.filter((s) => s.academicYear === yearFilter);
  }, [students, yearFilter]);

  const availableClasses = useMemo(() => {
    return Array.from(new Set(rosterByYear.map((s) => s.className))).sort();
  }, [rosterByYear]);

  const allClassesUnfiltered = useMemo(() => {
    return Array.from(new Set(students.map((s) => s.className))).sort();
  }, [students]);

  const filteredRecordsByYearAndMonth = useMemo(() => {
    const allowedStudentIds = new Set(rosterByYear.map((s) => s.id));
    return records.filter((r) => {
      if (yearFilter !== 'ALL' && !allowedStudentIds.has(r.studentId)) return false;
      if (monthFilter !== 'ALL' && (r.attendanceMonth || r.attendanceDate.slice(0, 7)) !== monthFilter) {
        return false;
      }
      return true;
    });
  }, [records, rosterByYear, yearFilter, monthFilter]);

  const classRecaps = useMemo(
    () => computeClassRecaps(filteredRecordsByYearAndMonth, monthFilter, rosterByYear),
    [filteredRecordsByYearAndMonth, monthFilter, rosterByYear]
  );

  const studentSummaries = useMemo(() => {
    const list = computeStudentSummaries(
      filteredRecordsByYearAndMonth,
      monthFilter,
      classFilter,
      rosterByYear
    );
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (row) =>
        row.student.fullName.toLowerCase().includes(q) ||
        row.student.nis.toLowerCase().includes(q) ||
        row.student.nisn.toLowerCase().includes(q) ||
        row.student.className.toLowerCase().includes(q) ||
        row.student.majorCode.toLowerCase().includes(q) ||
        row.student.academicYear.toLowerCase().includes(q)
    );
  }, [filteredRecordsByYearAndMonth, monthFilter, classFilter, rosterByYear, searchQuery]);

  const totalStats = useMemo(() => {
    let hadir = 0;
    let terlambat = 0;
    let sakit = 0;
    let izin = 0;
    let alpa = 0;
    let ai = 0;
    for (const r of filteredRecordsByYearAndMonth) {
      if (r.status === 'Hadir') hadir++;
      else if (r.status === 'Terlambat') terlambat++;
      else if (r.status === 'Sakit') sakit++;
      else if (r.status === 'Izin') izin++;
      else if (r.status === 'Alpa') alpa++;
      if (r.aiVerified) ai++;
    }
    const total = filteredRecordsByYearAndMonth.length;
    const pct = total > 0 ? Math.round(((hadir + terlambat) * 1000) / total) / 10 : 0;
    return { total, hadir, terlambat, sakit, izin, alpa, ai, pct };
  }, [filteredRecordsByYearAndMonth]);

  const selectedStudentLogs = useMemo(() => {
    if (!selectedStudent) return [];
    return records
      .filter((r) => {
        if (r.studentId !== selectedStudent.id) return false;
        if (monthFilter === 'ALL') return true;
        return (r.attendanceMonth || r.attendanceDate.slice(0, 7)) === monthFilter;
      })
      .sort((a, b) => b.attendanceDate.localeCompare(a.attendanceDate));
  }, [records, selectedStudent, monthFilter]);

  const parsedImportRows = useMemo(
    () => parseStudentImportRows(importText, students),
    [importText, students]
  );

  const importCounts = useMemo(() => {
    let valid = 0;
    let duplicate = 0;
    let error = 0;
    for (const row of parsedImportRows) {
      if (row.status === 'valid') valid++;
      else if (row.status === 'duplicate') duplicate++;
      else error++;
    }
    return { valid, duplicate, error };
  }, [parsedImportRows]);

  const promoteCandidates = useMemo(() => {
    return students
      .filter((s) => {
        if (s.status !== 'Aktif') return false;
        if (promoteSourceYear !== 'ALL' && s.academicYear !== promoteSourceYear) return false;
        if (promoteSourceClass !== 'ALL' && s.className !== promoteSourceClass) return false;
        return true;
      })
      .sort((a, b) => a.className.localeCompare(b.className) || a.fullName.localeCompare(b.fullName));
  }, [students, promoteSourceYear, promoteSourceClass]);

  const filteredPromotions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return promotions;
    return promotions.filter(
      (p) =>
        p.studentName.toLowerCase().includes(q) ||
        p.nis.toLowerCase().includes(q) ||
        p.fromClass.toLowerCase().includes(q) ||
        p.toClass.toLowerCase().includes(q) ||
        p.toAcademicYear.toLowerCase().includes(q)
    );
  }, [promotions, searchQuery]);

  const handleOpenClassDrilldown = (className: string) => {
    setClassFilter(className);
    setViewMode('per_siswa');
  };

  const resetLogForm = () => {
    setEditingLogId(null);
    setFormDate(new Date().toISOString().slice(0, 10));
    setFormTime('06:55');
    setFormStatus('Hadir');
    setFormNotes('');
  };

  const handleEditLog = (log: AttendanceRecord) => {
    setEditingLogId(log.id);
    setFormDate(log.attendanceDate);
    setFormTime(log.checkInTime ? log.checkInTime.slice(0, 5) : '06:55');
    setFormStatus(log.status);
    setFormNotes(log.notes || '');
  };

  const handleSaveStudentLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent || !formDate) return;
    const month = formDate.slice(0, 7);
    const hasTime = formStatus === 'Hadir' || formStatus === 'Terlambat';
    const cleanNotes = sanitizeTextInput(formNotes.trim(), 240);

    setRecords((prev) => {
      if (editingLogId) {
        return prev.map((item) =>
          item.id === editingLogId
            ? {
                ...item,
                attendanceDate: formDate,
                attendanceMonth: month,
                checkInTime: hasTime ? `${formTime}:00` : null,
                status: formStatus,
                notes: cleanNotes || item.notes,
              }
            : item
        );
      }

      const id = `att-${selectedStudent.id}-${formDate}`;
      const newRec: AttendanceRecord = {
        id,
        studentId: selectedStudent.id,
        attendanceDate: formDate,
        attendanceMonth: month,
        checkInTime: hasTime ? `${formTime}:00` : null,
        status: formStatus,
        attendanceMethod: hasTime ? 'Manual' : 'Surat Izin',
        aiVerified: false,
        aiConfidence: null,
        aiSummary: null,
        snapshotDataUrl: null,
        location: hasTime ? 'Kampus SMK YAPEK Gombong' : 'Rumah',
        notes: cleanNotes || `Dicatat oleh Admin (${formStatus})`,
      };
      const filtered = prev.filter(
        (r) => !(r.studentId === selectedStudent.id && r.attendanceDate === formDate)
      );
      return [newRec, ...filtered];
    });

    setNotice({
      type: 'success',
      text: editingLogId
        ? `Data presensi ${selectedStudent.fullName} berhasil diperbarui.`
        : `Catatan presensi ${formStatus} untuk ${selectedStudent.fullName} berhasil ditambahkan.`,
    });
    resetLogForm();
  };

  const handleDeleteLog = (logId: string) => {
    setRecords((prev) => prev.filter((item) => item.id !== logId));
    setNotice({
      type: 'success',
      text: 'Catatan presensi berhasil dihapus dan rekap kelas/siswa diperbarui otomatis.',
    });
  };

  // --- FITUR IMPORT SISWA ---
  const handleDownloadTemplateCsv = () => {
    const csv = '\uFEFF' + buildStudentTemplateCsv();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'template_import_siswa.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadTemplateExcel = () => {
    exportBorderedExcel({
      title: 'TEMPLATE IMPORT DATA SISWA',
      subtitle: '5 kolom wajib: NIS, Nama Siswa, Kelas, Jurusan, Tahun Aktif Siswa • Kolom ke-6 opsional: No WA Orang Tua (awalan 62)',
      fileName: 'template_import_siswa',
      headers: ['NIS', 'Nama Siswa', 'Kelas', 'Jurusan', 'Tahun Aktif Siswa', 'No WA Orang Tua (62...)'],
      rows: [
        ['26271001', 'Bima Satria Pratama', 'X TKJ 1', 'TKJ', '2026/2027', '6281234567890'],
        ['26271002', 'Nadia Putri Lestari', 'X AKL 1', 'AKL', '2026/2027', '6281234567899'],
        ['26271003', 'Rizki Ramadhan', 'XI TKR 1', 'TKR', '2026/2027', '6281398765432'],
      ],
      centerColumns: [0, 2, 3, 4, 5],
      schoolName,
    });
  };

  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setImportError(null);
    if (!file) return;

    const safety = checkFileSafety(file.name, ['csv', 'txt', 'tsv']);
    if (!safety.safe) {
      setImportError(safety.reason);
      e.target.value = '';
      return;
    }
    if (file.size <= 0 || file.size > 2 * 1024 * 1024) {
      setImportError('Ukuran file impor maksimal 2 MB.');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      if (/<script/i.test(content) || /<\?php/i.test(content)) {
        setImportError('File ditolak karena terdeteksi konten skrip berbahaya.');
        return;
      }
      setImportText(content);
    };
    reader.onerror = () => {
      setImportError('Gagal membaca file CSV/TXT.');
    };
    reader.readAsText(file, 'UTF-8');
    e.target.value = '';
  };

  const handleConfirmImport = () => {
    const toProcess = parsedImportRows.filter(
      (r) => r.status === 'valid' || (updateDuplicates && r.status === 'duplicate')
    );
    if (toProcess.length === 0) {
      setImportError('Tidak ada baris siswa valid untuk diimpor.');
      return;
    }

    let inserted = 0;
    let updated = 0;
    const nowStamp = Date.now();

    setStudents((prev) => {
      const next = [...prev];
      toProcess.forEach((row, idx) => {
        const existingIdx = next.findIndex(
          (s) => s.nis.trim().toLowerCase() === row.nis.trim().toLowerCase()
        );
        const teacher = DEFAULT_TEACHER_BY_MAJOR[row.majorCode] || 'Wali Kelas';
        if (existingIdx >= 0) {
          if (updateDuplicates) {
            next[existingIdx] = {
              ...next[existingIdx],
              fullName: row.fullName,
              initials: makeStudentInitials(row.fullName),
              className: row.className,
              majorCode: row.majorCode,
              academicYear: row.academicYear,
              homeroomTeacher: next[existingIdx].homeroomTeacher || teacher,
              parentPhone: row.parentPhone || next[existingIdx].parentPhone,
              status: 'Aktif',
            };
            updated++;
          }
        } else {
          next.push({
            id: `std-${nowStamp}-${idx}`,
            nis: row.nis,
            nisn: '',
            fullName: row.fullName,
            initials: makeStudentInitials(row.fullName),
            className: row.className,
            majorCode: row.majorCode,
            academicYear: row.academicYear,
            homeroomTeacher: teacher,
            parentName: '',
            parentPhone: row.parentPhone || '',
            facePhotoUrl: null,
            faceEnrolledAt: null,
            status: 'Aktif',
          });
          inserted++;
        }
      });
      return next;
    });

    setIsImportOpen(false);
    setImportText('');
    setImportError(null);
    setViewMode('per_siswa');
    setClassFilter('ALL');
    setYearFilter('ALL');
    setNotice({
      type: 'success',
      text: `Import siswa selesai: ${inserted} data baru ditambahkan${updated > 0 ? `, ${updated} data diperbarui` : ''}.`,
    });
  };

  // --- FITUR NAIK KELAS / GANTI TAHUN AJARAN ---
  const openPromoteModal = () => {
    const baseYear = availableYears[0] || '2026/2027';
    const nextYear = nextAcademicYear(baseYear);
    setPromoteSourceYear('ALL');
    setPromoteSourceClass('ALL');
    setPromoteTargetYear(nextYear);
    setPromoteNotes('Kenaikan kelas otomatis pergantian tahun ajaran');

    const drafts: Record<string, PromotionDraftRow> = {};
    students
      .filter((s) => s.status === 'Aktif')
      .forEach((s) => {
        const suggestion = suggestPromotionTarget(s.className);
        drafts[s.id] = {
          selected: true,
          toClass: suggestion.toClass,
          actionType: suggestion.actionType,
        };
      });
    setPromotionDrafts(drafts);
    setIsPromoteOpen(true);
  };

  const handleToggleAllPromote = (checked: boolean) => {
    setPromotionDrafts((prev) => {
      const next = { ...prev };
      promoteCandidates.forEach((s) => {
        const suggestion = suggestPromotionTarget(s.className);
        next[s.id] = {
          selected: checked,
          toClass: prev[s.id]?.toClass ?? suggestion.toClass,
          actionType: prev[s.id]?.actionType ?? suggestion.actionType,
        };
      });
      return next;
    });
  };

  const handleUpdateDraft = (studentId: string, patch: Partial<PromotionDraftRow>) => {
    setPromotionDrafts((prev) => {
      const currentStudent = students.find((s) => s.id === studentId);
      const suggestion = suggestPromotionTarget(currentStudent?.className || '');
      const existing = prev[studentId] || {
        selected: true,
        toClass: suggestion.toClass,
        actionType: suggestion.actionType,
      };
      return {
        ...prev,
        [studentId]: { ...existing, ...patch },
      };
    });
  };

  const selectedPromoteCount = useMemo(
    () => promoteCandidates.filter((s) => promotionDrafts[s.id]?.selected).length,
    [promoteCandidates, promotionDrafts]
  );

  const handleConfirmPromote = () => {
    const targetYear = sanitizeTextInput(promoteTargetYear.trim(), 20);
    if (!targetYear) {
      setNotice({ type: 'error', text: 'Tahun ajaran tujuan wajib diisi (contoh: 2027/2028).' });
      return;
    }

    const cleanNote = sanitizeTextInput(promoteNotes.trim(), 240);
    const chosen = promoteCandidates.filter((s) => promotionDrafts[s.id]?.selected);
    if (chosen.length === 0) return;

    const nowLabel = new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date());

    const newLogs: StudentPromotionLog[] = [];
    const updatesById = new Map<string, Partial<StudentRosterItem>>();

    chosen.forEach((student, idx) => {
      const draft = promotionDrafts[student.id];
      const actionType: StudentPromotionAction = draft?.actionType || 'Naik Kelas';
      const toClass =
        actionType === 'Tinggal Kelas' || actionType === 'Lulus' || actionType === 'Pindah'
          ? actionType === 'Tinggal Kelas'
            ? student.className
            : sanitizeTextInput((draft?.toClass || student.className).trim(), 40)
          : sanitizeTextInput((draft?.toClass || student.className).trim(), 40) || student.className;

      const newStatus: StudentRosterItem['status'] =
        actionType === 'Lulus' ? 'Lulus' : actionType === 'Pindah' ? 'Pindah' : 'Aktif';

      updatesById.set(student.id, {
        className: toClass,
        academicYear: actionType === 'Lulus' || actionType === 'Pindah' ? student.academicYear : targetYear,
        status: newStatus,
      });

      newLogs.push({
        id: `prm-${Date.now()}-${idx}`,
        studentId: student.id,
        nis: student.nis,
        studentName: student.fullName,
        fromClass: student.className,
        toClass,
        fromAcademicYear: student.academicYear,
        toAcademicYear: targetYear,
        actionType,
        notes: cleanNote || `${actionType} ke ${toClass} (${targetYear})`,
        promotedBy: 'Admin CMS',
        createdAt: nowLabel,
      });
    });

    setStudents((prev) =>
      prev.map((s) => (updatesById.has(s.id) ? { ...s, ...updatesById.get(s.id)! } : s))
    );
    setPromotions((prev) => [...newLogs, ...prev]);
    setIsPromoteOpen(false);
    setClassFilter('ALL');
    setYearFilter('ALL');
    setNotice({
      type: 'success',
      text: `${chosen.length} siswa berhasil diproses untuk pergantian tahun ajaran ${targetYear}. Riwayat tersimpan di tab Riwayat Naik Kelas.`,
    });
  };

  // --- FITUR HAPUS SISWA ---
  const handleConfirmDeleteStudent = () => {
    if (!studentToDelete) return;
    const target = studentToDelete;
    setStudents((prev) => prev.filter((s) => s.id !== target.id));
    setRecords((prev) => prev.filter((r) => r.studentId !== target.id));
    if (selectedStudent?.id === target.id) {
      setSelectedStudent(null);
    }
    setStudentToDelete(null);
    setNotice({
      type: 'success',
      text: `Data siswa ${target.fullName} (NIS: ${target.nis}) beserta seluruh log presensinya berhasil dihapus.`,
    });
  };

  // --- REPORT BUILDERS ---
  const buildClassReport = () => ({
    title: 'REKAPITULASI PRESENSI SISWA PER KELAS',
    subtitle: `Tahun Aktif: ${yearFilter === 'ALL' ? 'Semua Tahun' : yearFilter} • Periode: ${formatMonthLabel(monthFilter)}`,
    fileName: `rekap_presensi_per_kelas_${monthFilter}`,
    headers: ['No', 'Kelas', 'Jurusan', 'Wali Kelas', 'Jml Siswa', 'Hadir', 'Terlambat', 'Sakit', 'Izin', 'Alpa', 'AI Verified', '% Hadir'],
    rows: classRecaps.map((c, idx) => [
      idx + 1,
      c.className,
      c.majorCode,
      c.homeroomTeacher,
      c.studentCount,
      c.totalHadir,
      c.totalTerlambat,
      c.totalSakit,
      c.totalIzin,
      c.totalAlpa,
      c.totalAiVerified,
      `${c.attendancePercentage.toFixed(1)}%`,
    ]),
    centerColumns: [0, 2, 4, 5, 6, 7, 8, 9, 10, 11],
    orientation: 'landscape' as const,
    schoolName,
    filterInfo: `Rekap Per Kelas • Tahun: ${yearFilter === 'ALL' ? 'Semua' : yearFilter} • Periode: ${formatMonthLabel(monthFilter)}`,
    summaryItems: [
      { label: 'Total Kelas', value: classRecaps.length },
      { label: 'Hadir', value: totalStats.hadir },
      { label: 'Terlambat', value: totalStats.terlambat },
      { label: 'Sakit/Izin', value: totalStats.sakit + totalStats.izin },
      { label: 'Alpa', value: totalStats.alpa },
      { label: '% Kehadiran', value: `${totalStats.pct.toFixed(1)}%` },
    ],
    signatureRight: {
      title: 'Waka Kesiswaan',
      name: 'Kepala Bagian Kesiswaan',
      nip: schoolName,
    },
  });

  const buildStudentReport = () => ({
    title: 'REKAPITULASI PRESENSI PER SISWA',
    subtitle: `Tahun: ${yearFilter === 'ALL' ? 'Semua Tahun' : yearFilter} • Kelas: ${classFilter === 'ALL' ? 'Semua Kelas' : classFilter} • Periode: ${formatMonthLabel(monthFilter)}`,
    fileName: `rekap_presensi_per_siswa_${classFilter}_${monthFilter}`,
    headers: ['No', 'NIS', 'Nama Siswa', 'Kelas', 'Jurusan', 'Tahun Aktif', 'Status', 'Hadir', 'Terlambat', 'Sakit', 'Izin', 'Alpa', 'AI', '% Hadir'],
    rows: studentSummaries.map((row, idx) => [
      idx + 1,
      row.student.nis,
      row.student.fullName,
      row.student.className,
      row.student.majorCode,
      row.student.academicYear,
      row.student.status,
      row.totalHadir,
      row.totalTerlambat,
      row.totalSakit,
      row.totalIzin,
      row.totalAlpa,
      row.totalAiVerified,
      `${row.attendancePercentage.toFixed(1)}%`,
    ]),
    centerColumns: [0, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
    orientation: 'landscape' as const,
    schoolName,
    filterInfo: `Kelas: ${classFilter === 'ALL' ? 'Semua Kelas' : classFilter} • Tahun: ${yearFilter === 'ALL' ? 'Semua' : yearFilter} • Periode: ${formatMonthLabel(monthFilter)}`,
    summaryItems: [
      { label: 'Total Siswa', value: studentSummaries.length },
      { label: 'Total Log', value: totalStats.total },
      { label: 'Hadir', value: totalStats.hadir },
      { label: 'Terlambat', value: totalStats.terlambat },
      { label: 'AI Verified', value: totalStats.ai },
      { label: '% Kehadiran', value: `${totalStats.pct.toFixed(1)}%` },
    ],
    signatureRight: {
      title: 'Waka Kesiswaan',
      name: 'Kepala Bagian Kesiswaan',
      nip: schoolName,
    },
  });

  const buildPromotionReport = () => ({
    title: 'RIWAYAT KENAIKAN KELAS & PERGANTIAN TAHUN AJARAN',
    subtitle: `Total Riwayat: ${filteredPromotions.length} perubahan`,
    fileName: `riwayat_kenaikan_kelas`,
    headers: ['No', 'Waktu', 'NIS', 'Nama Siswa', 'Kelas Asal', 'Kelas Tujuan', 'Tahun Asal', 'Tahun Tujuan', 'Aksi', 'Catatan'],
    rows: filteredPromotions.map((p, idx) => [
      idx + 1,
      p.createdAt,
      p.nis,
      p.studentName,
      p.fromClass,
      p.toClass,
      p.fromAcademicYear,
      p.toAcademicYear,
      p.actionType,
      p.notes || '-',
    ]),
    centerColumns: [0, 2, 4, 5, 6, 7, 8],
    orientation: 'landscape' as const,
    schoolName,
    filterInfo: 'Arsip Kenaikan Kelas & Kelulusan Siswa',
    signatureRight: {
      title: 'Waka Kesiswaan',
      name: 'Kepala Bagian Kesiswaan',
      nip: schoolName,
    },
  });

  const buildSingleStudentReport = (student: StudentRosterItem) => ({
    title: `RIWAYAT PRESENSI SISWA - ${student.fullName.toUpperCase()}`,
    subtitle: `NIS: ${student.nis} • Kelas: ${student.className} • Jurusan: ${student.majorCode} • Tahun: ${student.academicYear}`,
    fileName: `presensi_${student.nis}_${monthFilter}`,
    headers: ['No', 'Tanggal', 'Jam Masuk', 'Status', 'Metode', 'Verifikasi AI', 'Skor AI (%)', 'Catatan'],
    rows: selectedStudentLogs.map((l, idx) => [
      idx + 1,
      l.attendanceDate,
      l.checkInTime ? `${l.checkInTime.slice(0, 5)} WIB` : '-',
      l.status,
      l.attendanceMethod,
      l.aiVerified ? 'Ya' : 'Tidak',
      l.aiConfidence !== null ? l.aiConfidence.toFixed(1) : '-',
      l.aiSummary || l.notes || '-',
    ]),
    centerColumns: [0, 1, 2, 3, 4, 5, 6],
    orientation: 'portrait' as const,
    schoolName,
    filterInfo: `Wali Kelas: ${student.homeroomTeacher}`,
    signatureRight: { title: 'Wali Kelas', name: student.homeroomTeacher },
  });

  const activeReport =
    viewMode === 'per_kelas'
      ? buildClassReport()
      : viewMode === 'per_siswa'
        ? buildStudentReport()
        : buildPromotionReport();

  const deleteStudentLogCount = studentToDelete
    ? records.filter((r) => r.studentId === studentToDelete.id).length
    : 0;

  return (
    <div className="space-y-6">
      {/* Banner Header */}
      <div className="rounded-3xl bg-gradient-to-r from-[#0F4374] to-[#17528a] text-white p-6 sm:p-8 shadow-lg flex flex-col xl:flex-row xl:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-400 text-slate-950 uppercase inline-flex items-center gap-1">
              <Camera className="w-3 h-3" />
              <span>Backend Presensi &amp; Data Siswa</span>
            </span>
            <span className="text-xs text-blue-200">
              {students.length} Siswa • {allClassesUnfiltered.length} Kelas • {availableYears.length} Tahun Ajaran
            </span>
          </div>
          <h2 className="text-2xl font-black">Rekap Presensi, Import &amp; Kenaikan Kelas</h2>
          <p className="text-xs text-blue-100 max-w-2xl">
            Kelola rekap kehadiran per kelas dan per siswa, import daftar siswa (NIS, Nama, Kelas, Jurusan, Tahun Aktif), proses naik kelas saat tahun ajaran berubah, hapus data siswa, serta cetak/ekspor laporan berborder rapi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setImportError(null);
              setIsImportOpen(true);
            }}
            className="px-3.5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-sm"
          >
            <Upload className="w-4 h-4" />
            <span>Import Siswa</span>
          </button>
          <button
            type="button"
            onClick={openPromoteModal}
            className="px-3.5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm"
          >
            <ArrowUpRight className="w-4 h-4" />
            <span>Naik Kelas</span>
          </button>
          {(viewMode === 'per_kelas' || viewMode === 'per_siswa' || viewMode === 'riwayat_naik') && (
            <>
              <button
                type="button"
                onClick={() => printBorderedReport(activeReport)}
                className="px-3.5 py-2.5 rounded-xl bg-white text-[#0F4374] hover:bg-blue-50 font-bold text-xs flex items-center gap-1.5 shadow-sm"
              >
                <Printer className="w-4 h-4" />
                <span>Cetak</span>
              </button>
              <button
                type="button"
                onClick={() => exportBorderedExcel(activeReport)}
                className="px-3.5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Excel (.xls)</span>
              </button>
              <button
                type="button"
                onClick={() => exportBorderedPdf(activeReport)}
                className="px-3.5 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm"
              >
                <FileText className="w-4 h-4" />
                <span>PDF</span>
              </button>
            </>
          )}
        </div>
      </div>

      {notice && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-semibold flex items-center justify-between gap-2 ${
            notice.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
              : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
          }`}
        >
          <span className="flex items-center gap-2">
            {notice.type === 'error' ? (
              <AlertTriangle className="w-4 h-4" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
            {notice.text}
          </span>
          <button type="button" onClick={() => setNotice(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* KPI Ringkas */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-center">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-2xl font-black text-emerald-600">{totalStats.hadir}</div>
          <div className="text-[11px] font-bold text-slate-500">Hadir</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-2xl font-black text-amber-500">{totalStats.terlambat}</div>
          <div className="text-[11px] font-bold text-slate-500">Terlambat</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-2xl font-black text-sky-600">{totalStats.sakit}</div>
          <div className="text-[11px] font-bold text-slate-500">Sakit</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-2xl font-black text-indigo-600">{totalStats.izin}</div>
          <div className="text-[11px] font-bold text-slate-500">Izin</div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-2xl font-black text-rose-600">{totalStats.alpa}</div>
          <div className="text-[11px] font-bold text-slate-500">Alpa</div>
        </div>
        <div className="p-4 rounded-2xl bg-[#0F4374] text-white">
          <div className="text-2xl font-black text-amber-300">{totalStats.pct.toFixed(1)}%</div>
          <div className="text-[11px] font-bold text-sky-100">Rata Kehadiran</div>
        </div>
      </div>

      {/* Mode Switcher & Filter */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode('per_kelas')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${
              viewMode === 'per_kelas'
                ? 'bg-[#0F4374] text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Users className="w-4 h-4 text-amber-400" />
            <span>Rekap Per Kelas</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('per_siswa')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${
              viewMode === 'per_siswa'
                ? 'bg-[#0F4374] text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <UserCheck className="w-4 h-4 text-amber-400" />
            <span>Rekap Per Siswa ({rosterByYear.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('riwayat_naik')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${
              viewMode === 'riwayat_naik'
                ? 'bg-[#0F4374] text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <History className="w-4 h-4 text-amber-400" />
            <span>Riwayat Naik Kelas ({promotions.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('ai_wajah')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${
              viewMode === 'ai_wajah'
                ? 'bg-[#0F4374] text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <ScanFace className="w-4 h-4 text-amber-400" />
            <span>Deteksi AI Wajah</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('wa_notif')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${
              viewMode === 'wa_notif'
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <MessageCircle className="w-4 h-4 text-emerald-400" />
            <span>Notifikasi WA 08.00</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(viewMode === 'per_kelas' || viewMode === 'per_siswa') && (
            <>
              <div className="flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4 text-slate-400" />
                <select
                  value={yearFilter}
                  onChange={(e) => {
                    setYearFilter(e.target.value);
                    setClassFilter('ALL');
                  }}
                  className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold"
                >
                  <option value="ALL">Semua Tahun Aktif</option>
                  {availableYears.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <CalendarDays className="w-4 h-4 text-slate-400" />
                <select
                  value={monthFilter}
                  onChange={(e) => setMonthFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold"
                >
                  <option value="ALL">Semua Bulan</option>
                  {availableMonths.map((ym) => (
                    <option key={ym} value={ym}>
                      {formatMonthLabel(ym)}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          {viewMode === 'per_siswa' && (
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold"
            >
              <option value="ALL">Semua Kelas</option>
              {availableClasses.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          )}

          {(viewMode === 'per_siswa' || viewMode === 'riwayat_naik') && (
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  viewMode === 'riwayat_naik' ? 'Cari siswa / kelas...' : 'Cari nama / NIS / jurusan...'
                }
                className="pl-8 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
            </div>
          )}
        </div>
      </div>

      {/* TABEL 1: REKAP PER KELAS */}
      {viewMode === 'per_kelas' && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 uppercase text-[10px] font-bold">
                <tr>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">No</th>
                  <th className="py-3 px-4 border border-slate-200 dark:border-slate-700">Kelas</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">Jurusan</th>
                  <th className="py-3 px-4 border border-slate-200 dark:border-slate-700">Wali Kelas</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">Siswa</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">Hadir</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">Terlambat</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">Sakit</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">Izin</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">Alpa</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">AI</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">% Hadir</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">Detail</th>
                </tr>
              </thead>
              <tbody>
                {classRecaps.length === 0 ? (
                  <tr>
                    <td
                      colSpan={13}
                      className="py-8 text-center text-slate-400 border border-slate-200 dark:border-slate-700"
                    >
                      Belum ada data kelas. Silakan klik tombol Import Siswa.
                    </td>
                  </tr>
                ) : (
                  classRecaps.map((cls, idx) => (
                    <tr
                      key={cls.className}
                      className="hover:bg-sky-50/50 dark:hover:bg-slate-800/40"
                    >
                      <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center font-mono text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-4 border border-slate-200 dark:border-slate-700 font-black text-[#0F4374] dark:text-sky-300">
                        {cls.className}
                      </td>
                      <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center font-bold">
                        {cls.majorCode}
                      </td>
                      <td className="py-3 px-4 border border-slate-200 dark:border-slate-700">
                        {cls.homeroomTeacher}
                      </td>
                      <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center font-bold">
                        {cls.studentCount}
                      </td>
                      <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center font-bold text-emerald-700 dark:text-emerald-300">
                        {cls.totalHadir}
                      </td>
                      <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center font-bold text-amber-700 dark:text-amber-300">
                        {cls.totalTerlambat}
                      </td>
                      <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center text-sky-700 dark:text-sky-300">
                        {cls.totalSakit}
                      </td>
                      <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center text-indigo-700 dark:text-indigo-300">
                        {cls.totalIzin}
                      </td>
                      <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center text-rose-700 dark:text-rose-300">
                        {cls.totalAlpa}
                      </td>
                      <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center font-semibold">
                        {cls.totalAiVerified}
                      </td>
                      <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center font-black">
                        {cls.attendancePercentage.toFixed(1)}%
                      </td>
                      <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">
                        <button
                          type="button"
                          onClick={() => handleOpenClassDrilldown(cls.className)}
                          className="px-3 py-1.5 rounded-lg bg-[#0F4374] hover:bg-blue-900 text-white text-[10px] font-bold inline-flex items-center gap-1"
                        >
                          <span>Lihat Siswa</span>
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TABEL 2: REKAP PER SISWA */}
      {viewMode === 'per_siswa' && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 uppercase text-[10px] font-bold">
                <tr>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">No</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700">NIS</th>
                  <th className="py-3 px-4 border border-slate-200 dark:border-slate-700">Nama Siswa</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">Kelas</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">Jurusan</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">Tahun Aktif</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">Status</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">H</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">T</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">S</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">I</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">A</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">% Hadir</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {studentSummaries.length === 0 ? (
                  <tr>
                    <td
                      colSpan={14}
                      className="py-8 text-center text-slate-400 border border-slate-200 dark:border-slate-700"
                    >
                      Tidak ada siswa yang sesuai dengan filter.
                    </td>
                  </tr>
                ) : (
                  studentSummaries.map((row, idx) => (
                    <tr
                      key={row.student.id}
                      className="hover:bg-sky-50/50 dark:hover:bg-slate-800/40"
                    >
                      <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center font-mono text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 font-mono font-semibold whitespace-nowrap">
                        {row.student.nis}
                      </td>
                      <td className="py-3 px-4 border border-slate-200 dark:border-slate-700 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        {row.student.fullName}
                      </td>
                      <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center font-semibold whitespace-nowrap">
                        {row.student.className}
                      </td>
                      <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center font-bold">
                        {row.student.majorCode}
                      </td>
                      <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center font-mono whitespace-nowrap">
                        {row.student.academicYear}
                      </td>
                      <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${STUDENT_STATUS_BADGE[row.student.status]}`}
                        >
                          {row.student.status}
                        </span>
                      </td>
                      <td className="py-3 px-2.5 border border-slate-200 dark:border-slate-700 text-center font-bold text-emerald-700 dark:text-emerald-300">
                        {row.totalHadir}
                      </td>
                      <td className="py-3 px-2.5 border border-slate-200 dark:border-slate-700 text-center font-bold text-amber-700 dark:text-amber-300">
                        {row.totalTerlambat}
                      </td>
                      <td className="py-3 px-2.5 border border-slate-200 dark:border-slate-700 text-center text-sky-700 dark:text-sky-300">
                        {row.totalSakit}
                      </td>
                      <td className="py-3 px-2.5 border border-slate-200 dark:border-slate-700 text-center text-indigo-700 dark:text-indigo-300">
                        {row.totalIzin}
                      </td>
                      <td className="py-3 px-2.5 border border-slate-200 dark:border-slate-700 text-center text-rose-700 dark:text-rose-300">
                        {row.totalAlpa}
                      </td>
                      <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center font-black">
                        {row.attendancePercentage.toFixed(1)}%
                      </td>
                      <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              resetLogForm();
                              setSelectedStudent(row.student);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-[#0F4374] hover:bg-blue-900 text-white text-[10px] font-bold inline-flex items-center gap-1"
                            title="Kelola presensi harian"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Kelola</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setStudentToDelete(row.student)}
                            className="p-1.5 rounded-lg bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 hover:bg-rose-200 dark:hover:bg-rose-900/70"
                            title="Hapus data siswa"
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
          <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-700 text-[10px] text-slate-500 flex flex-wrap items-center justify-between gap-2">
            <span>Keterangan kolom: H = Hadir • T = Terlambat • S = Sakit • I = Izin • A = Alpa</span>
            <span>Menampilkan {studentSummaries.length} siswa</span>
          </div>
        </div>
      )}

      {/* TABEL 3: RIWAYAT NAIK KELAS */}
      {viewMode === 'riwayat_naik' && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 uppercase text-[10px] font-bold">
                <tr>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">No</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700">Waktu</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700">NIS</th>
                  <th className="py-3 px-4 border border-slate-200 dark:border-slate-700">Nama Siswa</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">Kelas Asal</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">Kelas Tujuan</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">Tahun Ajaran</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">Aksi</th>
                  <th className="py-3 px-4 border border-slate-200 dark:border-slate-700">Catatan</th>
                </tr>
              </thead>
              <tbody>
                {filteredPromotions.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="py-10 text-center text-slate-400 border border-slate-200 dark:border-slate-700"
                    >
                      Belum ada riwayat kenaikan kelas. Klik tombol <strong>Naik Kelas</strong> untuk memproses pergantian tahun ajaran.
                    </td>
                  </tr>
                ) : (
                  filteredPromotions.map((p, idx) => (
                    <tr key={p.id} className="hover:bg-sky-50/50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center font-mono text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 whitespace-nowrap text-slate-500">
                        {p.createdAt}
                      </td>
                      <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 font-mono">
                        {p.nis}
                      </td>
                      <td className="py-3 px-4 border border-slate-200 dark:border-slate-700 font-bold text-slate-900 dark:text-white">
                        {p.studentName}
                      </td>
                      <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">
                        {p.fromClass}
                      </td>
                      <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center font-bold text-[#0F4374] dark:text-sky-300">
                        {p.toClass}
                      </td>
                      <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center font-mono whitespace-nowrap">
                        {p.fromAcademicYear} → {p.toAcademicYear}
                      </td>
                      <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                            p.actionType === 'Naik Kelas'
                              ? 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                              : p.actionType === 'Lulus'
                                ? 'bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800'
                                : 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800'
                          }`}
                        >
                          {p.actionType}
                        </span>
                      </td>
                      <td className="py-3 px-4 border border-slate-200 dark:border-slate-700">
                        {p.notes || '-'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: DETEKSI AI WAJAH PER SISWA */}
      {viewMode === 'ai_wajah' && (
        <AdminFaceDetectionPanel
          students={students}
          records={records}
          onUpdateStudent={(studentId, patch) => {
            setStudents((prev) =>
              prev.map((s) => (s.id === studentId ? { ...s, ...patch } : s))
            );
            setSelectedStudent((prev) =>
              prev && prev.id === studentId ? { ...prev, ...patch } : prev
            );
          }}
          onRecordAttendance={(newRec) => {
            setRecords((prev) => {
              const filtered = prev.filter(
                (r) => !(r.studentId === newRec.studentId && r.attendanceDate === newRec.attendanceDate)
              );
              return [newRec, ...filtered];
            });
          }}
          onNotice={(n) => setNotice(n)}
        />
      )}

      {/* TAB 5: NOTIFIKASI WA OTOMATIS 08.00 WIB */}
      {viewMode === 'wa_notif' && (
        <AdminWaNotificationPanel
          students={students}
          records={records}
          schoolName={schoolName}
          onUpdateStudentPhone={(studentId, parentPhone) => {
            setStudents((prev) =>
              prev.map((s) => (s.id === studentId ? { ...s, parentPhone } : s))
            );
            setSelectedStudent((prev) =>
              prev && prev.id === studentId ? { ...prev, parentPhone } : prev
            );
          }}
          onBulkUpdateParentContacts={(updates) => {
            const byId = new Map(updates.map((u) => [u.studentId, u]));
            setStudents((prev) =>
              prev.map((s) => {
                const u = byId.get(s.id);
                if (!u) return s;
                return {
                  ...s,
                  parentPhone: u.parentPhone,
                  parentName: u.parentName ? u.parentName : s.parentName,
                };
              })
            );
            setSelectedStudent((prev) => {
              if (!prev) return prev;
              const u = byId.get(prev.id);
              if (!u) return prev;
              return {
                ...prev,
                parentPhone: u.parentPhone,
                parentName: u.parentName ? u.parentName : prev.parentName,
              };
            });
          }}
          onNotice={(n) => setNotice(n)}
        />
      )}

      {/* MODAL IMPORT SISWA */}
      {isImportOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setIsImportOpen(false)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 max-w-4xl w-full p-6 space-y-5 shadow-2xl my-auto max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Upload className="w-5 h-5 text-[#0F4374] dark:text-sky-400" />
                  <span>Import Data Siswa</span>
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Kolom wajib: <strong>NIS</strong>, <strong>Nama Siswa</strong>, <strong>Kelas</strong>, <strong>Jurusan</strong>, <strong>Tahun Aktif Siswa</strong> • Kolom ke-6: <strong>No HP Orang Tua (awalan 62)</strong>. Awalan <code>08...</code> / <code>+62...</code> otomatis diubah menjadi <code>62...</code>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsImportOpen(false)}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadTemplateCsv}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh Template CSV</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadTemplateExcel}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Unduh Template Excel (.xls)</span>
              </button>
              <input
                ref={importFileInputRef}
                type="file"
                accept=".csv,.txt,.tsv"
                onChange={handleImportFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => importFileInputRef.current?.click()}
                className="px-3.5 py-2 rounded-xl bg-[#0F4374] hover:bg-blue-900 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Pilih File CSV / TXT</span>
              </button>
            </div>

            {importError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
                {importError}
              </div>
            )}

            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Atau tempel (copy-paste) langsung dari Excel / Google Sheets / CSV:
              </label>
              <textarea
                rows={5}
                value={importText}
                onChange={(e) => {
                  setImportText(e.target.value);
                  setImportError(null);
                }}
                placeholder={`NIS,Nama Siswa,Kelas,Jurusan,Tahun Aktif Siswa,No HP Orang Tua (62...)\n26271001,Bima Satria Pratama,X TKJ 1,TKJ,2026/2027,6281234567890\n26271002,Nadia Putri Lestari,X AKL 1,AKL,2026/2027,081234567899`}
                className="w-full p-3 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-[#0F4374]"
              />
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={updateDuplicates}
                  onChange={(e) => setUpdateDuplicates(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>Perbarui data siswa jika NIS sudah terdaftar</span>
              </label>
            </div>

            {parsedImportRows.length > 0 && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                  <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                    Valid: {importCounts.valid}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                    NIS Sudah Ada: {importCounts.duplicate}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                    Error: {importCounts.error}
                  </span>
                </div>

                <div className="overflow-x-auto max-h-60 rounded-2xl border border-slate-200 dark:border-slate-700">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-100 dark:bg-slate-800 text-[10px] uppercase font-bold sticky top-0">
                      <tr>
                        <th className="py-2 px-2.5 border border-slate-200 dark:border-slate-700 text-center">Baris</th>
                        <th className="py-2 px-2.5 border border-slate-200 dark:border-slate-700">NIS</th>
                        <th className="py-2 px-2.5 border border-slate-200 dark:border-slate-700">Nama Siswa</th>
                        <th className="py-2 px-2.5 border border-slate-200 dark:border-slate-700">Kelas</th>
                        <th className="py-2 px-2.5 border border-slate-200 dark:border-slate-700">Jurusan</th>
                        <th className="py-2 px-2.5 border border-slate-200 dark:border-slate-700">Tahun Aktif</th>
                        <th className="py-2 px-2.5 border border-slate-200 dark:border-slate-700">No WA Ortu (62...)</th>
                        <th className="py-2 px-2.5 border border-slate-200 dark:border-slate-700">Keterangan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parsedImportRows.map((row, idx) => (
                        <tr key={`${row.rowNumber}-${idx}`}>
                          <td className="py-2 px-2.5 border border-slate-200 dark:border-slate-700 text-center font-mono">
                            {row.rowNumber}
                          </td>
                          <td className="py-2 px-2.5 border border-slate-200 dark:border-slate-700 font-mono">
                            {row.nis || '-'}
                          </td>
                          <td className="py-2 px-2.5 border border-slate-200 dark:border-slate-700 font-semibold">
                            {row.fullName || '-'}
                          </td>
                          <td className="py-2 px-2.5 border border-slate-200 dark:border-slate-700">
                            {row.className || '-'}
                          </td>
                          <td className="py-2 px-2.5 border border-slate-200 dark:border-slate-700 font-bold">
                            {row.majorCode || '-'}
                          </td>
                          <td className="py-2 px-2.5 border border-slate-200 dark:border-slate-700 font-mono">
                            {row.academicYear || '-'}
                          </td>
                          <td className="py-2 px-2.5 border border-slate-200 dark:border-slate-700 font-mono text-emerald-700 dark:text-emerald-300">
                            {row.parentPhone || '-'}
                          </td>
                          <td
                            className={`py-2 px-2.5 border border-slate-200 dark:border-slate-700 font-semibold ${
                              row.status === 'valid'
                                ? 'text-emerald-700 dark:text-emerald-300'
                                : row.status === 'duplicate'
                                  ? 'text-amber-700 dark:text-amber-300'
                                  : 'text-rose-700 dark:text-rose-300'
                            }`}
                          >
                            {row.message}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsImportOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmImport}
                disabled={
                  importCounts.valid === 0 && !(updateDuplicates && importCounts.duplicate > 0)
                }
                className="px-5 py-2 rounded-xl bg-[#0F4374] hover:bg-blue-900 disabled:opacity-40 text-white text-xs font-bold"
              >
                Impor {importCounts.valid + (updateDuplicates ? importCounts.duplicate : 0)} Siswa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL NAIK KELAS / GANTI TAHUN AJARAN */}
      {isPromoteOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setIsPromoteOpen(false)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 max-w-5xl w-full p-6 space-y-5 shadow-2xl my-auto max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <ArrowUpRight className="w-5 h-5 text-sky-600" />
                  <span>Naik Kelas &amp; Pergantian Tahun Ajaran</span>
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Otomatis menyarankan kenaikan tingkat (X → XI, XI → XII, XII → Lulus). Anda dapat menyesuaikan kelas tujuan dan aksi tiap siswa.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsPromoteOpen(false)}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Filter Tahun Asal</label>
                <select
                  value={promoteSourceYear}
                  onChange={(e) => setPromoteSourceYear(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-semibold"
                >
                  <option value="ALL">Semua Tahun</option>
                  {availableYears.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Filter Kelas Asal</label>
                <select
                  value={promoteSourceClass}
                  onChange={(e) => setPromoteSourceClass(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-semibold"
                >
                  <option value="ALL">Semua Kelas Aktif</option>
                  {allClassesUnfiltered.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Tahun Ajaran Tujuan *</label>
                <input
                  type="text"
                  maxLength={20}
                  value={promoteTargetYear}
                  onChange={(e) => setPromoteTargetYear(e.target.value)}
                  placeholder="Contoh: 2027/2028"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono font-bold"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Catatan</label>
                <input
                  type="text"
                  maxLength={240}
                  value={promoteNotes}
                  onChange={(e) => setPromoteNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>

            <div className="overflow-x-auto max-h-72 rounded-2xl border border-slate-200 dark:border-slate-700">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-100 dark:bg-slate-800 text-[10px] uppercase font-bold sticky top-0">
                  <tr>
                    <th className="py-2.5 px-3 border border-slate-200 dark:border-slate-700 text-center w-10">
                      <input
                        type="checkbox"
                        checked={
                          promoteCandidates.length > 0 &&
                          selectedPromoteCount === promoteCandidates.length
                        }
                        onChange={(e) => handleToggleAllPromote(e.target.checked)}
                      />
                    </th>
                    <th className="py-2.5 px-3 border border-slate-200 dark:border-slate-700">NIS</th>
                    <th className="py-2.5 px-3 border border-slate-200 dark:border-slate-700">Nama Siswa</th>
                    <th className="py-2.5 px-3 border border-slate-200 dark:border-slate-700 text-center">Kelas Asal</th>
                    <th className="py-2.5 px-3 border border-slate-200 dark:border-slate-700 text-center">Tahun Asal</th>
                    <th className="py-2.5 px-3 border border-slate-200 dark:border-slate-700">Aksi</th>
                    <th className="py-2.5 px-3 border border-slate-200 dark:border-slate-700">Kelas Tujuan</th>
                  </tr>
                </thead>
                <tbody>
                  {promoteCandidates.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        Tidak ada siswa aktif yang cocok dengan filter.
                      </td>
                    </tr>
                  ) : (
                    promoteCandidates.map((s) => {
                      const suggestion = suggestPromotionTarget(s.className);
                      const draft = promotionDrafts[s.id] || {
                        selected: true,
                        toClass: suggestion.toClass,
                        actionType: suggestion.actionType,
                      };
                      return (
                        <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-2 px-3 border border-slate-200 dark:border-slate-700 text-center">
                            <input
                              type="checkbox"
                              checked={draft.selected}
                              onChange={(e) =>
                                handleUpdateDraft(s.id, { selected: e.target.checked })
                              }
                            />
                          </td>
                          <td className="py-2 px-3 border border-slate-200 dark:border-slate-700 font-mono">
                            {s.nis}
                          </td>
                          <td className="py-2 px-3 border border-slate-200 dark:border-slate-700 font-bold">
                            {s.fullName}
                          </td>
                          <td className="py-2 px-3 border border-slate-200 dark:border-slate-700 text-center">
                            {s.className}
                          </td>
                          <td className="py-2 px-3 border border-slate-200 dark:border-slate-700 text-center font-mono">
                            {s.academicYear}
                          </td>
                          <td className="py-2 px-3 border border-slate-200 dark:border-slate-700">
                            <select
                              value={draft.actionType}
                              onChange={(e) => {
                                const action = e.target.value as StudentPromotionAction;
                                handleUpdateDraft(s.id, {
                                  actionType: action,
                                  toClass: action === 'Tinggal Kelas' ? s.className : draft.toClass,
                                });
                              }}
                              className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-xs font-semibold"
                            >
                              <option value="Naik Kelas">Naik Kelas</option>
                              <option value="Tinggal Kelas">Tinggal Kelas</option>
                              <option value="Lulus">Lulus</option>
                              <option value="Pindah">Pindah</option>
                            </select>
                          </td>
                          <td className="py-2 px-3 border border-slate-200 dark:border-slate-700">
                            <input
                              type="text"
                              maxLength={40}
                              disabled={draft.actionType === 'Tinggal Kelas'}
                              value={draft.actionType === 'Tinggal Kelas' ? s.className : draft.toClass}
                              onChange={(e) =>
                                handleUpdateDraft(s.id, { toClass: e.target.value })
                              }
                              className="w-full px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-xs font-semibold disabled:opacity-50"
                            />
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="text-xs text-slate-500">
                Terpilih: <strong>{selectedPromoteCount}</strong> dari {promoteCandidates.length} siswa aktif
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPromoteOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmPromote}
                  disabled={selectedPromoteCount === 0}
                  className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-40 text-white text-xs font-bold"
                >
                  Proses Kenaikan Kelas ({selectedPromoteCount} Siswa)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI HAPUS SISWA */}
      {studentToDelete && (
        <div
          className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setStudentToDelete(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-2xl bg-rose-100 dark:bg-rose-950/70 text-rose-600 dark:text-rose-300">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Hapus Data Siswa?
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Tindakan ini akan menghapus data siswa dan <strong>{deleteStudentLogCount}</strong> catatan presensi yang terkait (selaras dengan MySQL <code>ON DELETE CASCADE</code>).
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
              <div><span className="text-slate-500">NIS:</span> <strong className="font-mono">{studentToDelete.nis}</strong></div>
              <div><span className="text-slate-500">Nama:</span> <strong>{studentToDelete.fullName}</strong></div>
              <div><span className="text-slate-500">Kelas / Jurusan:</span> <strong>{studentToDelete.className} ({studentToDelete.majorCode})</strong></div>
              <div><span className="text-slate-500">Tahun Aktif:</span> <strong className="font-mono">{studentToDelete.academicYear}</strong></div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setStudentToDelete(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteStudent}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Hapus Permanen</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL KELOLA PRESENSI PER SISWA */}
      {selectedStudent && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setSelectedStudent(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 max-w-4xl w-full p-6 space-y-5 shadow-2xl my-auto max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white">
                  {selectedStudent.fullName}
                </h3>
                <p className="text-xs text-slate-500">
                  NIS: {selectedStudent.nis} • Kelas: {selectedStudent.className} ({selectedStudent.majorCode}) • Tahun Aktif: {selectedStudent.academicYear}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => printBorderedReport(buildSingleStudentReport(selectedStudent))}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 text-white text-xs font-bold flex items-center gap-1"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportBorderedExcel(buildSingleStudentReport(selectedStudent))}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportBorderedPdf(buildSingleStudentReport(selectedStudent))}
                  className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold flex items-center gap-1"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStudentToDelete(selectedStudent)}
                  className="px-3 py-1.5 rounded-xl bg-rose-100 text-rose-700 hover:bg-rose-200 text-xs font-bold flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus Siswa</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedStudent(null)}
                  className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Data Kontak Orang Tua (untuk Notifikasi WA 08.00 WIB) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900 text-xs">
              <div>
                <label className="block font-bold mb-1 text-emerald-900 dark:text-emerald-200">
                  Nama Orang Tua / Wali
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={selectedStudent.parentName}
                  onChange={(e) => {
                    const val = sanitizeTextInput(e.target.value, 120);
                    setSelectedStudent((prev) => (prev ? { ...prev, parentName: val } : prev));
                    setStudents((prev) =>
                      prev.map((s) => (s.id === selectedStudent.id ? { ...s, parentName: val } : s))
                    );
                  }}
                  placeholder="Nama ayah/ibu/wali siswa"
                  className="w-full px-3 py-1.5 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block font-bold mb-1 text-emerald-900 dark:text-emerald-200">
                  No. WhatsApp Orang Tua (otomatis 08.00 WIB)
                </label>
                <input
                  type="tel"
                  maxLength={20}
                  value={selectedStudent.parentPhone}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, '').slice(0, 16);
                    setSelectedStudent((prev) => (prev ? { ...prev, parentPhone: val } : prev));
                    setStudents((prev) =>
                      prev.map((s) => (s.id === selectedStudent.id ? { ...s, parentPhone: val } : s))
                    );
                  }}
                  placeholder="Contoh: 6281234567890"
                  className="w-full px-3 py-1.5 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-900 font-mono"
                />
              </div>
            </div>

            {/* Form Tambah / Koreksi Presensi Harian oleh Admin */}
            <form
              onSubmit={handleSaveStudentLog}
              className="grid grid-cols-1 sm:grid-cols-5 gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs"
            >
              <div>
                <label className="block font-bold mb-1">Tanggal</label>
                <input
                  type="date"
                  required
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Jam Masuk</label>
                <input
                  type="time"
                  value={formTime}
                  disabled={formStatus !== 'Hadir' && formStatus !== 'Terlambat'}
                  onChange={(e) => setFormTime(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 disabled:opacity-50"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Status</label>
                <select
                  value={formStatus}
                  onChange={(e) => setFormStatus(e.target.value as AttendanceStatus)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"
                >
                  {(['Hadir', 'Terlambat', 'Sakit', 'Izin', 'Alpa'] as AttendanceStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Catatan</label>
                <input
                  type="text"
                  maxLength={240}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="Keterangan admin..."
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"
                />
              </div>
              <div className="flex items-end gap-1.5">
                <button
                  type="submit"
                  className="flex-1 py-2 px-3 rounded-xl bg-[#0F4374] hover:bg-blue-900 text-white font-bold flex items-center justify-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{editingLogId ? 'Simpan' : 'Tambah'}</span>
                </button>
                {editingLogId && (
                  <button
                    type="button"
                    onClick={resetLogForm}
                    className="py-2 px-2.5 rounded-xl border border-slate-300 font-bold"
                  >
                    Batal
                  </button>
                )}
              </div>
            </form>

            {/* Tabel Riwayat Harian Siswa */}
            <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-700">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-100 dark:bg-slate-800 text-[10px] uppercase font-bold">
                  <tr>
                    <th className="py-2.5 px-3 border border-slate-200 dark:border-slate-700">Tanggal</th>
                    <th className="py-2.5 px-3 border border-slate-200 dark:border-slate-700">Jam</th>
                    <th className="py-2.5 px-3 border border-slate-200 dark:border-slate-700">Status</th>
                    <th className="py-2.5 px-3 border border-slate-200 dark:border-slate-700">Metode</th>
                    <th className="py-2.5 px-3 border border-slate-200 dark:border-slate-700">AI</th>
                    <th className="py-2.5 px-3 border border-slate-200 dark:border-slate-700">Catatan</th>
                    <th className="py-2.5 px-3 border border-slate-200 dark:border-slate-700 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedStudentLogs.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-slate-400">
                        Belum ada log presensi untuk siswa ini.
                      </td>
                    </tr>
                  ) : (
                    selectedStudentLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-3 border border-slate-200 dark:border-slate-700 font-bold whitespace-nowrap">
                          {log.attendanceDate}
                        </td>
                        <td className="py-2.5 px-3 border border-slate-200 dark:border-slate-700 whitespace-nowrap">
                          {log.checkInTime ? `${log.checkInTime.slice(0, 5)} WIB` : '-'}
                        </td>
                        <td className="py-2.5 px-3 border border-slate-200 dark:border-slate-700">
                          <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${STATUS_BADGE[log.status]}`}>
                            {log.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 border border-slate-200 dark:border-slate-700 whitespace-nowrap">
                          {log.attendanceMethod}
                        </td>
                        <td className="py-2.5 px-3 border border-slate-200 dark:border-slate-700 whitespace-nowrap">
                          {log.aiVerified ? `Ya (${log.aiConfidence?.toFixed(1) ?? '-'}%)` : 'Tidak'}
                        </td>
                        <td className="py-2.5 px-3 border border-slate-200 dark:border-slate-700 max-w-xs truncate">
                          {log.aiSummary || log.notes || '-'}
                        </td>
                        <td className="py-2.5 px-3 border border-slate-200 dark:border-slate-700 text-center whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {log.snapshotDataUrl && (
                              <button
                                type="button"
                                onClick={() => setPreviewSnapshot(log)}
                                className="p-1.5 rounded-lg bg-sky-100 text-sky-700 hover:bg-sky-200"
                                title="Lihat foto"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleEditLog(log)}
                              className="p-1.5 rounded-lg bg-amber-100 text-amber-700 hover:bg-amber-200"
                              title="Edit"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteLog(log.id)}
                              className="p-1.5 rounded-lg bg-rose-100 text-rose-700 hover:bg-rose-200"
                              title="Hapus"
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
        </div>
      )}

      {/* Modal Preview Foto Snapshot */}
      {previewSnapshot && previewSnapshot.snapshotDataUrl && (
        <div
          className="fixed inset-0 z-[60] bg-black/75 flex items-center justify-center p-4"
          onClick={() => setPreviewSnapshot(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b flex items-center justify-between text-xs font-bold">
              <span>Foto Bukti Presensi • {previewSnapshot.attendanceDate}</span>
              <button type="button" onClick={() => setPreviewSnapshot(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={safeImageSrc(previewSnapshot.snapshotDataUrl)}
              alt="Bukti presensi siswa"
              className="w-full max-h-96 object-cover"
            />
          </div>
        </div>
      )}
    </div>
  );
};
