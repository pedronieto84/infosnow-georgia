import rawMtaCatalog from './mta-scraped-catalog.json';
import rawMtaTrailMaps from './mta-trail-maps.json';
import rawHistoricalSnow from './historical-snow-archive.json';
import {
  InsuranceOption,
  ResortProfile,
  ResortSlug,
  ResortWebcam,
  SkiLift,
  SkipassTier,
  SkiTrail,
  TrailDifficulty,
  TrailVideoItem,
} from '../models/resort.model';

export interface MtaMapFeature {
  id: string;
  kind: 'trail' | 'lift' | 'warning' | 'text';
  geometryKind: string;
  points: number[][];
  anchorModes: string[];
  name: string;
  difficulty: string;
  liftType: string;
  status: string;
  skiAreaKey: string | null;
  poiCategory: string | null;
  hasArtificialSnowmaking: boolean;
}

export interface MtaResortVectorMap {
  width: number;
  height: number;
  image: string;
  features: MtaMapFeature[];
}

export interface HistoricalSeasonRecord {
  id: string;
  label: string;
  startDate: string;
  endDate: string;
  estimatedOpenDate: string;
  estimatedCloseDate: string;
  peakSnowCm: number;
  avgSnowCm: number;
  daysWithSnow25Cm: number;
  days: Record<string, number>;
}

export interface HistoricalResortArchive {
  slug: ResortSlug;
  name: string;
  referenceElevationM: number;
  avgOpenMmDd: string;
  avgCloseMmDd: string;
  avgSeasonDays: number;
  peakRecordCm: number;
  seasons: HistoricalSeasonRecord[];
  averageByMmDd: Record<string, number>;
}

export const MTA_TRAIL_MAPS = (rawMtaTrailMaps as unknown as {
  scrapedAt: string;
  source: string;
  maps: Record<ResortSlug, MtaResortVectorMap>;
});

export const HISTORICAL_SNOW_ARCHIVE = (rawHistoricalSnow as unknown as {
  syncedAt: string;
  source: string;
  note: string;
  resorts: Record<ResortSlug, HistoricalResortArchive>;
});

export const GEL_TO_EUR_RATE = 0.34; // 1 GEL ≈ 0.34 EUR (referencia orientativa)

interface RawLift {
  name?: string;
  area?: string;
  type?: string;
  sourceType?: string;
  length?: string;
  capacity?: string;
  stationElevations?: string;
  duration?: string;
  durationMin?: string;
  durationMax?: string;
  hours?: string;
  weekendHours?: string;
  notes?: string;
}

interface RawTrail {
  name?: string;
  area?: string;
  difficulty?: string;
  length?: string;
  difficultySource?: string;
  accessLifts?: string;
  snowmaking?: string;
  notes?: string;
}

interface RawAsset {
  name?: string;
  effectiveStatus?: string;
  nightLighting?: boolean;
  type?: string;
}

interface RawResortEntry {
  lifts: RawLift[];
  trails: RawTrail[];
  operationalInventory?: { assets?: RawAsset[] };
  maps?: { full?: string[]; preview?: string[] };
  videos?: string[];
  galleryImages?: string[];
}

interface RawCatalog {
  scrapedAt: string;
  source: string;
  resorts: Record<string, RawResortEntry>;
  webcams: Array<{
    id: string;
    name: string;
    description: string;
    imageUrl: string;
    resortName: string;
    resortSlug: string;
  }>;
}

const CATALOG = rawMtaCatalog as unknown as RawCatalog;

const YOUTUBE_LIBRARY: Record<ResortSlug, TrailVideoItem[]> = {
  gudauri: [
    {
      id: 'yt-gud-1',
      title: 'Gudauri Top to Bottom (Sadzele -> Pirveli)',
      sourceType: 'youtube',
      youtubeId: 'WWiSVbipKlg',
      durationLabel: '08:42',
      author: 'Caucasus Ride POV',
      perspective: 'POV Casco',
    },
    {
      id: 'yt-gud-2',
      title: 'Gudaura 1 & 2 Piste Run (Top to Bottom)',
      sourceType: 'youtube',
      youtubeId: '0eQTYBgMGoY',
      durationLabel: '06:15',
      author: 'Gudauri Ski POV',
      perspective: 'POV Casco',
    },
    {
      id: 'yt-gud-3',
      title: 'Gudauri Glorious Sunshine 2km On & Off-Piste',
      sourceType: 'youtube',
      youtubeId: 'pK7C6dNoRng',
      durationLabel: '05:24',
      author: 'Alpine Georgia',
      perspective: 'Freeride',
    },
    {
      id: 'yt-gud-4',
      title: 'Gudauri Carving 110 km/h (Kudebi / Soliko)',
      sourceType: 'youtube',
      youtubeId: 'I_bUQe9Cn9w',
      durationLabel: '04:18',
      author: 'Kudebi Express',
      perspective: 'POV Casco',
    },
  ],
  bakuriani: [
    {
      id: 'yt-bak-1',
      title: 'Bakuriani Didveli Top to Bottom',
      sourceType: 'youtube',
      youtubeId: 'L6fd3vBD9Z4',
      durationLabel: '05:45',
      author: 'Bakuriani Rider',
      perspective: 'POV Casco',
    },
    {
      id: 'yt-bak-2',
      title: 'Bakuriani Kokhta - Mitarbi Full Circuit',
      sourceType: 'youtube',
      youtubeId: 'ppEI3sHNCFg',
      durationLabel: '07:10',
      author: 'Trialeti Ski',
      perspective: 'POV Casco',
    },
    {
      id: 'yt-bak-3',
      title: 'Kokhta Bakuriani - Top To Bottom Red/Black',
      sourceType: 'youtube',
      youtubeId: 'cvbKDXP9JTc',
      durationLabel: '04:55',
      author: 'Caucasus Carving',
      perspective: 'POV Casco',
    },
    {
      id: 'yt-bak-4',
      title: 'Mitarbi Sunny Trails Descent',
      sourceType: 'youtube',
      youtubeId: '6trEwVTh4kU',
      durationLabel: '06:02',
      author: 'SnowGeorgia',
      perspective: 'POV Casco',
    },
  ],
  tetnuldi: [
    {
      id: 'yt-tet-1',
      title: 'Tetnuldi Top to Bottom Alpine Bowls',
      sourceType: 'youtube',
      youtubeId: '4UaRugzwzxw',
      durationLabel: '09:12',
      author: 'Svaneti Powder',
      perspective: 'Freeride',
    },
    {
      id: 'yt-tet-2',
      title: 'Awesome Freeride & Piste in Tetnuldi, Mestia',
      sourceType: 'youtube',
      youtubeId: 'lY1-SMqBc5o',
      durationLabel: '06:48',
      author: 'Mestia Backcountry',
      perspective: 'Freeride',
    },
    {
      id: 'yt-tet-3',
      title: 'Svaneti Freeskiing Tetnuldi Chvabiani',
      sourceType: 'youtube',
      youtubeId: 'liAXLo3IhX0',
      durationLabel: '07:34',
      author: 'Caucasus Freeride',
      perspective: 'POV Casco',
    },
  ],
  hatsvali: [
    {
      id: 'yt-hat-1',
      title: 'Hatsvali Ski Resort Mestia 4K Drone & Forest Trails',
      sourceType: 'youtube',
      youtubeId: '4Q0AXe3eB60',
      durationLabel: '04:20',
      author: 'Svaneti Aerials',
      perspective: 'Dron 4K',
    },
    {
      id: 'yt-hat-2',
      title: 'Skiing in Mestia: Hatsvali Zuruldi Ridge',
      sourceType: 'youtube',
      youtubeId: 'oKrIOVdaMQM',
      durationLabel: '05:50',
      author: 'Georgian Trails',
      perspective: 'POV Casco',
    },
    {
      id: 'yt-hat-3',
      title: 'Mestia Hatsvali Forest Red/Black Run',
      sourceType: 'youtube',
      youtubeId: 'yLhI2VtbZio',
      durationLabel: '04:40',
      author: 'Snow Time GE',
      perspective: 'POV Casco',
    },
  ],
  goderdzi: [
    {
      id: 'yt-god-1',
      title: 'Goderdzi Top To Bottom (Zanka & Iaila)',
      sourceType: 'youtube',
      youtubeId: 'UF5iWXxKyno',
      durationLabel: '06:28',
      author: 'Adjara Powder',
      perspective: 'POV Casco',
    },
    {
      id: 'yt-god-2',
      title: 'Powder Day in Goderdzi, Georgia',
      sourceType: 'youtube',
      youtubeId: 'vER7kPxHj54',
      durationLabel: '05:14',
      author: 'BlackSea Alps',
      perspective: 'Freeride',
    },
    {
      id: 'yt-god-3',
      title: 'Cat Ski & Piste Paradise of Goderdzi',
      sourceType: 'youtube',
      youtubeId: 'wS8lu6Sml-Q',
      durationLabel: '06:50',
      author: 'CatSki Georgia',
      perspective: 'Freeride',
    },
  ],
};

function parseLengthMeters(rawLen?: string): number {
  if (!rawLen) return 1100;
  const clean = rawLen.toLowerCase().trim();
  const num = parseFloat(clean.replace(',', '.').replace(/[^\d.]/g, ''));
  if (Number.isNaN(num) || num <= 0) return 1100;
  if (clean.includes('km')) return Math.round(num * 1000);
  if (num < 15) return Math.round(num * 1000);
  return Math.round(num);
}

function parseElevations(raw?: string): { min: number; max: number } {
  if (!raw) return { min: 1900, max: 2400 };
  const cleaned = raw.replace(/(\d)\.(\d{3})/g, '$1$2');
  const nums = [...cleaned.matchAll(/\d{4}/g)].map((m) => parseInt(m[0], 10));
  if (nums.length >= 2) {
    return { min: Math.min(nums[0], nums[1]), max: Math.max(nums[0], nums[1]) };
  }
  if (nums.length === 1) {
    return { min: nums[0], max: nums[0] };
  }
  return { min: 1900, max: 2400 };
}

function normalizeDifficulty(rawDiff?: string, diffSource?: string): {
  difficulty: TrailDifficulty;
  label: string;
} {
  const src = (diffSource || rawDiff || 'Blue').trim();
  const lower = src.toLowerCase();
  if (lower.includes('/') || lower === 'mixed') {
    return { difficulty: 'mixed', label: src === 'mixed' ? 'Azul / Roja' : src };
  }
  if (lower.includes('green') || lower === 'easy') {
    return { difficulty: 'green', label: 'Verde' };
  }
  if (lower.includes('blue') || lower === 'medium') {
    return { difficulty: 'blue', label: 'Azul' };
  }
  if (lower.includes('red') || lower === 'difficult') {
    return { difficulty: 'red', label: 'Roja' };
  }
  if (lower.includes('black') || lower === 'expert') {
    return { difficulty: 'black', label: 'Negra' };
  }
  return { difficulty: 'blue', label: 'Azul' };
}

function normalizeLiftType(rawType?: string): SkiLift['type'] {
  const t = (rawType || '').toLowerCase();
  if (t.includes('gondola') || t.includes('cable')) return 'Telecabina';
  if (t.includes('chair')) return 'Telesilla';
  if (t.includes('magic') || t.includes('carpet')) return 'Cinta';
  return 'Telesquí';
}

function inferBakurianiSector(accessLifts?: string, name?: string): string {
  const ref = `${accessLifts || ''} ${name || ''}`.toLowerCase();
  if (ref.includes('kokhta') || ref.includes('moguli')) return 'Kokhta';
  if (ref.includes('mitarbi') || ref.includes('tuba')) return 'Mitarbi';
  return 'Didveli';
}

function findAssetMeta(entry: RawResortEntry, itemName: string): RawAsset | undefined {
  const target = itemName.toLowerCase().trim();
  return entry.operationalInventory?.assets?.find(
    (a) => (a.name || '').toLowerCase().trim() === target
  );
}

function buildTrails(
  resortSlug: ResortSlug,
  entry: RawResortEntry,
  areaFilter?: (t: RawTrail) => boolean
): SkiTrail[] {
  const rawTrails = areaFilter ? entry.trails.filter(areaFilter) : entry.trails;
  const videos = YOUTUBE_LIBRARY[resortSlug];
  const mp4 = entry.videos?.[0];

  return rawTrails.map((t, idx) => {
    const name = (t.name || `Pista ${idx + 1}`).trim();
    const { difficulty, label } = normalizeDifficulty(t.difficulty, t.difficultySource);
    const lengthMeters = parseLengthMeters(t.length);
    const asset = findAssetMeta(entry, name);
    const sector =
      resortSlug === 'bakuriani'
        ? inferBakurianiSector(t.accessLifts, name)
        : (t.area || resortSlug.toUpperCase()).trim();

    const baseVideo = videos[idx % videos.length];
    const video: TrailVideoItem =
      idx === 0 && mp4
        ? {
            id: `${resortSlug}-mta-official-${idx}`,
            title: `Descenso Oficial MTA · ${name}`,
            sourceType: 'mp4',
            mp4Url: mp4,
            youtubeId: baseVideo.youtubeId,
            durationLabel: '01:30',
            author: 'MTA Georgia Official',
            perspective: 'Oficial MTA',
          }
        : {
            ...baseVideo,
            id: `${resortSlug}-trail-vid-${idx}`,
            title: `${name} (${label}) · ${baseVideo.title}`,
          };

    // Estado real extraído directamente del operationalInventory de mta.ski (sin datos inventados)
    const isRealOpen = asset?.effectiveStatus === 'OPEN';

    return {
      id: `${resortSlug}-trail-${idx + 1}`,
      resortSlug,
      name,
      sector,
      difficulty,
      difficultyLabel: label,
      lengthMeters,
      lengthDisplay: lengthMeters >= 1000 ? `${(lengthMeters / 1000).toFixed(2)} km` : `${lengthMeters} m`,
      accessLifts: (t.accessLifts || 'Principal').trim(),
      snowmaking: (t.snowmaking || 'No especificado').trim(),
      status: isRealOpen ? 'ABIERTA' : 'CERRADA',
      nightSkiing: Boolean(asset?.nightLighting),
      notes: (t.notes || (!isRealOpen ? 'Cerrada en el último parte oficial de mta.ski' : '')).trim(),
      video,
    };
  });
}

function buildLifts(
  resortSlug: ResortSlug,
  entry: RawResortEntry,
  areaFilter?: (l: RawLift) => boolean
): SkiLift[] {
  const rawLifts = areaFilter ? entry.lifts.filter(areaFilter) : entry.lifts;
  return rawLifts.map((l, idx) => {
    const name = (l.name || `Remonte ${idx + 1}`).trim();
    const { min, max } = parseElevations(l.stationElevations);
    const asset = findAssetMeta(entry, name);
    const isRealOpen = asset?.effectiveStatus === 'OPEN';

    return {
      id: `${resortSlug}-lift-${idx + 1}`,
      resortSlug,
      name,
      sector: (l.area || resortSlug).trim(),
      type: normalizeLiftType(l.sourceType || l.type),
      sourceType: (l.sourceType || l.type || 'Chairlift').trim(),
      lengthDisplay: (l.length || '—').trim(),
      capacity: l.capacity ? `${l.capacity} pers.` : '—',
      minElevationM: min,
      maxElevationM: max,
      stationElevationsRaw: (l.stationElevations || `${min}m - ${max}m`).trim(),
      duration: (l.durationMin || l.durationMax || l.duration || '6-9 min').trim(),
      hours: (l.hours || '10:00–16:00').trim(),
      status: isRealOpen ? 'ABIERTO' : 'CERRADO',
    };
  });
}

export function toLocalMtaMediaUrl(remoteUrl?: string): string {
  if (!remoteUrl) return '';
  if (remoteUrl.startsWith('/mta-media/')) return remoteUrl;
  const idx = remoteUrl.lastIndexOf('/media/');
  if (idx !== -1) {
    const file = remoteUrl.slice(idx + 7).split('?')[0];
    if (file) return `/mta-media/${file}`;
  }
  return remoteUrl;
}

function mapGalleryUrls(urls?: string[]): string[] {
  return (urls || []).map((u) => toLocalMtaMediaUrl(u)).filter(Boolean);
}

function buildWebcams(resortSlug: ResortSlug, mtaSlug: string): ResortWebcam[] {
  return CATALOG.webcams
    .filter((w) => {
      if (resortSlug === 'tetnuldi') return w.resortSlug === 'mestia' && w.name.toLowerCase().includes('tetnuldi');
      if (resortSlug === 'hatsvali') return w.resortSlug === 'mestia' && w.name.toLowerCase().includes('hatsvali');
      return w.resortSlug === mtaSlug;
    })
    .map((w) => ({
      id: w.id,
      name: w.name,
      resortSlug,
      resortName: w.resortName,
      imageUrl: toLocalMtaMediaUrl(w.imageUrl),
      elevationLabel:
        w.name.includes('KUDEBI') ? '3.006 m' :
        w.name.includes('SOLIKO') ? '2.728 m' :
        w.name.includes('Tetnuldi') ? '2.600 m' :
        w.name.includes('Hatsvali') ? '2.345 m' :
        w.name.includes('Didveli') ? '2.161 m' :
        w.name.includes('Zanka') ? '2.024 m' : '2.180 m',
    }));
}

const SHARED_INSURANCE_PLANS: InsuranceOption[] = [
  {
    provider: 'MTA Ski Patrol (Incluido en Forfait)',
    planName: 'Rescate Básico en Pista Balizada',
    pricePerDayGel: 0,
    coversOnPiste: true,
    coversFreerideHeli: false,
    maxMedicalEur: 0,
    emergencyPhone: '112 / +995 32 200 40 40',
    notes: 'Cubre primeros auxilios y evacuación hasta la base en pistas abiertas balizadas; no cubre hospitalización ni fuera de pista.',
  },
  {
    provider: 'TBC Insurance Georgia',
    planName: 'Winter Ski & Snow Active',
    pricePerDayGel: 12,
    coversOnPiste: true,
    coversFreerideHeli: false,
    maxMedicalEur: 30000,
    emergencyPhone: '+995 32 250 11 11',
    notes: 'Cobertura médica en clínicas locales de Gudauri/Bakuriani/Tbilisi, traslado en ambulancia y daños a terceros.',
  },
  {
    provider: 'Aldagi / GPI Holding',
    planName: 'Caucasus Freeride & Heli-Rescue Pro',
    pricePerDayGel: 24,
    coversOnPiste: true,
    coversFreerideHeli: true,
    maxMedicalEur: 50000,
    emergencyPhone: '+995 32 244 49 99',
    notes: 'Obligatorio recomendado para Tetnuldi, Goderdzi y fuera de pista en Kobi/Sadzele: incluye evacuación en helicóptero.',
  },
];

function buildMultiResortPassTiers(dayAdultForeign: number, dayAdultLocal: number, includeNight = false): SkipassTier[] {
  const tiers: SkipassTier[] = [
    {
      modality: 'Forfait 1 Día Completo',
      category: 'Adulto',
      foreignerGel: dayAdultForeign,
      residentGel: dayAdultLocal,
      notes: 'Acceso ilimitado a todos los remontes operativos en horario diurno (10:00–16:00/17:00).',
    },
    {
      modality: 'Forfait 1 Día Infantil (6–12 años)',
      category: 'Infantil (6-12)',
      foreignerGel: Math.round(dayAdultForeign * 0.5),
      residentGel: Math.round(dayAdultLocal * 0.5),
      notes: 'Tarifa reducida al 50% presentando documento de identidad.',
    },
    {
      modality: 'Menores de 6 años (<6)',
      category: 'Bebé (<6)',
      foreignerGel: 0,
      residentGel: 0,
      notes: 'Gratis acompañados de adulto con forfait válido.',
    },
    {
      modality: 'Bono 6 Días Consecutivos',
      category: 'Adulto',
      foreignerGel: Math.round(dayAdultForeign * 4.54),
      residentGel: Math.round(dayAdultLocal * 4.55),
      notes: 'Ahorro aproximado del 24% respecto a pases diarios individuales.',
    },
    {
      modality: 'MultiSki 7 Días (Todas las estaciones MTA)',
      category: 'Multi-Estación',
      foreignerGel: 630,
      residentGel: 480,
      notes: 'Válido indistintamente en Gudauri, Bakuriani, Tetnuldi, Hatsvali y Goderdzi.',
    },
    {
      modality: 'MultiSki 10 Días (Todas las estaciones MTA)',
      category: 'Multi-Estación',
      foreignerGel: 865,
      residentGel: 650,
      notes: 'Uso flexible durante toda la temporada en las 5 estaciones.',
    },
    {
      modality: 'Season Pass MultiSki (Temporada Completa)',
      category: 'Multi-Estación',
      foreignerGel: 1000,
      residentGel: 1000,
      notes: 'Tarifa única anual para todas las estaciones de Georgia gestionadas por MTA.',
    },
    {
      modality: 'Tarjeta Recargable MultiCard (Soporte)',
      category: 'Extra / Nocturno',
      foreignerGel: 5,
      residentGel: 5,
      notes: 'Soporte plástico RFID reutilizable requerido para cargar cualquier forfait MTA.',
    },
  ];
  if (includeNight) {
    tiers.splice(4, 0, {
      modality: 'Esquí Nocturno (Pistas Iluminadas)',
      category: 'Extra / Nocturno',
      foreignerGel: 70,
      residentGel: 50,
      notes: 'Viernes, sábados y festivos de invierno (aprox. 19:00–22:00).',
    });
  }
  return tiers;
}

const gudauriRaw = CATALOG.resorts['gudauri-kobi'];
const mestiaRaw = CATALOG.resorts['mestia'];
const bakurianiRaw = CATALOG.resorts['bakuriani'];
const goderdziRaw = CATALOG.resorts['goderdzi'];

const gudauriTrails = buildTrails('gudauri', gudauriRaw);
const bakurianiTrails = buildTrails('bakuriani', bakurianiRaw);
const tetnuldiTrails = buildTrails('tetnuldi', mestiaRaw, (t) => (t.area || '').toLowerCase() === 'tetnuldi');
const hatsvaliTrails = buildTrails('hatsvali', mestiaRaw, (t) => (t.area || '').toLowerCase() === 'hatsvali');
const goderdziTrails = buildTrails('goderdzi', goderdziRaw);

function calcCatalogKm(trails: SkiTrail[]): number {
  const totalMeters = trails.reduce((sum, t) => sum + t.lengthMeters, 0);
  return Math.round((totalMeters / 1000) * 100) / 100;
}

function calcOpenKm(trails: SkiTrail[]): number {
  const openMeters = trails
    .filter((t) => t.status === 'ABIERTA')
    .reduce((sum, t) => sum + t.lengthMeters, 0);
  return Math.round((openMeters / 1000) * 100) / 100;
}

export const GEORGIA_RESORTS: ResortProfile[] = [
  {
    slug: 'gudauri',
    mtaSlug: 'gudauri-kobi',
    name: 'Gudauri',
    georgianName: 'გუდაური',
    region: 'Mtskheta-Mtianeti (Gran Cáucaso)',
    mountainRange: 'Gran Cáucaso · Paso de Jvari',
    tagline: 'La capital alpina del Cáucaso: grandes desniveles sin árboles y conexión Kobi.',
    description:
      'Estación insignia de Georgia gestionada por MTA a 120 km al norte de Tiflis. Dispone de 21 remontes oficiales (incluyendo el sistema de telecabinas Poma hasta Kobi y remontes a 3.279 m en Sadzele), 36 pistas balizadas en catálogo MTA y un dominio mundialmente famoso para freeride y heliski.',
    coordinates: { lat: 42.477, lon: 44.476, svgX: 468, svgY: 158 },
    minElevationM: 1989,
    maxElevationM: 3279,
    verticalDropM: 1290,
    officialCatalogKm: calcCatalogKm(gudauriTrails),
    commercialSkiableKm: 75,
    openKmToday: calcOpenKm(gudauriTrails),
    snowBaseCm: 0,
    snowTopCm: 0,
    snowQuality: 'Polvo / Dura',
    avalancheRisk: { level: 3, label: '3 / 5 Notable en cotas >2.800 m fuera de pista' },
    roadAccess: 'Carretera Militar Georgiana (E117) abierta; cadenas/4x4 recomendados en Kobi.',
    seasonWindow: 'Promedio histórico: 20 Dic – 13 May (Open-Meteo ERA5)',
    officialMapFullUrl: toLocalMtaMediaUrl(gudauriRaw.maps?.full?.[0] || ''),
    officialMapPreviewUrl: toLocalMtaMediaUrl(gudauriRaw.maps?.preview?.[0] || ''),
    heroImageUrl: toLocalMtaMediaUrl(gudauriRaw.galleryImages?.[0] || 'https://mta.ski/media/gallery-988ad068defb4dce82b59c3fa2e04ccf.jpg'),
    galleryImages: mapGalleryUrls(gudauriRaw.galleryImages),
    webcams: buildWebcams('gudauri', 'gudauri-kobi'),
    trails: gudauriTrails,
    lifts: buildLifts('gudauri', gudauriRaw),
    videos: YOUTUBE_LIBRARY.gudauri,
    skipassTiers: buildMultiResortPassTiers(120, 90, true),
    accommodationsAvgGel: { budget: 135, midRange: 310, luxury: 620 },
    accommodations: [
      {
        name: 'Gudauri Lodge (Ski-in / Ski-out)',
        zone: 'Upper Gudauri · 2.150 m',
        type: 'Hotel 5★ / Spa',
        pricePerNightGel: 640,
        distanceToLifts: 'Acceso directo a pistas (0 m)',
        highlights: 'Spa panorámico, piscina interior climatizada, guarda-esquís calefactado y restaurante gourmet.',
      },
      {
        name: 'New Gudauri Suites & Loft 2 (Aparthotel)',
        zone: 'New Gudauri · Telecabina Gudaura',
        type: 'Aparthotel Ski-in/out',
        pricePerNightGel: 320,
        distanceToLifts: '80 m de Telecabina Gudaura',
        highlights: 'Apartamentos modernos con cocina, alquiler de material en planta baja y zona après-ski.',
      },
      {
        name: 'Marco Polo Hotel Gudauri',
        zone: 'Lower Gudauri · Pirveli',
        type: 'Hotel 5★ / Spa',
        pricePerNightGel: 490,
        distanceToLifts: '50 m de Telesilla Pirveli',
        highlights: 'Clásico de Gudauri con bolera, pistas de tenis cubiertas, piscina y zona infantil.',
      },
      {
        name: 'Alpina Hotel & Guesthouse',
        zone: 'Upper Gudauri',
        type: 'Guesthouse / Chalet',
        pricePerNightGel: 145,
        distanceToLifts: '250 m a remonte Shino',
        highlights: 'Alojamiento acogedor con media pensión casera georgiana y terraza al sol.',
      },
    ],
    kindergarten: {
      available: true,
      facilityName: 'New Gudauri Kids Club & Atrium Baby Snow Park',
      ageRange: '2 a 7 años',
      hourlyPriceGel: 50,
      fullDayPriceGel: 240,
      magicCarpets: 'Cintas infantiles en New Gudauri, Zuma, Bombora y Beibi (100–317 m)',
      schedule: '09:30 – 17:00 todos los días',
      notes: 'Guardería interior con juegos y canguro bilingüe + jardín de nieve exterior con monitores infantiles.',
    },
    skiSchools: [
      {
        name: 'Gudauri Info / Official Ski School',
        phone: '+995 555 777 414',
        languages: 'Español (bajo reserva), Inglés, Georgiano, Ruso',
        private1hGel: 250,
        group2hGel: 160,
        kidsCourseNote: 'Grupos reducidos infantiles (2–4 niños) desde 440 GEL por bloque.',
        website: 'https://www.gudauriski.com',
      },
      {
        name: 'WinterGudauri Ski & Snowboard Academy',
        phone: '+995 511 717 923',
        languages: 'Inglés, Ruso, Georgiano',
        private1hGel: 280,
        group2hGel: 180,
        kidsCourseNote: 'Clases de iniciación desde los 3 años en zona Pirveli / Zuma.',
        website: 'https://wintergudauri.com',
      },
      {
        name: 'Gudauri.com Certified Instructors & Freeride',
        phone: '+995 595 967 500',
        languages: 'Inglés, Francés, Georgiano, Ruso',
        private1hGel: 290,
        group2hGel: 195,
        kidsCourseNote: 'Especialistas en seguridad avalanchas (DVA) y cursos intensivos de fin de semana.',
        website: 'https://www.gudauri.com',
      },
    ],
    insurancePlans: SHARED_INSURANCE_PLANS,
    restaurantCountTotal: 34,
    restaurantAvgMealGel: 52,
    restaurants: [
      {
        name: 'Drunk Cherry (New Gudauri)',
        location: 'Plaza de New Gudauri · Base Telecabina',
        elevationM: 2182,
        cuisine: 'Georgiana moderna & Grill Alpino',
        avgMealGel: 55,
        specialty: 'Khinkali de cordero, hamburguesa del Cáucaso y vino caliente (Glühwein).',
        googleUrl: 'https://www.google.com/maps/search/?api=1&query=Drunk+Cherry+New+Gudauri+Georgia',
      },
      {
        name: 'Vitamin Gudauri Lounge',
        location: 'Cota intermedia · Estación Soliko / Gudaura',
        elevationM: 2728,
        cuisine: 'Terraza de altura & Música DJ',
        avgMealGel: 65,
        specialty: 'Tacos alpinos, sopas calientes, cerveza artesanal y vistas a Sadzele.',
        googleUrl: 'https://www.google.com/maps/search/?api=1&query=Vitamin+Gudauri+Georgia',
      },
      {
        name: 'Restaurant Gamarjoba',
        location: 'Old Gudauri · Carretera principal',
        elevationM: 2020,
        cuisine: 'Tradicional Georgiana',
        avgMealGel: 38,
        specialty: 'Khachapuri Imeruli/Adjari recién horneado, Ostri y Chakhokhbili.',
        googleUrl: 'https://www.google.com/maps/search/?api=1&query=Restaurant+Gamarjoba+Gudauri+Georgia',
      },
      {
        name: 'Kudebi Hut 3006',
        location: 'Cima Monte Kudebi',
        elevationM: 3006,
        cuisine: 'Cafetería panorámica de altura',
        avgMealGel: 42,
        specialty: 'Chocolate caliente, té de montaña georgiano y sándwiches de energía.',
        googleUrl: 'https://www.google.com/maps/search/?api=1&query=Kudebi+Hut+3006+Gudauri+Georgia',
      },
    ],
    highlights: [
      'Mayor dominio esquiable de Georgia (36 pistas oficiales + freeride hasta Kobi)',
      'Cota máxima de 3.279 m en Sadzele con vistas al Monte Kazbek (5.054 m)',
      'Esquí nocturno iluminado en Pirveli los fines de semana',
      'Conectado con Kobi mediante modernas telecabinas panorámicas de 10 plazas',
    ],
    distanceFromTbilisi: '120 km (2h 05m en coche por E117)',
  },
  {
    slug: 'bakuriani',
    mtaSlug: 'bakuriani',
    name: 'Bakuriani',
    georgianName: 'ბაკურიანი',
    region: 'Samtskhe-Javakheti (Garganta de Borjomi)',
    mountainRange: 'Cáucaso Menor · Cordillera Trialeti',
    tagline: 'Estación familiar entre bosques de pinos, sede de Mundiales FIS y zonas Didveli, Kokhta y Mitarbi.',
    description:
      'La estación histórica de Georgia, rodeada de densos pinares en el Cáucaso Menor. Combina zonas suaves ideales para debutantes y niños (Didveli y 25 Ski Park) con trazados técnicos de Copa del Mundo en Kokhta y Mitarbi. Fue sede del Campeonato Mundial de Freestyle Ski & Snowboard FIS 2023.',
    coordinates: { lat: 41.749, lon: 43.532, svgX: 386, svgY: 232 },
    minElevationM: 1641,
    maxElevationM: 2702,
    verticalDropM: 1061,
    officialCatalogKm: calcCatalogKm(bakurianiTrails),
    commercialSkiableKm: 29,
    openKmToday: calcOpenKm(bakurianiTrails),
    snowBaseCm: 0,
    snowTopCm: 0,
    snowQuality: 'Dura / Pisada',
    avalancheRisk: { level: 1, label: '1 / 5 Riesgo bajo (entorno boscoso controlado)' },
    roadAccess: 'Autovía Tbilisi–Khashuri + carretera Borjomi–Bakuriani 100% asfaltada y limpia.',
    seasonWindow: 'Promedio histórico: 25 Dic – 13 Abr (Open-Meteo ERA5)',
    officialMapFullUrl: toLocalMtaMediaUrl(bakurianiRaw.maps?.full?.[0] || ''),
    officialMapPreviewUrl: toLocalMtaMediaUrl(bakurianiRaw.maps?.preview?.[0] || ''),
    officialVideoMp4Url: bakurianiRaw.videos?.[0],
    heroImageUrl: toLocalMtaMediaUrl(bakurianiRaw.galleryImages?.[0] || 'https://mta.ski/media/0efffb6b93bd40f397d7e363c5989c7d.jpg'),
    galleryImages: mapGalleryUrls(bakurianiRaw.galleryImages),
    webcams: buildWebcams('bakuriani', 'bakuriani'),
    trails: bakurianiTrails,
    lifts: buildLifts('bakuriani', bakurianiRaw),
    videos: [
      ...(bakurianiRaw.videos?.[0]
        ? [
            {
              id: 'mta-bak-official',
              title: 'Vídeo Oficial MTA · Invierno en Bakuriani',
              sourceType: 'mp4' as const,
              mp4Url: bakurianiRaw.videos[0],
              durationLabel: '01:15',
              author: 'MTA Georgia Official',
              perspective: 'Oficial MTA' as const,
            },
          ]
        : []),
      ...YOUTUBE_LIBRARY.bakuriani,
    ],
    skipassTiers: buildMultiResortPassTiers(100, 75, true),
    accommodationsAvgGel: { budget: 110, midRange: 250, luxury: 460 },
    accommodations: [
      {
        name: 'Rooms Hotel Kokhta',
        zone: 'Base de Kokhta-Mitarbi',
        type: 'Hotel 5★ / Spa',
        pricePerNightGel: 510,
        distanceToLifts: 'Acceso directo a telesilla Kokhta',
        highlights: 'Diseño alpino premiado, chimenea central, spa y guardería de equipos.',
      },
      {
        name: 'Bakuriani Inn Resort & Spa',
        zone: 'Centro Bakuriani / Didveli',
        type: 'Hotel Boutique',
        pricePerNightGel: 280,
        distanceToLifts: 'Shuttle gratuito cada 20 min a Didveli',
        highlights: 'Piscina interior, kids club completo y desayuno buffet incluido.',
      },
      {
        name: 'Didveli Residence Apartments',
        zone: 'Sector Didveli',
        type: 'Aparthotel Ski-in/out',
        pricePerNightGel: 210,
        distanceToLifts: '150 m de Telecabina Nodo (Didveli)',
        highlights: 'Ideal familias con cocina equipada y vistas a la pista iluminada.',
      },
      {
        name: 'Villa Pinewood Guesthouse',
        zone: 'Bosque de Bakuriani',
        type: 'Guesthouse / Chalet',
        pricePerNightGel: 115,
        distanceToLifts: '400 m de 25 Ski Park',
        highlights: 'Cabaña de madera tradicional con comida casera y alquiler de trineos.',
      },
    ],
    kindergarten: {
      available: true,
      facilityName: 'Bakuriani Snow Kids & 25 Ski Park Wonderland',
      ageRange: '2 a 10 años',
      hourlyPriceGel: 40,
      fullDayPriceGel: 185,
      magicCarpets: 'Parque infantil "25 Ski Park", cintas en Didveli y trineo alpino (Toboggan)',
      schedule: '09:30 – 17:30 todos los días',
      notes: 'La mejor estación de Georgia para familias: pistas de trineo, patinaje sobre hielo, paseos a caballo y ludotecas hoteleras.',
    },
    skiSchools: [
      {
        name: 'Bakuriani Ski Academy (Didveli)',
        phone: '+995 599 421 810',
        languages: 'Inglés, Georgiano, Ruso',
        private1hGel: 180,
        group2hGel: 130,
        kidsCourseNote: 'Cursos de iniciación muy seguros en Didveli y 25 Ski Park.',
        website: 'https://mta.ski/en/resorts/bakuriani',
      },
      {
        name: 'European School Ski Camp Bakuriani',
        phone: '+995 597 999 614',
        languages: 'Inglés, Georgiano',
        private1hGel: 200,
        group2hGel: 145,
        kidsCourseNote: 'Campus infantil de invierno con alojamiento, monitores y actividades.',
        website: 'https://europeanschool.ge',
      },
      {
        name: 'Kokhta Pro Instructors',
        phone: '+995 577 314 220',
        languages: 'Inglés, Ruso, Georgiano',
        private1hGel: 210,
        group2hGel: 150,
        kidsCourseNote: 'Técnica avanzada de carving y moguls en Kokhta-Mitarbi.',
        website: 'https://mta.ski/en/resorts/bakuriani',
      },
    ],
    insurancePlans: SHARED_INSURANCE_PLANS,
    restaurantCountTotal: 28,
    restaurantAvgMealGel: 40,
    restaurants: [
      {
        name: 'Restaurant Kokhta Terrace',
        location: 'Base de Kokhta',
        elevationM: 1725,
        cuisine: 'Georgiana contemporánea',
        avgMealGel: 50,
        specialty: 'Trucha del río Borjomi a la brasa, Ojakhuri y vino Saperavi.',
        googleUrl: 'https://www.google.com/maps/search/?api=1&query=Kokhta+Terrace+Bakuriani+Georgia',
      },
      {
        name: 'Taverna Mimino',
        location: 'Centro de Bakuriani',
        elevationM: 1700,
        cuisine: 'Tradicional Samtskhe-Javakheti',
        avgMealGel: 35,
        specialty: 'Khachapuri Meskhuri, Khinkali artesanal y mermelada de piñas de pino.',
        googleUrl: 'https://www.google.com/maps/search/?api=1&query=Mimino+Bakuriani+Georgia',
      },
      {
        name: 'Didveli Panorama Funicular Café',
        location: 'Estación superior Funicular Didveli',
        elevationM: 2500,
        cuisine: 'Cafetería alpina & Snacks',
        avgMealGel: 38,
        specialty: 'Sopas calientes, crepes, té con miel de pino y vistas 360°.',
        googleUrl: 'https://www.google.com/maps/search/?api=1&query=Didveli+Funicular+Cafe+Bakuriani+Georgia',
      },
      {
        name: 'Restaurant Sazandari',
        location: 'Zona Didveli',
        elevationM: 1854,
        cuisine: 'Asador Georgiano',
        avgMealGel: 42,
        specialty: 'Mtsvadi (brochetas a la leña), Lobio en olla de barro y pan Shotis.',
        googleUrl: 'https://www.google.com/maps/search/?api=1&query=Restaurant+Sazandari+Bakuriani+Georgia',
      },
    ],
    highlights: [
      '100% de pistas en Didveli equipadas con cañones de innivación artificial',
      'Sector familiar con funicular panorámico, toboggan y pista de patinaje',
      'Esquí nocturno diario en Telecabina Nodo (10:00–22:00)',
      '26 pistas repartidas en 3 sectores: Didveli, Kokhta y Mitarbi',
    ],
    distanceFromTbilisi: '185 km (2h 40m por autopista S1)',
  },
  {
    slug: 'tetnuldi',
    mtaSlug: 'mestia',
    name: 'Tetnuldi',
    georgianName: 'თეთნულდი',
    region: 'Samegrelo-Alta Svaneti (Mestia)',
    mountainRange: 'Gran Cáucaso · Glaciar Tetnuldi',
    tagline: 'Gigantescos valles alpinos hasta 3.168 m y la meca del freeride y el descenso de 9,5 km.',
    description:
      'Ubicada a 15 km de la mítica Mestia entre torres medievales de Svaneti (Patrimonio UNESCO). Tetnuldi alcanza los 3.168 m con 5 modernos remontes Poma y pistas interminables sobre palas anchas y vírgenes. Sede habitual del Freeride World Tour Qualifier.',
    coordinates: { lat: 43.033, lon: 42.893, svgX: 342, svgY: 104 },
    minElevationM: 2265,
    maxElevationM: 3168,
    verticalDropM: 903,
    officialCatalogKm: calcCatalogKm(tetnuldiTrails),
    commercialSkiableKm: 30,
    openKmToday: calcOpenKm(tetnuldiTrails),
    snowBaseCm: 0,
    snowTopCm: 0,
    snowQuality: 'Polvo',
    avalancheRisk: { level: 3, label: '3 / 5 Notable en caras norte y couloirs fuera de pista' },
    roadAccess: 'Acceso Mestia–Tetnuldi (15 km) en vehículos 4x4 obligatorios en invierno.',
    seasonWindow: 'Promedio histórico: 01 Dic – 15 May (Open-Meteo ERA5)',
    officialMapFullUrl: toLocalMtaMediaUrl(mestiaRaw.maps?.full?.[0] || ''),
    officialMapPreviewUrl: toLocalMtaMediaUrl(mestiaRaw.maps?.preview?.[0] || ''),
    officialVideoMp4Url: mestiaRaw.videos?.[0],
    heroImageUrl: toLocalMtaMediaUrl(mestiaRaw.galleryImages?.[0] || 'https://mta.ski/media/gallery-76b1917461e64e63a7294cb77c9583c2.jpg'),
    galleryImages: mapGalleryUrls(mestiaRaw.galleryImages),
    webcams: buildWebcams('tetnuldi', 'mestia'),
    trails: tetnuldiTrails,
    lifts: buildLifts('tetnuldi', mestiaRaw, (l) => (l.area || '').toLowerCase() === 'tetnuldi'),
    videos: [
      ...(mestiaRaw.videos?.[0]
        ? [
            {
              id: 'mta-tet-official',
              title: 'Vídeo Oficial MTA · Svaneti (Tetnuldi & Hatsvali)',
              sourceType: 'mp4' as const,
              mp4Url: mestiaRaw.videos[0],
              durationLabel: '01:25',
              author: 'MTA Georgia Official',
              perspective: 'Oficial MTA' as const,
            },
          ]
        : []),
      ...YOUTUBE_LIBRARY.tetnuldi,
    ],
    skipassTiers: buildMultiResortPassTiers(100, 70, false),
    accommodationsAvgGel: { budget: 95, midRange: 210, luxury: 360 },
    accommodations: [
      {
        name: 'Hotel Posta Mestia',
        zone: 'Centro de Mestia',
        type: 'Hotel Boutique',
        pricePerNightGel: 340,
        distanceToLifts: '25 min en 4x4 a Tetnuldi / 10 min a Hatsvali',
        highlights: 'Hotel boutique con vistas a torres Svan, sauna finlandesa y restaurante de autor.',
      },
      {
        name: 'Hotel Tetnuldi',
        zone: 'Colina panorámica Mestia',
        type: 'Hotel Boutique',
        pricePerNightGel: 240,
        distanceToLifts: '20 min en 4x4 a base Chvabiani',
        highlights: 'Vistas directas al Monte Ushba y Tetnuldi, guarda-esquís y traslados diarios a pistas.',
      },
      {
        name: 'Svaneti Stone Tower Guesthouse',
        zone: 'Mestia / Barrio Laghami',
        type: 'Guesthouse / Chalet',
        pricePerNightGel: 95,
        distanceToLifts: 'Transporte 4x4 concertado por los anfitriones',
        highlights: 'Desayuno y cena tradicional Svaneti incluidos, hospitalidad familiar auténtica.',
      },
    ],
    kindergarten: {
      available: false,
      facilityName: 'Clases Privadas Infantiles en Base Chvabiani (sin guardería cerrada)',
      ageRange: '4 a 12 años (con instructor privado)',
      hourlyPriceGel: 90,
      fullDayPriceGel: 260,
      magicCarpets: 'Telesquí suave Tsaldashi (550 m) en sector medio',
      schedule: '10:00 – 16:00',
      notes: 'Tetnuldi es una estación de alta montaña y freeride; no dispone de guardería interior dedicada (mejor Hatsvali o instructores privados en Mestia).',
    },
    skiSchools: [
      {
        name: 'Svaneti Guides & Tetnuldi Ski School',
        phone: '+995 595 224 190',
        languages: 'Inglés, Georgiano, Ruso',
        private1hGel: 240,
        group2hGel: 170,
        kidsCourseNote: 'Clases técnicas y guías de montaña UIAGM para freeride en Mestia.',
        website: 'https://mta.ski/en/resorts/mestia',
      },
      {
        name: 'Mestia Freeride Collective',
        phone: '+995 591 804 512',
        languages: 'Inglés, Alemán, Georgiano',
        private1hGel: 260,
        group2hGel: 190,
        kidsCourseNote: 'Cursos de avalancha, arva-pala-sonda y guiado a Ushguli / Adishi.',
        website: 'https://mta.ski/en/resorts/mestia',
      },
    ],
    insurancePlans: SHARED_INSURANCE_PLANS,
    restaurantCountTotal: 14,
    restaurantAvgMealGel: 38,
    restaurants: [
      {
        name: 'Base Chvabiani Alpine Café',
        location: 'Base Telesilla Chvabiani',
        elevationM: 2270,
        cuisine: 'Montaña Svan & Cafetería',
        avgMealGel: 38,
        specialty: 'Kubdari caliente (empanada Svan de carne especiada), té de montaña y sopa Kharcho.',
        googleUrl: 'https://www.google.com/maps/search/?api=1&query=Tetnuldi+Ski+Resort+Chvabiani+Cafe+Mestia+Georgia',
      },
      {
        name: 'Café Laila Mestia',
        location: 'Plaza Seti · Mestia',
        elevationM: 1428,
        cuisine: 'Tradicional Svaneti',
        avgMealGel: 42,
        specialty: 'Tashmijabi (puré de patata con queso Sulguni fundido), Kubdari y Chacha artesanal.',
        googleUrl: 'https://www.google.com/maps/search/?api=1&query=Cafe+Laila+Mestia+Georgia',
      },
      {
        name: 'Restaurant Sunseti',
        location: 'Centro Mestia',
        elevationM: 1450,
        cuisine: 'Georgiana y Europea',
        avgMealGel: 45,
        specialty: 'Carnes a la brasa, platos vegetarianos y vinos de Kakheti.',
        googleUrl: 'https://www.google.com/maps/search/?api=1&query=Restaurant+Sunseti+Mestia+Georgia',
      },
    ],
    highlights: [
      'Forfait único de Mestia válido simultáneamente en Tetnuldi y Hatsvali',
      'Pistas anchas de hasta 9,5 km de descenso encadenado sin aglomeraciones',
      'Nieve seca de altísima calidad por encima de los 2.265 m hasta abril',
      'Sede de competiciones internacionales Freeride World Tour Qualifier',
    ],
    distanceFromTbilisi: '455 km (7h 30m en coche o 1h en vuelo Vanilla Sky desde Natakhtari a Mestia)',
  },
  {
    slug: 'hatsvali',
    mtaSlug: 'mestia',
    name: 'Hatsvali',
    georgianName: 'ჰაწვალი',
    region: 'Samegrelo-Alta Svaneti (Mestia)',
    mountainRange: 'Gran Cáucaso · Cresta de Zuruldi',
    tagline: 'Esquí entre abetos centenarios conectado directamente desde el centro de Mestia por telecabina.',
    description:
      'La estación gemela de Tetnuldi en el corazón de Svaneti. Conectada directamente con el pueblo de Mestia mediante el telesilla Shgedi (1.428 m → 1.898 m) y rematada por la telecabina Zuruldi hasta 2.345 m. Famosa por su bosque de coníferas ideal en días de viento o mala visibilidad y por el restaurante panorámico Zuruldi frente al Monte Ushba.',
    coordinates: { lat: 43.027, lon: 42.748, svgX: 312, svgY: 116 },
    minElevationM: 1428,
    maxElevationM: 2348,
    verticalDropM: 920,
    officialCatalogKm: calcCatalogKm(hatsvaliTrails),
    commercialSkiableKm: 10,
    openKmToday: calcOpenKm(hatsvaliTrails),
    snowBaseCm: 0,
    snowTopCm: 0,
    snowQuality: 'Polvo / Dura',
    avalancheRisk: { level: 2, label: '2 / 5 Limitado (pistas protegidas por bosque denso)' },
    roadAccess: 'Acceso directo a pie al telesilla Shgedi en Mestia o carretera de 8 km hasta Hatsvali.',
    seasonWindow: 'Promedio histórico: 04 Dic – 15 May (Open-Meteo ERA5)',
    officialMapFullUrl: toLocalMtaMediaUrl(mestiaRaw.maps?.full?.[1] || mestiaRaw.maps?.full?.[0] || ''),
    officialMapPreviewUrl: toLocalMtaMediaUrl(mestiaRaw.maps?.preview?.[1] || mestiaRaw.maps?.preview?.[0] || ''),
    officialVideoMp4Url: mestiaRaw.videos?.[0],
    heroImageUrl: toLocalMtaMediaUrl(mestiaRaw.galleryImages?.[3] || 'https://mta.ski/media/d4a029b27d434309a788995bdeced4a6.jpg'),
    galleryImages: mapGalleryUrls(mestiaRaw.galleryImages?.slice(2)),
    webcams: buildWebcams('hatsvali', 'mestia'),
    trails: hatsvaliTrails,
    lifts: buildLifts('hatsvali', mestiaRaw, (l) => (l.area || '').toLowerCase() !== 'tetnuldi'),
    videos: YOUTUBE_LIBRARY.hatsvali,
    skipassTiers: buildMultiResortPassTiers(100, 70, false),
    accommodationsAvgGel: { budget: 90, midRange: 195, luxury: 330 },
    accommodations: [
      {
        name: 'Hatsvali Lodge (Base Telesilla)',
        zone: 'Hatsvali · 1.868 m',
        type: 'Aparthotel Ski-in/out',
        pricePerNightGel: 245,
        distanceToLifts: 'Acceso directo a Telecabina Zuruldi',
        highlights: 'Dormir rodeado de pinos con vistas directas al mítico pico Ushba.',
      },
      {
        name: 'Hotel Banguriani Mestia',
        zone: 'Mestia · Cerca de Shgedi',
        type: 'Hotel Boutique',
        pricePerNightGel: 190,
        distanceToLifts: '300 m del telesilla de conexión Shgedi',
        highlights: 'Desayuno panorámico, habitaciones familiares y alquiler de material.',
      },
      {
        name: 'Koshki Guesthouse',
        zone: 'Mestia Centro',
        type: 'Guesthouse / Chalet',
        pricePerNightGel: 90,
        distanceToLifts: '500 m de Shgedi',
        highlights: 'Casa tradicional con torre Svan privada y cocina casera.',
      },
    ],
    kindergarten: {
      available: true,
      facilityName: 'Zona Debutantes Sabavshvo (Hatsvali)',
      ageRange: '3 a 10 años',
      hourlyPriceGel: 45,
      fullDayPriceGel: 170,
      magicCarpets: 'Pistas verdes Sabavshvo y Sabavshvo 2 (390–411 m) junto a la base',
      schedule: '10:00 – 16:00 (fines de semana hasta 17:00)',
      notes: 'Zona tranquila y protegida del viento, mucho más accesible para niños que Tetnuldi.',
    },
    skiSchools: [
      {
        name: 'Hatsvali Local Ski Instructors',
        phone: '+995 598 412 308',
        languages: 'Inglés, Georgiano, Ruso',
        private1hGel: 180,
        group2hGel: 120,
        kidsCourseNote: 'Clases familiares en Sabavshvo y transición a pista azul Tezo 1.',
        website: 'https://mta.ski/en/resorts/mestia',
      },
    ],
    insurancePlans: SHARED_INSURANCE_PLANS,
    restaurantCountTotal: 11,
    restaurantAvgMealGel: 36,
    restaurants: [
      {
        name: 'Zuruldi Panorama Restaurant (2.345 m)',
        location: 'Cima Telecabina Zuruldi',
        elevationM: 2345,
        cuisine: 'Svaneti & Terraza más alta de Mestia',
        avgMealGel: 44,
        specialty: 'El restaurante con mejores vistas al Monte Ushba (4.710 m), Kubdari y café turco.',
        googleUrl: 'https://www.google.com/maps/search/?api=1&query=Zuruldi+Restaurant+Hatsvali+Mestia+Georgia',
      },
      {
        name: 'Café Panorama Mestia',
        location: 'Mestia · Plaza Central',
        elevationM: 1440,
        cuisine: 'Tradicional Georgiana',
        avgMealGel: 34,
        specialty: 'Sopa Lobio, Khachapuri y postres caseros con nueces.',
        googleUrl: 'https://www.google.com/maps/search/?api=1&query=Cafe+Panorama+Mestia+Georgia',
      },
    ],
    highlights: [
      'Conectada directamente desde Mestia por el telesilla Shgedi sin necesidad de 4x4',
      'Pistas trazadas dentro de un precioso bosque de pinos, ideales en días de niebla',
      'El mismo forfait de 100 GEL (70 GEL residentes) sirve también en Tetnuldi',
      'Restaurante panorámico Zuruldi a 2.345 m frente al pico Ushba',
    ],
    distanceFromTbilisi: '450 km (7h 15m en coche o vuelo directo a Mestia)',
  },
  {
    slug: 'goderdzi',
    mtaSlug: 'goderdzi',
    name: 'Goderdzi',
    georgianName: 'გოდერძი',
    region: 'Adjara (Paso de Goderdzi)',
    mountainRange: 'Cáucaso Menor · Montes de Adjara',
    tagline: 'El "Japow" de Georgia: la mayor acumulación de nieve polvo natural del país junto al Mar Negro.',
    description:
      'La estación más joven y salvaje de MTA, situada a 2.024 m en las montañas de Adjara, donde la humedad del Mar Negro produce nevadas legendarias de varios metros. Cuenta con telecabina de 8 plazas, telesilla desembragable de 6 plazas con capota y los famosos bosques encantados para cat-ski.',
    coordinates: { lat: 41.633, lon: 42.511, svgX: 295, svgY: 246 },
    minElevationM: 1700,
    maxElevationM: 2366,
    verticalDropM: 666,
    officialCatalogKm: calcCatalogKm(goderdziTrails),
    commercialSkiableKm: 13,
    openKmToday: calcOpenKm(goderdziTrails),
    snowBaseCm: 0,
    snowTopCm: 0,
    snowQuality: 'Nieve Profunda',
    avalancheRisk: { level: 2, label: '2 / 5 Limitado en bosque; precaución en lomas abiertas >2.200 m' },
    roadAccess: 'Carretera Batumi–Khulo–Goderdzi (4x4 con neumáticos de invierno imprescindible en los últimos 18 km).',
    seasonWindow: 'Promedio histórico: 11 Dic – 28 Abr (Open-Meteo ERA5)',
    officialMapFullUrl: toLocalMtaMediaUrl(goderdziRaw.maps?.full?.[0] || ''),
    officialMapPreviewUrl: toLocalMtaMediaUrl(goderdziRaw.maps?.preview?.[0] || ''),
    officialVideoMp4Url: goderdziRaw.videos?.[0],
    heroImageUrl: toLocalMtaMediaUrl(goderdziRaw.galleryImages?.[0] || 'https://mta.ski/media/ff4cc68e377640a79c923dbe97835557.jpg'),
    galleryImages: mapGalleryUrls(goderdziRaw.galleryImages),
    webcams: buildWebcams('goderdzi', 'goderdzi'),
    trails: goderdziTrails,
    lifts: buildLifts('goderdzi', goderdziRaw),
    videos: [
      ...(goderdziRaw.videos?.[0]
        ? [
            {
              id: 'mta-god-official',
              title: 'Vídeo Oficial MTA · Goderdzi Powder Resort',
              sourceType: 'mp4' as const,
              mp4Url: goderdziRaw.videos[0],
              durationLabel: '01:20',
              author: 'MTA Georgia Official',
              perspective: 'Oficial MTA' as const,
            },
          ]
        : []),
      ...YOUTUBE_LIBRARY.goderdzi,
    ],
    skipassTiers: buildMultiResortPassTiers(70, 50, false),
    accommodationsAvgGel: { budget: 80, midRange: 210, luxury: 390 },
    accommodations: [
      {
        name: 'Ambassadori Goderdzi Hotel',
        zone: 'Base Telecabina G01',
        type: 'Hotel 5★ / Spa',
        pricePerNightGel: 410,
        distanceToLifts: 'Acceso directo Ski-in / Ski-out',
        highlights: 'Piscina spa interior, alquiler de material de powder y restaurante panorámico.',
      },
      {
        name: 'Goderdzi Wooden Cottages (MTA)',
        zone: 'Aldea Alpina Goderdzi',
        type: 'Aparthotel Ski-in/out',
        pricePerNightGel: 220,
        distanceToLifts: '120 m de Telecabina Zanka',
        highlights: 'Cabañas de madera acogedoras en mitad de la nieve profunda.',
      },
      {
        name: 'Meteo Hotel & Danisparauli Guesthouses',
        zone: 'Paso de Goderdzi / Danisparauli',
        type: 'Guesthouse / Chalet',
        pricePerNightGel: 85,
        distanceToLifts: '300 m – 3 km de pistas',
        highlights: 'Opción muy económica auténtica de Adjara con cocina montañesa casera.',
      },
    ],
    kindergarten: {
      available: true,
      facilityName: 'Magic Carpet Borano & Zona Infantil (Base G01)',
      ageRange: '3 a 9 años',
      hourlyPriceGel: 35,
      fullDayPriceGel: 150,
      magicCarpets: 'Cinta transportadora Magic Carpet (80 m) + pista verde Borano (200 m)',
      schedule: '10:00 – 16:00',
      notes: 'Cuidado infantil disponible previa reserva en hoteles de base (Ambassadori) y pista verde plana.',
    },
    skiSchools: [
      {
        name: 'Goderdzi Resort Ski & Cat-Ski Guides',
        phone: '+995 595 883 015',
        languages: 'Inglés, Georgiano, Turco, Ruso',
        private1hGel: 175,
        group2hGel: 120,
        kidsCourseNote: 'Iniciación en Borano/Zanka + salidas guiadas en máquina pisa-nieves (Cat-Ski).',
        website: 'https://mta.ski/en/resorts/goderdzi',
      },
    ],
    insurancePlans: SHARED_INSURANCE_PLANS,
    restaurantCountTotal: 8,
    restaurantAvgMealGel: 42,
    restaurants: [
      {
        name: 'Zanka Mid-Station Chalet (2.024 m)',
        location: 'Estación intermedia G01 / Base G02',
        elevationM: 2024,
        cuisine: 'Especialidades de Adjara',
        avgMealGel: 40,
        specialty: 'Khachapuri Adjari (barquito con huevo y mantequilla de montaña) y Borano fundido.',
        googleUrl: 'https://www.google.com/maps/search/?api=1&query=Goderdzi+Ski+Resort+Zanka+Restaurant+Georgia',
      },
      {
        name: 'Ambassadori Mountain Brasserie',
        location: 'Base Goderdzi',
        elevationM: 1724,
        cuisine: 'Georgiana & Internacional',
        avgMealGel: 52,
        specialty: 'Estofados montañeses, trucha ahumada y carta de vinos georgianos.',
        googleUrl: 'https://www.google.com/maps/search/?api=1&query=Ambassadori+Goderdzi+Hotel+Georgia',
      },
    ],
    highlights: [
      'Mayor espesor de nieve natural de toda Georgia gracias al clima del Mar Negro',
      'Forfait más económico del país: 70 GEL visitantes / 50 GEL residentes',
      'Paraíso del tree-skiing ("Enchanted Forest") y excursiones Cat-Ski',
      'Pistas anchas y sin esperas en telecabina G01 y telesilla G02',
    ],
    distanceFromTbilisi: '250 km vía Akhaltsikhe (4h 30m) o 110 km desde Batumi (2h 30m)',
  },
];

export const RESORTS_BY_SLUG: Record<ResortSlug, ResortProfile> = {
  gudauri: GEORGIA_RESORTS[0],
  bakuriani: GEORGIA_RESORTS[1],
  tetnuldi: GEORGIA_RESORTS[2],
  hatsvali: GEORGIA_RESORTS[3],
  goderdzi: GEORGIA_RESORTS[4],
};

export const MTA_SCRAPED_META = {
  scrapedAt: CATALOG.scrapedAt,
  source: CATALOG.source,
  totalOfficialTrails: GEORGIA_RESORTS.reduce((s, r) => s + r.trails.length, 0),
  totalOfficialLifts: GEORGIA_RESORTS.reduce((s, r) => s + r.lifts.length, 0),
  totalOfficialCatalogKm: Math.round(GEORGIA_RESORTS.reduce((s, r) => s + r.officialCatalogKm, 0) * 100) / 100,
  totalCommercialKm: GEORGIA_RESORTS.reduce((s, r) => s + r.commercialSkiableKm, 0),
  totalWebcams: CATALOG.webcams.length,
};
