export interface FirebaseConfig {
  readonly apiKey: string;
  readonly projectId: string;
  readonly appId: string;
}

/**
 * The Firebase project behind the group total. These values are public identifiers, not secrets;
 * firestore.rules is what protects the data. While this is null the group total is switched off.
 */
export const FIREBASE_CONFIG: FirebaseConfig | null = null;
