import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  MessageCircle,
  Clock,
  Send,
  Save,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Printer,
  FileSpreadsheet,
  FileText,
  Server,
  Trash2,
  Upload,
  Download,
  X,
} from 'lucide-react';
import {
  AttendanceRecord,
  StudentRosterItem,
  WaNotificationLog,
  WaNotificationSettings,
  buildWaMessage,
  buildWaShareUrl,
  buildParentPhoneTemplateCsv,
  getJakartaNow,
  loadWaLogs,
  loadWaSettings,
  normalizeWaPhone,
  parseParentPhoneImportRows,
  saveWaLogs,
  saveWaSettings,
} from '../../data/attendanceData';
import { checkFileSafety } from '../../utils/security';
import {
  exportBorderedExcel,
  exportBorderedPdf,
  printBorderedReport,
} from '../../utils/reportExport';
import { useFirebase } from '../../contexts/FirebaseContext';
import {
  saveWaSettingsToFirestore,
  saveWaLogsToFirestore,
  FIRESTORE_SYNC_EVENT,
} from '../../services/firebaseService';

interface AdminWaNotificationPanelProps {
  students: StudentRosterItem[];
  records: AttendanceRecord[];
  schoolName: string;
  onUpdateStudentPhone: (studentId: string, parentPhone: string) => void;
  onBulkUpdateParentContacts: (
    updates: Array<{ studentId: string; parentPhone: string; parentName?: string }>
  ) => void;
  onNotice: (notice: { type: 'success' | 'error'; text: string }) => void;
}

const DELIVERY_BADGE: Record<WaNotificationLog['deliveryStatus'], string> = {
  Terkirim: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  Simulasi: 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  Antrean: 'bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800',
  Gagal: 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800',
};

export const AdminWaNotificationPanel: React.FC<AdminWaNotificationPanelProps> = ({
  students,
  records,
  schoolName,
  onUpdateStudentPhone,
  onBulkUpdateParentContacts,
  onNotice,
}) => {
  const { isFirestoreAdmin } = useFirebase();
  const [settings, setSettings] = useState<WaNotificationSettings>(() => loadWaSettings());
  const [logs, setLogs] = useState<WaNotificationLog[]>(() => loadWaLogs());
  const prevLogsRef = useRef<WaNotificationLog[]>(logs);
  const [jakarta, setJakarta] = useState(() => getJakartaNow());
  const [gatewayStatus, setGatewayStatus] = useState<{
    gatewayConfigured: boolean;
    mode: string;
  }>({
    gatewayConfigured: false,
    mode: 'Memeriksa server...',
  });
  const [isDispatching, setIsDispatching] = useState(false);
  const autoRunGuardRef = useRef<string | null>(null);

  // Modal Impor No HP Orang Tua (awalan 62)
  const [isPhoneImportOpen, setIsPhoneImportOpen] = useState(false);
  const [phoneImportText, setPhoneImportText] = useState('');
  const [phoneImportError, setPhoneImportError] = useState<string | null>(null);
  const phoneFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    saveWaSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveWaLogs(logs);
    const prev = prevLogsRef.current;
    prevLogsRef.current = logs;
    if (isFirestoreAdmin && prev !== logs && logs.length > 0) {
      void saveWaLogsToFirestore(logs).catch(() => {});
    }
  }, [logs, isFirestoreAdmin]);

  useEffect(() => {
    const onFirestoreSync = () => {
      const nextSettings = loadWaSettings();
      const nextLogs = loadWaLogs();
      prevLogsRef.current = nextLogs;
      setSettings(nextSettings);
      setLogs(nextLogs);
    };
    window.addEventListener(FIRESTORE_SYNC_EVENT, onFirestoreSync);
    return () => window.removeEventListener(FIRESTORE_SYNC_EVENT, onFirestoreSync);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setJakarta(getJakartaNow());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/sia/wa-status')
      .then((res) => res.json())
      .then((data) => {
        if (active && typeof data?.gatewayConfigured === 'boolean') {
          setGatewayStatus({
            gatewayConfigured: data.gatewayConfigured,
            mode: String(data.mode || (data.gatewayConfigured ? 'Gateway Server Aktif' : 'Simulasi Lokal')),
          });
        }
      })
      .catch(() => {
        if (active) {
          setGatewayStatus({ gatewayConfigured: false, mode: 'Simulasi Lokal' });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const activeStudents = useMemo(
    () => students.filter((s) => s.status === 'Aktif'),
    [students]
  );

  const previewItems = useMemo(() => {
    const todayMap = new Map<string, AttendanceRecord>();
    for (const r of records) {
      if (r.attendanceDate === jakarta.date) {
        todayMap.set(r.studentId, r);
      }
    }

    return activeStudents.map((student) => {
      const rec = todayMap.get(student.id);
      const status = rec ? rec.status : 'Tidak Hadir';
      const isPresent = status === 'Hadir' || status === 'Terlambat';
      const shouldSend = isPresent ? settings.notifyPresent : settings.notifyAbsent;
      const message = buildWaMessage(settings, {
        student,
        status,
        date: jakarta.date,
        checkInTime: rec?.checkInTime ?? null,
        schoolName,
      });
      return {
        student,
        status,
        checkInTime: rec?.checkInTime ?? null,
        isPresent,
        shouldSend,
        message,
        alreadyLoggedToday: logs.some(
          (l) => l.studentId === student.id && l.notificationDate === jakarta.date
        ),
      };
    });
  }, [activeStudents, records, jakarta.date, settings, schoolName, logs]);

  const dispatchBatch = useCallback(
    async (triggerLabel: 'Otomatis 08:00 WIB' | 'Manual Admin') => {
      const targets = previewItems.filter((item) => item.shouldSend);
      if (targets.length === 0) {
        onNotice({
          type: 'error',
          text: 'Tidak ada penerima yang sesuai dengan filter notifikasi hadir / tidak hadir.',
        });
        return;
      }

      setIsDispatching(true);
      try {
        const res = await fetch('/api/sia/send-whatsapp-batch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            notificationDate: jakarta.date,
            scheduledTime: settings.scheduleTime,
            items: targets.map((t) => ({
              studentId: t.student.id,
              nis: t.student.nis,
              studentName: t.student.fullName,
              className: t.student.className,
              parentPhone: t.student.parentPhone,
              attendanceStatus: t.status,
              messageBody: t.message,
            })),
          }),
        });
        const payload = await res.json();
        if (!res.ok || !payload?.success || !Array.isArray(payload.results)) {
          onNotice({
            type: 'error',
            text: payload?.error || 'Gagal menjalankan batch notifikasi WA.',
          });
          return;
        }

        const sentAtLabel = `${jakarta.date} ${jakarta.timeHHMM} WIB`;
        const newEntries: WaNotificationLog[] = payload.results.map((r: any, idx: number) => ({
          id: `wa-${jakarta.date}-${r.studentId || idx}`,
          studentId: String(r.studentId || ''),
          nis: String(r.nis || ''),
          studentName: String(r.studentName || ''),
          className: String(r.className || ''),
          parentPhone: String(r.parentPhone || '-'),
          notificationDate: jakarta.date,
          scheduledTime: `${settings.scheduleTime} WIB`,
          attendanceStatus: String(r.attendanceStatus || ''),
          messageBody: String(r.messageBody || ''),
          deliveryStatus:
            r.deliveryStatus === 'Terkirim' ||
            r.deliveryStatus === 'Gagal' ||
            r.deliveryStatus === 'Antrean'
              ? r.deliveryStatus
              : 'Simulasi',
          gatewayResponse: String(r.gatewayResponse || ''),
          sentAt: sentAtLabel,
        }));

        setLogs((prev) => {
          const keep = prev.filter(
            (existing) =>
              !newEntries.some(
                (ne) =>
                  ne.studentId === existing.studentId &&
                  ne.notificationDate === existing.notificationDate
              )
          );
          return [...newEntries, ...keep].slice(0, 300);
        });

        setSettings((prev) => ({ ...prev, lastRunDate: jakarta.date }));

        const liveCount = newEntries.filter((e) => e.deliveryStatus === 'Terkirim').length;
        const simCount = newEntries.filter((e) => e.deliveryStatus === 'Simulasi').length;
        const failCount = newEntries.filter((e) => e.deliveryStatus === 'Gagal').length;

        onNotice({
          type: 'success',
          text: payload.liveMode
            ? `Batch WA (${triggerLabel}) selesai: ${liveCount} terkirim, ${failCount} gagal.`
            : `Batch WA (${triggerLabel}) dicatat dalam mode Simulasi Lokal: ${simCount} siap kirim${failCount > 0 ? `, ${failCount} nomor belum valid` : ''}.`,
        });
      } catch {
        onNotice({
          type: 'error',
          text: 'Gagal menghubungi endpoint pengiriman notifikasi WA di server.',
        });
      } finally {
        setIsDispatching(false);
      }
    },
    [previewItems, jakarta.date, jakarta.timeHHMM, settings.scheduleTime, onNotice]
  );

  // Penjadwalan otomatis sekali sehari saat jam WIB cocok dengan jadwal (default 08:00 WIB)
  useEffect(() => {
    if (!settings.enabled || isDispatching) return;
    if (jakarta.timeHHMM !== settings.scheduleTime) return;
    if (settings.lastRunDate === jakarta.date) return;
    if (autoRunGuardRef.current === jakarta.date) return;
    autoRunGuardRef.current = jakarta.date;
    dispatchBatch('Otomatis 08:00 WIB');
  }, [settings.enabled, settings.scheduleTime, settings.lastRunDate, jakarta.timeHHMM, jakarta.date, isDispatching, dispatchBatch]);

  const handleSaveSettings = () => {
    saveWaSettings(settings);
    if (isFirestoreAdmin) {
      void saveWaSettingsToFirestore(settings).catch(() => {});
    }
    onNotice({
      type: 'success',
      text: `Pengaturan jadwal notifikasi WA otomatis (${settings.scheduleTime} WIB) berhasil disimpan.`,
    });
  };

  const handleClearLogs = () => {
    setLogs([]);
    saveWaLogs([]);
    onNotice({
      type: 'success',
      text: 'Riwayat log notifikasi WA lokal berhasil dibersihkan.',
    });
  };

  // --- FITUR IMPOR NO HP ORANG TUA (FORMAT 62...) ---
  const parsedPhoneRows = useMemo(
    () => parseParentPhoneImportRows(phoneImportText, students),
    [phoneImportText, students]
  );

  const phoneImportCounts = useMemo(() => {
    let valid = 0;
    let notFound = 0;
    let error = 0;
    for (const r of parsedPhoneRows) {
      if (r.status === 'valid') valid++;
      else if (r.status === 'not_found') notFound++;
      else error++;
    }
    return { valid, notFound, error };
  }, [parsedPhoneRows]);

  const handleDownloadPhoneTemplateCsv = () => {
    const csv = '\uFEFF' + buildParentPhoneTemplateCsv(students);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'template_import_no_wa_ortu_62.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadPhoneTemplateExcel = () => {
    const sampleRows =
      students.length > 0
        ? students.slice(0, 6).map((s) => [
            s.nis,
            normalizeWaPhone(s.parentPhone || '6281234567890'),
            s.parentName || 'Orang Tua / Wali',
          ])
        : [
            ['24251001', '6281234567891', 'H. Hendra Alamsyah'],
            ['24251002', '6281234567892', 'Bambang Suryanto'],
          ];
    exportBorderedExcel({
      title: 'TEMPLATE IMPORT NO HP / WA ORANG TUA (FORMAT 62)',
      subtitle: 'Gunakan format teks agar awalan 62 tidak berubah menjadi notasi ilmiah di Excel. Nomor 08.../ +62... otomatis diubah ke 62...',
      fileName: 'template_import_no_wa_ortu_62',
      headers: ['NIS', 'No HP Orang Tua (62...)', 'Nama Orang Tua'],
      rows: sampleRows,
      centerColumns: [0, 1],
      schoolName,
    });
  };

  const handlePhoneFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setPhoneImportError(null);
    if (!file) return;

    const safety = checkFileSafety(file.name, ['csv', 'txt', 'tsv']);
    if (!safety.safe) {
      setPhoneImportError(safety.reason);
      e.target.value = '';
      return;
    }
    if (file.size <= 0 || file.size > 2 * 1024 * 1024) {
      setPhoneImportError('Ukuran file impor maksimal 2 MB.');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      if (/<script/i.test(content) || /<\?php/i.test(content)) {
        setPhoneImportError('File ditolak karena terdeteksi konten skrip berbahaya.');
        return;
      }
      setPhoneImportText(content);
    };
    reader.onerror = () => {
      setPhoneImportError('Gagal membaca file CSV/TXT.');
    };
    reader.readAsText(file, 'UTF-8');
    e.target.value = '';
  };

  const handleConfirmPhoneImport = () => {
    const validRows = parsedPhoneRows.filter((r) => r.status === 'valid' && r.studentId);
    if (validRows.length === 0) {
      setPhoneImportError('Tidak ada baris nomor HP orang tua valid yang cocok dengan NIS siswa.');
      return;
    }

    onBulkUpdateParentContacts(
      validRows.map((r) => ({
        studentId: r.studentId!,
        parentPhone: r.normalizedPhone,
        parentName: r.parentName || undefined,
      }))
    );

    setIsPhoneImportOpen(false);
    setPhoneImportText('');
    setPhoneImportError(null);
    onNotice({
      type: 'success',
      text: `Impor nomor WA selesai: ${validRows.length} nomor orang tua berhasil diperbarui dengan format awalan 62.`,
    });
  };

  const buildWaLogReport = () => ({
    title: 'RIWAYAT LOG NOTIFIKASI WHATSAPP ORANG TUA',
    subtitle: `Jadwal Otomatis: ${settings.scheduleTime} WIB (Asia/Jakarta) • Mode: ${gatewayStatus.mode}`,
    fileName: `log_notifikasi_wa_${jakarta.date}`,
    headers: ['No', 'Tanggal', 'Jadwal', 'NIS', 'Nama Siswa', 'Kelas', 'No WA Ortu', 'Status Presensi', 'Status Kirim', 'Keterangan Gateway'],
    rows: logs.map((l, idx) => [
      idx + 1,
      l.notificationDate,
      l.scheduledTime,
      l.nis,
      l.studentName,
      l.className,
      l.parentPhone,
      l.attendanceStatus,
      l.deliveryStatus,
      l.gatewayResponse,
    ]),
    centerColumns: [0, 1, 2, 3, 5, 6, 7, 8],
    orientation: 'landscape' as const,
    schoolName,
    filterInfo: `Total Log: ${logs.length} pesan`,
    signatureRight: {
      title: 'Waka Kesiswaan',
      name: 'Kepala Bagian Kesiswaan',
      nip: schoolName,
    },
  });

  const eligibleCount = previewItems.filter((i) => i.shouldSend).length;
  const presentCount = previewItems.filter((i) => i.isPresent).length;
  const absentCount = previewItems.length - presentCount;

  return (
    <div className="space-y-5">
      {/* Banner Jadwal & Jam WIB Real-time */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-600 text-white uppercase">
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Notifikasi WA Orang Tua</span>
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                gatewayStatus.gatewayConfigured
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                  : 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800'
              }`}
            >
              <Server className="w-3 h-3" />
              <span>{gatewayStatus.mode}</span>
            </span>
          </div>
          <h3 className="text-lg font-black text-slate-900 dark:text-white">
            Pengiriman Otomatis Kehadiran Pukul {settings.scheduleTime} WIB
          </h3>
          <p className="text-xs text-slate-500 max-w-2xl">
            Sistem mengirim rekap status Hadir / Terlambat maupun Tidak Hadir ke nomor WhatsApp orang tua setiap hari pukul {settings.scheduleTime} WIB selama portal aktif (atau otomatis penuh melalui <code>cron_wa_08.php</code> di hosting/XAMPP).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="px-4 py-2.5 rounded-2xl bg-[#0F4374] text-white text-center min-w-[165px]">
            <div className="text-[10px] uppercase font-bold text-sky-200 flex items-center justify-center gap-1">
              <Clock className="w-3 h-3" />
              <span>Waktu Server WIB</span>
            </div>
            <div className="text-base font-black font-mono text-amber-300">{jakarta.displayTime}</div>
            <div className="text-[10px] text-blue-100 font-mono">{jakarta.date}</div>
          </div>

          <button
            type="button"
            disabled={isDispatching || eligibleCount === 0}
            onClick={() => dispatchBatch('Manual Admin')}
            className="px-4 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-black flex items-center gap-2 shadow-sm"
          >
            <Send className="w-4 h-4" />
            <span>{isDispatching ? 'Mengirim Batch...' : `Kirim Batch Sekarang (${eligibleCount})`}</span>
          </button>
        </div>
      </div>

      {!gatewayStatus.gatewayConfigured && (
        <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-100 text-xs flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-600" />
          <span>
            Mode saat ini adalah <strong>Simulasi Lokal</strong> karena variabel server <code>WHATSAPP_GATEWAY_URL</code> dan <code>WHATSAPP_API_TOKEN</code> belum dihubungkan. Anda tetap bisa menguji jadwal, log, dan mengirim langsung via tombol <strong>Kirim WA Manual</strong> (<code>wa.me</code>) pada tabel di bawah.
          </span>
        </div>
      )}

      {/* Pengaturan Jadwal & Template Pesan */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-sm text-xs">
          <h4 className="text-sm font-black text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
            Pengaturan Jadwal &amp; Template WhatsApp
          </h4>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold mb-1">Jam Kirim Otomatis (WIB)</label>
              <input
                type="time"
                value={settings.scheduleTime}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    scheduleTime: e.target.value || '08:00',
                  }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono font-bold"
              />
            </div>
            <div className="flex flex-col justify-end">
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-[11px]">
                <span className="text-slate-500 block">Terakhir Dijalankan:</span>
                <strong className="font-mono">{settings.lastRunDate || 'Belum Pernah'}</strong>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2 font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={settings.enabled}
                onChange={(e) => setSettings((prev) => ({ ...prev, enabled: e.target.checked }))}
                className="rounded border-slate-300"
              />
              <span>Aktifkan Pengiriman Otomatis Pukul {settings.scheduleTime} WIB</span>
            </label>
            <label className="flex items-center gap-2 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={settings.notifyPresent}
                onChange={(e) => setSettings((prev) => ({ ...prev, notifyPresent: e.target.checked }))}
                className="rounded border-slate-300"
              />
              <span>Kirim Notifikasi untuk Siswa <strong>Hadir / Terlambat</strong> ({presentCount})</span>
            </label>
            <label className="flex items-center gap-2 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={settings.notifyAbsent}
                onChange={(e) => setSettings((prev) => ({ ...prev, notifyAbsent: e.target.checked }))}
                className="rounded border-slate-300"
              />
              <span>Kirim Notifikasi untuk Siswa <strong>Tidak Hadir / Sakit / Izin / Alpa</strong> ({absentCount})</span>
            </label>
          </div>

          <div>
            <label className="block font-bold mb-1">Template Pesan Hadir / Terlambat</label>
            <textarea
              rows={3}
              value={settings.templatePresent}
              onChange={(e) => setSettings((prev) => ({ ...prev, templatePresent: e.target.value }))}
              className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 leading-relaxed"
            />
          </div>

          <div>
            <label className="block font-bold mb-1">Template Pesan Tidak Hadir</label>
            <textarea
              rows={3}
              value={settings.templateAbsent}
              onChange={(e) => setSettings((prev) => ({ ...prev, templateAbsent: e.target.value }))}
              className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 leading-relaxed"
            />
            <p className="text-[10px] text-slate-400 mt-1">
              Variabel: <code>{'{nama}'}</code>, <code>{'{nis}'}</code>, <code>{'{kelas}'}</code>, <code>{'{status}'}</code>, <code>{'{tanggal}'}</code>, <code>{'{jam}'}</code>, <code>{'{jadwal}'}</code>, <code>{'{sekolah}'}</code>
            </p>
          </div>

          <button
            type="button"
            onClick={handleSaveSettings}
            className="w-full py-2.5 px-4 rounded-xl bg-[#0F4374] hover:bg-blue-900 text-white font-bold flex items-center justify-center gap-2"
          >
            <Save className="w-4 h-4" />
            <span>Simpan Pengaturan Jadwal WA</span>
          </button>
        </div>

        {/* Pratinjau Penerima Hari Ini */}
        <div className="xl:col-span-7 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-black text-slate-900 dark:text-white">
                Daftar Penerima Notifikasi Hari Ini ({jakarta.date})
              </h4>
              <p className="text-[11px] text-slate-500">
                Edit nomor WA orang tua langsung di tabel (format otomatis dinormalisasi ke 62...).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => {
                  setPhoneImportError(null);
                  setIsPhoneImportOpen(true);
                }}
                className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black inline-flex items-center gap-1.5 shadow-sm"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Impor No HP (62)</span>
              </button>
              <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                Hadir: {presentCount}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                Tidak Hadir: {absentCount}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 uppercase text-[10px] font-bold">
                <tr>
                  <th className="py-2.5 px-3 border border-slate-200 dark:border-slate-700">Siswa</th>
                  <th className="py-2.5 px-3 border border-slate-200 dark:border-slate-700 text-center">Kelas</th>
                  <th className="py-2.5 px-3 border border-slate-200 dark:border-slate-700">No WA Orang Tua</th>
                  <th className="py-2.5 px-3 border border-slate-200 dark:border-slate-700 text-center">Status Hari Ini</th>
                  <th className="py-2.5 px-3 border border-slate-200 dark:border-slate-700">Pratinjau Pesan</th>
                  <th className="py-2.5 px-3 border border-slate-200 dark:border-slate-700 text-center">Kirim Manual</th>
                </tr>
              </thead>
              <tbody>
                {previewItems.map((item) => {
                  const shareUrl = buildWaShareUrl(item.student.parentPhone, item.message);
                  const validPhone = shareUrl !== '#';
                  return (
                    <tr key={item.student.id} className="hover:bg-sky-50/40 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-3 border border-slate-200 dark:border-slate-700">
                        <div className="font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          {item.student.fullName}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          NIS: {item.student.nis}
                          {item.alreadyLoggedToday && (
                            <span className="ml-1.5 text-emerald-600 font-sans font-bold">• Sudah dicatat</span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 border border-slate-200 dark:border-slate-700 text-center whitespace-nowrap font-semibold">
                        {item.student.className}
                      </td>
                      <td className="py-2.5 px-3 border border-slate-200 dark:border-slate-700">
                        <input
                          type="tel"
                          value={item.student.parentPhone}
                          onChange={(e) => onUpdateStudentPhone(item.student.id, normalizeWaPhone(e.target.value))}
                          placeholder="62812..."
                          className="w-36 px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-[11px]"
                        />
                      </td>
                      <td className="py-2.5 px-3 border border-slate-200 dark:border-slate-700 text-center whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                            item.isPresent
                              ? 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                              : 'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800'
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 border border-slate-200 dark:border-slate-700 max-w-xs">
                        <div className="line-clamp-2 text-[11px] text-slate-600 dark:text-slate-300">
                          {item.message}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 border border-slate-200 dark:border-slate-700 text-center whitespace-nowrap">
                        {validPhone ? (
                          <a
                            href={shareUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>Buka WA</span>
                          </a>
                        ) : (
                          <span className="text-[10px] text-rose-500 font-bold">No. Kosong</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Riwayat Log Pengiriman WA */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Riwayat Log Pengiriman WhatsApp ({logs.length})</span>
            </h4>
            <p className="text-[11px] text-slate-500">
              Tersinkronisasi dengan koleksi Firestore <code>wa_logs</code> (maksimal 1 log otomatis per siswa per hari).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => printBorderedReport(buildWaLogReport())}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold flex items-center gap-1"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak</span>
            </button>
            <button
              type="button"
              onClick={() => exportBorderedExcel(buildWaLogReport())}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Excel</span>
            </button>
            <button
              type="button"
              onClick={() => exportBorderedPdf(buildWaLogReport())}
              className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>PDF</span>
            </button>
            {logs.length > 0 && (
              <button
                type="button"
                onClick={handleClearLogs}
                className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold flex items-center gap-1 text-slate-600 dark:text-slate-300"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Bersihkan</span>
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 uppercase text-[10px] font-bold">
              <tr>
                <th className="py-2.5 px-3 border border-slate-200 dark:border-slate-700 text-center">No</th>
                <th className="py-2.5 px-3 border border-slate-200 dark:border-slate-700">Tanggal</th>
                <th className="py-2.5 px-3 border border-slate-200 dark:border-slate-700">Waktu Kirim</th>
                <th className="py-2.5 px-3 border border-slate-200 dark:border-slate-700">Siswa</th>
                <th className="py-2.5 px-3 border border-slate-200 dark:border-slate-700">No WA Ortu</th>
                <th className="py-2.5 px-3 border border-slate-200 dark:border-slate-700 text-center">Presensi</th>
                <th className="py-2.5 px-3 border border-slate-200 dark:border-slate-700 text-center">Status Kirim</th>
                <th className="py-2.5 px-3 border border-slate-200 dark:border-slate-700">Respon Gateway</th>
              </tr>
            </thead>
            <tbody>
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    Belum ada log pengiriman notifikasi WA. Klik <strong>Kirim Batch Sekarang</strong> untuk menguji.
                  </td>
                </tr>
              ) : (
                logs.map((log, idx) => (
                  <tr key={log.id} className="hover:bg-sky-50/40 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 border border-slate-200 dark:border-slate-700 text-center font-mono text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-3 border border-slate-200 dark:border-slate-700 font-mono whitespace-nowrap">
                      {log.notificationDate}
                    </td>
                    <td className="py-2.5 px-3 border border-slate-200 dark:border-slate-700 font-mono whitespace-nowrap text-slate-500">
                      {log.sentAt}
                    </td>
                    <td className="py-2.5 px-3 border border-slate-200 dark:border-slate-700 whitespace-nowrap">
                      <strong>{log.studentName}</strong>
                      <div className="text-[10px] text-slate-400">{log.className} • NIS {log.nis}</div>
                    </td>
                    <td className="py-2.5 px-3 border border-slate-200 dark:border-slate-700 font-mono whitespace-nowrap">
                      {log.parentPhone}
                    </td>
                    <td className="py-2.5 px-3 border border-slate-200 dark:border-slate-700 text-center whitespace-nowrap font-bold">
                      {log.attendanceStatus}
                    </td>
                    <td className="py-2.5 px-3 border border-slate-200 dark:border-slate-700 text-center whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${DELIVERY_BADGE[log.deliveryStatus]}`}>
                        {log.deliveryStatus}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300">
                      {log.gatewayResponse}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL IMPOR NO HP / WA ORANG TUA (FORMAT AWALAN 62) */}
      {isPhoneImportOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setIsPhoneImportOpen(false)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 max-w-4xl w-full p-6 space-y-5 shadow-2xl my-auto max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Upload className="w-5 h-5 text-emerald-600" />
                  <span>Impor Nomor HP / WhatsApp Orang Tua (Awalan 62)</span>
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Kolom wajib: <strong>NIS</strong>, <strong>No HP Orang Tua</strong> (opsional kolom ke-3: <strong>Nama Orang Tua</strong>). Nomor berawalan <code>08...</code>, <code>+62...</code>, <code>8...</code>, atau <code>620...</code> akan otomatis dinormalisasi ke format <strong>62...</strong>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsPhoneImportOpen(false)}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadPhoneTemplateCsv}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh Template CSV</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadPhoneTemplateExcel}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Unduh Template Excel (.xls)</span>
              </button>
              <input
                ref={phoneFileInputRef}
                type="file"
                accept=".csv,.txt,.tsv"
                onChange={handlePhoneFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => phoneFileInputRef.current?.click()}
                className="px-3.5 py-2 rounded-xl bg-[#0F4374] hover:bg-blue-900 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Pilih File CSV / TXT</span>
              </button>
            </div>

            {phoneImportError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
                {phoneImportError}
              </div>
            )}

            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Atau tempel (copy-paste) langsung dari Excel / Google Sheets / CSV:
              </label>
              <textarea
                rows={5}
                value={phoneImportText}
                onChange={(e) => {
                  setPhoneImportText(e.target.value);
                  setPhoneImportError(null);
                }}
                placeholder={`NIS,No HP Orang Tua,Nama Orang Tua\n24251001,6281234567891,H. Hendra Alamsyah\n24251002,081234567892,Bambang Suryanto\n24251003,+62 812-3456-7893,Slamet Riyadi`}
                className="w-full p-3 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            {parsedPhoneRows.length > 0 && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                  <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                    Siap Diimpor: {phoneImportCounts.valid}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                    NIS Tidak Ditemukan: {phoneImportCounts.notFound}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                    Format Error: {phoneImportCounts.error}
                  </span>
                </div>

                <div className="overflow-x-auto max-h-60 rounded-2xl border border-slate-200 dark:border-slate-700">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-100 dark:bg-slate-800 text-[10px] uppercase font-bold sticky top-0">
                      <tr>
                        <th className="py-2 px-2.5 border border-slate-200 dark:border-slate-700 text-center">Baris</th>
                        <th className="py-2 px-2.5 border border-slate-200 dark:border-slate-700">NIS</th>
                        <th className="py-2 px-2.5 border border-slate-200 dark:border-slate-700">Nama Siswa</th>
                        <th className="py-2 px-2.5 border border-slate-200 dark:border-slate-700">No HP Asli</th>
                        <th className="py-2 px-2.5 border border-slate-200 dark:border-slate-700">Format WA (62...)</th>
                        <th className="py-2 px-2.5 border border-slate-200 dark:border-slate-700">Nama Ortu</th>
                        <th className="py-2 px-2.5 border border-slate-200 dark:border-slate-700">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parsedPhoneRows.map((row, idx) => (
                        <tr key={`${row.rowNumber}-${idx}`}>
                          <td className="py-2 px-2.5 border border-slate-200 dark:border-slate-700 text-center font-mono">
                            {row.rowNumber}
                          </td>
                          <td className="py-2 px-2.5 border border-slate-200 dark:border-slate-700 font-mono">
                            {row.nis || '-'}
                          </td>
                          <td className="py-2 px-2.5 border border-slate-200 dark:border-slate-700 font-semibold">
                            {row.studentName}
                            {row.className !== '-' && (
                              <span className="ml-1 text-[10px] text-slate-400">({row.className})</span>
                            )}
                          </td>
                          <td className="py-2 px-2.5 border border-slate-200 dark:border-slate-700 font-mono text-slate-500">
                            {row.rawPhone || '-'}
                          </td>
                          <td className="py-2 px-2.5 border border-slate-200 dark:border-slate-700 font-mono font-bold text-emerald-700 dark:text-emerald-300">
                            {row.normalizedPhone || '-'}
                          </td>
                          <td className="py-2 px-2.5 border border-slate-200 dark:border-slate-700">
                            {row.parentName || '-'}
                          </td>
                          <td
                            className={`py-2 px-2.5 border border-slate-200 dark:border-slate-700 font-semibold ${
                              row.status === 'valid'
                                ? 'text-emerald-700 dark:text-emerald-300'
                                : row.status === 'not_found'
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
                onClick={() => setIsPhoneImportOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmPhoneImport}
                disabled={phoneImportCounts.valid === 0}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-bold"
              >
                Simpan {phoneImportCounts.valid} Nomor WA (62)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
