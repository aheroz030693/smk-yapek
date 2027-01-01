import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  writeBatch,
  getCountFromServer,
} from 'firebase/firestore';
import { db, OperationType, handleFirestoreError } from '../firebase';
import {
  ActivityGalleryItem,
  AdminUser,
  AlumniTestimonial,
  HeadmasterProfile,
  NewsItem,
  PPDBApplicant,
  SchoolIdentity,
} from '../types';
import {
  AttendanceRecord,
  StudentPromotionLog,
  StudentRosterItem,
  WaNotificationLog,
  WaNotificationSettings,
  isValidWaPhone62,
  normalizeWaPhone,
} from '../data/attendanceData';

export const FIRESTORE_SYNC_EVENT = 'smk-yapek-firestore-synced';

export function dispatchFirestoreSyncedEvent(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(FIRESTORE_SYNC_EVENT));
  }
}

// ===============================================================
// SANITIZERS (Strict Blueprint Alignment — No Base64 Blobs!)
// ===============================================================
const sanitizeId = (raw: string, prefix = 'id'): string => {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
  return cleaned || `${prefix}-${Date.now()}`;
};

const clipStr = (val: unknown, maxLen: number): string =>
  typeof val === 'string' ? val.trim().slice(0, maxLen) : '';

const safeMediaUrl = (val: unknown, maxLen = 500): string => {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  // Never store large raw base64 blobs inside Firestore documents
  if (trimmed.startsWith('data:')) return '';
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://') || trimmed.startsWith('/')) {
    return trimmed.slice(0, maxLen);
  }
  return '';
};

const nowIso = () => new Date().toISOString();

const toFirestoreSchoolIdentity = (data: SchoolIdentity) => ({
  name: clipStr(data.name, 120) || 'SMK YAPEK GOMBONG',
  shortName: clipStr(data.shortName, 40) || 'SMK YAGO',
  motto: clipStr(data.motto, 200),
  tagline: clipStr(data.tagline, 240),
  logo: safeMediaUrl(data.logo) || '/logo-emblem.svg',
  npsn: clipStr(data.npsn, 30) || '20330310',
  accreditation: clipStr(data.accreditation, 40),
  establishedYear: clipStr(data.establishedYear, 16),
  address: clipStr(data.address, 300),
  phone: clipStr(data.phone, 40),
  altPhone: clipStr(data.altPhone, 40),
  whatsapp: clipStr(data.whatsapp, 40),
  email: clipStr(data.email, 120) || 'smkyapekgombong@gmail.com',
  website: clipStr(data.website, 200),
  instagram: clipStr(data.instagram, 200),
  instagramHandle: clipStr(data.instagramHandle, 80),
  vision: clipStr(data.vision, 600),
  missions: Array.isArray(data.missions)
    ? data.missions.slice(0, 15).map((m) => clipStr(m, 300))
    : [],
  stats: data.stats || {
    students: '1.450+',
    alumni: '18.200+',
    industryPartners: '65+',
    jobPlacementRate: '89.4%',
    teachers: '78',
  },
  updatedAt: nowIso(),
});

const toFirestoreHeadmaster = (data: HeadmasterProfile) => ({
  name: clipStr(data.name, 120) || 'Kepala Sekolah',
  title: clipStr(data.title, 120) || 'Kepala SMK YAPEK Gombong',
  nip: clipStr(data.nip, 60),
  avatar: safeMediaUrl(data.avatar),
  period: clipStr(data.period, 60),
  quote: clipStr(data.quote, 400),
  speechGreeting: clipStr(data.speechGreeting, 200),
  speechContent1: clipStr(data.speechContent1, 2000),
  speechContent2: clipStr(data.speechContent2, 2000),
  speechClosing: clipStr(data.speechClosing, 1000),
  updatedAt: nowIso(),
});

const toFirestoreNews = (item: NewsItem) => {
  const id = sanitizeId(item.id, 'news');
  return {
    id,
    title: clipStr(item.title, 220) || 'Berita Sekolah',
    category: ['Akademik', 'Prestasi', 'Kegiatan', 'PPDB', 'BKK'].includes(item.category)
      ? item.category
      : 'Kegiatan',
    date: clipStr(item.date, 60),
    image: safeMediaUrl(item.image),
    summary: clipStr(item.summary, 600) || clipStr(item.title, 200),
    content: clipStr(item.content, 15000) || clipStr(item.summary, 500),
    author: clipStr(item.author, 120) || 'Humas SMK YAPEK',
    views: Math.max(0, Number(item.views) || 0),
    tags: Array.isArray(item.tags) ? item.tags.slice(0, 20).map((t) => clipStr(t, 40)) : [],
    status: item.status === 'draft' ? 'draft' : 'published',
    isHeadline: Boolean(item.isHeadline),
    relatedArticleIds: Array.isArray(item.relatedArticleIds)
      ? item.relatedArticleIds.slice(0, 10).map((r) => sanitizeId(r, 'news'))
      : [],
    updatedAt: nowIso(),
  };
};

const toFirestorePPDBApplicant = (a: PPDBApplicant) => {
  const id = sanitizeId(a.id, 'YAGO');
  const cleanNisn = String(a.nisn || '').replace(/\D/g, '').slice(0, 20);
  return {
    id,
    nisn: cleanNisn.length >= 4 ? cleanNisn : '0000000000',
    fullName: clipStr(a.fullName, 140) || 'Calon Siswa',
    gender: a.gender === 'Perempuan' ? 'Perempuan' : 'Laki-laki',
    birthPlace: clipStr(a.birthPlace, 100),
    birthDate: clipStr(a.birthDate, 20),
    originSchool: clipStr(a.originSchool, 160) || '-',
    parentName: clipStr(a.parentName, 140),
    parentPhone: clipStr(a.parentPhone, 32),
    email: clipStr(a.email, 160),
    address: clipStr(a.address, 350),
    firstMajor: clipStr(a.firstMajor, 40) || 'TKJ',
    secondMajor: clipStr(a.secondMajor, 40),
    track:
      a.track === 'Prestasi' || a.track === 'Afirmasi / KIP' ? a.track : 'Reguler',
    avgReportScore: Math.max(0, Math.min(100, Number(a.avgReportScore) || 0)),
    status: a.status || 'Menunggu Verifikasi',
    notes: clipStr(a.notes, 500),
    verifiedBy: clipStr(a.verifiedBy, 120),
    verifiedAt: clipStr(a.verifiedAt, 64),
    registeredAt: clipStr(a.registeredAt, 64) || nowIso(),
  };
};

const toFirestorePPDBPublicStatus = (a: PPDBApplicant) => {
  const id = sanitizeId(a.id, 'YAGO');
  const cleanNisn = String(a.nisn || '').replace(/\D/g, '').slice(0, 20);
  return {
    id,
    nisn: cleanNisn,
    displayName: clipStr(a.fullName, 140) || 'Calon Siswa',
    firstMajor: clipStr(a.firstMajor, 40) || 'TKJ',
    track:
      a.track === 'Prestasi' || a.track === 'Afirmasi / KIP' ? a.track : 'Reguler',
    status: a.status || 'Menunggu Verifikasi',
    registeredAt: clipStr(a.registeredAt, 64) || nowIso(),
    updatedAt: nowIso(),
  };
};

const toFirestoreTestimonial = (t: AlumniTestimonial) => {
  const id = sanitizeId(t.id, 'testi');
  return {
    id,
    name: clipStr(t.name, 120) || 'Alumni',
    graduationYear: Math.max(1967, Math.min(2050, Number(t.graduationYear) || 2024)),
    major: clipStr(t.major, 60) || 'TKJ',
    role: clipStr(t.role, 120),
    company: clipStr(t.company, 140),
    avatar: safeMediaUrl(t.avatar),
    content: clipStr(t.content, 1200) || 'Sangat bermanfaat.',
    rating: Math.max(1, Math.min(5, Number(t.rating) || 5)),
    highlight: clipStr(t.highlight, 180),
    status:
      t.status === 'approved' || t.status === 'rejected' ? t.status : 'pending',
    submittedAt: clipStr(t.submittedAt, 64) || nowIso(),
    sharedAt: clipStr(t.sharedAt, 64),
  };
};

const toFirestoreGallery = (g: ActivityGalleryItem) => {
  const id = sanitizeId(g.id, 'gal');
  return {
    id,
    title: clipStr(g.title, 160) || 'Dokumentasi Kegiatan',
    activityType: [
      'Praktik Kejuruan',
      'Ekstrakurikuler',
      'Upacara & Apel',
      'Kunjungan Industri',
      'Lomba & Prestasi',
      'Sosial & Rohani',
    ].includes(g.activityType)
      ? g.activityType
      : 'Praktik Kejuruan',
    date: clipStr(g.date, 40) || new Date().toISOString().slice(0, 10),
    location: clipStr(g.location, 120),
    image: safeMediaUrl(g.image) || '/logo-emblem.svg',
    caption: clipStr(g.caption, 600) || clipStr(g.title, 160),
    photographer: clipStr(g.photographer, 100),
    featured: Boolean(g.featured),
  };
};

const toFirestoreStudent = (s: StudentRosterItem) => {
  const id = sanitizeId(s.id, 'std');
  const normPhone = s.parentPhone ? normalizeWaPhone(s.parentPhone) : '';
  return {
    id,
    nis: clipStr(s.nis, 40) || id,
    nisn: clipStr(s.nisn, 30),
    fullName: clipStr(s.fullName, 140) || 'Siswa',
    initials: clipStr(s.initials, 8),
    className: clipStr(s.className, 40) || 'X TKJ 1',
    majorCode: clipStr(s.majorCode, 20) || 'TKJ',
    academicYear: clipStr(s.academicYear, 20) || '2026/2027',
    homeroomTeacher: clipStr(s.homeroomTeacher, 120),
    parentName: clipStr(s.parentName, 120),
    parentPhone: isValidWaPhone62(normPhone) ? normPhone : '',
    faceEnrolled: Boolean(s.facePhotoUrl),
    faceEnrolledAt: clipStr(s.faceEnrolledAt, 64),
    facePhotoRef: safeMediaUrl(s.facePhotoUrl),
    status:
      s.status === 'Cuti' || s.status === 'Lulus' || s.status === 'Pindah'
        ? s.status
        : 'Aktif',
  };
};

const toFirestoreAttendance = (r: AttendanceRecord) => {
  const id = sanitizeId(r.id, 'att');
  const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(r.attendanceDate)
    ? r.attendanceDate
    : new Date().toISOString().slice(0, 10);
  const monthStr = /^\d{4}-\d{2}$/.test(r.attendanceMonth)
    ? r.attendanceMonth
    : dateStr.slice(0, 7);
  return {
    id,
    studentId: sanitizeId(r.studentId, 'std'),
    attendanceDate: dateStr,
    attendanceMonth: monthStr,
    checkInTime: clipStr(r.checkInTime, 16),
    status: ['Hadir', 'Terlambat', 'Sakit', 'Izin', 'Alpa'].includes(r.status)
      ? r.status
      : 'Hadir',
    attendanceMethod: ['Kamera AI', 'Manual', 'Surat Izin'].includes(r.attendanceMethod)
      ? r.attendanceMethod
      : 'Kamera AI',
    aiVerified: Boolean(r.aiVerified),
    aiConfidence:
      r.aiConfidence !== null && Number.isFinite(Number(r.aiConfidence))
        ? Math.max(0, Math.min(100, Number(r.aiConfidence)))
        : null,
    aiSummary: clipStr(r.aiSummary, 300),
    hasSnapshot: Boolean(r.snapshotDataUrl),
    location: clipStr(r.location, 140),
    notes: clipStr(r.notes, 300),
  };
};

const toFirestorePromotion = (p: StudentPromotionLog) => ({
  id: sanitizeId(p.id, 'promo'),
  studentId: sanitizeId(p.studentId, 'std'),
  nis: clipStr(p.nis, 40) || '-',
  studentName: clipStr(p.studentName, 140) || 'Siswa',
  fromClass: clipStr(p.fromClass, 40) || '-',
  toClass: clipStr(p.toClass, 40) || '-',
  fromAcademicYear: clipStr(p.fromAcademicYear, 20),
  toAcademicYear: clipStr(p.toAcademicYear, 20),
  actionType: ['Naik Kelas', 'Tinggal Kelas', 'Lulus', 'Pindah'].includes(p.actionType)
    ? p.actionType
    : 'Naik Kelas',
  notes: clipStr(p.notes, 300),
  processedBy: clipStr(p.promotedBy, 120),
  createdAt: clipStr(p.createdAt, 64) || nowIso(),
});

const toFirestoreWaSettings = (s: WaNotificationSettings) => ({
  enabled: Boolean(s.enabled),
  scheduleTime: clipStr(s.scheduleTime, 10) || '08:00',
  notifyPresent: Boolean(s.notifyPresent),
  notifyAbsent: Boolean(s.notifyAbsent),
  templatePresent: clipStr(s.templatePresent, 1000),
  templateAbsent: clipStr(s.templateAbsent, 1000),
  lastRunDate: clipStr(s.lastRunDate, 20),
  updatedAt: nowIso(),
});

const toFirestoreWaLog = (l: WaNotificationLog) => ({
  id: sanitizeId(l.id, 'wa'),
  studentId: clipStr(l.studentId, 128) || '-',
  nis: clipStr(l.nis, 40),
  studentName: clipStr(l.studentName, 140) || 'Siswa',
  className: clipStr(l.className, 40),
  parentPhone: clipStr(l.parentPhone, 24) || '-',
  notificationDate: clipStr(l.notificationDate, 20) || new Date().toISOString().slice(0, 10),
  scheduledTime: clipStr(l.scheduledTime, 30),
  attendanceStatus: clipStr(l.attendanceStatus, 40),
  messageBody: clipStr(l.messageBody, 1200),
  deliveryStatus: ['Terkirim', 'Simulasi', 'Antrean', 'Gagal'].includes(l.deliveryStatus)
    ? l.deliveryStatus
    : 'Simulasi',
  gatewayResponse: clipStr(l.gatewayResponse, 300),
  sentAt: clipStr(l.sentAt, 64) || nowIso(),
});

const toFirestoreAdminRecord = (u: AdminUser) => ({
  uid: sanitizeId(u.id, 'admin'),
  name: clipStr(u.name, 120) || 'Admin',
  email: clipStr(u.email, 160),
  role: u.role,
  department: clipStr(u.department, 120),
  phone: clipStr(u.phone, 32),
  avatar: safeMediaUrl(u.avatar),
  active: u.status !== 'inactive',
  permissions: Array.isArray(u.permissions) ? u.permissions.slice(0, 20) : [],
  lastLogin: clipStr(u.lastLogin, 64),
  createdAt: clipStr(u.createdAt, 64) || nowIso(),
  updatedAt: nowIso(),
});

// ===============================================================
// PUBLIC READS (Safe, bounded queries matching firestore.rules)
// ===============================================================
export async function fetchPublicPortalData(): Promise<{
  schoolInfo: SchoolIdentity | null;
  headmaster: HeadmasterProfile | null;
  newsList: NewsItem[] | null;
  testimonials: AlumniTestimonial[] | null;
  galleryItems: ActivityGalleryItem[] | null;
}> {
  try {
    const [schoolSnap, headSnap, newsSnap, testiSnap, galSnap] = await Promise.all([
      getDoc(doc(db, 'school_identity', 'main')),
      getDoc(doc(db, 'headmaster_profile', 'main')),
      getDocs(query(collection(db, 'news'), where('status', '==', 'published'), limit(50))),
      getDocs(
        query(
          collection(db, 'alumni_testimonials'),
          where('status', '==', 'approved'),
          limit(50)
        )
      ),
      getDocs(query(collection(db, 'activity_gallery'), limit(50))),
    ]);

    return {
      schoolInfo: schoolSnap.exists() ? (schoolSnap.data() as SchoolIdentity) : null,
      headmaster: headSnap.exists() ? (headSnap.data() as HeadmasterProfile) : null,
      newsList: newsSnap.empty
        ? null
        : newsSnap.docs.map((d) => ({ ...(d.data() as NewsItem), id: d.id })),
      testimonials: testiSnap.empty
        ? null
        : testiSnap.docs.map((d) => ({ ...(d.data() as AlumniTestimonial), id: d.id })),
      galleryItems: galSnap.empty
        ? null
        : galSnap.docs.map((d) => ({ ...(d.data() as ActivityGalleryItem), id: d.id })),
    };
  } catch (error) {
    console.warn('Public Firestore fetch warning:', error instanceof Error ? error.message : error);
    return {
      schoolInfo: null,
      headmaster: null,
      newsList: null,
      testimonials: null,
      galleryItems: null,
    };
  }
}

export async function fetchLiveFirestoreCollectionCounts(
  includeAdmin: boolean
): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};

  const safeCount = async (key: string, q: ReturnType<typeof query> | ReturnType<typeof collection>) => {
    try {
      const snap = await getCountFromServer(q);
      counts[key] = snap.data().count;
    } catch {
      // Leave omitted if permission denies or offline
    }
  };

  const tasks: Promise<void>[] = [
    safeCount('activity_gallery', collection(db, 'activity_gallery')),
  ];

  if (includeAdmin) {
    tasks.push(
      safeCount('news', collection(db, 'news')),
      safeCount('alumni_testimonials', collection(db, 'alumni_testimonials')),
      safeCount('ppdb_applicants', collection(db, 'ppdb_applicants')),
      safeCount('sia_students', collection(db, 'sia_students')),
      safeCount('sia_attendance', collection(db, 'sia_attendance')),
      safeCount('sia_promotions', collection(db, 'sia_promotions')),
      safeCount('wa_logs', collection(db, 'wa_logs')),
      safeCount('admins', collection(db, 'admins'))
    );
  } else {
    tasks.push(
      safeCount('news', query(collection(db, 'news'), where('status', '==', 'published'))),
      safeCount(
        'alumni_testimonials',
        query(collection(db, 'alumni_testimonials'), where('status', '==', 'approved'))
      )
    );
  }

  await Promise.all(tasks);
  return counts;
}

export async function lookupPPDBPublicStatus(rawId: string): Promise<{
  id: string;
  nisn: string;
  displayName: string;
  firstMajor: string;
  track: PPDBApplicant['track'];
  status: PPDBApplicant['status'];
  registeredAt: string;
} | null> {
  const cleanId = sanitizeId(rawId, '');
  if (!cleanId) return null;
  const path = `ppdb_status/${cleanId}`;
  try {
    const snap = await getDoc(doc(db, 'ppdb_status', cleanId));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      id: snap.id,
      nisn: String(d.nisn || ''),
      displayName: String(d.displayName || ''),
      firstMajor: String(d.firstMajor || ''),
      track: (d.track as PPDBApplicant['track']) || 'Reguler',
      status: (d.status as PPDBApplicant['status']) || 'Menunggu Verifikasi',
      registeredAt: String(d.registeredAt || ''),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

// ===============================================================
// PUBLIC SUBMISSIONS (PPDB, Testimonials, Attendance Check-In)
// ===============================================================
export async function submitPublicPPDB(applicant: PPDBApplicant): Promise<void> {
  const payload = toFirestorePPDBApplicant({
    ...applicant,
    status: 'Menunggu Verifikasi',
  });
  const statusPayload = toFirestorePPDBPublicStatus({
    ...applicant,
    id: payload.id,
    status: 'Menunggu Verifikasi',
  });

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'ppdb_applicants', payload.id), payload);
    batch.set(doc(db, 'ppdb_status', statusPayload.id), statusPayload);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `ppdb_applicants/${payload.id}`);
  }
}

export async function submitPublicTestimonial(t: AlumniTestimonial): Promise<void> {
  const payload = toFirestoreTestimonial({ ...t, status: 'pending' });
  try {
    await setDoc(doc(db, 'alumni_testimonials', payload.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `alumni_testimonials/${payload.id}`);
  }
}

export async function createAttendanceRecordInFirestore(record: AttendanceRecord): Promise<void> {
  const payload = toFirestoreAttendance(record);
  try {
    await setDoc(doc(db, 'sia_attendance', payload.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `sia_attendance/${payload.id}`);
  }
}

// ===============================================================
// ADMIN READS (Only called when Firebase Auth Admin is verified)
// ===============================================================
export async function fetchAdminCollections(): Promise<{
  applicants: PPDBApplicant[];
  allNews: NewsItem[];
  allTestimonials: AlumniTestimonial[];
  students: StudentRosterItem[];
  attendance: AttendanceRecord[];
  promotions: StudentPromotionLog[];
  waSettings: WaNotificationSettings | null;
  waLogs: WaNotificationLog[];
  admins: AdminUser[];
}> {
  const [
    ppdbSnap,
    newsSnap,
    testiSnap,
    stuSnap,
    attSnap,
    promoSnap,
    waSetSnap,
    waLogSnap,
    adminSnap,
  ] = await Promise.all([
    getDocs(query(collection(db, 'ppdb_applicants'), limit(200))),
    getDocs(query(collection(db, 'news'), limit(100))),
    getDocs(query(collection(db, 'alumni_testimonials'), limit(100))),
    getDocs(query(collection(db, 'sia_students'), limit(500))),
    getDocs(query(collection(db, 'sia_attendance'), limit(500))),
    getDocs(query(collection(db, 'sia_promotions'), limit(200))),
    getDoc(doc(db, 'wa_settings', 'main')),
    getDocs(query(collection(db, 'wa_logs'), limit(200))),
    getDocs(query(collection(db, 'admins'), limit(50))),
  ]);

  return {
    applicants: ppdbSnap.docs.map((d) => ({ ...(d.data() as PPDBApplicant), id: d.id })),
    allNews: newsSnap.docs.map((d) => ({ ...(d.data() as NewsItem), id: d.id })),
    allTestimonials: testiSnap.docs.map((d) => ({ ...(d.data() as AlumniTestimonial), id: d.id })),
    students: stuSnap.docs.map((d) => {
      const raw = d.data();
      return {
        id: d.id,
        nis: String(raw.nis || ''),
        nisn: String(raw.nisn || ''),
        fullName: String(raw.fullName || ''),
        initials: String(raw.initials || ''),
        className: String(raw.className || ''),
        majorCode: String(raw.majorCode || ''),
        academicYear: String(raw.academicYear || ''),
        homeroomTeacher: String(raw.homeroomTeacher || ''),
        parentName: String(raw.parentName || ''),
        parentPhone: String(raw.parentPhone || ''),
        facePhotoUrl: raw.facePhotoRef ? String(raw.facePhotoRef) : null,
        faceEnrolledAt: raw.faceEnrolledAt ? String(raw.faceEnrolledAt) : null,
        status: (raw.status as StudentRosterItem['status']) || 'Aktif',
      };
    }),
    attendance: attSnap.docs.map((d) => {
      const raw = d.data();
      return {
        id: d.id,
        studentId: String(raw.studentId || ''),
        attendanceDate: String(raw.attendanceDate || ''),
        attendanceMonth: String(raw.attendanceMonth || ''),
        checkInTime: raw.checkInTime ? String(raw.checkInTime) : null,
        status: (raw.status as AttendanceRecord['status']) || 'Hadir',
        attendanceMethod: (raw.attendanceMethod as AttendanceRecord['attendanceMethod']) || 'Manual',
        aiVerified: Boolean(raw.aiVerified),
        aiConfidence: raw.aiConfidence !== null && raw.aiConfidence !== undefined ? Number(raw.aiConfidence) : null,
        aiSummary: raw.aiSummary ? String(raw.aiSummary) : null,
        snapshotDataUrl: null,
        location: String(raw.location || ''),
        notes: String(raw.notes || ''),
      };
    }),
    promotions: promoSnap.docs.map((d) => {
      const raw = d.data();
      return {
        ...(raw as StudentPromotionLog),
        id: d.id,
        promotedBy: String(raw.processedBy || raw.promotedBy || ''),
      };
    }),
    waSettings: waSetSnap.exists() ? (waSetSnap.data() as WaNotificationSettings) : null,
    waLogs: waLogSnap.docs.map((d) => ({ ...(d.data() as WaNotificationLog), id: d.id })),
    admins: adminSnap.docs.map((d) => {
      const raw = d.data();
      return {
        id: d.id,
        name: String(raw.name || ''),
        email: String(raw.email || ''),
        role: raw.role,
        department: raw.department ? String(raw.department) : undefined,
        phone: raw.phone ? String(raw.phone) : undefined,
        avatar: String(raw.avatar || ''),
        status: raw.active === false ? 'inactive' : 'active',
        permissions: Array.isArray(raw.permissions) ? raw.permissions : [],
        lastLogin: raw.lastLogin ? String(raw.lastLogin) : undefined,
        createdAt: raw.createdAt ? String(raw.createdAt) : undefined,
      };
    }),
  };
}

// ===============================================================
// ADMIN WRITES (Direct Sync to Cloud Firestore)
// ===============================================================
export async function saveSchoolIdentityToFirestore(data: SchoolIdentity): Promise<void> {
  try {
    await setDoc(doc(db, 'school_identity', 'main'), toFirestoreSchoolIdentity(data));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'school_identity/main');
  }
}

export async function saveHeadmasterToFirestore(data: HeadmasterProfile): Promise<void> {
  try {
    await setDoc(doc(db, 'headmaster_profile', 'main'), toFirestoreHeadmaster(data));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'headmaster_profile/main');
  }
}

export async function syncCollectionByDiff<T extends { id: string }>(
  collectionName: string,
  prevItems: T[],
  nextItems: T[],
  transform: (item: T) => Record<string, unknown>
): Promise<void> {
  try {
    const prevMap = new Map(prevItems.map((i) => [sanitizeId(i.id), i]));
    const nextMap = new Map(nextItems.map((i) => [sanitizeId(i.id), i]));
    const batch = writeBatch(db);
    let ops = 0;

    for (const [id, item] of nextMap.entries()) {
      const prev = prevMap.get(id);
      if (!prev || JSON.stringify(prev) !== JSON.stringify(item)) {
        const payload = transform(item);
        batch.set(doc(db, collectionName, id), payload);
        ops++;
        if (ops >= 400) break;
      }
    }

    for (const id of prevMap.keys()) {
      if (!nextMap.has(id)) {
        batch.delete(doc(db, collectionName, id));
        ops++;
        if (ops >= 450) break;
      }
    }

    if (ops > 0) await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, collectionName);
  }
}

export async function syncNewsToFirestore(prev: NewsItem[], next: NewsItem[]) {
  return syncCollectionByDiff('news', prev, next, toFirestoreNews);
}

export async function syncTestimonialsToFirestore(
  prev: AlumniTestimonial[],
  next: AlumniTestimonial[]
) {
  return syncCollectionByDiff('alumni_testimonials', prev, next, toFirestoreTestimonial);
}

export async function syncGalleryToFirestore(
  prev: ActivityGalleryItem[],
  next: ActivityGalleryItem[]
) {
  return syncCollectionByDiff('activity_gallery', prev, next, toFirestoreGallery);
}

export async function syncApplicantsToFirestore(
  prev: PPDBApplicant[],
  next: PPDBApplicant[]
) {
  try {
    const prevMap = new Map(prev.map((i) => [sanitizeId(i.id, 'YAGO'), i]));
    const nextMap = new Map(next.map((i) => [sanitizeId(i.id, 'YAGO'), i]));
    const batch = writeBatch(db);
    let ops = 0;

    for (const [id, item] of nextMap.entries()) {
      const p = prevMap.get(id);
      if (!p || JSON.stringify(p) !== JSON.stringify(item)) {
        batch.set(doc(db, 'ppdb_applicants', id), toFirestorePPDBApplicant(item));
        batch.set(doc(db, 'ppdb_status', id), toFirestorePPDBPublicStatus(item));
        ops += 2;
        if (ops >= 400) break;
      }
    }

    for (const id of prevMap.keys()) {
      if (!nextMap.has(id)) {
        batch.delete(doc(db, 'ppdb_applicants', id));
        batch.delete(doc(db, 'ppdb_status', id));
        ops += 2;
        if (ops >= 450) break;
      }
    }

    if (ops > 0) await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'ppdb_applicants');
  }
}

export async function syncStudentsToFirestore(
  prev: StudentRosterItem[],
  next: StudentRosterItem[]
) {
  return syncCollectionByDiff('sia_students', prev, next, toFirestoreStudent);
}

export async function syncAttendanceToFirestore(
  prev: AttendanceRecord[],
  next: AttendanceRecord[]
) {
  return syncCollectionByDiff('sia_attendance', prev, next, toFirestoreAttendance);
}

export async function syncPromotionsToFirestore(
  prev: StudentPromotionLog[],
  next: StudentPromotionLog[]
) {
  return syncCollectionByDiff('sia_promotions', prev, next, toFirestorePromotion);
}

export async function saveWaSettingsToFirestore(settings: WaNotificationSettings): Promise<void> {
  try {
    await setDoc(doc(db, 'wa_settings', 'main'), toFirestoreWaSettings(settings));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'wa_settings/main');
  }
}

export async function saveWaLogsToFirestore(logs: WaNotificationLog[]): Promise<void> {
  try {
    const batch = writeBatch(db);
    logs.slice(0, 100).forEach((l) => {
      const payload = toFirestoreWaLog(l);
      batch.set(doc(db, 'wa_logs', payload.id), payload);
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'wa_logs');
  }
}

export async function saveSecurityChecklistToFirestore(
  items: Array<{ id: string; label: string; done: boolean }>
): Promise<void> {
  try {
    await setDoc(doc(db, 'security_checklists', 'main'), {
      items: items.slice(0, 50),
      updatedAt: nowIso(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'security_checklists/main');
  }
}

export async function syncAdminsToFirestore(prev: AdminUser[], next: AdminUser[]) {
  try {
    const prevMap = new Map(prev.map((i) => [sanitizeId(i.id, 'admin'), i]));
    const nextMap = new Map(next.map((i) => [sanitizeId(i.id, 'admin'), i]));
    const batch = writeBatch(db);
    let ops = 0;

    for (const [id, u] of nextMap.entries()) {
      const p = prevMap.get(id);
      if (!p || JSON.stringify(p) !== JSON.stringify(u)) {
        batch.set(doc(db, 'admins', id), toFirestoreAdminRecord(u));
        ops++;
      }
    }

    for (const id of prevMap.keys()) {
      if (!nextMap.has(id)) {
        batch.delete(doc(db, 'admins', id));
        ops++;
      }
    }

    if (ops > 0) await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'admins');
  }
}

export async function ensureSuperAdminFirestoreProfile(profile: AdminUser): Promise<void> {
  const uid = sanitizeId(profile.id, 'admin');
  const ref = doc(db, 'admins', uid);
  const fullPayload = toFirestoreAdminRecord({
    ...profile,
    id: uid,
    status: 'active',
  });
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, fullPayload);
    } else {
      await updateDoc(ref, {
        name: fullPayload.name,
        email: fullPayload.email,
        role: fullPayload.role,
        department: fullPayload.department,
        phone: fullPayload.phone,
        avatar: fullPayload.avatar,
        active: true,
        permissions: fullPayload.permissions,
        lastLogin: fullPayload.lastLogin,
        updatedAt: fullPayload.updatedAt,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `admins/${uid}`);
  }
}

export async function recordAuthAuditLogToFirestore(entry: {
  id: string;
  email: string;
  event: string;
  detail: string;
  timestamp: string;
}): Promise<void> {
  try {
    const id = sanitizeId(entry.id, 'authlog');
    await setDoc(doc(db, 'auth_audit_logs', id), {
      id,
      email: clipStr(entry.email, 160),
      event: clipStr(entry.event, 40),
      detail: clipStr(entry.detail, 300),
      timestamp: clipStr(entry.timestamp, 64),
    });
  } catch {
    // Non-blocking audit log write
  }
}

export async function deleteDocByPath(collectionName: string, docId: string): Promise<void> {
  const cleanId = sanitizeId(docId);
  try {
    await deleteDoc(doc(db, collectionName, cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${collectionName}/${cleanId}`);
  }
}

// ===============================================================
// EXPLICIT ONE-CLICK SEEDING (User-Triggered Only — Quota Safe!)
// ===============================================================
export async function seedPortalDataToFirestore(bundle: {
  schoolInfo: SchoolIdentity;
  headmaster: HeadmasterProfile;
  newsList: NewsItem[];
  applicants: PPDBApplicant[];
  testimonials: AlumniTestimonial[];
  galleryItems: ActivityGalleryItem[];
  students: StudentRosterItem[];
  attendance: AttendanceRecord[];
  waSettings: WaNotificationSettings;
}): Promise<number> {
  try {
    const batch = writeBatch(db);
    let count = 0;

    batch.set(doc(db, 'school_identity', 'main'), toFirestoreSchoolIdentity(bundle.schoolInfo));
    count++;

    batch.set(doc(db, 'headmaster_profile', 'main'), toFirestoreHeadmaster(bundle.headmaster));
    count++;

    bundle.newsList.slice(0, 10).forEach((n) => {
      const p = toFirestoreNews(n);
      batch.set(doc(db, 'news', p.id), p);
      count++;
    });

    bundle.applicants.slice(0, 10).forEach((a) => {
      const p = toFirestorePPDBApplicant(a);
      batch.set(doc(db, 'ppdb_applicants', p.id), p);
      batch.set(doc(db, 'ppdb_status', p.id), toFirestorePPDBPublicStatus(a));
      count += 2;
    });

    bundle.testimonials.slice(0, 10).forEach((t) => {
      const p = toFirestoreTestimonial(t);
      batch.set(doc(db, 'alumni_testimonials', p.id), p);
      count++;
    });

    bundle.galleryItems.slice(0, 10).forEach((g) => {
      const p = toFirestoreGallery(g);
      batch.set(doc(db, 'activity_gallery', p.id), p);
      count++;
    });

    bundle.students.slice(0, 10).forEach((s) => {
      const p = toFirestoreStudent(s);
      batch.set(doc(db, 'sia_students', p.id), p);
      count++;
    });

    bundle.attendance.slice(0, 10).forEach((r) => {
      const p = toFirestoreAttendance(r);
      batch.set(doc(db, 'sia_attendance', p.id), p);
      count++;
    });

    batch.set(doc(db, 'wa_settings', 'main'), toFirestoreWaSettings(bundle.waSettings));
    count++;

    await batch.commit();
    return count;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch_seed');
  }
}
