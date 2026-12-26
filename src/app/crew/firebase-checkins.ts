import {
  CollectionReference,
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
import { CheckIn, CheckInConnection, CheckInUpdate, Sending } from './checkin-connection';
import { Vote } from './votekick';

export async function openFirebaseCheckIns(
  config: FirebaseConfig,
  night: string,
  onUpdate: (update: CheckInUpdate) => void,
  onLost: () => void,
): Promise<CheckInConnection> {
  const { db, uid } = await signIn(config);
  const checkIns = collection(db, 'nights', night, 'checkins');
  const ballots = collection(db, 'nights', night, 'votes');

  let latest: CheckInUpdate | null = null;
  let votes: readonly Vote[] = [];
  const closeCheckIns = onSnapshot(
    query(checkIns, limit(500)),
    { includeMetadataChanges: true },
    (snapshot) => {
      latest = {
        // Our own entries have no server time until they land, so estimate it.
        checkIns: snapshot.docs.flatMap((item) =>
          toCheckIn(item.data({ serverTimestamps: 'estimate' })),
        ),
        votes,
        live: !snapshot.metadata.fromCache,
      };
      onUpdate(latest);
    },
    onLost,
  );
  const closeVotes = onSnapshot(
    query(ballots, limit(1000)),
    (snapshot) => {
      votes = snapshot.docs.flatMap((item) =>
        toVote(item.id, item.data({ serverTimestamps: 'estimate' })),
      );
      if (latest) {
        latest = { ...latest, votes };
        onUpdate(latest);
      }
    },
    // Votes are a bit of fun. Losing them mustn't take the crew list down too.
    () => undefined,
  );

  const send = (to: CollectionReference, data: Record<string, unknown>): Sending => {
    const ref = doc(to);
    return {
      sent: setDoc(ref, { ...data, at: serverTimestamp(), by: uid }),
      undo: () => deleteDoc(ref),
    };
  };
  return {
    uid,
    add: (name, type) => send(checkIns, { name, type }),
    vote: (target) => send(ballots, { target }),
    removeVotes: async (ids) => {
      await Promise.all(ids.map((id) => deleteDoc(doc(ballots, id))));
    },
    close: () => {
      closeCheckIns();
      closeVotes();
    },
  };
}

function toCheckIn({ name, type, at }: Record<string, unknown>): CheckIn[] {
  return typeof name === 'string' && (type === 'in' || type === 'out') && at instanceof Timestamp
    ? [{ name, type, at: at.toMillis() }]
    : [];
}

function toVote(id: string, { target, by, at }: Record<string, unknown>): Vote[] {
  return typeof target === 'string' && typeof by === 'string' && at instanceof Timestamp
    ? [{ id, target, by, at: at.toMillis() }]
    : [];
}
