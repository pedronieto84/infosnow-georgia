import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Chart, ChartConfiguration, ChartData, registerables } from 'chart.js';
import { BaseChartDirective } from 'ng2-charts';
import { GEORGIA_RESORTS, GEL_TO_EUR_RATE, MTA_SCRAPED_META } from '../../core/data/georgia-resorts.data';
import { ResortProfile, ResortSlug } from '../../core/models/resort.model';
import { ThemeService } from '../../core/services/theme.service';
import { WeatherService } from '../../core/services/weather.service';
import { DataOriginInfoComponent } from '../../shared/components/data-origin-info.component';
import { SortState, sortAndFilterRows, sortIndicator, toggleSortState } from '../../shared/utils/table-utils';

Chart.register(...registerables);

interface SnowReportRow {
  slug: ResortSlug;
  name: string;
  region: string;
  statusLabel: string;
  openKmToday: number;
  officialCatalogKm: number;
  commercialSkiableKm: number;
  trailsOpenCount: number;
  trailsTotalCount: number;
  liftsOpenCount: number;
  liftsTotalCount: number;
  greenCount: number;
  blueCount: number;
  redCount: number;
  blackCount: number;
  snowBaseCm: number;
  snowTopCm: number;
  snowQuality: string;
  tempBaseC: number;
  tempTopC: number;
  humidityPct: number;
  windKmh: number;
  weatherIcon: string;
  weatherLabel: string;
  dayPassForeignGel: number;
  dayPassLocalGel: number;
  verticalDropM: number;
}

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, BaseChartDirective, DataOriginInfoComponent],
  template: `
    <div class="space-y-7">
      <!-- 1. HERO: MAPA VECTORIAL INTERACTIVO DE GEORGIA + TELECABINA ANIMADA SVG -->
      <section class="relative rounded-3xl border border-sky-500/25 bg-gradient-to-br from-slate-900 via-slate-950 to-sky-950/60 overflow-hidden shadow-2xl">
        <!-- Falling SVG snow animation -->
        <svg class="pointer-events-none absolute inset-0 w-full h-full opacity-55" viewBox="0 0 1200 420" preserveAspectRatio="none">
          <g class="animate-snow-1">
            <circle cx="90" cy="18" r="2.2" fill="#e0f2fe" />
            <circle cx="260" cy="34" r="1.8" fill="#bae6fd" />
            <circle cx="480" cy="12" r="2.5" fill="#f8fafc" />
            <circle cx="740" cy="28" r="2" fill="#7dd3fc" />
            <circle cx="980" cy="20" r="2.4" fill="#e0f2fe" />
          </g>
          <g class="animate-snow-2">
            <circle cx="170" cy="14" r="1.8" fill="#f8fafc" />
            <circle cx="390" cy="40" r="2.3" fill="#bae6fd" />
            <circle cx="620" cy="10" r="1.7" fill="#e0f2fe" />
            <circle cx="860" cy="36" r="2.1" fill="#f8fafc" />
            <circle cx="1110" cy="16" r="2.2" fill="#bae6fd" />
          </g>
          <g class="animate-snow-3">
            <circle cx="310" cy="22" r="2" fill="#7dd3fc" />
            <circle cx="540" cy="32" r="2.4" fill="#f8fafc" />
            <circle cx="810" cy="14" r="1.9" fill="#bae6fd" />
            <circle cx="1040" cy="26" r="2.2" fill="#e0f2fe" />
          </g>
        </svg>

        <div class="relative z-10 grid grid-cols-1 xl:grid-cols-12 gap-6 p-5 sm:p-8 items-center">
          <!-- Left narrative -->
          <div class="xl:col-span-5 space-y-4">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="badge badge-info badge-sm font-mono font-bold shrink-0 whitespace-nowrap">
                TEMPORADA CÁUCASO 2026/27
              </span>
              <span class="badge badge-success badge-sm font-mono shrink-0 whitespace-nowrap">
                5/5 ESTACIONES CONECTADAS
              </span>
            </div>

            <h1 class="text-2xl sm:text-4xl font-black tracking-tight text-white leading-tight">
              Parte de Nieve en <span class="text-transparent bg-clip-text bg-gradient-to-r from-sky-300 via-cyan-200 to-emerald-300">Georgia</span> en Tiempo Real
            </h1>

            <p class="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Portal completo inspirado en Infonieve para las 5 estaciones del país gestionadas por <strong>Mountain Trails Agency (MTA)</strong>:
              mapas oficiales, meteo por horas en vivo (temperatura, humedad, radiación solar), vídeos de descenso por pista, tarifas, escuelas, guarderías, seguros y opiniones.
            </p>

            <!-- Quick resort pills -->
            <div class="flex flex-wrap gap-2 pt-1">
              <a
                *ngFor="let r of resorts"
                [routerLink]="['/estacion', r.slug]"
                class="group inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900/90 border border-slate-700/80 hover:border-sky-400/70 hover:bg-sky-500/15 transition-all text-xs font-bold text-white shrink-0 whitespace-nowrap">
                <span>{{ r.name }}</span>
                <span class="text-[10px] font-mono text-sky-300">{{ weather.weatherByResort()[r.slug].currentSnowTopCm }} cm</span>
                <span class="text-slate-400 group-hover:translate-x-0.5 transition-transform">→</span>
              </a>
              <a
                routerLink="/historico"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500/15 border border-cyan-400/40 hover:bg-cyan-500/25 text-xs font-bold text-cyan-200 shrink-0 whitespace-nowrap">
                <span>📅 Calendario Histórico &amp; Timeline</span>
              </a>
              <a
                routerLink="/comunidad"
                class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-400 hover:to-rose-400 text-xs font-black text-white shadow-lg shadow-pink-500/25 shrink-0 whitespace-nowrap">
                <span>💘 Comunidad &amp; Ski Tinder</span>
                <span>→</span>
              </a>
            </div>
          </div>

          <!-- Right Interactive Caucasus Georgia SVG Map with Animated Gondola -->
          <div class="xl:col-span-7">
            <div class="rounded-2xl border border-slate-800/90 bg-slate-950/85 p-3 sm:p-4 shadow-inner">
              <div class="flex items-center justify-between gap-2 mb-2">
                <span class="text-[11px] font-bold uppercase tracking-wider text-sky-300 min-w-0 leading-tight">
                  Mapa Interactivo · Estaciones del Cáucaso (Haz clic para abrir ficha)
                </span>
                <span class="badge badge-xs badge-info font-mono shrink-0 whitespace-nowrap">
                  SVG Live Telemetry
                </span>
              </div>

              <svg
                viewBox="0 0 700 350"
                class="w-full h-auto rounded-xl border transition-colors"
                [ngClass]="theme.isDay()
                  ? 'bg-gradient-to-b from-sky-50 via-white to-sky-50 border-slate-300'
                  : 'bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900 border-slate-800/70'">
                <defs>
                  <linearGradient id="blackSeaGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" [attr.stop-color]="theme.isDay() ? '#bae6fd' : '#082f49'" [attr.stop-opacity]="theme.isDay() ? 0.55 : 0.45" />
                    <stop offset="100%" [attr.stop-color]="theme.isDay() ? '#e0f2fe' : '#020617'" [attr.stop-opacity]="theme.isDay() ? 0.25 : 0.1" />
                  </linearGradient>
                  <linearGradient id="caucasusRidge" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" [attr.stop-color]="theme.isDay() ? '#f1f5f9' : '#1e293b'" />
                    <stop offset="55%" [attr.stop-color]="theme.isDay() ? '#e2e8f0' : '#0f172a'" />
                    <stop offset="100%" [attr.stop-color]="theme.isDay() ? '#dbeafe' : '#172554'" [attr.stop-opacity]="theme.isDay() ? 0.9 : 0.7" />
                  </linearGradient>
                  <linearGradient id="snowCap" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" [attr.stop-color]="theme.isDay() ? '#0284c7' : '#f8fafc'" [attr.stop-opacity]="theme.isDay() ? 0.45 : 0.92" />
                    <stop offset="100%" stop-color="#38bdf8" stop-opacity="0.25" />
                  </linearGradient>
                </defs>

                <!-- Black Sea basin along Western Georgia -->
                <path
                  d="M0,55 L84,59 L104,67 L113,83 L140,93 L168,102 L190,114 L210,130 L218,162 L228,188 L229,212 L225,242 L217,255 L210,350 L0,350 Z"
                  fill="url(#blackSeaGrad)" />

                <!-- Geographical Georgia Territory Silhouette (Abkhazia NW -> Greater Caucasus Crest -> Kakheti SE -> Javakheti -> Adjara/Batumi Coast) -->
                <path
                  d="M84,59 L114,42 L155,49 L192,66 L239,70 L282,72 L328,82 L368,100 L408,122 L444,134 L458,120 L482,121 L495,134 L528,130 L548,142 L582,145 L602,175 L626,216 L664,274 L652,302 L604,292 L552,272 L523,278 L468,287 L409,298 L361,286 L321,260 L268,266 L217,255 L225,242 L229,212 L228,188 L218,162 L210,130 L190,114 L168,102 L140,93 L113,83 L104,67 Z"
                  fill="url(#caucasusRidge)"
                  [attr.stroke]="theme.isDay() ? '#0284c7' : '#38bdf8'"
                  [attr.stroke-opacity]="theme.isDay() ? 0.7 : 0.45"
                  stroke-width="2"
                  stroke-linejoin="round" />

                <!-- Greater Caucasus & Lesser Caucasus Mountain Ridges + Snow Peaks -->
                <path d="M135,62 Q290,78 465,132 T592,162" fill="none" [attr.stroke]="theme.isDay() ? '#0284c7' : '#38bdf8'" stroke-opacity="0.25" stroke-width="1.6" stroke-dasharray="3 4" />
                <path d="M250,248 Q355,222 462,258" fill="none" [attr.stroke]="theme.isDay() ? '#0284c7' : '#38bdf8'" stroke-opacity="0.18" stroke-width="1.4" stroke-dasharray="3 4" />
                <!-- Mt Shkhara (5.193m) & Mt Kazbek (5.054m) -->
                <polygon points="351,78 336,102 366,102" fill="url(#snowCap)" opacity="0.45" />
                <polygon points="473,108 456,133 490,133" fill="url(#snowCap)" opacity="0.5" />

                <!-- Cable line + animated SVG Gondola Cabin above Greater Caucasus -->
                <g transform="translate(55, 20)">
                  <line x1="420" y1="125" x2="545" y2="90" [attr.stroke]="theme.isDay() ? '#0284c7' : '#38bdf8'" stroke-width="1.3" stroke-dasharray="4 3" opacity="0.7" />
                  <g class="animate-gondola">
                    <line x1="422" y1="124" x2="422" y2="132" [attr.stroke]="theme.isDay() ? '#0369a1' : '#bae6fd'" stroke-width="1.5" />
                    <rect x="414" y="132" width="16" height="10" rx="2.5" fill="#0ea5e9" stroke="#f8fafc" stroke-width="1.2" />
                    <rect x="416" y="134" width="5" height="4" rx="0.8" fill="#e0f2fe" />
                    <rect x="423" y="134" width="5" height="4" rx="0.8" fill="#e0f2fe" />
                  </g>
                </g>

                <!-- Black Sea & Key Geographical Reference Cities -->
                <text x="112" y="202" text-anchor="middle" [attr.fill]="theme.isDay() ? '#0369a1' : '#38bdf8'" font-size="11" font-family="monospace" font-weight="bold" letter-spacing="1.5" opacity="0.85">MAR NEGRO</text>

                <circle cx="225" cy="242" r="3" [attr.fill]="theme.isDay() ? '#475569' : '#64748b'" />
                <text x="216" y="245" text-anchor="end" [attr.fill]="theme.isDay() ? '#334155' : '#94a3b8'" font-size="9.5" font-weight="bold">Batumi</text>

                <circle cx="316" cy="176" r="3" [attr.fill]="theme.isDay() ? '#475569' : '#64748b'" />
                <text x="324" y="179" [attr.fill]="theme.isDay() ? '#334155' : '#94a3b8'" font-size="9.5" font-weight="bold">Kutaisi</text>

                <circle cx="499" cy="234" r="4" [attr.fill]="theme.isDay() ? '#0284c7' : '#e2e8f0'" [attr.stroke]="theme.isDay() ? '#ffffff' : '#0284c7'" stroke-width="1.5" />
                <text x="508" y="238" [attr.fill]="theme.isDay() ? '#0f172a' : '#cbd5e1'" font-size="10.5" font-weight="bold">Tiflis (Capital)</text>

                <!-- Interactive Resort Nodes -->
                <g
                  *ngFor="let r of resorts"
                  [routerLink]="['/estacion', r.slug]"
                  class="cursor-pointer group">
                  <circle
                    [attr.cx]="r.coordinates.svgX"
                    [attr.cy]="r.coordinates.svgY"
                    r="12"
                    fill="#38bdf8"
                    opacity="0.22"
                    class="animate-radar" />
                  <circle
                    [attr.cx]="r.coordinates.svgX"
                    [attr.cy]="r.coordinates.svgY"
                    r="6.5"
                    fill="#0ea5e9"
                    stroke="#f8fafc"
                    stroke-width="2" />

                  <line
                    [attr.x1]="r.coordinates.svgX"
                    [attr.y1]="r.coordinates.svgY"
                    [attr.x2]="r.coordinates.svgX + mapLabelOffset(r.slug).dx + 54"
                    [attr.y2]="r.coordinates.svgY + mapLabelOffset(r.slug).dy + 18"
                    [attr.stroke]="theme.isDay() ? '#0284c7' : '#38bdf8'"
                    stroke-opacity="0.55"
                    stroke-width="1" />

                  <g [attr.transform]="'translate(' + (r.coordinates.svgX + mapLabelOffset(r.slug).dx) + ',' + (r.coordinates.svgY + mapLabelOffset(r.slug).dy) + ')'">
                    <rect
                      width="108"
                      height="36"
                      rx="7"
                      [attr.fill]="theme.isDay() ? '#ffffff' : '#020617'"
                      fill-opacity="0.95"
                      [attr.stroke]="theme.isDay() ? '#0284c7' : '#38bdf8'"
                      [attr.stroke-opacity]="theme.isDay() ? 0.45 : 0.6"
                      stroke-width="1" />
                    <text x="8" y="14" [attr.fill]="theme.isDay() ? '#0f172a' : '#ffffff'" font-size="10.5" font-weight="800">{{ r.name }}</text>
                    <text x="8" y="28" [attr.fill]="theme.isDay() ? '#0369a1' : '#7dd3fc'" font-size="9.5" font-family="monospace">
                      {{ weather.weatherByResort()[r.slug].currentTempBaseC }}°C · {{ weather.weatherByResort()[r.slug].currentSnowTopCm }}cm
                    </text>
                  </g>
                </g>
              </svg>
            </div>
          </div>
        </div>
      </section>

      <!-- BANNER DESTACADO: COMUNIDAD SKI TINDER & QUEDADAS -->
      <section class="rounded-3xl border border-pink-500/35 bg-gradient-to-r from-slate-900 via-rose-950/35 to-slate-900 p-5 sm:p-6 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div class="space-y-1.5 max-w-3xl">
          <div class="flex flex-wrap items-center gap-2">
            <span class="badge badge-sm bg-gradient-to-r from-pink-500 to-rose-500 text-white border-0 font-extrabold">
              💘 NUEVO · RED SOCIAL DE ESQUIADORES
            </span>
            <span class="badge badge-xs badge-info font-mono">Acceso con Google</span>
          </div>
          <h2 class="text-lg sm:text-2xl font-black text-white">
            Comunidad Ski Tinder: Conoce Gente, Puntos de Encuentro y Esquiadas en Grupo
          </h2>
          <p class="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Crea tu perfil con fotos y vídeos, publica en el calendario qué día/hora y en qué punto exacto estarás en pistas, organiza anuncios grupales, haz Swipe Right sin esperar Match y chatea 1 a 1 o en grupo.
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-2.5 shrink-0">
          <a
            routerLink="/comunidad"
            class="btn btn-md bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-400 hover:to-rose-400 text-white border-0 font-black shadow-lg shadow-pink-500/25 whitespace-nowrap">
            💘 Entrar a Comunidad
          </a>
        </div>
      </section>

      <!-- 2. KPI CARDS CON PROVENANCE TOOLTIP (Real vs Deducido vs Inventado) -->
      <section class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
        <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-2">
          <div class="flex items-start justify-between gap-2">
            <span class="text-[11px] font-black uppercase tracking-wider text-sky-400 min-w-0 leading-tight">
              Km Esquiables Hoy
            </span>
            <span class="badge badge-info badge-xs font-mono shrink-0 whitespace-nowrap">
              {{ totalOpenKm() | number:'1.1-1' }} km
            </span>
          </div>
          <div class="text-2xl font-black text-white tabular-nums flex items-center gap-2">
            <span>{{ totalOfficialKm }} km</span>
            <app-data-origin-info
              originType="real"
              [showTag]="true"
              title="Kilómetros Oficiales Catálogo MTA"
              source="Suma directa de las 80 pistas extraídas del referenceCatalog oficial en mta.ski."
              formula="Gudauri (56,45) + Bakuriani (27,68) + Tetnuldi (10,56) + Hatsvali (9,57) + Goderdzi (7,22) = 111,48 km"
              caveat="Incluye además ~157 km totales considerando sectores freeride/enlaces comerciales.">
            </app-data-origin-info>
          </div>
          <p class="text-[11px] text-slate-400">
            {{ totalCommercialKm }} km con dominio freeride y enlaces
          </p>
        </div>

        <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-2">
          <div class="flex items-start justify-between gap-2">
            <span class="text-[11px] font-black uppercase tracking-wider text-emerald-400 min-w-0 leading-tight">
              Pistas &amp; Remontes MTA
            </span>
            <span class="badge badge-success badge-xs font-mono shrink-0 whitespace-nowrap">
              Catálogo Oficial
            </span>
          </div>
          <div class="text-2xl font-black text-white tabular-nums flex items-center gap-2">
            <span>{{ meta.totalOfficialTrails }} / {{ meta.totalOfficialLifts }}</span>
            <app-data-origin-info
              originType="real"
              [showTag]="true"
              title="Inventario Oficial de Pistas y Remontes"
              source="Extraído directamente mediante scraping de mta.ski/en/resorts/* (referenceCatalog)."
              formula="80 pistas balizadas + 45 remontes mecánicos entre las 5 estaciones.">
            </app-data-origin-info>
          </div>
          <p class="text-[11px] text-slate-400">
            80 pistas oficiales · 45 remontes operativos en inventario
          </p>
        </div>

        <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-2">
          <div class="flex items-start justify-between gap-2">
            <span class="text-[11px] font-black uppercase tracking-wider text-cyan-300 min-w-0 leading-tight">
              Mayor Espesor Cima (Hoy)
            </span>
            <span class="badge badge-info badge-xs font-mono shrink-0 whitespace-nowrap">
              {{ deepestSnowResort().name }}
            </span>
          </div>
          <div class="text-2xl font-black text-white tabular-nums flex items-center gap-2">
            <span>{{ deepestSnowResort().topCm }} cm</span>
            <app-data-origin-info
              originType="real"
              [showTag]="true"
              title="Espesor Real Medido (Open-Meteo)"
              source="Consulta directa diaria a Open-Meteo (parámetro snow_depth) en la cota máxima y cota base exactas de cada estación."
              [formula]="'Base: ' + deepestSnowResort().baseCm + ' cm · Cima (' + deepestSnowResort().elevation + ' m): ' + deepestSnowResort().topCm + ' cm'">
            </app-data-origin-info>
          </div>
          <p class="text-[11px] text-slate-400">
            Base {{ deepestSnowResort().baseCm }} cm · Cima {{ deepestSnowResort().topCm }} cm ({{ deepestSnowResort().elevation }} m)
          </p>
        </div>

        <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-2">
          <div class="flex items-start justify-between gap-2">
            <span class="text-[11px] font-black uppercase tracking-wider text-indigo-300 min-w-0 leading-tight">
              Cota Más Fría (Vivo)
            </span>
            <span class="badge badge-primary badge-xs font-mono shrink-0 whitespace-nowrap">
              Open-Meteo API
            </span>
          </div>
          <div class="text-2xl font-black text-white tabular-nums flex items-center gap-2">
            <span>{{ coldestSummit().temp }} °C</span>
            <app-data-origin-info
              originType="real"
              [showTag]="true"
              title="Temperatura en Cima en Tiempo Real"
              source="API pública en directo Open-Meteo para las coordenadas exactas de las 5 estaciones."
              formula="Temperatura base medida + gradiente térmico vertical (-0.65 °C / 100 m hasta cota máxima).">
            </app-data-origin-info>
          </div>
          <p class="text-[11px] text-slate-400">
            {{ coldestSummit().name }} ({{ coldestSummit().elevation }} m)
          </p>
        </div>

        <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-2">
          <div class="flex items-start justify-between gap-2">
            <span class="text-[11px] font-black uppercase tracking-wider text-amber-300 min-w-0 leading-tight">
              Forfait Desde (1 Día)
            </span>
            <span class="badge badge-warning badge-xs font-mono shrink-0 whitespace-nowrap">
              Tarifas 2026
            </span>
          </div>
          <div class="text-2xl font-black text-white tabular-nums flex items-center gap-2">
            <span>70 GEL</span>
            <app-data-origin-info
              originType="real"
              [showTag]="true"
              title="Tarifa Oficial MTA 1 Día Adulto"
              source="Tarifas oficiales Mountain Trails Agency (mta.ski / tkt.ge) temporada 2026-27."
              formula="70 GEL × 0,34 ≈ 23,80 € (50 GEL para residentes georgianos).">
            </app-data-origin-info>
          </div>
          <p class="text-[11px] text-slate-400">
            ≈ {{ (70 * gelRate) | number:'1.1-1' }} € en Goderdzi (Season MultiSki: 1.000 GEL)
          </p>
        </div>
      </section>

      <!-- 3. RANKINGS RÁPIDOS ESTILO INFONIEVE.ES -->
      <section class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div class="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div class="flex items-center justify-between gap-2 mb-3">
            <span class="text-xs font-extrabold uppercase tracking-wider text-sky-300 min-w-0 leading-tight">
              Top Espesores (cm)
            </span>
            <span class="badge badge-xs badge-info font-mono shrink-0 whitespace-nowrap">Ranking Nieve</span>
          </div>
          <div class="space-y-2">
            <a
              *ngFor="let r of topSnowResorts(); let i = index"
              [routerLink]="['/estacion', r.slug]"
              class="flex items-center justify-between gap-2 text-xs hover:bg-slate-800/70 px-2 py-1 rounded-lg transition-colors">
              <span class="font-semibold text-slate-200">{{ i + 1 }}. {{ r.name }}</span>
              <span class="font-mono font-bold text-sky-300 shrink-0 whitespace-nowrap">
                {{ weather.weatherByResort()[r.slug].currentSnowBaseCm }}/{{ weather.weatherByResort()[r.slug].currentSnowTopCm }} cm
              </span>
            </a>
          </div>
        </div>

        <div class="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div class="flex items-center justify-between gap-2 mb-3">
            <span class="text-xs font-extrabold uppercase tracking-wider text-emerald-300 min-w-0 leading-tight">
              Top Km Esquiables
            </span>
            <span class="badge badge-xs badge-success font-mono shrink-0 whitespace-nowrap">Dominio</span>
          </div>
          <div class="space-y-2">
            <a
              *ngFor="let r of topKmResorts(); let i = index"
              [routerLink]="['/estacion', r.slug]"
              class="flex items-center justify-between gap-2 text-xs hover:bg-slate-800/70 px-2 py-1 rounded-lg transition-colors">
              <span class="font-semibold text-slate-200">{{ i + 1 }}. {{ r.name }}</span>
              <span class="font-mono font-bold text-emerald-300 shrink-0 whitespace-nowrap">{{ r.officialCatalogKm }} km</span>
            </a>
          </div>
        </div>

        <div class="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div class="flex items-center justify-between gap-2 mb-3">
            <span class="text-xs font-extrabold uppercase tracking-wider text-purple-300 min-w-0 leading-tight">
              Mayor Desnivel Vertical
            </span>
            <span class="badge badge-xs badge-secondary font-mono shrink-0 whitespace-nowrap">Altitud</span>
          </div>
          <div class="space-y-2">
            <a
              *ngFor="let r of topVerticalResorts(); let i = index"
              [routerLink]="['/estacion', r.slug]"
              class="flex items-center justify-between gap-2 text-xs hover:bg-slate-800/70 px-2 py-1 rounded-lg transition-colors">
              <span class="font-semibold text-slate-200">{{ i + 1 }}. {{ r.name }}</span>
              <span class="font-mono font-bold text-purple-300 shrink-0 whitespace-nowrap">{{ r.verticalDropM }} m</span>
            </a>
          </div>
        </div>

        <div class="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div class="flex items-center justify-between gap-2 mb-3">
            <span class="text-xs font-extrabold uppercase tracking-wider text-amber-300 min-w-0 leading-tight">
              Forfait Más Económico
            </span>
            <span class="badge badge-xs badge-warning font-mono shrink-0 whitespace-nowrap">Precio 1 Día</span>
          </div>
          <div class="space-y-2">
            <a
              *ngFor="let r of cheapestPassResorts(); let i = index"
              [routerLink]="['/estacion', r.slug]"
              class="flex items-center justify-between gap-2 text-xs hover:bg-slate-800/70 px-2 py-1 rounded-lg transition-colors">
              <span class="font-semibold text-slate-200">{{ i + 1 }}. {{ r.name }}</span>
              <span class="font-mono font-bold text-amber-300 shrink-0 whitespace-nowrap">
                {{ r.skipassTiers[0].foreignerGel }} GEL
              </span>
            </a>
          </div>
        </div>
      </section>

      <!-- 4. TABLA GENERAL DEL PARTE DE NIEVE DE GEORGIA (CON FILTRO Y ORDENACIÓN) -->
      <section class="rounded-2xl border border-slate-800 bg-slate-900/85 overflow-hidden shadow-xl">
        <div class="p-4 sm:p-5 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 class="text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
              <span>📋</span>
              <span>Parte de Nieve Oficial · Estaciones de Georgia</span>
              <app-data-origin-info
                originType="deducido"
                [showTag]="true"
                title="Tabla Consolidada InfoSnow"
                source="Pistas, remontes y longitudes reales de mta.ski; meteorología en vivo de Open-Meteo; espesores referenciados por estación."
                caveat="Haz clic en cualquier cabecera de columna para ordenar o usa el buscador para filtrar.">
              </app-data-origin-info>
            </h2>
            <p class="text-xs text-slate-400 mt-0.5">
              Haz clic en cualquier estación para ver su mapa oficial, clima hora a hora, vídeos de cada pista, escuelas y servicios.
            </p>
          </div>

          <div class="w-full sm:w-72">
            <input
              type="text"
              [ngModel]="tableFilter()"
              (ngModelChange)="tableFilter.set($event)"
              placeholder="Filtrar..."
              class="input input-sm input-bordered w-full bg-slate-950 border-slate-700 text-white placeholder:text-slate-500" />
          </div>
        </div>

        <div class="overflow-x-auto">
          <table class="table table-sm w-full">
            <thead>
              <tr class="bg-slate-950/90 text-slate-300 text-[11px] uppercase tracking-wider border-b border-slate-800">
                <th (click)="onSort('statusLabel')" class="cursor-pointer hover:text-sky-300 select-none whitespace-nowrap">
                  Estado {{ indicator('statusLabel') }}
                </th>
                <th (click)="onSort('name')" class="cursor-pointer hover:text-sky-300 select-none whitespace-nowrap">
                  Estación {{ indicator('name') }}
                </th>
                <th (click)="onSort('openKmToday')" class="cursor-pointer hover:text-sky-300 select-none whitespace-nowrap">
                  Km Esquiables {{ indicator('openKmToday') }}
                </th>
                <th (click)="onSort('trailsOpenCount')" class="cursor-pointer hover:text-sky-300 select-none whitespace-nowrap">
                  Pistas (V/A/R/N) {{ indicator('trailsOpenCount') }}
                </th>
                <th (click)="onSort('liftsOpenCount')" class="cursor-pointer hover:text-sky-300 select-none whitespace-nowrap">
                  Remontes {{ indicator('liftsOpenCount') }}
                </th>
                <th (click)="onSort('snowTopCm')" class="cursor-pointer hover:text-sky-300 select-none whitespace-nowrap">
                  Espesor (cm) {{ indicator('snowTopCm') }}
                </th>
                <th (click)="onSort('tempBaseC')" class="cursor-pointer hover:text-sky-300 select-none whitespace-nowrap">
                  Meteo Hoy {{ indicator('tempBaseC') }}
                </th>
                <th (click)="onSort('dayPassForeignGel')" class="cursor-pointer hover:text-sky-300 select-none whitespace-nowrap">
                  Forfait 1D {{ indicator('dayPassForeignGel') }}
                </th>
                <th class="whitespace-nowrap">Acción</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800/70">
              <tr
                *ngFor="let row of displayedRows()"
                class="hover:bg-slate-800/45 transition-colors">
                <td class="whitespace-nowrap">
                  <span
                    class="badge badge-xs font-mono font-bold whitespace-nowrap"
                    [ngClass]="row.statusLabel === 'ABIERTA' ? 'badge-success' : 'badge-warning'">
                    ● {{ row.statusLabel }}
                  </span>
                </td>
                <td class="whitespace-nowrap">
                  <a [routerLink]="['/estacion', row.slug]" class="font-extrabold text-white hover:text-sky-300 block">
                    {{ row.name }}
                  </a>
                  <span class="text-[10px] text-slate-400">{{ row.region }}</span>
                </td>
                <td class="whitespace-nowrap">
                  <div class="font-mono text-xs font-bold text-emerald-300">
                    {{ row.openKmToday }} / {{ row.officialCatalogKm }} km
                  </div>
                  <div class="text-[10px] text-slate-400">
                    ({{ row.commercialSkiableKm }} km c/ freeride)
                  </div>
                </td>
                <td class="whitespace-nowrap">
                  <div class="font-mono text-xs font-bold text-white mb-1">
                    {{ row.trailsOpenCount }}/{{ row.trailsTotalCount }}
                  </div>
                  <div class="flex items-center gap-1">
                    <span class="badge badge-xs bg-emerald-500/20 text-emerald-300 border-emerald-500/40 whitespace-nowrap">{{ row.greenCount }}V</span>
                    <span class="badge badge-xs bg-sky-500/20 text-sky-300 border-sky-500/40 whitespace-nowrap">{{ row.blueCount }}A</span>
                    <span class="badge badge-xs bg-rose-500/20 text-rose-300 border-rose-500/40 whitespace-nowrap">{{ row.redCount }}R</span>
                    <span class="badge badge-xs bg-slate-700 text-slate-200 border-slate-500 whitespace-nowrap">{{ row.blackCount }}N</span>
                  </div>
                </td>
                <td class="whitespace-nowrap font-mono text-xs text-slate-200">
                  {{ row.liftsOpenCount }} / {{ row.liftsTotalCount }}
                </td>
                <td class="whitespace-nowrap">
                  <div class="font-mono text-xs font-bold text-sky-300">
                    {{ row.snowBaseCm }}–{{ row.snowTopCm }} cm
                  </div>
                  <span class="badge badge-xs badge-outline border-sky-500/40 text-sky-200 whitespace-nowrap mt-0.5">
                    {{ row.snowQuality }}
                  </span>
                </td>
                <td class="whitespace-nowrap">
                  <div class="flex items-center gap-1.5 text-xs font-bold text-white">
                    <span>{{ row.weatherIcon }}</span>
                    <span class="font-mono">{{ row.tempBaseC }}° / {{ row.tempTopC }}°C</span>
                  </div>
                  <div class="text-[10px] text-slate-400 font-mono">
                    💧 {{ row.humidityPct }}% · 💨 {{ row.windKmh }} km/h
                  </div>
                </td>
                <td class="whitespace-nowrap">
                  <div class="font-mono text-xs font-extrabold text-amber-300">
                    {{ row.dayPassForeignGel }} GEL
                  </div>
                  <div class="text-[10px] text-slate-400 font-mono">
                    (≈ {{ (row.dayPassForeignGel * gelRate) | number:'1.1-1' }} €)
                  </div>
                </td>
                <td class="whitespace-nowrap">
                  <a
                    [routerLink]="['/estacion', row.slug]"
                    class="btn btn-xs btn-info text-slate-950 font-bold whitespace-nowrap">
                    Abrir ficha →
                  </a>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- 5. GRÁFICAS COMPARATIVAS DE COLUMNAS (CHART.JS) -->
      <section class="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 sm:p-5 space-y-3">
          <div class="flex items-start justify-between gap-2">
            <div>
              <h3 class="text-sm sm:text-base font-extrabold text-white">
                Pistas por Dificultad (Catálogo Oficial MTA)
              </h3>
              <p class="text-[11px] text-slate-400">Distribución de pistas verdes, azules, rojas y negras</p>
            </div>
            <app-data-origin-info
              originType="real"
              [showTag]="true"
              title="Gráfico de Dificultad Oficial"
              source="Conteo exacto de las 80 pistas extraídas de referenceCatalog en mta.ski.">
            </app-data-origin-info>
          </div>
          <div class="h-64 w-full">
            <canvas
              baseChart
              type="bar"
              [data]="difficultyChartData()"
              [options]="stackedBarOptions">
            </canvas>
          </div>
        </div>

        <div class="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 sm:p-5 space-y-3">
          <div class="flex items-start justify-between gap-2">
            <div>
              <h3 class="text-sm sm:text-base font-extrabold text-white">
                Comparativa de Espesores (cm) y Desnivel Vertical
              </h3>
              <p class="text-[11px] text-slate-400">Nieve en base vs. cima y metros esquiables de desnivel</p>
            </div>
            <app-data-origin-info
              originType="real"
              [showTag]="true"
              title="Espesores Reales y Desnivel"
              source="Desnivel oficial MTA; espesores reales en cota base y cima medidos hoy por Open-Meteo (snow_depth).">
            </app-data-origin-info>
          </div>
          <div class="h-64 w-full">
            <canvas
              baseChart
              type="bar"
              [data]="snowDepthChartData()"
              [options]="groupedBarOptions">
            </canvas>
          </div>
        </div>
      </section>
    </div>
  `,
})
export class HomeComponent {
  public readonly weather = inject(WeatherService);
  public readonly theme = inject(ThemeService);
  public readonly resorts: ResortProfile[] = GEORGIA_RESORTS;
  public readonly meta = MTA_SCRAPED_META;
  public readonly gelRate = GEL_TO_EUR_RATE;

  public readonly totalOfficialKm = MTA_SCRAPED_META.totalOfficialCatalogKm;
  public readonly totalCommercialKm = MTA_SCRAPED_META.totalCommercialKm;

  public tableFilter = signal<string>('');
  public sortState = signal<SortState>({ column: 'officialCatalogKm', direction: 'desc' });

  public readonly totalOpenKm = computed(() =>
    Math.round(this.resorts.reduce((s, r) => s + r.openKmToday, 0) * 10) / 10
  );

  public readonly coldestSummit = computed(() => {
    const wMap = this.weather.weatherByResort();
    let best = { name: 'Gudauri', temp: wMap.gudauri.currentTempTopC, elevation: 3279 };
    for (const r of this.resorts) {
      const t = wMap[r.slug].currentTempTopC;
      if (t < best.temp) {
        best = { name: r.name, temp: t, elevation: r.maxElevationM };
      }
    }
    return best;
  });

  public readonly deepestSnowResort = computed(() => {
    const wMap = this.weather.weatherByResort();
    let best = { name: 'Tetnuldi', baseCm: wMap.tetnuldi.currentSnowBaseCm, topCm: wMap.tetnuldi.currentSnowTopCm, elevation: 3168 };
    for (const r of this.resorts) {
      const w = wMap[r.slug];
      if (w.currentSnowTopCm > best.topCm) {
        best = { name: r.name, baseCm: w.currentSnowBaseCm, topCm: w.currentSnowTopCm, elevation: r.maxElevationM };
      }
    }
    return best;
  });

  public readonly topSnowResorts = computed(() => {
    const wMap = this.weather.weatherByResort();
    return [...this.resorts].sort((a, b) => wMap[b.slug].currentSnowTopCm - wMap[a.slug].currentSnowTopCm);
  });
  public readonly topKmResorts = computed(() =>
    [...this.resorts].sort((a, b) => b.officialCatalogKm - a.officialCatalogKm)
  );
  public readonly topVerticalResorts = computed(() =>
    [...this.resorts].sort((a, b) => b.verticalDropM - a.verticalDropM)
  );
  public readonly cheapestPassResorts = computed(() =>
    [...this.resorts].sort(
      (a, b) => a.skipassTiers[0].foreignerGel - b.skipassTiers[0].foreignerGel
    )
  );

  public readonly allRows = computed<SnowReportRow[]>(() => {
    const wMap = this.weather.weatherByResort();
    return this.resorts.map((r) => {
      const w = wMap[r.slug];
      const greenCount = r.trails.filter((t) => t.difficulty === 'green').length;
      const blueCount = r.trails.filter((t) => t.difficulty === 'blue').length;
      const redCount = r.trails.filter((t) => t.difficulty === 'red' || t.difficulty === 'mixed').length;
      const blackCount = r.trails.filter((t) => t.difficulty === 'black').length;
      const trailsOpen = r.trails.filter((t) => t.status === 'ABIERTA').length;

      return {
        slug: r.slug,
        name: r.name,
        region: r.region,
        statusLabel: trailsOpen > 0 ? 'ABIERTA' : 'PRE-APERTURA MTA',
        openKmToday: r.openKmToday,
        officialCatalogKm: r.officialCatalogKm,
        commercialSkiableKm: r.commercialSkiableKm,
        trailsOpenCount: trailsOpen,
        trailsTotalCount: r.trails.length,
        liftsOpenCount: r.lifts.filter((l) => l.status === 'ABIERTO').length,
        liftsTotalCount: r.lifts.length,
        greenCount,
        blueCount,
        redCount,
        blackCount,
        snowBaseCm: w.currentSnowBaseCm,
        snowTopCm: w.currentSnowTopCm,
        snowQuality: w.currentSnowTopCm > 50 ? 'Polvo / Natural' : 'Nieve temprana',
        tempBaseC: w.currentTempBaseC,
        tempTopC: w.currentTempTopC,
        humidityPct: w.currentHumidityPct,
        windKmh: w.currentWindKmh,
        weatherIcon: w.currentConditionIcon,
        weatherLabel: w.currentConditionLabel,
        dayPassForeignGel: r.skipassTiers[0].foreignerGel,
        dayPassLocalGel: r.skipassTiers[0].residentGel,
        verticalDropM: r.verticalDropM,
      };
    });
  });

  public readonly displayedRows = computed(() =>
    sortAndFilterRows(this.allRows(), this.tableFilter(), this.sortState())
  );

  public onSort(col: string): void {
    this.sortState.set(toggleSortState(this.sortState(), col));
  }

  public indicator(col: string): string {
    return sortIndicator(this.sortState(), col);
  }

  public readonly difficultyChartData = computed<ChartData<'bar'>>(() => ({
    labels: this.resorts.map((r) => r.name),
    datasets: [
      {
        label: 'Verdes',
        data: this.resorts.map((r) => r.trails.filter((t) => t.difficulty === 'green').length),
        backgroundColor: '#22c55e',
        borderRadius: 4,
      },
      {
        label: 'Azules',
        data: this.resorts.map((r) => r.trails.filter((t) => t.difficulty === 'blue').length),
        backgroundColor: '#38bdf8',
        borderRadius: 4,
      },
      {
        label: 'Rojas / Mixtas',
        data: this.resorts.map(
          (r) => r.trails.filter((t) => t.difficulty === 'red' || t.difficulty === 'mixed').length
        ),
        backgroundColor: '#f43f5e',
        borderRadius: 4,
      },
      {
        label: 'Negras',
        data: this.resorts.map((r) => r.trails.filter((t) => t.difficulty === 'black').length),
        backgroundColor: '#94a3b8',
        borderRadius: 4,
      },
    ],
  }));

  public readonly snowDepthChartData = computed<ChartData<'bar'>>(() => {
    const wMap = this.weather.weatherByResort();
    return {
      labels: this.resorts.map((r) => r.name),
      datasets: [
        {
          label: 'Espesor Base Real (cm)',
          data: this.resorts.map((r) => wMap[r.slug].currentSnowBaseCm),
          backgroundColor: '#0ea5e9',
          borderRadius: 6,
        },
        {
          label: 'Espesor Cima Real (cm)',
          data: this.resorts.map((r) => wMap[r.slug].currentSnowTopCm),
          backgroundColor: '#e0f2fe',
          borderRadius: 6,
        },
      ],
    };
  });

  public readonly stackedBarOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { labels: { color: '#cbd5e1', font: { size: 11 } } },
    },
    scales: {
      x: { stacked: true, ticks: { color: '#94a3b8' }, grid: { color: 'rgba(51,65,85,0.3)' } },
      y: { stacked: true, ticks: { color: '#94a3b8' }, grid: { color: 'rgba(51,65,85,0.3)' } },
    },
  };

  public readonly groupedBarOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { labels: { color: '#cbd5e1', font: { size: 11 } } },
    },
    scales: {
      x: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(51,65,85,0.3)' } },
      y: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(51,65,85,0.3)' } },
    },
  };

  public mapLabelOffset(slug: ResortSlug): { dx: number; dy: number } {
    switch (slug) {
      case 'hatsvali':
        return { dx: -124, dy: -10 };
      case 'tetnuldi':
        return { dx: 16, dy: -42 };
      case 'gudauri':
        return { dx: 16, dy: -12 };
      case 'goderdzi':
        return { dx: -126, dy: 10 };
      case 'bakuriani':
      default:
        return { dx: -54, dy: 18 };
    }
  }
}
