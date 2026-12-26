import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { signIn } from '../data/firebase-app';
import { FirebaseConfig } from '../data/firebase-config';
import { CheckIn, CheckInConnection, CheckInUpdate } from './checkin-connection';

export async function openFirebaseCheckIns(
  config: FirebaseConfig,
  night: string,
  onUpdate: (update: CheckInUpdate) => void,
  onLost: () => void,
): Promise<CheckInConnection> {
  const { db, uid } = await signIn(config);
  const checkIns = collection(db, 'nights', night, 'checkins');
  const close = onSnapshot(
    query(checkIns, limit(500)),
    { includeMetadataChanges: true },
    (snapshot) =>
      onUpdate({
        // Our own check-ins have no server time until they land, so estimate it.
        checkIns: snapshot.docs.flatMap((item) =>
          toCheckIn(item.data({ serverTimestamps: 'estimate' })),
        ),
        live: !snapshot.metadata.fromCache,
      }),
    onLost,
  );
  return {
    add: (name, type) => {
      const ref = doc(checkIns);
      return {
        sent: setDoc(ref, { name, type, at: serverTimestamp(), by: uid }),
        undo: () => deleteDoc(ref),
      };
    },
    close,
  };
}

function toCheckIn(data: Record<string, unknown>): CheckIn[] {
  const { name, type, at } = data;
  return typeof name === 'string' && (type === 'in' || type === 'out') && at instanceof Timestamp
    ? [{ name, type, at: at.toMillis() }]
    : [];
}
