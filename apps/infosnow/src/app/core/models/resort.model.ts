export type ResortSlug = 'gudauri' | 'bakuriani' | 'tetnuldi' | 'hatsvali' | 'goderdzi';

export type TrailDifficulty = 'green' | 'blue' | 'red' | 'black' | 'mixed';

export interface ResortCoordinates {
  lat: number;
  lon: number;
  svgX: number;
  svgY: number;
}

export interface TrailVideoItem {
  id: string;
  title: string;
  sourceType: 'youtube' | 'mp4';
  youtubeId?: string;
  mp4Url?: string;
  durationLabel: string;
  author: string;
  perspective: 'POV Casco' | 'Dron 4K' | 'Oficial MTA' | 'Freeride';
}

export interface SkiTrail {
  id: string;
  resortSlug: ResortSlug;
  name: string;
  sector: string;
  difficulty: TrailDifficulty;
  difficultyLabel: string;
  lengthMeters: number;
  lengthDisplay: string;
  accessLifts: string;
  snowmaking: string;
  status: 'ABIERTA' | 'CERRADA' | 'PARCIAL';
  nightSkiing: boolean;
  notes: string;
  video: TrailVideoItem;
}

export interface SkiLift {
  id: string;
  resortSlug: ResortSlug;
  name: string;
  sector: string;
  type: 'Telecabina' | 'Telesilla' | 'Telesquí' | 'Cinta';
  sourceType: string;
  lengthDisplay: string;
  capacity: string;
  minElevationM: number;
  maxElevationM: number;
  stationElevationsRaw: string;
  duration: string;
  hours: string;
  status: 'ABIERTO' | 'CERRADO' | 'EN MANTENIMIENTO';
}

export interface SkipassTier {
  modality: string;
  category: 'Adulto' | 'Infantil (6-12)' | 'Bebé (<6)' | 'Multi-Estación' | 'Extra / Nocturno';
  foreignerGel: number;
  residentGel: number;
  notes: string;
}

export interface AccommodationItem {
  name: string;
  zone: string;
  type: 'Hotel 5★ / Spa' | 'Aparthotel Ski-in/out' | 'Hotel Boutique' | 'Guesthouse / Chalet';
  pricePerNightGel: number;
  distanceToLifts: string;
  highlights: string;
}

export interface KindergartenInfo {
  available: boolean;
  facilityName: string;
  ageRange: string;
  hourlyPriceGel: number;
  fullDayPriceGel: number;
  magicCarpets: string;
  schedule: string;
  notes: string;
}

export interface SkiSchoolItem {
  name: string;
  phone: string;
  languages: string;
  private1hGel: number;
  group2hGel: number;
  kidsCourseNote: string;
  website: string;
}

export interface InsuranceOption {
  provider: string;
  planName: string;
  pricePerDayGel: number;
  coversOnPiste: boolean;
  coversFreerideHeli: boolean;
  maxMedicalEur: number;
  emergencyPhone: string;
  notes: string;
}

export interface RestaurantItem {
  name: string;
  location: string;
  elevationM: number;
  cuisine: string;
  avgMealGel: number;
  specialty: string;
  googleUrl: string;
}

export interface ResortWebcam {
  id: string;
  name: string;
  resortSlug: ResortSlug;
  resortName: string;
  imageUrl: string;
  elevationLabel: string;
}

export interface ResortProfile {
  slug: ResortSlug;
  mtaSlug: 'gudauri-kobi' | 'bakuriani' | 'mestia' | 'goderdzi';
  name: string;
  georgianName: string;
  region: string;
  mountainRange: string;
  tagline: string;
  description: string;
  coordinates: ResortCoordinates;
  minElevationM: number;
  maxElevationM: number;
  verticalDropM: number;
  officialCatalogKm: number;
  commercialSkiableKm: number;
  openKmToday: number;
  snowBaseCm: number;
  snowTopCm: number;
  snowQuality: 'Polvo' | 'Polvo / Dura' | 'Dura / Pisada' | 'Nieve Profunda';
  avalancheRisk: {
    level: 1 | 2 | 3 | 4 | 5;
    label: string;
  };
  roadAccess: string;
  seasonWindow: string;
  officialMapFullUrl: string;
  officialMapPreviewUrl: string;
  officialVideoMp4Url?: string;
  heroImageUrl: string;
  galleryImages: string[];
  webcams: ResortWebcam[];
  trails: SkiTrail[];
  lifts: SkiLift[];
  videos: TrailVideoItem[];
  skipassTiers: SkipassTier[];
  accommodationsAvgGel: {
    budget: number;
    midRange: number;
    luxury: number;
  };
  accommodations: AccommodationItem[];
  kindergarten: KindergartenInfo;
  skiSchools: SkiSchoolItem[];
  insurancePlans: InsuranceOption[];
  restaurantCountTotal: number;
  restaurantAvgMealGel: number;
  restaurants: RestaurantItem[];
  highlights: string[];
  distanceFromTbilisi: string;
}

export interface DailyWeatherPoint {
  date: string;
  dayShortLabel: string;
  tempBaseMinC: number;
  tempBaseMaxC: number;
  tempTopMinC: number;
  tempTopMaxC: number;
  snowBaseCm: number;
  snowTopCm: number;
  snowfallSumCm: number;
  precipProbMaxPct: number;
  windMaxKmh: number;
  uvMax: number;
  sunshineHours: number;
  weatherLabel: string;
  weatherIcon: string;
}

export interface HourlyWeatherPoint {
  timeIso: string;
  dateYmd: string;
  hourLabel: string;
  tempBaseC: number;
  tempTopC: number;
  apparentTempC: number;
  humidityPct: number;
  shortwaveRadiationWm2: number;
  uvIndex: number;
  windSpeedKmh: number;
  windGustsKmh: number;
  cloudCoverPct: number;
  visibilityKm: number;
  freezingLevelM: number;
  snowfallCm: number;
  snowBaseCm: number;
  snowTopCm: number;
  weatherLabel: string;
  weatherIcon: string;
}

export interface ResortLiveWeather {
  resortSlug: ResortSlug;
  fetchedAtIso: string;
  isLiveApi: boolean;
  dataSourceLabel: string;
  currentTempBaseC: number;
  currentTempTopC: number;
  currentHumidityPct: number;
  currentWindKmh: number;
  currentSnowBaseCm: number;
  currentSnowTopCm: number;
  currentSnowDepthCm: number;
  currentConditionLabel: string;
  currentConditionIcon: string;
  sunlightHoursToday: number;
  hourly24h: HourlyWeatherPoint[];
  hourlyByDay: Record<string, HourlyWeatherPoint[]>;
  daily14d: DailyWeatherPoint[];
}

export interface TrailReview {
  id: string;
  resortSlug: ResortSlug;
  resortName: string;
  trailName: string;
  userUid: string;
  userEmail: string;
  userName: string;
  rating: number;
  snowQuality: 'Polvo' | 'Dura' | 'Primavera' | 'Húmeda' | 'Recién pisada';
  crowdLevel: 'Vacía' | 'Fluida' | 'Moderada' | 'Concurrida';
  comment: string;
  photoUrl?: string;
  createdAtIso: string;
  timestampMs: number;
  sourceKind: 'firestore' | 'local' | 'seed';
}

export interface DailyAnalyticsSummary {
  date: string;
  uniqueUsers: number;
  totalSessions: number;
  pageViews: number;
  avgSessionSeconds: number;
  totalDwellSeconds: number;
  bounceRatePct: number;
  topResort: string;
  origin: 'real' | 'seed';
}

export interface PagePerformanceRow {
  path: string;
  title: string;
  views: number;
  uniqueUsers: number;
  avgDwellSeconds: number;
  maxDwellSeconds: number;
  totalDwellSeconds: number;
  lastVisitIso: string;
}

export interface AnalyticsSessionLog {
  id: string;
  date: string;
  timestampIso: string;
  userEmail: string;
  userRole: 'admin' | 'usuario' | 'visitante';
  path: string;
  pageTitle: string;
  dwellSeconds: number;
  device: 'Escritorio' | 'Móvil';
  isLive: boolean;
}
