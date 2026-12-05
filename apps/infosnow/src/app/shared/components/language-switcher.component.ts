import { CommonModule } from '@angular/common';
import { Component, ElementRef, HostListener, inject, signal } from '@angular/core';
import { LanguageOption, SupportedLangCode, TranslationService } from '../../core/services/translation.service';

@Component({
  selector: 'app-language-switcher',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="relative shrink-0" data-no-translate="true">
      <!-- Top-Left Flags Icon Button -->
      <button
        type="button"
        (click)="open.set(!open())"
        [title]="'Idioma / Language (' + i18n.getCurrentOption().countryLabel + ')'"
        class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900/95 hover:bg-slate-800 border border-slate-700/90 hover:border-sky-400/60 transition-all shadow-md">
        <!-- Active Flag SVG -->
        <span class="w-5 h-3.5 rounded-[3px] overflow-hidden border border-white/20 shrink-0 inline-flex items-center justify-center">
          <ng-container *ngTemplateOutlet="flagSvg; context: { $implicit: i18n.currentLang() }"></ng-container>
        </span>

        <!-- Mini Flags Strip Icon -->
        <span class="hidden sm:inline-flex items-center -space-x-1">
          <span class="w-3 h-2.5 rounded-[2px] overflow-hidden border border-slate-950 inline-flex">
            <ng-container *ngTemplateOutlet="flagSvg; context: { $implicit: 'en' }"></ng-container>
          </span>
          <span class="w-3 h-2.5 rounded-[2px] overflow-hidden border border-slate-950 inline-flex">
            <ng-container *ngTemplateOutlet="flagSvg; context: { $implicit: 'ka' }"></ng-container>
          </span>
        </span>

        <span *ngIf="i18n.translating()" class="loading loading-spinner loading-xs text-sky-400"></span>
        <span class="text-[10px] font-mono font-bold text-slate-300 uppercase">
          {{ i18n.currentLang() === 'zh-CN' ? 'CN' : i18n.currentLang().toUpperCase() }}
        </span>
        <span class="text-[10px] text-sky-400">▾</span>
      </button>

      <!-- Dropdown with Requested 8 Country Flags + Spanish -->
      <div
        *ngIf="open()"
        class="infosnow-opaque-popup absolute left-0 top-full mt-2 w-60 rounded-2xl border border-slate-600 bg-slate-950 shadow-[0_20px_50px_rgba(0,0,0,0.9)] p-1.5 z-[9999] space-y-0.5">
        <div class="px-2.5 py-1.5 text-[10px] font-mono uppercase tracking-wider text-slate-400 border-b border-slate-800 mb-1 flex items-center justify-between">
          <span>🌐 Idioma / Language</span>
          <span *ngIf="i18n.translating()" class="text-sky-300">Traduciendo...</span>
        </div>

        <button
          *ngFor="let lang of i18n.languages"
          type="button"
          (click)="selectLanguage(lang)"
          class="w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors"
          [ngClass]="i18n.currentLang() === lang.code
            ? 'bg-sky-500/20 border border-sky-400/50 text-white'
            : 'hover:bg-slate-800 text-slate-200 border border-transparent'">
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="w-6 h-4 rounded-[3px] overflow-hidden border border-white/20 shrink-0 inline-flex">
              <ng-container *ngTemplateOutlet="flagSvg; context: { $implicit: lang.code }"></ng-container>
            </span>
            <div class="min-w-0 leading-tight">
              <div class="text-xs font-extrabold truncate">{{ lang.countryLabel }}</div>
              <div class="text-[10px] text-slate-400 truncate">{{ lang.nativeName }}</div>
            </div>
          </div>

          <span
            *ngIf="i18n.currentLang() === lang.code"
            class="badge badge-xs badge-info font-mono shrink-0 whitespace-nowrap">
            ✓
          </span>
        </button>
      </div>
    </div>

    <!-- Reusable Crisp Vector SVG Flags -->
    <ng-template #flagSvg let-code>
      <ng-container [ngSwitch]="code">
        <!-- UK -->
        <svg *ngSwitchCase="'en'" viewBox="0 0 60 40" class="w-full h-full">
          <rect width="60" height="40" fill="#012169"/>
          <path d="M0,0 L60,40 M60,0 L0,40" stroke="#fff" stroke-width="8"/>
          <path d="M0,0 L60,40 M60,0 L0,40" stroke="#C8102E" stroke-width="4"/>
          <path d="M30,0 V40 M0,20 H60" stroke="#fff" stroke-width="12"/>
          <path d="M30,0 V40 M0,20 H60" stroke="#C8102E" stroke-width="7"/>
        </svg>

        <!-- Georgia -->
        <svg *ngSwitchCase="'ka'" viewBox="0 0 60 40" class="w-full h-full">
          <rect width="60" height="40" fill="#ffffff"/>
          <path d="M25,0 H35 V40 H25 Z M0,15 H60 V25 H0 Z" fill="#ff0000"/>
          <g fill="#ff0000">
            <path d="M11,4 H14 V11 H11 Z M9,6 H16 V9 H9 Z"/>
            <path d="M46,4 H49 V11 H46 Z M44,6 H51 V9 H44 Z"/>
            <path d="M11,29 H14 V36 H11 Z M9,31 H16 V34 H9 Z"/>
            <path d="M46,29 H49 V36 H46 Z M44,31 H51 V34 H44 Z"/>
          </g>
        </svg>

        <!-- Turkish -->
        <svg *ngSwitchCase="'tr'" viewBox="0 0 60 40" class="w-full h-full">
          <rect width="60" height="40" fill="#E30A17"/>
          <circle cx="24" cy="20" r="10" fill="#ffffff"/>
          <circle cx="26.5" cy="20" r="8" fill="#E30A17"/>
          <polygon points="36,20 40,21.5 38.5,17.5 41.5,15 37.5,15" fill="#ffffff"/>
        </svg>

        <!-- Azeri -->
        <svg *ngSwitchCase="'az'" viewBox="0 0 60 40" class="w-full h-full">
          <rect width="60" height="13.3" y="0" fill="#00B5E2"/>
          <rect width="60" height="13.4" y="13.3" fill="#EF3340"/>
          <rect width="60" height="13.3" y="26.7" fill="#509E2F"/>
          <circle cx="29" cy="20" r="5" fill="#ffffff"/>
          <circle cx="30.8" cy="20" r="4" fill="#EF3340"/>
          <circle cx="35.5" cy="20" r="2" fill="#ffffff"/>
        </svg>

        <!-- Russian -->
        <svg *ngSwitchCase="'ru'" viewBox="0 0 60 40" class="w-full h-full">
          <rect width="60" height="13.3" y="0" fill="#ffffff"/>
          <rect width="60" height="13.4" y="13.3" fill="#0039A6"/>
          <rect width="60" height="13.3" y="26.7" fill="#D52B1E"/>
        </svg>

        <!-- China -->
        <svg *ngSwitchCase="'zh-CN'" viewBox="0 0 60 40" class="w-full h-full">
          <rect width="60" height="40" fill="#DE2910"/>
          <polygon points="12,6 13.8,11.5 19.5,11.5 14.9,14.8 16.6,20.2 12,16.8 7.4,20.2 9.1,14.8 4.5,11.5 10.2,11.5" fill="#FFDE00"/>
          <circle cx="23" cy="6" r="1.5" fill="#FFDE00"/>
          <circle cx="26" cy="10" r="1.5" fill="#FFDE00"/>
          <circle cx="26" cy="15" r="1.5" fill="#FFDE00"/>
          <circle cx="23" cy="19" r="1.5" fill="#FFDE00"/>
        </svg>

        <!-- Iran -->
        <svg *ngSwitchCase="'fa'" viewBox="0 0 60 40" class="w-full h-full">
          <rect width="60" height="13.3" y="0" fill="#239F40"/>
          <rect width="60" height="13.4" y="13.3" fill="#ffffff"/>
          <rect width="60" height="13.3" y="26.7" fill="#DA0000"/>
          <circle cx="30" cy="20" r="4" fill="none" stroke="#DA0000" stroke-width="1.6"/>
          <line x1="30" y1="15.5" x2="30" y2="24.5" stroke="#DA0000" stroke-width="1.4"/>
        </svg>

        <!-- Saudi Arabia -->
        <svg *ngSwitchCase="'ar'" viewBox="0 0 60 40" class="w-full h-full">
          <rect width="60" height="40" fill="#006C35"/>
          <path d="M16,14 H44 M18,19 H42" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>
          <path d="M16,27 H42 L45,25" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" fill="none"/>
        </svg>

        <!-- España (Original) -->
        <svg *ngSwitchDefault viewBox="0 0 60 40" class="w-full h-full">
          <rect width="60" height="10" y="0" fill="#AA151B"/>
          <rect width="60" height="20" y="10" fill="#F1BF00"/>
          <rect width="60" height="10" y="30" fill="#AA151B"/>
        </svg>
      </ng-container>
    </ng-template>
  `,
})
export class LanguageSwitcherComponent {
  public readonly i18n = inject(TranslationService);
  private readonly host = inject(ElementRef<HTMLElement>);

  public open = signal<boolean>(false);

  public selectLanguage(lang: LanguageOption): void {
    this.open.set(false);
    void this.i18n.setLanguage(lang.code);
  }

  @HostListener('document:click', ['$event'])
  public onDocumentClick(ev: MouseEvent): void {
    if (!this.open()) return;
    if (!this.host.nativeElement.contains(ev.target as Node)) {
      this.open.set(false);
    }
  }
}
