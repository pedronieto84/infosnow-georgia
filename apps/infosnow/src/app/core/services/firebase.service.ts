import { Injectable } from '@angular/core';
import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import { Analytics, getAnalytics, isSupported } from 'firebase/analytics';
import { Auth, getAuth } from 'firebase/auth';
import { Firestore, getFirestore } from 'firebase/firestore';
import { FirebaseStorage, getStorage } from 'firebase/storage';

export const INFOSNOW_FIREBASE_CONFIG = {
  apiKey: 'AIzaSyDCwuQAVV_431jA0CEFev5zBO3cfODGZ7E',
  authDomain: 'infosnow-georgia.firebaseapp.com',
  projectId: 'infosnow-georgia',
  storageBucket: 'infosnow-georgia.firebasestorage.app',
  messagingSenderId: '649068865379',
  appId: '1:649068865379:web:a43d1b88ced12706ad5556',
  measurementId: 'G-RV9JTJEGMX',
};

@Injectable({ providedIn: 'root' })
export class FirebaseService {
  public readonly app: FirebaseApp;
  public readonly auth: Auth;
  public readonly firestore: Firestore;
  public readonly storage: FirebaseStorage;
  public analytics: Analytics | null = null;

  constructor() {
    const existing = getApps().find((a) => a.name === 'infosnow-georgia');
    this.app = existing || initializeApp(INFOSNOW_FIREBASE_CONFIG, 'infosnow-georgia');
    this.auth = getAuth(this.app);
    this.firestore = getFirestore(this.app);
    this.storage = getStorage(this.app);

    if (typeof window !== 'undefined') {
      isSupported()
        .then((ok) => {
          if (ok) {
            this.analytics = getAnalytics(this.app);
          }
        })
        .catch(() => {
          this.analytics = null;
        });
    }
  }
}
