import { collection, doc, limit, onSnapshot, query, setDoc } from 'firebase/firestore';
import { signIn } from '../data/firebase-app';
import { FirebaseConfig } from '../data/firebase-config';
import { DRINK_KINDS, DrinkKind, EXTRA_KINDS, isExtra } from './drink';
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
    // The published rules may be older than this app and refuse the newest extras, so leave those
    // off one by one until it's accepted. The drinks still count.
    let extras = EXTRA_KINDS.filter((kind) => tally[kind] > 0);
    for (;;) {
      const kinds = DRINK_KINDS.filter((kind) => !isExtra(kind) || extras.includes(kind));
      try {
        return await setDoc(
          doc(tallies, uid),
          Object.fromEntries(kinds.map((kind) => [kind, tally[kind]])),
        );
      } catch (error) {
        if (extras.length === 0 || (error as { code?: string }).code !== 'permission-denied') {
          throw error;
        }
        extras = extras.slice(0, -1);
      }
    }
  };
  return { send, close };
}

function toTally(data: Record<string, unknown>): Tally {
  const count = (kind: DrinkKind) => (typeof data[kind] === 'number' ? data[kind] : 0);
  return Object.fromEntries(DRINK_KINDS.map((kind) => [kind, count(kind)])) as unknown as Tally;
}
