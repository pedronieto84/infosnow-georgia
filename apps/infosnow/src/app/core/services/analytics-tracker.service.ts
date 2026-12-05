import { Injectable, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { logEvent } from 'firebase/analytics';
import { collection, doc, getDocs, increment, limit, orderBy, query, setDoc } from 'firebase/firestore';
import { filter } from 'rxjs/operators';
import {
  AnalyticsSessionLog,
  DailyAnalyticsSummary,
  PagePerformanceRow,
} from '../models/resort.model';
import { AuthService } from './auth.service';
import { FirebaseService } from './firebase.service';

const STORAGE_LOGS_KEY = 'infosnow_analytics_logs_v1';
const STORAGE_VISITOR_KEY = 'infosnow_visitor_id_v1';

interface RouteLabelEntry {
  match: (path: string) => boolean;
  title: string;
}

const ROUTE_TITLES: RouteLabelEntry[] = [
  { match: (p) => p === '/' || p === '', title: 'Portada & Parte de Nieve' },
  { match: (p) => p.includes('/estacion/gudauri'), title: 'Ficha Gudauri' },
  { match: (p) => p.includes('/estacion/bakuriani'), title: 'Ficha Bakuriani' },
  { match: (p) => p.includes('/estacion/tetnuldi'), title: 'Ficha Tetnuldi' },
  { match: (p) => p.includes('/estacion/hatsvali'), title: 'Ficha Hatsvali' },
  { match: (p) => p.includes('/estacion/goderdzi'), title: 'Ficha Goderdzi' },
  { match: (p) => p.includes('/comparador'), title: 'Comparador & Gráficas' },
  { match: (p) => p.includes('/historico'), title: 'Calendario Histórico & Timeline' },
  { match: (p) => p.includes('/webcams'), title: 'Webcams & Fotos' },
  { match: (p) => p.includes('/videos'), title: 'Videoteca & Descensos POV' },
  { match: (p) => p.includes('/opiniones'), title: 'Opiniones de Usuarios' },
  { match: (p) => p.includes('/comunidad'), title: 'Comunidad & Ski Tinder' },
  { match: (p) => p.includes('/admin'), title: 'Panel Admin & Analítica' },
];

function resolvePageTitle(path: string): string {
  const clean = path.split('?')[0].split('#')[0];
  return ROUTE_TITLES.find((r) => r.match(clean))?.title || `Página (${clean})`;
}

function formatDateYmd(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function buildSeedHistory(): {
  daily: DailyAnalyticsSummary[];
  logs: AnalyticsSessionLog[];
} {
  const today = new Date();
  const daily: DailyAnalyticsSummary[] = [];
  const logs: AnalyticsSessionLog[] = [];
  const samplePaths = [
    '/',
    '/estacion/gudauri',
    '/estacion/bakuriani',
    '/estacion/tetnuldi',
    '/estacion/hatsvali',
    '/estacion/goderdzi',
    '/comparador',
    '/webcams',
    '/videos',
    '/opiniones',
  ];
  const sampleUsers = [
    'visitante@anonimo',
    'giorgi.tbilisi@gmail.com',
    'elena.ski@outlook.com',
    'marko.freeride@gmail.com',
    'sofia.caucasus@yahoo.com',
  ];

  // Histórico simulado de 14 días para demostración cuando el modo Fake está seleccionado.
  for (let i = 13; i >= 0; i--) {
    const dt = new Date(today.getTime() - i * 86400000);
    const ymd = formatDateYmd(dt);
    const wave = Math.sin(i * 0.7) * 28;
    const weekendBoost = dt.getDay() === 0 || dt.getDay() === 6 ? 48 : 0;
    const uniqueUsers = Math.round(92 + wave + weekendBoost + (14 - i) * 3.5);
    const totalSessions = Math.round(uniqueUsers * 1.28);
    const pageViews = Math.round(totalSessions * 3.8);
    const avgSessionSeconds = Math.round(215 + ((i * 19) % 110));
    const totalDwellSeconds = totalSessions * avgSessionSeconds;

    daily.push({
      date: ymd,
      uniqueUsers,
      totalSessions,
      pageViews,
      avgSessionSeconds,
      totalDwellSeconds,
      bounceRatePct: Math.round(22 + (i % 7) * 2.1),
      topResort: i % 3 === 0 ? 'Tetnuldi' : i % 2 === 0 ? 'Bakuriani' : 'Gudauri',
      origin: 'seed',
    });

    for (let k = 0; k < 2; k++) {
      const p = samplePaths[(i + k * 3) % samplePaths.length];
      const u = sampleUsers[(i + k) % sampleUsers.length];
      const dwell = 65 + ((i * 29 + k * 47) % 290);
      logs.push({
        id: `seed-${ymd}-${k}`,
        date: ymd,
        timestampIso: `${ymd}T${String(10 + k * 4).padStart(2, '0')}:24:00.000Z`,
        userEmail: u,
        userRole: u.includes('anonimo') ? 'visitante' : 'usuario',
        path: p,
        pageTitle: resolvePageTitle(p),
        dwellSeconds: dwell,
        device: (i + k) % 3 === 0 ? 'Móvil' : 'Escritorio',
        isLive: false,
      });
    }
  }

  return { daily, logs };
}

@Injectable({ providedIn: 'root' })
export class AnalyticsTrackerService {
  private readonly fb = inject(FirebaseService);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  private readonly seed = buildSeedHistory();
  private readonly liveLogsSignal = signal<AnalyticsSessionLog[]>(this.loadStoredLogs());
  private readonly firestoreLogsSignal = signal<AnalyticsSessionLog[]>([]);

  public readonly dataMode = signal<'real' | 'fake'>('real');
  public readonly firestoreSyncOk = signal<boolean>(false);

  private currentLogId: string | null = null;
  private activePath = '/';
  private pageEnterMs = Date.now();
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private syncTimer: ReturnType<typeof setInterval> | null = null;
  private visitorId = this.getOrCreateVisitorId();

  public setDataMode(mode: 'real' | 'fake'): void {
    this.dataMode.set(mode);
  }

  public readonly realSessionLogs = computed<AnalyticsSessionLog[]>(() => {
    const mergedMap = new Map<string, AnalyticsSessionLog>();
    for (const row of this.firestoreLogsSignal()) {
      if (!row.id.startsWith('seed-')) mergedMap.set(row.id, row);
    }
    for (const row of this.liveLogsSignal()) {
      if (!row.id.startsWith('seed-')) mergedMap.set(row.id, row);
    }
    return [...mergedMap.values()].sort((a, b) => b.timestampIso.localeCompare(a.timestampIso));
  });

  public readonly realLogsCount = computed<number>(() => this.realSessionLogs().length);

  public readonly allSessionLogs = computed<AnalyticsSessionLog[]>(() => {
    if (this.dataMode() === 'fake') {
      return [...this.seed.logs].sort((a, b) => b.timestampIso.localeCompare(a.timestampIso));
    }
    return this.realSessionLogs();
  });

  public readonly anonymousUsersCount = computed<number>(() => {
    const anon = this.allSessionLogs().filter(
      (l) => l.userRole === 'visitante' || l.userEmail.endsWith('@anonimo')
    );
    return new Set(anon.map((l) => l.userEmail || 'visitante@anonimo')).size;
  });

  public readonly authenticatedUsersCount = computed<number>(() => {
    const authed = this.allSessionLogs().filter(
      (l) => l.userRole !== 'visitante' && !l.userEmail.endsWith('@anonimo')
    );
    return new Set(authed.map((l) => l.userEmail)).size;
  });

  public readonly dailyMetrics = computed<DailyAnalyticsSummary[]>(() => {
    if (this.dataMode() === 'fake') {
      return [...this.seed.daily].sort((a, b) => a.date.localeCompare(b.date));
    }

    const byDateLogs = new Map<string, AnalyticsSessionLog[]>();
    for (const l of this.realSessionLogs()) {
      const list = byDateLogs.get(l.date) || [];
      list.push(l);
      byDateLogs.set(l.date, list);
    }

    const result: DailyAnalyticsSummary[] = [];
    for (const [date, dayLogs] of byDateLogs.entries()) {
      const uniqueEmails = new Set(dayLogs.map((l) => l.userEmail || 'visitante'));
      const totalDwellSeconds = dayLogs.reduce((s, l) => s + l.dwellSeconds, 0);
      const totalSessions = Math.max(uniqueEmails.size, dayLogs.length > 0 ? 1 : 0);

      result.push({
        date,
        uniqueUsers: uniqueEmails.size,
        totalSessions,
        pageViews: dayLogs.length,
        avgSessionSeconds: dayLogs.length > 0 ? Math.round(totalDwellSeconds / dayLogs.length) : 0,
        totalDwellSeconds,
        bounceRatePct: dayLogs.length <= 1 ? 100 : Math.max(10, Math.round(100 / dayLogs.length)),
        topResort: this.computeTopResort(dayLogs),
        origin: 'real',
      });
    }

    return result.sort((a, b) => a.date.localeCompare(b.date));
  });

  public readonly pagePerformance = computed<PagePerformanceRow[]>(() => {
    const logs = this.allSessionLogs();
    const map = new Map<string, {
      path: string;
      title: string;
      views: number;
      users: Set<string>;
      totalDwell: number;
      maxDwell: number;
      lastVisit: string;
    }>();

    for (const l of logs) {
      const cleanPath = l.path.split('?')[0].split('#')[0] || '/';
      const existing = map.get(cleanPath) || {
        path: cleanPath,
        title: l.pageTitle || resolvePageTitle(cleanPath),
        views: 0,
        users: new Set<string>(),
        totalDwell: 0,
        maxDwell: 0,
        lastVisit: l.timestampIso,
      };
      existing.views += 1;
      existing.users.add(l.userEmail);
      existing.totalDwell += l.dwellSeconds;
      existing.maxDwell = Math.max(existing.maxDwell, l.dwellSeconds);
      if (l.timestampIso > existing.lastVisit) existing.lastVisit = l.timestampIso;
      map.set(cleanPath, existing);
    }

    return [...map.values()]
      .map((entry) => ({
        path: entry.path,
        title: entry.title,
        views: entry.views,
        uniqueUsers: entry.users.size,
        avgDwellSeconds: entry.views > 0 ? Math.round(entry.totalDwell / entry.views) : 0,
        maxDwellSeconds: entry.maxDwell,
        totalDwellSeconds: entry.totalDwell,
        lastVisitIso: entry.lastVisit,
      }))
      .sort((a, b) => b.views - a.views);
  });

  constructor() {
    this.startTracking();
  }

  private getOrCreateVisitorId(): string {
    if (typeof localStorage === 'undefined') return `v-${Date.now()}`;
    try {
      const existing = localStorage.getItem(STORAGE_VISITOR_KEY);
      if (existing) return existing;
      const created = `visitor-${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(STORAGE_VISITOR_KEY, created);
      return created;
    } catch {
      return `visitor-${Date.now()}`;
    }
  }

  private loadStoredLogs(): AnalyticsSessionLog[] {
    if (typeof localStorage === 'undefined') return [];
    try {
      const raw = localStorage.getItem(STORAGE_LOGS_KEY);
      return raw ? (JSON.parse(raw) as AnalyticsSessionLog[]) : [];
    } catch {
      return [];
    }
  }

  private saveStoredLogs(logs: AnalyticsSessionLog[]): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_LOGS_KEY, JSON.stringify(logs.slice(0, 250)));
    } catch {
      // ignore quota errors
    }
  }

  private computeTopResort(logs: AnalyticsSessionLog[]): string {
    const counts = new Map<string, number>();
    for (const l of logs) {
      for (const name of ['gudauri', 'bakuriani', 'tetnuldi', 'hatsvali', 'goderdzi']) {
        if (l.path.toLowerCase().includes(name)) {
          const cap = name.charAt(0).toUpperCase() + name.slice(1);
          counts.set(cap, (counts.get(cap) || 0) + 1);
        }
      }
    }
    let best = 'Gudauri';
    let max = 0;
    for (const [k, v] of counts.entries()) {
      if (v > max) {
        best = k;
        max = v;
      }
    }
    return best;
  }

  private startTracking(): void {
    if (typeof window === 'undefined') return;

    this.recordPageEnter(this.router.url || '/');
    void this.syncFromFirestore();

    this.router.events
      .pipe(filter((ev): ev is NavigationEnd => ev instanceof NavigationEnd))
      .subscribe((ev) => {
        this.flushActiveDwell(false);
        this.recordPageEnter(ev.urlAfterRedirects || ev.url || '/');
      });

    this.heartbeatTimer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        this.flushActiveDwell(false);
      }
    }, 5000);

    this.syncTimer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void this.syncFromFirestore();
      }
    }, 30000);

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        this.flushActiveDwell(true);
      }
    });

    window.addEventListener('beforeunload', () => {
      this.flushActiveDwell(true);
    });
  }

  private recordPageEnter(path: string): void {
    const now = Date.now();
    const ymd = formatDateYmd(new Date(now));
    const cleanPath = path.split('?')[0].split('#')[0] || '/';
    const id = `pv-${now}-${Math.random().toString(36).slice(2, 7)}`;

    this.currentLogId = id;
    this.activePath = cleanPath;
    this.pageEnterMs = now;

    const user = this.auth.currentUser();
    const userEmail = user?.email || `${this.visitorId}@anonimo`;
    const userRole: AnalyticsSessionLog['userRole'] = this.auth.isAdmin()
      ? 'admin'
      : user
      ? 'usuario'
      : 'visitante';

    const entry: AnalyticsSessionLog = {
      id,
      date: ymd,
      timestampIso: new Date(now).toISOString(),
      userEmail,
      userRole,
      path: cleanPath,
      pageTitle: resolvePageTitle(cleanPath),
      dwellSeconds: 1,
      device: window.innerWidth < 768 ? 'Móvil' : 'Escritorio',
      isLive: true,
    };

    const updated = [entry, ...this.liveLogsSignal()].slice(0, 250);
    this.liveLogsSignal.set(updated);
    this.saveStoredLogs(updated);

    if (this.fb.analytics) {
      try {
        logEvent(this.fb.analytics, 'page_view', {
          page_path: cleanPath,
          page_title: entry.pageTitle,
          user_role: userRole,
        });
      } catch {
        // Ignorar si Firebase Analytics está bloqueado por el navegador
      }
    }

    void this.persistPageViewToFirestore(entry);
  }

  private flushActiveDwell(_closing = false): void {
    if (!this.currentLogId) return;
    const elapsedSec = Math.max(1, Math.round((Date.now() - this.pageEnterMs) / 1000));
    const currentId = this.currentLogId;

    const updated = this.liveLogsSignal().map((item) => {
      if (item.id !== currentId) return item;
      return {
        ...item,
        dwellSeconds: elapsedSec,
      };
    });

    this.liveLogsSignal.set(updated);
    this.saveStoredLogs(updated);

    const activeEntry = updated.find((i) => i.id === currentId);
    if (activeEntry) {
      void this.persistPageViewToFirestore(activeEntry);
    }
  }

  private async persistPageViewToFirestore(entry: AnalyticsSessionLog): Promise<void> {
    try {
      await setDoc(
        doc(this.fb.firestore, 'infosnow_pageviews', entry.id),
        {
          ...entry,
          updatedAtIso: new Date().toISOString(),
        },
        { merge: true }
      );
      await setDoc(
        doc(this.fb.firestore, 'infosnow_daily_metrics', entry.date),
        {
          date: entry.date,
          lastPath: entry.path,
          pageViews: increment(entry.dwellSeconds <= 1 ? 1 : 0),
          updatedAtIso: new Date().toISOString(),
        },
        { merge: true }
      );
      this.firestoreSyncOk.set(true);
    } catch {
      this.firestoreSyncOk.set(false);
    }
  }

  public async syncFromFirestore(): Promise<void> {
    try {
      const q = query(
        collection(this.fb.firestore, 'infosnow_pageviews'),
        orderBy('timestampIso', 'desc'),
        limit(150)
      );
      const snap = await getDocs(q);
      const rows: AnalyticsSessionLog[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data() as Partial<AnalyticsSessionLog>;
        if (d.id && d.path) {
          rows.push({
            id: d.id,
            date: d.date || formatDateYmd(new Date()),
            timestampIso: d.timestampIso || new Date().toISOString(),
            userEmail: d.userEmail || 'visitante@anonimo',
            userRole: d.userRole || 'visitante',
            path: d.path,
            pageTitle: d.pageTitle || resolvePageTitle(d.path),
            dwellSeconds: Number(d.dwellSeconds || 1),
            device: d.device || 'Escritorio',
            isLive: true,
          });
        }
      });
      this.firestoreLogsSignal.set(rows);
      this.firestoreSyncOk.set(true);
    } catch {
      this.firestoreSyncOk.set(false);
    }
  }

  public ngOnDestroy(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
    }
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
    }
  }
}
