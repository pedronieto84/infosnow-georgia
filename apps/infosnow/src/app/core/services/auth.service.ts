import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  GoogleAuthProvider,
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { FirebaseService } from './firebase.service';

export const ADMIN_EMAIL = 'pedro.nieto.sanchez@gmail.com';

export interface InfoSnowUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  provider: 'firebase' | 'demo-local';
}

const DEMO_SESSION_KEY = 'infosnow_demo_auth_user_v1';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly fb = inject(FirebaseService);
  private readonly router = inject(Router);

  public readonly currentUser = signal<InfoSnowUser | null>(null);
  public readonly loginModalOpen = signal<boolean>(false);
  public readonly authLoading = signal<boolean>(false);
  public readonly authError = signal<string>('');
  public readonly authReady = signal<boolean>(false);

  public readonly isAuthenticated = computed(() => Boolean(this.currentUser()));
  public readonly isAdmin = computed(
    () => (this.currentUser()?.email || '').trim().toLowerCase() === ADMIN_EMAIL
  );

  constructor() {
    this.restoreDemoUserIfPresent();
    onAuthStateChanged(this.fb.auth, (fbUser: User | null) => {
      if (fbUser) {
        const mapped: InfoSnowUser = {
          uid: fbUser.uid,
          email: fbUser.email || '',
          displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Esquiador',
          photoURL: fbUser.photoURL || undefined,
          provider: 'firebase',
        };
        this.currentUser.set(mapped);
        try {
          sessionStorage.removeItem(DEMO_SESSION_KEY);
        } catch {
          // ignore storage restrictions
        }
      } else {
        // Keep demo-local session if active
        const current = this.currentUser();
        if (current?.provider === 'firebase') {
          this.currentUser.set(null);
        }
      }
      this.authReady.set(true);
    });
  }

  private restoreDemoUserIfPresent(): void {
    if (typeof sessionStorage === 'undefined') return;
    try {
      const raw = sessionStorage.getItem(DEMO_SESSION_KEY);
      if (raw) {
        this.currentUser.set(JSON.parse(raw) as InfoSnowUser);
      }
    } catch {
      // ignore
    }
  }

  public openLoginModal(): void {
    this.authError.set('');
    this.loginModalOpen.set(true);
  }

  public closeLoginModal(): void {
    this.authError.set('');
    this.loginModalOpen.set(false);
  }

  public async loginWithGoogle(): Promise<void> {
    this.authLoading.set(true);
    this.authError.set('');
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const cred = await signInWithPopup(this.fb.auth, provider);
      const user: InfoSnowUser = {
        uid: cred.user.uid,
        email: cred.user.email || '',
        displayName: cred.user.displayName || cred.user.email || 'Usuario Google',
        photoURL: cred.user.photoURL || undefined,
        provider: 'firebase',
      };
      this.handlePostLogin(user);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('unauthorized-domain') || msg.includes('operation-not-supported') || msg.includes('popup')) {
        this.authError.set(
          'Dominio local o método Google aún no autorizado en Firebase Console. Puedes usar Email/Contraseña o el acceso directo local de demostración abajo.'
        );
      } else {
        this.authError.set(`Error al iniciar sesión con Google: ${msg}`);
      }
    } finally {
      this.authLoading.set(false);
    }
  }

  public async loginWithEmail(email: string, password: string): Promise<void> {
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      this.authError.set('Introduce tu correo electrónico y contraseña.');
      return;
    }
    this.authLoading.set(true);
    this.authError.set('');
    try {
      const cred = await signInWithEmailAndPassword(this.fb.auth, cleanEmail, password);
      const user: InfoSnowUser = {
        uid: cred.user.uid,
        email: cred.user.email || cleanEmail,
        displayName: cred.user.displayName || cleanEmail.split('@')[0],
        provider: 'firebase',
      };
      this.handlePostLogin(user);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.authError.set(`No se pudo iniciar sesión en Firebase Auth: ${msg}`);
    } finally {
      this.authLoading.set(false);
    }
  }

  public async registerWithEmail(email: string, password: string, displayName: string): Promise<void> {
    const cleanEmail = email.trim();
    if (!cleanEmail || password.length < 6) {
      this.authError.set('Introduce un correo válido y una contraseña de al menos 6 caracteres.');
      return;
    }
    this.authLoading.set(true);
    this.authError.set('');
    try {
      const cred = await createUserWithEmailAndPassword(this.fb.auth, cleanEmail, password);
      if (displayName.trim()) {
        await updateProfile(cred.user, { displayName: displayName.trim() });
      }
      const user: InfoSnowUser = {
        uid: cred.user.uid,
        email: cred.user.email || cleanEmail,
        displayName: displayName.trim() || cleanEmail.split('@')[0],
        provider: 'firebase',
      };
      this.handlePostLogin(user);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.authError.set(`Error al registrar cuenta en Firebase: ${msg}`);
    } finally {
      this.authLoading.set(false);
    }
  }

  /**
   * Permite validar instantáneamente el flujo de Admin o Usuario Esquiador cuando Firebase Auth
   * aún no tiene habilitado el dominio localhost o el proveedor en Console.
   */
  public loginLocalProfile(email: string, displayName: string): void {
    const cleanEmail = email.trim().toLowerCase();
    const user: InfoSnowUser = {
      uid: `local-${cleanEmail.replace(/[^a-z0-9]/g, '-')}`,
      email: cleanEmail,
      displayName: displayName.trim() || cleanEmail.split('@')[0],
      provider: 'demo-local',
    };
    try {
      sessionStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(user));
    } catch {
      // ignore
    }
    this.handlePostLogin(user);
  }

  private handlePostLogin(user: InfoSnowUser): void {
    this.currentUser.set(user);
    this.loginModalOpen.set(false);
    this.authError.set('');

    if (user.email.trim().toLowerCase() === ADMIN_EMAIL) {
      void this.router.navigate(['/admin']);
    }
  }

  public async logout(): Promise<void> {
    try {
      await signOut(this.fb.auth);
    } catch {
      // ignore if demo session only
    }
    try {
      sessionStorage.removeItem(DEMO_SESSION_KEY);
    } catch {
      // ignore
    }
    this.currentUser.set(null);
    if (this.router.url.startsWith('/admin')) {
      void this.router.navigate(['/']);
    }
  }
}
