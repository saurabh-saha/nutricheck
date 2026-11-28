import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getAnalytics, isSupported } from "firebase/analytics";

// Production's Firebase project is the default. A build can point at another project (the QA site
// uses its own, so test data and test logins never touch real users) by setting VITE_FIREBASE_* variables.
const env = import.meta.env;
const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || "AIzaSyAvIojeDea1X5KkX0ulx6K6mEXIYSXaNH4",
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || "nutricheck-f7e71.firebaseapp.com",
  projectId: env.VITE_FIREBASE_PROJECT_ID || "nutricheck-f7e71",
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || "nutricheck-f7e71.firebasestorage.app",
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || "815125660966",
  appId: env.VITE_FIREBASE_APP_ID || "1:815125660966:web:becfc7911156801e972de7",
  measurementId: env.VITE_FIREBASE_MEASUREMENT_ID || "G-5R931Z9N0W",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Export Auth & Firestore instances
export const auth = getAuth(app);
export const db = getFirestore(app);

// Analytics (exported as a promise so we can wait for it)
export const analyticsPromise = (async () => {
  if (typeof window === "undefined") return null;

  const yes = await isSupported();
  if (!yes) return null;

  const analytics = getAnalytics(app);

  // 🚫 Disable automatic page_view
  if (window.gtag) {
    window.gtag("config", firebaseConfig.measurementId, {
      send_page_view: false,
    });
    console.log("[GA] Auto page_view disabled");
  }

  return analytics;
})();