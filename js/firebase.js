import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyA1bAahnKn6fDx71Duk3SeSfSLkgxra3kc",
  authDomain: "game-catalog-1218f.firebaseapp.com",
  projectId: "game-catalog-1218f",
  storageBucket: "game-catalog-1218f.firebasestorage.app",
  messagingSenderId: "761211071069",
  appId: "1:761211071069:web:357b87867af3eafc837bb4",
  measurementId: "G-47EBR4LX05"
};

export const ADMIN_EMAIL = "argul.mail@gmail.com";

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
