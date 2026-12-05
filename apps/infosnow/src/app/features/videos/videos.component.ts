import { CommonModule } from '@angular/common';
import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { GEORGIA_RESORTS } from '../../core/data/georgia-resorts.data';
import { ResortSlug, TrailVideoItem } from '../../core/models/resort.model';
import { DataOriginInfoComponent } from '../../shared/components/data-origin-info.component';
import { VideoPlayerModalComponent } from '../../shared/components/video-player-modal.component';
import { SortState, sortAndFilterRows, sortIndicator, toggleSortState } from '../../shared/utils/table-utils';

@Component({
  selector: 'app-videos',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, DataOriginInfoComponent, VideoPlayerModalComponent],
  template: `
    <div class="space-y-6">
      <section class="rounded-3xl border border-slate-800 bg-gradient-to-r from-slate-900 via-slate-950 to-purple-950/60 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div class="flex items-center gap-2 mb-2">
            <span class="badge badge-info badge-xs font-mono font-bold whitespace-nowrap">🎬 VIDEOTECA DEL CÁUCASO</span>
            <app-data-origin-info
              originType="real"
              [showTag]="true"
              title="Vídeos Oficiales y Descensos POV"
              source="Vídeos oficiales MP4 extraídos de mta.ski y descensos POV reales en YouTube mapeados a cada una de las 80 pistas.">
            </app-data-origin-info>
          </div>
          <h1 class="text-2xl sm:text-3xl font-black text-white">
            Vídeos de Cada Estación y Descenso de Cada Pista
          </h1>
          <p class="text-xs sm:text-sm text-slate-300 mt-1">
            Explora los vídeos oficiales de MTA, recorridos en dron 4K y descensos POV pista por pista.
          </p>
        </div>

        <div class="flex flex-wrap gap-1.5">
          <button
            type="button"
            (click)="selectedResort.set('all')"
            class="btn btn-xs font-bold"
            [ngClass]="selectedResort() === 'all' ? 'btn-info text-slate-950' : 'btn-ghost border border-slate-700'">
            Todas
          </button>
          <button
            *ngFor="let r of resorts"
            type="button"
            (click)="selectedResort.set(r.slug)"
            class="btn btn-xs font-bold"
            [ngClass]="selectedResort() === r.slug ? 'btn-info text-slate-950' : 'btn-ghost border border-slate-700'">
            {{ r.name }}
          </button>
        </div>
      </section>

      <!-- Highlight Resort Videos Grid -->
      <section class="space-y-3">
        <h2 class="text-base font-extrabold text-white">🎥 Vídeos Destacados por Estación ({{ resortVideos().length }})</h2>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div
            *ngFor="let item of resortVideos()"
            (click)="activeVideo.set(item.video)"
            class="cursor-pointer group rounded-2xl border border-slate-800 bg-slate-900/90 hover:border-sky-400/60 overflow-hidden transition-all shadow-lg">
            <div class="relative aspect-video bg-slate-950 flex items-center justify-center overflow-hidden">
              <img [src]="item.posterUrl" [alt]="item.video.title" class="w-full h-full object-cover opacity-55 group-hover:scale-105 transition-transform duration-300" />
              <div class="absolute inset-0 flex items-center justify-center">
                <div class="w-12 h-12 rounded-full bg-sky-500/90 text-slate-950 flex items-center justify-center text-lg font-black shadow-xl group-hover:scale-110 transition-transform">
                  ▶
                </div>
              </div>
              <span class="absolute top-2.5 left-2.5 badge badge-info badge-xs font-mono whitespace-nowrap">{{ item.resortName }}</span>
              <span class="absolute top-2.5 right-2.5 badge badge-neutral badge-xs font-mono whitespace-nowrap">{{ item.video.perspective }}</span>
            </div>
            <div class="p-4">
              <h3 class="text-sm font-extrabold text-white group-hover:text-sky-300 transition-colors">{{ item.video.title }}</h3>
              <p class="text-[11px] text-slate-400 mt-1">{{ item.video.author }} · {{ item.video.durationLabel }}</p>
            </div>
          </div>
        </div>
      </section>

      <!-- Complete Trail-by-Trail Descent Video Catalog Table -->
      <section class="rounded-2xl border border-slate-800 bg-slate-900/85 overflow-hidden">
        <div class="p-4 sm:p-5 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 class="text-base font-extrabold text-white">🎿 Catálogo de Vídeos de Descenso por Pista ({{ displayedTrailRows().length }})</h2>
            <p class="text-xs text-slate-400">Filtra por nombre de pista, estación o dificultad y reproduce el descenso al instante.</p>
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
                <th (click)="onSort('resortName')" class="cursor-pointer whitespace-nowrap">Estación {{ ind('resortName') }}</th>
                <th (click)="onSort('trailName')" class="cursor-pointer whitespace-nowrap">Pista {{ ind('trailName') }}</th>
                <th (click)="onSort('difficultyLabel')" class="cursor-pointer whitespace-nowrap">Dificultad {{ ind('difficultyLabel') }}</th>
                <th (click)="onSort('lengthMeters')" class="cursor-pointer whitespace-nowrap">Longitud {{ ind('lengthMeters') }}</th>
                <th (click)="onSort('videoPerspective')" class="cursor-pointer whitespace-nowrap">Tipo Vídeo {{ ind('videoPerspective') }}</th>
                <th class="whitespace-nowrap">Reproducir</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800/70">
              <tr *ngFor="let row of displayedTrailRows()" class="hover:bg-slate-800/40">
                <td class="whitespace-nowrap">
                  <a [routerLink]="['/estacion', row.resortSlug]" class="font-bold text-sky-300 hover:underline">{{ row.resortName }}</a>
                </td>
                <td class="font-bold text-white whitespace-nowrap">{{ row.trailName }}</td>
                <td class="whitespace-nowrap">
                  <span class="badge badge-xs badge-info whitespace-nowrap">{{ row.difficultyLabel }}</span>
                </td>
                <td class="font-mono text-xs text-emerald-300 whitespace-nowrap">{{ row.lengthDisplay }}</td>
                <td class="whitespace-nowrap">
                  <span class="badge badge-xs badge-outline border-purple-400/40 text-purple-300 whitespace-nowrap">{{ row.videoPerspective }}</span>
                </td>
                <td class="whitespace-nowrap">
                  <button type="button" (click)="activeVideo.set(row.video)" class="btn btn-xs btn-info text-slate-950 font-bold whitespace-nowrap">
                    ▶ Ver descenso
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <app-video-player-modal [video]="activeVideo()" (closed)="activeVideo.set(null)"></app-video-player-modal>
    </div>
  `,
})
export class VideosComponent {
  public readonly resorts = GEORGIA_RESORTS;
  public selectedResort = signal<'all' | ResortSlug>('all');
  public activeVideo = signal<TrailVideoItem | null>(null);
  public filterText = signal('');
  public sortState = signal<SortState>({ column: 'resortName', direction: 'asc' });

  public readonly resortVideos = computed(() => {
    const filter = this.selectedResort();
    const list = filter === 'all' ? this.resorts : this.resorts.filter((r) => r.slug === filter);
    return list.flatMap((r) =>
      r.videos.map((video) => ({
        resortSlug: r.slug,
        resortName: r.name,
        posterUrl: r.heroImageUrl,
        video,
      }))
    );
  });

  public readonly trailVideoRows = computed(() => {
    const filter = this.selectedResort();
    const list = filter === 'all' ? this.resorts : this.resorts.filter((r) => r.slug === filter);
    return list.flatMap((r) =>
      r.trails.map((t) => ({
        resortSlug: r.slug,
        resortName: r.name,
        trailName: t.name,
        difficultyLabel: t.difficultyLabel,
        lengthMeters: t.lengthMeters,
        lengthDisplay: t.lengthDisplay,
        videoPerspective: t.video.perspective,
        video: t.video,
      }))
    );
  });

  public readonly displayedTrailRows = computed(() =>
    sortAndFilterRows(this.trailVideoRows(), this.filterText(), this.sortState())
  );

  public onSort(c: string): void { this.sortState.set(toggleSortState(this.sortState(), c)); }
  public ind(c: string): string { return sortIndicator(this.sortState(), c); }
}
