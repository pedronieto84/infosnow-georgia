import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Chart, ChartConfiguration, ChartData, registerables } from 'chart.js';
import { BaseChartDirective } from 'ng2-charts';
import { PagePerformanceRow } from '../../core/models/resort.model';
import { AnalyticsTrackerService } from '../../core/services/analytics-tracker.service';
import { ADMIN_EMAIL, AuthService } from '../../core/services/auth.service';
import { DataOriginInfoComponent } from '../../shared/components/data-origin-info.component';
import { SortState, sortAndFilterRows, sortIndicator, toggleSortState } from '../../shared/utils/table-utils';

Chart.register(...registerables);

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, FormsModule, BaseChartDirective, DataOriginInfoComponent],
  template: `
    <div class="space-y-6">
      <!-- Gate: Solo accesible para pedro.nieto.sanchez@gmail.com -->
      <section
        *ngIf="!auth.isAdmin()"
        class="max-w-xl mx-auto rounded-3xl border border-amber-500/40 bg-slate-900/95 p-7 text-center space-y-4 shadow-2xl my-8">
        <div class="w-14 h-14 mx-auto rounded-2xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center text-2xl">
          🛡️
        </div>
        <h1 class="text-2xl font-black text-white">Panel de Administración Restringido</h1>
        <p class="text-xs sm:text-sm text-slate-300 leading-relaxed">
          Esta sección muestra la analítica privada de usuarios diarios, páginas abiertas y tiempos de permanencia.
          Solo está autorizada la cuenta <span class="font-mono text-amber-300 font-bold">{{ adminEmail }}</span>.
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
              <span class="badge badge-warning badge-xs font-mono font-bold shrink-0 whitespace-nowrap">🛡️ ADMIN · {{ adminEmail }}</span>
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
              Analítica de Tráfico, Páginas y Tiempos de Permanencia
            </h1>
            <p class="text-xs sm:text-sm text-slate-300 mt-1">
              Monitoriza cuántos usuarios entran cada día, qué páginas abren y cuántos segundos permanecen en cada vista.
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-2.5 shrink-0">
            <!-- Selector Real / Fake -->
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

            <button type="button" (click)="tracker.syncFromFirestore()" class="btn btn-sm btn-outline btn-warning font-bold shrink-0 whitespace-nowrap">
              ↻ Sincronizar Firestore
            </button>
          </div>
        </section>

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
    </div>
  `,
})
export class AdminComponent implements OnInit {
  public readonly auth = inject(AuthService);
  public readonly tracker = inject(AnalyticsTrackerService);
  public readonly adminEmail = ADMIN_EMAIL;

  public dailyFilter = signal('');
  public dailySort = signal<SortState>({ column: 'date', direction: 'desc' });
  public pageFilter = signal('');
  public pageSort = signal<SortState>({ column: 'views', direction: 'desc' });
  public logFilter = signal('');
  public logSort = signal<SortState>({ column: 'timestampIso', direction: 'desc' });

  ngOnInit(): void {
    if (this.auth.isAdmin()) {
      void this.tracker.syncFromFirestore();
    }
  }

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
