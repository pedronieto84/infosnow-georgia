import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  Component,
  ElementRef,
  ViewChild,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Chart, ChartConfiguration, ChartData, registerables } from 'chart.js';
import { BaseChartDirective } from 'ng2-charts';
import { ThemeService } from '../../core/services/theme.service';
import {
  GEORGIA_RESORTS,
  HISTORICAL_SNOW_ARCHIVE,
  HistoricalResortArchive,
} from '../../core/data/georgia-resorts.data';
import { ResortSlug } from '../../core/models/resort.model';
import { DataOriginInfoComponent } from '../../shared/components/data-origin-info.component';
import {
  SortState,
  sortAndFilterRows,
  sortIndicator,
  toggleSortState,
} from '../../shared/utils/table-utils';

Chart.register(...registerables);

interface GoogleChartsGlobal {
  charts: {
    load: (version: string, packages: { packages: string[] }) => void;
    setOnLoadCallback: (cb: () => void) => void;
  };
  visualization: {
    DataTable: new () => {
      addColumn: (col: { type: string; id: string }) => void;
      addRows: (rows: Array<[string, string, Date, Date]>) => void;
    };
    Timeline: new (container: HTMLElement) => {
      draw: (data: unknown, options: Record<string, unknown>) => void;
    };
  };
}

interface CalendarDayCell {
  mmdd: string;
  dayNum: number;
  snowCm: number;
  avgCm: number;
}

interface CalendarMonthBlock {
  monthKey: string;
  monthLabel: string;
  days: CalendarDayCell[];
  monthAvgCm: number;
  monthPeakCm: number;
}

const SEASON_MONTHS: Array<{ key: string; label: string; daysCount: number }> = [
  { key: '11', label: 'Noviembre', daysCount: 30 },
  { key: '12', label: 'Diciembre', daysCount: 31 },
  { key: '01', label: 'Enero', daysCount: 31 },
  { key: '02', label: 'Febrero', daysCount: 28 },
  { key: '03', label: 'Marzo', daysCount: 31 },
  { key: '04', label: 'Abril', daysCount: 30 },
  { key: '05', label: 'Mayo', daysCount: 15 },
];

@Component({
  selector: 'app-historico',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, BaseChartDirective, DataOriginInfoComponent],
  template: `
    <div class="space-y-6">
      <!-- Header -->
      <section class="rounded-3xl border border-slate-800 bg-gradient-to-r from-slate-900 via-slate-950 to-cyan-950/60 p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div class="flex items-center gap-2 mb-2 flex-wrap">
            <span class="badge badge-info badge-xs font-mono font-bold whitespace-nowrap">
              📅 ARCHIVO HISTÓRICO 2021–2026
            </span>
            <app-data-origin-info
              originType="real"
              [showTag]="true"
              title="Archivo Histórico Real (ERA5-Land)"
              source="Datos reales diarios extraídos de https://archive-api.open-meteo.com/v1/archive (re-análisis satelital ERA5-Land) para las coordenadas y cotas medias-altas de las 5 estaciones desde Nov 2021 hasta ayer."
              formula="Temporada operativa estimada = días consecutivos entre Dic y May con manto nivoso real ≥ 25 cm."
              caveat="Las fechas históricas reflejan cobertura natural ≥ 25 cm; estaciones con cañones (Didveli, Pirveli) pueden operar puntualmente antes.">
            </app-data-origin-info>
          </div>
          <h1 class="text-2xl sm:text-3xl font-black text-white">
            Calendario Histórico de Grosores &amp; Timeline de Temporadas
          </h1>
          <p class="text-xs sm:text-sm text-slate-300 mt-1">
            Analiza el espesor real de nieve cada día de los últimos 6 inviernos, los promedios por estación y las fechas de apertura y cierre en Google Charts Timeline.
          </p>
        </div>

        <div class="flex flex-wrap gap-1.5 shrink-0">
          <button
            *ngFor="let r of resorts"
            type="button"
            (click)="selectedSlug.set(r.slug)"
            class="btn btn-xs font-bold"
            [ngClass]="selectedSlug() === r.slug ? 'btn-info text-slate-950' : 'btn-ghost border border-slate-700'">
            {{ r.name }}
          </button>
        </div>
      </section>

      <!-- 1. GOOGLE CHARTS TIMELINE: APERTURA Y CIERRE -->
      <section class="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 space-y-4 shadow-xl">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 class="text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
              <span>📊</span>
              <span>Google Charts Timeline · Fechas de Apertura y Cierre</span>
              <app-data-origin-info
                originType="deducido"
                [showTag]="true"
                title="Cálculo de Apertura y Cierre (Google Charts)"
                source="Calculado matemáticamente sobre los datos diarios reales de manto nivoso ERA5-Land (2021–2026) con umbral ≥ 25 cm."
                formula="Promedio = media aritmética del primer y último día esquiable entre temporadas completas.">
              </app-data-origin-info>
            </h2>
            <p class="text-xs text-slate-400">
              Visualiza las ventanas promedio de temporada en Georgia o desglosa año por año para {{ activeArchive().name }}.
            </p>
          </div>

          <div class="flex items-center gap-1.5">
            <button
              type="button"
              (click)="timelineMode.set('avg')"
              class="btn btn-xs font-bold"
              [ngClass]="timelineMode() === 'avg' ? 'btn-info text-slate-950' : 'btn-ghost border border-slate-700'">
              Promedio 5 Estaciones
            </button>
            <button
              type="button"
              (click)="timelineMode.set('years')"
              class="btn btn-xs font-bold"
              [ngClass]="timelineMode() === 'years' ? 'btn-info text-slate-950' : 'btn-ghost border border-slate-700'">
              Año por Año ({{ activeArchive().name }})
            </button>
          </div>
        </div>

        <!-- Google Timeline Chart Mount Container -->
        <div class="rounded-xl border border-slate-800 bg-slate-950 p-3 overflow-x-auto">
          <div #timelineContainer class="w-full min-w-[600px]" [style.height.px]="timelineMode() === 'avg' ? 270 : 320"></div>
          <p *ngIf="timelineError()" class="text-xs text-amber-300 mt-2">
            {{ timelineError() }}
          </p>
        </div>

        <!-- Summary Cards of Avg Dates -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div
            *ngFor="let item of allArchivesList"
            (click)="selectedSlug.set(item.slug)"
            class="cursor-pointer rounded-xl border p-3 transition-all"
            [ngClass]="selectedSlug() === item.slug
              ? 'bg-sky-500/15 border-sky-400/70'
              : 'bg-slate-950/80 border-slate-800 hover:border-slate-600'">
            <div class="flex items-center justify-between gap-2">
              <span class="font-extrabold text-sm text-white">{{ item.name }}</span>
              <span class="badge badge-xs badge-info font-mono whitespace-nowrap">{{ item.referenceElevationM }} m</span>
            </div>
            <div class="mt-2 text-[11px] font-mono text-emerald-300">
              Apertura prom: <strong>{{ formatMmDdEs(item.avgOpenMmDd) }}</strong>
            </div>
            <div class="text-[11px] font-mono text-amber-300">
              Cierre prom: <strong>{{ formatMmDdEs(item.avgCloseMmDd) }}</strong>
            </div>
            <div class="text-[10px] text-slate-400 mt-1">
              {{ item.avgSeasonDays }} días nieve/año · Récord {{ item.peakRecordCm }} cm
            </div>
          </div>
        </div>
      </section>

      <!-- 2. CALENDARIO TÉRMICO INNOVADOR DE GROSORES POR AÑO Y PROMEDIO -->
      <section class="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 space-y-5 shadow-xl">
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 class="text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
              <span>❄️</span>
              <span>Glacier Calendar Matrix · Grosores Diarios en {{ activeArchive().name }} ({{ activeArchive().referenceElevationM }} m)</span>
            </h2>
            <p class="text-xs text-slate-400">
              Cada celda muestra el espesor real del día (cm) y una microbarra proporcional. Haz clic en cualquier fecha para comparar ese día entre todos los años.
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              (click)="selectedSeasonId.set('avg')"
              class="btn btn-xs font-bold"
              [ngClass]="selectedSeasonId() === 'avg' ? 'btn-success text-slate-950' : 'btn-ghost border border-slate-700'">
              Promedio Histórico
            </button>
            <button
              *ngFor="let s of activeArchive().seasons"
              type="button"
              (click)="selectedSeasonId.set(s.id)"
              class="btn btn-xs font-mono font-bold"
              [ngClass]="selectedSeasonId() === s.id ? 'btn-info text-slate-950' : 'btn-ghost border border-slate-700'">
              {{ s.label }}
            </button>
          </div>
        </div>

        <!-- Legend -->
        <div class="flex flex-wrap items-center gap-2 text-[11px] text-slate-300">
          <span class="font-bold text-slate-400">Escala real (cm):</span>
          <span class="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-slate-400">0–10 cm</span>
          <span class="px-2 py-0.5 rounded bg-slate-800/80 border border-slate-700 text-sky-200">11–49 cm</span>
          <span class="px-2 py-0.5 rounded bg-sky-900/70 border border-sky-600/50 text-sky-100">50–99 cm</span>
          <span class="px-2 py-0.5 rounded bg-cyan-600/60 border border-cyan-400/60 text-white">100–169 cm</span>
          <span class="px-2 py-0.5 rounded bg-emerald-500/70 border border-emerald-300 text-slate-950 font-bold">170+ cm</span>
        </div>

        <!-- Calendar Months Grid -->
        <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          <div
            *ngFor="let month of calendarMonths()"
            class="rounded-2xl border border-slate-800 bg-slate-950/90 p-3.5 space-y-2.5">
            <div class="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
              <span class="font-extrabold text-sm text-white">{{ month.monthLabel }}</span>
              <span class="badge badge-xs badge-info font-mono whitespace-nowrap">
                Med {{ month.monthAvgCm }}cm · Max {{ month.monthPeakCm }}cm
              </span>
            </div>

            <div class="grid grid-cols-7 gap-1">
              <button
                *ngFor="let d of month.days"
                type="button"
                (click)="selectedMmDd.set(d.mmdd)"
                [title]="formatMmDdEs(d.mmdd) + ': ' + d.snowCm + ' cm (prom ' + d.avgCm + ' cm)'"
                class="relative h-12 rounded-lg border flex flex-col items-center justify-between p-1 transition-all overflow-hidden"
                [ngClass]="[cellColorClass(d.snowCm), selectedMmDd() === d.mmdd ? 'ring-2 ring-amber-400 scale-105 z-10' : 'hover:border-sky-400/70']">
                <span class="text-[9px] font-mono opacity-80 leading-none z-10">{{ d.dayNum }}</span>
                <span class="text-[10px] font-mono font-black leading-none z-10">{{ d.snowCm }}</span>
                <div
                  class="absolute bottom-0 inset-x-0 bg-white/20 pointer-events-none"
                  [style.height.%]="Math.min(100, (d.snowCm / Math.max(100, activeArchive().peakRecordCm)) * 100)">
                </div>
              </button>
            </div>
          </div>
        </div>

        <!-- Selected Day Cross-Year Comparison Drawer + Chart -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2 border-t border-slate-800">
          <div class="lg:col-span-5 rounded-2xl border border-sky-500/35 bg-slate-950 p-4 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <h3 class="text-sm font-extrabold text-white">
                🔎 Comparativa del {{ formatMmDdEs(selectedMmDd()) }} en {{ activeArchive().name }}
              </h3>
              <span class="badge badge-info badge-xs font-mono whitespace-nowrap">
                Prom: {{ activeArchive().averageByMmDd[selectedMmDd()] || 0 }} cm
              </span>
            </div>

            <div class="space-y-2">
              <div
                *ngFor="let row of selectedDayByYear()"
                class="flex items-center justify-between gap-2 text-xs">
                <span class="font-mono font-bold text-slate-300 w-20 shrink-0">{{ row.label }}</span>
                <div class="flex-1 h-2.5 rounded-full bg-slate-900 border border-slate-800 overflow-hidden">
                  <div
                    class="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-300"
                    [style.width.%]="Math.min(100, (row.cm / Math.max(120, activeArchive().peakRecordCm)) * 100)">
                  </div>
                </div>
                <span class="font-mono font-bold text-sky-300 w-16 text-right shrink-0">{{ row.cm }} cm</span>
              </div>
            </div>
          </div>

          <!-- Multi-Year Overlapping Curves Chart -->
          <div class="lg:col-span-7 rounded-2xl border border-slate-800 bg-slate-950 p-4 space-y-2">
            <h3 class="text-sm font-extrabold text-white">
              📈 Curva Estacional por Año vs. Promedio Histórico ({{ activeArchive().name }})
            </h3>
            <div class="h-60 w-full">
              <canvas baseChart type="line" [data]="seasonCurvesChartData()" [options]="lineChartOptions"></canvas>
            </div>
          </div>
        </div>
      </section>

      <!-- 3. TABLA HISTÓRICA DE TODAS LAS TEMPORADAS (FILTRABLE Y ORDENABLE) -->
      <section class="rounded-2xl border border-slate-800 bg-slate-900/85 overflow-hidden">
        <div class="p-4 sm:p-5 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 class="text-base font-extrabold text-white">
              📋 Registro Histórico de Temporadas en Georgia (2021–2026)
            </h2>
            <p class="text-xs text-slate-400">
              Picos máximos reales (cm), promedios diarios y ventanas de nieve esquiable (≥ 25 cm) en cada estación.
            </p>
          </div>
          <input
            type="text"
            [ngModel]="tableFilter()"
            (ngModelChange)="tableFilter.set($event)"
            placeholder="Filtrar..."
            class="input input-sm input-bordered w-full sm:w-64 bg-slate-950 border-slate-700 text-white" />
        </div>

        <div class="overflow-x-auto">
          <table class="table table-sm w-full">
            <thead>
              <tr class="bg-slate-950 text-slate-300 text-[11px] uppercase border-b border-slate-800">
                <th (click)="onSort('resortName')" class="cursor-pointer whitespace-nowrap">Estación {{ ind('resortName') }}</th>
                <th (click)="onSort('seasonLabel')" class="cursor-pointer whitespace-nowrap">Temporada {{ ind('seasonLabel') }}</th>
                <th (click)="onSort('estimatedOpenDate')" class="cursor-pointer whitespace-nowrap">Inicio ≥25cm {{ ind('estimatedOpenDate') }}</th>
                <th (click)="onSort('estimatedCloseDate')" class="cursor-pointer whitespace-nowrap">Fin ≥25cm {{ ind('estimatedCloseDate') }}</th>
                <th (click)="onSort('daysWithSnow25Cm')" class="cursor-pointer whitespace-nowrap">Días Esquiables {{ ind('daysWithSnow25Cm') }}</th>
                <th (click)="onSort('avgSnowCm')" class="cursor-pointer whitespace-nowrap">Grosor Medio {{ ind('avgSnowCm') }}</th>
                <th (click)="onSort('peakSnowCm')" class="cursor-pointer whitespace-nowrap">Pico Máximo {{ ind('peakSnowCm') }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800/70">
              <tr *ngFor="let row of displayedSeasonRows()" class="hover:bg-slate-800/40 font-mono text-xs">
                <td class="whitespace-nowrap font-sans font-bold text-white">
                  <a [routerLink]="['/estacion', row.slug]" class="text-sky-300 hover:underline">{{ row.resortName }}</a>
                  <span class="text-[10px] text-slate-400 ml-1">({{ row.elevM }}m)</span>
                </td>
                <td class="whitespace-nowrap font-bold text-white">{{ row.seasonLabel }}</td>
                <td class="whitespace-nowrap text-emerald-300">{{ row.estimatedOpenDate }}</td>
                <td class="whitespace-nowrap text-amber-300">{{ row.estimatedCloseDate }}</td>
                <td class="whitespace-nowrap text-slate-200">{{ row.daysWithSnow25Cm }} días</td>
                <td class="whitespace-nowrap text-sky-300">{{ row.avgSnowCm }} cm</td>
                <td class="whitespace-nowrap font-extrabold text-white">{{ row.peakSnowCm }} cm</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `,
})
export class HistoricoComponent implements AfterViewInit {
  public readonly Math = Math;
  private readonly theme = inject(ThemeService);
  public readonly resorts = GEORGIA_RESORTS;
  public readonly allArchivesList: HistoricalResortArchive[] = GEORGIA_RESORTS.map(
    (r) => HISTORICAL_SNOW_ARCHIVE.resorts[r.slug]
  );

  @ViewChild('timelineContainer') timelineContainer?: ElementRef<HTMLElement>;

  public selectedSlug = signal<ResortSlug>('gudauri');
  public selectedSeasonId = signal<string>('avg');
  public selectedMmDd = signal<string>('02-15');
  public timelineMode = signal<'avg' | 'years'>('avg');
  public timelineError = signal<string>('');
  public googleChartsReady = signal<boolean>(false);

  public tableFilter = signal('');
  public sortState = signal<SortState>({ column: 'seasonLabel', direction: 'desc' });

  public readonly activeArchive = computed<HistoricalResortArchive>(
    () => HISTORICAL_SNOW_ARCHIVE.resorts[this.selectedSlug()] || this.allArchivesList[0]
  );

  constructor() {
    effect(() => {
      const ready = this.googleChartsReady();
      const _mode = this.timelineMode();
      const _slug = this.selectedSlug();
      const _isDay = this.theme.isDay();
      if (ready && this.timelineContainer?.nativeElement) {
        this.drawGoogleTimeline();
      }
    });
  }

  ngAfterViewInit(): void {
    this.ensureGoogleChartsLoaded();
  }

  private ensureGoogleChartsLoaded(): void {
    if (typeof window === 'undefined') return;
    const win = window as unknown as { google?: GoogleChartsGlobal };
    if (win.google?.visualization?.Timeline) {
      this.googleChartsReady.set(true);
      return;
    }

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src*="gstatic.com/charts/loader.js"]'
    );
    const initCharts = () => {
      const g = (window as unknown as { google?: GoogleChartsGlobal }).google;
      if (!g?.charts) {
        this.timelineError.set('No se pudo inicializar Google Charts Timeline en este entorno.');
        return;
      }
      g.charts.load('current', { packages: ['timeline'] });
      g.charts.setOnLoadCallback(() => {
        this.googleChartsReady.set(true);
      });
    };

    if (existingScript) {
      if (win.google?.charts) initCharts();
      else existingScript.addEventListener('load', initCharts);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://www.gstatic.com/charts/loader.js';
    script.async = true;
    script.onload = initCharts;
    script.onerror = () =>
      this.timelineError.set('Google Charts (gstatic.com) no accesible offline; consulta las tarjetas inferiores.');
    document.head.appendChild(script);
  }

  private drawGoogleTimeline(): void {
    const container = this.timelineContainer?.nativeElement;
    const g = (window as unknown as { google?: GoogleChartsGlobal }).google;
    if (!container || !g?.visualization?.Timeline) return;

    try {
      const dataTable = new g.visualization.DataTable();
      dataTable.addColumn({ type: 'string', id: 'Row' });
      dataTable.addColumn({ type: 'string', id: 'Label' });
      dataTable.addColumn({ type: 'date', id: 'Start' });
      dataTable.addColumn({ type: 'date', id: 'End' });

      const rows: Array<[string, string, Date, Date]> = [];
      if (this.timelineMode() === 'avg') {
        for (const arch of this.allArchivesList) {
          const openDt = this.mmddToSeasonDate(arch.avgOpenMmDd);
          const closeDt = this.mmddToSeasonDate(arch.avgCloseMmDd);
          rows.push([
            arch.name,
            `Prom: ${this.formatMmDdEs(arch.avgOpenMmDd)} – ${this.formatMmDdEs(arch.avgCloseMmDd)} (${arch.avgSeasonDays}d)`,
            openDt,
            closeDt,
          ]);
        }
      } else {
        const arch = this.activeArchive();
        for (const s of arch.seasons) {
          const openDt = this.isoToNormalizedDate(s.estimatedOpenDate);
          const closeDt = this.isoToNormalizedDate(s.estimatedCloseDate);
          if (closeDt > openDt) {
            rows.push([
              s.label,
              `${s.estimatedOpenDate.slice(5)} → ${s.estimatedCloseDate.slice(5)} (Pico ${s.peakSnowCm}cm)`,
              openDt,
              closeDt,
            ]);
          }
        }
      }

      dataTable.addRows(rows);
      const isDay = this.theme.isDay();
      const chart = new g.visualization.Timeline(container);
      chart.draw(dataTable, {
        backgroundColor: isDay ? '#f8fafc' : '#020617',
        colors: ['#0284c7', '#16a34a', '#9333ea', '#0891b2', '#d97706'],
        timeline: {
          rowLabelStyle: { color: isDay ? '#0f172a' : '#f8fafc', fontSize: 12, bold: true },
          barLabelStyle: { color: '#ffffff', fontSize: 11, bold: true },
        },
        hAxis: {
          format: 'MMM dd',
        },
      });
      this.timelineError.set('');
    } catch {
      this.timelineError.set('Error renderizando Google Charts Timeline.');
    }
  }

  private mmddToSeasonDate(mmdd: string): Date {
    const m = parseInt(mmdd.slice(0, 2), 10);
    const d = parseInt(mmdd.slice(3, 5), 10);
    return new Date(m >= 11 ? 2024 : 2025, m - 1, d);
  }

  private isoToNormalizedDate(iso: string): Date {
    const m = parseInt(iso.slice(5, 7), 10);
    const d = parseInt(iso.slice(8, 10), 10);
    return new Date(m >= 11 ? 2024 : 2025, m - 1, d);
  }

  public formatMmDdEs(mmdd: string): string {
    const [mStr, dStr] = mmdd.split('-');
    const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    const mIdx = Math.max(0, Math.min(11, parseInt(mStr || '1', 10) - 1));
    return `${parseInt(dStr || '1', 10)} ${months[mIdx]}`;
  }

  public readonly calendarMonths = computed<CalendarMonthBlock[]>(() => {
    const arch = this.activeArchive();
    const sId = this.selectedSeasonId();
    const seasonObj = sId === 'avg' ? null : arch.seasons.find((s) => s.id === sId) || null;
    const sourceDays: Record<string, number> = seasonObj ? seasonObj.days : arch.averageByMmDd;

    return SEASON_MONTHS.map((m) => {
      const days: CalendarDayCell[] = [];
      let sum = 0;
      let peak = 0;
      let counted = 0;
      for (let d = 1; d <= m.daysCount; d++) {
        const mmdd = `${m.key}-${String(d).padStart(2, '0')}`;
        const hasVal = sourceDays[mmdd] !== undefined;
        const snowCm = hasVal ? sourceDays[mmdd] : 0;
        const avgCm = arch.averageByMmDd[mmdd] || 0;
        if (hasVal) {
          sum += snowCm;
          if (snowCm > peak) peak = snowCm;
          counted++;
        }
        days.push({ mmdd, dayNum: d, snowCm, avgCm });
      }
      return {
        monthKey: m.key,
        monthLabel: m.label,
        days,
        monthAvgCm: counted > 0 ? Math.round(sum / counted) : 0,
        monthPeakCm: peak,
      };
    });
  });

  public readonly selectedDayByYear = computed(() => {
    const arch = this.activeArchive();
    const mmdd = this.selectedMmDd();
    return arch.seasons.map((s) => ({
      label: s.label,
      cm: s.days[mmdd] ?? 0,
    }));
  });

  public cellColorClass(cm: number): string {
    if (cm >= 170) return 'bg-emerald-500/75 border-emerald-300 text-slate-950';
    if (cm >= 100) return 'bg-cyan-600/65 border-cyan-400/70 text-white';
    if (cm >= 50) return 'bg-sky-900/75 border-sky-500/50 text-sky-100';
    if (cm >= 11) return 'bg-slate-800/85 border-slate-700 text-sky-200';
    return 'bg-slate-950 border-slate-800/80 text-slate-500';
  }

  public readonly seasonCurvesChartData = computed<ChartData<'line'>>(() => {
    const arch = this.activeArchive();
    const sampleKeys: string[] = [];
    for (const m of SEASON_MONTHS) {
      for (let d = 1; d <= m.daysCount; d += 7) {
        sampleKeys.push(`${m.key}-${String(d).padStart(2, '0')}`);
      }
    }
    const palette = ['#64748b', '#818cf8', '#a855f7', '#22c55e', '#f59e0b', '#f43f5e'];

    return {
      labels: sampleKeys.map((k) => this.formatMmDdEs(k)),
      datasets: [
        {
          label: 'Promedio Histórico (2021–2026)',
          data: sampleKeys.map((k) => arch.averageByMmDd[k] ?? 0),
          borderColor: '#38bdf8',
          backgroundColor: 'rgba(56, 189, 248, 0.16)',
          borderWidth: 3.5,
          fill: true,
          tension: 0.35,
        },
        ...arch.seasons.map((s, idx) => ({
          label: s.label,
          data: sampleKeys.map((k) => s.days[k] ?? null),
          borderColor: palette[idx % palette.length],
          borderWidth: 1.5,
          borderDash: s.id === '2026-27' ? [] : [4, 3],
          tension: 0.3,
          pointRadius: 1.5,
        })),
      ],
    };
  });

  public readonly lineChartOptions: ChartConfiguration<'line'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { labels: { color: '#cbd5e1', font: { size: 10 } } } },
    scales: {
      x: { ticks: { color: '#94a3b8', maxRotation: 45 }, grid: { color: 'rgba(51,65,85,0.25)' } },
      y: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(51,65,85,0.25)' } },
    },
  };

  public readonly allSeasonRows = computed(() =>
    this.allArchivesList.flatMap((arch) =>
      arch.seasons.map((s) => ({
        slug: arch.slug,
        resortName: arch.name,
        elevM: arch.referenceElevationM,
        seasonLabel: s.label,
        estimatedOpenDate: s.estimatedOpenDate,
        estimatedCloseDate: s.estimatedCloseDate,
        daysWithSnow25Cm: s.daysWithSnow25Cm,
        avgSnowCm: s.avgSnowCm,
        peakSnowCm: s.peakSnowCm,
      }))
    )
  );

  public readonly displayedSeasonRows = computed(() =>
    sortAndFilterRows(this.allSeasonRows(), this.tableFilter(), this.sortState())
  );

  public onSort(c: string): void { this.sortState.set(toggleSortState(this.sortState(), c)); }
  public ind(c: string): string { return sortIndicator(this.sortState(), c); }
}
