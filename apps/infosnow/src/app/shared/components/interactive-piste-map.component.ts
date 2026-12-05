import { CommonModule } from '@angular/common';
import {
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  Output,
  ViewChild,
  computed,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MTA_TRAIL_MAPS, MtaMapFeature } from '../../core/data/georgia-resorts.data';
import { ResortProfile, SkiTrail, TrailVideoItem } from '../../core/models/resort.model';

interface RenderedVectorTrail {
  feature: MtaMapFeature;
  pathD: string;
  labelX: number;
  labelY: number;
  color: string;
  matchedTrail: SkiTrail | null;
}

interface RenderedVectorLift {
  feature: MtaMapFeature;
  pathD: string;
  labelX: number;
  labelY: number;
}

@Component({
  selector: 'app-interactive-piste-map',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div
      #mapContainer
      [ngClass]="isFullscreen()
        ? 'fixed inset-0 w-screen h-screen z-[9999] bg-slate-950 flex flex-col'
        : 'rounded-2xl border border-slate-800 bg-slate-900/90 overflow-hidden shadow-2xl'">
      <!-- Toolbar -->
      <div class="px-4 py-3 border-b border-slate-800 bg-slate-950 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div class="min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="text-base font-extrabold text-white">
              🗺️ Mapa Vectorial Interactivo · {{ resort.name }}
            </span>
            <span class="badge badge-success badge-xs font-mono shrink-0 whitespace-nowrap">
              {{ vectorTrails().length }} pistas trazadas
            </span>
            <span class="badge badge-warning badge-xs font-mono shrink-0 whitespace-nowrap">
              {{ vectorLifts().length }} remontes
            </span>
          </div>
          <p class="text-[11px] text-slate-400">
            Haz clic sobre cualquier pista dibujada en la montaña o en la lista para iluminar su trazado exacto.
          </p>
        </div>

        <div class="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            (click)="showLifts.set(!showLifts())"
            class="btn btn-xs font-bold"
            [ngClass]="showLifts() ? 'btn-warning text-slate-950' : 'btn-ghost border border-slate-700 text-slate-300'">
            🚡 Remontes
          </button>
          <button
            type="button"
            (click)="showLabels.set(!showLabels())"
            class="btn btn-xs font-bold"
            [ngClass]="showLabels() ? 'btn-info text-slate-950' : 'btn-ghost border border-slate-700 text-slate-300'">
            🏷️ Nombres
          </button>
          <button type="button" (click)="zoomOut()" class="btn btn-xs btn-ghost border border-slate-700 font-mono">−</button>
          <span class="text-[11px] font-mono text-sky-300 px-1">{{ zoom() | number:'1.1-1' }}x</span>
          <button type="button" (click)="zoomIn()" class="btn btn-xs btn-ghost border border-slate-700 font-mono">+</button>
          <button type="button" (click)="resetView()" class="btn btn-xs btn-ghost border border-slate-700">↺</button>

          <button
            type="button"
            (click)="toggleFullscreen()"
            class="btn btn-xs font-extrabold whitespace-nowrap"
            [ngClass]="isFullscreen() ? 'btn-error text-white' : 'btn-info text-slate-950'">
            {{ isFullscreen() ? '✕ Salir Pantalla Completa' : '⛶ Pantalla Completa 100%' }}
          </button>
        </div>
      </div>

      <!-- Body: Map Canvas + Trail Selector Sidebar -->
      <div
        class="grid grid-cols-1 xl:grid-cols-12 flex-1 min-h-0"
        [ngClass]="isFullscreen() ? 'h-full overflow-hidden' : ''">
        <!-- Interactive Map Viewport -->
        <div
          class="xl:col-span-9 bg-slate-950 relative overflow-auto flex-1 min-h-0"
          [ngClass]="isFullscreen() ? 'h-full' : 'max-h-[680px]'">
          <div
            class="relative inline-block origin-top-left transition-transform duration-200 min-w-full"
            [style.width.%]="zoom() * 100">
            <img
              [src]="resort.officialMapFullUrl || resort.officialMapPreviewUrl"
              [alt]="'Mapa oficial ' + resort.name"
              class="w-full h-auto block select-none" />

            <!-- Official MTA Vector Pistes & Lifts SVG Overlay -->
            <svg
              *ngIf="vectorMap() as vm"
              [attr.viewBox]="'0 0 ' + vm.width + ' ' + vm.height"
              class="absolute inset-0 w-full h-full">
              <defs>
                <filter id="selectedGlow" x="-30%" y="-30%" width="160%" height="160%">
                  <feGaussianBlur stdDeviation="8" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              <!-- Lifts -->
              <g *ngIf="showLifts()">
                <g *ngFor="let l of vectorLifts()">
                  <path
                    [attr.d]="l.pathD"
                    fill="none"
                    stroke="#020617"
                    stroke-width="10"
                    stroke-linecap="round"
                    opacity="0.55" />
                  <path
                    [attr.d]="l.pathD"
                    fill="none"
                    stroke="#f59e0b"
                    stroke-width="5"
                    stroke-dasharray="16 10"
                    stroke-linecap="round"
                    [attr.opacity]="selectedFeatureId() ? 0.35 : 0.85" />
                  <g *ngIf="showLabels() && l.feature.name">
                    <rect
                      [attr.x]="l.labelX - 56"
                      [attr.y]="l.labelY - 14"
                      width="112"
                      height="24"
                      rx="6"
                      fill="#020617"
                      fill-opacity="0.78"
                      stroke="#f59e0b"
                      stroke-opacity="0.6"
                      stroke-width="1.5" />
                    <text
                      [attr.x]="l.labelX"
                      [attr.y]="l.labelY + 2"
                      text-anchor="middle"
                      fill="#fde68a"
                      font-size="14"
                      font-weight="700"
                      font-family="sans-serif">
                      🚡 {{ l.feature.name }}
                    </text>
                  </g>
                </g>
              </g>

              <!-- Trails -->
              <g *ngFor="let t of vectorTrails()" (click)="selectVectorTrail(t)" class="cursor-pointer">
                <!-- Wide invisible hit target for easy click/tap -->
                <path
                  [attr.d]="t.pathD"
                  fill="none"
                  stroke="transparent"
                  stroke-width="34"
                  stroke-linecap="round" />

                <!-- Outer dark contrast border / selected neon glow -->
                <path
                  [attr.d]="t.pathD"
                  fill="none"
                  [attr.stroke]="isFeatureSelected(t.feature) ? '#fef08a' : '#020617'"
                  [attr.stroke-width]="isFeatureSelected(t.feature) ? 22 : 12"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  [attr.filter]="isFeatureSelected(t.feature) ? 'url(#selectedGlow)' : null"
                  [attr.opacity]="selectedFeatureId() && !isFeatureSelected(t.feature) ? 0.25 : 0.85" />

                <!-- Main difficulty color stroke -->
                <path
                  [attr.d]="t.pathD"
                  fill="none"
                  [attr.stroke]="t.color"
                  [attr.stroke-width]="isFeatureSelected(t.feature) ? 11 : 6.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  [attr.opacity]="selectedFeatureId() && !isFeatureSelected(t.feature) ? 0.35 : 0.98" />

                <!-- Trail Name Label -->
                <g *ngIf="(showLabels() || isFeatureSelected(t.feature)) && t.feature.name">
                  <rect
                    [attr.x]="t.labelX - 64"
                    [attr.y]="t.labelY - 16"
                    width="128"
                    height="28"
                    rx="8"
                    [attr.fill]="isFeatureSelected(t.feature) ? '#0ea5e9' : '#020617'"
                    [attr.fill-opacity]="isFeatureSelected(t.feature) ? 0.96 : 0.82"
                    [attr.stroke]="t.color"
                    stroke-width="2" />
                  <text
                    [attr.x]="t.labelX"
                    [attr.y]="t.labelY + 3"
                    text-anchor="middle"
                    [attr.fill]="isFeatureSelected(t.feature) ? '#020617' : '#ffffff'"
                    font-size="16"
                    font-weight="800"
                    font-family="sans-serif">
                    {{ t.feature.name }}
                  </text>
                </g>
              </g>
            </svg>
          </div>

          <!-- Floating Selected Trail Card -->
          <div
            *ngIf="activeSelection() as sel"
            style="background-color: #020617; opacity: 1;"
            class="fixed xl:absolute bottom-4 left-4 right-4 sm:right-auto sm:w-96 z-30 rounded-2xl border border-sky-400/70 bg-slate-950 p-4 shadow-2xl space-y-2">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span
                    class="badge badge-xs font-bold whitespace-nowrap"
                    [ngClass]="badgeClass(sel.feature.difficulty)">
                    {{ difficultyLabel(sel.feature.difficulty) }}
                  </span>
                  <span
                    class="badge badge-xs font-mono whitespace-nowrap"
                    [ngClass]="sel.matchedTrail?.status === 'ABIERTA' ? 'badge-success' : 'badge-error'">
                    {{ sel.matchedTrail?.status || 'CERRADA (MTA)' }}
                  </span>
                </div>
                <h4 class="text-base font-black text-white mt-1">{{ sel.feature.name }}</h4>
              </div>
              <button type="button" (click)="clearSelection()" class="btn btn-xs btn-circle btn-ghost text-slate-400">✕</button>
            </div>

            <div class="text-xs text-slate-300 space-y-0.5" *ngIf="sel.matchedTrail as mt">
              <div>Longitud oficial: <strong class="text-sky-300 font-mono">{{ mt.lengthDisplay }}</strong> · Remonte: {{ mt.accessLifts }}</div>
              <div>Innivación artificial: <strong class="text-white font-mono">{{ mt.snowmaking }}</strong></div>
            </div>

            <div class="flex items-center gap-2 pt-1">
              <button
                *ngIf="sel.matchedTrail as mt"
                type="button"
                (click)="playVideo.emit(mt.video)"
                class="btn btn-xs btn-info text-slate-950 font-extrabold flex-1">
                ▶ Ver vídeo de descenso
              </button>
              <button
                *ngIf="sel.matchedTrail as mt"
                type="button"
                (click)="reviewTrail.emit(mt)"
                class="btn btn-xs btn-outline btn-success">
                💬 Opinar
              </button>
            </div>
          </div>
        </div>

        <!-- Right Trail Picker Sidebar -->
        <div
          class="xl:col-span-3 border-t xl:border-t-0 xl:border-l border-slate-800 bg-slate-950/95 p-3 flex flex-col gap-2.5 min-h-0"
          [ngClass]="isFullscreen() ? 'h-full overflow-hidden' : 'max-h-[680px]'">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-extrabold uppercase tracking-wider text-sky-300">Pistas en el Mapa</span>
            <button *ngIf="selectedFeatureId()" type="button" (click)="clearSelection()" class="text-[11px] text-amber-300 hover:underline">
              Limpiar selección
            </button>
          </div>

          <input
            type="text"
            [ngModel]="trailSearch()"
            (ngModelChange)="trailSearch.set($event)"
            placeholder="Filtrar pista..."
            class="input input-xs input-bordered w-full bg-slate-900 border-slate-700 text-white shrink-0" />

          <div class="flex-1 overflow-y-auto space-y-1.5 pr-1">
            <button
              *ngFor="let t of filteredSidebarTrails()"
              type="button"
              (click)="selectVectorTrail(t)"
              class="w-full text-left px-2.5 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 transition-all"
              [ngClass]="isFeatureSelected(t.feature)
                ? 'bg-sky-500/20 border-sky-400 text-white shadow'
                : 'bg-slate-900/90 border-slate-800 text-slate-300 hover:border-slate-600'">
              <div class="min-w-0">
                <div class="font-bold truncate">{{ t.feature.name }}</div>
                <div class="text-[10px] text-slate-400 font-mono">
                  {{ t.matchedTrail?.lengthDisplay || 'Trazado oficial MTA' }}
                </div>
              </div>
              <span class="badge badge-xs shrink-0 whitespace-nowrap" [ngClass]="badgeClass(t.feature.difficulty)">
                {{ difficultyLabel(t.feature.difficulty) }}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class InteractivePisteMapComponent {
  @Input({ required: true }) resort!: ResortProfile;
  @Output() playVideo = new EventEmitter<TrailVideoItem>();
  @Output() reviewTrail = new EventEmitter<SkiTrail>();

  @ViewChild('mapContainer') mapContainer?: ElementRef<HTMLElement>;

  public isFullscreen = signal<boolean>(false);
  public showLifts = signal<boolean>(true);
  public showLabels = signal<boolean>(true);
  public zoom = signal<number>(1);
  public trailSearch = signal<string>('');
  public selectedFeatureId = signal<string | null>(null);

  public readonly vectorMap = computed(() => MTA_TRAIL_MAPS.maps?.[this.resort.slug] || null);

  public readonly vectorTrails = computed<RenderedVectorTrail[]>(() => {
    const vm = this.vectorMap();
    if (!vm) return [];
    return vm.features
      .filter((f) => f.kind === 'trail' && f.points.length >= 2)
      .map((f) => {
        const pathD = this.pointsToBezierPath(f.points);
        const mid = f.points[Math.floor(f.points.length / 2)];
        const matched = this.matchCatalogTrail(f.name);
        return {
          feature: f,
          pathD,
          labelX: mid[0],
          labelY: mid[1],
          color: this.strokeColor(f.difficulty),
          matchedTrail: matched,
        };
      });
  });

  public readonly vectorLifts = computed<RenderedVectorLift[]>(() => {
    const vm = this.vectorMap();
    if (!vm) return [];
    return vm.features
      .filter((f) => f.kind === 'lift' && f.points.length >= 2)
      .map((f) => {
        const pathD = this.pointsToBezierPath(f.points);
        const mid = f.points[Math.floor(f.points.length / 2)];
        return {
          feature: f,
          pathD,
          labelX: mid[0],
          labelY: mid[1],
        };
      });
  });

  public readonly filteredSidebarTrails = computed(() => {
    const q = this.trailSearch().trim().toLowerCase();
    const list = this.vectorTrails();
    if (!q) return list;
    return list.filter(
      (t) =>
        t.feature.name.toLowerCase().includes(q) ||
        this.difficultyLabel(t.feature.difficulty).toLowerCase().includes(q)
    );
  });

  public readonly activeSelection = computed<RenderedVectorTrail | null>(() => {
    const id = this.selectedFeatureId();
    if (!id) return null;
    return this.vectorTrails().find((t) => t.feature.id === id) || null;
  });

  private pointsToBezierPath(pts: number[][]): string {
    if (pts.length === 0) return '';
    let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const cur = pts[i];
      const cp1x = prev.length >= 6 ? prev[4] : prev[0];
      const cp1y = prev.length >= 6 ? prev[5] : prev[1];
      const cp2x = cur.length >= 6 ? cur[2] : cur[0];
      const cp2y = cur.length >= 6 ? cur[3] : cur[1];
      d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${cur[0].toFixed(1)} ${cur[1].toFixed(1)}`;
    }
    return d;
  }

  private matchCatalogTrail(name: string): SkiTrail | null {
    const clean = name.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!clean) return null;
    return (
      this.resort.trails.find(
        (t) => t.name.toLowerCase().replace(/[^a-z0-9]/g, '') === clean
      ) ||
      this.resort.trails.find((t) =>
        t.name.toLowerCase().replace(/[^a-z0-9]/g, '').includes(clean)
      ) ||
      null
    );
  }

  public selectVectorTrail(item: RenderedVectorTrail): void {
    this.selectedFeatureId.set(
      this.selectedFeatureId() === item.feature.id ? null : item.feature.id
    );
  }

  public isFeatureSelected(f: MtaMapFeature): boolean {
    return this.selectedFeatureId() === f.id;
  }

  public clearSelection(): void {
    this.selectedFeatureId.set(null);
  }

  public zoomIn(): void {
    this.zoom.update((z) => Math.min(3.5, Number((z + 0.4).toFixed(1))));
  }

  public zoomOut(): void {
    this.zoom.update((z) => Math.max(1, Number((z - 0.4).toFixed(1))));
  }

  public resetView(): void {
    this.zoom.set(1);
    this.selectedFeatureId.set(null);
  }

  public async toggleFullscreen(): Promise<void> {
    const next = !this.isFullscreen();
    this.isFullscreen.set(next);
    if (typeof document === 'undefined') return;
    try {
      if (next && this.mapContainer?.nativeElement?.requestFullscreen) {
        await this.mapContainer.nativeElement.requestFullscreen();
      } else if (!next && document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // El overlay CSS fixed inset-0 w-screen h-screen ya garantiza 100% pantalla aunque el navegador bloquee API Fullscreen
    }
  }

  @HostListener('document:fullscreenchange')
  public onNativeFullscreenChange(): void {
    if (typeof document !== 'undefined' && !document.fullscreenElement && this.isFullscreen()) {
      this.isFullscreen.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  public onEscape(): void {
    if (this.isFullscreen()) {
      this.isFullscreen.set(false);
    }
  }

  public strokeColor(diff: string): string {
    const d = (diff || '').toLowerCase();
    if (d === 'easy' || d === 'green') return '#22c55e';
    if (d === 'medium' || d === 'blue') return '#38bdf8';
    if (d === 'difficult' || d === 'red' || d === 'mixed') return '#f43f5e';
    if (d === 'expert' || d === 'black') return '#e2e8f0';
    return '#38bdf8';
  }

  public difficultyLabel(diff: string): string {
    const d = (diff || '').toLowerCase();
    if (d === 'easy' || d === 'green') return 'Verde';
    if (d === 'medium' || d === 'blue') return 'Azul';
    if (d === 'difficult' || d === 'red') return 'Roja';
    if (d === 'mixed') return 'Roja / Negra';
    if (d === 'expert' || d === 'black') return 'Negra';
    return 'Pista';
  }

  public badgeClass(diff: string): string {
    const d = (diff || '').toLowerCase();
    if (d === 'easy' || d === 'green') return 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
    if (d === 'medium' || d === 'blue') return 'bg-sky-500/20 text-sky-300 border border-sky-500/40';
    if (d === 'difficult' || d === 'red' || d === 'mixed') return 'bg-rose-500/20 text-rose-300 border border-rose-500/40';
    return 'bg-slate-800 text-slate-100 border border-slate-500';
  }
}
