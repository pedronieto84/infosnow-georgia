import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ADMIN_EMAIL, AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div
      *ngIf="auth.loginModalOpen()"
      (click)="auth.closeLoginModal()"
      class="fixed inset-0 z-[1000] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
      <div
        (click)="$event.stopPropagation()"
        class="w-full max-w-md rounded-2xl border border-sky-500/35 bg-slate-900 shadow-2xl overflow-hidden">
        <!-- Header -->
        <div class="px-5 py-4 border-b border-slate-800 bg-gradient-to-r from-slate-950 via-sky-950/50 to-slate-950 flex items-center justify-between gap-3">
          <div>
            <h3 class="text-base font-extrabold text-white flex items-center gap-2">
              <span>🏔️</span>
              <span>Acceso InfoSnow Georgia</span>
            </h3>
            <p class="text-[11px] text-slate-400 mt-0.5">
              Autenticación Firebase · Admin o Comunidad de Esquiadores
            </p>
          </div>
          <button
            type="button"
            (click)="auth.closeLoginModal()"
            class="btn btn-sm btn-circle btn-ghost text-slate-400 hover:text-white">
            ✕
          </button>
        </div>

        <div class="p-5 space-y-4">
          <!-- Mode toggle -->
          <div class="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-950 border border-slate-800">
            <button
              type="button"
              (click)="mode.set('login')"
              class="py-1.5 rounded-lg text-xs font-bold transition-all"
              [ngClass]="mode() === 'login' ? 'bg-sky-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'">
              Iniciar Sesión
            </button>
            <button
              type="button"
              (click)="mode.set('register')"
              class="py-1.5 rounded-lg text-xs font-bold transition-all"
              [ngClass]="mode() === 'register' ? 'bg-sky-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'">
              Crear Cuenta
            </button>
          </div>

          <!-- Google Sign-In -->
          <button
            type="button"
            [disabled]="auth.authLoading()"
            (click)="auth.loginWithGoogle()"
            class="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl bg-white text-slate-900 font-bold text-sm hover:bg-slate-100 transition-all shadow-lg">
            <svg class="w-4 h-4" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"/>
              <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"/>
              <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"/>
              <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"/>
            </svg>
            <span>Continuar con Google (Firebase)</span>
          </button>

          <div class="relative flex py-1 items-center">
            <div class="flex-grow border-t border-slate-800"></div>
            <span class="flex-shrink mx-3 text-[10px] font-mono uppercase text-slate-500">o con correo</span>
            <div class="flex-grow border-t border-slate-800"></div>
          </div>

          <!-- Email / Password Form -->
          <form (ngSubmit)="submitEmailForm()" class="space-y-3">
            <div *ngIf="mode() === 'register'">
              <label class="block text-[11px] font-bold text-slate-300 mb-1">Nombre visible</label>
              <input
                type="text"
                [(ngModel)]="displayName"
                name="displayName"
                placeholder="Ej. Carlos Esquiador"
                class="input input-sm input-bordered w-full bg-slate-950 border-slate-700 text-white" />
            </div>

            <div>
              <label class="block text-[11px] font-bold text-slate-300 mb-1">Correo electrónico</label>
              <input
                type="email"
                [(ngModel)]="email"
                name="email"
                required
                placeholder="tu@correo.com"
                class="input input-sm input-bordered w-full bg-slate-950 border-slate-700 text-white" />
            </div>

            <div>
              <label class="block text-[11px] font-bold text-slate-300 mb-1">Contraseña</label>
              <input
                type="password"
                [(ngModel)]="password"
                name="password"
                required
                placeholder="••••••••"
                class="input input-sm input-bordered w-full bg-slate-950 border-slate-700 text-white" />
            </div>

            <div
              *ngIf="auth.authError()"
              class="rounded-xl bg-rose-500/15 border border-rose-500/40 px-3 py-2 text-[11px] text-rose-200 leading-snug">
              {{ auth.authError() }}
            </div>

            <button
              type="submit"
              [disabled]="auth.authLoading()"
              class="w-full btn btn-sm btn-info text-slate-950 font-extrabold">
              {{ auth.authLoading() ? 'Conectando...' : (mode() === 'login' ? 'Entrar con Firebase Auth' : 'Registrar y Entrar') }}
            </button>
          </form>

          <!-- Role info + Quick Access for local testing -->
          <div class="rounded-xl bg-slate-950/90 border border-slate-800 p-3 space-y-2">
            <div class="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Reglas de acceso en InfoSnow
            </div>
            <ul class="text-[11px] text-slate-300 space-y-1 leading-snug">
              <li>
                • <span class="text-amber-300 font-mono">{{ adminEmail }}</span> → Redirige a <strong class="text-white">/admin</strong> con analítica diaria y tiempos por página.
              </li>
              <li>
                • <span class="text-emerald-300 font-semibold">Cualquier otro usuario</span> → Habilita publicar opiniones con fecha/hora exacta en cada pista.
              </li>
            </ul>
            <div class="pt-1.5 border-t border-slate-800 flex flex-wrap gap-2">
              <button
                type="button"
                (click)="quickAdmin()"
                class="btn btn-xs btn-outline btn-warning font-mono">
                Demo Admin (Pedro)
              </button>
              <button
                type="button"
                (click)="quickSkier()"
                class="btn btn-xs btn-outline btn-success font-mono">
                Demo Esquiador (Opiniones)
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class LoginModalComponent {
  public readonly auth = inject(AuthService);
  public readonly adminEmail = ADMIN_EMAIL;

  public mode = signal<'login' | 'register'>('login');
  public email = '';
  public password = '';
  public displayName = '';

  public async submitEmailForm(): Promise<void> {
    if (this.mode() === 'login') {
      await this.auth.loginWithEmail(this.email, this.password);
    } else {
      await this.auth.registerWithEmail(this.email, this.password, this.displayName);
    }
  }

  public quickAdmin(): void {
    this.auth.loginLocalProfile(ADMIN_EMAIL, 'Pedro Nieto (Admin)');
  }

  public quickSkier(): void {
    this.auth.loginLocalProfile('esquiador.georgia@gmail.com', 'Luka Rider');
  }
}
