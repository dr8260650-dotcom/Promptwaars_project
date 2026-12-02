import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
  type ConnectionStatus,
} from '../lib/firebase';
import { useTheme } from './ThemeContext';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  connectionStatus: ConnectionStatus | null;
  refreshConnection: () => Promise<ConnectionStatus>;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshUserSession: () => Promise<boolean>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function friendlyAuthError(error: unknown): string {
  const code = (error as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please check your credentials and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters long.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completing.';
    case 'auth/popup-blocked':
      return 'Popup was blocked by your browser. Please allow popups for this site.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method). You can enable it there or use Continue with Google immediately.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few moments before trying again.';
    default:
      return error instanceof Error ? error.message : 'Authentication failed. Please try again.';
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus | null>(null);
  const { theme } = useTheme();
  const themeRef = React.useRef(theme);
  themeRef.current = theme;
  const inFlightEnsureRef = React.useRef<Map<string, Promise<void>>>(new Map());

  const refreshConnection = useCallback(async () => {
    const status = await testFirestoreConnection();
    setConnectionStatus(status);
    return status;
  }, []);

  useEffect(() => {
    void refreshConnection();
  }, [refreshConnection]);

  const ensureUserRecords = useCallback(async (firebaseUser: User) => {
    if (!firebaseUser.emailVerified) return;

    const uid = firebaseUser.uid;
    const existingPromise = inFlightEnsureRef.current.get(uid);
    if (existingPromise) {
      return existingPromise;
    }

    const task = (async () => {
      const userPath = `users/${uid}`;
      const userRef = doc(db, 'users', uid);
      const rawName = firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Student';
      const displayName = (rawName.trim() || 'Student').slice(0, 120);
      const email = (firebaseUser.email?.trim() || 'student@example.com').slice(0, 254);
      const photoURL = (firebaseUser.photoURL || '').slice(0, 500);

      try {
        const existingUser = await getDoc(userRef);
        if (!existingUser.exists()) {
          await setDoc(userRef, {
            uid,
            email,
            displayName,
            photoURL,
            themePreference: themeRef.current,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(userRef, {
            displayName,
            photoURL,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, userPath);
      }

      const profilePath = `profiles/${uid}`;
      const profileRef = doc(db, 'profiles', uid);
      try {
        const existingProfile = await getDoc(profileRef);
        if (!existingProfile.exists()) {
          await setDoc(profileRef, {
            userId: uid,
            fullName: displayName,
            headline: 'Computer Science Student & Aspiring Engineer',
            university: '',
            degree: 'B.S. / B.Tech in Computer Science',
            graduationYear: '2027',
            location: 'Remote / Flexible',
            bio: '',
            skills: ['TypeScript', 'React', 'Python', 'SQL'],
            interests: ['Full-Stack Engineering', 'Applied AI'],
            targetRoles: ['Software Engineering Intern', 'Full-Stack AI Engineer'],
            careerReadinessScore: 52,
            githubUrl: '',
            linkedinUrl: '',
            portfolioPublic: true,
            updatedAt: serverTimestamp(),
          });
        }

        const publicRef = doc(db, 'publicPortfolios', uid);
        const existingPublic = await getDoc(publicRef);
        if (!existingPublic.exists()) {
          await setDoc(publicRef, {
            userId: uid,
            fullName: displayName,
            headline: 'Computer Science Student & Aspiring Engineer',
            university: '',
            degree: 'B.S. / B.Tech in Computer Science',
            graduationYear: '2027',
            bio: '',
            skills: ['TypeScript', 'React', 'Python', 'SQL'],
            githubUrl: '',
            linkedinUrl: '',
            isPublic: true,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, profilePath);
      }
    })();

    inFlightEnsureRef.current.set(uid, task);
    try {
      await task;
    } finally {
      inFlightEnsureRef.current.delete(uid);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser && nextUser.emailVerified) {
        try {
          await ensureUserRecords(nextUser);
        } catch (err) {
          console.error('Error initializing user records:', err);
        }
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [ensureUserRecords]);

  const signInWithGoogle = async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user.emailVerified) {
        await ensureUserRecords(cred.user);
      }
    } catch (error) {
      throw new Error(friendlyAuthError(error));
    }
  };

  const signInWithEmail = async (email: string, password: string) => {
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      if (cred.user.emailVerified) {
        await ensureUserRecords(cred.user);
      }
    } catch (error) {
      throw new Error(friendlyAuthError(error));
    }
  };

  const signUpWithEmail = async (name: string, email: string, password: string) => {
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: name.trim().slice(0, 120) });
      await sendEmailVerification(cred.user);
      setUser({ ...cred.user });
    } catch (error) {
      throw new Error(friendlyAuthError(error));
    }
  };

  const resetPassword = async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (error) {
      throw new Error(friendlyAuthError(error));
    }
  };

  const resendVerificationEmail = async () => {
    if (!auth.currentUser) throw new Error('No active user session.');
    try {
      await sendEmailVerification(auth.currentUser);
    } catch (error) {
      throw new Error(friendlyAuthError(error));
    }
  };

  const refreshUserSession = async () => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    const refreshed = auth.currentUser;
    setUser(refreshed ? ({ ...refreshed } as User) : null);
    if (refreshed?.emailVerified) {
      await ensureUserRecords(refreshed);
      return true;
    }
    return false;
  };

  const logout = async () => {
    await signOut(auth);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        connectionStatus,
        refreshConnection,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        resetPassword,
        resendVerificationEmail,
        refreshUserSession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
