import { CommonModule } from '@angular/common';
import { AfterViewInit, Component, ElementRef, HostListener, Input, OnDestroy, ViewChild, signal } from '@angular/core';

export type DataOriginType = 'real' | 'deducido' | 'inventado';

export type DataOriginSumTone = 'positive' | 'negative' | 'neutral' | 'muted' | 'warning';

export interface DataOriginBreakdownItem {
  label: string;
  text: string;
}

export interface DataOriginSumLine {
  label: string;
  sublabel?: string;
  amount: string;
  tone?: DataOriginSumTone;
}

@Component({
  selector: 'app-data-origin-info',
  standalone: true,
  imports: [CommonModule],
  template: `
    <span
      #triggerRef
      class="inline-flex items-center gap-1 align-middle select-none normal-case tracking-normal font-sans shrink-0"
      (mouseenter)="onMouseEnter()"
      (mouseleave)="onMouseLeave()"
      (focusin)="onFocusIn()"
      (focusout)="onFocusOut($event)"
      (click)="onTriggerClick($event)">

      <span
        *ngIf="showTag"
        class="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold leading-tight shrink-0 whitespace-nowrap border"
        [ngClass]="tagClasses">
        {{ shortTagLabel }}
      </span>

      <button
        type="button"
        [attr.aria-label]="'Origen del dato: ' + (title || badgeLabel)"
        [attr.aria-expanded]="isOpen()"
        class="w-4 h-4 rounded-full inline-flex items-center justify-center font-serif italic font-black text-[10px] leading-none cursor-pointer shrink-0 border transition-transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-offset-base-100"
        [ngClass]="[iconClasses, isPinned() ? 'ring-2 ring-offset-1 ring-offset-base-100 scale-110' : '']">
        i
      </button>

      <span #portalHost style="display: contents;" data-pdf-ignore="true">
        <div
          *ngIf="isOpen()"
          (click)="$event.stopPropagation()"
          class="infosnow-opaque-popup fixed z-[99999] rounded-xl bg-slate-950 border shadow-2xl shadow-black p-3.5 text-left text-[11px] leading-relaxed text-slate-200 space-y-2 normal-case tracking-normal font-sans font-normal not-italic whitespace-normal break-words overflow-x-hidden overflow-y-auto"
          [ngClass]="[panelBorderClass, isPinned() ? 'pointer-events-auto select-text' : 'pointer-events-none']"
          style="white-space: normal; overflow-wrap: break-word;"
          [style.width.px]="coords().width"
          [style.maxHeight.px]="coords().maxHeight"
          [style.top.px]="coords().top"
          [style.left.px]="coords().left"
          [style.transform]="coords().placeAbove ? 'translateY(-100%)' : 'none'">

        <div class="flex items-start justify-between gap-2 border-b border-slate-800 pb-2">
          <span *ngIf="title" class="font-extrabold text-xs text-white min-w-0 flex-1 whitespace-normal break-words leading-snug">
            {{ title }}
          </span>
          <div class="flex items-center gap-1.5 shrink-0">
            <span
              class="inline-flex items-center px-2 py-0.5 rounded-md text-[9px] font-extrabold leading-tight shrink-0 whitespace-nowrap border"
              [ngClass]="tagClasses">
              {{ badgeLabel }}
            </span>
            <button
              *ngIf="isPinned()"
              type="button"
              aria-label="Cerrar desglose"
              (click)="$event.stopPropagation(); unpinAndClose()"
              class="w-4 h-4 rounded-md inline-flex items-center justify-center text-[10px] font-bold text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0">
              ✕
            </button>
          </div>
        </div>

        <div class="space-y-2 whitespace-normal break-words">
          <div
            *ngIf="sumLines && sumLines.length > 0"
            class="infosnow-opaque-subpanel bg-slate-900 border border-slate-700 rounded-lg overflow-hidden">
            <div class="px-2.5 py-1.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-2">
              <span class="font-extrabold text-sky-300 text-[10px] uppercase tracking-wider min-w-0 leading-tight">
                ∑ {{ sumHeaderLabel }}
              </span>
              <span class="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-slate-800 text-slate-300 border border-slate-700 shrink-0 whitespace-nowrap leading-tight">
                {{ sumLines.length }} {{ sumLines.length === 1 ? 'partida' : 'partidas' }}
              </span>
            </div>

            <ul class="divide-y divide-slate-800 m-0 p-0 list-none">
              <li
                *ngFor="let row of sumLines"
                class="px-2.5 py-1.5 flex items-start justify-between gap-3">
                <div class="min-w-0 flex-1 whitespace-normal break-words">
                  <div class="font-semibold text-slate-100 text-[10.5px] leading-snug">
                    {{ row.label }}
                  </div>
                  <div *ngIf="row.sublabel" class="text-[9.5px] text-slate-400 font-mono leading-tight mt-0.5">
                    {{ row.sublabel }}
                  </div>
                </div>
                <span
                  class="font-mono font-bold text-[11px] tabular-nums shrink-0 whitespace-nowrap text-right leading-snug"
                  [ngClass]="getSumToneClass(row.tone)">
                  {{ row.amount }}
                </span>
              </li>
            </ul>

            <div
              *ngIf="sumTotalValue"
              class="infosnow-opaque-popup px-2.5 py-2 bg-slate-950 border-t-2 border-slate-700 flex items-center justify-between gap-3">
              <span class="font-extrabold text-[10.5px] text-white uppercase tracking-wide min-w-0 leading-tight">
                = {{ sumTotalLabel }}
              </span>
              <span
                class="font-mono font-black text-xs tabular-nums shrink-0 whitespace-nowrap"
                [ngClass]="getSumToneClass(sumTotalTone)">
                {{ sumTotalValue }}
              </span>
            </div>
          </div>

          <div
            *ngIf="explanation || (items && items.length > 0)"
            class="infosnow-opaque-subpanel bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-slate-100 leading-snug space-y-1.5 whitespace-normal break-words">
            <div *ngIf="explanation" class="whitespace-normal break-words">
              <span class="font-extrabold text-emerald-300 block text-[10px] uppercase tracking-wider mb-0.5">
                ¿Qué significa esta caja?
              </span>
              <p class="whitespace-normal break-words m-0">{{ explanation }}</p>
            </div>

            <ul
              *ngIf="items && items.length > 0"
              class="space-y-1 text-[10.5px] whitespace-normal break-words"
              [ngClass]="explanation ? 'pt-1.5 border-t border-slate-800' : ''">
              <li *ngFor="let item of items" class="leading-snug whitespace-normal break-words">
                <span class="font-bold text-cyan-300">{{ item.label }}:</span>
                <span class="text-slate-200"> {{ item.text }}</span>
              </li>
            </ul>
          </div>

          <div class="whitespace-normal break-words">
            <span class="font-bold text-slate-400">Origen: </span>
            <span class="text-slate-100">{{ source }}</span>
          </div>

          <div
            *ngIf="formula"
            class="infosnow-opaque-subpanel bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 font-mono text-[10px] text-sky-300 whitespace-normal break-words">
            ∑ {{ formula }}
          </div>

          <div *ngIf="caveat" class="rounded-lg px-2.5 py-1.5 text-[10px] leading-snug border whitespace-normal break-words" [ngClass]="caveatClasses">
            {{ caveat }}
          </div>
        </div>
        </div>
      </span>
    </span>
  `
})
export class DataOriginInfoComponent implements AfterViewInit, OnDestroy {
  private static activeInstance: DataOriginInfoComponent | null = null;

  @Input({ required: true }) originType: DataOriginType = 'real';
  @Input() title = '';
  @Input({ required: true }) source = '';
  @Input() explanation = '';
  @Input() items: readonly DataOriginBreakdownItem[] = [];
  @Input() sumLines: readonly DataOriginSumLine[] = [];
  @Input() sumHeaderLabel = 'Desglose de la suma';
  @Input() sumTotalLabel = 'Total';
  @Input() sumTotalValue = '';
  @Input() sumTotalTone: DataOriginSumTone = 'positive';
  @Input() formula = '';
  @Input() caveat = '';
  @Input() showTag = false;
  @Input() customTag = '';

  @ViewChild('triggerRef', { static: true }) triggerRef!: ElementRef<HTMLElement>;
  @ViewChild('portalHost', { static: true }) portalHost!: ElementRef<HTMLElement>;

  public isOpen = signal<boolean>(false);
  public isPinned = signal<boolean>(false);
  public coords = signal<{ top: number; left: number; width: number; maxHeight: number; placeAbove: boolean }>({
    top: 0,
    left: 0,
    width: 320,
    maxHeight: 500,
    placeAbove: true
  });

  private readonly handleCapturedScroll = (event: Event): void => {
    if (!this.isOpen()) return;
    const target = event?.target as Node | null;
    if (target && this.portalHost?.nativeElement?.contains(target)) {
      return;
    }
    this.onViewportChange();
  };

  ngAfterViewInit(): void {
    this.ensurePortaledToBody();
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('scroll', this.handleCapturedScroll, true);
    }
  }

  ngOnDestroy(): void {
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('scroll', this.handleCapturedScroll, true);
    }
    if (DataOriginInfoComponent.activeInstance === this) {
      DataOriginInfoComponent.activeInstance = null;
    }
    this.portalHost?.nativeElement?.remove();
  }

  private ensurePortaledToBody(): void {
    if (typeof document === 'undefined' || !document.body) return;
    const hostEl = this.portalHost?.nativeElement;
    if (hostEl && hostEl.parentNode !== document.body) {
      document.body.appendChild(hostEl);
    }
  }

  get shortTagLabel(): string {
    if (this.customTag) return this.customTag;
    switch (this.originType) {
      case 'real':
        return 'Real';
      case 'deducido':
        return 'Deducido';
      case 'inventado':
        return 'Inventado';
    }
  }

  get badgeLabel(): string {
    switch (this.originType) {
      case 'real':
        return '● DATO REAL';
      case 'deducido':
        return '◆ DEDUCIDO (CÁLCULO)';
      case 'inventado':
        return '▲ INVENTADO / TEÓRICO';
    }
  }

  get iconClasses(): string {
    switch (this.originType) {
      case 'real':
        return 'bg-emerald-500/20 text-emerald-300 border-emerald-400/60 hover:bg-emerald-500/35 focus:ring-emerald-400';
      case 'deducido':
        return 'bg-sky-500/20 text-sky-300 border-sky-400/60 hover:bg-sky-500/35 focus:ring-sky-400';
      case 'inventado':
        return 'bg-amber-500/25 text-amber-300 border-amber-400/70 hover:bg-amber-500/40 focus:ring-amber-400';
    }
  }

  get tagClasses(): string {
    switch (this.originType) {
      case 'real':
        return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40';
      case 'deducido':
        return 'bg-sky-500/15 text-sky-300 border-sky-500/40';
      case 'inventado':
        return 'bg-amber-500/20 text-amber-300 border-amber-500/50';
    }
  }

  get panelBorderClass(): string {
    switch (this.originType) {
      case 'real':
        return 'border-emerald-500/50';
      case 'deducido':
        return 'border-sky-500/50';
      case 'inventado':
        return 'border-amber-500/60';
    }
  }

  get caveatClasses(): string {
    return this.originType === 'inventado'
      ? 'bg-amber-950 border-amber-500/45 text-amber-200'
      : 'bg-slate-900 border-slate-700 text-amber-200';
  }

  getSumToneClass(tone?: DataOriginSumTone): string {
    switch (tone) {
      case 'positive':
        return 'text-emerald-400';
      case 'negative':
        return 'text-rose-400';
      case 'warning':
        return 'text-amber-300';
      case 'muted':
        return 'text-slate-400';
      case 'neutral':
      default:
        return 'text-sky-300';
    }
  }

  private claimActiveInstance(): void {
    if (DataOriginInfoComponent.activeInstance && DataOriginInfoComponent.activeInstance !== this) {
      DataOriginInfoComponent.activeInstance.unpinAndClose();
    }
    DataOriginInfoComponent.activeInstance = this;
  }

  onMouseEnter(): void {
    if (!this.isOpen()) {
      this.openTooltip();
    }
  }

  onMouseLeave(): void {
    if (!this.isPinned()) {
      this.closeTooltip();
    }
  }

  onFocusIn(): void {
    if (!this.isOpen()) {
      this.openTooltip();
    }
  }

  onFocusOut(event: FocusEvent): void {
    if (this.isPinned()) return;
    const next = event?.relatedTarget as Node | null;
    if (
      next &&
      (this.triggerRef?.nativeElement?.contains(next) ||
        this.portalHost?.nativeElement?.contains(next))
    ) {
      return;
    }
    this.closeTooltip();
  }

  onTriggerClick(event: MouseEvent): void {
    event.stopPropagation();
    this.toggleTooltip();
  }

  openTooltip(): void {
    this.ensurePortaledToBody();
    this.claimActiveInstance();
    this.updatePosition();
    this.isOpen.set(true);
  }

  closeTooltip(): void {
    this.isOpen.set(false);
    if (DataOriginInfoComponent.activeInstance === this && !this.isPinned()) {
      DataOriginInfoComponent.activeInstance = null;
    }
  }

  unpinAndClose(): void {
    this.isPinned.set(false);
    this.closeTooltip();
  }

  toggleTooltip(): void {
    this.ensurePortaledToBody();
    if (!this.isOpen()) {
      this.claimActiveInstance();
      this.isPinned.set(true);
      this.updatePosition();
      this.isOpen.set(true);
    } else if (!this.isPinned()) {
      this.claimActiveInstance();
      this.isPinned.set(true);
      this.updatePosition();
    } else {
      this.unpinAndClose();
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.isOpen()) return;
    const target = event?.target as Node | null;
    if (
      target &&
      (this.triggerRef?.nativeElement?.contains(target) ||
        this.portalHost?.nativeElement?.contains(target))
    ) {
      return;
    }
    this.unpinAndClose();
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.isOpen()) {
      this.unpinAndClose();
    }
  }

  @HostListener('window:scroll')
  @HostListener('window:resize')
  onViewportChange(): void {
    if (!this.isOpen()) return;
    if (this.isPinned()) {
      this.updatePosition();
    } else {
      this.closeTooltip();
    }
  }

  get hasSumBreakdown(): boolean {
    return Boolean(this.sumLines && this.sumLines.length > 0);
  }

  get hasRichExplanation(): boolean {
    return Boolean(this.explanation || (this.items && this.items.length > 0) || this.hasSumBreakdown);
  }

  private updatePosition(): void {
    if (typeof window === 'undefined' || !this.triggerRef?.nativeElement) return;
    const rect = this.triggerRef.nativeElement.getBoundingClientRect();
    const preferredWidth = this.hasSumBreakdown
      ? (window.innerWidth >= 640 ? 440 : 344)
      : this.hasRichExplanation
        ? (window.innerWidth >= 640 ? 420 : 340)
        : (window.innerWidth >= 640 ? 320 : 288);
    const tooltipWidth = Math.min(preferredWidth, window.innerWidth - 24);
    const margin = 12;

    let left = rect.left + rect.width / 2 - tooltipWidth / 2;
    if (left < margin) left = margin;
    if (left + tooltipWidth > window.innerWidth - margin) {
      left = Math.max(margin, window.innerWidth - tooltipWidth - margin);
    }

    const spaceAbove = rect.top - margin;
    const spaceBelow = window.innerHeight - rect.bottom - margin;
    const sumEstimated = this.hasSumBreakdown ? Math.min(500, 190 + this.sumLines.length * 34) : 0;
    const estimatedHeight = Math.max(sumEstimated, this.hasRichExplanation ? 380 : 210);

    const placeAbove = this.hasRichExplanation
      ? (spaceBelow < estimatedHeight && spaceAbove > spaceBelow)
      : (rect.top > 210 && spaceAbove >= 200);
    const top = placeAbove ? rect.top - 8 : rect.bottom + 8;
    const maxHeight = Math.max(200, (placeAbove ? spaceAbove : spaceBelow) - 8);

    this.coords.set({ top, left, width: tooltipWidth, maxHeight, placeAbove });
  }
}
