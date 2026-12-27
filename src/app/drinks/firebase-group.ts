import { collection, doc, limit, onSnapshot, query, setDoc } from 'firebase/firestore';
import { signIn } from '../data/firebase-app';
import { FirebaseConfig } from '../data/firebase-config';
import { DRINK_KINDS, DrinkKind } from './drink';
import { GroupConnection, GroupUpdate, Tally } from './group-connection';

export async function openFirebaseGroup(
  config: FirebaseConfig,
  night: string,
  onUpdate: (update: GroupUpdate) => void,
  onLost: () => void,
): Promise<GroupConnection> {
  const { db, uid } = await signIn(config);
  const tallies = collection(db, 'nights', night, 'drinks');
  const close = onSnapshot(
    query(tallies, limit(300)),
    { includeMetadataChanges: true },
    (snapshot) => {
      let mine: Tally | null = null;
      const others: Tally[] = [];
      for (const item of snapshot.docs) {
        const tally = toTally(item.data());
        if (item.id === uid) {
          mine = tally;
        } else {
          others.push(tally);
        }
      }
      onUpdate({ mine, others, live: !snapshot.metadata.fromCache });
    },
    onLost,
  );
  const send = async (tally: Tally) => {
    const { cigarette, ...drinks } = tally;
    if (cigarette > 0) {
      try {
        return await setDoc(doc(tallies, uid), tally);
      } catch (error) {
        if ((error as { code?: string }).code !== 'permission-denied') {
          throw error;
        }
        // The published rules may predate cigarettes. The drinks still count.
      }
    }
    return setDoc(doc(tallies, uid), drinks);
  };
  return { send, close };
}

function toTally(data: Record<string, unknown>): Tally {
  const count = (kind: DrinkKind) => (typeof data[kind] === 'number' ? data[kind] : 0);
  return Object.fromEntries(DRINK_KINDS.map((kind) => [kind, count(kind)])) as unknown as Tally;
}
