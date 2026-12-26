import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import {
  Auth,
  browserLocalPersistence,
  indexedDBLocalPersistence,
  initializeAuth,
  signInAnonymously,
} from 'firebase/auth';
import {
  Firestore,
  collection,
  doc,
  getFirestore,
  limit,
  onSnapshot,
  query,
  setDoc,
} from 'firebase/firestore';
import { DRINK_KINDS, DrinkKind } from './drink';
import { FirebaseConfig } from './firebase-config';
import { GroupConnection, GroupUpdate, Tally } from './group-connection';

let services: { auth: Auth; db: Firestore } | null = null;

function connect(config: FirebaseConfig) {
  if (!services) {
    const app: FirebaseApp = getApps()[0] ?? initializeApp(config);
    services = {
      auth: initializeAuth(app, {
        persistence: [indexedDBLocalPersistence, browserLocalPersistence],
      }),
      db: getFirestore(app),
    };
  }
  return services;
}

export async function openFirebaseGroup(
  config: FirebaseConfig,
  night: string,
  onUpdate: (update: GroupUpdate) => void,
  onLost: () => void,
): Promise<GroupConnection> {
  const { auth, db } = connect(config);
  await auth.authStateReady();
  const user = auth.currentUser ?? (await signInAnonymously(auth)).user;

  const tallies = collection(db, 'nights', night, 'tallies');
  const close = onSnapshot(
    query(tallies, limit(300)),
    { includeMetadataChanges: true },
    (snapshot) => {
      let mine: Tally | null = null;
      const others: Tally[] = [];
      for (const item of snapshot.docs) {
        const tally = toTally(item.data());
        if (item.id === user.uid) {
          mine = tally;
        } else {
          others.push(tally);
        }
      }
      onUpdate({ mine, others, live: !snapshot.metadata.fromCache });
    },
    onLost,
  );
  return { send: (tally) => setDoc(doc(tallies, user.uid), tally), close };
}

function toTally(data: Record<string, unknown>): Tally {
  const count = (kind: DrinkKind) => (typeof data[kind] === 'number' ? data[kind] : 0);
  return Object.fromEntries(DRINK_KINDS.map((kind) => [kind, count(kind)])) as unknown as Tally;
}
