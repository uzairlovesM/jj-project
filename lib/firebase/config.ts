export type FirebasePublicConfig = {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId?: string;
};

/**
 * Public Firebase Web configuration for Nexora (`nexora-516319`).
 * Environment variables take precedence when configured in Vercel.
 * Never place private Service Account keys or secrets in this file.
 */
export const firebasePublicConfig: FirebasePublicConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyDpFqStFPkYIyzzWrkX9ctw1rLe8dQszmo',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || 'nexora-516319.firebaseapp.com',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'nexora-516319',
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || 'nexora-516319.firebasestorage.app',
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '570161095191',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '1:570161095191:web:de05e4c476fbcc8a213252',
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || 'G-X3RFMS30DL',
};

export const FIREBASE_PROJECT_ID = firebasePublicConfig.projectId;
