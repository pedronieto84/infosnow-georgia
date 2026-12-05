import { CommonModule } from '@angular/common';
import { Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GEORGIA_RESORTS } from '../../core/data/georgia-resorts.data';
import { ResortSlug } from '../../core/models/resort.model';
import { DataOriginInfoComponent } from '../../shared/components/data-origin-info.component';
import {
  LightboxPhotoItem,
  PhotoLightboxModalComponent,
} from '../../shared/components/photo-lightbox-modal.component';

@Component({
  selector: 'app-webcams',
  standalone: true,
  imports: [CommonModule, RouterLink, DataOriginInfoComponent, PhotoLightboxModalComponent],
  template: `
    <div class="space-y-6">
      <section class="rounded-3xl border border-slate-800 bg-gradient-to-r from-slate-900 via-slate-950 to-sky-950/60 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div class="flex items-center gap-2 mb-2">
            <span class="badge badge-error badge-xs font-mono font-bold whitespace-nowrap">● LIVE CAMERAS MTA</span>
            <app-data-origin-info
              originType="real"
              [showTag]="true"
              title="Webcams y Galerías Alojadas Localmente"
              source="Las 9 cámaras y 59 fotografías oficiales de mta.ski han sido descargadas en /mta-media/ para visualizarse directamente en InfoSnow.">
            </app-data-origin-info>
          </div>
          <h1 class="text-2xl sm:text-3xl font-black text-white">
            Webcams &amp; Fotos Recientes de Georgia
          </h1>
          <p class="text-xs sm:text-sm text-slate-300 mt-1">
            Haz clic en cualquier cámara o fotografía para ampliarla directamente en nuestra web con zoom y galería.
          </p>
        </div>

        <div class="flex flex-wrap gap-1.5">
          <button
            type="button"
            (click)="selectedResort.set('all')"
            class="btn btn-xs font-bold"
            [ngClass]="selectedResort() === 'all' ? 'btn-info text-slate-950' : 'btn-ghost border border-slate-700'">
            Todas (5)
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

      <!-- Webcams Grid -->
      <section class="space-y-3">
        <h2 class="text-base font-extrabold text-white">📷 Cámaras Oficiales ({{ filteredCams().length }})</h2>
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div
            *ngFor="let cam of filteredCams(); let idx = index"
            class="rounded-2xl border border-slate-800 bg-slate-900 overflow-hidden shadow-lg hover:border-sky-500/50 transition-all">
            <button
              type="button"
              (click)="openCamAt(idx)"
              class="relative aspect-video bg-slate-950 w-full block cursor-zoom-in group">
              <img [src]="cam.imageUrl" [alt]="cam.name" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
              <span class="absolute top-2.5 left-2.5 badge badge-error badge-xs font-mono font-bold whitespace-nowrap">
                ● EN VIVO · {{ cam.elevationLabel }}
              </span>
              <span class="absolute bottom-2.5 right-2.5 badge badge-neutral badge-xs font-mono whitespace-nowrap">
                {{ cam.resortName }}
              </span>
            </button>
            <div class="p-3.5 flex items-center justify-between gap-2">
              <div>
                <h3 class="text-sm font-extrabold text-white">{{ cam.name }}</h3>
                <a [routerLink]="['/estacion', cam.resortSlug]" class="text-[11px] text-sky-400 hover:underline">
                  Ir a ficha de {{ cam.resortName }} →
                </a>
              </div>
              <button
                type="button"
                (click)="openCamAt(idx)"
                class="btn btn-xs btn-outline btn-info whitespace-nowrap">
                🔍 Ampliar aquí
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- Recent High-Res Photos -->
      <section class="space-y-3">
        <h2 class="text-base font-extrabold text-white">🖼️ Galería Fotográfica Reciente de las Estaciones ({{ filteredPhotos().length }})</h2>
        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
          <button
            *ngFor="let item of filteredPhotos(); let i = index"
            type="button"
            (click)="openPhotoAt(i)"
            class="group relative aspect-[4/3] rounded-xl overflow-hidden border border-slate-800 hover:border-sky-400/70 bg-slate-950 cursor-zoom-in text-left">
            <img [src]="item.url" [alt]="item.resortName" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
            <div class="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 to-transparent p-2 flex items-center justify-between gap-1">
              <span class="badge badge-xs badge-info font-mono whitespace-nowrap">{{ item.resortName }}</span>
              <span class="text-[10px] font-bold text-white opacity-0 group-hover:opacity-100 transition-opacity">🔍 Ver</span>
            </div>
          </button>
        </div>
      </section>

      <!-- Internal Photo Lightbox -->
      <app-photo-lightbox-modal
        [items]="lightboxItems()"
        [activeIndex]="lightboxIndex()"
        (indexChange)="lightboxIndex.set($event)"
        (closed)="closeLightbox()">
      </app-photo-lightbox-modal>
    </div>
  `,
})
export class WebcamsComponent {
  public readonly resorts = GEORGIA_RESORTS;
  public selectedResort = signal<'all' | ResortSlug>('all');

  public lightboxItems = signal<LightboxPhotoItem[]>([]);
  public lightboxIndex = signal<number>(0);

  public readonly filteredCams = computed(() => {
    const filter = this.selectedResort();
    const list = this.resorts.flatMap((r) => r.webcams);
    return filter === 'all' ? list : list.filter((c) => c.resortSlug === filter);
  });

  public readonly filteredPhotos = computed(() => {
    const filter = this.selectedResort();
    const targetResorts = filter === 'all' ? this.resorts : this.resorts.filter((r) => r.slug === filter);
    return targetResorts.flatMap((r) =>
      r.galleryImages.slice(0, 8).map((url) => ({
        resortSlug: r.slug,
        resortName: r.name,
        url,
      }))
    );
  });

  public openCamAt(idx: number): void {
    const items: LightboxPhotoItem[] = this.filteredCams().map((cam) => ({
      url: cam.imageUrl,
      title: `Cámara ${cam.name} · ${cam.resortName}`,
      subtitle: `Altitud aproximada ${cam.elevationLabel} · Captura oficial MTA`,
      badge: cam.resortName,
    }));
    this.lightboxIndex.set(idx);
    this.lightboxItems.set(items);
  }

  public openPhotoAt(idx: number): void {
    const items: LightboxPhotoItem[] = this.filteredPhotos().map((p, i) => ({
      url: p.url,
      title: `${p.resortName} · Fotografía #${i + 1}`,
      subtitle: 'Galería oficial descargada localmente en InfoSnow Georgia',
      badge: p.resortName,
    }));
    this.lightboxIndex.set(idx);
    this.lightboxItems.set(items);
  }

  public closeLightbox(): void {
    this.lightboxItems.set([]);
  }
}
