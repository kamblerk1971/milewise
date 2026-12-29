
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getDatabase } from "firebase/database";
import { getStorage } from "firebase/storage";
import { initializeAppCheck, ReCaptchaV3Provider } from "firebase/app-check";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};
const required = ["apiKey", "authDomain", "databaseURL", "projectId", "appId"];
const configured = required.every(key => Boolean(firebaseConfig[key]));
let auth = null, database = null, storage = null, appCheck = null;
if (configured) {
  const firebaseApp = initializeApp(firebaseConfig);
  const siteKey = import.meta.env.VITE_FIREBASE_APP_CHECK_SITE_KEY;
  if (siteKey) {
    try {
      appCheck = initializeAppCheck(firebaseApp, {
        provider: new ReCaptchaV3Provider(siteKey),
        isTokenAutoRefreshEnabled: true
      });
    } catch (error) { console.error("Firebase App Check initialization failed", error); }
  } else if (import.meta.env.PROD) {
    console.warn("Firebase App Check is not configured. Add VITE_FIREBASE_APP_CHECK_SITE_KEY and enforce App Check in Firebase Console.");
  }
  auth = getAuth(firebaseApp);
  database = getDatabase(firebaseApp);
  if (firebaseConfig.storageBucket) storage = getStorage(firebaseApp);
}
export { auth, database, storage, appCheck };
