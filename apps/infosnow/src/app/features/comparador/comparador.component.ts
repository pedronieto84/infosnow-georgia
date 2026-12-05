import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Chart, ChartConfiguration, ChartData, registerables } from 'chart.js';
import { BaseChartDirective } from 'ng2-charts';
import { GEORGIA_RESORTS, GEL_TO_EUR_RATE } from '../../core/data/georgia-resorts.data';
import { WeatherService } from '../../core/services/weather.service';
import { DataOriginInfoComponent } from '../../shared/components/data-origin-info.component';
import { SortState, sortAndFilterRows, sortIndicator, toggleSortState } from '../../shared/utils/table-utils';

Chart.register(...registerables);

@Component({
  selector: 'app-comparador',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, BaseChartDirective, DataOriginInfoComponent],
  template: `
    <div class="space-y-6">
      <!-- Header -->
      <section class="rounded-3xl border border-slate-800 bg-gradient-to-r from-slate-900 via-slate-950 to-indigo-950/60 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span class="badge badge-info badge-xs font-mono font-bold mb-2">ANÁLISIS COMPARATIVO</span>
          <h1 class="text-2xl sm:text-3xl font-black text-white">
            Comparador Multivariable · 5 Estaciones de Georgia
          </h1>
          <p class="text-xs sm:text-sm text-slate-300 mt-1">
            Compara altitudes, nieve, precios de forfait, hoteles, escuelas, guarderías y coste diario de viaje entre Gudauri, Bakuriani, Tetnuldi, Hatsvali y Goderdzi.
          </p>
        </div>
        <app-data-origin-info
          originType="deducido"
          [showTag]="true"
          title="Metodología del Comparador"
          source="Cotas, pistas, remontes y forfaits reales de MTA; meteo en vivo de Open-Meteo; alojamientos y restaurantes promediados del mercado local."
          formula="Índice Presupuesto Diario = Forfait 1D + Alojamiento Medio + Comida Media">
        </app-data-origin-info>
      </section>

      <!-- Charts Grid -->
      <section class="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 sm:p-5 space-y-2">
          <h2 class="text-sm font-extrabold text-white">Cotas Mínima y Máxima (m)</h2>
          <div class="h-64 w-full">
            <canvas baseChart type="bar" [data]="elevationChartData()" [options]="barOptions"></canvas>
          </div>
        </div>

        <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 sm:p-5 space-y-2">
          <h2 class="text-sm font-extrabold text-white">Presupuesto Diario Estimado (GEL)</h2>
          <p class="text-[11px] text-slate-400">Forfait 1D + Alojamiento Medio + Comida Media</p>
          <div class="h-60 w-full">
            <canvas baseChart type="bar" [data]="budgetChartData()" [options]="stackedBarOptions"></canvas>
          </div>
        </div>

        <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 sm:p-5 space-y-2">
          <h2 class="text-sm font-extrabold text-white">Perfil Radar de Estaciones</h2>
          <div class="h-64 w-full">
            <canvas baseChart type="radar" [data]="radarChartData()" [options]="radarOptions"></canvas>
          </div>
        </div>
      </section>

      <!-- Comparison Table -->
      <section class="rounded-2xl border border-slate-800 bg-slate-900/85 overflow-hidden">
        <div class="p-4 sm:p-5 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 class="text-base font-extrabold text-white">Tabla Comparativa Completa (Valores en GEL y €)</h2>
            <p class="text-xs text-slate-400">Pulsa cualquier columna para ordenar la estación más conveniente para tu viaje.</p>
          </div>
          <input
            type="text"
            [ngModel]="filterText()"
            (ngModelChange)="filterText.set($event)"
            placeholder="Filtrar..."
            class="input input-sm input-bordered w-full sm:w-64 bg-slate-950 border-slate-700 text-white" />
        </div>

        <div class="overflow-x-auto">
          <table class="table table-sm w-full">
            <thead>
              <tr class="bg-slate-950 text-slate-300 text-[11px] uppercase tracking-wider border-b border-slate-800">
                <th (click)="onSort('name')" class="cursor-pointer whitespace-nowrap">Estación {{ ind('name') }}</th>
                <th (click)="onSort('maxElevationM')" class="cursor-pointer whitespace-nowrap">Cota Máx {{ ind('maxElevationM') }}</th>
                <th (click)="onSort('officialCatalogKm')" class="cursor-pointer whitespace-nowrap">Km MTA {{ ind('officialCatalogKm') }}</th>
                <th (click)="onSort('snowTopCm')" class="cursor-pointer whitespace-nowrap">Nieve Máx {{ ind('snowTopCm') }}</th>
                <th (click)="onSort('dayPassGel')" class="cursor-pointer whitespace-nowrap">Forfait 1D {{ ind('dayPassGel') }}</th>
                <th (click)="onSort('hotelMidGel')" class="cursor-pointer whitespace-nowrap">Hotel Medio {{ ind('hotelMidGel') }}</th>
                <th (click)="onSort('school1hGel')" class="cursor-pointer whitespace-nowrap">Clase 1h {{ ind('school1hGel') }}</th>
                <th (click)="onSort('mealGel')" class="cursor-pointer whitespace-nowrap">Comida Media {{ ind('mealGel') }}</th>
                <th (click)="onSort('dailyBudgetGel')" class="cursor-pointer whitespace-nowrap">Total / Día {{ ind('dailyBudgetGel') }}</th>
                <th (click)="onSort('kindergartenLabel')" class="cursor-pointer whitespace-nowrap">Guardería {{ ind('kindergartenLabel') }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800/70">
              <tr *ngFor="let row of displayedRows()" class="hover:bg-slate-800/40">
                <td class="whitespace-nowrap">
                  <a [routerLink]="['/estacion', row.slug]" class="font-extrabold text-sky-300 hover:underline">{{ row.name }}</a>
                </td>
                <td class="font-mono text-xs whitespace-nowrap">{{ row.maxElevationM }} m</td>
                <td class="font-mono text-xs text-emerald-300 whitespace-nowrap">{{ row.officialCatalogKm }} km</td>
                <td class="font-mono text-xs text-sky-300 whitespace-nowrap">{{ row.snowTopCm }} cm</td>
                <td class="font-mono text-xs text-amber-300 whitespace-nowrap">{{ row.dayPassGel }} GEL</td>
                <td class="font-mono text-xs whitespace-nowrap">{{ row.hotelMidGel }} GEL</td>
                <td class="font-mono text-xs whitespace-nowrap">{{ row.school1hGel }} GEL</td>
                <td class="font-mono text-xs whitespace-nowrap">{{ row.mealGel }} GEL</td>
                <td class="whitespace-nowrap">
                  <div class="font-mono text-xs font-extrabold text-white">{{ row.dailyBudgetGel }} GEL</div>
                  <div class="text-[10px] font-mono text-slate-400">≈ {{ (row.dailyBudgetGel * gelRate) | number:'1.0-0' }} €</div>
                </td>
                <td class="whitespace-nowrap">
                  <span class="badge badge-xs whitespace-nowrap" [ngClass]="row.kindergartenAvailable ? 'badge-success' : 'badge-warning'">
                    {{ row.kindergartenLabel }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `,
})
export class ComparadorComponent {
  public readonly weather = inject(WeatherService);
  public readonly gelRate = GEL_TO_EUR_RATE;

  public filterText = signal('');
  public sortState = signal<SortState>({ column: 'dailyBudgetGel', direction: 'asc' });

  public readonly rows = computed(() => {
    const wMap = this.weather.weatherByResort();
    return GEORGIA_RESORTS.map((r) => {
      const dayPassGel = r.skipassTiers[0].foreignerGel;
      const hotelMidGel = r.accommodationsAvgGel.midRange;
      const mealGel = r.restaurantAvgMealGel;
      return {
        slug: r.slug,
        name: r.name,
        maxElevationM: r.maxElevationM,
        officialCatalogKm: r.officialCatalogKm,
        snowTopCm: wMap[r.slug].currentSnowTopCm,
        dayPassGel,
        hotelMidGel,
        school1hGel: r.skiSchools[0]?.private1hGel || 200,
        mealGel,
        dailyBudgetGel: dayPassGel + hotelMidGel + mealGel,
        kindergartenAvailable: r.kindergarten.available,
        kindergartenLabel: r.kindergarten.available ? `${r.kindergarten.hourlyPriceGel} GEL/h` : 'Privada',
      };
    });
  });

  public readonly displayedRows = computed(() =>
    sortAndFilterRows(this.rows(), this.filterText(), this.sortState())
  );

  public onSort(c: string): void { this.sortState.set(toggleSortState(this.sortState(), c)); }
  public ind(c: string): string { return sortIndicator(this.sortState(), c); }

  public readonly elevationChartData = computed<ChartData<'bar'>>(() => ({
    labels: GEORGIA_RESORTS.map((r) => r.name),
    datasets: [
      { label: 'Cota Mínima (m)', data: GEORGIA_RESORTS.map((r) => r.minElevationM), backgroundColor: '#64748b', borderRadius: 5 },
      { label: 'Cota Máxima (m)', data: GEORGIA_RESORTS.map((r) => r.maxElevationM), backgroundColor: '#38bdf8', borderRadius: 5 },
    ],
  }));

  public readonly budgetChartData = computed<ChartData<'bar'>>(() => ({
    labels: GEORGIA_RESORTS.map((r) => r.name),
    datasets: [
      { label: 'Forfait 1D (GEL)', data: GEORGIA_RESORTS.map((r) => r.skipassTiers[0].foreignerGel), backgroundColor: '#f59e0b', borderRadius: 4 },
      { label: 'Comida Media (GEL)', data: GEORGIA_RESORTS.map((r) => r.restaurantAvgMealGel), backgroundColor: '#10b981', borderRadius: 4 },
      { label: 'Hotel Medio (GEL)', data: GEORGIA_RESORTS.map((r) => r.accommodationsAvgGel.midRange), backgroundColor: '#0ea5e9', borderRadius: 4 },
    ],
  }));

  public readonly radarChartData = computed<ChartData<'radar'>>(() => ({
    labels: ['Km Pistas', 'Altitud', 'Nieve Polvo', 'Familias / Guardería', 'Precio Económico'],
    datasets: [
      { label: 'Gudauri', data: [98, 99, 78, 84, 58], borderColor: '#38bdf8', backgroundColor: 'rgba(56,189,248,0.16)' },
      { label: 'Bakuriani', data: [65, 72, 62, 98, 76], borderColor: '#22c55e', backgroundColor: 'rgba(34,197,94,0.14)' },
      { label: 'Tetnuldi', data: [70, 95, 92, 42, 78], borderColor: '#a855f7', backgroundColor: 'rgba(168,85,247,0.14)' },
      { label: 'Goderdzi', data: [35, 68, 99, 65, 96], borderColor: '#f59e0b', backgroundColor: 'rgba(245,158,11,0.14)' },
    ],
  }));

  public readonly barOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { labels: { color: '#cbd5e1', font: { size: 11 } } } },
    scales: {
      x: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(51,65,85,0.25)' } },
      y: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(51,65,85,0.25)' } },
    },
  };

  public readonly stackedBarOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { labels: { color: '#cbd5e1', font: { size: 11 } } } },
    scales: {
      x: { stacked: true, ticks: { color: '#94a3b8' }, grid: { color: 'rgba(51,65,85,0.25)' } },
      y: { stacked: true, ticks: { color: '#94a3b8' }, grid: { color: 'rgba(51,65,85,0.25)' } },
    },
  };

  public readonly radarOptions: ChartConfiguration<'radar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { labels: { color: '#cbd5e1', font: { size: 10 } } } },
    scales: {
      r: {
        min: 0,
        max: 100,
        ticks: { display: false },
        grid: { color: 'rgba(148,163,184,0.2)' },
        angleLines: { color: 'rgba(148,163,184,0.2)' },
        pointLabels: { color: '#cbd5e1', font: { size: 10 } },
      },
    },
  };
}
