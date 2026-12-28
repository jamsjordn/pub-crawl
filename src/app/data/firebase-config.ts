export interface FirebaseConfig {
  readonly apiKey: string;
  readonly projectId: string;
  readonly appId: string;
  readonly messagingSenderId: string;
}

/**
 * The Firebase project behind self check-ins, votes, the group total and notifications. Null switches
 * them all off, which it is now the crawl's over. The values it ran on are in this file's history.
 */
export const FIREBASE_CONFIG: FirebaseConfig | null = null;

/** The public half of the web push key pair. Null switches notifications off. */
export const WEB_PUSH_KEY: string | null =
  'BGzcoKJD_8hTTl58vo9z6BXjICL8Ua6lV7DPxcyNcZZ-_nPGYbI1j7WnFI-QXl1O9B2ta5X43ZBkHpqBf3NXvr8';
