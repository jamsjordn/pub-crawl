import { deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { deleteToken, getMessaging, getToken } from 'firebase/messaging';
import { signIn } from '../data/firebase-app';
import { FirebaseConfig } from '../data/firebase-config';

/** Registers this phone for notifications, or refreshes a registration it already has. */
export async function subscribe(config: FirebaseConfig, vapidKey: string): Promise<void> {
  const { db, uid } = await signIn(config);
  const token = await getToken(getMessaging(), {
    vapidKey,
    // Angular's service worker shows the notifications, so Firebase doesn't need its own.
    serviceWorkerRegistration: await navigator.serviceWorker.ready,
  });
  await setDoc(doc(db, 'pushTokens', uid), { token, at: serverTimestamp() });
}

export async function unsubscribe(config: FirebaseConfig): Promise<void> {
  const { db, uid } = await signIn(config);
  await deleteDoc(doc(db, 'pushTokens', uid));
  await deleteToken(getMessaging());
}
