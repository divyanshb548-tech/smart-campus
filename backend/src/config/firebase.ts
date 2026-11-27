
import {
  applicationDefault,
  getApps,
  initializeApp,
} from 'firebase-admin/app';

import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const projectId = process.env.FIREBASE_PROJECT_ID;

if (!projectId) {
  throw new Error('FIREBASE_PROJECT_ID is missing from backend environment.');
}

const firebaseApp =
  getApps().length > 0
    ? getApps()[0]
    : initializeApp({
        credential: applicationDefault(),
        projectId,
      });

export const adminAuth = getAuth(firebaseApp);
export const adminDb = getFirestore(firebaseApp);

console.log('Firebase Admin initialized successfully.');
