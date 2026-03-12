import { initializeApp } from 'firebase/app';
import { getAuth, Auth, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, Firestore, connectFirestoreEmulator, enableIndexedDbPersistence } from 'firebase/firestore';
import { getStorage, FirebaseStorage, connectStorageEmulator } from 'firebase/storage';

// Firebase configuration from your Firebase Console
const firebaseConfig = {
  apiKey: 'AIzaSyAMqmidWQdtypX0ejESp0qHd6Pcuc5mVsE',
  authDomain: 'samplecollectpro.firebaseapp.com',
  projectId: 'samplecollectpro',
  storageBucket: 'samplecollectpro.firebasestorage.app',
  messagingSenderId: '492542016480',
  appId: '1:492542016480:web:d49cf5e8b577df7c944985',
  measurementId: 'G-7YJSKZ46TN',
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase services
const auth: Auth = getAuth(app);
const db: Firestore = getFirestore(app);
const storage: FirebaseStorage = getStorage(app);

// Enable offline persistence for Firestore
enableIndexedDbPersistence(db).catch((err) => {
  if (err.code === 'failed-precondition') {
    console.warn('Multiple tabs open, persistence can only be enabled in one tab at a time.');
  } else if (err.code === 'unimplemented') {
    console.warn('The current browser does not support all of the features required to enable persistence');
  }
});

// Development: Connect to emulators if running locally
// Uncomment these lines if you're running Firebase emulators locally
// const USE_EMULATOR = true;
// if (USE_EMULATOR) {
//   connectAuthEmulator(auth, 'http://localhost:9099');
//   connectFirestoreEmulator(db, 'localhost', 8080);
//   connectStorageEmulator(storage, 'localhost', 9199);
// }

export { app, auth, db, storage };
