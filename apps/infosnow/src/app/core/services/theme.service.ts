import { Injectable, computed, signal } from '@angular/core';
import { Chart, Plugin } from 'chart.js';

export type ThemeMode = 'night' | 'day';

const STORAGE_THEME_KEY = 'infosnow_theme_mode_v1';

const infosnowChartThemePlugin: Plugin = {
  id: 'infosnowDayThemeAdapter',
  beforeUpdate(chart) {
    if (typeof document === 'undefined') return;
    const isDay = document.documentElement.classList.contains('theme-day');
    const legendLabels = chart.options?.plugins?.legend?.labels as { color?: string } | undefined;
    if (legendLabels) {
      legendLabels.color = isDay ? '#1e293b' : '#cbd5e1';
    }
    const scales = chart.options?.scales as Record<string, {
      ticks?: { color?: string };
      grid?: { color?: string };
      title?: { display?: boolean; color?: string };
    }> | undefined;
    if (scales) {
      for (const scale of Object.values(scales)) {
        if (!scale) continue;
        if (scale.ticks) {
          scale.ticks.color = isDay ? '#334155' : '#94a3b8';
        }
        if (scale.grid) {
          scale.grid.color = isDay ? 'rgba(148, 163, 184, 0.25)' : 'rgba(51, 65, 85, 0.3)';
        }
        if (scale.title?.display) {
          scale.title.color = isDay ? '#334155' : '#94a3b8';
        }
      }
    }
  },
};

Chart.register(infosnowChartThemePlugin);

@Injectable({ providedIn: 'root' })
export class ThemeService {
  public readonly mode = signal<ThemeMode>(this.loadInitialTheme());
  public readonly isDay = computed<boolean>(() => this.mode() === 'day');

  constructor() {
    this.applyThemeToDocument(this.mode());
  }

  public toggleTheme(): void {
    this.setTheme(this.mode() === 'day' ? 'night' : 'day');
  }

  public setTheme(next: ThemeMode): void {
    this.mode.set(next);
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_THEME_KEY, next);
      } catch {
        // Ignorar errores de cuota/privacidad en localStorage
      }
    }
    this.applyThemeToDocument(next);
  }

  private loadInitialTheme(): ThemeMode {
    if (typeof localStorage === 'undefined') return 'night';
    try {
      const saved = localStorage.getItem(STORAGE_THEME_KEY);
      return saved === 'day' ? 'day' : 'night';
    } catch {
      return 'night';
    }
  }

  private applyThemeToDocument(theme: ThemeMode): void {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.classList.remove('theme-day', 'theme-night');
    root.classList.add(theme === 'day' ? 'theme-day' : 'theme-night');
    root.setAttribute('data-theme', theme === 'day' ? 'winter' : 'night');

    Chart.defaults.color = theme === 'day' ? '#334155' : '#cbd5e1';
    for (const instance of Object.values(Chart.instances || {})) {
      instance?.update('none');
    }
  }
}
