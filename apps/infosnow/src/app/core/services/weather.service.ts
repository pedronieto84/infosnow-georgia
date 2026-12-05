import { Injectable, inject, signal } from '@angular/core';
import { doc, getDoc } from 'firebase/firestore';
import { GEORGIA_RESORTS } from '../data/georgia-resorts.data';
import {
  DailyWeatherPoint,
  HourlyWeatherPoint,
  ResortLiveWeather,
  ResortProfile,
  ResortSlug,
} from '../models/resort.model';
import { FirebaseService } from './firebase.service';

function decodeWmoCode(code: number): { label: string; icon: string } {
  if (code === 0) return { label: 'Despejado', icon: '☀️' };
  if (code >= 1 && code <= 3) return { label: 'Parcialmente nublado', icon: '⛅' };
  if (code === 45 || code === 48) return { label: 'Niebla alpina', icon: '🌫️' };
  if (code >= 51 && code <= 67) return { label: 'Llovizna / Agua nieve', icon: '🌧️' };
  if (code >= 71 && code <= 77) return { label: 'Nevando', icon: '❄️' };
  if (code >= 85 && code <= 86) return { label: 'Chubascos de nieve', icon: '🌨️' };
  if (code >= 95) return { label: 'Tormenta de montaña', icon: '⛈️' };
  return { label: 'Nuboso', icon: '☁️' };
}

function formatDayShortLabel(dateYmd: string, idx: number): string {
  if (idx === 0) return 'Hoy';
  if (idx === 1) return 'Mañana';
  const dt = new Date(`${dateYmd}T12:00:00Z`);
  return dt.toLocaleDateString('es-ES', { weekday: 'short', day: '2-digit', month: '2-digit' });
}

function createEmptyWeather(resort: ResortProfile): ResortLiveWeather {
  const today = new Date().toISOString().slice(0, 10);
  return {
    resortSlug: resort.slug,
    fetchedAtIso: '',
    isLiveApi: false,
    dataSourceLabel: 'Cargando Open-Meteo (14 días) y Firestore...',
    currentTempBaseC: 0,
    currentTempTopC: 0,
    currentHumidityPct: 0,
    currentWindKmh: 0,
    currentSnowBaseCm: 0,
    currentSnowTopCm: 0,
    currentSnowDepthCm: 0,
    currentConditionLabel: 'Consultando API real...',
    currentConditionIcon: '⏳',
    sunlightHoursToday: 0,
    hourly24h: [],
    hourlyByDay: { [today]: [] },
    daily14d: [],
  };
}

@Injectable({ providedIn: 'root' })
export class WeatherService {
  private readonly fb = inject(FirebaseService);

  private readonly weatherMapSignal = signal<Record<ResortSlug, ResortLiveWeather>>({
    gudauri: createEmptyWeather(GEORGIA_RESORTS[0]),
    bakuriani: createEmptyWeather(GEORGIA_RESORTS[1]),
    tetnuldi: createEmptyWeather(GEORGIA_RESORTS[2]),
    hatsvali: createEmptyWeather(GEORGIA_RESORTS[3]),
    goderdzi: createEmptyWeather(GEORGIA_RESORTS[4]),
  });

  public readonly loading = signal<boolean>(false);
  public readonly lastSyncIso = signal<string>('');
  public readonly firestoreSnapshotDate = signal<string>('');
  public readonly weatherByResort = this.weatherMapSignal.asReadonly();

  constructor() {
    void this.refreshAllResorts();
  }

  public async refreshAllResorts(): Promise<void> {
    this.loading.set(true);
    try {
      // 1. Intentar leer snapshot diario persistido en Firestore por la Cloud Function
      await this.tryLoadFirestoreDailySnapshot();

      // 2. Consultar en directo Open-Meteo 14 días (cota base + cota cima) para todas las estaciones
      const results = await Promise.all(
        GEORGIA_RESORTS.map((resort) => this.fetchResortWeather14d(resort))
      );
      const next: Record<ResortSlug, ResortLiveWeather> = { ...this.weatherMapSignal() };
      for (const res of results) {
        if (res) {
          next[res.resortSlug] = res;
        }
      }
      this.weatherMapSignal.set(next);
      this.lastSyncIso.set(new Date().toISOString());
    } finally {
      this.loading.set(false);
    }
  }

  private async tryLoadFirestoreDailySnapshot(): Promise<void> {
    try {
      const snap = await getDoc(doc(this.fb.firestore, 'infosnow_live_state', 'current'));
      if (snap.exists()) {
        const data = snap.data() as { date?: string };
        if (data?.date) {
          this.firestoreSnapshotDate.set(data.date);
        }
      }
    } catch {
      // Silencioso si el snapshot diario aún no se ha desplegado/ejecutado en Firestore
    }
  }

  private async fetchResortWeather14d(resort: ResortProfile): Promise<ResortLiveWeather | null> {
    const baseUrl =
      `https://api.open-meteo.com/v1/forecast` +
      `?latitude=${resort.coordinates.lat}` +
      `&longitude=${resort.coordinates.lon}` +
      `&elevation=${resort.minElevationM}` +
      `&current=temperature_2m,relative_humidity_2m,wind_speed_10m,snow_depth,weather_code` +
      `&daily=temperature_2m_max,temperature_2m_min,snowfall_sum,precipitation_probability_max,wind_speed_10m_max,uv_index_max,sunshine_duration,weather_code` +
      `&hourly=temperature_2m,apparent_temperature,relative_humidity_2m,shortwave_radiation,uv_index,wind_speed_10m,wind_gusts_10m,cloud_cover,visibility,freezing_level_height,snowfall,snow_depth,weather_code` +
      `&timezone=Asia%2FTbilisi` +
      `&forecast_days=14`;

    const topUrl =
      `https://api.open-meteo.com/v1/forecast` +
      `?latitude=${resort.coordinates.lat}` +
      `&longitude=${resort.coordinates.lon}` +
      `&elevation=${resort.maxElevationM}` +
      `&current=temperature_2m,snow_depth` +
      `&hourly=temperature_2m,snow_depth` +
      `&timezone=Asia%2FTbilisi` +
      `&forecast_days=14`;

    try {
      const [baseRes, topRes] = await Promise.all([fetch(baseUrl), fetch(topUrl)]);
      if (!baseRes.ok || !topRes.ok) {
        throw new Error(`HTTP ${baseRes.status}/${topRes.status}`);
      }
      const [baseData, topData] = await Promise.all([baseRes.json(), topRes.json()]);

      const hBase = baseData.hourly || {};
      const hTop = topData.hourly || {};
      const times: string[] = hBase.time || [];
      const hourlyByDay: Record<string, HourlyWeatherPoint[]> = {};

      for (let i = 0; i < times.length; i++) {
        const timeIso = times[i];
        const dateYmd = timeIso.slice(0, 10);
        const wmo = decodeWmoCode(Number(hBase.weather_code?.[i] ?? 1));
        const visMeters = Number(hBase.visibility?.[i] ?? 15000);

        const point: HourlyWeatherPoint = {
          timeIso,
          dateYmd,
          hourLabel: timeIso.slice(11, 16),
          tempBaseC: Number((hBase.temperature_2m?.[i] ?? 0).toFixed(1)),
          tempTopC: Number((hTop.temperature_2m?.[i] ?? hBase.temperature_2m?.[i] ?? 0).toFixed(1)),
          apparentTempC: Number((hBase.apparent_temperature?.[i] ?? 0).toFixed(1)),
          humidityPct: Math.round(Number(hBase.relative_humidity_2m?.[i] ?? 0)),
          shortwaveRadiationWm2: Math.round(Number(hBase.shortwave_radiation?.[i] ?? 0)),
          uvIndex: Number((hBase.uv_index?.[i] ?? 0).toFixed(1)),
          windSpeedKmh: Math.round(Number(hBase.wind_speed_10m?.[i] ?? 0)),
          windGustsKmh: Math.round(Number(hBase.wind_gusts_10m?.[i] ?? 0)),
          cloudCoverPct: Math.round(Number(hBase.cloud_cover?.[i] ?? 0)),
          visibilityKm: Number((visMeters / 1000).toFixed(1)),
          freezingLevelM: Math.round(Number(hBase.freezing_level_height?.[i] ?? 0)),
          snowfallCm: Number((hBase.snowfall?.[i] ?? 0).toFixed(1)),
          snowBaseCm: Math.round(Number(hBase.snow_depth?.[i] ?? 0) * 100),
          snowTopCm: Math.round(Number(hTop.snow_depth?.[i] ?? 0) * 100),
          weatherLabel: wmo.label,
          weatherIcon: wmo.icon,
        };

        if (!hourlyByDay[dateYmd]) hourlyByDay[dateYmd] = [];
        hourlyByDay[dateYmd].push(point);
      }

      const dRaw = baseData.daily || {};
      const dailyDates: string[] = dRaw.time || [];
      const summitDelta = Number(((resort.verticalDropM / 100) * 0.65).toFixed(1));

      const daily14d: DailyWeatherPoint[] = dailyDates.map((date, idx) => {
        const dayHours = hourlyByDay[date] || [];
        const daySnowBaseMax = dayHours.length
          ? Math.max(...dayHours.map((h) => h.snowBaseCm))
          : 0;
        const daySnowTopMax = dayHours.length
          ? Math.max(...dayHours.map((h) => h.snowTopCm))
          : 0;
        const tBaseMin = Number((dRaw.temperature_2m_min?.[idx] ?? 0).toFixed(1));
        const tBaseMax = Number((dRaw.temperature_2m_max?.[idx] ?? 0).toFixed(1));
        const tTopMin = dayHours.length
          ? Math.min(...dayHours.map((h) => h.tempTopC))
          : Number((tBaseMin - summitDelta).toFixed(1));
        const tTopMax = dayHours.length
          ? Math.max(...dayHours.map((h) => h.tempTopC))
          : Number((tBaseMax - summitDelta).toFixed(1));
        const wmo = decodeWmoCode(Number(dRaw.weather_code?.[idx] ?? 1));

        return {
          date,
          dayShortLabel: formatDayShortLabel(date, idx),
          tempBaseMinC: tBaseMin,
          tempBaseMaxC: tBaseMax,
          tempTopMinC: Number(tTopMin.toFixed(1)),
          tempTopMaxC: Number(tTopMax.toFixed(1)),
          snowBaseCm: daySnowBaseMax,
          snowTopCm: daySnowTopMax,
          snowfallSumCm: Number((dRaw.snowfall_sum?.[idx] ?? 0).toFixed(1)),
          precipProbMaxPct: Math.round(Number(dRaw.precipitation_probability_max?.[idx] ?? 0)),
          windMaxKmh: Math.round(Number(dRaw.wind_speed_10m_max?.[idx] ?? 0)),
          uvMax: Number((dRaw.uv_index_max?.[idx] ?? 0).toFixed(1)),
          sunshineHours: Number((Number(dRaw.sunshine_duration?.[idx] ?? 0) / 3600).toFixed(1)),
          weatherLabel: wmo.label,
          weatherIcon: wmo.icon,
        };
      });

      const todayKey = dailyDates[0] || Object.keys(hourlyByDay)[0] || '';
      const hourly24h = hourlyByDay[todayKey] || [];
      const curBase = baseData.current || {};
      const curTop = topData.current || {};
      const curWmo = decodeWmoCode(Number(curBase.weather_code ?? 1));
      const snowBaseCm = Math.round(Number(curBase.snow_depth ?? 0) * 100);
      const snowTopCm = Math.round(Number(curTop.snow_depth ?? 0) * 100);
      const sunlightHoursToday = hourly24h.filter((h) => h.shortwaveRadiationWm2 >= 120).length;

      return {
        resortSlug: resort.slug,
        fetchedAtIso: new Date().toISOString(),
        isLiveApi: true,
        dataSourceLabel: `Open-Meteo Real (Base ${resort.minElevationM}m & Cima ${resort.maxElevationM}m)`,
        currentTempBaseC: Number((curBase.temperature_2m ?? 0).toFixed(1)),
        currentTempTopC: Number((curTop.temperature_2m ?? 0).toFixed(1)),
        currentHumidityPct: Math.round(Number(curBase.relative_humidity_2m ?? 0)),
        currentWindKmh: Math.round(Number(curBase.wind_speed_10m ?? 0)),
        currentSnowBaseCm: snowBaseCm,
        currentSnowTopCm: snowTopCm,
        currentSnowDepthCm: snowTopCm,
        currentConditionLabel: curWmo.label,
        currentConditionIcon: curWmo.icon,
        sunlightHoursToday,
        hourly24h,
        hourlyByDay,
        daily14d,
      };
    } catch {
      return null;
    }
  }
}
