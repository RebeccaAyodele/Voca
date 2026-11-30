import { initializeApp, getApps, type FirebaseApp } from 'firebase/app'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyAGGN1e0WQY_wcXr6TxfkT1qfktFazHDi0',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'voca-coach-fe63e.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'voca-coach-fe63e',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'voca-coach-fe63e.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '601053004279',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:601053004279:web:f20657b8be2ff3410eaef2'
}

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
  firebaseConfig.apiKey !== 'demo-api-key' &&
  firebaseConfig.apiKey !== 'your-api-key' &&
  firebaseConfig.projectId &&
  firebaseConfig.projectId !== 'demo-project' &&
  firebaseConfig.projectId !== 'your-project-id'
)

export const firebaseApp: FirebaseApp = getApps().length > 0
  ? getApps()[0]!
  : initializeApp(firebaseConfig)
