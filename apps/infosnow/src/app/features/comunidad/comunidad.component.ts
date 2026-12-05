import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Chart, ChartConfiguration, ChartData, registerables } from 'chart.js';
import { BaseChartDirective } from 'ng2-charts';
import { GEORGIA_RESORTS, RESORTS_BY_SLUG } from '../../core/data/georgia-resorts.data';
import {
  COMMUNITY_LANGUAGES,
  GroupSkiAnnouncement,
  NATIONALITY_OPTIONS,
  SkiCalendarMeeting,
  SkierGender,
  SkierProfile,
  SkierVideoItem,
  TargetGenderPreference,
  buildDirectThreadId,
} from '../../core/models/community.model';
import { ResortSlug } from '../../core/models/resort.model';
import { AuthService } from '../../core/services/auth.service';
import { CommunityService } from '../../core/services/community.service';

Chart.register(...registerables);

type ComunidadTab = 'swipe' | 'perfil' | 'calendario' | 'grupos' | 'chats' | 'estadisticas';

interface CalendarGridDay {
  dateYmd: string;
  dayNum: number;
  inMonth: boolean;
  meetings: SkiCalendarMeeting[];
}

@Component({
  selector: 'app-comunidad',
  standalone: true,
  imports: [CommonModule, FormsModule, BaseChartDirective],
  template: `
    <div class="space-y-6">
      <!-- HERO HEADER -->
      <section class="rounded-3xl border border-pink-500/35 bg-gradient-to-br from-slate-900 via-slate-950 to-rose-950/35 p-5 sm:p-7 shadow-2xl">
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div class="space-y-2 max-w-3xl">
            <div class="flex flex-wrap items-center gap-2">
              <span class="badge badge-sm bg-gradient-to-r from-pink-500 to-rose-500 text-white border-0 font-extrabold">
                💘 COMUNIDAD SKI TINDER · GEORGIA
              </span>
              <span
                *ngIf="community.mockModeEnabled()"
                class="badge badge-sm badge-warning font-mono font-bold">
                🧪 MODO MOCK ACTIVO ({{ community.profiles().length }} perfiles)
              </span>
              <span
                *ngIf="auth.isAuthenticated()"
                class="badge badge-sm badge-success font-mono font-bold">
                🔐 {{ auth.currentUser()?.displayName }}
              </span>
            </div>
            <h1 class="text-2xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight">
              Conoce Esquiadores en Georgia, Organiza Quedadas y Chatea en Directo
            </h1>
            <p class="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Publica tu perfil con fotos y vídeos, marca tus días y puntos de encuentro exactos en el calendario, crea excursiones en grupo, haz Swipe Right sin esperar Match y chatea 1 a 1 o en grupo.
            </p>
          </div>

          <!-- Quick Counters when logged in -->
          <div *ngIf="auth.isAuthenticated()" class="grid grid-cols-2 sm:grid-cols-4 gap-2 shrink-0">
            <button
              type="button"
              (click)="activeTab.set('swipe')"
              class="rounded-2xl border border-slate-800 bg-slate-950/90 px-3.5 py-2.5 text-left hover:border-pink-500/50 transition-all">
              <div class="text-[10px] font-bold uppercase text-pink-300">Quieren contactar</div>
              <div class="text-xl font-black text-white font-mono">{{ community.incomingContactRequests().length }}</div>
            </button>
            <button
              type="button"
              (click)="activeTab.set('calendario')"
              class="rounded-2xl border border-slate-800 bg-slate-950/90 px-3.5 py-2.5 text-left hover:border-sky-500/50 transition-all">
              <div class="text-[10px] font-bold uppercase text-sky-300">Puntos encuentro</div>
              <div class="text-xl font-black text-white font-mono">{{ community.calendarMeetings().length }}</div>
            </button>
            <button
              type="button"
              (click)="activeTab.set('grupos')"
              class="rounded-2xl border border-slate-800 bg-slate-950/90 px-3.5 py-2.5 text-left hover:border-emerald-500/50 transition-all">
              <div class="text-[10px] font-bold uppercase text-emerald-300">Esquiadas grupo</div>
              <div class="text-xl font-black text-white font-mono">{{ community.groupTrips().length }}</div>
            </button>
            <button
              type="button"
              (click)="activeTab.set('estadisticas')"
              class="rounded-2xl border border-slate-800 bg-slate-950/90 px-3.5 py-2.5 text-left hover:border-purple-500/50 transition-all">
              <div class="text-[10px] font-bold uppercase text-purple-300">Perfiles totales</div>
              <div class="text-xl font-black text-white font-mono">{{ community.profiles().length }}</div>
            </button>
          </div>
        </div>
      </section>

      <!-- GOOGLE AUTHENTICATION GATE -->
      <section
        *ngIf="!auth.isAuthenticated()"
        class="max-w-3xl mx-auto rounded-3xl border border-sky-500/35 bg-slate-900/95 p-6 sm:p-10 text-center space-y-5 shadow-2xl">
        <div class="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-pink-500/20 to-sky-500/20 border border-pink-400/40 flex items-center justify-center text-3xl">
          🎿💘
        </div>
        <div class="space-y-2">
          <h2 class="text-2xl font-black text-white">Inicia Sesión con Google para Acceder a Comunidad</h2>
          <p class="text-xs sm:text-sm text-slate-300 max-w-xl mx-auto">
            Para proteger la privacidad de los perfiles, publicar fotos/vídeos en Firebase Storage, apuntarte a puntos de encuentro y abrir chats privados 1 a 1, es obligatorio iniciar sesión con tu cuenta de Google.
          </p>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-left text-xs">
          <div class="rounded-2xl border border-slate-800 bg-slate-950 p-3.5 space-y-1">
            <div class="font-extrabold text-pink-300">1. Swipe estilo Tinder</div>
            <p class="text-slate-400">Filtra por edad, sexo, nacionalidad e idiomas y contacta sin esperar Match.</p>
          </div>
          <div class="rounded-2xl border border-slate-800 bg-slate-950 p-3.5 space-y-1">
            <div class="font-extrabold text-sky-300">2. Calendario &amp; Grupos</div>
            <p class="text-slate-400">Publica día, hora y punto de encuentro exacto en pistas o crea esquiadas grupales.</p>
          </div>
          <div class="rounded-2xl border border-slate-800 bg-slate-950 p-3.5 space-y-1">
            <div class="font-extrabold text-emerald-300">3. Chats 1 a 1 &amp; Bloqueos</div>
            <p class="text-slate-400">Chatea en cada excursión o en privado 1 a 1, con control total para bloquear usuarios.</p>
          </div>
        </div>

        <div *ngIf="auth.authError()" class="rounded-xl bg-rose-500/15 border border-rose-500/40 p-3 text-xs text-rose-200">
          {{ auth.authError() }}
        </div>

        <div class="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            [disabled]="auth.authLoading()"
            (click)="auth.loginWithGoogle()"
            class="btn bg-white hover:bg-slate-100 text-slate-900 font-extrabold border-0 shadow-xl gap-2.5 px-6">
            <svg class="w-4 h-4" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"/>
              <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"/>
              <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"/>
              <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"/>
            </svg>
            <span>{{ auth.authLoading() ? 'Conectando...' : 'Entrar con Google' }}</span>
          </button>

          <button
            type="button"
            (click)="auth.openLoginModal()"
            class="btn btn-outline border-slate-700 text-slate-200 hover:text-white font-bold">
            Otras opciones de acceso
          </button>
        </div>
      </section>

      <!-- LOGGED-IN COMMUNITY WORKSPACE -->
      <ng-container *ngIf="auth.isAuthenticated()">
        <!-- Sub-Navigation Tabs -->
        <nav class="flex flex-wrap items-center gap-2 pb-1">
          <button
            type="button"
            (click)="activeTab.set('swipe')"
            class="btn btn-sm font-extrabold whitespace-nowrap shrink-0"
            [ngClass]="activeTab() === 'swipe' ? 'bg-gradient-to-r from-pink-500 to-rose-500 !text-white border-0 shadow-lg' : '!bg-slate-900 border-slate-800 !text-slate-200 hover:!text-white'">
            🔥 Swipe &amp; Descubrir
            <span *ngIf="community.incomingContactRequests().length > 0" class="badge badge-xs badge-success font-mono ml-1">
              {{ community.incomingContactRequests().length }}
            </span>
          </button>
          <button
            type="button"
            (click)="switchToProfileTab()"
            class="btn btn-sm font-extrabold whitespace-nowrap shrink-0"
            [ngClass]="activeTab() === 'perfil' ? 'btn-info !bg-sky-500 !text-slate-950 border-0 shadow-lg' : '!bg-slate-900 border-slate-800 !text-slate-200 hover:!text-white'">
            👤 Mi Perfil Tinder
          </button>
          <button
            type="button"
            (click)="activeTab.set('calendario')"
            class="btn btn-sm font-extrabold whitespace-nowrap shrink-0"
            [ngClass]="activeTab() === 'calendario' ? 'btn-info !bg-sky-500 !text-slate-950 border-0 shadow-lg' : '!bg-slate-900 border-slate-800 !text-slate-200 hover:!text-white'">
            📅 Calendario &amp; Puntos Encuentro ({{ community.calendarMeetings().length }})
          </button>
          <button
            type="button"
            (click)="activeTab.set('grupos')"
            class="btn btn-sm font-extrabold whitespace-nowrap shrink-0"
            [ngClass]="activeTab() === 'grupos' ? 'btn-success !bg-emerald-500 !text-slate-950 border-0 shadow-lg' : '!bg-slate-900 border-slate-800 !text-slate-200 hover:!text-white'">
            📢 Esquiadas en Grupo ({{ community.groupTrips().length }})
          </button>
          <button
            type="button"
            (click)="activeTab.set('chats')"
            class="btn btn-sm font-extrabold whitespace-nowrap shrink-0"
            [ngClass]="activeTab() === 'chats' ? 'btn-primary !bg-indigo-500 !text-white border-0 shadow-lg' : '!bg-slate-900 border-slate-800 !text-slate-200 hover:!text-white'">
            💬 Chats 1 a 1 &amp; Grupos ({{ community.myDirectThreads().length }})
          </button>
          <button
            type="button"
            (click)="activeTab.set('estadisticas')"
            class="btn btn-sm font-extrabold whitespace-nowrap shrink-0"
            [ngClass]="activeTab() === 'estadisticas' ? 'btn-secondary !bg-purple-500 !text-white border-0 shadow-lg' : '!bg-slate-900 border-slate-800 !text-slate-200 hover:!text-white'">
            📊 Todos los Perfiles &amp; Stats ({{ community.profiles().length }})
          </button>
        </nav>

        <!-- Global Feedback Banner -->
        <div
          *ngIf="feedbackMsg()"
          class="rounded-2xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 flex items-center justify-between gap-2 text-xs text-emerald-200 font-semibold">
          <span>{{ feedbackMsg() }}</span>
          <button type="button" (click)="feedbackMsg.set('')" class="btn btn-xs btn-ghost">✕</button>
        </div>

        <!-- ========================================================= -->
        <!-- TAB 1: SWIPE & DESCUBRIR (POINTS 5 & 6)                   -->
        <!-- ========================================================= -->
        <section *ngIf="activeTab() === 'swipe'" class="space-y-5">
          <!-- Filters Toolbar -->
          <div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 space-y-3">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <h2 class="text-sm font-extrabold text-white flex items-center gap-2">
                <span>🎯</span>
                <span>Filtrar Esquiadores para Swipe (Edad, Sexo, Nacionalidad, Idioma)</span>
              </h2>
              <div class="flex items-center gap-2">
                <span class="text-xs font-mono text-slate-400">
                  {{ filteredSwipeDeck().length }} disponibles
                </span>
                <button
                  *ngIf="skippedThisSession().length > 0"
                  type="button"
                  (click)="resetSwipeSession()"
                  class="btn btn-xs btn-outline btn-info">
                  ↺ Revisar pasados ({{ skippedThisSession().length }})
                </button>
              </div>
            </div>

            <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              <div>
                <label class="block text-[10px] font-bold text-slate-400 mb-1">Sexo</label>
                <select
                  [ngModel]="swipeFilterSex()"
                  (ngModelChange)="swipeFilterSex.set($event)"
                  class="select select-xs select-bordered w-full bg-slate-950 border-slate-700 text-white">
                  <option value="Todos">Todos</option>
                  <option value="Mujer">Mujer</option>
                  <option value="Hombre">Hombre</option>
                  <option value="No binario">No binario</option>
                </select>
              </div>
              <div>
                <label class="block text-[10px] font-bold text-slate-400 mb-1">Edad Mínima</label>
                <input
                  type="number"
                  min="18"
                  max="99"
                  [ngModel]="swipeFilterMinAge()"
                  (ngModelChange)="swipeFilterMinAge.set(+$event || 18)"
                  class="input input-xs input-bordered w-full bg-slate-950 border-slate-700 text-white" />
              </div>
              <div>
                <label class="block text-[10px] font-bold text-slate-400 mb-1">Edad Máxima</label>
                <input
                  type="number"
                  min="18"
                  max="99"
                  [ngModel]="swipeFilterMaxAge()"
                  (ngModelChange)="swipeFilterMaxAge.set(+$event || 99)"
                  class="input input-xs input-bordered w-full bg-slate-950 border-slate-700 text-white" />
              </div>
              <div>
                <label class="block text-[10px] font-bold text-slate-400 mb-1">Nacionalidad</label>
                <select
                  [ngModel]="swipeFilterNationality()"
                  (ngModelChange)="swipeFilterNationality.set($event)"
                  class="select select-xs select-bordered w-full bg-slate-950 border-slate-700 text-white">
                  <option value="Todas">Todas</option>
                  <option *ngFor="let n of nationalities" [value]="n.name">{{ n.flag }} {{ n.name }}</option>
                </select>
              </div>
              <div>
                <label class="block text-[10px] font-bold text-slate-400 mb-1">Idioma</label>
                <select
                  [ngModel]="swipeFilterLanguage()"
                  (ngModelChange)="swipeFilterLanguage.set($event)"
                  class="select select-xs select-bordered w-full bg-slate-950 border-slate-700 text-white">
                  <option value="Todos">Todos</option>
                  <option *ngFor="let l of languages" [value]="l">{{ l }}</option>
                </select>
              </div>
              <div>
                <label class="block text-[10px] font-bold text-slate-400 mb-1">Estación</label>
                <select
                  [ngModel]="swipeFilterResort()"
                  (ngModelChange)="swipeFilterResort.set($event)"
                  class="select select-xs select-bordered w-full bg-slate-950 border-slate-700 text-white">
                  <option value="Todas">Todas</option>
                  <option *ngFor="let r of resorts" [value]="r.slug">{{ r.name }}</option>
                </select>
              </div>
            </div>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <!-- LEFT/CENTER: TINDER CARD STACK -->
            <div class="lg:col-span-7">
              <div
                *ngIf="activeSwipeCandidate() as card; else emptyDeckTpl"
                class="rounded-3xl border border-pink-500/35 bg-slate-900 overflow-hidden shadow-2xl">
                <!-- Media Carousel (Photos & Videos) -->
                <div class="relative aspect-[16/11] sm:aspect-[16/10] bg-slate-950 overflow-hidden">
                  <ng-container *ngIf="activeMediaSlide(card) as slide">
                    <img
                      *ngIf="slide.type === 'photo'"
                      [src]="slide.url"
                      [alt]="card.displayName"
                      class="w-full h-full object-cover" />
                    <video
                      *ngIf="slide.type === 'mp4'"
                      [src]="slide.url"
                      controls
                      playsinline
                      class="w-full h-full object-contain bg-black">
                    </video>
                    <iframe
                      *ngIf="slide.type === 'youtube' && slide.safeUrl"
                      [src]="slide.safeUrl"
                      class="w-full h-full"
                      title="Vídeo del esquiador"
                      frameborder="0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowfullscreen>
                    </iframe>
                  </ng-container>

                  <!-- Top media progress bars -->
                  <div class="absolute top-3 left-3 right-3 flex items-center gap-1.5 z-10">
                    <button
                      *ngFor="let m of getProfileMediaSlides(card); let idx = index"
                      type="button"
                      (click)="cardMediaIdx.set(idx)"
                      class="h-1.5 flex-1 rounded-full transition-all"
                      [ngClass]="cardMediaIdx() === idx ? 'bg-white shadow' : 'bg-white/35 hover:bg-white/60'">
                    </button>
                  </div>

                  <!-- Prev / Next Slide Buttons -->
                  <button
                    *ngIf="getProfileMediaSlides(card).length > 1"
                    type="button"
                    (click)="prevCardMedia(card)"
                    class="absolute left-2 top-1/2 -translate-y-1/2 btn btn-circle btn-sm bg-slate-950/75 border-slate-700 text-white z-10">
                    ‹
                  </button>
                  <button
                    *ngIf="getProfileMediaSlides(card).length > 1"
                    type="button"
                    (click)="nextCardMedia(card)"
                    class="absolute right-2 top-1/2 -translate-y-1/2 btn btn-circle btn-sm bg-slate-950/75 border-slate-700 text-white z-10">
                    ›
                  </button>

                  <!-- Top Overlay Badges (only on photos so videos stay clear) -->
                  <div
                    *ngIf="activeMediaSlide(card).type === 'photo'"
                    class="absolute top-7 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
                    <span class="badge badge-sm bg-slate-950/85 border-slate-700 text-white font-bold">
                      {{ card.nationalityFlag }} {{ card.nationality }}
                    </span>
                    <span class="badge badge-sm bg-slate-950/85 border-sky-500/40 text-sky-300 font-mono font-bold">
                      📷 {{ card.photos.length }} · 🎬 {{ card.videos.length }}
                    </span>
                  </div>

                  <!-- Bottom Overlay Profile Identity (only on photos so video controls are unobstructed) -->
                  <div
                    *ngIf="activeMediaSlide(card).type === 'photo'"
                    class="absolute bottom-0 inset-x-0 bg-gradient-to-t from-slate-950 via-slate-950/80 to-transparent p-4 sm:p-5 pointer-events-none">
                    <div class="flex items-end justify-between gap-3">
                      <div>
                        <div class="flex items-center gap-2 flex-wrap">
                          <h3 class="text-2xl sm:text-3xl font-black text-white">
                            {{ card.displayName }}, {{ card.age }}
                          </h3>
                          <span class="badge badge-sm badge-info font-bold">{{ card.sex }}</span>
                        </div>
                        <p class="text-xs sm:text-sm text-sky-200 font-semibold mt-0.5">
                          🎿 {{ card.discipline }} · {{ card.level }} · 🏔️ {{ resortName(card.favoriteResort) }}
                        </p>
                      </div>
                      <span class="badge badge-xs badge-ghost font-mono text-slate-300">
                        {{ filteredSwipeDeck().length }} restantes
                      </span>
                    </div>
                  </div>
                </div>

                <!-- Card Details & Tinder Actions -->
                <div class="p-5 space-y-4">
                  <p class="text-sm text-slate-200 leading-relaxed">{{ card.bio }}</p>

                  <!-- Languages -->
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="text-[11px] font-bold text-slate-400 mr-1">🗣️ Idiomas:</span>
                    <span *ngFor="let lang of card.languages" class="badge badge-xs badge-ghost border-slate-700 text-sky-200">
                      {{ lang }}
                    </span>
                  </div>

                  <!-- Looking For Box -->
                  <div class="rounded-2xl border border-pink-500/25 bg-slate-950/90 p-3.5 space-y-1.5">
                    <div class="text-[11px] font-black uppercase tracking-wider text-pink-300">
                      💘 Quiere conocer ({{ card.lookingFor.companionType }})
                    </div>
                    <div class="flex flex-wrap gap-2 text-xs text-slate-300">
                      <span>Sexo: <strong class="text-white">{{ card.lookingFor.targetSex }}</strong></span>
                      <span>·</span>
                      <span>Edad: <strong class="text-white">{{ card.lookingFor.minAge }}–{{ card.lookingFor.maxAge }} años</strong></span>
                    </div>
                    <p *ngIf="card.lookingFor.description" class="text-xs text-slate-400">
                      {{ card.lookingFor.description }}
                    </p>
                  </div>

                  <!-- Media quick selector -->
                  <div *ngIf="card.videos.length > 0" class="flex flex-wrap items-center gap-2">
                    <button
                      *ngFor="let v of card.videos; let vIdx = index"
                      type="button"
                      (click)="selectVideoSlide(card, vIdx)"
                      class="btn btn-xs btn-outline btn-info gap-1">
                      🎬 Ver vídeo: {{ v.title }}
                    </button>
                  </div>

                  <!-- TINDER SWIPE BUTTONS -->
                  <div class="pt-2 border-t border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <button
                      type="button"
                      (click)="swipeCandidate(card, 'left')"
                      class="btn bg-slate-950 hover:bg-rose-950/70 border border-rose-500/40 text-rose-300 font-extrabold gap-1.5">
                      <span>❌</span>
                      <span>Swipe Left</span>
                    </button>

                    <button
                      type="button"
                      (click)="blockSkierProfile(card)"
                      class="btn bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 font-bold gap-1.5">
                      <span>🚫</span>
                      <span>Bloquear</span>
                    </button>

                    <button
                      type="button"
                      (click)="openDirectChatWith(card)"
                      class="btn bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-sky-200 font-extrabold gap-1.5">
                      <span>💬</span>
                      <span>Chatear 1a1</span>
                    </button>

                    <button
                      type="button"
                      (click)="swipeCandidate(card, 'right')"
                      class="btn bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 border-0 font-black gap-1.5 shadow-lg shadow-emerald-500/25">
                      <span>💚</span>
                      <span>Swipe Right</span>
                    </button>
                  </div>
                </div>
              </div>

              <ng-template #emptyDeckTpl>
                <div class="rounded-3xl border border-slate-800 bg-slate-900/90 p-8 text-center space-y-4">
                  <div class="text-4xl">🏔️❄️</div>
                  <h3 class="text-xl font-black text-white">No hay más perfiles con los filtros actuales</h3>
                  <p class="text-xs sm:text-sm text-slate-400 max-w-md mx-auto">
                    Has revisado todos los perfiles que coinciden con tu filtro actual (o el modo Mock está desactivado).
                  </p>
                  <div class="flex flex-wrap justify-center gap-2">
                    <button type="button" (click)="clearSwipeFilters()" class="btn btn-sm btn-info text-slate-950 font-extrabold">
                      Limpiar filtros
                    </button>
                    <button
                      *ngIf="skippedThisSession().length > 0"
                      type="button"
                      (click)="resetSwipeSession()"
                      class="btn btn-sm btn-outline btn-success font-bold">
                      Volver a ver perfiles
                    </button>
                  </div>
                </div>
              </ng-template>
            </div>

            <!-- RIGHT PANEL: INCOMING SWIPE RIGHT (SIN NECESIDAD DE MATCH - POINT 6) -->
            <div class="lg:col-span-5 space-y-4">
              <div class="rounded-3xl border border-emerald-500/35 bg-slate-900/90 p-5 space-y-4 shadow-xl">
                <div class="flex items-start justify-between gap-2">
                  <div>
                    <span class="badge badge-xs badge-success font-mono font-bold mb-1">SIN NECESIDAD DE MATCH</span>
                    <h3 class="text-base sm:text-lg font-black text-white">
                      💌 Quieren Contactar Contigo ({{ community.incomingContactRequests().length }})
                    </h3>
                    <p class="text-[11px] text-slate-400">
                      Personas que han hecho Swipe Right en tu perfil. Puedes abrir chat 1 a 1 directamente o bloquearles si no deseas hablar.
                    </p>
                  </div>
                </div>

                <div *ngIf="community.incomingContactRequests().length === 0" class="rounded-2xl border border-slate-800 bg-slate-950 p-4 text-xs text-slate-400 text-center">
                  Aún nadie ha hecho Swipe Right en tu perfil. Publica tu perfil con fotos/vídeos en la pestaña "Mi Perfil Tinder" para recibir solicitudes.
                </div>

                <div class="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                  <div
                    *ngFor="let req of community.incomingContactRequests()"
                    class="rounded-2xl border border-slate-800 bg-slate-950 p-3 flex items-center gap-3">
                    <img
                      [src]="req.profile.photos[0]"
                      [alt]="req.profile.displayName"
                      class="w-14 h-14 rounded-xl object-cover shrink-0 border border-slate-700" />
                    <div class="min-w-0 flex-1">
                      <div class="flex items-center gap-1.5 flex-wrap">
                        <span class="font-extrabold text-sm text-white truncate">
                          {{ req.profile.nationalityFlag }} {{ req.profile.displayName }}
                        </span>
                        <span class="badge badge-xs badge-ghost font-mono">{{ req.profile.age }}a · {{ req.profile.sex }}</span>
                      </div>
                      <p class="text-[11px] text-slate-400 truncate">
                        {{ req.profile.discipline }} · {{ resortName(req.profile.favoriteResort) }}
                      </p>
                      <div class="flex flex-wrap gap-1.5 mt-2">
                        <button
                          type="button"
                          (click)="openDirectChatWith(req.profile)"
                          class="btn btn-xs btn-success text-slate-950 font-extrabold">
                          💬 Chatear ahora
                        </button>
                        <button
                          type="button"
                          (click)="inspectProfile.set(req.profile)"
                          class="btn btn-xs btn-ghost border border-slate-700 text-slate-200">
                          👁️ Ver perfil
                        </button>
                        <button
                          type="button"
                          (click)="blockSkierProfile(req.profile)"
                          class="btn btn-xs btn-outline btn-error">
                          🚫 Bloquear
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Outgoing Right Swipes -->
              <div class="rounded-2xl border border-slate-800 bg-slate-900/85 p-4 space-y-3">
                <h4 class="text-xs font-black uppercase tracking-wider text-sky-300">
                  💚 Tus Swipe Right Enviados ({{ community.outgoingRightSwipes().length }})
                </h4>
                <div *ngIf="community.outgoingRightSwipes().length === 0" class="text-xs text-slate-500">
                  Haz Swipe Right en cualquier perfil para notificarles que quieres conectar.
                </div>
                <div class="flex flex-wrap gap-2">
                  <button
                    *ngFor="let s of community.outgoingRightSwipes()"
                    type="button"
                    (click)="openChatByUid(s.toUid, s.toName, s.toEmail)"
                    class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-sky-500/40 text-xs text-white font-semibold">
                    <span>💚</span>
                    <span>{{ s.toName }}</span>
                    <span class="text-sky-400">💬</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- ========================================================= -->
        <!-- TAB 2: MI PERFIL TINDER (POINTS 1 & 6)                    -->
        <!-- ========================================================= -->
        <section *ngIf="activeTab() === 'perfil'" class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <!-- Profile Editor Form -->
          <div class="lg:col-span-7 rounded-3xl border border-sky-500/30 bg-slate-900/90 p-5 sm:p-6 space-y-5 shadow-xl">
            <div class="flex items-center justify-between gap-3 flex-wrap border-b border-slate-800 pb-4">
              <div>
                <span class="badge badge-xs badge-info font-mono font-bold mb-1">FIREBASE STORAGE + FIRESTORE</span>
                <h2 class="text-xl font-black text-white">👤 Publicar / Editar Mi Perfil Tinder de Esquiador</h2>
                <p class="text-xs text-slate-400">
                  Sube fotos y vídeos (almacenados en Firebase Storage), indica tu nacionalidad, idiomas y qué tipo de personas quieres conocer.
                </p>
              </div>
            </div>

            <form (ngSubmit)="saveMyProfileForm()" class="space-y-4">
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div class="sm:col-span-2">
                  <label class="block text-[11px] font-bold text-slate-300 mb-1">Nombre visible</label>
                  <input
                    type="text"
                    [(ngModel)]="profileForm.displayName"
                    name="profName"
                    required
                    class="input input-sm input-bordered w-full bg-slate-950 border-slate-700 text-white" />
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-slate-300 mb-1">Edad</label>
                  <input
                    type="number"
                    min="18"
                    max="99"
                    [(ngModel)]="profileForm.age"
                    name="profAge"
                    required
                    class="input input-sm input-bordered w-full bg-slate-950 border-slate-700 text-white" />
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label class="block text-[11px] font-bold text-slate-300 mb-1">Sexo</label>
                  <select
                    [(ngModel)]="profileForm.sex"
                    name="profSex"
                    class="select select-sm select-bordered w-full bg-slate-950 border-slate-700 text-white">
                    <option value="Hombre">Hombre</option>
                    <option value="Mujer">Mujer</option>
                    <option value="No binario">No binario</option>
                  </select>
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-slate-300 mb-1">Nacionalidad</label>
                  <select
                    [(ngModel)]="profileForm.nationality"
                    name="profNationality"
                    class="select select-sm select-bordered w-full bg-slate-950 border-slate-700 text-white">
                    <option *ngFor="let n of nationalities" [value]="n.name">{{ n.flag }} {{ n.name }}</option>
                  </select>
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-slate-300 mb-1">Estación Favorita</label>
                  <select
                    [(ngModel)]="profileForm.favoriteResort"
                    name="profResort"
                    class="select select-sm select-bordered w-full bg-slate-950 border-slate-700 text-white">
                    <option *ngFor="let r of resorts" [value]="r.slug">{{ r.name }}</option>
                  </select>
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label class="block text-[11px] font-bold text-slate-300 mb-1">Modalidad</label>
                  <select
                    [(ngModel)]="profileForm.discipline"
                    name="profDiscipline"
                    class="select select-sm select-bordered w-full bg-slate-950 border-slate-700 text-white">
                    <option value="Esquí">Esquí</option>
                    <option value="Snowboard">Snowboard</option>
                    <option value="Ambos">Ambos (Esquí &amp; Snow)</option>
                    <option value="Freeride / Backcountry">Freeride / Backcountry</option>
                  </select>
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-slate-300 mb-1">Nivel</label>
                  <select
                    [(ngModel)]="profileForm.level"
                    name="profLevel"
                    class="select select-sm select-bordered w-full bg-slate-950 border-slate-700 text-white">
                    <option value="Principiante">Principiante</option>
                    <option value="Intermedio">Intermedio</option>
                    <option value="Avanzado">Avanzado</option>
                    <option value="Experto / Freeride">Experto / Freeride</option>
                  </select>
                </div>
              </div>

              <!-- Spoken Languages Multi-Select -->
              <div>
                <label class="block text-[11px] font-bold text-slate-300 mb-1.5">Idiomas que hablas</label>
                <div class="flex flex-wrap gap-1.5">
                  <button
                    *ngFor="let lang of languages"
                    type="button"
                    (click)="toggleProfileLanguage(lang)"
                    class="btn btn-xs font-bold"
                    [ngClass]="profileForm.languages.includes(lang) ? 'btn-info text-slate-950' : 'btn-ghost border border-slate-700 text-slate-300'">
                    {{ lang }}
                  </button>
                </div>
              </div>

              <div>
                <label class="block text-[11px] font-bold text-slate-300 mb-1">Sobre ti (Bio estilo Tinder)</label>
                <textarea
                  [(ngModel)]="profileForm.bio"
                  name="profBio"
                  rows="3"
                  placeholder="Cuéntale a otros esquiadores tu estilo, qué pistas te gustan o tu plan en Georgia..."
                  class="textarea textarea-bordered w-full bg-slate-950 border-slate-700 text-white text-xs"></textarea>
              </div>

              <!-- PHOTOS & VIDEOS UPLOAD TO STORAGE -->
              <div class="rounded-2xl border border-slate-800 bg-slate-950 p-4 space-y-3">
                <div class="flex items-center justify-between flex-wrap gap-2">
                  <h3 class="text-xs font-black uppercase tracking-wider text-sky-300">
                    📸 Fotos y 🎬 Vídeos (Guardados en Firebase Storage)
                  </h3>
                  <span *ngIf="mediaUploading()" class="badge badge-xs badge-warning animate-pulse">
                    Subiendo a Storage...
                  </span>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label class="block text-[11px] font-bold text-slate-300 mb-1">Subir Fotos (JPG/PNG/WebP)</label>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      (change)="onProfilePhotosSelected($event)"
                      class="file-input file-input-xs file-input-bordered file-input-info w-full bg-slate-900 text-white" />
                  </div>
                  <div>
                    <label class="block text-[11px] font-bold text-slate-300 mb-1">Subir Vídeos (MP4/MOV/WebM)</label>
                    <input
                      type="file"
                      accept="video/*"
                      (change)="onProfileVideoSelected($event)"
                      class="file-input file-input-xs file-input-bordered file-input-secondary w-full bg-slate-900 text-white" />
                  </div>
                </div>

                <!-- Photo previews -->
                <div *ngIf="profilePhotos().length > 0" class="flex flex-wrap gap-2 pt-1">
                  <div *ngFor="let url of profilePhotos(); let idx = index" class="relative group w-20 h-20 rounded-xl overflow-hidden border border-slate-700">
                    <img [src]="url" alt="Foto perfil" class="w-full h-full object-cover" />
                    <button
                      type="button"
                      (click)="removeProfilePhoto(idx)"
                      class="absolute top-1 right-1 btn btn-circle btn-xs bg-rose-600 text-white border-0 opacity-90">
                      ✕
                    </button>
                  </div>
                </div>

                <!-- Video previews -->
                <div *ngIf="profileVideos().length > 0" class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <div *ngFor="let vid of profileVideos(); let idx = index" class="rounded-xl border border-slate-800 bg-slate-900 p-2 space-y-1.5">
                    <div class="flex items-center justify-between gap-2 text-[11px]">
                      <span class="font-bold text-white truncate">🎬 {{ vid.title }}</span>
                      <button type="button" (click)="removeProfileVideo(idx)" class="btn btn-xs btn-ghost text-rose-400">✕</button>
                    </div>
                    <video *ngIf="vid.kind === 'mp4'" [src]="vid.url" controls class="w-full h-28 rounded-lg bg-black"></video>
                  </div>
                </div>
              </div>

              <!-- LOOKING FOR PREFERENCES -->
              <div class="rounded-2xl border border-pink-500/30 bg-slate-950 p-4 space-y-3">
                <h3 class="text-xs font-black uppercase tracking-wider text-pink-300">
                  💘 Qué Tipo de Personas Quieres Conocer
                </h3>

                <div class="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label class="block text-[10px] font-bold text-slate-400 mb-1">Sexo preferido</label>
                    <select
                      [(ngModel)]="profileForm.lookingFor.targetSex"
                      name="lfSex"
                      class="select select-xs select-bordered w-full bg-slate-900 border-slate-700 text-white">
                      <option value="Todos">Todos</option>
                      <option value="Mujer">Mujer</option>
                      <option value="Hombre">Hombre</option>
                      <option value="No binario">No binario</option>
                    </select>
                  </div>
                  <div>
                    <label class="block text-[10px] font-bold text-slate-400 mb-1">Edad mínima</label>
                    <input
                      type="number"
                      min="18"
                      max="99"
                      [(ngModel)]="profileForm.lookingFor.minAge"
                      name="lfMinAge"
                      class="input input-xs input-bordered w-full bg-slate-900 border-slate-700 text-white" />
                  </div>
                  <div>
                    <label class="block text-[10px] font-bold text-slate-400 mb-1">Edad máxima</label>
                    <input
                      type="number"
                      min="18"
                      max="99"
                      [(ngModel)]="profileForm.lookingFor.maxAge"
                      name="lfMaxAge"
                      class="input input-xs input-bordered w-full bg-slate-900 border-slate-700 text-white" />
                  </div>
                  <div>
                    <label class="block text-[10px] font-bold text-slate-400 mb-1">Formato</label>
                    <select
                      [(ngModel)]="profileForm.lookingFor.companionType"
                      name="lfComp"
                      class="select select-xs select-bordered w-full bg-slate-900 border-slate-700 text-white">
                      <option value="Ambos">1 a 1 o Grupo</option>
                      <option value="Una persona (1 a 1)">Una persona (1 a 1)</option>
                      <option value="Grupo de personas">Grupo de personas</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label class="block text-[10px] font-bold text-slate-400 mb-1">Nacionalidades que buscas (opcional)</label>
                  <div class="flex flex-wrap gap-1">
                    <button
                      *ngFor="let n of nationalities.slice(0, 12)"
                      type="button"
                      (click)="toggleTargetNationality(n.name)"
                      class="btn btn-xs font-semibold"
                      [ngClass]="profileForm.lookingFor.targetNationalities.includes(n.name) ? 'btn-secondary text-slate-950' : 'btn-ghost border border-slate-800 text-slate-300'">
                      {{ n.flag }} {{ n.name }}
                    </button>
                  </div>
                </div>

                <div>
                  <label class="block text-[10px] font-bold text-slate-400 mb-1">Descripción de quién te gustaría conocer</label>
                  <input
                    type="text"
                    [(ngModel)]="profileForm.lookingFor.description"
                    name="lfDesc"
                    placeholder="Ej. Busco gente entre 25 y 38 años para esquiar por Gudauri y hacer après-ski..."
                    class="input input-xs input-bordered w-full bg-slate-900 border-slate-700 text-white" />
                </div>
              </div>

              <button
                type="submit"
                [disabled]="savingProfile() || mediaUploading()"
                class="btn btn-info text-slate-950 font-black w-full shadow-lg">
                {{ savingProfile() ? 'Guardando perfil...' : '💾 Guardar y Publicar Mi Perfil Tinder' }}
              </button>
            </form>
          </div>

          <!-- Right Column: Incoming Contact Requests + Blocked Users (Point 6) -->
          <div class="lg:col-span-5 space-y-5">
            <!-- Incoming Swipe Right Directly on My Profile -->
            <div class="rounded-3xl border border-emerald-500/35 bg-slate-900/90 p-5 space-y-4 shadow-xl">
              <div>
                <span class="badge badge-xs badge-success font-mono font-bold mb-1">PUNTO 6 · SIN MATCH PREVIO</span>
                <h3 class="text-lg font-black text-white">
                  💌 Quieren Contactar Contigo ({{ community.incomingContactRequests().length }})
                </h3>
                <p class="text-xs text-slate-400">
                  Cualquier persona que haya hecho Swipe Right sobre tu perfil aparece aquí al instante para que decidas si chatear o bloquearla.
                </p>
              </div>

              <div *ngIf="community.incomingContactRequests().length === 0" class="rounded-2xl border border-slate-800 bg-slate-950 p-4 text-xs text-slate-400 text-center">
                No tienes solicitudes nuevas todavía.
              </div>

              <div class="space-y-2.5 max-h-[360px] overflow-y-auto">
                <div
                  *ngFor="let req of community.incomingContactRequests()"
                  class="rounded-2xl border border-slate-800 bg-slate-950 p-3 flex items-center gap-3">
                  <img
                    [src]="req.profile.photos[0]"
                    [alt]="req.profile.displayName"
                    class="w-12 h-12 rounded-xl object-cover shrink-0 border border-slate-700" />
                  <div class="min-w-0 flex-1">
                    <div class="font-bold text-sm text-white truncate">
                      {{ req.profile.nationalityFlag }} {{ req.profile.displayName }}, {{ req.profile.age }}
                    </div>
                    <div class="text-[11px] text-slate-400">
                      {{ req.profile.sex }} · {{ req.profile.discipline }}
                    </div>
                    <div class="flex flex-wrap gap-1.5 mt-1.5">
                      <button
                        type="button"
                        (click)="openDirectChatWith(req.profile)"
                        class="btn btn-xs btn-success text-slate-950 font-extrabold">
                        💬 Chatear 1 a 1
                      </button>
                      <button
                        type="button"
                        (click)="blockSkierProfile(req.profile)"
                        class="btn btn-xs btn-outline btn-error">
                        🚫 Bloquear
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Blocked Users Panel -->
            <div class="rounded-3xl border border-rose-500/30 bg-slate-900/90 p-5 space-y-3 shadow-xl">
              <h3 class="text-base font-black text-white">
                🚫 Usuarios Bloqueados ({{ community.myBlocksList().length }})
              </h3>
              <p class="text-xs text-slate-400">
                Las personas bloqueadas no pueden enviarte mensajes ni aparecerán en tus solicitudes.
              </p>

              <div *ngIf="community.myBlocksList().length === 0" class="rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs text-slate-500">
                No tienes a ningún usuario bloqueado.
              </div>

              <div class="space-y-2">
                <div
                  *ngFor="let b of community.myBlocksList()"
                  class="rounded-xl border border-slate-800 bg-slate-950 p-2.5 flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2.5 min-w-0">
                    <img [src]="b.blockedPhoto" [alt]="b.blockedName" class="w-9 h-9 rounded-lg object-cover shrink-0" />
                    <div class="min-w-0">
                      <div class="text-xs font-bold text-white truncate">{{ b.blockedName }}</div>
                      <div class="text-[10px] text-slate-400 truncate">{{ b.reason }}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    (click)="unblockSkier(b.blockedUid, b.blockedName)"
                    class="btn btn-xs btn-outline btn-info shrink-0">
                    🔓 Desbloquear
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- ========================================================= -->
        <!-- TAB 3: CALENDARIO Y PUNTOS DE ENCUENTRO (POINT 2)         -->
        <!-- ========================================================= -->
        <section *ngIf="activeTab() === 'calendario'" class="space-y-6">
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <!-- Form to publish ski day & meeting point -->
            <div class="lg:col-span-5 rounded-3xl border border-sky-500/35 bg-slate-900/90 p-5 space-y-4 shadow-xl">
              <div>
                <span class="badge badge-xs badge-info font-mono font-bold mb-1">PUNTO 2 · AGENDA DE ESQUÍ</span>
                <h2 class="text-lg font-black text-white">📅 Publicar Día y Punto de Encuentro</h2>
                <p class="text-xs text-slate-400">
                  Indica qué día vas, a qué estación, si buscas gente (1 persona o grupo, sexo, edad) y deja muy claro el día, hora y punto exacto de encuentro.
                </p>
              </div>

              <form (ngSubmit)="submitCalendarMeeting()" class="space-y-3">
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label class="block text-[10px] font-bold text-slate-300 mb-1">Estación</label>
                    <select
                      [(ngModel)]="calForm.resortSlug"
                      name="calResort"
                      class="select select-xs select-bordered w-full bg-slate-950 border-slate-700 text-white">
                      <option *ngFor="let r of resorts" [value]="r.slug">{{ r.name }}</option>
                    </select>
                  </div>
                  <div>
                    <label class="block text-[10px] font-bold text-slate-300 mb-1">Día</label>
                    <input
                      type="date"
                      [(ngModel)]="calForm.dateYmd"
                      name="calDate"
                      required
                      class="input input-xs input-bordered w-full bg-slate-950 border-slate-700 text-white" />
                  </div>
                  <div>
                    <label class="block text-[10px] font-bold text-slate-300 mb-1">Hora exacta</label>
                    <input
                      type="time"
                      [(ngModel)]="calForm.meetingTime"
                      name="calTime"
                      required
                      class="input input-xs input-bordered w-full bg-slate-950 border-slate-700 text-white" />
                  </div>
                </div>

                <div>
                  <label class="block text-[10px] font-bold text-amber-300 mb-1">📍 Punto de Encuentro Exacto</label>
                  <input
                    type="text"
                    [(ngModel)]="calForm.meetingPoint"
                    name="calPoint"
                    required
                    placeholder="Ej. Taquilla Telecabina Gudaura (New Gudauri 2.196m)"
                    class="input input-sm input-bordered w-full bg-slate-950 border-amber-500/40 text-white" />
                </div>

                <div>
                  <label class="block text-[10px] font-bold text-slate-300 mb-1">Cómo reconocernos / Detalles del punto</label>
                  <input
                    type="text"
                    [(ngModel)]="calForm.meetingPointDetails"
                    name="calPointDetails"
                    placeholder="Ej. Junto al arco de salida, chaqueta naranja y casco blanco"
                    class="input input-xs input-bordered w-full bg-slate-950 border-slate-700 text-white" />
                </div>

                <label class="flex items-center gap-2 cursor-pointer rounded-xl bg-slate-950 border border-slate-800 px-3 py-2">
                  <input
                    type="checkbox"
                    [(ngModel)]="calForm.wantsToMeet"
                    name="calWantsToMeet"
                    class="checkbox checkbox-xs checkbox-info" />
                  <span class="text-xs font-bold text-white">Quiero conocer gente ese día en la estación</span>
                </label>

                <div *ngIf="calForm.wantsToMeet" class="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-xl bg-slate-950 border border-slate-800 p-3">
                  <div>
                    <label class="block text-[10px] text-slate-400 mb-1">Sexo</label>
                    <select
                      [(ngModel)]="calForm.targetSex"
                      name="calTargetSex"
                      class="select select-xs select-bordered w-full bg-slate-900 border-slate-700 text-white">
                      <option value="Todos">Todos</option>
                      <option value="Mujer">Mujer</option>
                      <option value="Hombre">Hombre</option>
                      <option value="No binario">No binario</option>
                    </select>
                  </div>
                  <div>
                    <label class="block text-[10px] text-slate-400 mb-1">Edad Mín</label>
                    <input
                      type="number"
                      min="18"
                      max="99"
                      [(ngModel)]="calForm.targetAgeMin"
                      name="calMinAge"
                      class="input input-xs input-bordered w-full bg-slate-900 border-slate-700 text-white" />
                  </div>
                  <div>
                    <label class="block text-[10px] text-slate-400 mb-1">Edad Máx</label>
                    <input
                      type="number"
                      min="18"
                      max="99"
                      [(ngModel)]="calForm.targetAgeMax"
                      name="calMaxAge"
                      class="input input-xs input-bordered w-full bg-slate-900 border-slate-700 text-white" />
                  </div>
                  <div>
                    <label class="block text-[10px] text-slate-400 mb-1">Tipo</label>
                    <select
                      [(ngModel)]="calForm.targetCompanionType"
                      name="calCompType"
                      class="select select-xs select-bordered w-full bg-slate-900 border-slate-700 text-white">
                      <option value="Indiferente (1 a 1 o Grupo)">1 a 1 o Grupo</option>
                      <option value="Una persona (1 a 1)">1 persona (1 a 1)</option>
                      <option value="Grupo de personas">Grupo de personas</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label class="block text-[10px] font-bold text-slate-300 mb-1">Plan del día / Notas</label>
                  <textarea
                    [(ngModel)]="calForm.notes"
                    name="calNotes"
                    rows="2"
                    placeholder="Ej. Pistas rojas por la mañana, parada a comer a las 13:30..."
                    class="textarea textarea-bordered w-full bg-slate-950 border-slate-700 text-white text-xs"></textarea>
                </div>

                <button type="submit" class="btn btn-sm btn-info text-slate-950 font-black w-full">
                  📍 Publicar Punto de Encuentro en Calendario
                </button>
              </form>
            </div>

            <!-- Interactive Calendar Grid + Filters -->
            <div class="lg:col-span-7 rounded-3xl border border-slate-800 bg-slate-900/90 p-5 space-y-4 shadow-xl">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 class="text-base font-black text-white">🗓️ Calendario de Salidas ({{ calendarMonthLabel() }})</h3>
                  <p class="text-[11px] text-slate-400">Haz clic en un día para filtrar los puntos de encuentro.</p>
                </div>

                <div class="flex flex-wrap items-center gap-2">
                  <select
                    [ngModel]="calendarFilterResort()"
                    (ngModelChange)="calendarFilterResort.set($event)"
                    class="select select-xs select-bordered bg-slate-950 border-slate-700 text-white">
                    <option value="Todas">Todas las estaciones</option>
                    <option *ngFor="let r of resorts" [value]="r.slug">{{ r.name }}</option>
                  </select>
                  <div class="join">
                    <button
                      type="button"
                      (click)="calendarMonthYm.set('2026-12')"
                      class="btn btn-xs join-item"
                      [ngClass]="calendarMonthYm() === '2026-12' ? 'btn-info text-slate-950 font-bold' : 'btn-ghost border border-slate-700'">
                      Dic 2026
                    </button>
                    <button
                      type="button"
                      (click)="calendarMonthYm.set('2027-01')"
                      class="btn btn-xs join-item"
                      [ngClass]="calendarMonthYm() === '2027-01' ? 'btn-info text-slate-950 font-bold' : 'btn-ghost border border-slate-700'">
                      Ene 2027
                    </button>
                  </div>
                  <button
                    *ngIf="selectedCalendarDate()"
                    type="button"
                    (click)="selectedCalendarDate.set('')"
                    class="btn btn-xs btn-outline btn-warning">
                    Ver todos los días
                  </button>
                </div>
              </div>

              <div class="grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase text-slate-400">
                <div>Lun</div><div>Mar</div><div>Mié</div><div>Jue</div><div>Vie</div><div>Sáb</div><div>Dom</div>
              </div>

              <div class="grid grid-cols-7 gap-1.5">
                <button
                  *ngFor="let cell of calendarGridDays()"
                  type="button"
                  [disabled]="!cell.inMonth"
                  (click)="toggleCalendarDaySelection(cell.dateYmd)"
                  class="min-h-[62px] rounded-xl border p-1.5 text-left flex flex-col justify-between transition-all"
                  [ngClass]="!cell.inMonth
                    ? 'border-transparent bg-slate-950/30 opacity-30 cursor-default'
                    : selectedCalendarDate() === cell.dateYmd
                    ? 'border-sky-400 bg-sky-500/20 ring-1 ring-sky-400'
                    : cell.meetings.length > 0
                    ? 'border-emerald-500/40 bg-slate-950 hover:border-sky-400/60'
                    : 'border-slate-800/80 bg-slate-950/80 hover:border-slate-700'">
                  <span *ngIf="cell.inMonth" class="text-xs font-mono font-bold text-white">{{ cell.dayNum }}</span>
                  <span
                    *ngIf="cell.inMonth && cell.meetings.length > 0"
                    class="badge badge-xs badge-success font-mono font-bold">
                    {{ cell.meetings.length }} 📍
                  </span>
                </button>
              </div>
            </div>
          </div>

          <!-- Meeting Points Cards List -->
          <div class="space-y-3">
            <div class="flex items-center justify-between flex-wrap gap-2">
              <h3 class="text-lg font-black text-white">
                📍 Puntos de Encuentro Publicados ({{ filteredCalendarMeetings().length }})
              </h3>
              <span *ngIf="selectedCalendarDate()" class="badge badge-sm badge-info font-mono">
                Filtrado por día: {{ selectedCalendarDate() }}
              </span>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              <article
                *ngFor="let m of filteredCalendarMeetings()"
                class="rounded-3xl border border-slate-800 bg-slate-900/90 p-5 space-y-3.5 shadow-xl flex flex-col justify-between">
                <div class="space-y-3">
                  <!-- Crystal Clear Meeting Banner -->
                  <div class="rounded-2xl border border-amber-500/40 bg-gradient-to-r from-amber-500/15 via-slate-950 to-sky-500/15 p-3.5 space-y-1.5">
                    <div class="flex items-center justify-between gap-2 flex-wrap">
                      <span class="badge badge-sm badge-warning text-slate-950 font-black">
                        📅 {{ m.dateYmd }} · ⏰ {{ m.meetingTime }}h
                      </span>
                      <span class="badge badge-sm badge-info font-bold">
                        🏔️ {{ m.resortName }}
                      </span>
                    </div>
                    <div class="text-sm font-black text-white leading-snug">
                      📍 PUNTO DE ENCUENTRO: {{ m.meetingPoint }}
                    </div>
                    <p *ngIf="m.meetingPointDetails" class="text-[11px] text-amber-200">
                      👁️ Referencia: {{ m.meetingPointDetails }}
                    </p>
                  </div>

                  <!-- Author Info -->
                  <div class="flex items-center gap-3">
                    <img [src]="m.userPhoto" [alt]="m.userName" class="w-11 h-11 rounded-xl object-cover border border-slate-700" />
                    <div class="min-w-0">
                      <div class="text-sm font-extrabold text-white truncate">
                        {{ m.userNationalityFlag }} {{ m.userName }}, {{ m.userAge }}
                      </div>
                      <div class="text-[11px] text-slate-400">
                        {{ m.userSex }} · {{ m.userNationality }}
                      </div>
                    </div>
                  </div>

                  <!-- Wants to meet summary -->
                  <div class="rounded-xl border border-slate-800 bg-slate-950 p-2.5 text-xs space-y-1">
                    <div *ngIf="m.wantsToMeet; else soloSkiTpl" class="text-emerald-300 font-bold">
                      🤝 Quiere conocer gente: {{ m.targetCompanionType }}
                      <div class="text-[11px] text-slate-300 font-normal mt-0.5">
                        Sexo: <strong>{{ m.targetSex }}</strong> · Edades: <strong>{{ m.targetAgeMin }}–{{ m.targetAgeMax }} años</strong>
                      </div>
                    </div>
                    <ng-template #soloSkiTpl>
                      <div class="text-slate-400">⛷️ Día publicado en agenda (solo informativo).</div>
                    </ng-template>
                    <p *ngIf="m.notes" class="text-slate-300 pt-1">{{ m.notes }}</p>
                  </div>

                  <div class="text-[11px] text-slate-400">
                    👥 Apuntados ({{ m.attendeeNames.length }}):
                    <span class="text-slate-200 font-semibold">{{ m.attendeeNames.join(', ') }}</span>
                  </div>
                </div>

                <div class="pt-2 border-t border-slate-800 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    (click)="community.toggleJoinCalendarMeeting(m.id)"
                    class="btn btn-xs font-extrabold flex-1"
                    [ngClass]="m.attendeeUids.includes(currentUid()) ? 'btn-outline btn-success' : 'btn-success text-slate-950'">
                    {{ m.attendeeUids.includes(currentUid()) ? '✓ Apuntado (Salir)' : '✋ Me apunto al Punto' }}
                  </button>
                  <button
                    *ngIf="m.userUid !== currentUid()"
                    type="button"
                    (click)="openChatByUid(m.userUid, m.userName, m.userEmail, m.userPhoto)"
                    class="btn btn-xs btn-info text-slate-950 font-bold">
                    💬 Chat 1a1
                  </button>
                  <button
                    *ngIf="m.userUid === currentUid() || auth.isAdmin()"
                    type="button"
                    (click)="community.deleteCalendarMeeting(m.id)"
                    class="btn btn-xs btn-ghost text-rose-400">
                    🗑️
                  </button>
                </div>
              </article>
            </div>
          </div>
        </section>

        <!-- ========================================================= -->
        <!-- TAB 4: ANUNCIOS DE ESQUIADAS EN GRUPO + CHAT (POINTS 3 & 4a) -->
        <!-- ========================================================= -->
        <section *ngIf="activeTab() === 'grupos'" class="space-y-6">
          <!-- Create Group Announcement Header + Toggle -->
          <div class="rounded-3xl border border-emerald-500/35 bg-slate-900/90 p-5 space-y-4">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span class="badge badge-xs badge-success font-mono font-bold mb-1">PUNTOS 3 &amp; 4 · ANUNCIOS GRUPALES</span>
                <h2 class="text-xl font-black text-white">📢 Esquiadas en Grupo para Conocerse</h2>
                <p class="text-xs text-slate-400">
                  Publica un anuncio con fechas, estación/lugar, rango de edades permitido, idiomas hablados y chatea directamente dentro de cada ficha de excursión.
                </p>
              </div>
              <button
                type="button"
                (click)="showCreateTripForm.set(!showCreateTripForm())"
                class="btn btn-sm btn-success text-slate-950 font-black shrink-0">
                {{ showCreateTripForm() ? '✕ Cerrar formulario' : '➕ Publicar Anuncio Grupal' }}
              </button>
            </div>

            <!-- Create Form -->
            <form *ngIf="showCreateTripForm()" (ngSubmit)="submitGroupTrip()" class="pt-4 border-t border-slate-800 space-y-3">
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label class="block text-[11px] font-bold text-slate-300 mb-1">Título del anuncio</label>
                  <input
                    type="text"
                    [(ngModel)]="tripForm.title"
                    name="tripTitle"
                    required
                    placeholder="Ej. Grupo joven esquí + après-ski en Gudauri"
                    class="input input-sm input-bordered w-full bg-slate-950 border-slate-700 text-white" />
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-slate-300 mb-1">Estación</label>
                  <select
                    [(ngModel)]="tripForm.resortSlug"
                    name="tripResort"
                    class="select select-sm select-bordered w-full bg-slate-950 border-slate-700 text-white">
                    <option *ngFor="let r of resorts" [value]="r.slug">{{ r.name }}</option>
                  </select>
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label class="block text-[11px] font-bold text-slate-300 mb-1">Lugar / Sector específico</label>
                  <input
                    type="text"
                    [(ngModel)]="tripForm.specificPlace"
                    name="tripPlace"
                    required
                    placeholder="Ej. New Gudauri / Sector Kobi"
                    class="input input-sm input-bordered w-full bg-slate-950 border-slate-700 text-white" />
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-amber-300 mb-1">📍 Punto de Encuentro</label>
                  <input
                    type="text"
                    [(ngModel)]="tripForm.meetingPoint"
                    name="tripMeetingPoint"
                    required
                    placeholder="Ej. Telecabina Gudaura"
                    class="input input-sm input-bordered w-full bg-slate-950 border-amber-500/40 text-white" />
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-slate-300 mb-1">⏰ Hora</label>
                  <input
                    type="time"
                    [(ngModel)]="tripForm.meetingTime"
                    name="tripTime"
                    required
                    class="input input-sm input-bordered w-full bg-slate-950 border-slate-700 text-white" />
                </div>
              </div>

              <div class="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
                <div>
                  <label class="block text-[10px] font-bold text-slate-300 mb-1">Fecha inicio</label>
                  <input type="date" [(ngModel)]="tripForm.startDateYmd" name="tripStart" required class="input input-xs input-bordered w-full bg-slate-950 border-slate-700 text-white" />
                </div>
                <div>
                  <label class="block text-[10px] font-bold text-slate-300 mb-1">Fecha fin</label>
                  <input type="date" [(ngModel)]="tripForm.endDateYmd" name="tripEnd" required class="input input-xs input-bordered w-full bg-slate-950 border-slate-700 text-white" />
                </div>
                <div>
                  <label class="block text-[10px] font-bold text-slate-300 mb-1">Edad Mín</label>
                  <input type="number" min="18" max="99" [(ngModel)]="tripForm.minAge" name="tripMinAge" class="input input-xs input-bordered w-full bg-slate-950 border-slate-700 text-white" />
                </div>
                <div>
                  <label class="block text-[10px] font-bold text-slate-300 mb-1">Edad Máx</label>
                  <input type="number" min="18" max="99" [(ngModel)]="tripForm.maxAge" name="tripMaxAge" class="input input-xs input-bordered w-full bg-slate-950 border-slate-700 text-white" />
                </div>
                <div>
                  <label class="block text-[10px] font-bold text-slate-300 mb-1">Público</label>
                  <select [(ngModel)]="tripForm.allowedSex" name="tripSex" class="select select-xs select-bordered w-full bg-slate-950 border-slate-700 text-white">
                    <option value="Mixto (Todos)">Mixto (Todos)</option>
                    <option value="Solo Mujeres">Solo Mujeres</option>
                    <option value="Solo Hombres">Solo Hombres</option>
                  </select>
                </div>
                <div>
                  <label class="block text-[10px] font-bold text-slate-300 mb-1">Plazas máx</label>
                  <input type="number" min="2" max="40" [(ngModel)]="tripForm.maxParticipants" name="tripMaxP" class="input input-xs input-bordered w-full bg-slate-950 border-slate-700 text-white" />
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label class="block text-[11px] font-bold text-slate-300 mb-1">Nivel recomendado</label>
                  <select [(ngModel)]="tripForm.skiLevel" name="tripLevel" class="select select-sm select-bordered w-full bg-slate-950 border-slate-700 text-white">
                    <option value="Todos los niveles">Todos los niveles</option>
                    <option value="Principiante">Principiante</option>
                    <option value="Intermedio">Intermedio</option>
                    <option value="Avanzado">Avanzado</option>
                    <option value="Freeride Experto">Freeride Experto</option>
                  </select>
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-slate-300 mb-1">Idiomas hablados en el grupo</label>
                  <div class="flex flex-wrap gap-1">
                    <button
                      *ngFor="let lang of languages.slice(0, 8)"
                      type="button"
                      (click)="toggleTripLanguage(lang)"
                      class="btn btn-xs font-bold"
                      [ngClass]="tripForm.spokenLanguages.includes(lang) ? 'btn-success text-slate-950' : 'btn-ghost border border-slate-700 text-slate-300'">
                      {{ lang }}
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label class="block text-[11px] font-bold text-slate-300 mb-1">Descripción de la excursión</label>
                <textarea
                  [(ngModel)]="tripForm.description"
                  name="tripDesc"
                  rows="2"
                  required
                  placeholder="Describe el plan, cómo llegar, alojamiento, ambiente del grupo..."
                  class="textarea textarea-bordered w-full bg-slate-950 border-slate-700 text-white text-xs"></textarea>
              </div>

              <button type="submit" class="btn btn-sm btn-success text-slate-950 font-black">
                🚀 Publicar Anuncio de Esquiada en Grupo
              </button>
            </form>

            <!-- Filters for Group Trips -->
            <div class="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
              <span class="text-[11px] font-bold text-slate-400">Filtrar anuncios:</span>
              <select
                [ngModel]="tripFilterResort()"
                (ngModelChange)="tripFilterResort.set($event)"
                class="select select-xs select-bordered bg-slate-950 border-slate-700 text-white">
                <option value="Todas">Todas las estaciones</option>
                <option *ngFor="let r of resorts" [value]="r.slug">{{ r.name }}</option>
              </select>
              <select
                [ngModel]="tripFilterLanguage()"
                (ngModelChange)="tripFilterLanguage.set($event)"
                class="select select-xs select-bordered bg-slate-950 border-slate-700 text-white">
                <option value="Todos">Todos los idiomas</option>
                <option *ngFor="let l of languages" [value]="l">{{ l }}</option>
              </select>
            </div>
          </div>

          <!-- Group Excursion Cards with Embedded Internal Chat -->
          <div class="grid grid-cols-1 xl:grid-cols-2 gap-5">
            <article
              *ngFor="let trip of filteredGroupTrips()"
              class="rounded-3xl border border-slate-800 bg-slate-900/90 p-5 space-y-4 shadow-xl flex flex-col justify-between">
              <div class="space-y-3">
                <div class="flex items-start justify-between gap-3">
                  <div class="flex items-center gap-3 min-w-0">
                    <img [src]="trip.organizerPhoto" [alt]="trip.organizerName" class="w-12 h-12 rounded-xl object-cover border border-slate-700 shrink-0" />
                    <div class="min-w-0">
                      <h3 class="text-base sm:text-lg font-black text-white leading-snug">{{ trip.title }}</h3>
                      <p class="text-[11px] text-slate-400">
                        Organiza: <strong class="text-slate-200">{{ trip.organizerFlag }} {{ trip.organizerName }}</strong>
                      </p>
                    </div>
                  </div>
                  <span class="badge badge-sm badge-info font-mono font-bold shrink-0">
                    👥 {{ trip.participants.length }}/{{ trip.maxParticipants }}
                  </span>
                </div>

                <p class="text-xs sm:text-sm text-slate-300 leading-relaxed">{{ trip.description }}</p>

                <!-- Key Badges -->
                <div class="flex flex-wrap gap-1.5">
                  <span class="badge badge-xs badge-warning text-slate-950 font-bold">
                    📅 {{ trip.startDateYmd }} → {{ trip.endDateYmd }}
                  </span>
                  <span class="badge badge-xs badge-info font-bold">
                    🏔️ {{ trip.resortName }} ({{ trip.specificPlace }})
                  </span>
                  <span class="badge badge-xs badge-success font-bold">
                    🎂 {{ trip.minAge }}–{{ trip.maxAge }} años
                  </span>
                  <span class="badge badge-xs badge-ghost border-slate-700 text-pink-300">
                    {{ trip.allowedSex }}
                  </span>
                  <span class="badge badge-xs badge-ghost border-slate-700 text-sky-300">
                    🎿 {{ trip.skiLevel }}
                  </span>
                  <span *ngFor="let lang of trip.spokenLanguages" class="badge badge-xs badge-ghost border-slate-700 text-emerald-300">
                    🗣️ {{ lang }}
                  </span>
                </div>

                <!-- Meeting point -->
                <div class="rounded-xl border border-amber-500/30 bg-slate-950 px-3 py-2 text-xs text-amber-200">
                  <strong>📍 Punto de encuentro:</strong> {{ trip.meetingPoint }} · <strong>⏰ {{ trip.meetingTime }}h</strong>
                </div>

                <!-- Participants list -->
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="text-[10px] font-bold uppercase text-slate-400 mr-1">Apuntados:</span>
                  <span
                    *ngFor="let p of trip.participants"
                    class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] text-slate-200">
                    <img [src]="p.photo" [alt]="p.name" class="w-4 h-4 rounded-full object-cover" />
                    <span>{{ p.name }} ({{ p.age }})</span>
                  </span>
                </div>

                <!-- Action Buttons -->
                <div class="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    (click)="community.toggleJoinGroupTrip(trip.id)"
                    class="btn btn-xs font-extrabold"
                    [ngClass]="isJoinedInTrip(trip) ? 'btn-outline btn-success' : 'btn-success text-slate-950'">
                    {{ isJoinedInTrip(trip) ? '✓ Inscrito en el grupo' : '✋ Unirme a la esquiada' }}
                  </button>
                  <button
                    *ngIf="trip.organizerUid !== currentUid()"
                    type="button"
                    (click)="openChatByUid(trip.organizerUid, trip.organizerName, trip.organizerEmail, trip.organizerPhoto)"
                    class="btn btn-xs btn-outline btn-info font-bold">
                    💬 Chat 1a1 Organizador
                  </button>
                  <button
                    *ngIf="trip.organizerUid === currentUid() || auth.isAdmin()"
                    type="button"
                    (click)="community.deleteGroupTrip(trip.id)"
                    class="btn btn-xs btn-ghost text-rose-400 ml-auto">
                    🗑️ Eliminar
                  </button>
                </div>
              </div>

              <!-- EMBEDDED INTERNAL GROUP CHAT (POINT 4a) -->
              <div class="rounded-2xl border border-indigo-500/30 bg-slate-950 p-3.5 space-y-2.5">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-[11px] font-black uppercase tracking-wider text-indigo-300">
                    💬 Chat Interno de la Excursión ({{ community.getGroupMessagesForTrip(trip.id).length }})
                  </span>
                </div>

                <div class="space-y-2 max-h-48 overflow-y-auto pr-1">
                  <div
                    *ngIf="community.getGroupMessagesForTrip(trip.id).length === 0"
                    class="text-[11px] text-slate-500 italic">
                    Aún no hay mensajes. ¡Rompe el hielo y saluda al grupo!
                  </div>
                  <div
                    *ngFor="let msg of community.getGroupMessagesForTrip(trip.id)"
                    class="flex items-start gap-2 text-xs">
                    <img [src]="msg.senderPhoto" [alt]="msg.senderName" class="w-6 h-6 rounded-full object-cover shrink-0 mt-0.5" />
                    <div class="min-w-0 flex-1 rounded-xl bg-slate-900 border border-slate-800 px-2.5 py-1.5">
                      <div class="flex items-center justify-between gap-2">
                        <span class="font-bold text-sky-300 text-[11px]">{{ msg.senderName }}</span>
                        <span class="text-[9px] font-mono text-slate-500">{{ msg.createdAtIso | date:'dd/MM HH:mm' }}</span>
                      </div>
                      <p class="text-slate-200 leading-snug mt-0.5">{{ msg.text }}</p>
                    </div>
                  </div>
                </div>

                <form (ngSubmit)="sendTripInlineMessage(trip.id)" class="flex items-center gap-2">
                  <input
                    type="text"
                    [ngModel]="getTripDraft(trip.id)"
                    (ngModelChange)="setTripDraft(trip.id, $event)"
                    [name]="'tripMsg-' + trip.id"
                    placeholder="Escribe en el chat del grupo..."
                    class="input input-xs input-bordered flex-1 bg-slate-900 border-slate-700 text-white" />
                  <button type="submit" class="btn btn-xs btn-primary font-bold">Enviar</button>
                </form>
              </div>
            </article>
          </div>
        </section>

        <!-- ========================================================= -->
        <!-- TAB 5: CHATS 1 A 1 & SOLICITUDES + GRUPOS (POINTS 4 & 6)  -->
        <!-- ========================================================= -->
        <section *ngIf="activeTab() === 'chats'" class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <!-- Left Conversations List -->
          <div class="lg:col-span-4 rounded-3xl border border-slate-800 bg-slate-900/90 p-4 space-y-4 shadow-xl">
            <!-- Incoming Swipe Right Contacts -->
            <div class="space-y-2">
              <div class="text-[11px] font-black uppercase tracking-wider text-emerald-300">
                💌 Quieren Contactar Contigo ({{ community.incomingContactRequests().length }})
              </div>
              <div *ngIf="community.incomingContactRequests().length === 0" class="text-[11px] text-slate-500">
                Sin solicitudes nuevas.
              </div>
              <div class="space-y-1.5">
                <button
                  *ngFor="let req of community.incomingContactRequests()"
                  type="button"
                  (click)="openDirectChatWith(req.profile)"
                  class="w-full flex items-center gap-2.5 p-2 rounded-xl border text-left transition-all"
                  [ngClass]="activeDirectPartner()?.uid === req.profile.uid && chatWindowMode() === 'direct'
                    ? 'border-emerald-400 bg-emerald-500/15'
                    : 'border-slate-800 bg-slate-950 hover:border-slate-700'">
                  <img [src]="req.profile.photos[0]" [alt]="req.profile.displayName" class="w-10 h-10 rounded-xl object-cover shrink-0" />
                  <div class="min-w-0 flex-1">
                    <div class="text-xs font-extrabold text-white truncate">
                      {{ req.profile.nationalityFlag }} {{ req.profile.displayName }}
                    </div>
                    <div class="text-[10px] text-emerald-300">Swipe Right · Abrir chat 1 a 1</div>
                  </div>
                </button>
              </div>
            </div>

            <!-- Active 1-on-1 Chats -->
            <div class="space-y-2 pt-2 border-t border-slate-800">
              <div class="text-[11px] font-black uppercase tracking-wider text-sky-300">
                💬 Conversaciones Privadas 1 a 1 ({{ community.myDirectThreads().length }})
              </div>
              <div *ngIf="community.myDirectThreads().length === 0" class="text-[11px] text-slate-500">
                Selecciona cualquier perfil o haz Swipe Right para chatear 1 a 1.
              </div>
              <div class="space-y-1.5">
                <button
                  *ngFor="let thread of community.myDirectThreads()"
                  type="button"
                  (click)="selectDirectThread(thread)"
                  class="w-full flex items-center gap-2.5 p-2 rounded-xl border text-left transition-all"
                  [ngClass]="activeDirectPartner()?.uid === getThreadPartner(thread).uid && chatWindowMode() === 'direct'
                    ? 'border-sky-400 bg-sky-500/15'
                    : 'border-slate-800 bg-slate-950 hover:border-slate-700'">
                  <img [src]="getThreadPartner(thread).photo" [alt]="getThreadPartner(thread).name" class="w-10 h-10 rounded-xl object-cover shrink-0" />
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center justify-between gap-1">
                      <span class="text-xs font-extrabold text-white truncate">{{ getThreadPartner(thread).name }}</span>
                      <span class="badge badge-xs badge-ghost font-mono">{{ thread.messageCount }}</span>
                    </div>
                    <div class="text-[11px] text-slate-400 truncate">{{ thread.lastMessage.text }}</div>
                  </div>
                </button>
              </div>
            </div>

            <!-- Group Excursion Chats -->
            <div class="space-y-2 pt-2 border-t border-slate-800">
              <div class="text-[11px] font-black uppercase tracking-wider text-indigo-300">
                👥 Chats de Excursiones Grupales ({{ community.groupTrips().length }})
              </div>
              <div class="space-y-1.5 max-h-48 overflow-y-auto">
                <button
                  *ngFor="let trip of community.groupTrips()"
                  type="button"
                  (click)="selectGroupChat(trip)"
                  class="w-full flex items-center justify-between gap-2 p-2 rounded-xl border text-left transition-all"
                  [ngClass]="activeGroupTripChat()?.id === trip.id && chatWindowMode() === 'group'
                    ? 'border-indigo-400 bg-indigo-500/15'
                    : 'border-slate-800 bg-slate-950 hover:border-slate-700'">
                  <div class="min-w-0">
                    <div class="text-xs font-bold text-white truncate">{{ trip.title }}</div>
                    <div class="text-[10px] text-slate-400 truncate">{{ trip.resortName }} · {{ trip.startDateYmd }}</div>
                  </div>
                  <span class="badge badge-xs badge-info font-mono shrink-0">
                    {{ community.getGroupMessagesForTrip(trip.id).length }}
                  </span>
                </button>
              </div>
            </div>
          </div>

          <!-- Right Chat Window -->
          <div class="lg:col-span-8 rounded-3xl border border-slate-800 bg-slate-900/90 overflow-hidden shadow-2xl flex flex-col min-h-[520px]">
            <!-- Direct 1-on-1 Chat View -->
            <ng-container *ngIf="chatWindowMode() === 'direct' && activeDirectPartner() as partner; else groupOrEmptyChatTpl">
              <div class="px-5 py-3.5 border-b border-slate-800 bg-slate-950 flex items-center justify-between gap-3 flex-wrap">
                <div class="flex items-center gap-3 min-w-0">
                  <img [src]="partner.photos[0]" [alt]="partner.displayName" class="w-11 h-11 rounded-xl object-cover border border-slate-700" />
                  <div class="min-w-0">
                    <div class="text-sm font-black text-white truncate">
                      {{ partner.nationalityFlag }} {{ partner.displayName }}, {{ partner.age }}
                    </div>
                    <div class="text-[11px] text-slate-400 truncate">
                      {{ partner.sex }} · {{ partner.discipline }} · Chat Privado 1 a 1
                    </div>
                  </div>
                </div>
                <div class="flex items-center gap-2">
                  <button type="button" (click)="inspectProfile.set(partner)" class="btn btn-xs btn-outline btn-info">
                    👁️ Ver Perfil
                  </button>
                  <button
                    type="button"
                    (click)="blockSkierProfile(partner)"
                    class="btn btn-xs btn-outline btn-error">
                    🚫 Bloquear
                  </button>
                </div>
              </div>

              <div class="flex-1 p-5 space-y-3 overflow-y-auto max-h-[420px]">
                <div *ngIf="activeDirectChatMessages().length === 0" class="text-center text-xs text-slate-500 py-12">
                  Empieza la conversación con {{ partner.displayName }}. ¡Dile qué días subes a pistas!
                </div>
                <div
                  *ngFor="let msg of activeDirectChatMessages()"
                  class="flex"
                  [ngClass]="msg.senderUid === currentUid() ? 'justify-end' : 'justify-start'">
                  <div
                    class="max-w-[78%] rounded-2xl px-3.5 py-2.5 text-xs space-y-1 shadow"
                    [ngClass]="msg.senderUid === currentUid()
                      ? 'bg-sky-500 text-slate-950 font-semibold'
                      : 'bg-slate-950 border border-slate-800 text-slate-100'">
                    <div class="flex items-center justify-between gap-3 text-[10px] opacity-75">
                      <span class="font-bold">{{ msg.senderName }}</span>
                      <span class="font-mono">{{ msg.createdAtIso | date:'dd/MM HH:mm' }}</span>
                    </div>
                    <p class="leading-relaxed">{{ msg.text }}</p>
                  </div>
                </div>
              </div>

              <form (ngSubmit)="sendDirectChatMessage()" class="p-4 border-t border-slate-800 bg-slate-950 flex items-center gap-2">
                <input
                  type="text"
                  [(ngModel)]="directChatDraft"
                  name="directDraft"
                  placeholder="Escribe un mensaje privado 1 a 1..."
                  class="input input-sm input-bordered flex-1 bg-slate-900 border-slate-700 text-white" />
                <button type="submit" class="btn btn-sm btn-info text-slate-950 font-black">
                  Enviar ✈️
                </button>
              </form>
            </ng-container>

            <ng-template #groupOrEmptyChatTpl>
              <ng-container *ngIf="chatWindowMode() === 'group' && activeGroupTripChat() as gTrip; else emptyChatWindowTpl">
                <div class="px-5 py-3.5 border-b border-slate-800 bg-slate-950 flex items-center justify-between gap-3">
                  <div>
                    <div class="text-sm font-black text-white">{{ gTrip.title }}</div>
                    <div class="text-[11px] text-slate-400">
                      🏔️ {{ gTrip.resortName }} · 📅 {{ gTrip.startDateYmd }} → {{ gTrip.endDateYmd }} · 👥 {{ gTrip.participants.length }} miembros
                    </div>
                  </div>
                </div>

                <div class="flex-1 p-5 space-y-3 overflow-y-auto max-h-[420px]">
                  <div
                    *ngFor="let msg of community.getGroupMessagesForTrip(gTrip.id)"
                    class="flex items-start gap-2.5"
                    [ngClass]="msg.senderUid === currentUid() ? 'flex-row-reverse' : ''">
                    <img [src]="msg.senderPhoto" [alt]="msg.senderName" class="w-8 h-8 rounded-full object-cover shrink-0" />
                    <div
                      class="max-w-[75%] rounded-2xl px-3.5 py-2 text-xs space-y-1"
                      [ngClass]="msg.senderUid === currentUid()
                        ? 'bg-indigo-500 text-white'
                        : 'bg-slate-950 border border-slate-800 text-slate-100'">
                      <div class="flex items-center justify-between gap-3 text-[10px] opacity-80">
                        <span class="font-bold">{{ msg.senderName }}</span>
                        <span class="font-mono">{{ msg.createdAtIso | date:'dd/MM HH:mm' }}</span>
                      </div>
                      <p>{{ msg.text }}</p>
                    </div>
                  </div>
                </div>

                <form (ngSubmit)="sendMessengerGroupMessage(gTrip.id)" class="p-4 border-t border-slate-800 bg-slate-950 flex items-center gap-2">
                  <input
                    type="text"
                    [(ngModel)]="messengerGroupDraft"
                    name="groupMessengerDraft"
                    placeholder="Escribe al grupo de la excursión..."
                    class="input input-sm input-bordered flex-1 bg-slate-900 border-slate-700 text-white" />
                  <button type="submit" class="btn btn-sm btn-primary font-black">Enviar ✈️</button>
                </form>
              </ng-container>

              <ng-template #emptyChatWindowTpl>
                <div class="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
                  <div class="text-4xl">💬🎿</div>
                  <h3 class="text-lg font-black text-white">Selecciona una conversación o solicitud</h3>
                  <p class="text-xs text-slate-400 max-w-sm">
                    Elige a alguien de "Quieren contactar contigo", una conversación 1 a 1 o un chat de excursión en grupo en la columna izquierda.
                  </p>
                </div>
              </ng-template>
            </ng-template>
          </div>
        </section>

        <!-- ========================================================= -->
        <!-- TAB 6: TODOS LOS PERFILES & ESTADÍSTICAS (POINT 7)        -->
        <!-- ========================================================= -->
        <section *ngIf="activeTab() === 'estadisticas'" class="space-y-6">
          <!-- KPI Row -->
          <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
            <div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
              <div class="text-[11px] font-black uppercase text-purple-300">Cantidad de Perfiles</div>
              <div class="text-3xl font-black text-white font-mono mt-1">{{ community.profileStats().totalProfiles }}</div>
              <div class="text-[11px] text-slate-400">Esquiadores registrados</div>
            </div>
            <div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
              <div class="text-[11px] font-black uppercase text-sky-300">Edad Media</div>
              <div class="text-3xl font-black text-sky-300 font-mono mt-1">{{ community.profileStats().avgAge }}</div>
              <div class="text-[11px] text-slate-400">años de media</div>
            </div>
            <div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
              <div class="text-[11px] font-black uppercase text-emerald-300">Nacionalidades</div>
              <div class="text-3xl font-black text-emerald-300 font-mono mt-1">{{ community.profileStats().totalNationalities }}</div>
              <div class="text-[11px] text-slate-400">países representados</div>
            </div>
            <div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
              <div class="text-[11px] font-black uppercase text-pink-300">Mujeres / Hombres</div>
              <div class="text-lg font-black text-white font-mono mt-1">
                {{ sexCount('Mujer') }} ♀ · {{ sexCount('Hombre') }} ♂
              </div>
              <div class="text-[11px] text-slate-400">{{ sexCount('No binario') }} No binario</div>
            </div>
            <div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
              <div class="text-[11px] font-black uppercase text-amber-300">Idiomas Activos</div>
              <div class="text-3xl font-black text-amber-300 font-mono mt-1">{{ community.profileStats().totalLanguages }}</div>
              <div class="text-[11px] text-slate-400">idiomas en comunidad</div>
            </div>
          </div>

          <!-- 3 Charts (Age, Sex, Nationality) -->
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div class="lg:col-span-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-4 space-y-2">
              <h3 class="text-sm font-extrabold text-white">🎂 Clasificación por Edad</h3>
              <div class="h-56 w-full">
                <canvas baseChart type="bar" [data]="ageStatsChartData()" [options]="barChartOptions"></canvas>
              </div>
            </div>

            <div class="lg:col-span-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-4 space-y-2">
              <h3 class="text-sm font-extrabold text-white">⚧️ Clasificación por Sexo</h3>
              <div class="h-56 w-full">
                <canvas baseChart type="doughnut" [data]="sexStatsChartData()" [options]="doughnutChartOptions"></canvas>
              </div>
            </div>

            <div class="lg:col-span-5 rounded-2xl border border-slate-800 bg-slate-900/90 p-4 space-y-2">
              <h3 class="text-sm font-extrabold text-white">🌍 Clasificación por Nacionalidad</h3>
              <div class="h-56 w-full">
                <canvas baseChart type="bar" [data]="nationalityStatsChartData()" [options]="horizontalBarOptions"></canvas>
              </div>
            </div>
          </div>

          <!-- Interactive Breakdown Chips + Directory Filter -->
          <div class="rounded-3xl border border-slate-800 bg-slate-900/90 p-5 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 class="text-lg font-black text-white">
                  👥 Todos los Perfiles ({{ filteredDirectoryProfiles().length }} de {{ community.profiles().length }})
                </h3>
                <p class="text-xs text-slate-400">Filtra y clasifica por edad, sexo, nacionalidad o idioma.</p>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <select
                  [ngModel]="dirFilterSex()"
                  (ngModelChange)="dirFilterSex.set($event)"
                  class="select select-xs select-bordered bg-slate-950 border-slate-700 text-white">
                  <option value="Todos">Todos los sexos</option>
                  <option value="Mujer">Mujer</option>
                  <option value="Hombre">Hombre</option>
                  <option value="No binario">No binario</option>
                </select>
                <select
                  [ngModel]="dirFilterAgeBracket()"
                  (ngModelChange)="dirFilterAgeBracket.set($event)"
                  class="select select-xs select-bordered bg-slate-950 border-slate-700 text-white">
                  <option value="Todas">Todas las edades</option>
                  <option value="18-24">18-24 años</option>
                  <option value="25-30">25-30 años</option>
                  <option value="31-38">31-38 años</option>
                  <option value="39-48">39-48 años</option>
                  <option value="49+">49+ años</option>
                </select>
                <select
                  [ngModel]="dirFilterNationality()"
                  (ngModelChange)="dirFilterNationality.set($event)"
                  class="select select-xs select-bordered bg-slate-950 border-slate-700 text-white">
                  <option value="Todas">Todas las nacionalidades</option>
                  <option *ngFor="let nat of community.profileStats().byNationality" [value]="nat.nationality">
                    {{ nat.flag }} {{ nat.nationality }} ({{ nat.count }})
                  </option>
                </select>
                <input
                  type="text"
                  [ngModel]="dirSearch()"
                  (ngModelChange)="dirSearch.set($event)"
                  placeholder="Buscar nombre, idioma..."
                  class="input input-xs input-bordered bg-slate-950 border-slate-700 text-white w-44" />
              </div>
            </div>

            <!-- Nationality summary chips -->
            <div class="flex flex-wrap gap-1.5">
              <button
                type="button"
                (click)="dirFilterNationality.set('Todas')"
                class="badge badge-sm cursor-pointer"
                [ngClass]="dirFilterNationality() === 'Todas' ? 'badge-info font-bold' : 'badge-ghost border-slate-700'">
                Todas ({{ community.profiles().length }})
              </button>
              <button
                *ngFor="let nat of community.profileStats().byNationality"
                type="button"
                (click)="dirFilterNationality.set(nat.nationality)"
                class="badge badge-sm cursor-pointer"
                [ngClass]="dirFilterNationality() === nat.nationality ? 'badge-info font-bold' : 'badge-ghost border-slate-700'">
                {{ nat.flag }} {{ nat.nationality }}: {{ nat.count }} ({{ nat.pct }}%)
              </button>
            </div>

            <!-- Directory Cards Grid -->
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              <article
                *ngFor="let p of filteredDirectoryProfiles()"
                class="rounded-2xl border border-slate-800 bg-slate-950 overflow-hidden flex flex-col justify-between">
                <div>
                  <div class="relative h-44 bg-slate-900">
                    <img [src]="p.photos[0]" [alt]="p.displayName" class="w-full h-full object-cover" />
                    <div class="absolute top-2 left-2 flex gap-1">
                      <span class="badge badge-xs bg-slate-950/85 border-slate-700 text-white">
                        {{ p.nationalityFlag }} {{ p.nationality }}
                      </span>
                    </div>
                    <span class="absolute top-2 right-2 badge badge-xs bg-slate-950/85 border-sky-500/40 text-sky-300 font-mono">
                      📷 {{ p.photos.length }} · 🎬 {{ p.videos.length }}
                    </span>
                    <div class="absolute bottom-0 inset-x-0 bg-gradient-to-t from-slate-950 p-2.5">
                      <div class="text-sm font-black text-white">{{ p.displayName }}, {{ p.age }}</div>
                      <div class="text-[10px] text-sky-300">{{ p.sex }} · {{ p.discipline }} · {{ resortName(p.favoriteResort) }}</div>
                    </div>
                  </div>
                  <div class="p-3 space-y-2">
                    <p class="text-xs text-slate-300 line-clamp-2">{{ p.bio }}</p>
                    <div class="flex flex-wrap gap-1">
                      <span *ngFor="let lang of p.languages" class="badge badge-xs badge-ghost border-slate-800 text-[10px]">
                        {{ lang }}
                      </span>
                    </div>
                  </div>
                </div>

                <div class="p-3 pt-0 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    (click)="inspectProfile.set(p)"
                    class="btn btn-xs btn-ghost border border-slate-800 text-slate-200 flex-1">
                    👁️ Ver
                  </button>
                  <button
                    *ngIf="p.uid !== currentUid()"
                    type="button"
                    (click)="swipeCandidate(p, 'right')"
                    class="btn btn-xs btn-success text-slate-950 font-bold">
                    💚
                  </button>
                  <button
                    *ngIf="p.uid !== currentUid()"
                    type="button"
                    (click)="openDirectChatWith(p)"
                    class="btn btn-xs btn-info text-slate-950 font-bold">
                    💬
                  </button>
                  <button
                    *ngIf="p.uid !== currentUid()"
                    type="button"
                    (click)="blockSkierProfile(p)"
                    class="btn btn-xs btn-outline btn-error">
                    🚫
                  </button>
                </div>
              </article>
            </div>
          </div>
        </section>
      </ng-container>

      <!-- PROFILE INSPECTION MODAL -->
      <div
        *ngIf="inspectProfile() as prof"
        (click)="inspectProfile.set(null)"
        class="fixed inset-0 z-[1000] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6">
        <div
          (click)="$event.stopPropagation()"
          class="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border border-sky-500/35 bg-slate-900 shadow-2xl">
          <div class="px-5 py-4 border-b border-slate-800 bg-slate-950 flex items-center justify-between gap-3 sticky top-0 z-10">
            <div class="font-black text-white text-base sm:text-lg">
              {{ prof.nationalityFlag }} {{ prof.displayName }}, {{ prof.age }} · {{ prof.sex }}
            </div>
            <button type="button" (click)="inspectProfile.set(null)" class="btn btn-sm btn-circle btn-ghost text-slate-400">
              ✕
            </button>
          </div>
          <div class="p-5 space-y-4">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <img *ngFor="let ph of prof.photos" [src]="ph" [alt]="prof.displayName" class="w-full h-48 object-cover rounded-2xl border border-slate-800" />
            </div>

            <div *ngIf="prof.videos.length > 0" class="space-y-2">
              <h4 class="text-xs font-black uppercase text-sky-300">🎬 Vídeos del Perfil</h4>
              <div *ngFor="let v of prof.videos" class="rounded-2xl border border-slate-800 bg-slate-950 p-3 space-y-2">
                <div class="text-xs font-bold text-white">{{ v.title }}</div>
                <video *ngIf="v.kind === 'mp4'" [src]="v.url" controls class="w-full max-h-60 rounded-xl bg-black"></video>
                <iframe
                  *ngIf="v.kind === 'youtube' && v.youtubeId"
                  [src]="safeYoutubeEmbed(v.youtubeId)"
                  class="w-full h-56 rounded-xl"
                  title="Vídeo"
                  frameborder="0"
                  allowfullscreen>
                </iframe>
              </div>
            </div>

            <p class="text-sm text-slate-200">{{ prof.bio }}</p>

            <div class="rounded-2xl border border-slate-800 bg-slate-950 p-3.5 text-xs space-y-1">
              <div class="font-bold text-pink-300">💘 Busca: {{ prof.lookingFor.targetSex }} ({{ prof.lookingFor.minAge }}–{{ prof.lookingFor.maxAge }} años) · {{ prof.lookingFor.companionType }}</div>
              <div class="text-slate-300">🗣️ Idiomas: {{ prof.languages.join(', ') }}</div>
              <div class="text-slate-300">🏔️ Estación favorita: {{ resortName(prof.favoriteResort) }} · {{ prof.discipline }} ({{ prof.level }})</div>
            </div>

            <div *ngIf="prof.uid !== currentUid()" class="flex flex-wrap gap-2">
              <button type="button" (click)="swipeCandidate(prof, 'right'); inspectProfile.set(null)" class="btn btn-sm btn-success text-slate-950 font-black flex-1">
                💚 Swipe Right
              </button>
              <button type="button" (click)="openDirectChatWith(prof); inspectProfile.set(null)" class="btn btn-sm btn-info text-slate-950 font-black flex-1">
                💬 Chatear 1 a 1
              </button>
              <button type="button" (click)="blockSkierProfile(prof); inspectProfile.set(null)" class="btn btn-sm btn-outline btn-error">
                🚫 Bloquear
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class ComunidadComponent {
  public readonly auth = inject(AuthService);
  public readonly community = inject(CommunityService);
  private readonly sanitizer = inject(DomSanitizer);

  public readonly resorts = GEORGIA_RESORTS;
  public readonly nationalities = NATIONALITY_OPTIONS;
  public readonly languages = COMMUNITY_LANGUAGES;

  public activeTab = signal<ComunidadTab>('swipe');
  public feedbackMsg = signal<string>('');
  public inspectProfile = signal<SkierProfile | null>(null);

  // Swipe filters & state
  public swipeFilterSex = signal<TargetGenderPreference>('Todos');
  public swipeFilterMinAge = signal<number>(18);
  public swipeFilterMaxAge = signal<number>(99);
  public swipeFilterNationality = signal<string>('Todas');
  public swipeFilterLanguage = signal<string>('Todos');
  public swipeFilterResort = signal<string>('Todas');
  public skippedThisSession = signal<string[]>([]);
  public cardMediaIdx = signal<number>(0);

  // Profile editor state
  public mediaUploading = signal<boolean>(false);
  public savingProfile = signal<boolean>(false);
  public profilePhotos = signal<string[]>([]);
  public profileVideos = signal<SkierVideoItem[]>([]);
  public profileForm = {
    displayName: '',
    age: 29,
    sex: 'Hombre' as SkierGender,
    nationality: 'España',
    languages: ['Español', 'Inglés'] as string[],
    discipline: 'Esquí' as SkierProfile['discipline'],
    level: 'Intermedio' as SkierProfile['level'],
    favoriteResort: 'gudauri' as ResortSlug,
    bio: '',
    lookingFor: {
      targetSex: 'Todos' as TargetGenderPreference,
      minAge: 21,
      maxAge: 45,
      targetNationalities: [] as string[],
      targetLanguages: [] as string[],
      companionType: 'Ambos' as SkierProfile['lookingFor']['companionType'],
      description: '',
    },
  };

  // Calendar state
  public calendarMonthYm = signal<'2026-12' | '2027-01'>('2026-12');
  public selectedCalendarDate = signal<string>('');
  public calendarFilterResort = signal<string>('Todas');
  public calForm = {
    resortSlug: 'gudauri' as ResortSlug,
    dateYmd: '2026-12-06',
    meetingTime: '09:30',
    meetingPoint: 'Taquilla Telecabina Gudaura (New Gudauri)',
    meetingPointDetails: '',
    wantsToMeet: true,
    targetSex: 'Todos' as TargetGenderPreference,
    targetAgeMin: 22,
    targetAgeMax: 45,
    targetCompanionType: 'Indiferente (1 a 1 o Grupo)' as SkiCalendarMeeting['targetCompanionType'],
    notes: '',
  };

  // Group excursions state
  public showCreateTripForm = signal<boolean>(false);
  public tripFilterResort = signal<string>('Todas');
  public tripFilterLanguage = signal<string>('Todos');
  public tripChatDrafts = signal<Record<string, string>>({});
  public tripForm = {
    title: '',
    description: '',
    resortSlug: 'gudauri' as ResortSlug,
    specificPlace: 'New Gudauri / Telecabina Gudaura',
    meetingPoint: 'Taquilla Telecabina Gudaura',
    meetingTime: '09:15',
    startDateYmd: '2026-12-12',
    endDateYmd: '2026-12-14',
    minAge: 21,
    maxAge: 45,
    allowedSex: 'Mixto (Todos)' as GroupSkiAnnouncement['allowedSex'],
    spokenLanguages: ['Español', 'Inglés'] as string[],
    skiLevel: 'Intermedio' as GroupSkiAnnouncement['skiLevel'],
    maxParticipants: 8,
  };

  // Messenger state
  public chatWindowMode = signal<'direct' | 'group'>('direct');
  public activeDirectPartner = signal<SkierProfile | null>(null);
  public activeGroupTripChat = signal<GroupSkiAnnouncement | null>(null);
  public directChatDraft = '';
  public messengerGroupDraft = '';

  // Directory & Stats state
  public dirFilterSex = signal<string>('Todos');
  public dirFilterAgeBracket = signal<string>('Todas');
  public dirFilterNationality = signal<string>('Todas');
  public dirSearch = signal<string>('');

  public currentUid(): string {
    return this.auth.currentUser()?.uid || '';
  }

  public resortName(slug: ResortSlug): string {
    return RESORTS_BY_SLUG[slug]?.name || slug;
  }

  public safeYoutubeEmbed(youtubeId: string): SafeResourceUrl {
    return this.sanitizer.bypassSecurityTrustResourceUrl(
      `https://www.youtube.com/embed/${youtubeId}?rel=0`
    );
  }

  // SWIPE DECK COMPUTEDS
  public readonly filteredSwipeDeck = computed<SkierProfile[]>(() => {
    const uid = this.currentUid();
    const mySwipedIds = new Set(
      this.community
        .swipes()
        .filter((s) => s.fromUid === uid)
        .map((s) => s.toUid)
    );
    const skipped = new Set(this.skippedThisSession());
    const sex = this.swipeFilterSex();
    const minA = this.swipeFilterMinAge();
    const maxA = this.swipeFilterMaxAge();
    const nat = this.swipeFilterNationality();
    const lang = this.swipeFilterLanguage();
    const res = this.swipeFilterResort();

    return this.community.profiles().filter((p) => {
      if (p.uid === uid) return false;
      if (this.community.isBlockedBetween(uid, p.uid)) return false;
      if (mySwipedIds.has(p.uid) || skipped.has(p.uid)) return false;
      if (sex !== 'Todos' && p.sex !== sex) return false;
      if (p.age < minA || p.age > maxA) return false;
      if (nat !== 'Todas' && p.nationality !== nat) return false;
      if (lang !== 'Todos' && !(p.languages || []).includes(lang)) return false;
      if (res !== 'Todas' && p.favoriteResort !== res) return false;
      return true;
    });
  });

  public readonly activeSwipeCandidate = computed<SkierProfile | null>(() => {
    return this.filteredSwipeDeck()[0] || null;
  });

  public getProfileMediaSlides(profile: SkierProfile): Array<{
    type: 'photo' | 'mp4' | 'youtube';
    url: string;
    safeUrl?: SafeResourceUrl;
  }> {
    const slides: Array<{ type: 'photo' | 'mp4' | 'youtube'; url: string; safeUrl?: SafeResourceUrl }> = [];
    for (const ph of profile.photos || []) {
      slides.push({ type: 'photo', url: ph });
    }
    for (const v of profile.videos || []) {
      if (v.kind === 'youtube' && v.youtubeId) {
        slides.push({ type: 'youtube', url: v.url, safeUrl: this.safeYoutubeEmbed(v.youtubeId) });
      } else {
        slides.push({ type: 'mp4', url: v.url });
      }
    }
    if (slides.length === 0) {
      slides.push({ type: 'photo', url: '/mta-media/gallery-988ad068defb4dce82b59c3fa2e04ccf.jpg' });
    }
    return slides;
  }

  public activeMediaSlide(profile: SkierProfile): { type: 'photo' | 'mp4' | 'youtube'; url: string; safeUrl?: SafeResourceUrl } {
    const slides = this.getProfileMediaSlides(profile);
    const idx = Math.min(this.cardMediaIdx(), slides.length - 1);
    return slides[Math.max(0, idx)];
  }

  public prevCardMedia(profile: SkierProfile): void {
    const len = this.getProfileMediaSlides(profile).length;
    this.cardMediaIdx.set((this.cardMediaIdx() - 1 + len) % len);
  }

  public nextCardMedia(profile: SkierProfile): void {
    const len = this.getProfileMediaSlides(profile).length;
    this.cardMediaIdx.set((this.cardMediaIdx() + 1) % len);
  }

  public selectVideoSlide(profile: SkierProfile, videoIndex: number): void {
    const photoCount = (profile.photos || []).length;
    this.cardMediaIdx.set(photoCount + videoIndex);
  }

  public async swipeCandidate(profile: SkierProfile, direction: 'right' | 'left'): Promise<void> {
    this.cardMediaIdx.set(0);
    if (direction === 'left') {
      this.skippedThisSession.set([...this.skippedThisSession(), profile.uid]);
    }
    await this.community.swipeProfile(profile, direction);
    if (direction === 'right') {
      this.showFeedback(
        `💚 Swipe Right enviado a ${profile.displayName}. Ya ve en su perfil que quieres contactar (sin necesidad de Match).`
      );
    }
  }

  public resetSwipeSession(): void {
    this.skippedThisSession.set([]);
    this.cardMediaIdx.set(0);
  }

  public clearSwipeFilters(): void {
    this.swipeFilterSex.set('Todos');
    this.swipeFilterMinAge.set(18);
    this.swipeFilterMaxAge.set(99);
    this.swipeFilterNationality.set('Todas');
    this.swipeFilterLanguage.set('Todos');
    this.swipeFilterResort.set('Todas');
  }

  // BLOCK / UNBLOCK (POINT 6)
  public async blockSkierProfile(profile: SkierProfile): Promise<void> {
    await this.community.blockUser(
      profile.uid,
      profile.displayName,
      profile.email,
      profile.photos[0] || '',
      'Bloqueado desde Comunidad'
    );
    if (this.activeDirectPartner()?.uid === profile.uid) {
      this.activeDirectPartner.set(null);
    }
    this.showFeedback(`🚫 Has bloqueado a ${profile.displayName}. Ya no podrá contactarte.`);
  }

  public async unblockSkier(uid: string, name: string): Promise<void> {
    await this.community.unblockUser(uid);
    this.showFeedback(`🔓 Has desbloqueado a ${name}.`);
  }

  // PROFILE TAB (POINT 1)
  public switchToProfileTab(): void {
    const existing = this.community.myProfile();
    const user = this.auth.currentUser();
    if (existing) {
      this.profileForm = {
        displayName: existing.displayName,
        age: existing.age,
        sex: existing.sex,
        nationality: existing.nationality,
        languages: [...existing.languages],
        discipline: existing.discipline,
        level: existing.level,
        favoriteResort: existing.favoriteResort,
        bio: existing.bio,
        lookingFor: {
          ...existing.lookingFor,
          targetNationalities: [...existing.lookingFor.targetNationalities],
          targetLanguages: [...existing.lookingFor.targetLanguages],
        },
      };
      this.profilePhotos.set([...existing.photos]);
      this.profileVideos.set([...existing.videos]);
    } else if (user && !this.profileForm.displayName) {
      this.profileForm.displayName = user.displayName || user.email.split('@')[0];
      if (user.photoURL && this.profilePhotos().length === 0) {
        this.profilePhotos.set([user.photoURL]);
      }
    }
    this.activeTab.set('perfil');
  }

  public toggleProfileLanguage(lang: string): void {
    const cur = this.profileForm.languages;
    this.profileForm.languages = cur.includes(lang) ? cur.filter((l) => l !== lang) : [...cur, lang];
  }

  public toggleTargetNationality(nat: string): void {
    const cur = this.profileForm.lookingFor.targetNationalities;
    this.profileForm.lookingFor.targetNationalities = cur.includes(nat)
      ? cur.filter((n) => n !== nat)
      : [...cur, nat];
  }

  public async onProfilePhotosSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files || []);
    if (files.length === 0) return;

    this.mediaUploading.set(true);
    try {
      const uploaded: string[] = [];
      for (const file of files) {
        const url = await this.community.uploadProfileMedia(file, 'photo');
        uploaded.push(url);
      }
      this.profilePhotos.set([...this.profilePhotos(), ...uploaded]);
      this.showFeedback(`📸 ${uploaded.length} foto(s) guardada(s) correctamente en Firebase Storage.`);
    } finally {
      this.mediaUploading.set(false);
      input.value = '';
    }
  }

  public async onProfileVideoSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.mediaUploading.set(true);
    try {
      const url = await this.community.uploadProfileMedia(file, 'video');
      this.profileVideos.set([
        ...this.profileVideos(),
        { url, title: file.name, kind: 'mp4' },
      ]);
      this.showFeedback(`🎬 Vídeo "${file.name}" guardado correctamente en Firebase Storage.`);
    } finally {
      this.mediaUploading.set(false);
      input.value = '';
    }
  }

  public removeProfilePhoto(idx: number): void {
    this.profilePhotos.set(this.profilePhotos().filter((_, i) => i !== idx));
  }

  public removeProfileVideo(idx: number): void {
    this.profileVideos.set(this.profileVideos().filter((_, i) => i !== idx));
  }

  public async saveMyProfileForm(): Promise<void> {
    this.savingProfile.set(true);
    try {
      await this.community.saveMyProfile({
        ...this.profileForm,
        photos: this.profilePhotos(),
        videos: this.profileVideos(),
      });
      this.showFeedback('✅ Tu perfil Tinder de esquiador ha sido guardado y publicado.');
    } finally {
      this.savingProfile.set(false);
    }
  }

  // CALENDAR & MEETING POINTS (POINT 2)
  public calendarMonthLabel(): string {
    return this.calendarMonthYm() === '2026-12' ? 'Diciembre 2026' : 'Enero 2027';
  }

  public readonly filteredCalendarMeetings = computed<SkiCalendarMeeting[]>(() => {
    const res = this.calendarFilterResort();
    const selDate = this.selectedCalendarDate();
    return this.community
      .calendarMeetings()
      .filter((m) => {
        if (res !== 'Todas' && m.resortSlug !== res) return false;
        if (selDate && m.dateYmd !== selDate) return false;
        return true;
      })
      .sort((a, b) => `${a.dateYmd}T${a.meetingTime}`.localeCompare(`${b.dateYmd}T${b.meetingTime}`));
  });

  public readonly calendarGridDays = computed<CalendarGridDay[]>(() => {
    const ym = this.calendarMonthYm();
    const [yStr, mStr] = ym.split('-');
    const year = Number(yStr);
    const monthIdx = Number(mStr) - 1;
    const firstDay = new Date(year, monthIdx, 1);
    const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
    const leadingBlanks = (firstDay.getDay() + 6) % 7; // Monday=0
    const resFilter = this.calendarFilterResort();

    const allMeetings = this.community.calendarMeetings().filter(
      (m) => resFilter === 'Todas' || m.resortSlug === resFilter
    );

    const cells: CalendarGridDay[] = [];
    for (let i = 0; i < leadingBlanks; i++) {
      cells.push({ dateYmd: `blank-pre-${i}`, dayNum: 0, inMonth: false, meetings: [] });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const ymd = `${ym}-${String(d).padStart(2, '0')}`;
      cells.push({
        dateYmd: ymd,
        dayNum: d,
        inMonth: true,
        meetings: allMeetings.filter((m) => m.dateYmd === ymd),
      });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ dateYmd: `blank-post-${cells.length}`, dayNum: 0, inMonth: false, meetings: [] });
    }
    return cells;
  });

  public toggleCalendarDaySelection(dateYmd: string): void {
    this.selectedCalendarDate.set(this.selectedCalendarDate() === dateYmd ? '' : dateYmd);
  }

  public async submitCalendarMeeting(): Promise<void> {
    if (!this.calForm.meetingPoint.trim()) return;
    await this.community.addCalendarMeeting(this.calForm);
    this.showFeedback(
      `📍 Punto de encuentro publicado: ${this.calForm.meetingPoint} (${this.calForm.dateYmd} a las ${this.calForm.meetingTime}h).`
    );
    this.calForm.notes = '';
    this.calForm.meetingPointDetails = '';
  }

  // GROUP TRIPS & INLINE CHAT (POINTS 3 & 4a)
  public readonly filteredGroupTrips = computed<GroupSkiAnnouncement[]>(() => {
    const res = this.tripFilterResort();
    const lang = this.tripFilterLanguage();
    return this.community.groupTrips().filter((t) => {
      if (res !== 'Todas' && t.resortSlug !== res) return false;
      if (lang !== 'Todos' && !(t.spokenLanguages || []).includes(lang)) return false;
      return true;
    });
  });

  public toggleTripLanguage(lang: string): void {
    const cur = this.tripForm.spokenLanguages;
    this.tripForm.spokenLanguages = cur.includes(lang) ? cur.filter((l) => l !== lang) : [...cur, lang];
  }

  public isJoinedInTrip(trip: GroupSkiAnnouncement): boolean {
    const uid = this.currentUid();
    return trip.participants.some((p) => p.uid === uid);
  }

  public async submitGroupTrip(): Promise<void> {
    if (!this.tripForm.title.trim() || !this.tripForm.description.trim()) return;
    await this.community.addGroupTrip(this.tripForm);
    this.showCreateTripForm.set(false);
    this.tripForm.title = '';
    this.tripForm.description = '';
    this.showFeedback('📢 Anuncio de esquiada en grupo publicado con su chat interno activado.');
  }

  public getTripDraft(tripId: string): string {
    return this.tripChatDrafts()[tripId] || '';
  }

  public setTripDraft(tripId: string, val: string): void {
    this.tripChatDrafts.set({ ...this.tripChatDrafts(), [tripId]: val });
  }

  public async sendTripInlineMessage(tripId: string): Promise<void> {
    const text = this.getTripDraft(tripId).trim();
    if (!text) return;
    await this.community.sendGroupMessage(tripId, text);
    this.setTripDraft(tripId, '');
  }

  // DIRECT 1-ON-1 CHAT & MESSENGER (POINTS 4b & 6)
  public openDirectChatWith(profile: SkierProfile): void {
    this.activeDirectPartner.set(profile);
    this.chatWindowMode.set('direct');
    this.activeTab.set('chats');
  }

  public openChatByUid(uid: string, name: string, email: string, photo?: string): void {
    const found = this.community.profiles().find((p) => p.uid === uid);
    const partner: SkierProfile = found || {
      uid,
      email,
      displayName: name,
      age: 28,
      sex: 'Hombre',
      nationality: 'Georgia',
      nationalityFlag: '🇬🇪',
      languages: ['Inglés'],
      discipline: 'Esquí',
      level: 'Intermedio',
      favoriteResort: 'gudauri',
      bio: '',
      photos: [photo || '/mta-media/gallery-988ad068defb4dce82b59c3fa2e04ccf.jpg'],
      videos: [],
      lookingFor: {
        targetSex: 'Todos',
        minAge: 18,
        maxAge: 60,
        targetNationalities: [],
        targetLanguages: [],
        companionType: 'Ambos',
        description: '',
      },
      createdAtIso: new Date().toISOString(),
      updatedAtIso: new Date().toISOString(),
      timestampMs: Date.now(),
    };
    this.openDirectChatWith(partner);
  }

  public getThreadPartner(thread: { participants: Array<{ uid: string; name: string; email: string; photo: string }> }) {
    const uid = this.currentUid();
    return thread.participants.find((p) => p.uid !== uid) || thread.participants[0];
  }

  public selectDirectThread(thread: { participants: Array<{ uid: string; name: string; email: string; photo: string }> }): void {
    const p = this.getThreadPartner(thread);
    this.openChatByUid(p.uid, p.name, p.email, p.photo);
  }

  public selectGroupChat(trip: GroupSkiAnnouncement): void {
    this.activeGroupTripChat.set(trip);
    this.chatWindowMode.set('group');
  }

  public activeDirectChatMessages() {
    const partner = this.activeDirectPartner();
    const uid = this.currentUid();
    if (!partner || !uid) return [];
    const threadId = buildDirectThreadId(uid, partner.uid);
    return this.community.getDirectMessagesForThread(threadId);
  }

  public async sendDirectChatMessage(): Promise<void> {
    const partner = this.activeDirectPartner();
    const text = this.directChatDraft.trim();
    if (!partner || !text) return;
    try {
      await this.community.sendDirectMessage(partner, text);
      this.directChatDraft = '';
    } catch (err: unknown) {
      this.showFeedback(err instanceof Error ? err.message : 'No se pudo enviar el mensaje.');
    }
  }

  public async sendMessengerGroupMessage(tripId: string): Promise<void> {
    const text = this.messengerGroupDraft.trim();
    if (!text) return;
    await this.community.sendGroupMessage(tripId, text);
    this.messengerGroupDraft = '';
  }

  // DIRECTORY & STATS (POINT 7)
  public sexCount(sex: SkierGender): number {
    return this.community.profileStats().bySex.find((s) => s.label === sex)?.count || 0;
  }

  public readonly filteredDirectoryProfiles = computed<SkierProfile[]>(() => {
    const sex = this.dirFilterSex();
    const bracket = this.dirFilterAgeBracket();
    const nat = this.dirFilterNationality();
    const q = this.dirSearch().trim().toLowerCase();

    return this.community.profiles().filter((p) => {
      if (sex !== 'Todos' && p.sex !== sex) return false;
      if (nat !== 'Todas' && p.nationality !== nat) return false;
      if (bracket !== 'Todas') {
        const a = p.age;
        if (bracket === '18-24' && (a < 18 || a > 24)) return false;
        if (bracket === '25-30' && (a < 25 || a > 30)) return false;
        if (bracket === '31-38' && (a < 31 || a > 38)) return false;
        if (bracket === '39-48' && (a < 39 || a > 48)) return false;
        if (bracket === '49+' && a < 49) return false;
      }
      if (q) {
        const hay = `${p.displayName} ${p.nationality} ${(p.languages || []).join(' ')} ${p.bio}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  });

  public readonly ageStatsChartData = computed<ChartData<'bar'>>(() => {
    const rows = this.community.profileStats().byAgeBracket;
    return {
      labels: rows.map((r) => `${r.label} años`),
      datasets: [
        {
          label: 'Perfiles',
          data: rows.map((r) => r.count),
          backgroundColor: '#38bdf8',
          borderRadius: 6,
        },
      ],
    };
  });

  public readonly sexStatsChartData = computed<ChartData<'doughnut'>>(() => {
    const rows = this.community.profileStats().bySex;
    return {
      labels: rows.map((r) => r.label),
      datasets: [
        {
          data: rows.map((r) => r.count),
          backgroundColor: ['#ec4899', '#38bdf8', '#a855f7'],
          borderWidth: 0,
        },
      ],
    };
  });

  public readonly nationalityStatsChartData = computed<ChartData<'bar'>>(() => {
    const rows = this.community.profileStats().byNationality.slice(0, 8);
    return {
      labels: rows.map((r) => `${r.flag} ${r.nationality}`),
      datasets: [
        {
          label: 'Perfiles',
          data: rows.map((r) => r.count),
          backgroundColor: '#10b981',
          borderRadius: 5,
        },
      ],
    };
  });

  public readonly barChartOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(51,65,85,0.25)' } },
      y: { ticks: { color: '#94a3b8', stepSize: 1 }, grid: { color: 'rgba(51,65,85,0.25)' } },
    },
  };

  public readonly horizontalBarOptions: ChartConfiguration<'bar'>['options'] = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: { ticks: { color: '#94a3b8', stepSize: 1 }, grid: { color: 'rgba(51,65,85,0.25)' } },
      y: { ticks: { color: '#e2e8f0', font: { size: 11 } }, grid: { display: false } },
    },
  };

  public readonly doughnutChartOptions: ChartConfiguration<'doughnut'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'bottom', labels: { color: '#cbd5e1', font: { size: 11 }, boxWidth: 12 } },
    },
  };

  private showFeedback(msg: string): void {
    this.feedbackMsg.set(msg);
  }
}
