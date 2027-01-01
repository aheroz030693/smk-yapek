import { initializeApp, getApps } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import defaultFirebaseConfig from '../firebase-applet-config.json';

const readEnv = (value: string | undefined, fallback: string): string => {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  return trimmed.length > 0 ? trimmed : fallback;
};

const firebaseConfig = {
  apiKey: readEnv(import.meta.env.VITE_FIREBASE_API_KEY, defaultFirebaseConfig.apiKey),
  authDomain: readEnv(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN, defaultFirebaseConfig.authDomain),
  projectId: readEnv(import.meta.env.VITE_FIREBASE_PROJECT_ID, defaultFirebaseConfig.projectId),
  storageBucket: readEnv(
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    defaultFirebaseConfig.storageBucket
  ),
  messagingSenderId: readEnv(
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    defaultFirebaseConfig.messagingSenderId
  ),
  appId: readEnv(import.meta.env.VITE_FIREBASE_APP_ID, defaultFirebaseConfig.appId),
};

const firestoreDatabaseId = readEnv(
  import.meta.env.VITE_FIREBASE_DATABASE_ID,
  defaultFirebaseConfig.firestoreDatabaseId
);

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

export const db = getFirestore(app, firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_DATABASE_ID = firestoreDatabaseId;
export const BOOTSTRAP_SUPER_ADMIN_EMAIL = 'junimistikos@gmail.com';

googleProvider.setCustomParameters({
  prompt: 'select_account',
  login_hint: BOOTSTRAP_SUPER_ADMIN_EMAIL,
});

export function formatFirebaseAuthError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';

  if (code === 'auth/popup-blocked' || raw.includes('auth/popup-blocked')) {
    return 'Popup login Google diblokir oleh browser. Izinkan popup untuk situs ini lalu klik tombol Google Admin lagi.';
  }
  if (code === 'auth/unauthorized-domain' || raw.includes('auth/unauthorized-domain')) {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'domain aplikasi';
    return `Domain "${host}" belum terdaftar di Authorized Domains Firebase Auth (proyek ${FIREBASE_PROJECT_ID}). Tambahkan domain tersebut di Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  if (code === 'auth/operation-not-allowed' || raw.includes('auth/operation-not-allowed')) {
    return `Metode login Google belum diaktifkan pada proyek Firebase ${FIREBASE_PROJECT_ID}. Aktifkan Google Sign-In di Firebase Console → Authentication → Sign-in method.`;
  }
  if (code === 'auth/network-request-failed' || raw.includes('auth/network-request-failed')) {
    return 'Koneksi jaringan ke server Firebase Auth terputus. Periksa koneksi internet Anda lalu coba lagi.';
  }
  return raw || 'Gagal menghubungkan akun Google Admin.';
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<{
  connected: boolean;
  offline: boolean;
  message: string;
}> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return {
      connected: true,
      offline: false,
      message: 'Terhubung ke Cloud Firestore.',
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.toLowerCase().includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return {
        connected: false,
        offline: true,
        message: 'Klien sedang offline atau konfigurasi Firebase belum tepat.',
      };
    }
    return {
      connected: true,
      offline: false,
      message: 'Koneksi ke server Firestore aktif.',
    };
  }
}
