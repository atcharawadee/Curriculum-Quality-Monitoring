import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isFirebaseConfigured,
} from '../lib/firebase';
import { validateAndResolveUserProfile } from '../lib/rbac';
import type {
  AuthGateStatus,
  ResolvedUserScope,
  UserProfile,
} from '../types/auth';

export interface AuthContextValue {
  status: AuthGateStatus;
  firebaseUser: User | null;
  profile: UserProfile | null;
  scope: ResolvedUserScope | null;
  authErrorMessage: string | null;
  isSigningIn: boolean;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapFirebaseAuthErrorToThai(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'ปิดหน้าต่างเข้าสู่ระบบก่อนดำเนินการเสร็จสิ้น กรุณาลองใหม่อีกครั้ง';
    case 'auth/popup-blocked':
      return 'เบราว์เซอร์บล็อกหน้าต่างป๊อปอัป กรุณาอนุญาตป๊อปอัปสำหรับเว็บไซต์นี้แล้วลองใหม่';
    case 'auth/cancelled-popup-request':
      return 'คำขอเข้าสู่ระบบถูกยกเลิก กรุณาลองใหม่อีกครั้ง';
    case 'auth/unauthorized-domain':
      return 'โดเมนนี้ยังไม่ได้เพิ่มใน Authorized Domains ของ Firebase Authentication กรุณาติดต่อผู้ดูแลระบบ';
    case 'auth/network-request-failed':
      return 'ไม่สามารถเชื่อมต่อเครือข่ายได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่อีกครั้ง';
    case 'auth/operation-not-allowed':
      return 'ยังไม่ได้เปิดใช้งาน Google Sign-In ใน Firebase Authentication กรุณาติดต่อผู้ดูแลระบบ';
    default:
      return 'ไม่สามารถดำเนินการได้ กรุณาลองใหม่อีกครั้ง';
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthGateStatus>(
    isFirebaseConfigured ? 'loading' : 'configurationError'
  );
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [scope, setScope] = useState<ResolvedUserScope | null>(null);
  const [authErrorMessage, setAuthErrorMessage] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const loadAndAuthorizeProfile = useCallback(async (user: User) => {
    if (!db) {
      setStatus('configurationError');
      return;
    }

    setStatus('authenticatedPendingProfile');
    setAuthErrorMessage(null);

    const profilePath = `users/${user.uid}`;
    try {
      const snap = await getDoc(doc(db, 'users', user.uid));

      if (!snap.exists()) {
        setProfile(null);
        setScope(null);
        setStatus('notAllowlisted');
        return;
      }

      const rawData = snap.data() as Record<string, unknown>;
      const validation = validateAndResolveUserProfile(user.uid, rawData);

      if (validation.status === 'authorized' && validation.profile && validation.scope) {
        setProfile(validation.profile);
        setScope(validation.scope);
        setStatus('authorized');
      } else if (validation.status === 'inactive') {
        setProfile(null);
        setScope(null);
        setStatus('inactive');
      } else {
        setProfile(null);
        setScope(null);
        setStatus('invalidRoleOrScope');
      }
    } catch (error) {
      setProfile(null);
      setScope(null);

      try {
        handleFirestoreError(error, OperationType.GET, profilePath);
      } catch {
        // Structured diagnostic logged to console without exposing sensitive details to UI
      }

      const errCode =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';

      if (errCode === 'permission-denied') {
        setStatus('notAllowlisted');
      } else if (errCode === 'unavailable' || errCode === 'failed-precondition') {
        setStatus('configurationError');
      } else {
        setAuthErrorMessage('ไม่สามารถตรวจสอบข้อมูลสิทธิ์ได้ กรุณาลองใหม่อีกครั้ง');
        setStatus('invalidRoleOrScope');
      }
    }
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setStatus('configurationError');
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);

      if (!user) {
        setProfile(null);
        setScope(null);
        setStatus('signedOut');
        return;
      }

      void loadAndAuthorizeProfile(user);
    });

    return () => unsubscribe();
  }, [loadAndAuthorizeProfile]);

  const signInWithGoogle = useCallback(async () => {
    if (!isFirebaseConfigured || !auth) {
      setStatus('configurationError');
      return;
    }

    setIsSigningIn(true);
    setAuthErrorMessage(null);
    try {
      await signInWithPopup(auth, googleProvider);
      // onAuthStateChanged will immediately trigger profile verification
    } catch (error) {
      setAuthErrorMessage(mapFirebaseAuthErrorToThai(error));
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    if (!auth) return;
    setAuthErrorMessage(null);
    try {
      await signOut(auth);
      setProfile(null);
      setScope(null);
      setStatus('signedOut');
      if (typeof window !== 'undefined') {
        const cleanUrl = window.location.pathname;
        window.history.replaceState(null, '', cleanUrl);
      }
    } catch {
      setAuthErrorMessage('ไม่สามารถดำเนินการออกจากระบบได้ กรุณาลองใหม่อีกครั้ง');
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!auth?.currentUser) {
      setStatus('signedOut');
      return;
    }
    await loadAndAuthorizeProfile(auth.currentUser);
  }, [loadAndAuthorizeProfile]);

  return (
    <AuthContext.Provider
      value={{
        status,
        firebaseUser,
        profile,
        scope,
        authErrorMessage,
        isSigningIn,
        signInWithGoogle,
        signOutUser,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
