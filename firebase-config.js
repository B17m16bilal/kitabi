// إعدادات Firebase لمشروع كتابي
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyAOsXzZTC2PTobS-HPZiuIbWicZV4rjdiI",
  authDomain: "kitabi-f8f18.firebaseapp.com",
  projectId: "kitabi-f8f18",
  storageBucket: "kitabi-f8f18.firebasestorage.app",
  messagingSenderId: "100605200768",
  appId: "1:100605200768:web:5f0315c5618c0dc4575965"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);

// فعّل Facebook (اجعلها true) بعد إعداده في Firebase وMeta
export const PROVIDERS = { google: true, facebook: false };
