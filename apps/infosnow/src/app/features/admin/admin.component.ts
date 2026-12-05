import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Chart, ChartConfiguration, ChartData, registerables } from 'chart.js';
import { BaseChartDirective } from 'ng2-charts';
import { DirectChatThreadSummary } from '../../core/models/community.model';
import { PagePerformanceRow } from '../../core/models/resort.model';
import { AnalyticsTrackerService } from '../../core/services/analytics-tracker.service';
import { AuthService } from '../../core/services/auth.service';
import { CommunityService } from '../../core/services/community.service';
import { DataOriginInfoComponent } from '../../shared/components/data-origin-info.component';
import { SortState, sortAndFilterRows, sortIndicator, toggleSortState } from '../../shared/utils/table-utils';

Chart.register(...registerables);

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, FormsModule, BaseChartDirective, DataOriginInfoComponent],
  template: `
    <div class="space-y-6">
      <!-- Gate: Acceso restringido a administradores -->
      <section
        *ngIf="!auth.isAdmin()"
        class="max-w-xl mx-auto rounded-3xl border border-amber-500/40 bg-slate-900/95 p-7 text-center space-y-4 shadow-2xl my-8">
        <div class="w-14 h-14 mx-auto rounded-2xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center text-2xl">
          🛡️
        </div>
        <h1 class="text-2xl font-black text-white">Panel de Administración Restringido</h1>
        <p class="text-xs sm:text-sm text-slate-300 leading-relaxed">
          Esta sección muestra la analítica privada de usuarios diarios, páginas abiertas y tiempos de permanencia.
          El acceso está restringido exclusivamente a cuentas de administrador autorizadas.
        </p>

        <div *ngIf="auth.currentUser()" class="rounded-xl bg-rose-500/15 border border-rose-500/35 p-3 text-xs text-rose-200">
          Sesión actual: <strong class="font-mono">{{ auth.currentUser()?.email }}</strong> (rol Esquiador sin privilegios Admin).
        </div>

        <div class="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button type="button" (click)="auth.openLoginModal()" class="btn btn-sm btn-warning text-slate-950 font-extrabold">
            🔐 Iniciar Sesión como Admin
          </button>
        </div>
      </section>

      <!-- Admin Dashboard Content -->
      <ng-container *ngIf="auth.isAdmin()">
        <!-- Header -->
        <section class="rounded-3xl border border-amber-500/35 bg-gradient-to-r from-slate-900 via-slate-950 to-amber-950/35 p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div class="flex items-center gap-2 mb-2 flex-wrap">
              <span class="badge badge-warning badge-xs font-mono font-bold shrink-0 whitespace-nowrap">🛡️ ADMIN · {{ auth.currentUser()?.email }}</span>
              <span
                class="badge badge-xs font-mono font-bold shrink-0 whitespace-nowrap"
                [ngClass]="tracker.firestoreSyncOk() ? 'badge-success' : 'badge-ghost border-slate-700 text-slate-300'">
                {{ tracker.firestoreSyncOk() ? '🟢 Firestore Tracking Anónimo Activo' : '💾 Modo Respaldo Local' }}
              </span>
              <app-data-origin-info
                [originType]="tracker.dataMode() === 'real' ? 'real' : 'inventado'"
                [showTag]="true"
                [title]="tracker.dataMode() === 'real' ? 'Modo Datos Reales en Vivo' : 'Modo Datos Fake (Demostración 14d)'"
                [source]="tracker.dataMode() === 'real'
                  ? 'Mostrando únicamente eventos reales capturados por AnalyticsTrackerService (NavigationEnd + heartbeat cada 5s) en localStorage, Firestore (infosnow_pageviews) y Firebase Analytics.'
                  : 'Mostrando exclusivamente la serie histórica simulada de 14 días para pruebas visuales de gráficos y tablas.'">
              </app-data-origin-info>
            </div>
            <h1 class="text-2xl sm:text-3xl font-black text-white">
              Panel Admin: Supervisión Comunidad (7 Puntos &amp; Chats) + Analítica Web
            </h1>
            <p class="text-xs sm:text-sm text-slate-300 mt-1">
              Audita toda la actividad de la comunidad (perfiles, calendario, grupos, swipes, bloqueos y chats privados 1 a 1) y monitoriza el tráfico web diario.
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-2.5 shrink-0">
            <!-- Admin Mock Button -->
            <button
              type="button"
              (click)="community.toggleMockData()"
              [disabled]="community.mockBusy()"
              class="btn btn-sm font-extrabold gap-1.5 whitespace-nowrap"
              [ngClass]="community.mockModeEnabled() ? 'btn-warning text-slate-950' : 'btn-outline btn-warning'">
              <span>🧪</span>
              <span>Mock: {{ community.mockModeEnabled() ? 'ON' : 'OFF' }}</span>
            </button>

            <!-- Selector Real / Fake Analytics -->
            <div class="inline-flex items-center rounded-xl border border-slate-700 bg-slate-950 p-1 gap-1">
              <button
                type="button"
                (click)="tracker.setDataMode('real')"
                class="btn btn-xs font-extrabold whitespace-nowrap"
                [ngClass]="tracker.dataMode() === 'real' ? 'btn-success text-slate-950' : 'btn-ghost text-slate-300 hover:text-white'">
                🟢 Real ({{ tracker.realLogsCount() }})
              </button>
              <button
                type="button"
                (click)="tracker.setDataMode('fake')"
                class="btn btn-xs font-extrabold whitespace-nowrap"
                [ngClass]="tracker.dataMode() === 'fake' ? 'btn-warning text-slate-950' : 'btn-ghost text-slate-300 hover:text-white'">
                🧪 Fake (Demo 14d)
              </button>
            </div>

            <button type="button" (click)="syncAllAdmin()" class="btn btn-sm btn-outline btn-warning font-bold shrink-0 whitespace-nowrap">
              ↻ Sincronizar Firestore
            </button>
          </div>
        </section>

        <!-- Admin View Switcher -->
        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            (click)="adminView.set('all')"
            class="btn btn-sm font-extrabold"
            [ngClass]="adminView() === 'all' ? 'btn-warning text-slate-950' : 'bg-slate-900 border-slate-800 text-slate-300'">
            🛡️ Ver Todo
          </button>
          <button
            type="button"
            (click)="adminView.set('comunidad')"
            class="btn btn-sm font-extrabold"
            [ngClass]="adminView() === 'comunidad' ? 'bg-pink-500 text-white border-0' : 'bg-slate-900 border-slate-800 text-slate-300'">
            💘 Actividad Comunidad (7 Puntos + Chats Privados)
          </button>
          <button
            type="button"
            (click)="adminView.set('analitica')"
            class="btn btn-sm font-extrabold"
            [ngClass]="adminView() === 'analitica' ? 'btn-info text-slate-950' : 'bg-slate-900 border-slate-800 text-slate-300'">
            📊 Analítica Web &amp; Permanencia
          </button>
        </div>

        <!-- ========================================================= -->
        <!-- SECCIÓN A: SUPERVISIÓN TOTAL DE COMUNIDAD (7 PUNTOS)      -->
        <!-- ========================================================= -->
        <section *ngIf="adminView() === 'all' || adminView() === 'comunidad'" class="space-y-6">
          <!-- Community KPIs covering all 7 points -->
          <div class="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-3">
            <div class="rounded-2xl border border-pink-500/30 bg-slate-900/90 p-3.5">
              <div class="text-[10px] font-black uppercase text-pink-300">1. Perfiles</div>
              <div class="text-2xl font-black text-white font-mono">{{ community.profiles().length }}</div>
              <div class="text-[10px] text-slate-400">Edad media: {{ community.profileStats().avgAge }}a</div>
            </div>
            <div class="rounded-2xl border border-sky-500/30 bg-slate-900/90 p-3.5">
              <div class="text-[10px] font-black uppercase text-sky-300">2. Calendario</div>
              <div class="text-2xl font-black text-white font-mono">{{ community.calendarMeetings().length }}</div>
              <div class="text-[10px] text-slate-400">Puntos encuentro</div>
            </div>
            <div class="rounded-2xl border border-emerald-500/30 bg-slate-900/90 p-3.5">
              <div class="text-[10px] font-black uppercase text-emerald-300">3. Excursiones</div>
              <div class="text-2xl font-black text-white font-mono">{{ community.groupTrips().length }}</div>
              <div class="text-[10px] text-slate-400">Anuncios grupo</div>
            </div>
            <div class="rounded-2xl border border-indigo-500/30 bg-slate-900/90 p-3.5">
              <div class="text-[10px] font-black uppercase text-indigo-300">4a. Chats Grupo</div>
              <div class="text-2xl font-black text-white font-mono">{{ community.groupMessages().length }}</div>
              <div class="text-[10px] text-slate-400">Mensajes grupo</div>
            </div>
            <div class="rounded-2xl border border-amber-500/30 bg-slate-900/90 p-3.5">
              <div class="text-[10px] font-black uppercase text-amber-300">4b. Chats 1 a 1</div>
              <div class="text-2xl font-black text-amber-300 font-mono">{{ community.allDirectThreadsForAdmin().length }}</div>
              <div class="text-[10px] text-slate-400">{{ community.directMessages().length }} msgs privados</div>
            </div>
            <div class="rounded-2xl border border-teal-500/30 bg-slate-900/90 p-3.5">
              <div class="text-[10px] font-black uppercase text-teal-300">5/6. Swipes</div>
              <div class="text-2xl font-black text-white font-mono">{{ community.swipes().length }}</div>
              <div class="text-[10px] text-slate-400">💚 {{ rightSwipesCount() }} · ❌ {{ leftSwipesCount() }}</div>
            </div>
            <div class="rounded-2xl border border-rose-500/30 bg-slate-900/90 p-3.5">
              <div class="text-[10px] font-black uppercase text-rose-300">6b. Bloqueos</div>
              <div class="text-2xl font-black text-rose-300 font-mono">{{ community.blocks().length }}</div>
              <div class="text-[10px] text-slate-400">Usuarios bloqueados</div>
            </div>
          </div>

          <!-- AUDITORÍA DE CHATS PRIVADOS INDIVIDUALES 1 A 1 (PUNTO 4b) -->
          <div class="rounded-3xl border border-amber-500/35 bg-slate-900/90 overflow-hidden shadow-xl">
            <div class="p-4 sm:p-5 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span class="badge badge-xs badge-warning font-mono font-bold mb-1">AUDITORÍA PRIVADA ADMIN · PUNTO 4b</span>
                <h2 class="text-base sm:text-lg font-black text-white">
                  🕵️ Chats Privados Individuales 1 a 1 ({{ community.allDirectThreadsForAdmin().length }} conversaciones · {{ community.directMessages().length }} mensajes)
                </h2>
                <p class="text-xs text-slate-400">
                  Visualiza todas las conversaciones privadas 1 a 1 mantenidas entre cualesquiera usuarios de la plataforma.
                </p>
              </div>
              <input
                type="text"
                [ngModel]="adminDmFilter()"
                (ngModelChange)="adminDmFilter.set($event)"
                placeholder="Buscar usuario o texto..."
                class="input input-sm input-bordered w-full sm:w-64 bg-slate-950 border-slate-700 text-white" />
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-12">
              <!-- Thread list -->
              <div class="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-slate-800 p-4 space-y-2 max-h-96 overflow-y-auto">
                <div *ngIf="filteredAdminThreads().length === 0" class="text-xs text-slate-500 py-6 text-center">
                  No hay chats privados registrados todavía (activa Mock arriba a la derecha para probar con datos reales simulados).
                </div>
                <button
                  *ngFor="let th of filteredAdminThreads()"
                  type="button"
                  (click)="selectedAdminThreadId.set(th.threadId)"
                  class="w-full p-3 rounded-2xl border text-left transition-all space-y-1.5"
                  [ngClass]="selectedAdminThread()?.threadId === th.threadId
                    ? 'border-amber-400 bg-amber-500/15'
                    : 'border-slate-800 bg-slate-950 hover:border-slate-700'">
                  <div class="flex items-center justify-between gap-2">
                    <div class="text-xs font-extrabold text-white truncate">
                      {{ th.participants[0]?.name }} ↔ {{ th.participants[1]?.name || th.participants[0]?.name }}
                    </div>
                    <span class="badge badge-xs font-mono" [ngClass]="th.hasMock ? 'badge-warning' : 'badge-success'">
                      {{ th.messageCount }} msgs
                    </span>
                  </div>
                  <div class="text-[10px] font-mono text-slate-400 truncate">
                    {{ th.participants[0]?.email }} · {{ th.participants[1]?.email }}
                  </div>
                  <div class="text-[11px] text-slate-300 truncate italic">
                    "{{ th.lastMessage.text }}"
                  </div>
                </button>
              </div>

              <!-- Transcript viewer -->
              <div class="lg:col-span-7 p-4 sm:p-5 bg-slate-950/60 max-h-96 overflow-y-auto space-y-2.5">
                <ng-container *ngIf="selectedAdminThread() as th; else selectThreadHint">
                  <div class="pb-2 border-b border-slate-800 flex items-center justify-between gap-2 flex-wrap">
                    <div class="text-xs font-black text-amber-300">
                      Transcripción Privada: {{ th.participants[0]?.name }} ↔ {{ th.participants[1]?.name }}
                    </div>
                    <span class="badge badge-xs font-mono" [ngClass]="th.hasMock ? 'badge-warning' : 'badge-success'">
                      {{ th.hasMock ? 'Mock Data' : 'Real en Vivo' }}
                    </span>
                  </div>
                  <div
                    *ngFor="let m of th.messages"
                    class="rounded-xl border border-slate-800 bg-slate-900 p-3 text-xs space-y-1">
                    <div class="flex items-center justify-between gap-2">
                      <span class="font-bold text-sky-300">
                        {{ m.senderName }} <span class="font-mono text-[10px] text-slate-500">({{ m.senderEmail }})</span>
                        <span class="text-slate-400"> → {{ m.receiverName }}</span>
                      </span>
                      <span class="font-mono text-[10px] text-slate-400">{{ m.createdAtIso | date:'dd/MM HH:mm' }}</span>
                    </div>
                    <p class="text-slate-100 leading-relaxed">{{ m.text }}</p>
                  </div>
                </ng-container>
                <ng-template #selectThreadHint>
                  <div class="text-xs text-slate-500 text-center py-12">
                    Selecciona una conversación privada de la izquierda para inspeccionar todos sus mensajes 1 a 1.
                  </div>
                </ng-template>
              </div>
            </div>
          </div>

          <!-- AUDITORÍA DE CHATS GRUPALES (PUNTO 4a) -->
          <div class="rounded-2xl border border-slate-800 bg-slate-900/90 overflow-hidden">
            <div class="p-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <h3 class="text-sm sm:text-base font-extrabold text-white">
                💬 Mensajes en Chats Internos de Excursiones Grupales ({{ community.groupMessages().length }})
              </h3>
              <input
                type="text"
                [ngModel]="adminGroupMsgFilter()"
                (ngModelChange)="adminGroupMsgFilter.set($event)"
                placeholder="Filtrar chat grupal..."
                class="input input-xs input-bordered bg-slate-950 border-slate-700 text-white w-56" />
            </div>
            <div class="overflow-x-auto max-h-72">
              <table class="table table-xs w-full">
                <thead>
                  <tr class="bg-slate-950 text-slate-300 text-[11px] uppercase border-b border-slate-800">
                    <th>Fecha</th>
                    <th>Excursión</th>
                    <th>Remitente</th>
                    <th>Mensaje</th>
                    <th>Origen</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-800/70">
                  <tr *ngFor="let gm of filteredAdminGroupMessages()" class="hover:bg-slate-800/40 text-xs">
                    <td class="font-mono text-slate-400 whitespace-nowrap">{{ gm.createdAtIso | date:'dd/MM HH:mm' }}</td>
                    <td class="font-bold text-sky-300 max-w-[200px] truncate">{{ gm.tripTitle }}</td>
                    <td class="text-white whitespace-nowrap">{{ gm.senderName }}</td>
                    <td class="text-slate-200">{{ gm.text }}</td>
                    <td>
                      <span class="badge badge-xs" [ngClass]="gm.isMock ? 'badge-warning' : 'badge-success'">
                        {{ gm.isMock ? 'Mock' : 'Real' }}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <!-- PUNTOS 1 & 7: PERFILES Y ESTADÍSTICAS DEMOGRÁFICAS -->
          <div class="rounded-2xl border border-slate-800 bg-slate-900/90 overflow-hidden">
            <div class="p-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 class="text-sm sm:text-base font-extrabold text-white">
                  👤 Puntos 1 &amp; 7: Perfiles de Esquiadores y Estadísticas ({{ community.profiles().length }})
                </h3>
                <p class="text-[11px] text-slate-400">
                  Edad media: <strong class="text-white">{{ community.profileStats().avgAge }}a</strong> ·
                  Sexo: <strong class="text-pink-300">{{ adminSexSummary() }}</strong> ·
                  Top Nacionalidades: <strong class="text-emerald-300">{{ adminTopNationalitiesSummary() }}</strong>
                </p>
              </div>
              <input
                type="text"
                [ngModel]="adminProfileFilter()"
                (ngModelChange)="adminProfileFilter.set($event)"
                placeholder="Filtrar perfiles..."
                class="input input-xs input-bordered bg-slate-950 border-slate-700 text-white w-56" />
            </div>
            <div class="overflow-x-auto max-h-80">
              <table class="table table-xs w-full">
                <thead>
                  <tr class="bg-slate-950 text-slate-300 text-[11px] uppercase border-b border-slate-800">
                    <th>Esquiador</th>
                    <th>Edad / Sexo</th>
                    <th>Nacionalidad</th>
                    <th>Idiomas</th>
                    <th>Media Storage</th>
                    <th>Busca Conocer</th>
                    <th>Origen</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-800/70">
                  <tr *ngFor="let p of filteredAdminProfiles()" class="hover:bg-slate-800/40 text-xs">
                    <td class="whitespace-nowrap">
                      <div class="flex items-center gap-2">
                        <img [src]="p.photos[0]" [alt]="p.displayName" class="w-7 h-7 rounded-lg object-cover" />
                        <div>
                          <div class="font-bold text-white">{{ p.displayName }}</div>
                          <div class="text-[10px] font-mono text-slate-400">{{ p.email }}</div>
                        </div>
                      </div>
                    </td>
                    <td class="whitespace-nowrap text-slate-200">{{ p.age }}a · {{ p.sex }}</td>
                    <td class="whitespace-nowrap text-white">{{ p.nationalityFlag }} {{ p.nationality }}</td>
                    <td class="text-sky-200">{{ p.languages.join(', ') }}</td>
                    <td class="font-mono text-slate-300">📷 {{ p.photos.length }} · 🎬 {{ p.videos.length }}</td>
                    <td class="text-pink-200">{{ p.lookingFor.targetSex }} ({{ p.lookingFor.minAge }}-{{ p.lookingFor.maxAge }}a) · {{ p.lookingFor.companionType }}</td>
                    <td>
                      <span class="badge badge-xs" [ngClass]="p.isMock ? 'badge-warning' : 'badge-success'">
                        {{ p.isMock ? 'Mock' : 'Real' }}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <!-- PUNTOS 2 & 3: CALENDARIO (PUNTOS DE ENCUENTRO) Y EXCURSIONES EN GRUPO -->
          <div class="grid grid-cols-1 xl:grid-cols-2 gap-5">
            <!-- Punto 2: Calendario -->
            <div class="rounded-2xl border border-slate-800 bg-slate-900/90 overflow-hidden">
              <div class="p-4 border-b border-slate-800">
                <h3 class="text-sm sm:text-base font-extrabold text-white">
                  📅 Punto 2: Calendario &amp; Puntos de Encuentro ({{ community.calendarMeetings().length }})
                </h3>
              </div>
              <div class="overflow-x-auto max-h-72">
                <table class="table table-xs w-full">
                  <thead>
                    <tr class="bg-slate-950 text-slate-300 text-[11px] uppercase border-b border-slate-800">
                      <th>Día / Hora</th>
                      <th>Estación &amp; Punto de Encuentro</th>
                      <th>Publicado por</th>
                      <th>Busca</th>
                      <th>Apuntados</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-800/70">
                    <tr *ngFor="let c of community.calendarMeetings()" class="hover:bg-slate-800/40 text-xs">
                      <td class="font-mono text-amber-300 whitespace-nowrap">{{ c.dateYmd }} {{ c.meetingTime }}</td>
                      <td>
                        <div class="font-bold text-white">{{ c.resortName }}</div>
                        <div class="text-[11px] text-sky-300">📍 {{ c.meetingPoint }}</div>
                      </td>
                      <td class="whitespace-nowrap text-slate-200">{{ c.userNationalityFlag }} {{ c.userName }}</td>
                      <td class="text-slate-300">{{ c.wantsToMeet ? (c.targetCompanionType + ' · ' + c.targetSex + ' (' + c.targetAgeMin + '-' + c.targetAgeMax + ')') : 'Solo agenda' }}</td>
                      <td class="font-mono font-bold text-emerald-300">{{ c.attendeeUids.length }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <!-- Punto 3: Esquiadas en Grupo -->
            <div class="rounded-2xl border border-slate-800 bg-slate-900/90 overflow-hidden">
              <div class="p-4 border-b border-slate-800">
                <h3 class="text-sm sm:text-base font-extrabold text-white">
                  📢 Punto 3: Anuncios de Esquiadas en Grupo ({{ community.groupTrips().length }})
                </h3>
              </div>
              <div class="overflow-x-auto max-h-72">
                <table class="table table-xs w-full">
                  <thead>
                    <tr class="bg-slate-950 text-slate-300 text-[11px] uppercase border-b border-slate-800">
                      <th>Fechas</th>
                      <th>Título &amp; Lugar</th>
                      <th>Edades / Idiomas</th>
                      <th>Plazas</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-800/70">
                    <tr *ngFor="let t of community.groupTrips()" class="hover:bg-slate-800/40 text-xs">
                      <td class="font-mono text-amber-300 whitespace-nowrap">{{ t.startDateYmd }} → {{ t.endDateYmd }}</td>
                      <td>
                        <div class="font-bold text-white">{{ t.title }}</div>
                        <div class="text-[11px] text-sky-300">{{ t.resortName }} · {{ t.specificPlace }}</div>
                      </td>
                      <td class="text-slate-300">{{ t.minAge }}-{{ t.maxAge }}a · {{ t.spokenLanguages.join(', ') }}</td>
                      <td class="font-mono font-bold text-emerald-300">{{ t.participants.length }}/{{ t.maxParticipants }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <!-- PUNTOS 5 & 6: SWIPES RIGHT/LEFT Y BLOQUEOS -->
          <div class="grid grid-cols-1 xl:grid-cols-2 gap-5">
            <!-- Swipes -->
            <div class="rounded-2xl border border-slate-800 bg-slate-900/90 overflow-hidden">
              <div class="p-4 border-b border-slate-800">
                <h3 class="text-sm sm:text-base font-extrabold text-white">
                  💚 Puntos 5 &amp; 6: Registro de Swipes Right / Left ({{ community.swipes().length }})
                </h3>
              </div>
              <div class="overflow-x-auto max-h-64">
                <table class="table table-xs w-full">
                  <thead>
                    <tr class="bg-slate-950 text-slate-300 text-[11px] uppercase border-b border-slate-800">
                      <th>Fecha</th>
                      <th>De</th>
                      <th>Dirección</th>
                      <th>Para</th>
                      <th>Origen</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-800/70">
                    <tr *ngFor="let s of community.swipes()" class="hover:bg-slate-800/40 text-xs">
                      <td class="font-mono text-slate-400 whitespace-nowrap">{{ s.createdAtIso | date:'dd/MM HH:mm' }}</td>
                      <td class="text-white">{{ s.fromFlag }} {{ s.fromName }}</td>
                      <td>
                        <span class="badge badge-xs font-bold" [ngClass]="s.direction === 'right' ? 'badge-success' : 'badge-error'">
                          {{ s.direction === 'right' ? '💚 RIGHT' : '❌ LEFT' }}
                        </span>
                      </td>
                      <td class="text-sky-200">{{ s.toName }}</td>
                      <td>
                        <span class="badge badge-xs" [ngClass]="s.isMock ? 'badge-warning' : 'badge-success'">
                          {{ s.isMock ? 'Mock' : 'Real' }}
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <!-- Bloqueos -->
            <div class="rounded-2xl border border-slate-800 bg-slate-900/90 overflow-hidden">
              <div class="p-4 border-b border-slate-800">
                <h3 class="text-sm sm:text-base font-extrabold text-white">
                  🚫 Punto 6b: Registro de Bloqueos entre Usuarios ({{ community.blocks().length }})
                </h3>
              </div>
              <div class="overflow-x-auto max-h-64">
                <table class="table table-xs w-full">
                  <thead>
                    <tr class="bg-slate-950 text-slate-300 text-[11px] uppercase border-b border-slate-800">
                      <th>Fecha</th>
                      <th>Bloqueador</th>
                      <th>Usuario Bloqueado</th>
                      <th>Motivo</th>
                      <th>Origen</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-800/70">
                    <tr *ngFor="let b of community.blocks()" class="hover:bg-slate-800/40 text-xs">
                      <td class="font-mono text-slate-400 whitespace-nowrap">{{ b.createdAtIso | date:'dd/MM HH:mm' }}</td>
                      <td class="text-white">{{ b.blockerName }}</td>
                      <td class="text-rose-300 font-bold">{{ b.blockedName }}</td>
                      <td class="text-slate-300">{{ b.reason }}</td>
                      <td>
                        <span class="badge badge-xs" [ngClass]="b.isMock ? 'badge-warning' : 'badge-success'">
                          {{ b.isMock ? 'Mock' : 'Real' }}
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        <!-- ========================================================= -->
        <!-- SECCIÓN B: ANALÍTICA WEB & TIEMPOS DE PERMANENCIA         -->
        <!-- ========================================================= -->
        <ng-container *ngIf="adminView() === 'all' || adminView() === 'analitica'">
        <!-- KPIs -->
        <section class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div class="rounded-2xl border border-slate-800 bg-slate-900/85 p-4 space-y-1.5">
            <div class="flex items-start justify-between gap-2">
              <span class="text-[11px] font-black uppercase tracking-wider text-amber-300 min-w-0 leading-tight">
                {{ tracker.dataMode() === 'real' ? 'Usuarios Hoy (En Vivo)' : 'Usuarios Hoy (Fake)' }}
              </span>
              <app-data-origin-info
                [originType]="tracker.dataMode() === 'real' ? 'real' : 'inventado'"
                [showTag]="true"
                title="Usuarios Únicos Hoy"
                [source]="tracker.dataMode() === 'real'
                  ? 'Conteo en directo de visitantes/cuentas reales capturadas durante la jornada actual.'
                  : 'Dato sintético simulado de demostración para la jornada actual.'">
              </app-data-origin-info>
            </div>
            <div class="text-2xl font-black text-white font-mono">{{ todaySummary().uniqueUsers }}</div>
            <p class="text-[11px] text-slate-400">
              {{ todaySummary().pageViews }} aperturas de página hoy
            </p>
          </div>

          <div class="rounded-2xl border border-slate-800 bg-slate-900/85 p-4 space-y-1.5">
            <div class="flex items-start justify-between gap-2">
              <span class="text-[11px] font-black uppercase tracking-wider text-sky-300 min-w-0 leading-tight">
                {{ tracker.dataMode() === 'real' ? 'Usuarios Reales Acumulados' : 'Usuarios Fake (14 Días)' }}
              </span>
              <app-data-origin-info
                [originType]="tracker.dataMode() === 'real' ? 'real' : 'inventado'"
                [showTag]="true"
                title="Acumulado del Periodo"
                [source]="tracker.dataMode() === 'real'
                  ? 'Suma exclusiva de días reales trackeados en navegador/Firestore sin datos ficticios.'
                  : 'Serie simulada completa de los últimos 14 días (modo Fake).'">
              </app-data-origin-info>
            </div>
            <div class="text-2xl font-black text-sky-300 font-mono">{{ totalUsers14d() }}</div>
            <p class="text-[11px] text-slate-400">
              👤 {{ tracker.anonymousUsersCount() }} anónimos (sin login) · 🔐 {{ tracker.authenticatedUsersCount() }} logueados · {{ totalPageViews14d() }} vistas
            </p>
          </div>

          <div class="rounded-2xl border border-slate-800 bg-slate-900/85 p-4 space-y-1.5">
            <div class="flex items-start justify-between gap-2">
              <span class="text-[11px] font-black uppercase tracking-wider text-emerald-300 min-w-0 leading-tight">
                Tiempo Medio / Página
              </span>
              <app-data-origin-info
                [originType]="tracker.dataMode() === 'real' ? 'real' : 'inventado'"
                [showTag]="true"
                title="Permanencia Media (Dwell Time)"
                [source]="tracker.dataMode() === 'real'
                  ? 'Medición automática real en segundos entre NavigationEnd y salida/heartbeat cada 5s.'
                  : 'Tiempos de permanencia simulados del dataset de demostración.'">
              </app-data-origin-info>
            </div>
            <div class="text-2xl font-black text-emerald-300 font-mono">{{ formatDuration(avgDwellOverall()) }}</div>
            <p class="text-[11px] text-slate-400">
              Total acumulado: {{ formatDuration(totalDwellOverall()) }}
            </p>
          </div>

          <div class="rounded-2xl border border-slate-800 bg-slate-900/85 p-4 space-y-1.5">
            <div class="flex items-start justify-between gap-2">
              <span class="text-[11px] font-black uppercase tracking-wider text-purple-300 min-w-0 leading-tight">
                Página Más Visitada
              </span>
              <app-data-origin-info
                [originType]="tracker.dataMode() === 'real' ? 'real' : 'inventado'"
                [showTag]="true"
                title="Ranking de Páginas"
                source="Agrupado directamente de tracker.pagePerformance() según el modo activo (Real o Fake).">
              </app-data-origin-info>
            </div>
            <div class="text-lg font-black text-white truncate">{{ topPage()?.title || 'Sin datos aún' }}</div>
            <p class="text-[11px] text-slate-400 font-mono">
              {{ topPage()?.views || 0 }} vistas · {{ formatDuration(topPage()?.avgDwellSeconds || 0) }} medio
            </p>
          </div>
        </section>

        <!-- GRÁFICAS MODERNAS -->
        <section class="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div class="lg:col-span-6 rounded-2xl border border-slate-800 bg-slate-900/85 p-4 sm:p-5 space-y-2">
            <h2 class="text-sm sm:text-base font-extrabold text-white">
              📈 Usuarios Únicos y Páginas Abiertas por Día
            </h2>
            <div class="h-64 w-full">
              <canvas baseChart type="bar" [data]="dailyUsersChartData()" [options]="dailyBarOptions"></canvas>
            </div>
          </div>

          <div class="lg:col-span-4 rounded-2xl border border-slate-800 bg-slate-900/85 p-4 sm:p-5 space-y-2">
            <h2 class="text-sm sm:text-base font-extrabold text-white">
              ⏱️ Tiempo Medio por Página (segundos)
            </h2>
            <div class="h-64 w-full">
              <canvas baseChart type="bar" [data]="pageDwellChartData()" [options]="horizontalBarOptions"></canvas>
            </div>
          </div>

          <div class="lg:col-span-2 rounded-2xl border border-slate-800 bg-slate-900/85 p-4 sm:p-5 space-y-2">
            <h2 class="text-sm font-extrabold text-white">🏔️ Cuota Estaciones</h2>
            <div class="h-64 w-full">
              <canvas baseChart type="doughnut" [data]="resortShareChartData()" [options]="doughnutOptions"></canvas>
            </div>
          </div>
        </section>

        <!-- TABLA 1: USUARIOS POR DÍA -->
        <section class="rounded-2xl border border-slate-800 bg-slate-900/85 overflow-hidden">
          <div class="p-4 sm:p-5 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 class="text-base font-extrabold text-white">📅 Tráfico Diario: Usuarios por Día y Páginas Vistas</h2>
              <p class="text-xs text-slate-400">La fila de hoy se actualiza en tiempo real conforme navegas por la web.</p>
            </div>
            <input type="text" [ngModel]="dailyFilter()" (ngModelChange)="dailyFilter.set($event)" placeholder="Filtrar..." class="input input-sm input-bordered w-full sm:w-60 bg-slate-950 border-slate-700 text-white" />
          </div>
          <div class="overflow-x-auto">
            <table class="table table-sm w-full">
              <thead>
                <tr class="bg-slate-950 text-slate-300 text-[11px] uppercase border-b border-slate-800">
                  <th (click)="sortDaily('date')" class="cursor-pointer whitespace-nowrap">Fecha {{ dailyInd('date') }}</th>
                  <th (click)="sortDaily('uniqueUsers')" class="cursor-pointer whitespace-nowrap">Usuarios Únicos {{ dailyInd('uniqueUsers') }}</th>
                  <th (click)="sortDaily('totalSessions')" class="cursor-pointer whitespace-nowrap">Sesiones {{ dailyInd('totalSessions') }}</th>
                  <th (click)="sortDaily('pageViews')" class="cursor-pointer whitespace-nowrap">Páginas Abiertas {{ dailyInd('pageViews') }}</th>
                  <th (click)="sortDaily('avgSessionSeconds')" class="cursor-pointer whitespace-nowrap">Tiempo Medio {{ dailyInd('avgSessionSeconds') }}</th>
                  <th (click)="sortDaily('totalDwellSeconds')" class="cursor-pointer whitespace-nowrap">Tiempo Total {{ dailyInd('totalDwellSeconds') }}</th>
                  <th (click)="sortDaily('topResort')" class="cursor-pointer whitespace-nowrap">Estación Top {{ dailyInd('topResort') }}</th>
                  <th (click)="sortDaily('origin')" class="cursor-pointer whitespace-nowrap">Origen {{ dailyInd('origin') }}</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800/70">
                <tr *ngFor="let d of displayedDaily()" class="hover:bg-slate-800/40 font-mono text-xs">
                  <td class="whitespace-nowrap font-bold text-white">{{ d.date }}</td>
                  <td class="whitespace-nowrap text-amber-300 font-bold">{{ d.uniqueUsers }}</td>
                  <td class="whitespace-nowrap text-slate-200">{{ d.totalSessions }}</td>
                  <td class="whitespace-nowrap text-sky-300 font-bold">{{ d.pageViews }}</td>
                  <td class="whitespace-nowrap text-emerald-300">{{ formatDuration(d.avgSessionSeconds) }}</td>
                  <td class="whitespace-nowrap text-slate-300">{{ formatDuration(d.totalDwellSeconds) }}</td>
                  <td class="whitespace-nowrap font-sans text-white">{{ d.topResort }}</td>
                  <td class="whitespace-nowrap">
                    <span class="badge badge-xs shrink-0 whitespace-nowrap" [ngClass]="d.origin === 'real' ? 'badge-success' : 'badge-warning'">
                      {{ d.origin === 'real' ? 'REAL EN VIVO' : 'DEMO FAKE' }}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- TABLA 2: PÁGINAS ABIERTAS Y TIEMPO DE PERMANENCIA -->
        <section class="rounded-2xl border border-slate-800 bg-slate-900/85 overflow-hidden">
          <div class="p-4 sm:p-5 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 class="text-base font-extrabold text-white">📄 Desglose por Página Abierta y Tiempo de Permanencia</h2>
              <p class="text-xs text-slate-400">Qué páginas han abierto los usuarios y cuánto tiempo han estado en cada una.</p>
            </div>
            <input type="text" [ngModel]="pageFilter()" (ngModelChange)="pageFilter.set($event)" placeholder="Filtrar..." class="input input-sm input-bordered w-full sm:w-60 bg-slate-950 border-slate-700 text-white" />
          </div>
          <div class="overflow-x-auto">
            <table class="table table-sm w-full">
              <thead>
                <tr class="bg-slate-950 text-slate-300 text-[11px] uppercase border-b border-slate-800">
                  <th (click)="sortPages('title')" class="cursor-pointer whitespace-nowrap">Sección {{ pageInd('title') }}</th>
                  <th (click)="sortPages('path')" class="cursor-pointer whitespace-nowrap">Ruta URL {{ pageInd('path') }}</th>
                  <th (click)="sortPages('views')" class="cursor-pointer whitespace-nowrap">Aperturas {{ pageInd('views') }}</th>
                  <th (click)="sortPages('uniqueUsers')" class="cursor-pointer whitespace-nowrap">Usuarios {{ pageInd('uniqueUsers') }}</th>
                  <th (click)="sortPages('avgDwellSeconds')" class="cursor-pointer whitespace-nowrap">Tiempo Medio {{ pageInd('avgDwellSeconds') }}</th>
                  <th (click)="sortPages('maxDwellSeconds')" class="cursor-pointer whitespace-nowrap">Tiempo Máximo {{ pageInd('maxDwellSeconds') }}</th>
                  <th (click)="sortPages('totalDwellSeconds')" class="cursor-pointer whitespace-nowrap">Tiempo Acumulado {{ pageInd('totalDwellSeconds') }}</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800/70">
                <tr *ngFor="let p of displayedPages()" class="hover:bg-slate-800/40">
                  <td class="whitespace-nowrap font-bold text-white text-xs">{{ p.title }}</td>
                  <td class="whitespace-nowrap font-mono text-xs text-sky-300">{{ p.path }}</td>
                  <td class="whitespace-nowrap font-mono text-xs font-bold text-amber-300">{{ p.views }}</td>
                  <td class="whitespace-nowrap font-mono text-xs text-slate-200">{{ p.uniqueUsers }}</td>
                  <td class="whitespace-nowrap font-mono text-xs font-bold text-emerald-300">{{ formatDuration(p.avgDwellSeconds) }}</td>
                  <td class="whitespace-nowrap font-mono text-xs text-slate-300">{{ formatDuration(p.maxDwellSeconds) }}</td>
                  <td class="whitespace-nowrap font-mono text-xs text-slate-300">{{ formatDuration(p.totalDwellSeconds) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- TABLA 3: LOG DETALLADO EN TIEMPO REAL -->
        <section class="rounded-2xl border border-slate-800 bg-slate-900/85 overflow-hidden">
          <div class="p-4 sm:p-5 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 class="text-base font-extrabold text-white">⚡ Log de Sesiones e Interacciones ({{ displayedLogs().length }})</h2>
              <p class="text-xs text-slate-400">Detalle individual por visitante/usuario, página abierta y segundos exactos de lectura.</p>
            </div>
            <input type="text" [ngModel]="logFilter()" (ngModelChange)="logFilter.set($event)" placeholder="Filtrar..." class="input input-sm input-bordered w-full sm:w-60 bg-slate-950 border-slate-700 text-white" />
          </div>
          <div class="overflow-x-auto max-h-96">
            <table class="table table-xs sm:table-sm w-full">
              <thead>
                <tr class="bg-slate-950 text-slate-300 text-[11px] uppercase border-b border-slate-800">
                  <th (click)="sortLogs('timestampIso')" class="cursor-pointer whitespace-nowrap">Timestamp {{ logInd('timestampIso') }}</th>
                  <th (click)="sortLogs('userEmail')" class="cursor-pointer whitespace-nowrap">Usuario {{ logInd('userEmail') }}</th>
                  <th (click)="sortLogs('userRole')" class="cursor-pointer whitespace-nowrap">Tipo / Login {{ logInd('userRole') }}</th>
                  <th (click)="sortLogs('pageTitle')" class="cursor-pointer whitespace-nowrap">Página Abierta {{ logInd('pageTitle') }}</th>
                  <th (click)="sortLogs('dwellSeconds')" class="cursor-pointer whitespace-nowrap">Tiempo Estancia {{ logInd('dwellSeconds') }}</th>
                  <th (click)="sortLogs('device')" class="cursor-pointer whitespace-nowrap">Dispositivo {{ logInd('device') }}</th>
                  <th (click)="sortLogs('isLive')" class="cursor-pointer whitespace-nowrap">Origen {{ logInd('isLive') }}</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800/70">
                <tr *ngFor="let l of displayedLogs()" class="hover:bg-slate-800/40 font-mono text-xs">
                  <td class="whitespace-nowrap text-slate-400">{{ l.timestampIso | date:'dd/MM HH:mm:ss' }}</td>
                  <td class="whitespace-nowrap text-white">{{ l.userEmail }}</td>
                  <td class="whitespace-nowrap font-sans">
                    <span
                      class="badge badge-xs shrink-0 whitespace-nowrap"
                      [ngClass]="l.userRole === 'admin' ? 'badge-warning' : l.userRole === 'usuario' ? 'badge-info' : 'badge-ghost border-slate-700 text-sky-200'">
                      {{ l.userRole === 'admin' ? '🛡️ Admin' : l.userRole === 'usuario' ? '🔐 Logueado' : '👤 Anónimo (Sin Login)' }}
                    </span>
                  </td>
                  <td class="whitespace-nowrap font-sans font-bold text-sky-300">{{ l.pageTitle }} <span class="font-mono text-[10px] text-slate-500">({{ l.path }})</span></td>
                  <td class="whitespace-nowrap font-bold text-emerald-300">{{ formatDuration(l.dwellSeconds) }}</td>
                  <td class="whitespace-nowrap font-sans text-slate-300">{{ l.device }}</td>
                  <td class="whitespace-nowrap">
                    <span class="badge badge-xs shrink-0 whitespace-nowrap" [ngClass]="l.isLive ? 'badge-success' : 'badge-warning'">
                      {{ l.isLive ? 'REAL EN VIVO' : 'Demo Fake' }}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
        </ng-container>
      </ng-container>
    </div>
  `,
})
export class AdminComponent implements OnInit {
  public readonly auth = inject(AuthService);
  public readonly tracker = inject(AnalyticsTrackerService);
  public readonly community = inject(CommunityService);

  public adminView = signal<'all' | 'comunidad' | 'analitica'>('all');
  public adminDmFilter = signal('');
  public adminGroupMsgFilter = signal('');
  public adminProfileFilter = signal('');
  public selectedAdminThreadId = signal<string>('');

  public dailyFilter = signal('');
  public dailySort = signal<SortState>({ column: 'date', direction: 'desc' });
  public pageFilter = signal('');
  public pageSort = signal<SortState>({ column: 'views', direction: 'desc' });
  public logFilter = signal('');
  public logSort = signal<SortState>({ column: 'timestampIso', direction: 'desc' });

  ngOnInit(): void {
    if (this.auth.isAdmin()) {
      void this.syncAllAdmin();
    }
  }

  public async syncAllAdmin(): Promise<void> {
    await Promise.all([this.tracker.syncFromFirestore(), this.community.syncAllFromFirestore()]);
  }

  public readonly rightSwipesCount = computed(() =>
    this.community.swipes().filter((s) => s.direction === 'right').length
  );

  public readonly leftSwipesCount = computed(() =>
    this.community.swipes().filter((s) => s.direction === 'left').length
  );

  public readonly filteredAdminThreads = computed<DirectChatThreadSummary[]>(() => {
    const q = this.adminDmFilter().trim().toLowerCase();
    const list = this.community.allDirectThreadsForAdmin();
    if (!q) return list;
    return list.filter((th) => {
      const names = th.participants.map((p) => `${p.name} ${p.email}`).join(' ').toLowerCase();
      const msgs = th.messages.map((m) => m.text).join(' ').toLowerCase();
      return names.includes(q) || msgs.includes(q);
    });
  });

  public readonly selectedAdminThread = computed<DirectChatThreadSummary | null>(() => {
    const list = this.filteredAdminThreads();
    const id = this.selectedAdminThreadId();
    return list.find((t) => t.threadId === id) || list[0] || null;
  });

  public readonly filteredAdminGroupMessages = computed(() => {
    const q = this.adminGroupMsgFilter().trim().toLowerCase();
    const list = [...this.community.groupMessages()].sort((a, b) => b.timestampMs - a.timestampMs);
    if (!q) return list;
    return list.filter((m) =>
      `${m.tripTitle} ${m.senderName} ${m.senderEmail} ${m.text}`.toLowerCase().includes(q)
    );
  });

  public readonly filteredAdminProfiles = computed(() => {
    const q = this.adminProfileFilter().trim().toLowerCase();
    const list = this.community.profiles();
    if (!q) return list;
    return list.filter((p) =>
      `${p.displayName} ${p.email} ${p.nationality} ${p.sex} ${p.languages.join(' ')}`.toLowerCase().includes(q)
    );
  });

  public readonly adminSexSummary = computed(() =>
    this.community
      .profileStats()
      .bySex.map((s) => `${s.label}: ${s.count}`)
      .join(' · ')
  );

  public readonly adminTopNationalitiesSummary = computed(() =>
    this.community
      .profileStats()
      .byNationality.slice(0, 4)
      .map((n) => `${n.flag} ${n.nationality} (${n.count})`)
      .join(', ') || 'Sin datos'
  );

  public readonly todaySummary = computed(() => {
    const todayYmd = new Date().toISOString().slice(0, 10);
    const list = this.tracker.dailyMetrics();
    return list.find((d) => d.date === todayYmd) || {
      date: todayYmd,
      uniqueUsers: 0,
      totalSessions: 0,
      pageViews: 0,
      avgSessionSeconds: 0,
      totalDwellSeconds: 0,
      bounceRatePct: 0,
      topResort: 'Gudauri',
      origin: this.tracker.dataMode() === 'real' ? ('real' as const) : ('seed' as const),
    };
  });

  public readonly totalUsers14d = computed(() =>
    this.tracker.dailyMetrics().reduce((s, d) => s + d.uniqueUsers, 0)
  );
  public readonly totalPageViews14d = computed(() =>
    this.tracker.dailyMetrics().reduce((s, d) => s + d.pageViews, 0)
  );
  public readonly totalDwellOverall = computed(() =>
    this.tracker.pagePerformance().reduce((s, p) => s + p.totalDwellSeconds, 0)
  );
  public readonly avgDwellOverall = computed(() => {
    const rows = this.tracker.pagePerformance();
    const views = rows.reduce((s, p) => s + p.views, 0);
    return views > 0 ? Math.round(this.totalDwellOverall() / views) : 0;
  });
  public readonly topPage = computed<PagePerformanceRow | null>(
    () => this.tracker.pagePerformance()[0] ?? null
  );

  public readonly displayedDaily = computed(() =>
    sortAndFilterRows(this.tracker.dailyMetrics(), this.dailyFilter(), this.dailySort())
  );
  public readonly displayedPages = computed(() =>
    sortAndFilterRows(this.tracker.pagePerformance(), this.pageFilter(), this.pageSort())
  );
  public readonly displayedLogs = computed(() =>
    sortAndFilterRows(this.tracker.allSessionLogs(), this.logFilter(), this.logSort())
  );

  public sortDaily(c: string): void { this.dailySort.set(toggleSortState(this.dailySort(), c)); }
  public dailyInd(c: string): string { return sortIndicator(this.dailySort(), c); }
  public sortPages(c: string): void { this.pageSort.set(toggleSortState(this.pageSort(), c)); }
  public pageInd(c: string): string { return sortIndicator(this.pageSort(), c); }
  public sortLogs(c: string): void { this.logSort.set(toggleSortState(this.logSort(), c)); }
  public logInd(c: string): string { return sortIndicator(this.logSort(), c); }

  public formatDuration(totalSec: number): string {
    const s = Math.max(0, Math.round(totalSec));
    const mins = Math.floor(s / 60);
    const rem = s % 60;
    return mins > 0 ? `${mins}m ${String(rem).padStart(2, '0')}s` : `${rem}s`;
  }

  public readonly dailyUsersChartData = computed<ChartData<'bar'>>(() => {
    const rows = this.tracker.dailyMetrics();
    return {
      labels: rows.map((r) => r.date.slice(5)),
      datasets: [
        {
          label: 'Usuarios Únicos',
          data: rows.map((r) => r.uniqueUsers),
          backgroundColor: '#f59e0b',
          borderRadius: 5,
        },
        {
          label: 'Páginas Abiertas',
          data: rows.map((r) => r.pageViews),
          backgroundColor: 'rgba(56, 189, 248, 0.55)',
          borderRadius: 5,
        },
      ],
    };
  });

  public readonly pageDwellChartData = computed<ChartData<'bar'>>(() => {
    const rows = this.tracker.pagePerformance().slice(0, 7);
    return {
      labels: rows.map((r) => r.title),
      datasets: [
        {
          label: 'Tiempo Medio (s)',
          data: rows.map((r) => r.avgDwellSeconds),
          backgroundColor: '#10b981',
          borderRadius: 5,
        },
      ],
    };
  });

  public readonly resortShareChartData = computed<ChartData<'doughnut'>>(() => {
    const logs = this.tracker.allSessionLogs();
    const slugs = ['gudauri', 'bakuriani', 'tetnuldi', 'hatsvali', 'goderdzi'];
    const counts = slugs.map(
      (slug) => logs.filter((l) => l.path.toLowerCase().includes(slug)).length
    );
    return {
      labels: ['Gudauri', 'Bakuriani', 'Tetnuldi', 'Hatsvali', 'Goderdzi'],
      datasets: [
        {
          data: counts,
          backgroundColor: ['#38bdf8', '#22c55e', '#a855f7', '#06b6d4', '#f59e0b'],
          borderWidth: 0,
        },
      ],
    };
  });

  public readonly dailyBarOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { labels: { color: '#cbd5e1', font: { size: 11 } } } },
    scales: {
      x: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(51,65,85,0.25)' } },
      y: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(51,65,85,0.25)' } },
    },
  };

  public readonly horizontalBarOptions: ChartConfiguration<'bar'>['options'] = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(51,65,85,0.25)' } },
      y: { ticks: { color: '#e2e8f0', font: { size: 10 } }, grid: { display: false } },
    },
  };

  public readonly doughnutOptions: ChartConfiguration<'doughnut'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'bottom', labels: { color: '#cbd5e1', font: { size: 10 }, boxWidth: 10 } },
    },
  };
}
