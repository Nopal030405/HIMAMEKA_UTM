// ============================================================
// KONFIGURASI FIREBASE MEKASUR
// Ganti nilai firebaseConfig di bawah dengan Project Settings
// dari Firebase Console (Web App </>) milik Anda.
// ============================================================
export const firebaseConfig = {
  apiKey: "AIzaSyBxG-BW9v3_GKtTprkZcRYwTCZ9mh_ryIo",
  authDomain: "mekasure-himameka.firebaseapp.com",
  projectId: "mekasure-himameka",
  storageBucket: "mekasure-himameka.firebasestorage.app",
  messagingSenderId: "100106995508",
  appId: "1:100106995508:web:423694d5a6beec93c18761",
  measurementId: "G-BGTGV2P38R"
};

export const APP_CONFIG = {
  // Opsi A (Spark Plan - 100% Gratis): false
  // Opsi B (Blaze Plan + Firebase Storage untuk file besar): true
  USE_FIREBASE_STORAGE: false,

  // Email Gmail utama yang otomatis memiliki hak Admin penuh
  PRIMARY_ADMIN_EMAILS: [
    "himameka.utmm@gmail.com"
  ],

  // Batas aman ukuran data URL saat mode Opsi A (Firestore doc limit = 1 MiB)
  MAX_FIRESTORE_DATAURL_BYTES: 720 * 1024
};