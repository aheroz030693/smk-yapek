import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  BOOTSTRAP_SUPER_ADMIN_EMAIL,
  formatFirebaseAuthError,
  testFirestoreConnection,
} from '../firebase';
import { ensureSuperAdminFirestoreProfile } from '../services/firebaseService';
import { AdminUser } from '../types';
import { DEFAULT_ROLE_PERMISSIONS } from '../data/schoolData';

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

interface FirebaseContextValue {
  firebaseUser: User | null;
  authReady: boolean;
  isFirestoreAdmin: boolean;
  firestoreConnected: boolean;
  firestoreMessage: string;
  syncStatus: SyncStatus;
  syncDetail: string | null;
  lastSyncAt: string | null;
  setSyncState: (status: SyncStatus, detail?: string | null) => void;
  recheckConnection: () => Promise<{ connected: boolean; offline: boolean; message: string }>;
  serverAdminToken: string | null;
  setServerAdminToken: (token: string | null) => void;
  signInWithGoogleAdmin: () => Promise<AdminUser>;
  signOutFirebase: () => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

const formatNowWib = () =>
  new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date()) + ' WIB';

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isFirestoreAdmin, setIsFirestoreAdmin] = useState(false);
  const [firestoreConnected, setFirestoreConnected] = useState(false);
  const [firestoreMessage, setFirestoreMessage] = useState('Memeriksa koneksi Cloud Firestore...');
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [syncDetail, setSyncDetail] = useState<string | null>(null);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  // Held strictly in React memory (never persisted in localStorage)
  const [serverAdminToken, setServerAdminToken] = useState<string | null>(null);

  const setSyncState = React.useCallback((status: SyncStatus, detail: string | null = null) => {
    setSyncStatus(status);
    setSyncDetail(detail);
    if (status === 'synced') {
      setLastSyncAt(formatNowWib());
    }
  }, []);

  const recheckConnection = React.useCallback(async () => {
    const res = await testFirestoreConnection();
    setFirestoreConnected(res.connected);
    setFirestoreMessage(res.message);
    return res;
  }, []);

  useEffect(() => {
    void recheckConnection();
  }, [recheckConnection]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user && user.emailVerified) {
        if (user.email?.toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL.toLowerCase()) {
          setIsFirestoreAdmin(true);
        } else {
          try {
            const adminSnap = await getDoc(doc(db, 'admins', user.uid));
            setIsFirestoreAdmin(adminSnap.exists() && adminSnap.data()?.active === true);
          } catch {
            setIsFirestoreAdmin(false);
          }
        }
      } else {
        setIsFirestoreAdmin(false);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const signInWithGoogleAdmin = async (): Promise<AdminUser> => {
    let cred;
    try {
      cred = await signInWithPopup(auth, googleProvider);
    } catch (err) {
      throw new Error(formatFirebaseAuthError(err));
    }
    const user = cred.user;
    if (!user.email || !user.emailVerified) {
      await signOut(auth);
      throw new Error('Akun Google Anda belum terverifikasi emailnya.');
    }

    const nowLabel =
      new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date()) + ' WIB';

    const isBootstrap =
      user.email.toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL.toLowerCase();

    if (isBootstrap) {
      const superProfile: AdminUser = {
        id: user.uid,
        name: user.displayName || 'Super Admin SMK YAPEK',
        email: user.email,
        role: 'Super Admin CMS',
        avatar: user.photoURL || '/logo-emblem.svg',
        department: 'Pimpinan & Super Admin Firebase',
        status: 'active',
        permissions: DEFAULT_ROLE_PERMISSIONS['Super Admin CMS'],
        lastLogin: nowLabel,
      };
      setIsFirestoreAdmin(true);
      try {
        await ensureSuperAdminFirestoreProfile(superProfile);
      } catch {
        // Super Admin email rule already grants full Firestore read/write access
      }
      return superProfile;
    }

    const adminSnap = await getDoc(doc(db, 'admins', user.uid));
    if (!adminSnap.exists() || adminSnap.data()?.active !== true) {
      await signOut(auth);
      throw new Error(
        `Akun Google (${user.email}) belum terdaftar sebagai administrator aktif di Firestore. Gunakan ${BOOTSTRAP_SUPER_ADMIN_EMAIL} atau daftarkan akun ini terlebih dahulu.`
      );
    }

    const data = adminSnap.data();
    setIsFirestoreAdmin(true);
    return {
      id: user.uid,
      name: String(data.name || user.displayName || 'Admin'),
      email: user.email,
      role: data.role || 'Admin Humas & Redaksi',
      avatar: String(data.avatar || user.photoURL || '/logo-emblem.svg'),
      department: data.department ? String(data.department) : undefined,
      phone: data.phone ? String(data.phone) : undefined,
      status: 'active',
      permissions: Array.isArray(data.permissions)
        ? data.permissions
        : DEFAULT_ROLE_PERMISSIONS['Admin Humas & Redaksi'],
      lastLogin: nowLabel,
    };
  };

  const signOutFirebase = async () => {
    setServerAdminToken(null);
    setIsFirestoreAdmin(false);
    await signOut(auth);
  };

  return (
    <FirebaseContext.Provider
      value={{
        firebaseUser,
        authReady,
        isFirestoreAdmin,
        firestoreConnected,
        firestoreMessage,
        syncStatus,
        syncDetail,
        lastSyncAt,
        setSyncState,
        recheckConnection,
        serverAdminToken,
        setServerAdminToken,
        signInWithGoogleAdmin,
        signOutFirebase,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
};

export function useFirebase(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebase harus digunakan di dalam FirebaseProvider.');
  }
  return ctx;
}
