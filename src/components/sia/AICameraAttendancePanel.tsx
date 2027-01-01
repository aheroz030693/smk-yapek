import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Upload,
  RefreshCw,
  CalendarDays,
  Clock,
  ShieldCheck,
  FileText,
  X,
  BarChart3,
  Printer,
  FileSpreadsheet,
} from 'lucide-react';
import {
  safeImageSrc,
  sanitizeTextInput,
  validateUploadedFile,
} from '../../utils/security';
import {
  AttendanceRecord,
  AttendanceStatus,
  MonthlyAttendanceRecap,
  loadAllAttendanceRecords,
  saveAllAttendanceRecords,
  computeMonthlyRecaps,
  formatMonthLabel,
  formatShortMonthLabel,
} from '../../data/attendanceData';
import {
  printBorderedReport,
  exportBorderedExcel,
  exportBorderedPdf,
} from '../../utils/reportExport';
import { createAttendanceRecordInFirestore } from '../../services/firebaseService';

export { computeMonthlyRecaps, formatMonthLabel };
export type { AttendanceRecord, AttendanceStatus, MonthlyAttendanceRecap };

export interface AICameraVerificationResult {
  verified: boolean;
  faceCount: number;
  lightingQuality: 'Baik' | 'Cukup' | 'Kurang';
  uniformDetected: boolean;
  antiSpoofAssessment: 'Wajar' | 'Perlu Cek Ulang';
  confidence: number;
  summary: string;
  recommendation: string;
  checkedAt: string;
}

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getNowTimeString(): string {
  const now = new Date();
  return [now.getHours(), now.getMinutes(), now.getSeconds()]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
}

function getStatusBadgeClass(status: AttendanceStatus): string {
  switch (status) {
    case 'Hadir':
      return 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
    case 'Terlambat':
      return 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800';
    case 'Sakit':
      return 'bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800';
    case 'Izin':
      return 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800';
    case 'Alpa':
      return 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800';
  }
}

interface AICameraAttendancePanelProps {
  studentId?: string;
  studentName?: string;
  classNameLabel?: string;
  nisn?: string;
  onStatsChange?: (stats: { monthLabel: string; attendancePercentage: number }) => void;
}

export const AICameraAttendancePanel: React.FC<AICameraAttendancePanelProps> = ({
  studentId = 'std-001',
  studentName = 'Ahmad Fauzi Alamsyah',
  classNameLabel = 'XI TKJ 1',
  nisn = '0072819283',
  onStatsChange,
}) => {
  const [allRecords, setAllRecords] = useState<AttendanceRecord[]>(() => loadAllAttendanceRecords());

  const studentRecords = useMemo(
    () => allRecords.filter((r) => r.studentId === studentId),
    [allRecords, studentId]
  );

  const monthlyRecaps = useMemo(() => computeMonthlyRecaps(studentRecords), [studentRecords]);

  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const initial = computeMonthlyRecaps(
      loadAllAttendanceRecords().filter((r) => r.studentId === studentId)
    );
    const currentYm = getTodayDateString().slice(0, 7);
    if (initial.some((r) => r.periodMonth === currentYm)) return currentYm;
    return initial[0]?.periodMonth ?? currentYm;
  });

  // Kamera & Verifikasi AI
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [aiResult, setAiResult] = useState<AICameraVerificationResult | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  // Mode Pengajuan Izin / Sakit
  const [leaveStatus, setLeaveStatus] = useState<'Sakit' | 'Izin'>('Sakit');
  const [leaveNote, setLeaveNote] = useState('');

  // Status UI umum
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const selectedRecap = useMemo<MonthlyAttendanceRecap>(() => {
    return (
      monthlyRecaps.find((m) => m.periodMonth === selectedMonth) ?? {
        periodMonth: selectedMonth,
        totalDays: 0,
        totalHadir: 0,
        totalTerlambat: 0,
        totalSakit: 0,
        totalIzin: 0,
        totalAlpa: 0,
        totalAiVerified: 0,
        avgAiConfidence: null,
        attendancePercentage: 0,
      }
    );
  }, [monthlyRecaps, selectedMonth]);

  const monthLogs = useMemo(
    () =>
      studentRecords
        .filter((r) => (r.attendanceMonth || r.attendanceDate.slice(0, 7)) === selectedMonth)
        .sort((a, b) => b.attendanceDate.localeCompare(a.attendanceDate)),
    [studentRecords, selectedMonth]
  );

  const availableMonths = useMemo(() => {
    const set = new Set<string>(monthlyRecaps.map((m) => m.periodMonth));
    set.add(getTodayDateString().slice(0, 7));
    set.add(selectedMonth);
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [monthlyRecaps, selectedMonth]);

  // Simpan ke localStorage & beritahu parent banner
  useEffect(() => {
    saveAllAttendanceRecords(allRecords);
    const latest = monthlyRecaps[0];
    if (latest && onStatsChange) {
      onStatsChange({
        monthLabel: formatMonthLabel(latest.periodMonth),
        attendancePercentage: latest.attendancePercentage,
      });
    }
  }, [allRecords, monthlyRecaps, onStatsChange]);

  // Matikan stream kamera saat unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [cameraActive]);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const startCamera = async () => {
    setCameraError(null);
    setVerifyError(null);
    setNotice(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'Browser ini tidak mendukung akses kamera langsung. Silakan gunakan tombol Unggah Foto.'
      );
      return;
    }

    try {
      stopCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      setCapturedImage(null);
      setAiResult(null);
      setCameraActive(true);
    } catch {
      setCameraError(
        'Izin kamera ditolak atau perangkat kamera tidak tersedia. Anda dapat mengunggah foto wajah sebagai alternatif.'
      );
    }
  };

  const captureSnapshot = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;
    canvas.width = Math.min(width, 800);
    canvas.height = Math.round((height / width) * canvas.width);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    setCapturedImage(dataUrl);
    setAiResult(null);
    setVerifyError(null);
    stopCamera();
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setCameraError(null);
    setVerifyError(null);
    setNotice(null);

    const check = await validateUploadedFile(file, ['jpg', 'jpeg', 'png', 'webp'], 2 * 1024 * 1024);
    if (!check.safe) {
      setVerifyError(check.reason);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        stopCamera();
        setCapturedImage(reader.result);
        setAiResult(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleVerifyWithAI = async () => {
    if (!capturedImage) return;
    setIsVerifying(true);
    setVerifyError(null);
    setAiResult(null);
    setNotice(null);

    try {
      const response = await fetch('/api/sia/verify-attendance-camera', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageDataUrl: capturedImage,
          studentName,
        }),
      });

      const payload = (await response.json().catch(() => null)) as {
        success?: boolean;
        result?: AICameraVerificationResult;
        error?: string;
      } | null;

      if (!response.ok || !payload?.success || !payload.result) {
        setVerifyError(
          payload?.error ||
            'Verifikasi kamera AI gagal diproses oleh server. Silakan coba kembali beberapa saat lagi.'
        );
        return;
      }

      setAiResult(payload.result);
    } catch {
      setVerifyError(
        'Tidak dapat terhubung ke layanan verifikasi kamera AI server. Pastikan server aplikasi sedang berjalan.'
      );
    } finally {
      setIsVerifying(false);
    }
  };

  const handleSaveAttendance = () => {
    if (!capturedImage || !aiResult) return;

    const today = getTodayDateString();
    const month = today.slice(0, 7);
    const nowTime = getNowTimeString();
    const isLate = nowTime > '07:00:00';
    const status: AttendanceStatus = isLate ? 'Terlambat' : 'Hadir';

    const newRecord: AttendanceRecord = {
      id: `att-${studentId}-${today}`,
      studentId,
      attendanceDate: today,
      attendanceMonth: month,
      checkInTime: nowTime,
      status,
      attendanceMethod: 'Kamera AI',
      aiVerified: aiResult.verified,
      aiConfidence: aiResult.confidence,
      aiSummary: aiResult.summary,
      snapshotDataUrl: capturedImage,
      location: 'Kampus SMK YAPEK Gombong',
      notes: isLate
        ? `Masuk melewati batas 07:00 WIB (${nowTime.slice(0, 5)} WIB)`
        : `Hadir tepat waktu (${nowTime.slice(0, 5)} WIB)`,
    };

    setAllRecords((prev) => {
      const filtered = prev.filter(
        (item) => !(item.studentId === studentId && item.attendanceDate === today)
      );
      return [newRecord, ...filtered].sort((a, b) =>
        b.attendanceDate.localeCompare(a.attendanceDate)
      );
    });
    void createAttendanceRecordInFirestore(newRecord).catch(() => {});

    setSelectedMonth(month);
    setNotice({
      type: 'success',
      text: `Kehadiran tanggal ${today} (${status}) berhasil dicatat dan langsung diakumulasikan ke rekap bulan ${formatMonthLabel(month)}.`,
    });
  };

  const handleSubmitLeave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNote = sanitizeTextInput(leaveNote.trim(), 240);
    if (!cleanNote) {
      setNotice({ type: 'error', text: 'Mohon isi alasan keterangan izin atau sakit.' });
      return;
    }

    const today = getTodayDateString();
    const month = today.slice(0, 7);

    const newRecord: AttendanceRecord = {
      id: `att-${studentId}-${today}`,
      studentId,
      attendanceDate: today,
      attendanceMonth: month,
      checkInTime: null,
      status: leaveStatus,
      attendanceMethod: 'Surat Izin',
      aiVerified: false,
      aiConfidence: null,
      aiSummary: null,
      snapshotDataUrl: null,
      location: 'Rumah',
      notes: cleanNote,
    };

    setAllRecords((prev) => {
      const filtered = prev.filter(
        (item) => !(item.studentId === studentId && item.attendanceDate === today)
      );
      return [newRecord, ...filtered].sort((a, b) =>
        b.attendanceDate.localeCompare(a.attendanceDate)
      );
    });
    void createAttendanceRecordInFirestore(newRecord).catch(() => {});

    setLeaveNote('');
    setSelectedMonth(month);
    setNotice({
      type: 'success',
      text: `Pengajuan ${leaveStatus} untuk tanggal ${today} berhasil dicatat dan diakumulasikan ke rekap ${formatMonthLabel(month)}.`,
    });
  };

  const buildMonthlyReport = () => ({
    title: `REKAP PRESENSI SISWA - ${studentName.toUpperCase()}`,
    subtitle: `NISN: ${nisn} • Kelas: ${classNameLabel} • Periode: ${formatMonthLabel(selectedMonth)}`,
    fileName: `rekap_presensi_${selectedMonth}_${nisn}`,
    headers: ['No', 'Tanggal', 'Jam Masuk', 'Status', 'Metode', 'Verifikasi AI', 'Skor AI (%)', 'Ringkasan / Catatan'],
    rows: monthLogs.map((log, idx) => [
      idx + 1,
      log.attendanceDate,
      log.checkInTime ? `${log.checkInTime.slice(0, 5)} WIB` : '-',
      log.status,
      log.attendanceMethod,
      log.aiVerified ? 'Ya' : 'Tidak',
      log.aiConfidence !== null ? log.aiConfidence.toFixed(1) : '-',
      log.aiSummary || log.notes || '-',
    ]),
    centerColumns: [0, 1, 2, 3, 4, 5, 6],
    orientation: 'landscape' as const,
    filterInfo: `Periode: ${formatMonthLabel(selectedMonth)} • Kelas: ${classNameLabel}`,
    summaryItems: [
      { label: 'Hadir', value: selectedRecap.totalHadir },
      { label: 'Terlambat', value: selectedRecap.totalTerlambat },
      { label: 'Sakit', value: selectedRecap.totalSakit },
      { label: 'Izin', value: selectedRecap.totalIzin },
      { label: 'Alpa', value: selectedRecap.totalAlpa },
      { label: 'Terverifikasi AI', value: selectedRecap.totalAiVerified },
      { label: '% Kehadiran', value: `${selectedRecap.attendancePercentage.toFixed(1)}%` },
    ],
  });

  const todayRecord = studentRecords.find((r) => r.attendanceDate === getTodayDateString());
  const chartMonths = [...monthlyRecaps].sort((a, b) => a.periodMonth.localeCompare(b.periodMonth));

  return (
    <div className="space-y-6">
      {notice && (
        <div
          className={`p-4 rounded-2xl border text-xs font-semibold flex items-start justify-between gap-3 ${
            notice.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="opacity-70 hover:opacity-100"
            aria-label="Tutup pemberitahuan"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Bagian 1: Kamera AI & Form Izin */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#0F4374] text-amber-400 flex items-center justify-center shadow-sm">
                <Camera className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Presensi Kamera AI Harian
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Verifikasi wajah &amp; kondisi pencahayaan langsung sebelum mencatat kehadiran (batas 07:00 WIB).
                </p>
              </div>
            </div>

            {todayRecord ? (
              <span
                className={`px-3 py-1 rounded-full text-[11px] font-bold border ${getStatusBadgeClass(
                  todayRecord.status
                )}`}
              >
                Hari Ini: {todayRecord.status}
              </span>
            ) : (
              <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                Belum Presensi Hari Ini
              </span>
            )}
          </div>

          <div className="relative rounded-2xl overflow-hidden bg-slate-950 aspect-video border border-slate-200 dark:border-slate-800 flex items-center justify-center">
            {cameraActive && (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover scale-x-[-1]"
              />
            )}

            {!cameraActive && capturedImage && (
              <img
                src={safeImageSrc(capturedImage)}
                alt="Foto snapshot kehadiran"
                className="w-full h-full object-cover"
              />
            )}

            {!cameraActive && !capturedImage && (
              <div className="text-center px-6 space-y-2 text-slate-300">
                <CameraOff className="w-10 h-10 mx-auto text-slate-500" />
                <p className="text-sm font-bold text-white">Kamera Belum Aktif</p>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  Klik <strong>Aktifkan Kamera</strong> untuk mengambil foto presensi secara langsung, atau unggah foto wajah (JPG/PNG/WebP, maks 2 MB).
                </p>
              </div>
            )}

            {isVerifying && (
              <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm flex flex-col items-center justify-center text-white gap-2">
                <RefreshCw className="w-7 h-7 animate-spin text-amber-400" />
                <span className="text-xs font-bold">Menganalisis foto dengan Kamera AI...</span>
              </div>
            )}

            <canvas ref={canvasRef} className="hidden" />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!cameraActive ? (
              <button
                type="button"
                onClick={startCamera}
                className="px-4 py-2.5 rounded-xl bg-[#0F4374] hover:bg-blue-900 text-white text-xs font-bold flex items-center gap-2 shadow-sm transition-all"
              >
                <Camera className="w-4 h-4 text-amber-400" />
                <span>{capturedImage ? 'Buka Kamera Ulang' : 'Aktifkan Kamera'}</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={captureSnapshot}
                  className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-black flex items-center gap-2 shadow-sm"
                >
                  <Camera className="w-4 h-4" />
                  <span>Ambil Foto Wajah</span>
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold"
                >
                  Matikan Kamera
                </button>
              </>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-2"
            >
              <Upload className="w-4 h-4" />
              <span>Unggah Foto</span>
            </button>

            {capturedImage && !cameraActive && (
              <button
                type="button"
                disabled={isVerifying}
                onClick={handleVerifyWithAI}
                className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-2 shadow-sm"
              >
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>{isVerifying ? 'Memverifikasi...' : 'Verifikasi dengan Kamera AI'}</span>
              </button>
            )}
          </div>

          {cameraError && (
            <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{cameraError}</span>
            </div>
          )}

          {verifyError && (
            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{verifyError}</span>
            </div>
          )}

          {aiResult && (
            <div
              className={`p-5 rounded-2xl border space-y-4 ${
                aiResult.verified
                  ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800'
                  : 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-sm text-slate-900 dark:text-white">
                  {aiResult.verified ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-amber-600" />
                  )}
                  <span>
                    {aiResult.verified
                      ? 'Verifikasi Kamera AI Berhasil'
                      : 'Perlu Pengambilan Foto Ulang'}
                  </span>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-black text-[#0F4374] dark:text-sky-300">
                  Skor AI: {aiResult.confidence.toFixed(1)}%
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/70 dark:border-slate-700">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Jumlah Wajah</div>
                  <div className="font-bold text-slate-900 dark:text-white">{aiResult.faceCount} orang</div>
                </div>
                <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/70 dark:border-slate-700">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Pencahayaan</div>
                  <div className="font-bold text-slate-900 dark:text-white">{aiResult.lightingQuality}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/70 dark:border-slate-700">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Seragam</div>
                  <div className="font-bold text-slate-900 dark:text-white">
                    {aiResult.uniformDetected ? 'Terdeteksi' : 'Belum Jelas'}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/70 dark:border-slate-700">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Keaslian</div>
                  <div className="font-bold text-slate-900 dark:text-white">
                    {aiResult.antiSpoofAssessment}
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                <strong>Analisis:</strong> {aiResult.summary}
                {aiResult.recommendation ? ` — ${aiResult.recommendation}` : ''}
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleSaveAttendance}
                  disabled={!aiResult.verified}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 disabled:cursor-not-allowed text-white text-xs font-bold flex items-center gap-2 shadow-sm"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Simpan Kehadiran Hari Ini</span>
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="p-6 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <FileText className="w-4 h-4 text-amber-500" />
              <span>Pengajuan Izin / Sakit</span>
            </h3>
            <form onSubmit={handleSubmitLeave} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Status Ketidakhadiran
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['Sakit', 'Izin'] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setLeaveStatus(opt)}
                      className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                        leaveStatus === opt
                          ? 'bg-[#0F4374] text-white border-[#0F4374]'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Keterangan / Alasan
                </label>
                <textarea
                  rows={3}
                  maxLength={240}
                  value={leaveNote}
                  onChange={(e) => setLeaveNote(e.target.value)}
                  placeholder="Contoh: Istirahat karena demam (surat dokter menyusul)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs focus:ring-2 focus:ring-[#0F4374] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black shadow-sm transition-all"
              >
                Catat {leaveStatus} Hari Ini
              </button>
            </form>
          </div>

          <div className="p-5 rounded-3xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 space-y-2 text-xs">
            <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#0F4374] dark:text-sky-400" />
              <span>Tersinkron ke Rekap Admin</span>
            </div>
            <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
              Setiap kehadiran otomatis diakumulasikan ke periode bulan (<code>YYYY-MM</code>) dan tampil pada rekap <strong>Per Kelas</strong> &amp; <strong>Per Siswa</strong> di panel Backend Admin. Koreksi atau penghapusan data hanya dilakukan oleh Admin/Wali Kelas.
            </p>
          </div>
        </div>
      </div>

      {/* Bagian 2: Rekap Akumulasi Bulanan (Read-Only Tanpa Menu Aksi) */}
      <div className="p-6 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
              <CalendarDays className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Rekap Akumulasi Kehadiran Bulanan
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Riwayat presensi siswa bersifat baca-saja tanpa menu aksi ubah/hapus.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              aria-label="Pilih periode bulan"
              className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold text-slate-800 dark:text-slate-200"
            >
              {availableMonths.map((ym) => (
                <option key={ym} value={ym}>
                  {formatMonthLabel(ym)}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => printBorderedReport(buildMonthlyReport())}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak</span>
            </button>
            <button
              type="button"
              onClick={() => exportBorderedExcel(buildMonthlyReport())}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Excel (.xls)</span>
            </button>
            <button
              type="button"
              onClick={() => exportBorderedPdf(buildMonthlyReport())}
              className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>PDF</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 text-center">
          <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
            <div className="text-2xl font-black text-emerald-700 dark:text-emerald-300">
              {selectedRecap.totalHadir}
            </div>
            <div className="text-[11px] font-bold text-emerald-800 dark:text-emerald-200">Hadir</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800">
            <div className="text-2xl font-black text-amber-700 dark:text-amber-300">
              {selectedRecap.totalTerlambat}
            </div>
            <div className="text-[11px] font-bold text-amber-800 dark:text-amber-200">Terlambat</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800">
            <div className="text-2xl font-black text-sky-700 dark:text-sky-300">
              {selectedRecap.totalSakit}
            </div>
            <div className="text-[11px] font-bold text-sky-800 dark:text-sky-200">Sakit</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800">
            <div className="text-2xl font-black text-indigo-700 dark:text-indigo-300">
              {selectedRecap.totalIzin}
            </div>
            <div className="text-[11px] font-bold text-indigo-800 dark:text-indigo-200">Izin</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800">
            <div className="text-2xl font-black text-rose-700 dark:text-rose-300">
              {selectedRecap.totalAlpa}
            </div>
            <div className="text-[11px] font-bold text-rose-800 dark:text-rose-200">Alpa</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <div className="text-2xl font-black text-slate-900 dark:text-white">
              {selectedRecap.totalAiVerified}
            </div>
            <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
              Terverifikasi AI
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#0F4374] text-white border border-[#0F4374]">
            <div className="text-2xl font-black text-amber-300">
              {selectedRecap.attendancePercentage.toFixed(1)}%
            </div>
            <div className="text-[11px] font-bold text-sky-100">% Kehadiran</div>
          </div>
        </div>

        {chartMonths.length > 0 && (
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <BarChart3 className="w-4 h-4 text-[#0F4374] dark:text-sky-400" />
                <span>Tren Akumulasi Kehadiran Antar Bulan</span>
              </span>
              {selectedRecap.avgAiConfidence !== null && (
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Rata-rata skor AI {formatShortMonthLabel(selectedMonth)}:{' '}
                  <strong>{selectedRecap.avgAiConfidence.toFixed(1)}%</strong>
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3 items-end pt-2">
              {chartMonths.map((item) => {
                const isSelected = item.periodMonth === selectedMonth;
                const barHeight = Math.max(12, Math.round(item.attendancePercentage));
                return (
                  <button
                    key={item.periodMonth}
                    type="button"
                    onClick={() => setSelectedMonth(item.periodMonth)}
                    className={`p-3 rounded-xl border text-center transition-all ${
                      isSelected
                        ? 'bg-white dark:bg-slate-900 border-[#0F4374] shadow-sm'
                        : 'bg-white/60 dark:bg-slate-900/40 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <div className="h-20 flex items-end justify-center mb-2">
                      <div
                        className={`w-10 rounded-t-lg transition-all ${
                          isSelected ? 'bg-[#0F4374]' : 'bg-emerald-500/80'
                        }`}
                        style={{ height: `${barHeight}%` }}
                      />
                    </div>
                    <div className="text-xs font-black text-slate-900 dark:text-white">
                      {item.attendancePercentage.toFixed(1)}%
                    </div>
                    <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                      {formatShortMonthLabel(item.periodMonth)} ({item.totalDays} hr)
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Tabel Riwayat Harian (Tanpa Menu Aksi di Frontend) */}
        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Riwayat Kehadiran Harian — {formatMonthLabel(selectedMonth)}
          </h4>
          <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 uppercase text-[10px] font-bold">
                <tr>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center w-10">No</th>
                  <th className="py-3 px-4 border border-slate-200 dark:border-slate-700">Tanggal</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700">Jam Masuk</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">Status</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700">Metode</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">Verifikasi AI</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700">Ringkasan / Catatan</th>
                </tr>
              </thead>
              <tbody>
                {monthLogs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400 border border-slate-200 dark:border-slate-700">
                      Belum ada catatan kehadiran pada bulan {formatMonthLabel(selectedMonth)}.
                    </td>
                  </tr>
                ) : (
                  monthLogs.map((log, idx) => (
                    <tr key={log.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center font-mono text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-4 border border-slate-200 dark:border-slate-700 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        {log.attendanceDate}
                      </td>
                      <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 whitespace-nowrap">
                        {log.checkInTime ? `${log.checkInTime.slice(0, 5)} WIB` : '-'}
                      </td>
                      <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${getStatusBadgeClass(
                            log.status
                          )}`}
                        >
                          {log.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 whitespace-nowrap">
                        {log.attendanceMethod}
                      </td>
                      <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center whitespace-nowrap">
                        {log.aiVerified ? (
                          <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                            AI {log.aiConfidence !== null ? `${log.aiConfidence.toFixed(1)}%` : ''}
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-400">Non-AI</span>
                        )}
                      </td>
                      <td className="py-3 px-3 border border-slate-200 dark:border-slate-700 max-w-xs truncate">
                        {log.aiSummary || log.notes || '-'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
