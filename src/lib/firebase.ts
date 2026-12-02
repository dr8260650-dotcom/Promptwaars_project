import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  type Firestore,
} from 'firebase/firestore';
import appletConfig from '../../firebase-applet-config.json';

const envConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || appletConfig.apiKey,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || appletConfig.authDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || appletConfig.projectId,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || appletConfig.storageBucket,
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || appletConfig.messagingSenderId,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || appletConfig.appId,
  firestoreDatabaseId:
    import.meta.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID || appletConfig.firestoreDatabaseId,
};

export const firebaseConfig = envConfig;

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

function createFirestoreInstance(): Firestore {
  const databaseId = firebaseConfig.firestoreDatabaseId || undefined;
  try {
    return initializeFirestore(
      app,
      { experimentalForceLongPolling: true },
      databaseId,
    );
  } catch {
    return databaseId ? getFirestore(app, databaseId) : getFirestore(app);
  }
}

export const db = createFirestoreInstance();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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
  path: string | null,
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
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export interface ConnectionStatus {
  connected: boolean;
  latencyMs: number;
  projectId: string;
  databaseId: string;
  checkedAt: string;
  error?: string;
}

let inFlightConnectionTest: Promise<ConnectionStatus> | null = null;

function isTransientOfflineError(error: unknown): boolean {
  const code = (error as { code?: string })?.code ?? '';
  const message = error instanceof Error ? error.message : String(error);
  return (
    code === 'unavailable' ||
    message.includes('the client is offline') ||
    message.includes('unavailable')
  );
}

async function runFirestoreConnectionCheck(): Promise<ConnectionStatus> {
  const start = performance.now();
  const maxAttempts = 2;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await getDocFromServer(doc(db, 'test', 'connection'));
      return {
        connected: true,
        latencyMs: Math.round(performance.now() - start),
        projectId: firebaseConfig.projectId,
        databaseId: firebaseConfig.firestoreDatabaseId || '(default)',
        checkedAt: new Date().toISOString(),
      };
    } catch (error) {
      if (attempt < maxAttempts && isTransientOfflineError(error)) {
        await new Promise((resolve) => setTimeout(resolve, 900));
        continue;
      }
      const message = error instanceof Error ? error.message : String(error);
      if (message.includes('the client is offline')) {
        console.error('Please check your Firebase configuration.');
      }
      return {
        connected: false,
        latencyMs: Math.round(performance.now() - start),
        projectId: firebaseConfig.projectId,
        databaseId: firebaseConfig.firestoreDatabaseId || '(default)',
        checkedAt: new Date().toISOString(),
        error: message,
      };
    }
  }

  return {
    connected: false,
    latencyMs: Math.round(performance.now() - start),
    projectId: firebaseConfig.projectId,
    databaseId: firebaseConfig.firestoreDatabaseId || '(default)',
    checkedAt: new Date().toISOString(),
    error: 'Connection check did not complete.',
  };
}

export async function testFirestoreConnection(): Promise<ConnectionStatus> {
  if (inFlightConnectionTest) {
    return inFlightConnectionTest;
  }
  inFlightConnectionTest = runFirestoreConnectionCheck().finally(() => {
    inFlightConnectionTest = null;
  });
  return inFlightConnectionTest;
}

// Run startup connection verification
void testFirestoreConnection();

/**
 * Validates external URLs so only http(s) and root-relative paths are rendered in href/src.
 */
export function safeUrl(rawUrl?: string | null): string {
  if (!rawUrl) return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}
