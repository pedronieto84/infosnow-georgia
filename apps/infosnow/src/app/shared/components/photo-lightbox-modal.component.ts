import { CommonModule } from '@angular/common';
import { Component, EventEmitter, HostListener, Input, Output, signal } from '@angular/core';

export interface LightboxPhotoItem {
  url: string;
  title: string;
  subtitle?: string;
  badge?: string;
}

@Component({
  selector: 'app-photo-lightbox-modal',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div
      *ngIf="items.length > 0 && currentItem"
      (click)="close()"
      class="fixed inset-0 z-[1050] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-6">
      <div
        (click)="$event.stopPropagation()"
        class="w-full max-w-7xl 2xl:max-w-[88vw] rounded-2xl border border-sky-500/35 bg-slate-900 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        <!-- Header -->
        <div class="px-4 py-3 border-b border-slate-800 bg-slate-950/90 flex items-center justify-between gap-3">
          <div class="min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <span *ngIf="currentItem.badge" class="badge badge-info badge-xs font-mono shrink-0 whitespace-nowrap">
                {{ currentItem.badge }}
              </span>
              <span class="badge badge-success badge-xs font-mono shrink-0 whitespace-nowrap">
                InfoSnow · Vista Local
              </span>
              <span class="text-[11px] font-mono text-slate-400">
                {{ activeIndex + 1 }} / {{ items.length }}
              </span>
            </div>
            <h3 class="text-sm sm:text-base font-extrabold text-white mt-0.5 truncate">
              {{ currentItem.title }}
            </h3>
            <p *ngIf="currentItem.subtitle" class="text-[11px] text-slate-400 truncate">
              {{ currentItem.subtitle }}
            </p>
          </div>

          <div class="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              (click)="cycleZoom()"
              class="btn btn-xs btn-outline btn-info font-mono whitespace-nowrap">
              🔍 {{ zoom() }}x
            </button>
            <button
              type="button"
              (click)="close()"
              class="btn btn-sm btn-circle btn-ghost text-slate-300 hover:text-white">
              ✕
            </button>
          </div>
        </div>

        <!-- Main Image Canvas -->
        <div class="relative flex-1 bg-slate-950 overflow-auto flex items-center justify-center min-h-[320px] max-h-[68vh] p-2">
          <img
            [src]="currentItem.url"
            [alt]="currentItem.title"
            [style.transform]="'scale(' + zoom() + ')'"
            class="max-h-[64vh] w-auto object-contain rounded-xl transition-transform duration-200 select-none" />

          <button
            *ngIf="items.length > 1"
            type="button"
            (click)="prev()"
            aria-label="Foto anterior"
            class="absolute left-3 top-1/2 -translate-y-1/2 btn btn-circle btn-sm bg-slate-950/85 border border-slate-700 text-white hover:border-sky-400">
            ‹
          </button>

          <button
            *ngIf="items.length > 1"
            type="button"
            (click)="next()"
            aria-label="Siguiente foto"
            class="absolute right-3 top-1/2 -translate-y-1/2 btn btn-circle btn-sm bg-slate-950/85 border border-slate-700 text-white hover:border-sky-400">
            ›
          </button>
        </div>

        <!-- Thumbnail Strip -->
        <div
          *ngIf="items.length > 1"
          class="px-3 py-2.5 border-t border-slate-800 bg-slate-950/90 flex items-center gap-2 overflow-x-auto no-scrollbar">
          <button
            *ngFor="let item of items; let i = index"
            type="button"
            (click)="selectIndex(i)"
            class="shrink-0 w-16 h-11 rounded-lg overflow-hidden border-2 transition-all"
            [ngClass]="i === activeIndex ? 'border-sky-400 scale-105' : 'border-transparent opacity-60 hover:opacity-100'">
            <img [src]="item.url" [alt]="item.title" class="w-full h-full object-cover" />
          </button>
        </div>
      </div>
    </div>
  `,
})
export class PhotoLightboxModalComponent {
  @Input() items: LightboxPhotoItem[] = [];
  @Input() activeIndex = 0;
  @Output() closed = new EventEmitter<void>();
  @Output() indexChange = new EventEmitter<number>();

  public zoom = signal<number>(1);

  get currentItem(): LightboxPhotoItem | null {
    return this.items[this.activeIndex] || null;
  }

  public close(): void {
    this.zoom.set(1);
    this.closed.emit();
  }

  public cycleZoom(): void {
    const cur = this.zoom();
    this.zoom.set(cur === 1 ? 1.5 : cur === 1.5 ? 2.2 : 1);
  }

  public selectIndex(i: number): void {
    this.activeIndex = i;
    this.zoom.set(1);
    this.indexChange.emit(i);
  }

  public prev(): void {
    if (this.items.length === 0) return;
    const nextIdx = (this.activeIndex - 1 + this.items.length) % this.items.length;
    this.selectIndex(nextIdx);
  }

  public next(): void {
    if (this.items.length === 0) return;
    const nextIdx = (this.activeIndex + 1) % this.items.length;
    this.selectIndex(nextIdx);
  }

  @HostListener('document:keydown', ['$event'])
  public onKeydown(ev: KeyboardEvent): void {
    if (this.items.length === 0) return;
    if (ev.key === 'Escape') this.close();
    else if (ev.key === 'ArrowLeft') this.prev();
    else if (ev.key === 'ArrowRight') this.next();
  }
}
