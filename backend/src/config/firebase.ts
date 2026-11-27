
import {
  applicationDefault,
  cert,
  getApps,
  initializeApp,
} from 'firebase-admin/app';

import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const projectId = process.env.FIREBASE_PROJECT_ID;

if (!projectId) {
  throw new Error(
    'FIREBASE_PROJECT_ID is missing from backend environment.'
  );
}

// Use Render service account JSON when available.
// Otherwise, use local application default credentials.
const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT;

let credential;

if (serviceAccountJson) {
  try {
    const serviceAccount = JSON.parse(serviceAccountJson);

    credential = cert(serviceAccount);

    console.log('Firebase Admin: Using service account credentials.');
  } catch (error) {
    console.error('Invalid FIREBASE_SERVICE_ACCOUNT JSON:', error);
    throw new Error('Firebase service account configuration is invalid.');
  }
} else {
  credential = applicationDefault();

  console.log('Firebase Admin: Using local application default credentials.');
}

const firebaseApp =
  getApps().length > 0
    ? getApps()[0]
    : initializeApp({
        credential,
        projectId,
      });

export const adminAuth = getAuth(firebaseApp);
export const adminDb = getFirestore(firebaseApp);

console.log('Firebase Admin initialized successfully.');
