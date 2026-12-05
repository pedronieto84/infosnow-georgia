import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output, computed, inject } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { TrailVideoItem } from '../../core/models/resort.model';

@Component({
  selector: 'app-video-player-modal',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div
      *ngIf="video"
      (click)="closed.emit()"
      class="fixed inset-0 z-[1000] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6">
      <div
        (click)="$event.stopPropagation()"
        style="width: 95vw; height: 95vh;"
        class="w-[95vw] h-[95vh] max-w-[95vw] max-h-[95vh] rounded-2xl border border-sky-500/35 bg-slate-900 shadow-2xl overflow-hidden flex flex-col">
        <div class="shrink-0 flex items-start justify-between gap-3 px-4 py-3 border-b border-slate-800 bg-slate-950/90">
          <div class="min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="badge badge-info badge-xs font-mono shrink-0 whitespace-nowrap">
                {{ video.perspective }}
              </span>
              <span class="badge badge-ghost badge-xs font-mono shrink-0 whitespace-nowrap">
                {{ video.durationLabel }}
              </span>
            </div>
            <h3 class="text-sm sm:text-base font-extrabold text-white mt-1 leading-snug">
              {{ video.title }}
            </h3>
            <p class="text-[11px] text-slate-400">Fuente: {{ video.author }}</p>
          </div>
          <button
            type="button"
            (click)="closed.emit()"
            class="btn btn-sm btn-circle btn-ghost text-slate-300 hover:text-white shrink-0">
            ✕
          </button>
        </div>

        <div class="bg-black w-full flex-1 min-h-0 relative">
          <video
            *ngIf="video.sourceType === 'mp4' && video.mp4Url"
            [src]="video.mp4Url"
            controls
            autoplay
            playsinline
            class="w-full h-full object-contain">
          </video>

          <iframe
            *ngIf="video.sourceType === 'youtube' && safeEmbedUrl"
            [src]="safeEmbedUrl"
            class="w-full h-full absolute inset-0"
            title="Vídeo de descenso"
            frameborder="0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowfullscreen>
          </iframe>
        </div>

        <div
          *ngIf="video.youtubeId && video.sourceType === 'mp4'"
          class="shrink-0 px-4 py-2.5 bg-slate-950/90 border-t border-slate-800 flex items-center justify-between gap-2 text-xs">
          <span class="text-slate-400">Vídeo oficial MTA reproducido directamente desde mta.ski</span>
          <a
            [href]="'https://www.youtube.com/watch?v=' + video.youtubeId"
            target="_blank"
            rel="noopener"
            class="text-sky-400 hover:text-sky-300 font-semibold shrink-0 whitespace-nowrap">
            Ver descenso POV en YouTube ↗
          </a>
        </div>
      </div>
    </div>
  `,
})
export class VideoPlayerModalComponent {
  private readonly sanitizer = inject(DomSanitizer);

  @Input() video: TrailVideoItem | null = null;
  @Output() closed = new EventEmitter<void>();

  get safeEmbedUrl(): SafeResourceUrl | null {
    if (!this.video?.youtubeId) return null;
    return this.sanitizer.bypassSecurityTrustResourceUrl(
      `https://www.youtube.com/embed/${this.video.youtubeId}?autoplay=1&rel=0`
    );
  }
}
