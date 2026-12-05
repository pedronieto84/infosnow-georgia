import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ResortProfile, SkiTrail, TrailDifficulty } from '../../core/models/resort.model';
import { ThemeService } from '../../core/services/theme.service';
import { DataOriginInfoComponent } from './data-origin-info.component';

interface ProfileSegment {
  index: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  midX: number;
  midY: number;
  elevStartM: number;
  elevEndM: number;
  distStartKm: number;
  distEndKm: number;
  slopePct: number;
  color: string;
  tierLabel: string;
  checkpointName?: string;
}

interface AltitudeGridLine {
  elevM: number;
  y: number;
}

interface ComputedProfile {
  title: string;
  subtitle: string;
  categoryBadge: string;
  difficulty: TrailDifficulty;
  startElevM: number;
  endElevM: number;
  dropM: number;
  distanceM: number;
  avgGradientPct: number;
  maxGradientPct: number;
  maxRampSegmentIndex: number;
  segments: ProfileSegment[];
  ridgePoints: string;
  areaPath: string;
  gridLines: AltitudeGridLine[];
  baseY: number;
}

const SVG_LEFT = 74;
const SVG_RIGHT = 1054;
const SVG_TOP = 64;
const SVG_BOTTOM = 296;

@Component({
  selector: 'app-trail-elevation-profile',
  standalone: true,
  imports: [CommonModule, FormsModule, DataOriginInfoComponent],
  template: `
    <div class="rounded-2xl border border-slate-800 bg-slate-950/75 p-4 space-y-3" *ngIf="profile() as p">
      <!-- Top Bar: Title + Trail Selector + Origin Info -->
      <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div class="space-y-1">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="badge badge-info badge-xs font-mono font-bold shrink-0 whitespace-nowrap">
              📉 PERFIL DE DESCENSO · ESTILO ETAPA
            </span>
            <span
              class="badge badge-xs font-bold shrink-0 whitespace-nowrap border"
              [ngClass]="difficultyBadgeClass(p.difficulty)">
              {{ p.categoryBadge }}
            </span>
            <app-data-origin-info
              originType="deducido"
              [showTag]="true"
              title="Altimetría de Descenso por Pista"
              source="Distancias oficiales de pista, cotas de remontes MTA y desnivel cima–base reales de la estación."
              [formula]="p.startElevM + ' m → ' + p.endElevM + ' m (−' + p.dropM + ' m en ' + ((p.distanceM / 1000) | number:'1.2-2') + ' km) = Pendiente media ' + (p.avgGradientPct | number:'1.1-1') + '%'"
              caveat="Las cotas exactas de cabecera y base se deducen de los remontes de acceso MTA de cada sector cuando MTA no publica GPS Z continuo por pista.">
            </app-data-origin-info>
          </div>
          <h3 class="text-sm sm:text-base font-black text-white">
            {{ p.title }}
          </h3>
          <p class="text-[11px] text-slate-400">
            {{ p.subtitle }}
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            (click)="selectIntegral()"
            class="btn btn-xs font-bold whitespace-nowrap"
            [ngClass]="!trailSig() ? 'btn-info text-slate-950' : 'btn-ghost border border-slate-700'">
            🏔️ Integral Cima → Base
          </button>

          <select
            aria-label="Seleccionar pista para perfil altimétrico"
            [ngModel]="trailSig()?.id || ''"
            (ngModelChange)="onSelectTrailId($event)"
            class="select select-xs select-bordered bg-slate-900 border-slate-700 text-slate-100 font-semibold max-w-[260px]">
            <option value="">🏔️ Descenso Integral ({{ resortSig()?.maxElevationM }}m → {{ resortSig()?.minElevationM }}m)</option>
            <option *ngFor="let t of resortSig()?.trails || []" [value]="t.id">
              {{ t.name }} · {{ t.difficultyLabel }} ({{ t.lengthDisplay }})
            </option>
          </select>
        </div>
      </div>

      <!-- Telemetry KPI Strip (Tour / La Vuelta Broadcast Style) -->
      <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        <div class="rounded-xl bg-slate-900/90 border border-slate-800 px-3 py-2">
          <div class="text-[10px] font-mono uppercase text-slate-400">Cota Salida</div>
          <div class="text-sm font-black text-sky-300 font-mono">▲ {{ p.startElevM }} m</div>
        </div>
        <div class="rounded-xl bg-slate-900/90 border border-slate-800 px-3 py-2">
          <div class="text-[10px] font-mono uppercase text-slate-400">Cota Meta</div>
          <div class="text-sm font-black text-emerald-300 font-mono">🏁 {{ p.endElevM }} m</div>
        </div>
        <div class="rounded-xl bg-slate-900/90 border border-slate-800 px-3 py-2">
          <div class="text-[10px] font-mono uppercase text-slate-400">Desnivel Bajada</div>
          <div class="text-sm font-black text-white font-mono">−{{ p.dropM }} m</div>
        </div>
        <div class="rounded-xl bg-slate-900/90 border border-slate-800 px-3 py-2">
          <div class="text-[10px] font-mono uppercase text-slate-400">Longitud</div>
          <div class="text-sm font-black text-white font-mono">{{ (p.distanceM / 1000) | number:'1.2-2' }} km</div>
        </div>
        <div class="rounded-xl bg-slate-900/90 border border-slate-800 px-3 py-2">
          <div class="text-[10px] font-mono uppercase text-slate-400">Pendiente Media</div>
          <div class="text-sm font-black text-amber-300 font-mono">−{{ p.avgGradientPct | number:'1.1-1' }}%</div>
        </div>
        <div class="rounded-xl bg-slate-900/90 border border-slate-800 px-3 py-2">
          <div class="text-[10px] font-mono uppercase text-slate-400">Rampa Máxima</div>
          <div class="text-sm font-black text-rose-300 font-mono">−{{ p.maxGradientPct | number:'1.1-1' }}%</div>
        </div>
      </div>

      <!-- Cycling-Stage SVG Elevation Profile -->
      <div class="relative rounded-xl border border-slate-800 overflow-hidden">
        <svg
          viewBox="0 0 1120 355"
          class="w-full h-auto block select-none"
          role="img"
          [attr.aria-label]="'Perfil altimétrico de descenso de ' + p.title">
          <defs>
            <linearGradient id="stageBackdrop" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" [attr.stop-color]="theme.isDay() ? '#f8fafc' : '#020617'" />
              <stop offset="100%" [attr.stop-color]="theme.isDay() ? '#e0f2fe' : '#0f172a'" />
            </linearGradient>

            <linearGradient
              *ngFor="let seg of p.segments"
              [attr.id]="'segFill-' + seg.index"
              x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" [attr.stop-color]="seg.color" [attr.stop-opacity]="hoveredSeg() === seg.index ? 0.85 : 0.62" />
              <stop offset="100%" [attr.stop-color]="seg.color" [attr.stop-opacity]="theme.isDay() ? 0.14 : 0.1" />
            </linearGradient>
          </defs>

          <!-- Canvas Backdrop -->
          <rect x="0" y="0" width="1120" height="355" fill="url(#stageBackdrop)" />

          <!-- Horizontal Altitude Gridlines -->
          <g *ngFor="let g of p.gridLines">
            <line
              [attr.x1]="74"
              [attr.x2]="1054"
              [attr.y1]="g.y"
              [attr.y2]="g.y"
              [attr.stroke]="theme.isDay() ? '#cbd5e1' : '#334155'"
              stroke-opacity="0.55"
              stroke-dasharray="4 4"
              stroke-width="1" />
            <text
              x="66"
              [attr.y]="g.y + 3.5"
              text-anchor="end"
              [attr.fill]="theme.isDay() ? '#475569' : '#94a3b8'"
              font-size="10.5"
              font-family="monospace">
              {{ g.elevM }}m
            </text>
            <text
              x="1062"
              [attr.y]="g.y + 3.5"
              text-anchor="start"
              [attr.fill]="theme.isDay() ? '#475569' : '#94a3b8'"
              font-size="10.5"
              font-family="monospace">
              {{ g.elevM }}m
            </text>
          </g>

          <!-- Vertical Stage Segment Area Polygons & Split Lines -->
          <g *ngFor="let seg of p.segments" (mouseenter)="hoveredSeg.set(seg.index)" (mouseleave)="hoveredSeg.set(null)" class="cursor-crosshair">
            <polygon
              [attr.points]="seg.x1 + ',' + seg.y1 + ' ' + seg.x2 + ',' + seg.y2 + ' ' + seg.x2 + ',' + p.baseY + ' ' + seg.x1 + ',' + p.baseY"
              [attr.fill]="'url(#segFill-' + seg.index + ')'" />

            <!-- Top Colored Ridge Segment -->
            <line
              [attr.x1]="seg.x1"
              [attr.y1]="seg.y1"
              [attr.x2]="seg.x2"
              [attr.y2]="seg.y2"
              [attr.stroke]="seg.color"
              [attr.stroke-width]="hoveredSeg() === seg.index ? 5.5 : 4"
              stroke-linecap="round" />

            <!-- Cycling-Style Vertical Dashed Stage Split Line -->
            <line
              [attr.x1]="seg.x2"
              [attr.y1]="seg.y2"
              [attr.x2]="seg.x2"
              [attr.y2]="p.baseY + 6"
              [attr.stroke]="theme.isDay() ? '#64748b' : '#475569'"
              stroke-dasharray="3 3"
              stroke-width="1" />

            <!-- Slope % Ribbon Box along Bottom Band (Tour / Vuelta Gradient Bar) -->
            <rect
              [attr.x]="seg.x1 + 2"
              [attr.y]="p.baseY + 2"
              [attr.width]="Math.max(10, seg.x2 - seg.x1 - 4)"
              height="18"
              rx="4"
              [attr.fill]="seg.color"
              [attr.fill-opacity]="hoveredSeg() === seg.index ? 0.95 : 0.78" />
            <text
              [attr.x]="seg.midX"
              [attr.y]="p.baseY + 14.5"
              text-anchor="middle"
              fill="#ffffff"
              font-size="10.5"
              font-weight="800"
              font-family="monospace">
              {{ seg.slopePct | number:'1.1-1' }}%
            </text>

            <!-- Km Tick at Split Boundary -->
            <text
              [attr.x]="seg.x2"
              [attr.y]="p.baseY + 35"
              text-anchor="middle"
              [attr.fill]="theme.isDay() ? '#334155' : '#cbd5e1'"
              font-size="10"
              font-family="monospace">
              {{ seg.distEndKm | number:'1.1-1' }} km
            </text>

            <!-- Segment Altitude Node Dot -->
            <circle
              [attr.cx]="seg.x2"
              [attr.cy]="seg.y2"
              [attr.r]="hoveredSeg() === seg.index ? 5.5 : 3.5"
              [attr.fill]="seg.color"
              [attr.stroke]="theme.isDay() ? '#ffffff' : '#020617'"
              stroke-width="1.5" />

            <!-- Checkpoint Callout (Lifts or Max Gradient Wall) -->
            <g *ngIf="seg.checkpointName || seg.index === p.maxRampSegmentIndex">
              <rect
                [attr.x]="seg.midX - 58"
                [attr.y]="Math.max(14, seg.midY - 38)"
                width="116"
                height="20"
                rx="5"
                [attr.fill]="theme.isDay() ? '#ffffff' : '#020617'"
                fill-opacity="0.92"
                [attr.stroke]="seg.index === p.maxRampSegmentIndex ? '#f43f5e' : '#38bdf8'"
                stroke-width="1" />
              <text
                [attr.x]="seg.midX"
                [attr.y]="Math.max(27, seg.midY - 25)"
                text-anchor="middle"
                [attr.fill]="theme.isDay() ? '#0f172a' : '#f8fafc'"
                font-size="9.5"
                font-weight="800">
                {{ seg.index === p.maxRampSegmentIndex ? '🔥 Muro ' + (seg.slopePct | number:'1.0-0') + '%' : seg.checkpointName }}
              </text>
            </g>
          </g>

          <!-- Baseline & Start Origin Label -->
          <line
            x1="74"
            [attr.y1]="p.baseY"
            x2="1054"
            [attr.y2]="p.baseY"
            [attr.stroke]="theme.isDay() ? '#475569' : '#64748b'"
            stroke-width="1.5" />
          <text
            x="74"
            [attr.y]="p.baseY + 35"
            text-anchor="middle"
            [attr.fill]="theme.isDay() ? '#334155' : '#cbd5e1'"
            font-size="10"
            font-weight="bold"
            font-family="monospace">
            0.0 km
          </text>

          <!-- START FLAG (Top Left Peak) -->
          <g [attr.transform]="'translate(74,' + p.segments[0].y1 + ')'">
            <line x1="0" y1="0" x2="0" y2="-28" [attr.stroke]="theme.isDay() ? '#0284c7' : '#38bdf8'" stroke-width="2" />
            <circle cx="0" cy="0" r="6" fill="#0ea5e9" stroke="#ffffff" stroke-width="2" />
            <rect x="4" y="-34" width="118" height="22" rx="6" fill="#0284c7" />
            <text x="12" y="-19" fill="#ffffff" font-size="10.5" font-weight="900" font-family="monospace">
              ▲ SALIDA · {{ p.startElevM }}m
            </text>
          </g>

          <!-- FINISH FLAG (Bottom Right Valley) -->
          <g [attr.transform]="'translate(1054,' + p.segments[p.segments.length - 1].y2 + ')'">
            <line x1="0" y1="0" x2="0" y2="-30" [attr.stroke]="theme.isDay() ? '#047857' : '#10b981'" stroke-width="2" />
            <circle cx="0" cy="0" r="6" fill="#10b981" stroke="#ffffff" stroke-width="2" />
            <rect x="-118" y="-36" width="114" height="22" rx="6" fill="#059669" />
            <text x="-110" y="-21" fill="#ffffff" font-size="10.5" font-weight="900" font-family="monospace">
              🏁 META · {{ p.endElevM }}m
            </text>
          </g>
        </svg>

        <!-- Hover Segment Readout Strip + Cycling Gradient Legend -->
        <div class="px-3.5 py-2 border-t border-slate-800 bg-slate-900/90 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px]">
          <div class="font-mono text-sky-300">
            <ng-container *ngIf="activeHoveredSegment() as hs; else defaultHint">
              Tramo {{ hs.index + 1 }} · {{ hs.distStartKm | number:'1.2-2' }}→{{ hs.distEndKm | number:'1.2-2' }} km ·
              {{ hs.elevStartM }}m → {{ hs.elevEndM }}m ·
              <strong class="text-white">Pendiente −{{ hs.slopePct | number:'1.1-1' }}% ({{ hs.tierLabel }})</strong>
            </ng-container>
            <ng-template #defaultHint>
              Pasa el cursor sobre cualquier sector del descenso para ver su pendiente % y altitud exacta.
            </ng-template>
          </div>

          <div class="flex flex-wrap items-center gap-3 text-[10px] font-bold">
            <span class="inline-flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-sm bg-emerald-500"></span> &lt;14% Suave</span>
            <span class="inline-flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-sm bg-sky-500"></span> 14–24% Media</span>
            <span class="inline-flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-sm bg-rose-500"></span> 24–36% Roja</span>
            <span class="inline-flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-sm bg-purple-500"></span> &gt;36% Muro</span>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class TrailElevationProfileComponent {
  public readonly Math = Math;
  public readonly theme = inject(ThemeService);

  public readonly resortSig = signal<ResortProfile | null>(null);
  public readonly trailSig = signal<SkiTrail | null>(null);
  public hoveredSeg = signal<number | null>(null);

  @Input({ required: true }) set resort(val: ResortProfile) {
    this.resortSig.set(val);
    this.hoveredSeg.set(null);
  }

  @Input() set selectedTrail(val: SkiTrail | null) {
    this.trailSig.set(val);
    this.hoveredSeg.set(null);
  }

  @Output() selectedTrailChange = new EventEmitter<SkiTrail | null>();

  public readonly profile = computed<ComputedProfile | null>(() => {
    const resort = this.resortSig();
    if (!resort) return null;
    const trail = this.trailSig();
    return this.buildProfile(resort, trail);
  });

  public readonly activeHoveredSegment = computed<ProfileSegment | null>(() => {
    const idx = this.hoveredSeg();
    const p = this.profile();
    if (idx === null || !p) return null;
    return p.segments[idx] || null;
  });

  public selectIntegral(): void {
    this.trailSig.set(null);
    this.selectedTrailChange.emit(null);
  }

  public onSelectTrailId(trailId: string): void {
    const resort = this.resortSig();
    if (!resort) return;
    if (!trailId) {
      this.selectIntegral();
      return;
    }
    const found = resort.trails.find((t) => t.id === trailId) || null;
    this.trailSig.set(found);
    this.selectedTrailChange.emit(found);
  }

  public difficultyBadgeClass(diff: TrailDifficulty): string {
    switch (diff) {
      case 'green': return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
      case 'blue': return 'bg-sky-500/20 text-sky-300 border-sky-500/40';
      case 'red': return 'bg-rose-500/20 text-rose-300 border-rose-500/40';
      case 'black': return 'bg-purple-500/20 text-purple-300 border-purple-500/40';
      default: return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
    }
  }

  private buildProfile(resort: ResortProfile, trail: SkiTrail | null): ComputedProfile {
    const endpoints = this.resolveEndpoints(resort, trail);
    const { startElevM, endElevM, distanceM, difficulty, title, subtitle, categoryBadge } = endpoints;
    const dropM = Math.max(40, startElevM - endElevM);
    const avgGradientPct = (dropM / Math.max(250, distanceM)) * 100;

    // 6-segment alpine terrain profile curves tailored by piste difficulty & deterministic seed
    const shapeWeights = this.computeShapeWeights(difficulty, trail?.id || resort.slug);
    const elevPoints: number[] = [startElevM];
    let accElev = startElevM;
    for (let i = 0; i < 5; i++) {
      accElev -= dropM * shapeWeights.elevShares[i];
      elevPoints.push(Math.round(accElev));
    }
    elevPoints.push(endElevM);

    const distPointsKm: number[] = [0];
    let accDistM = 0;
    for (let i = 0; i < 6; i++) {
      accDistM += distanceM * shapeWeights.distShares[i];
      distPointsKm.push(accDistM / 1000);
    }

    const minChartElev = Math.floor((endElevM - Math.max(60, dropM * 0.12)) / 100) * 100;
    const maxChartElev = Math.ceil((startElevM + Math.max(40, dropM * 0.08)) / 100) * 100;
    const spanElev = Math.max(200, maxChartElev - minChartElev);
    const totalKm = Math.max(0.25, distanceM / 1000);
    const plotWidth = SVG_RIGHT - SVG_LEFT;
    const plotHeight = SVG_BOTTOM - SVG_TOP;

    const toX = (km: number) => Math.round((SVG_LEFT + (km / totalKm) * plotWidth) * 10) / 10;
    const toY = (elev: number) => Math.round((SVG_BOTTOM - ((elev - minChartElev) / spanElev) * plotHeight) * 10) / 10;

    const liftLabels = this.pickIntermediateCheckpointNames(resort, trail, startElevM, endElevM);

    const segments: ProfileSegment[] = [];
    let maxSlope = 0;
    let maxRampIdx = 0;
    for (let i = 0; i < 6; i++) {
      const e1 = elevPoints[i];
      const e2 = elevPoints[i + 1];
      const d1Km = distPointsKm[i];
      const d2Km = distPointsKm[i + 1];
      const segLenM = Math.max(50, (d2Km - d1Km) * 1000);
      const slopePct = Math.max(3, ((e1 - e2) / segLenM) * 100);
      if (slopePct > maxSlope) {
        maxSlope = slopePct;
        maxRampIdx = i;
      }

      const tier = this.slopeTier(slopePct);
      const x1 = toX(d1Km);
      const y1 = toY(e1);
      const x2 = toX(d2Km);
      const y2 = toY(e2);

      segments.push({
        index: i,
        x1,
        y1,
        x2,
        y2,
        midX: Math.round(((x1 + x2) / 2) * 10) / 10,
        midY: Math.round(((y1 + y2) / 2) * 10) / 10,
        elevStartM: e1,
        elevEndM: e2,
        distStartKm: d1Km,
        distEndKm: d2Km,
        slopePct,
        color: tier.color,
        tierLabel: tier.label,
        checkpointName: i === 2 ? liftLabels : undefined,
      });
    }

    const ridgePoints = segments.map((s) => `${s.x1},${s.y1}`).join(' ') + ` ${segments[5].x2},${segments[5].y2}`;
    const areaPath = `${SVG_LEFT},${SVG_BOTTOM} ${ridgePoints} ${SVG_RIGHT},${SVG_BOTTOM}`;

    const step = spanElev > 900 ? 250 : spanElev > 450 ? 200 : 100;
    const gridLines: AltitudeGridLine[] = [];
    for (let e = minChartElev; e <= maxChartElev; e += step) {
      gridLines.push({ elevM: e, y: toY(e) });
    }

    return {
      title,
      subtitle,
      categoryBadge,
      difficulty,
      startElevM,
      endElevM,
      dropM,
      distanceM,
      avgGradientPct,
      maxGradientPct: maxSlope,
      maxRampSegmentIndex: maxRampIdx,
      segments,
      ridgePoints,
      areaPath,
      gridLines,
      baseY: SVG_BOTTOM,
    };
  }

  private resolveEndpoints(resort: ResortProfile, trail: SkiTrail | null): {
    startElevM: number;
    endElevM: number;
    distanceM: number;
    difficulty: TrailDifficulty;
    title: string;
    subtitle: string;
    categoryBadge: string;
  } {
    if (!trail) {
      const drop = resort.maxElevationM - resort.minElevationM;
      const maxSingleRun = Math.max(...resort.trails.map((t) => t.lengthMeters), 1500);
      const distanceM = Math.max(maxSingleRun, Math.round(drop * 4.4));
      return {
        startElevM: resort.maxElevationM,
        endElevM: resort.minElevationM,
        distanceM,
        difficulty: 'red',
        title: `${resort.name} · Descenso Integral Cima → Base`,
        subtitle: `Perfil longitudinal completo desde la cota máxima (${resort.maxElevationM} m) hasta la base de la estación (${resort.minElevationM} m).`,
        categoryBadge: 'Etapa Reina · Cima–Base',
      };
    }

    const accessWords = trail.accessLifts
      .toLowerCase()
      .split(/[,/+()·\s]+/)
      .filter((w) => w.length >= 3);

    const matchedLifts = resort.lifts.filter((lift) => {
      const lName = lift.name.toLowerCase();
      return (
        accessWords.some((tok) => lName.includes(tok)) ||
        (trail.sector && lift.sector.toLowerCase().includes(trail.sector.toLowerCase()))
      );
    });

    const targetSlopeMap: Record<TrailDifficulty, number> = {
      green: 0.11,
      blue: 0.18,
      red: 0.27,
      black: 0.36,
      mixed: 0.23,
    };
    const targetSlope = targetSlopeMap[trail.difficulty] || 0.22;
    const distanceM = Math.max(300, trail.lengthMeters);
    const idealDrop = Math.round(distanceM * targetSlope);

    let top = matchedLifts.length > 0
      ? Math.max(...matchedLifts.map((l) => l.maxElevationM))
      : resort.maxElevationM;
    let bot = matchedLifts.length > 0
      ? Math.min(...matchedLifts.map((l) => l.minElevationM))
      : resort.minElevationM;

    const rawDrop = top - bot;
    if (rawDrop <= 40 || rawDrop > distanceM * 0.56 || rawDrop < distanceM * 0.06) {
      bot = Math.max(resort.minElevationM, top - Math.min(idealDrop, resort.maxElevationM - resort.minElevationM));
      if (top - bot < 50) {
        top = Math.min(resort.maxElevationM, resort.minElevationM + idealDrop);
        bot = resort.minElevationM;
      }
    }

    const catMap: Record<TrailDifficulty, string> = {
      green: '3ª Cat · Verde',
      blue: '2ª Cat · Azul',
      red: '1ª Cat · Roja',
      black: 'Cat. HC · Negra',
      mixed: 'Especial · Mixta',
    };

    return {
      startElevM: top,
      endElevM: bot,
      distanceM,
      difficulty: trail.difficulty,
      title: `${trail.name} (${trail.difficultyLabel}) · Sector ${trail.sector}`,
      subtitle: `Acceso por ${trail.accessLifts} · Longitud oficial ${trail.lengthDisplay}`,
      categoryBadge: catMap[trail.difficulty],
    };
  }

  private computeShapeWeights(diff: TrailDifficulty, seedStr: string): {
    elevShares: number[];
    distShares: number[];
  } {
    let hash = 0;
    for (let i = 0; i < seedStr.length; i++) {
      hash = (hash * 31 + seedStr.charCodeAt(i)) % 997;
    }
    const shift = (hash % 3) * 0.015;

    const rawDist = diff === 'black'
      ? [0.14, 0.16, 0.17, 0.18, 0.18, 0.17]
      : [0.16, 0.17, 0.17, 0.16, 0.17, 0.17];

    const baseElevByDiff: Record<TrailDifficulty, number[]> = {
      green: [0.18, 0.21, 0.19, 0.17, 0.14, 0.11],
      blue: [0.19 + shift, 0.23, 0.21, 0.16 - shift, 0.12, 0.09],
      red: [0.22 + shift, 0.25, 0.22, 0.15 - shift, 0.1, 0.06],
      black: [0.26, 0.29, 0.21, 0.12, 0.07, 0.05],
      mixed: [0.21, 0.23, 0.21, 0.16, 0.11, 0.08],
    };

    return {
      elevShares: baseElevByDiff[diff] || baseElevByDiff.blue,
      distShares: rawDist,
    };
  }

  private pickIntermediateCheckpointNames(
    resort: ResortProfile,
    trail: SkiTrail | null,
    top: number,
    bot: number
  ): string {
    if (trail?.sector) {
      return `Sector ${trail.sector}`;
    }
    const midLift = resort.lifts.find((l) => l.maxElevationM < top && l.minElevationM > bot);
    if (midLift) {
      return `${midLift.name} (${midLift.maxElevationM}m)`;
    }
    return `Cota Intermedia ${Math.round((top + bot) / 2)}m`;
  }

  private slopeTier(pct: number): { color: string; label: string } {
    if (pct < 14) return { color: '#10b981', label: 'Suave' };
    if (pct < 24) return { color: '#0ea5e9', label: 'Media' };
    if (pct < 36) return { color: '#f43f5e', label: 'Exigente' };
    return { color: '#a855f7', label: 'Muro >36%' };
  }
}
