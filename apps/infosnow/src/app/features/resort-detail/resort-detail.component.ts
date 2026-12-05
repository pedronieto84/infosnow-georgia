import { CommonModule } from '@angular/common';
import { Component, ElementRef, ViewChild, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { Chart, ChartConfiguration, ChartData, registerables } from 'chart.js';
import { BaseChartDirective } from 'ng2-charts';
import { map } from 'rxjs/operators';
import {
  GEORGIA_RESORTS,
  GEL_TO_EUR_RATE,
  RESORTS_BY_SLUG,
} from '../../core/data/georgia-resorts.data';
import {
  ResortProfile,
  ResortSlug,
  SkiTrail,
  TrailReview,
  TrailVideoItem,
} from '../../core/models/resort.model';
import { AuthService } from '../../core/services/auth.service';
import { ReviewsService } from '../../core/services/reviews.service';
import { WeatherService } from '../../core/services/weather.service';
import { DataOriginInfoComponent } from '../../shared/components/data-origin-info.component';
import { InteractivePisteMapComponent } from '../../shared/components/interactive-piste-map.component';
import {
  LightboxPhotoItem,
  PhotoLightboxModalComponent,
} from '../../shared/components/photo-lightbox-modal.component';
import { TrailElevationProfileComponent } from '../../shared/components/trail-elevation-profile.component';
import { VideoPlayerModalComponent } from '../../shared/components/video-player-modal.component';
import {
  SortState,
  sortAndFilterRows,
  sortIndicator,
  toggleSortState,
} from '../../shared/utils/table-utils';

Chart.register(...registerables);

type ResortTab =
  | 'resumen'
  | 'mapa'
  | 'meteo'
  | 'forfaits'
  | 'media'
  | 'servicios'
  | 'opiniones';

@Component({
  selector: 'app-resort-detail',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    BaseChartDirective,
    DataOriginInfoComponent,
    InteractivePisteMapComponent,
    TrailElevationProfileComponent,
    VideoPlayerModalComponent,
    PhotoLightboxModalComponent,
  ],
  template: `
    <div class="space-y-6" *ngIf="resort() as r">
      <!-- 1. HERO HEADER DE LA ESTACIÓN -->
      <section class="relative rounded-3xl border border-slate-800 overflow-hidden bg-slate-900 shadow-2xl">
        <div class="absolute inset-0">
          <img
            [src]="r.heroImageUrl"
            [alt]="r.name"
            class="w-full h-full object-cover opacity-30" />
          <div class="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/90 to-slate-950/65"></div>
        </div>

        <div class="relative z-10 p-5 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div class="space-y-3 max-w-4xl">
            <div class="flex items-center gap-2 flex-wrap">
              <a routerLink="/" class="text-xs font-bold text-sky-400 hover:underline">
                ← Parte de Nieve Georgia
              </a>
              <span class="text-slate-600">/</span>
              <span
                class="badge badge-xs font-mono font-bold shrink-0 whitespace-nowrap"
                [ngClass]="trailsOpenCount() > 0 ? 'badge-success' : 'badge-warning'">
                ● {{ trailsOpenCount() > 0 ? 'ABIERTA (' + trailsOpenCount() + '/' + r.trails.length + ')' : 'PRE-APERTURA MTA (0/' + r.trails.length + ')' }}
              </span>
              <span class="badge badge-info badge-xs font-mono shrink-0 whitespace-nowrap">
                {{ r.mountainRange }}
              </span>
            </div>

            <div class="flex items-baseline gap-3 flex-wrap">
              <h1 class="text-3xl sm:text-5xl font-black tracking-tight text-white">
                {{ r.name }}
              </h1>
              <span class="text-lg sm:text-2xl font-bold text-sky-300/85">
                {{ r.georgianName }}
              </span>
            </div>

            <p class="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {{ r.description }}
            </p>

            <div class="flex flex-wrap gap-2 pt-1">
              <span class="badge badge-sm bg-slate-900/90 border-slate-700 text-slate-200 whitespace-nowrap">
                📍 {{ r.distanceFromTbilisi }}
              </span>
              <span class="badge badge-sm bg-slate-900/90 border-slate-700 text-slate-200 whitespace-nowrap">
                🗓️ {{ r.seasonWindow }}
              </span>
              <span class="badge badge-sm bg-slate-900/90 border-slate-700 text-amber-300 whitespace-nowrap">
                ⚠️ Aludes {{ r.avalancheRisk.level }}/5
              </span>
            </div>
          </div>

          <!-- Live KPI Box Right -->
          <div class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-3 shrink-0 lg:w-[370px]">
            <div class="rounded-2xl bg-slate-950/85 border border-slate-800 p-3.5">
              <div class="flex items-start justify-between gap-2">
                <span class="text-[10px] font-bold uppercase tracking-wider text-sky-400 min-w-0 leading-tight">
                  Cotas &amp; Desnivel
                </span>
                <app-data-origin-info
                  originType="real"
                  title="Cotas Oficiales MTA"
                  source="Extraídas de las fichas de remontes en mta.ski."
                  [formula]="r.maxElevationM + ' m - ' + r.minElevationM + ' m = ' + r.verticalDropM + ' m'">
                </app-data-origin-info>
              </div>
              <div class="text-lg font-black text-white font-mono mt-1">
                {{ r.minElevationM }}–{{ r.maxElevationM }}m
              </div>
              <div class="text-[10px] text-slate-400 font-mono">{{ r.verticalDropM }} m desnivel</div>
            </div>

            <div class="rounded-2xl bg-slate-950/85 border border-slate-800 p-3.5">
              <div class="flex items-start justify-between gap-2">
                <span class="text-[10px] font-bold uppercase tracking-wider text-emerald-400 min-w-0 leading-tight">
                  Nieve Base / Cima (Hoy)
                </span>
                <app-data-origin-info
                  originType="real"
                  title="Grosor Real Open-Meteo"
                  source="Consulta diaria a Open-Meteo (snow_depth) en cota base y cota cima exactas."
                  [formula]="'Base (' + r.minElevationM + 'm): ' + liveWeather().currentSnowBaseCm + ' cm · Cima (' + r.maxElevationM + 'm): ' + liveWeather().currentSnowTopCm + ' cm'">
                </app-data-origin-info>
              </div>
              <div class="text-lg font-black text-emerald-300 font-mono mt-1">
                {{ liveWeather().currentSnowBaseCm }}/{{ liveWeather().currentSnowTopCm }} cm
              </div>
              <div class="text-[10px] text-slate-400">{{ liveWeather().currentSnowTopCm >= 40 ? 'Manto activo en cima' : 'Nieve temprana / pre-temporada' }}</div>
            </div>

            <div class="rounded-2xl bg-slate-950/85 border border-slate-800 p-3.5">
              <div class="flex items-start justify-between gap-2">
                <span class="text-[10px] font-bold uppercase tracking-wider text-cyan-300 min-w-0 leading-tight">
                  Meteo Ahora
                </span>
                <app-data-origin-info
                  originType="real"
                  title="Climatología en Vivo"
                  source="API Open-Meteo para las coordenadas exactas de la estación.">
                </app-data-origin-info>
              </div>
              <div class="text-lg font-black text-white font-mono mt-1">
                {{ liveWeather().currentConditionIcon }} {{ liveWeather().currentTempBaseC }}°C
              </div>
              <div class="text-[10px] text-slate-400 font-mono">
                Cima {{ liveWeather().currentTempTopC }}°C · {{ liveWeather().currentHumidityPct }}% HR
              </div>
            </div>

            <div class="rounded-2xl bg-slate-950/85 border border-slate-800 p-3.5">
              <div class="flex items-start justify-between gap-2">
                <span class="text-[10px] font-bold uppercase tracking-wider text-amber-300 min-w-0 leading-tight">
                  Forfait 1 Día
                </span>
                <app-data-origin-info
                  originType="real"
                  title="Tarifas Oficiales MTA"
                  source="Tarifas oficiales mta.ski temporada 2026-27."
                  [formula]="r.skipassTiers[0].foreignerGel + ' GEL visitantes / ' + r.skipassTiers[0].residentGel + ' GEL locales'">
                </app-data-origin-info>
              </div>
              <div class="text-lg font-black text-amber-300 font-mono mt-1">
                {{ r.skipassTiers[0].foreignerGel }} GEL
              </div>
              <div class="text-[10px] text-slate-400 font-mono">
                ≈ {{ (r.skipassTiers[0].foreignerGel * gelRate) | number:'1.1-1' }} €
              </div>
            </div>
          </div>
        </div>

        <!-- Tabs Navigation Bar (Infonieve-inspired) -->
        <div class="relative z-10 px-4 sm:px-8 pb-3 border-t border-slate-800/80 bg-slate-950/85 pt-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <button
            *ngFor="let tab of tabs"
            type="button"
            (click)="activeTab.set(tab.id)"
            class="px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all flex items-center gap-1.5 shrink-0 whitespace-nowrap border"
            [ngClass]="activeTab() === tab.id
              ? 'bg-sky-500 text-slate-950 border-sky-400 shadow-lg shadow-sky-500/20'
              : 'bg-slate-900/90 text-slate-300 border-slate-800 hover:border-sky-500/40 hover:text-white'">
            <span>{{ tab.icon }}</span>
            <span>{{ tab.label }}</span>
            <span
              *ngIf="tab.id === 'opiniones'"
              class="badge badge-xs font-mono shrink-0 whitespace-nowrap"
              [ngClass]="activeTab() === tab.id ? 'bg-slate-950 text-sky-300 border-0' : 'badge-info'">
              {{ resortReviews().length }}
            </span>
          </button>
        </div>
      </section>

      <!-- ======================================================================= -->
      <!-- TAB 1: RESUMEN, PISTAS Y REMONTES                                       -->
      <!-- ======================================================================= -->
      <ng-container *ngIf="activeTab() === 'resumen'">
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div class="lg:col-span-2 rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-3">
            <h2 class="text-base font-extrabold text-white">Puntos Clave de {{ r.name }}</h2>
            <ul class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <li *ngFor="let h of r.highlights" class="rounded-xl bg-slate-950/80 border border-slate-800 px-3.5 py-2.5 text-xs text-slate-200 flex items-start gap-2">
                <span class="text-sky-400 font-bold">✦</span>
                <span>{{ h }}</span>
              </li>
            </ul>
          </div>
          <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-3">
            <h2 class="text-base font-extrabold text-white">Seguridad y Accesos</h2>
            <div class="space-y-2.5 text-xs">
              <div class="rounded-xl bg-slate-950 border border-slate-800 p-3">
                <div class="font-bold text-amber-300">Riesgo de Aludes</div>
                <p class="text-slate-300 mt-0.5">{{ r.avalancheRisk.label }}</p>
              </div>
              <div class="rounded-xl bg-slate-950 border border-slate-800 p-3">
                <div class="font-bold text-emerald-300">Acceso por Carretera</div>
                <p class="text-slate-300 mt-0.5">{{ r.roadAccess }}</p>
              </div>
            </div>
          </div>
        </div>

        <!-- TABLA DE PISTAS -->
        <section class="rounded-2xl border border-slate-800 bg-slate-900/85 overflow-hidden">
          <div class="p-4 sm:p-5 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 class="text-base font-extrabold text-white flex items-center gap-2">
                <span>🎿</span>
                <span>Pistas de {{ r.name }} ({{ r.trails.length }} oficiales MTA)</span>
                <app-data-origin-info
                  originType="real"
                  [showTag]="true"
                  title="Catálogo de Pistas MTA"
                  source="Extraído directamente de mta.ski (referenceCatalog.trails) con longitud y cañones reales.">
                </app-data-origin-info>
              </h2>
              <p class="text-xs text-slate-400">Pulsa "Vídeo descenso" para reproducir el descenso de la pista u "Opinar" para dejar tu parte.</p>
            </div>
            <input
              type="text"
              [ngModel]="trailFilter()"
              (ngModelChange)="trailFilter.set($event)"
              placeholder="Filtrar..."
              class="input input-sm input-bordered w-full sm:w-64 bg-slate-950 border-slate-700 text-white" />
          </div>

          <!-- Perfil Altimétrico SVG de Descenso (Estilo Etapa de Ciclismo) -->
          <div #trailProfileAnchor class="p-4 sm:p-5 border-b border-slate-800 bg-slate-950/35">
            <app-trail-elevation-profile
              [resort]="r"
              [selectedTrail]="profileTrail()"
              (selectedTrailChange)="profileTrail.set($event)">
            </app-trail-elevation-profile>
          </div>

          <div class="overflow-x-auto">
            <table class="table table-sm w-full">
              <thead>
                <tr class="bg-slate-950 text-slate-300 text-[11px] uppercase tracking-wider border-b border-slate-800">
                  <th (click)="sortTrails('status')" class="cursor-pointer hover:text-sky-300 whitespace-nowrap">
                    Estado {{ trailInd('status') }}
                  </th>
                  <th (click)="sortTrails('name')" class="cursor-pointer hover:text-sky-300 whitespace-nowrap">
                    Pista {{ trailInd('name') }}
                  </th>
                  <th (click)="sortTrails('sector')" class="cursor-pointer hover:text-sky-300 whitespace-nowrap">
                    Sector {{ trailInd('sector') }}
                  </th>
                  <th (click)="sortTrails('difficultyLabel')" class="cursor-pointer hover:text-sky-300 whitespace-nowrap">
                    Dificultad {{ trailInd('difficultyLabel') }}
                  </th>
                  <th (click)="sortTrails('lengthMeters')" class="cursor-pointer hover:text-sky-300 whitespace-nowrap">
                    Longitud {{ trailInd('lengthMeters') }}
                  </th>
                  <th (click)="sortTrails('snowmaking')" class="cursor-pointer hover:text-sky-300 whitespace-nowrap">
                    Cañones {{ trailInd('snowmaking') }}
                  </th>
                  <th (click)="sortTrails('accessLifts')" class="cursor-pointer hover:text-sky-300 whitespace-nowrap">
                    Remontes Acceso {{ trailInd('accessLifts') }}
                  </th>
                  <th class="whitespace-nowrap">Descenso &amp; Opinión</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800/70">
                <tr *ngFor="let t of displayedTrails()" class="hover:bg-slate-800/40">
                  <td class="whitespace-nowrap">
                    <span
                      class="badge badge-xs font-mono whitespace-nowrap"
                      [ngClass]="t.status === 'ABIERTA' ? 'badge-success' : 'badge-error'">
                      {{ t.status }}
                    </span>
                  </td>
                  <td class="whitespace-nowrap font-bold text-white">
                    {{ t.name }}
                    <span *ngIf="t.nightSkiing" class="badge badge-xs badge-warning ml-1 whitespace-nowrap">🌙 Nocturna</span>
                  </td>
                  <td class="whitespace-nowrap text-xs text-slate-300">{{ t.sector }}</td>
                  <td class="whitespace-nowrap">
                    <span
                      class="badge badge-xs font-bold whitespace-nowrap border"
                      [ngClass]="difficultyBadgeClass(t.difficulty)">
                      {{ t.difficultyLabel }}
                    </span>
                  </td>
                  <td class="whitespace-nowrap font-mono text-xs text-sky-300 font-bold">
                    {{ t.lengthDisplay }}
                  </td>
                  <td class="whitespace-nowrap text-xs text-slate-300 font-mono">{{ t.snowmaking }}</td>
                  <td class="text-xs text-slate-400 max-w-[220px] truncate">{{ t.accessLifts }}</td>
                  <td class="whitespace-nowrap">
                    <div class="flex items-center gap-1.5">
                      <button
                        type="button"
                        (click)="focusTrailProfile(t)"
                        class="btn btn-xs btn-outline btn-warning whitespace-nowrap">
                        📉 Perfil
                      </button>
                      <button
                        type="button"
                        (click)="selectedVideo.set(t.video)"
                        class="btn btn-xs btn-info text-slate-950 font-bold whitespace-nowrap">
                        ▶ Vídeo descenso
                      </button>
                      <button
                        type="button"
                        (click)="jumpToTrailReview(t)"
                        class="btn btn-xs btn-outline btn-success whitespace-nowrap">
                        💬 Opinar
                      </button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- TABLA DE REMONTES -->
        <section class="rounded-2xl border border-slate-800 bg-slate-900/85 overflow-hidden">
          <div class="p-4 sm:p-5 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 class="text-base font-extrabold text-white flex items-center gap-2">
                <span>🚡</span>
                <span>Remontes de {{ r.name }} ({{ r.lifts.length }} oficiales MTA)</span>
              </h2>
              <p class="text-xs text-slate-400">Telecabinas, telesillas, telesquís y cintas infantiles con cotas reales.</p>
            </div>
            <input
              type="text"
              [ngModel]="liftFilter()"
              (ngModelChange)="liftFilter.set($event)"
              placeholder="Filtrar..."
              class="input input-sm input-bordered w-full sm:w-64 bg-slate-950 border-slate-700 text-white" />
          </div>

          <div class="overflow-x-auto">
            <table class="table table-sm w-full">
              <thead>
                <tr class="bg-slate-950 text-slate-300 text-[11px] uppercase tracking-wider border-b border-slate-800">
                  <th (click)="sortLifts('status')" class="cursor-pointer hover:text-sky-300 whitespace-nowrap">
                    Estado {{ liftInd('status') }}
                  </th>
                  <th (click)="sortLifts('name')" class="cursor-pointer hover:text-sky-300 whitespace-nowrap">
                    Remonte {{ liftInd('name') }}
                  </th>
                  <th (click)="sortLifts('type')" class="cursor-pointer hover:text-sky-300 whitespace-nowrap">
                    Tipo {{ liftInd('type') }}
                  </th>
                  <th (click)="sortLifts('sector')" class="cursor-pointer hover:text-sky-300 whitespace-nowrap">
                    Sector {{ liftInd('sector') }}
                  </th>
                  <th (click)="sortLifts('minElevationM')" class="cursor-pointer hover:text-sky-300 whitespace-nowrap">
                    Cotas (m) {{ liftInd('minElevationM') }}
                  </th>
                  <th (click)="sortLifts('lengthDisplay')" class="cursor-pointer hover:text-sky-300 whitespace-nowrap">
                    Longitud {{ liftInd('lengthDisplay') }}
                  </th>
                  <th (click)="sortLifts('duration')" class="cursor-pointer hover:text-sky-300 whitespace-nowrap">
                    Trayecto {{ liftInd('duration') }}
                  </th>
                  <th (click)="sortLifts('hours')" class="cursor-pointer hover:text-sky-300 whitespace-nowrap">
                    Horario {{ liftInd('hours') }}
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800/70">
                <tr *ngFor="let l of displayedLifts()" class="hover:bg-slate-800/40">
                  <td class="whitespace-nowrap">
                    <span
                      class="badge badge-xs font-mono whitespace-nowrap"
                      [ngClass]="l.status === 'ABIERTO' ? 'badge-success' : 'badge-error'">
                      {{ l.status }}
                    </span>
                  </td>
                  <td class="whitespace-nowrap font-bold text-white">{{ l.name }}</td>
                  <td class="whitespace-nowrap">
                    <span class="badge badge-xs badge-outline border-sky-500/40 text-sky-300 whitespace-nowrap">
                      {{ l.type }} ({{ l.capacity }})
                    </span>
                  </td>
                  <td class="whitespace-nowrap text-xs text-slate-300">{{ l.sector }}</td>
                  <td class="whitespace-nowrap font-mono text-xs text-slate-200">
                    {{ l.minElevationM }}m → {{ l.maxElevationM }}m
                  </td>
                  <td class="whitespace-nowrap font-mono text-xs text-sky-300">{{ l.lengthDisplay }}</td>
                  <td class="whitespace-nowrap font-mono text-xs text-slate-300">{{ l.duration }}</td>
                  <td class="whitespace-nowrap font-mono text-xs text-slate-400">{{ l.hours }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </ng-container>

      <!-- ======================================================================= -->
      <!-- TAB 2: MAPA VECTORIAL DE PISTAS MTA + PANTALLA COMPLETA 100%            -->
      <!-- ======================================================================= -->
      <ng-container *ngIf="activeTab() === 'mapa'">
        <app-interactive-piste-map
          [resort]="r"
          (playVideo)="selectedVideo.set($event)"
          (reviewTrail)="jumpToTrailReview($event)">
        </app-interactive-piste-map>
      </ng-container>

      <!-- ======================================================================= -->
      <!-- TAB 3: CLIMATOLOGÍA 14 DÍAS + HORARIA 24H EN VIVO OPEN-METEO            -->
      <!-- ======================================================================= -->
      <ng-container *ngIf="activeTab() === 'meteo'">
        <!-- Selector Interactivo 14 Días -->
        <section class="rounded-2xl border border-slate-800 bg-slate-900/85 p-4 space-y-3">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 class="text-base font-extrabold text-white flex items-center gap-2">
                <span>📅</span>
                <span>Previsión Real a 14 Días · {{ r.name }}</span>
                <app-data-origin-info
                  originType="real"
                  [showTag]="true"
                  title="Previsión 14 Días Open-Meteo"
                  source="Consultada directamente cada día en Open-Meteo (forecast_days=14) para cota base y cota cima; persistida también por nuestra rutina diaria Firebase Cloud Functions."
                  caveat="Haz clic en cualquiera de los 14 días para inspeccionar su detalle hora a hora abajo.">
                </app-data-origin-info>
              </h2>
              <p class="text-xs text-slate-400">Selecciona un día para ver sus 24 horas (temperatura, humedad, luz solar, viento y nieve).</p>
            </div>
            <span class="badge badge-info badge-xs font-mono shrink-0 whitespace-nowrap">
              Día activo: {{ selectedWeatherDay().date }}
            </span>
          </div>

          <div class="flex items-stretch gap-2 overflow-x-auto pb-1 no-scrollbar">
            <button
              *ngFor="let d of liveWeather().daily14d; let idx = index"
              type="button"
              (click)="selectedForecastDate.set(d.date)"
              class="min-w-[116px] shrink-0 rounded-xl border p-2.5 text-left transition-all flex flex-col justify-between gap-1"
              [ngClass]="selectedWeatherDay().date === d.date
                ? 'bg-sky-500/20 border-sky-400 text-white shadow-lg shadow-sky-500/15'
                : 'bg-slate-950/90 border-slate-800 text-slate-300 hover:border-slate-600'">
              <div class="flex items-center justify-between gap-1">
                <span class="text-[11px] font-extrabold capitalize truncate">{{ d.dayShortLabel }}</span>
                <span class="text-base">{{ d.weatherIcon }}</span>
              </div>
              <div class="text-xs font-mono font-bold text-white">
                {{ d.tempBaseMinC }}° / {{ d.tempBaseMaxC }}°C
              </div>
              <div class="flex items-center justify-between gap-1 text-[10px] font-mono">
                <span class="text-sky-300">🏔️ {{ d.snowTopCm }}cm</span>
                <span *ngIf="d.snowfallSumCm > 0" class="text-emerald-300 font-bold">+{{ d.snowfallSumCm }}cm</span>
              </div>
            </button>
          </div>
        </section>

        <section class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
            <div class="flex items-start justify-between gap-2">
              <span class="text-[11px] font-bold uppercase tracking-wider text-sky-300">Temp. Día Elegido (Base / Cima)</span>
              <app-data-origin-info originType="real" title="Open-Meteo 14 Días" source="Pronóstico real diario Open-Meteo para cota base y cima."></app-data-origin-info>
            </div>
            <div class="text-xl font-black text-white font-mono mt-1">
              {{ selectedWeatherDay().tempBaseMinC }}..{{ selectedWeatherDay().tempBaseMaxC }}° / {{ selectedWeatherDay().tempTopMinC }}..{{ selectedWeatherDay().tempTopMaxC }}°
            </div>
            <p class="text-[11px] text-slate-400">{{ selectedWeatherDay().weatherIcon }} {{ selectedWeatherDay().weatherLabel }}</p>
          </div>

          <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
            <div class="flex items-start justify-between gap-2">
              <span class="text-[11px] font-bold uppercase tracking-wider text-cyan-300">Grosor Previsto (Base / Cima)</span>
              <app-data-origin-info originType="real" title="Grosor Snow Depth 14d" source="Open-Meteo snow_depth a cota base y cima."></app-data-origin-info>
            </div>
            <div class="text-2xl font-black text-cyan-300 font-mono mt-1">
              {{ selectedWeatherDay().snowBaseCm }} / {{ selectedWeatherDay().snowTopCm }} cm
            </div>
            <p class="text-[11px] text-slate-400">Nevada nueva: +{{ selectedWeatherDay().snowfallSumCm }} cm ({{ selectedWeatherDay().precipProbMaxPct }}% prob.)</p>
          </div>

          <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
            <div class="flex items-start justify-between gap-2">
              <span class="text-[11px] font-bold uppercase tracking-wider text-amber-300">Luz Solar &amp; UV Máx</span>
              <app-data-origin-info originType="real" title="Insolación Open-Meteo" source="Duración de sol y UV máximo previsto para el día seleccionado."></app-data-origin-info>
            </div>
            <div class="text-2xl font-black text-amber-300 font-mono mt-1">{{ selectedWeatherDay().sunshineHours }} h · UV {{ selectedWeatherDay().uvMax }}</div>
            <p class="text-[11px] text-slate-400">Radiación horaria detallada abajo</p>
          </div>

          <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
            <div class="flex items-start justify-between gap-2">
              <span class="text-[11px] font-bold uppercase tracking-wider text-emerald-300">Viento Máximo</span>
              <app-data-origin-info originType="real" title="Viento Máximo Diario" source="Open-Meteo wind_speed_10m_max."></app-data-origin-info>
            </div>
            <div class="text-2xl font-black text-emerald-300 font-mono mt-1">{{ selectedWeatherDay().windMaxKmh }} km/h</div>
            <p class="text-[11px] text-slate-400">Operatividad normal de telecabinas (&lt; 45 km/h)</p>
          </div>
        </section>

        <!-- Gráficas Horarias 24h + Evolución 14 Días -->
        <section class="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 sm:p-5 space-y-2">
            <h3 class="text-sm font-extrabold text-white">24h Temperatura ({{ selectedWeatherDay().date }})</h3>
            <div class="h-64 w-full">
              <canvas baseChart type="line" [data]="hourlyTempChartData()" [options]="lineChartOptions"></canvas>
            </div>
          </div>

          <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 sm:p-5 space-y-2">
            <h3 class="text-sm font-extrabold text-white">24h Humedad (%) y Luz Solar (W/m²)</h3>
            <div class="h-64 w-full">
              <canvas baseChart type="bar" [data]="hourlyHumidityLightChartData()" [options]="dualAxisBarOptions"></canvas>
            </div>
          </div>

          <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 sm:p-5 space-y-2">
            <h3 class="text-sm font-extrabold text-white">Tendencia 14 Días: Grosor Cima (cm) &amp; Nevada</h3>
            <div class="h-64 w-full">
              <canvas baseChart type="bar" [data]="forecast14dSnowChartData()" [options]="dualAxisSnow14Options"></canvas>
            </div>
          </div>
        </section>

        <!-- Tabla 24 horas del día elegido -->
        <section class="rounded-2xl border border-slate-800 bg-slate-900/85 overflow-hidden">
          <div class="p-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 class="text-base font-extrabold text-white">Previsión Horaria (24h del {{ selectedWeatherDay().date }} · Hora Georgia)</h3>
              <p class="text-xs text-slate-400">Temperatura, sensación térmica, humedad, radiación solar (luz), UV, viento, visibilidad y cota 0°C.</p>
            </div>
            <input
              type="text"
              [ngModel]="weatherFilter()"
              (ngModelChange)="weatherFilter.set($event)"
              placeholder="Filtrar..."
              class="input input-sm input-bordered w-full sm:w-64 bg-slate-950 border-slate-700 text-white" />
          </div>

          <div class="overflow-x-auto">
            <table class="table table-xs sm:table-sm w-full">
              <thead>
                <tr class="bg-slate-950 text-slate-300 text-[11px] uppercase tracking-wider border-b border-slate-800">
                  <th (click)="sortWeather('hourLabel')" class="cursor-pointer hover:text-sky-300 whitespace-nowrap">Hora {{ weatherInd('hourLabel') }}</th>
                  <th (click)="sortWeather('weatherLabel')" class="cursor-pointer hover:text-sky-300 whitespace-nowrap">Cielo {{ weatherInd('weatherLabel') }}</th>
                  <th (click)="sortWeather('tempBaseC')" class="cursor-pointer hover:text-sky-300 whitespace-nowrap">T. Base {{ weatherInd('tempBaseC') }}</th>
                  <th (click)="sortWeather('tempTopC')" class="cursor-pointer hover:text-sky-300 whitespace-nowrap">T. Cima {{ weatherInd('tempTopC') }}</th>
                  <th (click)="sortWeather('humidityPct')" class="cursor-pointer hover:text-sky-300 whitespace-nowrap">Humedad {{ weatherInd('humidityPct') }}</th>
                  <th (click)="sortWeather('shortwaveRadiationWm2')" class="cursor-pointer hover:text-sky-300 whitespace-nowrap">Luz Solar {{ weatherInd('shortwaveRadiationWm2') }}</th>
                  <th (click)="sortWeather('uvIndex')" class="cursor-pointer hover:text-sky-300 whitespace-nowrap">UV {{ weatherInd('uvIndex') }}</th>
                  <th (click)="sortWeather('windSpeedKmh')" class="cursor-pointer hover:text-sky-300 whitespace-nowrap">Viento {{ weatherInd('windSpeedKmh') }}</th>
                  <th (click)="sortWeather('visibilityKm')" class="cursor-pointer hover:text-sky-300 whitespace-nowrap">Visibilidad {{ weatherInd('visibilityKm') }}</th>
                  <th (click)="sortWeather('freezingLevelM')" class="cursor-pointer hover:text-sky-300 whitespace-nowrap">Isoterma 0°C {{ weatherInd('freezingLevelM') }}</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800/70">
                <tr *ngFor="let h of displayedHourlyWeather()" class="hover:bg-slate-800/40 font-mono">
                  <td class="whitespace-nowrap font-bold text-white">{{ h.hourLabel }}</td>
                  <td class="whitespace-nowrap font-sans text-xs text-slate-200">{{ h.weatherIcon }} {{ h.weatherLabel }}</td>
                  <td class="whitespace-nowrap text-sky-300 font-bold">{{ h.tempBaseC }}°C</td>
                  <td class="whitespace-nowrap text-indigo-300 font-bold">{{ h.tempTopC }}°C</td>
                  <td class="whitespace-nowrap text-cyan-300">{{ h.humidityPct }}%</td>
                  <td class="whitespace-nowrap text-amber-300">{{ h.shortwaveRadiationWm2 }} W/m²</td>
                  <td class="whitespace-nowrap text-slate-300">{{ h.uvIndex }}</td>
                  <td class="whitespace-nowrap text-emerald-300">{{ h.windSpeedKmh }} km/h</td>
                  <td class="whitespace-nowrap text-slate-300">{{ h.visibilityKm }} km</td>
                  <td class="whitespace-nowrap text-slate-300">{{ h.freezingLevelM }} m</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- Tabla Resumen de los 14 Días -->
        <section class="rounded-2xl border border-slate-800 bg-slate-900/85 overflow-hidden">
          <div class="p-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 class="text-base font-extrabold text-white">📆 Resumen Completo Próximos 14 Días (Open-Meteo Real)</h3>
              <p class="text-xs text-slate-400">Pulsa cualquier día en la barra superior o en esta tabla para ver sus horas.</p>
            </div>
            <input
              type="text"
              [ngModel]="daily14Filter()"
              (ngModelChange)="daily14Filter.set($event)"
              placeholder="Filtrar..."
              class="input input-sm input-bordered w-full sm:w-64 bg-slate-950 border-slate-700 text-white" />
          </div>
          <div class="overflow-x-auto">
            <table class="table table-xs sm:table-sm w-full">
              <thead>
                <tr class="bg-slate-950 text-slate-300 text-[11px] uppercase border-b border-slate-800">
                  <th (click)="sortDaily14('date')" class="cursor-pointer whitespace-nowrap">Fecha {{ daily14Ind('date') }}</th>
                  <th (click)="sortDaily14('weatherLabel')" class="cursor-pointer whitespace-nowrap">Cielo {{ daily14Ind('weatherLabel') }}</th>
                  <th (click)="sortDaily14('tempBaseMaxC')" class="cursor-pointer whitespace-nowrap">Base Min/Máx {{ daily14Ind('tempBaseMaxC') }}</th>
                  <th (click)="sortDaily14('tempTopMaxC')" class="cursor-pointer whitespace-nowrap">Cima Min/Máx {{ daily14Ind('tempTopMaxC') }}</th>
                  <th (click)="sortDaily14('snowTopCm')" class="cursor-pointer whitespace-nowrap">Nieve Base/Cima {{ daily14Ind('snowTopCm') }}</th>
                  <th (click)="sortDaily14('snowfallSumCm')" class="cursor-pointer whitespace-nowrap">Nevada Nueva {{ daily14Ind('snowfallSumCm') }}</th>
                  <th (click)="sortDaily14('windMaxKmh')" class="cursor-pointer whitespace-nowrap">Viento Máx {{ daily14Ind('windMaxKmh') }}</th>
                  <th (click)="sortDaily14('sunshineHours')" class="cursor-pointer whitespace-nowrap">Sol (h) {{ daily14Ind('sunshineHours') }}</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800/70">
                <tr
                  *ngFor="let d of displayedDaily14()"
                  (click)="selectedForecastDate.set(d.date)"
                  class="cursor-pointer hover:bg-slate-800/50 font-mono"
                  [ngClass]="selectedWeatherDay().date === d.date ? 'bg-sky-500/10' : ''">
                  <td class="whitespace-nowrap font-bold text-white">{{ d.date }} ({{ d.dayShortLabel }})</td>
                  <td class="whitespace-nowrap font-sans text-xs text-slate-200">{{ d.weatherIcon }} {{ d.weatherLabel }}</td>
                  <td class="whitespace-nowrap text-sky-300">{{ d.tempBaseMinC }}° / {{ d.tempBaseMaxC }}°C</td>
                  <td class="whitespace-nowrap text-indigo-300">{{ d.tempTopMinC }}° / {{ d.tempTopMaxC }}°C</td>
                  <td class="whitespace-nowrap text-cyan-300 font-bold">{{ d.snowBaseCm }} / {{ d.snowTopCm }} cm</td>
                  <td class="whitespace-nowrap text-emerald-300 font-bold">+{{ d.snowfallSumCm }} cm ({{ d.precipProbMaxPct }}%)</td>
                  <td class="whitespace-nowrap text-slate-300">{{ d.windMaxKmh }} km/h</td>
                  <td class="whitespace-nowrap text-amber-300">{{ d.sunshineHours }} h</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </ng-container>

      <!-- ======================================================================= -->
      <!-- TAB 4: PRECIOS DE FORFAITS MTA                                          -->
      <!-- ======================================================================= -->
      <ng-container *ngIf="activeTab() === 'forfaits'">
        <section class="rounded-2xl border border-slate-800 bg-slate-900/85 overflow-hidden">
          <div class="p-4 sm:p-5 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 class="text-base font-extrabold text-white flex items-center gap-2">
                <span>🎟️</span>
                <span>Tarifas Oficiales de Forfaits · {{ r.name }} (Temporada 2026/27)</span>
                <app-data-origin-info
                  originType="real"
                  [showTag]="true"
                  title="Precios Oficiales MTA"
                  source="Mountain Trails Agency (mta.ski / tkt.ge / skipass.ge). Distingue visitantes extranjeros y residentes en Georgia."
                  caveat="Conversión aproximada a EUR (1 GEL ≈ 0,34 €). Menores de 6 años esquían gratis.">
                </app-data-origin-info>
              </h2>
            </div>

            <div class="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                (click)="showEur.set(!showEur())"
                class="btn btn-xs btn-outline btn-warning font-mono">
                {{ showEur() ? 'Mostrando GEL + EUR' : 'Ver conversión EUR €' }}
              </button>
              <input
                type="text"
                [ngModel]="passFilter()"
                (ngModelChange)="passFilter.set($event)"
                placeholder="Filtrar..."
                class="input input-sm input-bordered w-48 sm:w-60 bg-slate-950 border-slate-700 text-white" />
            </div>
          </div>

          <div class="overflow-x-auto">
            <table class="table table-sm w-full">
              <thead>
                <tr class="bg-slate-950 text-slate-300 text-[11px] uppercase tracking-wider border-b border-slate-800">
                  <th (click)="sortPasses('modality')" class="cursor-pointer hover:text-sky-300 whitespace-nowrap">Modalidad {{ passInd('modality') }}</th>
                  <th (click)="sortPasses('category')" class="cursor-pointer hover:text-sky-300 whitespace-nowrap">Categoría {{ passInd('category') }}</th>
                  <th (click)="sortPasses('foreignerGel')" class="cursor-pointer hover:text-sky-300 whitespace-nowrap">Extranjeros (GEL) {{ passInd('foreignerGel') }}</th>
                  <th (click)="sortPasses('residentGel')" class="cursor-pointer hover:text-sky-300 whitespace-nowrap">Residentes Georgia (GEL) {{ passInd('residentGel') }}</th>
                  <th class="whitespace-nowrap">Condiciones</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800/70">
                <tr *ngFor="let p of displayedPasses()" class="hover:bg-slate-800/40">
                  <td class="whitespace-nowrap font-bold text-white">{{ p.modality }}</td>
                  <td class="whitespace-nowrap">
                    <span class="badge badge-xs badge-info whitespace-nowrap">{{ p.category }}</span>
                  </td>
                  <td class="whitespace-nowrap font-mono font-extrabold text-amber-300">
                    {{ p.foreignerGel === 0 ? 'GRATIS' : (p.foreignerGel + ' GEL') }}
                    <span *ngIf="showEur() && p.foreignerGel > 0" class="text-[10px] text-slate-400 ml-1">
                      ({{ (p.foreignerGel * gelRate) | number:'1.1-1' }} €)
                    </span>
                  </td>
                  <td class="whitespace-nowrap font-mono font-bold text-emerald-300">
                    {{ p.residentGel === 0 ? 'GRATIS' : (p.residentGel + ' GEL') }}
                    <span *ngIf="showEur() && p.residentGel > 0" class="text-[10px] text-slate-400 ml-1">
                      ({{ (p.residentGel * gelRate) | number:'1.1-1' }} €)
                    </span>
                  </td>
                  <td class="text-xs text-slate-300">{{ p.notes }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </ng-container>

      <!-- ======================================================================= -->
      <!-- TAB 5: WEBCAMS, FOTOS RECIENTES Y VÍDEOS DE DESCENSO                    -->
      <!-- ======================================================================= -->
      <ng-container *ngIf="activeTab() === 'media'">
        <!-- Webcams -->
        <section class="space-y-3">
          <div class="flex items-center justify-between gap-2">
            <h2 class="text-base font-extrabold text-white">📷 Cámaras Web Oficiales de {{ r.name }} (mta.ski)</h2>
            <a routerLink="/webcams" class="text-xs text-sky-400 hover:underline font-bold">Ver todas las webcams de Georgia →</a>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div *ngFor="let cam of r.webcams; let cIdx = index" class="rounded-2xl border border-slate-800 bg-slate-900 overflow-hidden hover:border-sky-500/50 transition-all">
              <button
                type="button"
                (click)="openResortWebcamLightbox(r, cIdx)"
                class="relative aspect-video bg-slate-950 w-full block cursor-zoom-in group">
                <img [src]="cam.imageUrl" [alt]="cam.name" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                <span class="absolute top-2.5 left-2.5 badge badge-error badge-xs font-mono font-bold whitespace-nowrap">
                  ● CAM · {{ cam.elevationLabel }}
                </span>
              </button>
              <div class="p-3 flex items-center justify-between gap-2">
                <span class="font-bold text-sm text-white">{{ cam.name }}</span>
                <button
                  type="button"
                  (click)="openResortWebcamLightbox(r, cIdx)"
                  class="btn btn-xs btn-outline btn-info whitespace-nowrap">
                  🔍 Ampliar cámara
                </button>
              </div>
            </div>
          </div>
        </section>

        <!-- Vídeos de descenso de cada pista + oficiales MTA -->
        <section class="space-y-3">
          <h2 class="text-base font-extrabold text-white">🎬 Vídeos de {{ r.name }} y Descensos por Pista</h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div
              *ngFor="let vid of r.videos"
              (click)="selectedVideo.set(vid)"
              class="cursor-pointer group rounded-2xl border border-slate-800 bg-slate-900/90 hover:border-sky-400/60 p-4 space-y-2.5 transition-all">
              <div class="flex items-center justify-between gap-2">
                <span class="badge badge-xs badge-info font-mono shrink-0 whitespace-nowrap">{{ vid.perspective }}</span>
                <span class="text-[11px] font-mono text-slate-400">{{ vid.durationLabel }}</span>
              </div>
              <h3 class="text-sm font-extrabold text-white group-hover:text-sky-300 transition-colors leading-snug">
                ▶ {{ vid.title }}
              </h3>
              <p class="text-[11px] text-slate-400">Autor: {{ vid.author }}</p>
            </div>
          </div>
        </section>

        <!-- Galería de Imágenes Recientes de MTA -->
        <section class="space-y-3">
          <h2 class="text-base font-extrabold text-white">🖼️ Imágenes Recientes de {{ r.name }} ({{ r.galleryImages.length }})</h2>
          <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            <button
              *ngFor="let img of r.galleryImages; let pIdx = index"
              type="button"
              (click)="openResortGalleryLightbox(r, pIdx)"
              class="group relative block aspect-[4/3] rounded-xl overflow-hidden border border-slate-800 hover:border-sky-400/70 bg-slate-950 cursor-zoom-in">
              <img [src]="img" [alt]="r.name + ' galería'" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
              <span class="absolute bottom-2 right-2 badge badge-xs bg-slate-950/85 border-slate-700 text-white opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                🔍 Ampliar
              </span>
            </button>
          </div>
        </section>
      </ng-container>

      <!-- ======================================================================= -->
      <!-- TAB 6: GUÍA DE SERVICIOS (ALOJAMIENTO, GUARDERÍAS, ESCUELAS, SEGUROS, RESTAURANTES) -->
      <!-- ======================================================================= -->
      <ng-container *ngIf="activeTab() === 'servicios'">
        <!-- KPIs de Servicios -->
        <section class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-1">
            <div class="flex items-start justify-between gap-2">
              <span class="text-[11px] font-bold uppercase tracking-wider text-sky-300">Alojamiento Medio</span>
              <app-data-origin-info originType="inventado" title="Precios Medios Alojamiento" source="Promedios de mercado locales para temporada alta invernal en Georgia."></app-data-origin-info>
            </div>
            <div class="text-xl font-black text-white font-mono">{{ r.accommodationsAvgGel.midRange }} GEL / noche</div>
            <p class="text-[11px] text-slate-400">Guesthouse {{ r.accommodationsAvgGel.budget }} GEL · Lujo {{ r.accommodationsAvgGel.luxury }} GEL</p>
          </div>

          <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-1">
            <div class="flex items-start justify-between gap-2">
              <span class="text-[11px] font-bold uppercase tracking-wider text-emerald-300">Guardería Infantil</span>
              <span class="badge badge-xs shrink-0 whitespace-nowrap" [ngClass]="r.kindergarten.available ? 'badge-success' : 'badge-warning'">
                {{ r.kindergarten.available ? 'Disponible' : 'Solo privados' }}
              </span>
            </div>
            <div class="text-xl font-black text-white font-mono">{{ r.kindergarten.hourlyPriceGel }} GEL / hora</div>
            <p class="text-[11px] text-slate-400">Jornada completa: {{ r.kindergarten.fullDayPriceGel }} GEL · Edades {{ r.kindergarten.ageRange }}</p>
          </div>

          <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-1">
            <div class="flex items-start justify-between gap-2">
              <span class="text-[11px] font-bold uppercase tracking-wider text-amber-300">Escuelas de Esquí</span>
              <span class="badge badge-xs badge-info font-mono shrink-0 whitespace-nowrap">{{ r.skiSchools.length }} escuelas</span>
            </div>
            <div class="text-xl font-black text-white font-mono">Desde {{ r.skiSchools[0].private1hGel }} GEL/h</div>
            <p class="text-[11px] text-slate-400">Teléfonos directos y WhatsApp disponibles abajo</p>
          </div>

          <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-1">
            <div class="flex items-start justify-between gap-2">
              <span class="text-[11px] font-bold uppercase tracking-wider text-rose-300">Restauración</span>
              <span class="badge badge-xs badge-outline shrink-0 whitespace-nowrap">{{ r.restaurantCountTotal }} locales</span>
            </div>
            <div class="text-xl font-black text-white font-mono">~{{ r.restaurantAvgMealGel }} GEL / comida</div>
            <p class="text-[11px] text-slate-400">≈ {{ (r.restaurantAvgMealGel * gelRate) | number:'1.1-1' }} € por menú completo georgiano</p>
          </div>
        </section>

        <!-- Detalle Guardería -->
        <section class="rounded-2xl border border-emerald-500/30 bg-emerald-950/20 p-5 space-y-2">
          <h3 class="text-sm font-extrabold text-emerald-300 flex items-center gap-2">
            <span>🧸</span>
            <span>Guarderías y Zonas de Debutantes: {{ r.kindergarten.facilityName }}</span>
          </h3>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-slate-200">
            <div><strong class="text-white">Horario:</strong> {{ r.kindergarten.schedule }}</div>
            <div><strong class="text-white">Remontes / Cintas:</strong> {{ r.kindergarten.magicCarpets }}</div>
            <div><strong class="text-white">Tarifas:</strong> {{ r.kindergarten.hourlyPriceGel }} GEL/h · {{ r.kindergarten.fullDayPriceGel }} GEL/día</div>
          </div>
          <p class="text-xs text-slate-300">{{ r.kindergarten.notes }}</p>
        </section>

        <!-- Escuelas de Esquí -->
        <section class="rounded-2xl border border-slate-800 bg-slate-900/85 overflow-hidden">
          <div class="p-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 class="text-base font-extrabold text-white">🎿 Escuelas de Esquí, Precios y Teléfonos de Contacto</h3>
            <input type="text" [ngModel]="schoolFilter()" (ngModelChange)="schoolFilter.set($event)" placeholder="Filtrar..." class="input input-sm input-bordered w-full sm:w-60 bg-slate-950 border-slate-700 text-white" />
          </div>
          <div class="overflow-x-auto">
            <table class="table table-sm w-full">
              <thead>
                <tr class="bg-slate-950 text-slate-300 text-[11px] uppercase border-b border-slate-800">
                  <th (click)="sortSchools('name')" class="cursor-pointer whitespace-nowrap">Escuela {{ schoolInd('name') }}</th>
                  <th (click)="sortSchools('phone')" class="cursor-pointer whitespace-nowrap">Teléfono / WhatsApp {{ schoolInd('phone') }}</th>
                  <th (click)="sortSchools('languages')" class="cursor-pointer whitespace-nowrap">Idiomas {{ schoolInd('languages') }}</th>
                  <th (click)="sortSchools('private1hGel')" class="cursor-pointer whitespace-nowrap">Privada 1h {{ schoolInd('private1hGel') }}</th>
                  <th (click)="sortSchools('group2hGel')" class="cursor-pointer whitespace-nowrap">Grupal 2h {{ schoolInd('group2hGel') }}</th>
                  <th class="whitespace-nowrap">Notas Infantiles</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800/70">
                <tr *ngFor="let s of displayedSchools()" class="hover:bg-slate-800/40">
                  <td class="font-bold text-white whitespace-nowrap">{{ s.name }}</td>
                  <td class="font-mono text-xs text-emerald-300 whitespace-nowrap">{{ s.phone }}</td>
                  <td class="text-xs text-slate-300">{{ s.languages }}</td>
                  <td class="font-mono font-bold text-amber-300 whitespace-nowrap">{{ s.private1hGel }} GEL</td>
                  <td class="font-mono text-sky-300 whitespace-nowrap">{{ s.group2hGel }} GEL</td>
                  <td class="text-xs text-slate-300">{{ s.kidsCourseNote }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- Alojamiento -->
        <section class="rounded-2xl border border-slate-800 bg-slate-900/85 overflow-hidden">
          <div class="p-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 class="text-base font-extrabold text-white">🏨 Alojamiento y Precios Medios en {{ r.name }}</h3>
            <input type="text" [ngModel]="hotelFilter()" (ngModelChange)="hotelFilter.set($event)" placeholder="Filtrar..." class="input input-sm input-bordered w-full sm:w-60 bg-slate-950 border-slate-700 text-white" />
          </div>
          <div class="overflow-x-auto">
            <table class="table table-sm w-full">
              <thead>
                <tr class="bg-slate-950 text-slate-300 text-[11px] uppercase border-b border-slate-800">
                  <th (click)="sortHotels('name')" class="cursor-pointer whitespace-nowrap">Alojamiento {{ hotelInd('name') }}</th>
                  <th (click)="sortHotels('type')" class="cursor-pointer whitespace-nowrap">Categoría {{ hotelInd('type') }}</th>
                  <th (click)="sortHotels('zone')" class="cursor-pointer whitespace-nowrap">Zona {{ hotelInd('zone') }}</th>
                  <th (click)="sortHotels('pricePerNightGel')" class="cursor-pointer whitespace-nowrap">Precio / Noche {{ hotelInd('pricePerNightGel') }}</th>
                  <th (click)="sortHotels('distanceToLifts')" class="cursor-pointer whitespace-nowrap">Distancia Pistas {{ hotelInd('distanceToLifts') }}</th>
                  <th class="whitespace-nowrap">Servicios</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800/70">
                <tr *ngFor="let h of displayedHotels()" class="hover:bg-slate-800/40">
                  <td class="font-bold text-white whitespace-nowrap">{{ h.name }}</td>
                  <td class="whitespace-nowrap"><span class="badge badge-xs badge-info whitespace-nowrap">{{ h.type }}</span></td>
                  <td class="text-xs text-slate-300 whitespace-nowrap">{{ h.zone }}</td>
                  <td class="font-mono font-bold text-amber-300 whitespace-nowrap">
                    {{ h.pricePerNightGel }} GEL
                    <span class="text-[10px] text-slate-400">(≈ {{ (h.pricePerNightGel * gelRate) | number:'1.0-0' }} €)</span>
                  </td>
                  <td class="text-xs text-emerald-300 whitespace-nowrap">{{ h.distanceToLifts }}</td>
                  <td class="text-xs text-slate-300">{{ h.highlights }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- Restaurantes y Seguros -->
        <div class="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <!-- Restaurantes -->
          <section class="rounded-2xl border border-slate-800 bg-slate-900/85 overflow-hidden">
            <div class="p-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 class="text-base font-extrabold text-white">🍽️ Restaurantes ({{ r.restaurantCountTotal }} en zona)</h3>
                <p class="text-[11px] text-slate-400">Ticket medio: {{ r.restaurantAvgMealGel }} GEL por persona</p>
              </div>
              <input type="text" [ngModel]="restFilter()" (ngModelChange)="restFilter.set($event)" placeholder="Filtrar..." class="input input-xs input-bordered w-full sm:w-44 bg-slate-950 border-slate-700 text-white" />
            </div>
            <div class="overflow-x-auto">
              <table class="table table-xs sm:table-sm w-full">
                <thead>
                  <tr class="bg-slate-950 text-slate-300 text-[11px] uppercase border-b border-slate-800">
                    <th (click)="sortRests('name')" class="cursor-pointer whitespace-nowrap">Local {{ restInd('name') }}</th>
                    <th (click)="sortRests('elevationM')" class="cursor-pointer whitespace-nowrap">Cota {{ restInd('elevationM') }}</th>
                    <th (click)="sortRests('avgMealGel')" class="cursor-pointer whitespace-nowrap">Precio Medio {{ restInd('avgMealGel') }}</th>
                    <th class="whitespace-nowrap">Especialidad</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-800/70">
                  <tr
                    *ngFor="let res of displayedRests()"
                    (click)="openExternalUrl(res.googleUrl)"
                    title="Abrir en Google Maps"
                    class="cursor-pointer hover:bg-sky-950/35 transition-colors group">
                    <td class="font-bold text-white">
                      <a
                        [href]="res.googleUrl"
                        target="_blank"
                        rel="noopener noreferrer"
                        (click)="$event.stopPropagation()"
                        class="inline-flex items-center gap-1.5 text-white group-hover:text-sky-300 hover:underline">
                        <span>{{ res.name }}</span>
                        <span class="badge badge-xs badge-info font-mono shrink-0 whitespace-nowrap">↗ Google</span>
                      </a>
                      <div class="text-[10px] text-slate-400 font-normal">{{ res.location }}</div>
                    </td>
                    <td class="font-mono text-xs text-sky-300 whitespace-nowrap">{{ res.elevationM }} m</td>
                    <td class="font-mono text-xs font-bold text-amber-300 whitespace-nowrap">{{ res.avgMealGel }} GEL</td>
                    <td class="text-xs text-slate-300">{{ res.specialty }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <!-- Seguros -->
          <section class="rounded-2xl border border-slate-800 bg-slate-900/85 overflow-hidden">
            <div class="p-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 class="text-base font-extrabold text-white">🛡️ Seguros de Esquí, Freeride y Rescate</h3>
                <p class="text-[11px] text-slate-400">Emergencias Georgia: 112 · Rescate helicóptero para fuera de pista</p>
              </div>
              <input type="text" [ngModel]="insFilter()" (ngModelChange)="insFilter.set($event)" placeholder="Filtrar..." class="input input-xs input-bordered w-full sm:w-44 bg-slate-950 border-slate-700 text-white" />
            </div>
            <div class="overflow-x-auto">
              <table class="table table-xs sm:table-sm w-full">
                <thead>
                  <tr class="bg-slate-950 text-slate-300 text-[11px] uppercase border-b border-slate-800">
                    <th (click)="sortIns('provider')" class="cursor-pointer whitespace-nowrap">Aseguradora {{ insInd('provider') }}</th>
                    <th (click)="sortIns('pricePerDayGel')" class="cursor-pointer whitespace-nowrap">Precio / Día {{ insInd('pricePerDayGel') }}</th>
                    <th (click)="sortIns('coversFreerideHeli')" class="cursor-pointer whitespace-nowrap">Heli / Off-Piste {{ insInd('coversFreerideHeli') }}</th>
                    <th class="whitespace-nowrap">Tel. Urgencias</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-800/70">
                  <tr *ngFor="let ins of displayedIns()" class="hover:bg-slate-800/40">
                    <td>
                      <div class="font-bold text-white text-xs">{{ ins.provider }}</div>
                      <div class="text-[10px] text-slate-400">{{ ins.planName }}</div>
                    </td>
                    <td class="font-mono text-xs font-bold text-amber-300 whitespace-nowrap">
                      {{ ins.pricePerDayGel === 0 ? 'Incluido' : (ins.pricePerDayGel + ' GEL/día') }}
                    </td>
                    <td class="whitespace-nowrap">
                      <span class="badge badge-xs whitespace-nowrap" [ngClass]="ins.coversFreerideHeli ? 'badge-success' : 'badge-ghost'">
                        {{ ins.coversFreerideHeli ? 'Sí (50.000 €)' : 'Solo pista' }}
                      </span>
                    </td>
                    <td class="font-mono text-[11px] text-emerald-300 whitespace-nowrap">{{ ins.emergencyPhone }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </ng-container>

      <!-- ======================================================================= -->
      <!-- TAB 7: OPINIONES DE USUARIOS POR PISTA (CON FIREBASE AUTH + TIMESTAMP)  -->
      <!-- ======================================================================= -->
      <ng-container *ngIf="activeTab() === 'opiniones'">
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <!-- Formulario de publicación -->
          <div class="lg:col-span-5 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 space-y-4 h-fit">
            <h2 class="text-base font-extrabold text-white flex items-center gap-2">
              <span>✍️</span>
              <span>Publicar Opinión de Pista en {{ r.name }}</span>
            </h2>

            <div *ngIf="!auth.isAuthenticated()" class="rounded-xl bg-slate-950 border border-sky-500/40 p-4 space-y-3">
              <p class="text-xs text-slate-300 leading-relaxed">
                Para publicar opiniones reales sobre las pistas (guardando autor, pista y hora exacta en Firebase Firestore), inicia sesión arriba a la derecha.
              </p>
              <button type="button" (click)="auth.openLoginModal()" class="btn btn-sm btn-info text-slate-950 font-extrabold w-full">
                🔐 Iniciar Sesión para Opinar
              </button>
            </div>

            <form *ngIf="auth.isAuthenticated()" (ngSubmit)="submitReview()" class="space-y-3">
              <div class="text-[11px] text-emerald-300 font-mono bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-1.5">
                Conectado como: {{ auth.currentUser()?.email }}
              </div>

              <div>
                <label class="block text-[11px] font-bold text-slate-300 mb-1">Pista valorada</label>
                <select [(ngModel)]="reviewTrail" name="reviewTrail" class="select select-sm select-bordered w-full bg-slate-950 border-slate-700 text-white">
                  <option *ngFor="let t of r.trails" [value]="t.name">{{ t.name }} ({{ t.difficultyLabel }} · {{ t.lengthDisplay }})</option>
                </select>
              </div>

              <div class="grid grid-cols-3 gap-2">
                <div>
                  <label class="block text-[11px] font-bold text-slate-300 mb-1">Nota (1–5)</label>
                  <select [(ngModel)]="reviewRating" name="reviewRating" class="select select-sm select-bordered w-full bg-slate-950 border-slate-700 text-white">
                    <option [ngValue]="5">⭐⭐⭐⭐⭐ (5)</option>
                    <option [ngValue]="4">⭐⭐⭐⭐ (4)</option>
                    <option [ngValue]="3">⭐⭐⭐ (3)</option>
                    <option [ngValue]="2">⭐⭐ (2)</option>
                    <option [ngValue]="1">⭐ (1)</option>
                  </select>
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-slate-300 mb-1">Nieve</label>
                  <select [(ngModel)]="reviewSnow" name="reviewSnow" class="select select-sm select-bordered w-full bg-slate-950 border-slate-700 text-white">
                    <option value="Polvo">Polvo</option>
                    <option value="Recién pisada">Recién pisada</option>
                    <option value="Dura">Dura</option>
                    <option value="Primavera">Primavera</option>
                    <option value="Húmeda">Húmeda</option>
                  </select>
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-slate-300 mb-1">Afluencia</label>
                  <select [(ngModel)]="reviewCrowd" name="reviewCrowd" class="select select-sm select-bordered w-full bg-slate-950 border-slate-700 text-white">
                    <option value="Vacía">Vacía</option>
                    <option value="Fluida">Fluida</option>
                    <option value="Moderada">Moderada</option>
                    <option value="Concurrida">Concurrida</option>
                  </select>
                </div>
              </div>

              <div>
                <label class="block text-[11px] font-bold text-slate-300 mb-1">Tu parte / opinión sobre la pista</label>
                <textarea
                  [(ngModel)]="reviewComment"
                  name="reviewComment"
                  rows="3"
                  required
                  placeholder="Estado de la nieve, placas, visibilidad, colas en el remonte..."
                  class="textarea textarea-bordered w-full bg-slate-950 border-slate-700 text-white text-xs"></textarea>
              </div>

              <div>
                <label class="block text-[11px] font-bold text-slate-300 mb-1">Foto opcional de la pista (Firebase Storage)</label>
                <input
                  type="file"
                  accept="image/*"
                  (change)="onPhotoSelected($event)"
                  class="file-input file-input-xs file-input-bordered w-full bg-slate-950 border-slate-700 text-slate-300" />
              </div>

              <div *ngIf="reviewSuccessMsg()" class="rounded-lg bg-emerald-500/15 border border-emerald-500/40 px-3 py-2 text-xs text-emerald-200">
                {{ reviewSuccessMsg() }}
              </div>

              <button
                type="submit"
                [disabled]="reviewsSvc.submitting() || !reviewComment.trim()"
                class="btn btn-sm btn-success text-slate-950 font-extrabold w-full">
                {{ reviewsSvc.submitting() ? 'Guardando en Firebase...' : 'Publicar Opinión con Timestamp' }}
              </button>
            </form>
          </div>

          <!-- Tabla de opiniones de la estación -->
          <div class="lg:col-span-7 rounded-2xl border border-slate-800 bg-slate-900/85 overflow-hidden">
            <div class="p-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 class="text-base font-extrabold text-white">💬 Partes y Opiniones Recientes ({{ resortReviews().length }})</h3>
              <input
                type="text"
                [ngModel]="reviewFilter()"
                (ngModelChange)="reviewFilter.set($event)"
                placeholder="Filtrar..."
                class="input input-sm input-bordered w-full sm:w-56 bg-slate-950 border-slate-700 text-white" />
            </div>

            <div class="overflow-x-auto">
              <table class="table table-sm w-full">
                <thead>
                  <tr class="bg-slate-950 text-slate-300 text-[11px] uppercase border-b border-slate-800">
                    <th (click)="sortReviews('timestampMs')" class="cursor-pointer whitespace-nowrap">Fecha / Hora {{ revInd('timestampMs') }}</th>
                    <th (click)="sortReviews('trailName')" class="cursor-pointer whitespace-nowrap">Pista {{ revInd('trailName') }}</th>
                    <th (click)="sortReviews('rating')" class="cursor-pointer whitespace-nowrap">Nota {{ revInd('rating') }}</th>
                    <th (click)="sortReviews('snowQuality')" class="cursor-pointer whitespace-nowrap">Nieve {{ revInd('snowQuality') }}</th>
                    <th class="whitespace-nowrap">Comentario</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-800/70">
                  <tr *ngFor="let rev of displayedReviews()" class="hover:bg-slate-800/40">
                    <td class="whitespace-nowrap font-mono text-[11px] text-slate-400">
                      {{ rev.createdAtIso | date:'dd/MM HH:mm' }}
                    </td>
                    <td class="whitespace-nowrap">
                      <div class="font-bold text-white text-xs">{{ rev.trailName }}</div>
                      <div class="text-[10px] text-sky-400">{{ rev.userName }}</div>
                    </td>
                    <td class="whitespace-nowrap font-mono text-xs text-amber-300">{{ rev.rating }}/5 ★</td>
                    <td class="whitespace-nowrap">
                      <span class="badge badge-xs badge-info whitespace-nowrap">{{ rev.snowQuality }}</span>
                    </td>
                    <td class="text-xs text-slate-200 max-w-xs">
                      <p>{{ rev.comment }}</p>
                      <img *ngIf="rev.photoUrl" [src]="rev.photoUrl" alt="Foto de pista" class="mt-1.5 h-16 rounded-lg border border-slate-700 object-cover" />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </ng-container>

      <!-- Modal reproductor de vídeo -->
      <app-video-player-modal
        [video]="selectedVideo()"
        (closed)="selectedVideo.set(null)">
      </app-video-player-modal>

      <!-- Modal visor interno de fotos, webcams y mapas -->
      <app-photo-lightbox-modal
        [items]="lightboxItems()"
        [activeIndex]="lightboxIndex()"
        (indexChange)="lightboxIndex.set($event)"
        (closed)="lightboxItems.set([])">
      </app-photo-lightbox-modal>
    </div>
  `,
})
export class ResortDetailComponent {
  private readonly route = inject(ActivatedRoute);
  public readonly weatherSvc = inject(WeatherService);
  public readonly auth = inject(AuthService);
  public readonly reviewsSvc = inject(ReviewsService);

  public readonly gelRate = GEL_TO_EUR_RATE;

  private readonly routeSlug = toSignal(
    this.route.paramMap.pipe(map((p) => (p.get('slug') || 'gudauri') as ResortSlug)),
    { initialValue: 'gudauri' as ResortSlug }
  );

  public readonly resort = computed<ResortProfile>(
    () => RESORTS_BY_SLUG[this.routeSlug()] || GEORGIA_RESORTS[0]
  );

  public readonly liveWeather = computed(
    () => this.weatherSvc.weatherByResort()[this.resort().slug]
  );

  public readonly tabs: Array<{ id: ResortTab; label: string; icon: string }> = [
    { id: 'resumen', label: 'Pistas & Remontes', icon: '🎿' },
    { id: 'mapa', label: 'Mapa de Pistas', icon: '🗺️' },
    { id: 'meteo', label: 'Climatología 24h', icon: '🌤️' },
    { id: 'forfaits', label: 'Precios Forfaits', icon: '🎟️' },
    { id: 'media', label: 'Webcams, Fotos & Vídeos', icon: '🎬' },
    { id: 'servicios', label: 'Alojamiento, Escuelas & Más', icon: '🏨' },
    { id: 'opiniones', label: 'Opiniones Pistas', icon: '💬' },
  ];

  @ViewChild('trailProfileAnchor') trailProfileAnchor?: ElementRef<HTMLElement>;

  public activeTab = signal<ResortTab>('resumen');
  public selectedVideo = signal<TrailVideoItem | null>(null);
  public lightboxItems = signal<LightboxPhotoItem[]>([]);
  public lightboxIndex = signal<number>(0);
  public highlightedTrail = signal<SkiTrail | null>(null);
  public profileTrail = signal<SkiTrail | null>(null);
  public mapZoom = signal<number>(1);
  public showEur = signal<boolean>(true);

  constructor() {
    effect(() => {
      const _slug = this.resort().slug;
      this.profileTrail.set(null);
    }, { allowSignalWrites: true });
  }

  public openMapLightbox(r: ResortProfile): void {
    const url = r.officialMapFullUrl || r.officialMapPreviewUrl;
    if (!url) return;
    this.lightboxIndex.set(0);
    this.lightboxItems.set([
      {
        url,
        title: `Mapa Oficial de Pistas · ${r.name}`,
        subtitle: `Resolución oficial MTA (3508×2630) alojada localmente en InfoSnow`,
        badge: r.name,
      },
    ]);
  }

  public openResortWebcamLightbox(r: ResortProfile, idx: number): void {
    this.lightboxIndex.set(idx);
    this.lightboxItems.set(
      r.webcams.map((c) => ({
        url: c.imageUrl,
        title: `Webcam ${c.name} · ${r.name}`,
        subtitle: `Cota aproximada ${c.elevationLabel}`,
        badge: r.name,
      }))
    );
  }

  public openResortGalleryLightbox(r: ResortProfile, idx: number): void {
    this.lightboxIndex.set(idx);
    this.lightboxItems.set(
      r.galleryImages.map((url, i) => ({
        url,
        title: `${r.name} · Imagen reciente #${i + 1}`,
        subtitle: 'Fotografía oficial descargada y servida desde InfoSnow Georgia',
        badge: r.name,
      }))
    );
  }

  // Table Filters & Sort States
  public trailFilter = signal('');
  public trailSort = signal<SortState>({ column: 'lengthMeters', direction: 'desc' });
  public liftFilter = signal('');
  public liftSort = signal<SortState>({ column: 'maxElevationM', direction: 'desc' });
  public weatherFilter = signal('');
  public weatherSort = signal<SortState>({ column: 'hourLabel', direction: 'asc' });
  public daily14Filter = signal('');
  public daily14Sort = signal<SortState>({ column: 'date', direction: 'asc' });
  public selectedForecastDate = signal<string>('');
  public passFilter = signal('');
  public passSort = signal<SortState>({ column: 'foreignerGel', direction: 'asc' });
  public schoolFilter = signal('');
  public schoolSort = signal<SortState>({ column: 'private1hGel', direction: 'asc' });
  public hotelFilter = signal('');
  public hotelSort = signal<SortState>({ column: 'pricePerNightGel', direction: 'asc' });
  public restFilter = signal('');
  public restSort = signal<SortState>({ column: 'avgMealGel', direction: 'asc' });
  public insFilter = signal('');
  public insSort = signal<SortState>({ column: 'pricePerDayGel', direction: 'asc' });
  public reviewFilter = signal('');
  public reviewSort = signal<SortState>({ column: 'timestampMs', direction: 'desc' });

  // Review Form Model
  public reviewTrail = '';
  public reviewRating = 5;
  public reviewSnow: TrailReview['snowQuality'] = 'Polvo';
  public reviewCrowd: TrailReview['crowdLevel'] = 'Fluida';
  public reviewComment = '';
  public reviewPhotoFile: File | null = null;
  public reviewSuccessMsg = signal<string>('');

  public readonly trailsOpenCount = computed(() =>
    this.resort().trails.filter((t) => t.status === 'ABIERTA').length
  );

  public readonly selectedWeatherDay = computed(() => {
    const days = this.liveWeather().daily14d;
    const picked = this.selectedForecastDate();
    return days.find((d) => d.date === picked) || days[0] || {
      date: new Date().toISOString().slice(0, 10),
      dayShortLabel: 'Hoy',
      tempBaseMinC: 0,
      tempBaseMaxC: 0,
      tempTopMinC: 0,
      tempTopMaxC: 0,
      snowBaseCm: 0,
      snowTopCm: 0,
      snowfallSumCm: 0,
      precipProbMaxPct: 0,
      windMaxKmh: 0,
      uvMax: 0,
      sunshineHours: 0,
      weatherLabel: 'Cargando',
      weatherIcon: '⏳',
    };
  });

  public readonly activeDayHours = computed(() => {
    const w = this.liveWeather();
    const dayDate = this.selectedWeatherDay().date;
    return w.hourlyByDay[dayDate] || w.hourly24h;
  });

  public readonly displayedTrails = computed(() =>
    sortAndFilterRows(this.resort().trails, this.trailFilter(), this.trailSort())
  );
  public readonly displayedLifts = computed(() =>
    sortAndFilterRows(this.resort().lifts, this.liftFilter(), this.liftSort())
  );
  public readonly displayedHourlyWeather = computed(() =>
    sortAndFilterRows(this.activeDayHours(), this.weatherFilter(), this.weatherSort())
  );
  public readonly displayedDaily14 = computed(() =>
    sortAndFilterRows(this.liveWeather().daily14d, this.daily14Filter(), this.daily14Sort())
  );
  public readonly displayedPasses = computed(() =>
    sortAndFilterRows(this.resort().skipassTiers, this.passFilter(), this.passSort())
  );
  public readonly displayedSchools = computed(() =>
    sortAndFilterRows(this.resort().skiSchools, this.schoolFilter(), this.schoolSort())
  );
  public readonly displayedHotels = computed(() =>
    sortAndFilterRows(this.resort().accommodations, this.hotelFilter(), this.hotelSort())
  );
  public readonly displayedRests = computed(() =>
    sortAndFilterRows(this.resort().restaurants, this.restFilter(), this.restSort())
  );
  public readonly displayedIns = computed(() =>
    sortAndFilterRows(this.resort().insurancePlans, this.insFilter(), this.insSort())
  );

  public readonly resortReviews = computed(() =>
    this.reviewsSvc.allReviews().filter((rev) => rev.resortSlug === this.resort().slug)
  );
  public readonly displayedReviews = computed(() =>
    sortAndFilterRows(this.resortReviews(), this.reviewFilter(), this.reviewSort())
  );

  public sortTrails(c: string): void { this.trailSort.set(toggleSortState(this.trailSort(), c)); }
  public trailInd(c: string): string { return sortIndicator(this.trailSort(), c); }
  public sortLifts(c: string): void { this.liftSort.set(toggleSortState(this.liftSort(), c)); }
  public liftInd(c: string): string { return sortIndicator(this.liftSort(), c); }
  public sortWeather(c: string): void { this.weatherSort.set(toggleSortState(this.weatherSort(), c)); }
  public weatherInd(c: string): string { return sortIndicator(this.weatherSort(), c); }
  public sortDaily14(c: string): void { this.daily14Sort.set(toggleSortState(this.daily14Sort(), c)); }
  public daily14Ind(c: string): string { return sortIndicator(this.daily14Sort(), c); }
  public sortPasses(c: string): void { this.passSort.set(toggleSortState(this.passSort(), c)); }
  public passInd(c: string): string { return sortIndicator(this.passSort(), c); }
  public sortSchools(c: string): void { this.schoolSort.set(toggleSortState(this.schoolSort(), c)); }
  public schoolInd(c: string): string { return sortIndicator(this.schoolSort(), c); }
  public sortHotels(c: string): void { this.hotelSort.set(toggleSortState(this.hotelSort(), c)); }
  public hotelInd(c: string): string { return sortIndicator(this.hotelSort(), c); }
  public sortRests(c: string): void { this.restSort.set(toggleSortState(this.restSort(), c)); }
  public restInd(c: string): string { return sortIndicator(this.restSort(), c); }
  public sortIns(c: string): void { this.insSort.set(toggleSortState(this.insSort(), c)); }
  public insInd(c: string): string { return sortIndicator(this.insSort(), c); }
  public sortReviews(c: string): void { this.reviewSort.set(toggleSortState(this.reviewSort(), c)); }
  public revInd(c: string): string { return sortIndicator(this.reviewSort(), c); }

  public openExternalUrl(url: string): void {
    if (!url || typeof window === 'undefined') return;
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  public difficultyBadgeClass(diff: string): string {
    switch (diff) {
      case 'green': return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
      case 'blue': return 'bg-sky-500/20 text-sky-300 border-sky-500/40';
      case 'red':
      case 'mixed': return 'bg-rose-500/20 text-rose-300 border-rose-500/40';
      case 'black': return 'bg-slate-800 text-slate-100 border-slate-500';
      default: return 'bg-sky-500/20 text-sky-300 border-sky-500/40';
    }
  }

  public trailStrokeColor(diff: string): string {
    switch (diff) {
      case 'green': return '#22c55e';
      case 'blue': return '#38bdf8';
      case 'red':
      case 'mixed': return '#f43f5e';
      default: return '#e2e8f0';
    }
  }

  public jumpToTrailReview(trail: SkiTrail): void {
    this.reviewTrail = trail.name;
    this.activeTab.set('opiniones');
  }

  public focusTrailProfile(trail: SkiTrail): void {
    this.profileTrail.set(trail);
    this.trailProfileAnchor?.nativeElement?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  public onPhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.reviewPhotoFile = input.files?.[0] || null;
  }

  public async submitReview(): Promise<void> {
    const trailName = this.reviewTrail || this.resort().trails[0]?.name || 'Pista principal';
    if (!this.reviewComment.trim()) return;
    await this.reviewsSvc.addReview({
      resortSlug: this.resort().slug,
      trailName,
      rating: this.reviewRating,
      snowQuality: this.reviewSnow,
      crowdLevel: this.reviewCrowd,
      comment: this.reviewComment,
      photoFile: this.reviewPhotoFile,
    });
    this.reviewComment = '';
    this.reviewPhotoFile = null;
    this.reviewSuccessMsg.set(`Opinión publicada en "${trailName}" a las ${new Date().toLocaleTimeString('es-ES')}.`);
    setTimeout(() => this.reviewSuccessMsg.set(''), 4500);
  }

  // Hourly Chart.js Data
  public readonly hourlyTempChartData = computed<ChartData<'line'>>(() => {
    const h = this.activeDayHours();
    return {
      labels: h.map((p) => p.hourLabel),
      datasets: [
        {
          label: 'Base (°C)',
          data: h.map((p) => p.tempBaseC),
          borderColor: '#38bdf8',
          backgroundColor: 'rgba(56, 189, 248, 0.15)',
          tension: 0.35,
          fill: true,
        },
        {
          label: 'Cima (°C)',
          data: h.map((p) => p.tempTopC),
          borderColor: '#818cf8',
          backgroundColor: 'rgba(129, 140, 248, 0.1)',
          tension: 0.35,
        },
        {
          label: 'Sensación Térmica (°C)',
          data: h.map((p) => p.apparentTempC),
          borderColor: '#f43f5e',
          borderDash: [5, 4],
          tension: 0.35,
        },
      ],
    };
  });

  public readonly hourlyHumidityLightChartData = computed<ChartData<'bar'>>(() => {
    const h = this.activeDayHours();
    return {
      labels: h.map((p) => p.hourLabel),
      datasets: [
        {
          label: 'Luz Solar (W/m²)',
          data: h.map((p) => p.shortwaveRadiationWm2),
          backgroundColor: 'rgba(251, 191, 36, 0.72)',
          borderRadius: 4,
          yAxisID: 'y',
        },
        {
          label: 'Humedad (%)',
          data: h.map((p) => p.humidityPct),
          backgroundColor: 'rgba(34, 211, 238, 0.45)',
          borderRadius: 4,
          yAxisID: 'y1',
        },
      ],
    };
  });

  public readonly forecast14dSnowChartData = computed<ChartData<'bar'>>(() => {
    const days = this.liveWeather().daily14d;
    return {
      labels: days.map((d) => d.date.slice(5)),
      datasets: [
        {
          label: 'Nieve Cima (cm)',
          data: days.map((d) => d.snowTopCm),
          backgroundColor: 'rgba(56, 189, 248, 0.65)',
          borderRadius: 4,
          yAxisID: 'y',
        },
        {
          label: 'Nevada Nueva (cm)',
          data: days.map((d) => d.snowfallSumCm),
          backgroundColor: 'rgba(16, 185, 129, 0.85)',
          borderRadius: 4,
          yAxisID: 'y1',
        },
      ],
    };
  });

  public readonly dualAxisSnow14Options: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { labels: { color: '#cbd5e1', font: { size: 10 } } } },
    scales: {
      x: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(51,65,85,0.25)' } },
      y: { type: 'linear', position: 'left', ticks: { color: '#38bdf8' }, grid: { color: 'rgba(51,65,85,0.25)' } },
      y1: { type: 'linear', position: 'right', ticks: { color: '#10b981' }, grid: { drawOnChartArea: false } },
    },
  };

  public readonly lineChartOptions: ChartConfiguration<'line'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { labels: { color: '#cbd5e1', font: { size: 11 } } } },
    scales: {
      x: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(51,65,85,0.3)' } },
      y: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(51,65,85,0.3)' } },
    },
  };

  public readonly dualAxisBarOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { labels: { color: '#cbd5e1', font: { size: 11 } } } },
    scales: {
      x: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(51,65,85,0.25)' } },
      y: {
        type: 'linear',
        position: 'left',
        ticks: { color: '#fbbf24' },
        grid: { color: 'rgba(51,65,85,0.25)' },
      },
      y1: {
        type: 'linear',
        position: 'right',
        min: 0,
        max: 100,
        ticks: { color: '#22d3ee' },
        grid: { drawOnChartArea: false },
      },
    },
  };
}
