import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  AlertTriangle,
  ScanFace,
  Upload,
  Trash2,
  UserCheck,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Image as ImageIcon,
} from 'lucide-react';
import {
  AttendanceRecord,
  AttendanceStatus,
  StudentRosterItem,
  getJakartaNow,
} from '../../data/attendanceData';
import { safeImageSrc, validateUploadedFile } from '../../utils/security';

interface AdminFaceDetectionPanelProps {
  students: StudentRosterItem[];
  records: AttendanceRecord[];
  onUpdateStudent: (studentId: string, patch: Partial<StudentRosterItem>) => void;
  onRecordAttendance: (record: AttendanceRecord) => void;
  onNotice: (notice: { type: 'success' | 'error'; text: string }) => void;
}

interface FaceMatchResult {
  matched: boolean;
  matchedStudentId: string | null;
  matchedStudentName: string | null;
  matchedStudentNis: string | null;
  matchedStudentClass: string | null;
  faceCount: number;
  lightingQuality: 'Baik' | 'Cukup' | 'Kurang';
  antiSpoofAssessment: 'Wajar' | 'Perlu Cek Ulang';
  confidence: number;
  summary: string;
  recommendation: string;
  checkedAt: string;
}

interface EnrollEvalResult {
  suitable: boolean;
  faceCount: number;
  lightingQuality: 'Baik' | 'Cukup' | 'Kurang';
  confidence: number;
  summary: string;
}

function compressImageFileToDataUrl(file: File, maxWidth = 640, quality = 0.8): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas tidak tersedia di browser ini.'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Gagal memproses file gambar.'));
      img.src = typeof reader.result === 'string' ? reader.result : '';
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });
}

export const AdminFaceDetectionPanel: React.FC<AdminFaceDetectionPanelProps> = ({
  students,
  records,
  onUpdateStudent,
  onRecordAttendance,
  onNotice,
}) => {
  const [subMode, setSubMode] = useState<'match' | 'enroll'>('match');
  const [classScope, setClassScope] = useState<string>('ALL');
  const [targetStudentId, setTargetStudentId] = useState<string>(() => students[0]?.id || '');

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [probeDataUrl, setProbeDataUrl] = useState<string | null>(null);

  const [isProcessing, setIsProcessing] = useState(false);
  const [matchResult, setMatchResult] = useState<FaceMatchResult | null>(null);
  const [enrollResult, setEnrollResult] = useState<EnrollEvalResult | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [forceSaveConfirm, setForceSaveConfirm] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeStudents = useMemo(
    () => students.filter((s) => s.status === 'Aktif'),
    [students]
  );

  const classes = useMemo(
    () => Array.from(new Set(activeStudents.map((s) => s.className))).sort(),
    [activeStudents]
  );

  const enrolledStudents = useMemo(
    () => activeStudents.filter((s) => Boolean(s.facePhotoUrl)),
    [activeStudents]
  );

  const candidateStudents = useMemo(() => {
    const filtered =
      classScope === 'ALL'
        ? enrolledStudents
        : enrolledStudents.filter((s) => s.className === classScope);
    return filtered.slice(0, 6);
  }, [enrolledStudents, classScope]);

  const targetStudent = useMemo(
    () => students.find((s) => s.id === targetStudentId) || students[0] || null,
    [students, targetStudentId]
  );

  const todayJakarta = useMemo(() => getJakartaNow().date, []);

  const todayAttendanceMap = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const r of records) {
      if (r.attendanceDate === todayJakarta) {
        map.set(r.studentId, r);
      }
    }
    return map;
  }, [records, todayJakarta]);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const startCamera = async () => {
    setCameraError(null);
    setErrorText(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Browser tidak mendukung akses kamera langsung. Gunakan tombol Unggah Foto.');
      return;
    }
    try {
      stopCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setProbeDataUrl(null);
      setMatchResult(null);
      setEnrollResult(null);
      setForceSaveConfirm(false);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setCameraError(
        'Izin kamera ditolak atau tidak tersedia pada perangkat ini. Anda tetap dapat mengunggah foto JPG/PNG/WebP.'
      );
      setCameraActive(false);
    }
  };

  const captureFrame = () => {
    const video = videoRef.current;
    if (!video || !cameraActive) return;
    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;
    const scale = width > 640 ? 640 / width : 1;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    setProbeDataUrl(dataUrl);
    setMatchResult(null);
    setEnrollResult(null);
    setForceSaveConfirm(false);
    stopCamera();
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorText(null);
    setCameraError(null);
    const check = await validateUploadedFile(file, ['jpg', 'jpeg', 'png', 'webp'], 4 * 1024 * 1024);
    if (!check.safe) {
      setErrorText(check.reason);
      return;
    }
    try {
      stopCamera();
      const compressed = await compressImageFileToDataUrl(file, 640, 0.8);
      setProbeDataUrl(compressed);
      setMatchResult(null);
      setEnrollResult(null);
      setForceSaveConfirm(false);
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Gagal memuat foto.');
    }
  };

  const runEnrollEvaluation = async () => {
    if (!targetStudent || !probeDataUrl) {
      setErrorText('Pilih siswa dan ambil atau unggah foto wajah terlebih dahulu.');
      return;
    }
    setIsProcessing(true);
    setErrorText(null);
    setEnrollResult(null);
    setForceSaveConfirm(false);
    try {
      const response = await fetch('/api/sia/detect-face-match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'enroll',
          probeImageDataUrl: probeDataUrl,
          candidates: [{ id: targetStudent.id, fullName: targetStudent.fullName }],
        }),
      });
      const payload = await response.json();
      if (!response.ok || !payload?.success) {
        setErrorText(payload?.error || 'Evaluasi foto referensi AI gagal diproses.');
        return;
      }
      const res: EnrollEvalResult = payload.result;
      setEnrollResult(res);
      if (res.suitable) {
        const nowLabel = getJakartaNow();
        onUpdateStudent(targetStudent.id, {
          facePhotoUrl: probeDataUrl,
          faceEnrolledAt: `${nowLabel.date} ${nowLabel.timeHHMM} WIB`,
        });
        onNotice({
          type: 'success',
          text: `Foto referensi wajah ${targetStudent.fullName} lolos kurasi AI dan berhasil disimpan ke data siswa.`,
        });
      } else {
        setForceSaveConfirm(true);
      }
    } catch {
      setErrorText('Gagal menghubungi server verifikasi AI wajah.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleForceSaveReference = () => {
    if (!targetStudent || !probeDataUrl) return;
    const nowLabel = getJakartaNow();
    onUpdateStudent(targetStudent.id, {
      facePhotoUrl: probeDataUrl,
      faceEnrolledAt: `${nowLabel.date} ${nowLabel.timeHHMM} WIB`,
    });
    setForceSaveConfirm(false);
    onNotice({
      type: 'success',
      text: `Foto referensi wajah ${targetStudent.fullName} disimpan secara manual oleh admin.`,
    });
  };

  const runFaceMatch = async () => {
    if (!probeDataUrl) {
      setErrorText('Ambil foto kamera atau unggah foto siswa untuk dicocokkan.');
      return;
    }
    if (candidateStudents.length === 0) {
      setErrorText(
        'Belum ada foto referensi siswa yang terdaftar pada filter kelas ini. Daftarkan minimal 1 foto wajah siswa terlebih dahulu.'
      );
      return;
    }

    setIsProcessing(true);
    setErrorText(null);
    setMatchResult(null);
    try {
      const response = await fetch('/api/sia/detect-face-match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'match',
          probeImageDataUrl: probeDataUrl,
          candidates: candidateStudents.map((s) => ({
            id: s.id,
            nis: s.nis,
            fullName: s.fullName,
            className: s.className,
            photoDataUrl: s.facePhotoUrl,
          })),
        }),
      });
      const payload = await response.json();
      if (!response.ok || !payload?.success) {
        setErrorText(payload?.error || 'Deteksi AI wajah gagal dijalankan.');
        return;
      }
      setMatchResult(payload.result as FaceMatchResult);
    } catch {
      setErrorText('Gagal menghubungi server deteksi AI wajah.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRecordMatchedAttendance = (statusOverride?: AttendanceStatus) => {
    if (!matchResult?.matched || !matchResult.matchedStudentId) return;
    const student = students.find((s) => s.id === matchResult.matchedStudentId);
    if (!student) return;

    const now = getJakartaNow();
    const defaultStatus: AttendanceStatus = now.timeHHMM > '07:00' ? 'Terlambat' : 'Hadir';
    const finalStatus = statusOverride || defaultStatus;

    const newRecord: AttendanceRecord = {
      id: `att-${student.id}-${now.date}`,
      studentId: student.id,
      attendanceDate: now.date,
      attendanceMonth: now.date.slice(0, 7),
      checkInTime: `${now.timeHHMM}:00`,
      status: finalStatus,
      attendanceMethod: 'Kamera AI',
      aiVerified: true,
      aiConfidence: matchResult.confidence,
      aiSummary: matchResult.summary || 'Cocok dengan foto referensi siswa via Deteksi AI Wajah.',
      snapshotDataUrl: probeDataUrl,
      location: 'Kampus SMK YAPEK Gombong (Backend AI)',
      notes: `Terdeteksi otomatis oleh Admin AI Wajah (${matchResult.confidence.toFixed(1)}%)`,
    };

    onRecordAttendance(newRecord);
    onNotice({
      type: 'success',
      text: `Presensi ${finalStatus} untuk ${student.fullName} (${student.className}) berhasil dicatat otomatis pukul ${now.timeHHMM} WIB.`,
    });
  };

  const handleQuickEnrollSelect = (studentId: string) => {
    setTargetStudentId(studentId);
    setSubMode('enroll');
    setEnrollResult(null);
    setMatchResult(null);
    setForceSaveConfirm(false);
    setErrorText(null);
  };

  const handleRemoveFacePhoto = (student: StudentRosterItem) => {
    onUpdateStudent(student.id, { facePhotoUrl: null, faceEnrolledAt: null });
    onNotice({
      type: 'success',
      text: `Foto referensi wajah ${student.fullName} berhasil dihapus.`,
    });
  };

  return (
    <div className="space-y-5">
      {/* Header panel */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-[#0F4374] text-amber-300 uppercase">
              <ScanFace className="w-3.5 h-3.5" />
              <span>AI Wajah Backend</span>
            </span>
            <span className="text-[11px] font-semibold text-slate-500">
              {enrolledStudents.length} dari {activeStudents.length} siswa aktif sudah memiliki foto referensi
            </span>
          </div>
          <h3 className="text-lg font-black text-slate-900 dark:text-white">
            Deteksi &amp; Pencocokan Wajah AI Per Siswa
          </h3>
          <p className="text-xs text-slate-500 max-w-2xl">
            Daftarkan foto wajah referensi tiap siswa, lalu gunakan kamera admin atau unggah foto untuk mengenali siswa secara otomatis dan langsung mencatat kehadiran hari ini.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSubMode('match');
              setErrorText(null);
              setForceSaveConfirm(false);
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
              subMode === 'match'
                ? 'bg-[#0F4374] text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            <ScanFace className="w-4 h-4 text-amber-400" />
            <span>Deteksi &amp; Cocokkan Wajah</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSubMode('enroll');
              setErrorText(null);
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
              subMode === 'enroll'
                ? 'bg-[#0F4374] text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            <ImageIcon className="w-4 h-4 text-amber-400" />
            <span>Daftar Foto Wajah Siswa</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Kiri: Kamera / Unggah Foto & Hasil AI */}
        <div className="xl:col-span-5 space-y-4">
          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-sm">
            {subMode === 'match' ? (
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  Cakupan Kelas Kandidat Pencocokan (maks. 6 foto/sesi)
                </label>
                <select
                  value={classScope}
                  onChange={(e) => {
                    setClassScope(e.target.value);
                    setMatchResult(null);
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold"
                >
                  <option value="ALL">Semua Kelas ({enrolledStudents.length} terdaftar)</option>
                  {classes.map((cls) => {
                    const count = enrolledStudents.filter((s) => s.className === cls).length;
                    return (
                      <option key={cls} value={cls}>
                        {cls} ({count} foto terdaftar)
                      </option>
                    );
                  })}
                </select>
                {enrolledStudents.length > 6 && classScope === 'ALL' && (
                  <p className="text-[11px] text-amber-600 dark:text-amber-400">
                    Saran: pilih satu kelas agar pencocokan AI lebih fokus pada siswa di kelas tersebut.
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  Pilih Siswa untuk Pendaftaran Foto Referensi
                </label>
                <select
                  value={targetStudentId}
                  onChange={(e) => {
                    setTargetStudentId(e.target.value);
                    setEnrollResult(null);
                    setForceSaveConfirm(false);
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold"
                >
                  {activeStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nis} — {s.fullName} ({s.className}) {s.facePhotoUrl ? '• Sudah ada foto' : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Area Preview Kamera / Foto */}
            <div className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 flex items-center justify-center">
              {cameraActive ? (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
              ) : probeDataUrl ? (
                <img
                  src={safeImageSrc(probeDataUrl)}
                  alt="Pratinjau foto wajah"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="text-center p-6 space-y-2 text-slate-400">
                  <ScanFace className="w-12 h-12 mx-auto opacity-60" />
                  <p className="text-xs font-semibold">
                    Nyalakan kamera atau unggah foto wajah siswa (JPG/PNG/WebP).
                  </p>
                </div>
              )}
            </div>

            {cameraError && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs">
                {cameraError}
              </div>
            )}

            {errorText && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs font-semibold flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{errorText}</span>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileSelected}
              className="hidden"
            />

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {cameraActive ? (
                <>
                  <button
                    type="button"
                    onClick={captureFrame}
                    className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Ambil Foto</span>
                  </button>
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <CameraOff className="w-4 h-4" />
                    <span>Matikan</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={startCamera}
                  className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Camera className="w-4 h-4" />
                  <span>Buka Kamera</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center justify-center gap-1.5 border border-slate-300 dark:border-slate-700"
              >
                <Upload className="w-4 h-4" />
                <span>Unggah Foto</span>
              </button>

              {probeDataUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setProbeDataUrl(null);
                    setMatchResult(null);
                    setEnrollResult(null);
                    setForceSaveConfirm(false);
                  }}
                  className="py-2.5 px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>

            {subMode === 'match' ? (
              <button
                type="button"
                disabled={!probeDataUrl || isProcessing || candidateStudents.length === 0}
                onClick={runFaceMatch}
                className="w-full py-3 px-4 rounded-xl bg-[#0F4374] hover:bg-blue-900 disabled:opacity-40 text-white text-xs font-black flex items-center justify-center gap-2 shadow-sm"
              >
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>
                  {isProcessing
                    ? 'Memindai & Mencocokkan Wajah...'
                    : `Deteksi AI Wajah (${candidateStudents.length} Kandidat)`}
                </span>
              </button>
            ) : (
              <button
                type="button"
                disabled={!probeDataUrl || !targetStudent || isProcessing}
                onClick={runEnrollEvaluation}
                className="w-full py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 text-xs font-black flex items-center justify-center gap-2 shadow-sm"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {isProcessing
                    ? 'Memeriksa Kelayakan Foto AI...'
                    : 'Verifikasi AI & Simpan Foto Referensi'}
                </span>
              </button>
            )}

            {/* Hasil Evaluasi Enroll */}
            {enrollResult && (
              <div
                className={`p-4 rounded-2xl border text-xs space-y-2 ${
                  enrollResult.suitable
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100'
                    : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-100'
                }`}
              >
                <div className="font-black flex items-center gap-1.5">
                  {enrollResult.suitable ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                  )}
                  <span>
                    {enrollResult.suitable
                      ? 'Foto Layak & Tersimpan ke Database Siswa'
                      : 'Foto Kurang Optimal Menurut AI'}
                  </span>
                </div>
                <p>{enrollResult.summary}</p>
                <div className="flex flex-wrap gap-2 text-[11px] font-bold">
                  <span>Wajah: {enrollResult.faceCount}</span>
                  <span>• Cahaya: {enrollResult.lightingQuality}</span>
                  <span>• Skor: {enrollResult.confidence.toFixed(1)}%</span>
                </div>
                {forceSaveConfirm && (
                  <div className="pt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleForceSaveReference}
                      className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold"
                    >
                      Tetap Simpan Sebagai Referensi
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Hasil Pencocokan Match */}
            {matchResult && (
              <div
                className={`p-4 rounded-2xl border text-xs space-y-3 ${
                  matchResult.matched
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-950 dark:text-emerald-100'
                    : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-950 dark:text-rose-100'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-black text-sm flex items-center gap-1.5">
                      {matchResult.matched ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-rose-600" />
                      )}
                      <span>
                        {matchResult.matched
                          ? `Cocok: ${matchResult.matchedStudentName}`
                          : 'Tidak Ada Kecocokan Wajah'}
                      </span>
                    </div>
                    {matchResult.matched && (
                      <div className="text-[11px] font-semibold mt-0.5">
                        NIS: {matchResult.matchedStudentNis} • Kelas: {matchResult.matchedStudentClass}
                      </div>
                    )}
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-white/80 dark:bg-slate-900/70 border text-[11px] font-black">
                    {matchResult.confidence.toFixed(1)}%
                  </span>
                </div>

                <div className="flex flex-wrap gap-3 text-[11px] font-bold">
                  <span>Wajah Terdeteksi: {matchResult.faceCount}</span>
                  <span>Cahaya: {matchResult.lightingQuality}</span>
                  <span>Anti-Spoof: {matchResult.antiSpoofAssessment}</span>
                </div>
                <p className="leading-relaxed">{matchResult.summary}</p>
                {matchResult.recommendation && (
                  <p className="text-[11px] opacity-80 italic">{matchResult.recommendation}</p>
                )}

                {matchResult.matched && matchResult.matchedStudentId && (
                  <div className="pt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleRecordMatchedAttendance('Hadir')}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5"
                    >
                      <UserCheck className="w-4 h-4" />
                      <span>Catat Presensi Hadir</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRecordMatchedAttendance('Terlambat')}
                      className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs"
                    >
                      Catat Terlambat
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Kanan: Tabel Database Foto Referensi Wajah Per Siswa */}
        <div className="xl:col-span-7 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-black text-slate-900 dark:text-white">
                Basis Data Foto Referensi Wajah Siswa
              </h4>
              <p className="text-[11px] text-slate-500">
                Tanggal hari ini (WIB): <strong className="font-mono">{todayJakarta}</strong>
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-200">
              {enrolledStudents.length} / {activeStudents.length} Terdaftar
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 uppercase text-[10px] font-bold">
                <tr>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center w-16">Foto</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700">NIS</th>
                  <th className="py-3 px-4 border border-slate-200 dark:border-slate-700">Nama Siswa</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">Kelas</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">Status Wajah AI</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">Presensi Hari Ini</th>
                  <th className="py-3 px-3 border border-slate-200 dark:border-slate-700 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {activeStudents.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      Belum ada siswa aktif. Silakan import data siswa terlebih dahulu.
                    </td>
                  </tr>
                ) : (
                  activeStudents.map((s) => {
                    const todayRec = todayAttendanceMap.get(s.id);
                    return (
                      <tr key={s.id} className="hover:bg-sky-50/40 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-3 border border-slate-200 dark:border-slate-700 text-center">
                          {s.facePhotoUrl ? (
                            <img
                              src={safeImageSrc(s.facePhotoUrl)}
                              alt={`Wajah ${s.fullName}`}
                              className="w-10 h-10 rounded-xl object-cover mx-auto border border-slate-300 dark:border-slate-600"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-xl mx-auto bg-slate-100 dark:bg-slate-800 border border-dashed border-slate-300 dark:border-slate-600 flex items-center justify-center text-[10px] font-black text-slate-500">
                              {s.initials}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 border border-slate-200 dark:border-slate-700 font-mono">
                          {s.nis}
                        </td>
                        <td className="py-2.5 px-4 border border-slate-200 dark:border-slate-700">
                          <div className="font-bold text-slate-900 dark:text-white">{s.fullName}</div>
                          {s.faceEnrolledAt && (
                            <div className="text-[10px] text-slate-400">Diperbarui: {s.faceEnrolledAt}</div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 border border-slate-200 dark:border-slate-700 text-center font-semibold whitespace-nowrap">
                          {s.className}
                        </td>
                        <td className="py-2.5 px-3 border border-slate-200 dark:border-slate-700 text-center whitespace-nowrap">
                          {s.facePhotoUrl ? (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold">
                              Terdaftar
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-300 dark:border-slate-700 text-[10px] font-bold">
                              Belum Ada
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 border border-slate-200 dark:border-slate-700 text-center whitespace-nowrap">
                          {todayRec ? (
                            <span className="px-2 py-0.5 rounded-full bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 text-[10px] font-bold">
                              {todayRec.status} ({todayRec.checkInTime ? todayRec.checkInTime.slice(0, 5) : '-'})
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-400 font-semibold">Belum Tercatat</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 border border-slate-200 dark:border-slate-700 text-center whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleQuickEnrollSelect(s.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#0F4374] hover:bg-blue-900 text-white text-[10px] font-bold"
                            >
                              {s.facePhotoUrl ? 'Ubah Foto' : 'Daftar Foto'}
                            </button>
                            {s.facePhotoUrl && (
                              <button
                                type="button"
                                onClick={() => handleRemoveFacePhoto(s)}
                                className="p-1.5 rounded-lg bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 hover:bg-rose-200"
                                title="Hapus foto wajah"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
