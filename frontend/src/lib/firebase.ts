
import { initializeApp, getApp, getApps } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyAkKjPH7CZylEZ1QFEAPDtcDev75P1M-Bs",
  authDomain: "smart-campus-ee2bd.firebaseapp.com",
  projectId: "smart-campus-ee2bd",
  storageBucket: "smart-campus-ee2bd.firebasestorage.app",
  messagingSenderId: "900450393407",
  appId: "1:900450393407:web:815e79651bceed018e078a"
};

export const firebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
  firebaseConfig.authDomain &&
  firebaseConfig.projectId &&
  firebaseConfig.appId
);

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

export default app;
