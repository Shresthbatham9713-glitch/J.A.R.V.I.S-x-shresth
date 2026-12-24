import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  onAuthStateChanged,
  signOut,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

// Single shared Firebase app instance
const app = initializeApp(firebaseConfig);

// CRITICAL: Always bind to the provisioned Firestore database ID
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

// Official minimal read-only Gmail scope (requested ONLY when user explicitly connects Gmail inside Red Protocol)
export const GMAIL_READONLY_SCOPE = 'https://www.googleapis.com/auth/gmail.readonly';

// In-memory-only OAuth access token for Gmail (NEVER persisted in localStorage, sessionStorage, or Firebase)
let cachedGmailAccessToken: string | null = null;
let cachedGmailAccountEmail: string | null = null;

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

// Startup Firestore connectivity validation
export async function testFirestoreConnection(): Promise<{ online: boolean; message?: string }> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return { online: true };
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return { online: false, message: 'Database offline: check Firebase configuration.' };
    }
    // Permission denied on /test/connection confirms server connectivity and active security rules
    return { online: true };
  }
}

testFirestoreConnection();

// Clear in-memory Gmail token immediately whenever Firebase user signs out
onAuthStateChanged(auth, (user) => {
  if (!user) {
    cachedGmailAccessToken = null;
    cachedGmailAccountEmail = null;
  }
});

/**
 * Standard Google Sign-In for persistent multi-device chat history & AI memory (no Gmail scope requested).
 */
export async function signInWithGoogleAccount(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

/**
 * Explicit read-only Gmail OAuth connection requested strictly inside RED PROTOCOL -> Personal Assistant Module.
 */
export async function authorizeGmailReadOnly(): Promise<{ user: User; accessToken: string; email: string }> {
  const provider = new GoogleAuthProvider();
  provider.addScope(GMAIL_READONLY_SCOPE);
  provider.setCustomParameters({ prompt: 'consent select_account' });
  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) {
    throw new Error('Google did not return a read-only Gmail access token. Please try again and approve permission.');
  }
  cachedGmailAccessToken = credential.accessToken;
  cachedGmailAccountEmail = result.user.email || 'Connected Gmail Account';
  return {
    user: result.user,
    accessToken: cachedGmailAccessToken,
    email: cachedGmailAccountEmail,
  };
}

export function getGmailAccessToken(): string | null {
  return cachedGmailAccessToken;
}

export function getConnectedGmailEmail(): string | null {
  return cachedGmailAccountEmail;
}

export function clearGmailAccessToken(): void {
  cachedGmailAccessToken = null;
  cachedGmailAccountEmail = null;
}

export async function signOutGoogleAccount(): Promise<void> {
  clearGmailAccessToken();
  await signOut(auth);
}

export { onAuthStateChanged };
export type { User };
