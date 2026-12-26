export interface FirebaseConfig {
  readonly apiKey: string;
  readonly projectId: string;
  readonly appId: string;
  readonly messagingSenderId: string;
}

/**
 * The Firebase project behind self check-ins and the group drinks total. These values are public identifiers, not secrets;
 * firestore.rules is what protects the data. Set this to null to switch both off.
 */
export const FIREBASE_CONFIG: FirebaseConfig | null = {
  apiKey: 'AIzaSyAu8uOp8ggIT5GIFvVqkGUMIO07Ku7NuUQ',
  projectId: 'pub-crawl-2323c',
  appId: '1:698343022815:web:a95f0496b22a86b8a4896a',
  messagingSenderId: '698343022815',
};

/** The public half of the web push key pair. Null switches notifications off. */
export const WEB_PUSH_KEY: string | null =
  'BGzcoKJD_8hTTl58vo9z6BXjICL8Ua6lV7DPxcyNcZZ-_nPGYbI1j7WnFI-QXl1O9B2ta5X43ZBkHpqBf3NXvr8';
