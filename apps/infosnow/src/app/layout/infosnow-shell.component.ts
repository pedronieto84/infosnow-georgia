import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { GEORGIA_RESORTS, MTA_SCRAPED_META } from '../core/data/georgia-resorts.data';
import { AnalyticsTrackerService } from '../core/services/analytics-tracker.service';
import { AuthService } from '../core/services/auth.service';
import { CommunityService } from '../core/services/community.service';
import { SeoService } from '../core/services/seo.service';
import { ThemeService } from '../core/services/theme.service';
import { WeatherService } from '../core/services/weather.service';
import { LanguageSwitcherComponent } from '../shared/components/language-switcher.component';
import { LoginModalComponent } from '../shared/components/login-modal.component';

interface BackgroundSnowflake {
  id: number;
  leftPct: number;
  sizePx: number;
  durationSec: number;
  delaySec: number;
  opacity: number;
  swayPx: number;
  isCrystal: boolean;
}

function buildBackgroundSnowflakes(count = 44): BackgroundSnowflake[] {
  return Array.from({ length: count }, (_, i) => {
    const leftPct = Number((((i * 23.7 + 7.3) % 98) + 1).toFixed(1));
    const isCrystal = i % 3 === 0;
    const sizePx = isCrystal ? 11 + (i % 5) * 3 : 4 + (i % 5) * 1.5;
    const durationSec = Number((9.5 + (i % 9) * 1.6).toFixed(1));
    const delaySec = Number((-((i * 1.37) % durationSec)).toFixed(2));
    const opacity = Number((0.28 + (i % 6) * 0.1).toFixed(2));
    const swayPx = (i % 2 === 0 ? 1 : -1) * (14 + (i % 5) * 9);
    return { id: i, leftPct, sizePx, durationSec, delaySec, opacity, swayPx, isCrystal };
  });
}

@Component({
  selector: 'app-infosnow-shell',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    LoginModalComponent,
    LanguageSwitcherComponent,
  ],
  template: `
    <div class="min-h-screen flex flex-col bg-slate-950 text-slate-100 relative overflow-x-hidden">
      <!-- Ambient Alpine Glow + Falling Snowflakes Backdrop -->
      <div class="pointer-events-none fixed inset-0 overflow-hidden z-0" aria-hidden="true">
        <div class="absolute -top-40 -left-40 w-[520px] h-[520px] rounded-full bg-sky-500/10 blur-[120px]"></div>
        <div class="absolute top-1/3 -right-40 w-[480px] h-[480px] rounded-full bg-indigo-500/10 blur-[120px]"></div>

        <ng-container *ngIf="snowEnabled()">
          <div
            *ngFor="let f of snowflakes"
            class="snowflake-particle"
            [style.left.%]="f.leftPct"
            [style.animation-duration.s]="f.durationSec"
            [style.animation-delay.s]="f.delaySec"
            [style.--flake-opacity]="f.opacity"
            [style.--flake-sway.px]="f.swayPx">
            <svg
              *ngIf="f.isCrystal; else snowMote"
              [style.width.px]="f.sizePx"
              [style.height.px]="f.sizePx"
              viewBox="0 0 24 24"
              fill="none"
              [ngClass]="theme.isDay()
                ? 'text-sky-600/80 drop-shadow-[0_0_5px_rgba(2,132,199,0.45)]'
                : 'text-sky-100 drop-shadow-[0_0_6px_rgba(186,230,253,0.45)]'">
              <path
                d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93L4.93 19.07M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5M3.5 9.5L6 12l-2.5 2.5M20.5 9.5L18 12l2.5 2.5"
                stroke="currentColor"
                stroke-width="1.6"
                stroke-linecap="round" />
            </svg>
            <ng-template #snowMote>
              <span
                class="block rounded-full"
                [ngClass]="theme.isDay()
                  ? 'bg-sky-500/75 shadow-[0_0_6px_rgba(14,165,233,0.45)]'
                  : 'bg-sky-100/90 shadow-[0_0_8px_rgba(224,242,254,0.6)]'"
                [style.width.px]="f.sizePx"
                [style.height.px]="f.sizePx">
              </span>
            </ng-template>
          </div>
        </ng-container>
      </div>

      <!-- Top Header Bar -->
      <header class="sticky top-0 z-50 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-xl">
        <div class="w-full max-w-[2200px] mx-auto px-3 sm:px-6 lg:px-8 2xl:px-12">
          <div class="min-h-14 py-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
            <!-- Top-Left: Flags Language Switcher + Animated SVG Brand Logo -->
            <div class="flex items-center gap-2 sm:gap-3 shrink-0">
              <app-language-switcher></app-language-switcher>

              <a routerLink="/" class="flex items-center gap-2 group shrink-0">
              <div class="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-sky-500/20 to-indigo-600/20 border border-sky-400/35 flex items-center justify-center relative overflow-hidden shadow-lg shadow-sky-500/10">
                <svg class="w-7 h-7 sm:w-8 sm:h-8" viewBox="0 0 48 48" fill="none">
                  <path d="M4 38 L18 14 L27 26 L34 17 L44 38 Z" fill="url(#peakGrad)" />
                  <path d="M18 14 L14 21 L18 19 L22 22 Z" fill="#f8fafc" />
                  <path d="M34 17 L30.5 22.5 L34 21 L37.5 23.5 Z" fill="#f8fafc" />
                  <circle cx="11" cy="10" r="1.5" fill="#bae6fd" class="animate-pulse" />
                  <circle cx="38" cy="9" r="1.3" fill="#7dd3fc" class="animate-pulse" />
                  <defs>
                    <linearGradient id="peakGrad" x1="4" y1="14" x2="44" y2="38" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stop-color="#38bdf8" />
                      <stop offset="100%" stop-color="#0284c7" />
                    </linearGradient>
                  </defs>
                </svg>
              </div>
              <div class="leading-tight">
                <div class="flex items-center gap-1.5">
                  <span class="text-base sm:text-lg font-black tracking-tight text-white group-hover:text-sky-300 transition-colors">
                    InfoSnow
                  </span>
                  <span class="badge badge-info badge-xs font-mono font-bold shrink-0 whitespace-nowrap">
                    GEORGIA
                  </span>
                </div>
                <p class="text-[10px] text-slate-400 hidden sm:block">
                  Cáucaso · Parte de Nieve &amp; Pistas en Vivo
                </p>
              </div>
            </a>
            </div>

            <!-- Primary Desktop Navigation (wraps neatly below 2xl so top-right Mock & Auth never overflow) -->
            <nav class="hidden lg:flex order-3 w-full 2xl:order-none 2xl:w-auto items-center justify-center 2xl:justify-start flex-wrap gap-1 border-t border-slate-800/60 pt-1.5 2xl:border-t-0 2xl:pt-0">
              <a
                routerLink="/"
                routerLinkActive="bg-sky-500/20 text-sky-300 border-sky-400/40"
                [routerLinkActiveOptions]="{ exact: true }"
                class="px-2.5 py-1 rounded-lg text-xs font-bold border border-transparent text-slate-300 hover:text-white hover:bg-slate-800/70 transition-all whitespace-nowrap">
                Parte de Nieve
              </a>

              <a
                routerLink="/comunidad"
                routerLinkActive="ring-2 ring-pink-300"
                class="px-3 py-1 rounded-lg text-xs font-black bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-400 hover:to-rose-400 !text-white shadow-md shadow-pink-500/25 transition-all whitespace-nowrap">
                💘 COMUNIDAD SKI TINDER
              </a>

              <!-- Resorts Quick Dropdown -->
              <div class="relative" (mouseenter)="resortsMenuOpen.set(true)" (mouseleave)="resortsMenuOpen.set(false)">
                <button
                  type="button"
                  (click)="resortsMenuOpen.set(!resortsMenuOpen())"
                  class="px-2.5 py-1 rounded-lg text-xs font-bold border border-transparent text-slate-300 hover:text-white hover:bg-slate-800/70 transition-all flex items-center gap-1 whitespace-nowrap">
                  <span>Estaciones (5)</span>
                  <span class="text-[10px] text-sky-400">▾</span>
                </button>
                <div
                  *ngIf="resortsMenuOpen()"
                  class="absolute left-0 top-full pt-1.5 w-64 z-[9999]">
                  <div
                    class="infosnow-opaque-popup rounded-xl border border-slate-600 bg-slate-950 shadow-[0_20px_50px_rgba(0,0,0,0.9)] p-1.5 space-y-1">
                    <a
                      *ngFor="let r of resorts"
                      [routerLink]="['/estacion', r.slug]"
                      (click)="resortsMenuOpen.set(false)"
                      routerLinkActive="bg-sky-500/20 text-sky-300"
                      class="flex items-center justify-between gap-2 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors">
                      <div class="min-w-0">
                        <div class="text-xs font-bold text-white">{{ r.name }}</div>
                        <div class="text-[10px] text-slate-400 truncate">{{ r.maxElevationM }}m · {{ r.trails.length }} pistas</div>
                      </div>
                      <span class="badge badge-xs badge-info font-mono shrink-0 whitespace-nowrap">
                        {{ weather.weatherByResort()[r.slug].currentSnowTopCm }} cm
                      </span>
                    </a>
                  </div>
                </div>
              </div>

              <a
                routerLink="/comparador"
                routerLinkActive="bg-sky-500/20 text-sky-300 border-sky-400/40"
                class="px-2.5 py-1 rounded-lg text-xs font-bold border border-transparent text-slate-300 hover:text-white hover:bg-slate-800/70 transition-all whitespace-nowrap">
                Comparador
              </a>
              <a
                routerLink="/historico"
                routerLinkActive="bg-sky-500/20 text-sky-300 border-sky-400/40"
                class="px-2.5 py-1 rounded-lg text-xs font-bold border border-transparent text-slate-300 hover:text-white hover:bg-slate-800/70 transition-all whitespace-nowrap">
                Calendario &amp; Histórico
              </a>
              <a
                routerLink="/webcams"
                routerLinkActive="bg-sky-500/20 text-sky-300 border-sky-400/40"
                class="px-2.5 py-1 rounded-lg text-xs font-bold border border-transparent text-slate-300 hover:text-white hover:bg-slate-800/70 transition-all whitespace-nowrap">
                Webcams &amp; Fotos
              </a>
              <a
                routerLink="/videos"
                routerLinkActive="bg-sky-500/20 text-sky-300 border-sky-400/40"
                class="px-2.5 py-1 rounded-lg text-xs font-bold border border-transparent text-slate-300 hover:text-white hover:bg-slate-800/70 transition-all whitespace-nowrap">
                Vídeos
              </a>
              <a
                routerLink="/opiniones"
                routerLinkActive="bg-sky-500/20 text-sky-300 border-sky-400/40"
                class="px-2.5 py-1 rounded-lg text-xs font-bold border border-transparent text-slate-300 hover:text-white hover:bg-slate-800/70 transition-all whitespace-nowrap">
                Opiniones
              </a>
              <a
                *ngIf="auth.isAdmin()"
                routerLink="/admin"
                routerLinkActive="bg-amber-500/20 text-amber-300 border-amber-400/50"
                class="px-2.5 py-1 rounded-lg text-xs font-extrabold border border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 transition-all whitespace-nowrap">
                📊 Admin
              </a>
            </nav>

            <!-- Top-Right Comunidad CTA + Theme Toggle + Login / Auth Button + Admin Mock Button + Mobile Menu -->
            <div class="flex items-center gap-2 shrink-0">
              <a
                routerLink="/comunidad"
                class="btn btn-sm bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-400 hover:to-rose-400 !text-white font-black border-0 shadow-lg shadow-pink-500/25 shrink-0 whitespace-nowrap">
                <span>💘</span>
                <span>Comunidad</span>
              </a>

              <button
                type="button"
                (click)="theme.toggleTheme()"
                [title]="theme.isDay() ? 'Cambiar a Modo Noche' : 'Cambiar a Modo Día'"
                [attr.aria-label]="theme.isDay() ? 'Cambiar a Modo Noche' : 'Cambiar a Modo Día'"
                class="btn btn-sm border border-slate-700/80 bg-slate-900 hover:bg-slate-800 text-slate-100 font-bold gap-1.5 shrink-0 whitespace-nowrap">
                <span>{{ theme.isDay() ? '☀️' : '🌙' }}</span>
                <span class="hidden sm:inline">{{ theme.isDay() ? 'Modo Día' : 'Modo Noche' }}</span>
              </button>

              <ng-container *ngIf="!auth.currentUser(); else loggedInBox">
                <button
                  type="button"
                  (click)="auth.openLoginModal()"
                  class="btn btn-sm bg-gradient-to-r from-sky-500 to-cyan-400 hover:from-sky-400 hover:to-cyan-300 text-slate-950 font-extrabold border-0 shadow-lg shadow-sky-500/20 whitespace-nowrap">
                  <span>🔐</span>
                  <span>Iniciar Sesión</span>
                </button>
              </ng-container>

              <ng-template #loggedInBox>
                <div class="flex items-center gap-1.5 bg-slate-900 border border-slate-700/80 rounded-xl px-2 py-1">
                  <div class="hidden sm:block text-right leading-tight">
                    <div class="text-[11px] font-bold text-white max-w-[130px] truncate">
                      {{ auth.currentUser()?.displayName }}
                    </div>
                    <div class="hidden xl:block text-[9px] font-mono text-slate-400 max-w-[140px] truncate">
                      {{ auth.currentUser()?.email }}
                    </div>
                  </div>

                  <span
                    class="badge badge-xs font-mono font-extrabold shrink-0 whitespace-nowrap"
                    [ngClass]="auth.isAdmin() ? 'badge-warning' : 'badge-success'">
                    {{ auth.isAdmin() ? 'ADMIN' : 'ESQUIADOR' }}
                  </span>

                  <a
                    *ngIf="auth.isAdmin()"
                    routerLink="/admin"
                    class="btn btn-xs btn-warning font-bold whitespace-nowrap">
                    Panel
                  </a>

                  <button
                    type="button"
                    (click)="auth.logout()"
                    title="Cerrar sesión"
                    class="btn btn-xs btn-ghost text-slate-400 hover:text-rose-300 px-1.5">
                    Salir
                  </button>
                </div>
              </ng-template>

              <button
                *ngIf="auth.isAdmin()"
                type="button"
                (click)="community.toggleMockData()"
                [disabled]="community.mockBusy()"
                title="Activar o desactivar Mock Data en toda la plataforma"
                class="btn btn-sm font-extrabold gap-1.5 shrink-0 whitespace-nowrap transition-all"
                [ngClass]="community.mockModeEnabled()
                  ? '!bg-amber-400 hover:!bg-amber-300 !text-slate-950 border-amber-300 shadow-lg shadow-amber-500/25'
                  : '!bg-slate-900 hover:!bg-slate-800 !text-amber-300 border border-amber-500/50'">
                <span>🧪</span>
                <span>Mock</span>
                <span
                  class="badge badge-xs font-mono"
                  [ngClass]="community.mockModeEnabled() ? 'badge-neutral' : 'badge-ghost'">
                  {{ community.mockModeEnabled() ? 'ON' : 'OFF' }}
                </span>
              </button>

              <button
                type="button"
                (click)="mobileMenuOpen.set(!mobileMenuOpen())"
                class="lg:hidden btn btn-sm btn-ghost border border-slate-800 text-slate-200 px-2">
                ☰
              </button>
            </div>
          </div>

          <!-- Quick Resort Strip (always visible on mobile & desktop, inspired by Infonieve top subbar) -->
          <div class="flex items-center gap-1.5 py-2 border-t border-slate-800/70 overflow-x-auto no-scrollbar">
            <span class="text-[10px] font-mono uppercase tracking-wider text-slate-500 shrink-0 mr-1">
              Estaciones Georgia:
            </span>
            <a
              *ngFor="let r of resorts"
              [routerLink]="['/estacion', r.slug]"
              routerLinkActive="bg-sky-500/20 border-sky-400/50 text-sky-200"
              class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-900/90 border border-slate-800 text-slate-300 hover:text-white hover:border-sky-500/40 transition-all shrink-0 whitespace-nowrap">
              <span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
              <span>{{ r.name }}</span>
              <span class="text-[10px] font-mono text-sky-300">
                {{ weather.weatherByResort()[r.slug].currentTempBaseC }}°C
              </span>
            </a>
            <a
              routerLink="/comunidad"
              routerLinkActive="bg-pink-500/25 border-pink-400/60 text-pink-200"
              class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-extrabold bg-pink-500/15 border border-pink-500/40 text-pink-200 hover:bg-pink-500/25 transition-all shrink-0 whitespace-nowrap ml-auto">
              <span>💘</span>
              <span>Comunidad Ski Tinder</span>
            </a>
          </div>
        </div>

        <!-- Mobile Drawer -->
        <div
          *ngIf="mobileMenuOpen()"
          class="lg:hidden border-t border-slate-800 bg-slate-900 px-4 py-3 space-y-2">
          <div class="grid grid-cols-2 gap-2">
            <a routerLink="/" (click)="mobileMenuOpen.set(false)" class="btn btn-sm btn-ghost justify-start border border-slate-800">❄️ Parte de Nieve</a>
            <a routerLink="/comparador" (click)="mobileMenuOpen.set(false)" class="btn btn-sm btn-ghost justify-start border border-slate-800">📊 Comparador</a>
            <a routerLink="/historico" (click)="mobileMenuOpen.set(false)" class="btn btn-sm btn-ghost justify-start border border-slate-800">📅 Histórico &amp; Timeline</a>
            <a routerLink="/webcams" (click)="mobileMenuOpen.set(false)" class="btn btn-sm btn-ghost justify-start border border-slate-800">📷 Webcams</a>
            <a routerLink="/videos" (click)="mobileMenuOpen.set(false)" class="btn btn-sm btn-ghost justify-start border border-slate-800">🎬 Vídeos</a>
            <a routerLink="/opiniones" (click)="mobileMenuOpen.set(false)" class="btn btn-sm btn-ghost justify-start border border-slate-800">💬 Opiniones</a>
            <a routerLink="/comunidad" (click)="mobileMenuOpen.set(false)" class="btn btn-sm btn-outline btn-secondary justify-start">💘 Comunidad</a>
            <a *ngIf="auth.isAdmin()" routerLink="/admin" (click)="mobileMenuOpen.set(false)" class="btn btn-sm btn-outline btn-warning justify-start">🛡️ Admin</a>
          </div>
        </div>
      </header>

      <!-- Main Route View -->
      <main class="flex-1 relative z-10 w-full max-w-[2200px] mx-auto px-3 sm:px-6 lg:px-8 2xl:px-12 py-5 sm:py-7">
        <router-outlet></router-outlet>
      </main>

      <!-- Footer -->
      <footer class="relative z-10 border-t border-slate-800/80 bg-slate-950/95 mt-8">
        <div class="w-full max-w-[2200px] mx-auto px-3 sm:px-6 lg:px-8 2xl:px-12 py-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-xs text-slate-400">
          <div class="space-y-1">
            <div class="font-extrabold text-white flex items-center gap-2 flex-wrap">
              <span>InfoSnow Georgia</span>
              <span class="badge badge-xs badge-info font-mono shrink-0 whitespace-nowrap">Firebase Hosting · Firestore · Storage · Auth</span>
            </div>
            <p class="text-[11px] text-slate-400">
              Catálogo oficial extraído de Mountain Trails Agency (<a href="https://mta.ski" target="_blank" rel="noopener" class="text-sky-400 hover:underline">mta.ski</a>):
              {{ meta.totalOfficialTrails }} pistas oficiales · {{ meta.totalOfficialLifts }} remontes · {{ meta.totalWebcams }} cámaras.
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-3 text-[11px]">
            <button
              type="button"
              (click)="theme.toggleTheme()"
              class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 hover:border-sky-500/40 text-sky-200 transition-colors">
              <span>{{ theme.isDay() ? '☀️' : '🌙' }}</span>
              <span>{{ theme.isDay() ? 'Modo Día' : 'Modo Noche' }}</span>
            </button>
            <button
              type="button"
              (click)="snowEnabled.set(!snowEnabled())"
              class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 hover:border-sky-500/40 text-sky-200 transition-colors">
              <span>❄️</span>
              <span>{{ snowEnabled() ? 'Nieve fondo: Activa' : 'Nieve fondo: Pausada' }}</span>
            </button>
            <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800">
              <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>Meteo Open-Meteo 24h en vivo</span>
            </span>
            <a routerLink="/comunidad" class="text-pink-300 hover:underline font-semibold">
              💘 Comunidad Ski Tinder
            </a>
            <a *ngIf="auth.isAdmin()" routerLink="/admin" class="text-amber-300 hover:underline font-semibold">
              Acceso Administrador
            </a>
          </div>
        </div>
      </footer>

      <!-- Auth Modal -->
      <app-login-modal></app-login-modal>
    </div>
  `,
})
export class InfoSnowShellComponent {
  public readonly auth = inject(AuthService);
  public readonly community = inject(CommunityService);
  public readonly theme = inject(ThemeService);
  public readonly weather = inject(WeatherService);
  private readonly tracker = inject(AnalyticsTrackerService);
  private readonly seo = inject(SeoService);
  private readonly router = inject(Router);

  public readonly resorts = GEORGIA_RESORTS;
  public readonly meta = MTA_SCRAPED_META;
  public readonly snowflakes = buildBackgroundSnowflakes(44);

  public snowEnabled = signal<boolean>(true);
  public resortsMenuOpen = signal<boolean>(false);
  public mobileMenuOpen = signal<boolean>(false);

  public navigateToResort(slug: string): void {
    this.resortsMenuOpen.set(false);
    this.mobileMenuOpen.set(false);
    void this.router.navigate(['/estacion', slug]);
  }
}
