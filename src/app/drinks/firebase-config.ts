export interface FirebaseConfig {
  readonly apiKey: string;
  readonly projectId: string;
  readonly appId: string;
}

/**
 * The Firebase project behind the group total. These values are public identifiers, not secrets;
 * firestore.rules is what protects the data. Set this to null to switch the group total off.
 */
export const FIREBASE_CONFIG: FirebaseConfig | null = {
  apiKey: 'AIzaSyAu8uOp8ggIT5GIFvVqkGUMIO07Ku7NuUQ',
  projectId: 'pub-crawl-2323c',
  appId: '1:698343022815:web:a95f0496b22a86b8a4896a',
};
