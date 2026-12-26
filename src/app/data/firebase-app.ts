import { initializeApp } from 'firebase/app';
import {
  Auth,
  browserLocalPersistence,
  indexedDBLocalPersistence,
  initializeAuth,
  signInAnonymously,
} from 'firebase/auth';
import { Firestore, getFirestore } from 'firebase/firestore';
import { FirebaseConfig } from './firebase-config';

export interface Session {
  readonly db: Firestore;
  /** Identifies this phone's browser, not a person. */
  readonly uid: string;
}

let services: { auth: Auth; db: Firestore } | null = null;
let signingIn: Promise<Session> | null = null;

function connect(config: FirebaseConfig) {
  if (!services) {
    const app = initializeApp(config);
    services = {
      auth: initializeAuth(app, {
        persistence: [indexedDBLocalPersistence, browserLocalPersistence],
      }),
      db: getFirestore(app),
    };
  }
  return services;
}

/** Shared by everything that needs the database, so a phone never signs in twice at once. */
export function signIn(config: FirebaseConfig): Promise<Session> {
  signingIn ??= (async () => {
    const { auth, db } = connect(config);
    await auth.authStateReady();
    const user = auth.currentUser ?? (await signInAnonymously(auth)).user;
    return { db, uid: user.uid };
  })().catch((error: unknown) => {
    signingIn = null;
    throw error;
  });
  return signingIn;
}
