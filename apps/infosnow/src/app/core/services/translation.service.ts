import { Injectable, signal } from '@angular/core';

export type SupportedLangCode =
  | 'es'
  | 'en'
  | 'ka'
  | 'tr'
  | 'az'
  | 'ru'
  | 'zh-CN'
  | 'fa'
  | 'ar';

export interface LanguageOption {
  code: SupportedLangCode;
  countryLabel: string;
  nativeName: string;
  dir: 'ltr' | 'rtl';
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', countryLabel: 'UK', nativeName: 'English', dir: 'ltr' },
  { code: 'ka', countryLabel: 'Georgia', nativeName: 'ქართული', dir: 'ltr' },
  { code: 'tr', countryLabel: 'Turkish', nativeName: 'Türkçe', dir: 'ltr' },
  { code: 'az', countryLabel: 'Azeri', nativeName: 'Azərbaycan', dir: 'ltr' },
  { code: 'ru', countryLabel: 'Russian', nativeName: 'Русский', dir: 'ltr' },
  { code: 'zh-CN', countryLabel: 'China', nativeName: '中文', dir: 'ltr' },
  { code: 'fa', countryLabel: 'Iran', nativeName: 'فارسی', dir: 'rtl' },
  { code: 'ar', countryLabel: 'Saudi Arabia', nativeName: 'العربية', dir: 'rtl' },
  { code: 'es', countryLabel: 'España', nativeName: 'Español (Original)', dir: 'ltr' },
];

const LANG_STORAGE_KEY = 'infosnow_active_lang_v1';
const MANUAL_LANG_STORAGE_KEY = 'infosnow_manual_lang_v1';
const DETECTED_COUNTRY_STORAGE_KEY = 'infosnow_detected_country_v1';
const CACHE_STORAGE_KEY = 'infosnow_i18n_cache_v1';

/**
 * Mapeo de código de país ISO 3166-1 alpha-2 al idioma soportado en la web.
 * Cualquier país sin idioma específico configurado recae por defecto en inglés ('en').
 */
export const COUNTRY_TO_LANG_MAP: Record<string, SupportedLangCode> = {
  // Georgiano
  GE: 'ka',
  // Español
  ES: 'es',
  AR: 'es',
  MX: 'es',
  CO: 'es',
  CL: 'es',
  PE: 'es',
  UY: 'es',
  PY: 'es',
  BO: 'es',
  EC: 'es',
  VE: 'es',
  CR: 'es',
  PA: 'es',
  GT: 'es',
  HN: 'es',
  SV: 'es',
  NI: 'es',
  DO: 'es',
  CU: 'es',
  PR: 'es',
  GQ: 'es',
  // Ruso
  RU: 'ru',
  BY: 'ru',
  KZ: 'ru',
  KG: 'ru',
  // Turco
  TR: 'tr',
  // Azerí
  AZ: 'az',
  // Chino
  CN: 'zh-CN',
  HK: 'zh-CN',
  MO: 'zh-CN',
  TW: 'zh-CN',
  // Farsi / Persa
  IR: 'fa',
  AF: 'fa',
  TJ: 'fa',
  // Árabe
  SA: 'ar',
  AE: 'ar',
  QA: 'ar',
  KW: 'ar',
  BH: 'ar',
  OM: 'ar',
  JO: 'ar',
  LB: 'ar',
  EG: 'ar',
  MA: 'ar',
  DZ: 'ar',
  TN: 'ar',
  IQ: 'ar',
  SY: 'ar',
  YE: 'ar',
  LY: 'ar',
  SD: 'ar',
  PS: 'ar',
};

/**
 * Respaldo inmediato basado en la zona horaria IANA del navegador mientras responde la detección por IP.
 */
const TIMEZONE_TO_COUNTRY_MAP: Record<string, string> = {
  'Asia/Tbilisi': 'GE',
  'Europe/Madrid': 'ES',
  'Atlantic/Canary': 'ES',
  'Africa/Ceuta': 'ES',
  'America/Argentina/Buenos_Aires': 'AR',
  'America/Buenos_Aires': 'AR',
  'America/Mexico_City': 'MX',
  'America/Monterrey': 'MX',
  'America/Cancun': 'MX',
  'America/Bogota': 'CO',
  'America/Santiago': 'CL',
  'America/Lima': 'PE',
  'America/Montevideo': 'UY',
  'America/Caracas': 'VE',
  'America/Guayaquil': 'EC',
  'America/La_Paz': 'BO',
  'America/Asuncion': 'PY',
  'Europe/Moscow': 'RU',
  'Europe/Kaliningrad': 'RU',
  'Europe/Samara': 'RU',
  'Asia/Yekaterinburg': 'RU',
  'Asia/Novosibirsk': 'RU',
  'Asia/Vladivostok': 'RU',
  'Europe/Minsk': 'BY',
  'Asia/Almaty': 'KZ',
  'Asia/Bishkek': 'KG',
  'Europe/Istanbul': 'TR',
  'Asia/Istanbul': 'TR',
  'Asia/Baku': 'AZ',
  'Asia/Shanghai': 'CN',
  'Asia/Urumqi': 'CN',
  'Asia/Hong_Kong': 'HK',
  'Asia/Macau': 'MO',
  'Asia/Taipei': 'TW',
  'Asia/Tehran': 'IR',
  'Asia/Kabul': 'AF',
  'Asia/Dushanbe': 'TJ',
  'Asia/Riyadh': 'SA',
  'Asia/Dubai': 'AE',
  'Asia/Qatar': 'QA',
  'Asia/Kuwait': 'KW',
  'Asia/Bahrain': 'BH',
  'Asia/Muscat': 'OM',
  'Asia/Amman': 'JO',
  'Asia/Beirut': 'LB',
  'Africa/Cairo': 'EG',
  'Africa/Casablanca': 'MA',
  'Africa/Algiers': 'DZ',
  'Africa/Tunis': 'TN',
  'Asia/Baghdad': 'IQ',
};

export function mapCountryToLang(countryCode: string | null | undefined): SupportedLangCode {
  if (!countryCode) return 'en';
  const normalized = countryCode.trim().toUpperCase();
  return COUNTRY_TO_LANG_MAP[normalized] ?? 'en';
}

/**
 * Glosario instantáneo para respuesta inmediata en navegación principal antes/durante la traducción neural.
 */
const INSTANT_GLOSSARY: Record<string, Partial<Record<SupportedLangCode, string>>> = {
  'Parte de Nieve': {
    en: 'Snow Report',
    ka: 'თოვლის ანგარიში',
    tr: 'Kar Raporu',
    az: 'Qar Hesabatı',
    ru: 'Снежный отчёт',
    'zh-CN': '雪况报告',
    fa: 'گزارش برف',
    ar: 'تقرير الثلوج',
  },
  'Estaciones (5)': {
    en: 'Resorts (5)',
    ka: 'კურორტები (5)',
    tr: 'Merkezler (5)',
    az: 'Kurortlar (5)',
    ru: 'Курорты (5)',
    'zh-CN': '雪场 (5)',
    fa: 'پیست‌ها (5)',
    ar: 'المنتجعات (5)',
  },
  'Comparador': {
    en: 'Compare',
    ka: 'შედარება',
    tr: 'Karşılaştır',
    az: 'Müqayisə',
    ru: 'Сравнение',
    'zh-CN': '对比',
    fa: 'مقایسه',
    ar: 'مقارنة',
  },
  'Webcams & Fotos': {
    en: 'Webcams & Photos',
    ka: 'ვებკამერები და ფოტოები',
    tr: 'Kameralar & Foto',
    az: 'Vebkameralar',
    ru: 'Веб-камеры и фото',
    'zh-CN': '实况与照片',
    fa: 'وب‌کم و عکس',
    ar: 'الكاميرات والصور',
  },
  'Vídeos': {
    en: 'Videos',
    ka: 'ვიდეოები',
    tr: 'Videolar',
    az: 'Videolar',
    ru: 'Видео',
    'zh-CN': '视频',
    fa: 'ویدیوها',
    ar: 'فيديو',
  },
  'Opiniones': {
    en: 'Reviews',
    ka: 'შეფასებები',
    tr: 'Yorumlar',
    az: 'Rəylər',
    ru: 'Отзывы',
    'zh-CN': '评价',
    fa: 'نظرات',
    ar: 'آراء',
  },
  'Comunidad': {
    en: 'Community',
    ka: 'საზოგადოება',
    tr: 'Topluluk',
    az: 'İcma',
    ru: 'Сообщество',
    'zh-CN': '滑雪社区',
    fa: 'انجمن',
    ar: 'المجتمع',
  },
  '💘 Comunidad': {
    en: '💘 Community',
    ka: '💘 საზოგადოება',
    tr: '💘 Topluluk',
    az: '💘 İcma',
    ru: '💘 Сообщество',
    'zh-CN': '💘 滑雪社区',
    fa: '💘 انجمن',
    ar: '💘 المجتمع',
  },
  '💘 COMUNIDAD SKI TINDER': {
    en: '💘 SKI TINDER COMMUNITY',
    ka: '💘 თხილამურების საზოგადოება',
    tr: '💘 SKI TINDER TOPLULUĞU',
    az: '💘 SKI TINDER İCMASI',
    ru: '💘 СООБЩЕСТВО SKI TINDER',
    'zh-CN': '💘 滑雪社交社区',
    fa: '💘 انجمن اسکی',
    ar: '💘 مجتمع التزلج',
  },
  '💘 Comunidad Ski Tinder': {
    en: '💘 Ski Tinder Community',
    ka: '💘 თხილამურების საზოგადოება',
    tr: '💘 Ski Tinder Topluluğu',
    az: '💘 Ski Tinder İcması',
    ru: '💘 Сообщество Ski Tinder',
    'zh-CN': '💘 滑雪社交社区',
    fa: '💘 انجمن اسکی',
    ar: '💘 مجتمع التزلج',
  },
  'Calendario & Histórico': {
    en: 'Calendar & History',
    ka: 'კალენდარი და ისტორია',
    tr: 'Takvim ve Geçmiş',
    az: 'Təqvim və Tarixçə',
    ru: 'Календарь и история',
    'zh-CN': '日历与历史',
    fa: 'تقویم و تاریخچه',
    ar: 'التقويم والسجل',
  },
  'Modo Día': {
    en: 'Day Mode',
    ka: 'დღის რეჟიმი',
    tr: 'Gündüz Modu',
    az: 'Gündüz Rejimi',
    ru: 'Дневной режим',
    'zh-CN': '日间模式',
    fa: 'حالت روز',
    ar: 'الوضع النهاري',
  },
  'Modo Noche': {
    en: 'Night Mode',
    ka: 'ღამის რეჟიმი',
    tr: 'Gece Modu',
    az: 'Gecə Rejimi',
    ru: 'Ночной режим',
    'zh-CN': '夜间模式',
    fa: 'حالت شب',
    ar: 'الوضع الليلي',
  },
  'Iniciar Sesión': {
    en: 'Sign In',
    ka: 'შესვლა',
    tr: 'Giriş Yap',
    az: 'Daxil ol',
    ru: 'Войти',
    'zh-CN': '登录',
    fa: 'ورود',
    ar: 'تسجيل الدخول',
  },
  'Estaciones Georgia:': {
    en: 'Georgia Resorts:',
    ka: 'საქართველოს კურორტები:',
    tr: 'Gürcistan Merkezleri:',
    az: 'Gürcüstan Kurortları:',
    ru: 'Курорты Грузии:',
    'zh-CN': '格鲁吉亚雪场:',
    fa: 'پیست‌های گرجستان:',
    ar: 'منتجعات جورجيا:',
  },
  'Gudauri': {
    en: 'Gudauri',
    ka: 'გუდაური',
    tr: 'Gudauri',
    az: 'Qudauri',
    ru: 'Гудаури',
    'zh-CN': '古多里',
    fa: 'گودائوری',
    ar: 'غودوري',
  },
  'Bakuriani': {
    en: 'Bakuriani',
    ka: 'ბაკურიანი',
    tr: 'Bakuriani',
    az: 'Bakuriani',
    ru: 'Бакуриани',
    'zh-CN': '巴库里阿尼',
    fa: 'باکوریانی',
    ar: 'باكورياني',
  },
  'Tetnuldi': {
    en: 'Tetnuldi',
    ka: 'თეთნულდი',
    tr: 'Tetnuldi',
    az: 'Tetnuldi',
    ru: 'Тетнулди',
    'zh-CN': '特特努尔迪',
    fa: 'تتنولدی',
    ar: 'تيتنولدي',
  },
  'Hatsvali': {
    en: 'Hatsvali',
    ka: 'ჰაწვალი',
    tr: 'Hatsvali',
    az: 'Hatsvali',
    ru: 'Хацвали',
    'zh-CN': '哈茨瓦利',
    fa: 'هاتسوالی',
    ar: 'هاتسفالي',
  },
  'Goderdzi': {
    en: 'Goderdzi',
    ka: 'გოდერძი',
    tr: 'Goderdzi',
    az: 'Goderdzi',
    ru: 'Годердзи',
    'zh-CN': '戈代尔济',
    fa: 'گودردزی',
    ar: 'غوديردزي',
  },
};

@Injectable({ providedIn: 'root' })
export class TranslationService {
  public readonly languages = SUPPORTED_LANGUAGES;
  public readonly currentLang = signal<SupportedLangCode>('en');
  public readonly translating = signal<boolean>(false);

  private readonly originalTextByNode = new WeakMap<Text, string>();
  private readonly originalPlaceholderByEl = new WeakMap<HTMLInputElement | HTMLTextAreaElement, string>();
  private translationCache: Record<string, Record<string, string>> = {};
  private observer: MutationObserver | null = null;
  private translateTimer: ReturnType<typeof setTimeout> | null = null;
  private applyingDomChanges = false;

  constructor() {
    this.loadCache();
    if (typeof window !== 'undefined') {
      this.setupMutationObserver();
      const urlLang = this.getUrlLang();
      const manualLang = this.getManualLang();
      const cachedCountry = this.getCachedCountryCode();
      const tzCountry = this.inferCountryFromTimezone();
      const initialCountry = cachedCountry || tzCountry;
      const syncDefaultLang: SupportedLangCode = urlLang || manualLang || mapCountryToLang(initialCountry);

      this.currentLang.set(syncDefaultLang);
      this.applyHtmlLangAttrs(syncDefaultLang);

      if (syncDefaultLang !== 'es') {
        setTimeout(() => {
          if (this.currentLang() === syncDefaultLang) {
            void this.setLanguage(syncDefaultLang, false, false);
          }
        }, 250);
      }

      if (!urlLang && !manualLang) {
        void this.detectCountryAndApplyDefault();
      }
    }
  }

  public getCurrentOption(): LanguageOption {
    const code = this.currentLang();
    return this.languages.find((l) => l.code === code) || this.languages[this.languages.length - 1];
  }

  private applyHtmlLangAttrs(lang: SupportedLangCode): void {
    const opt = this.languages.find((l) => l.code === lang);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
      document.documentElement.dir = opt?.dir || 'ltr';
    }
  }

  private getUrlLang(): SupportedLangCode | null {
    try {
      const val = new URLSearchParams(window.location.search).get('lang') as SupportedLangCode | null;
      return val && this.languages.some((l) => l.code === val) ? val : null;
    } catch {
      return null;
    }
  }

  private getManualLang(): SupportedLangCode | null {
    try {
      const val = localStorage.getItem(MANUAL_LANG_STORAGE_KEY) as SupportedLangCode | null;
      return val && this.languages.some((l) => l.code === val) ? val : null;
    } catch {
      return null;
    }
  }

  private getCachedCountryCode(): string | null {
    try {
      const val = sessionStorage.getItem(DETECTED_COUNTRY_STORAGE_KEY);
      return val && /^[A-Za-z]{2}$/.test(val) ? val.toUpperCase() : null;
    } catch {
      return null;
    }
  }

  public inferCountryFromTimezone(): string | null {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (!tz) return null;
      return TIMEZONE_TO_COUNTRY_MAP[tz] ?? null;
    } catch {
      return null;
    }
  }

  private async fetchCountryCodeFromIp(): Promise<string | null> {
    const fetchWithTimeout = async (url: string): Promise<string | null> => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      try {
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) return null;
        const data = (await res.json()) as { country?: unknown; country_code?: unknown };
        const raw = typeof data?.country === 'string' ? data.country : typeof data?.country_code === 'string' ? data.country_code : null;
        return raw && /^[A-Za-z]{2}$/.test(raw.trim()) ? raw.trim().toUpperCase() : null;
      } catch {
        return null;
      } finally {
        clearTimeout(timeout);
      }
    };

    const primary = await fetchWithTimeout('https://api.country.is/');
    if (primary) return primary;
    return fetchWithTimeout('https://get.geojs.io/v1/ip/country.json');
  }

  private async detectCountryAndApplyDefault(): Promise<void> {
    try {
      const cached = this.getCachedCountryCode();
      const [countryCode] = await Promise.all([
        cached ? Promise.resolve(cached) : this.fetchCountryCodeFromIp(),
        new Promise<void>((resolve) => setTimeout(resolve, 260)),
      ]);

      // Respetar siempre una selección manual o un ?lang= realizado mientras llegaba la respuesta
      if (this.getUrlLang() || this.getManualLang()) {
        return;
      }

      if (countryCode) {
        try {
          sessionStorage.setItem(DETECTED_COUNTRY_STORAGE_KEY, countryCode);
        } catch {
          // ignore
        }
        const detectedLang = mapCountryToLang(countryCode);
        if (detectedLang !== this.currentLang()) {
          await this.setLanguage(detectedLang, false, false);
        }
      }
    } catch {
      // Fallback silencioso al idioma inicial resuelto por zona horaria o inglés por defecto
    }
  }

  private loadCache(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem(CACHE_STORAGE_KEY);
      if (raw) {
        this.translationCache = JSON.parse(raw) as Record<string, Record<string, string>>;
      }
    } catch {
      this.translationCache = {};
    }
  }

  private saveCache(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(this.translationCache));
    } catch {
      // ignore storage quota errors
    }
  }

  private setupMutationObserver(): void {
    if (typeof MutationObserver === 'undefined' || !document.body) return;
    this.observer = new MutationObserver(() => {
      if (this.applyingDomChanges || this.currentLang() === 'es') return;
      if (this.translateTimer) clearTimeout(this.translateTimer);
      this.translateTimer = setTimeout(() => {
        void this.translateVisibleDocument(this.currentLang());
      }, 220);
    });
    this.observer.observe(document.body, {
      childList: true,
      subtree: true,
    });
  }

  public async setLanguage(lang: SupportedLangCode, syncUrl = true, isManual = true): Promise<void> {
    this.currentLang.set(lang);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
      if (isManual) {
        localStorage.setItem(MANUAL_LANG_STORAGE_KEY, lang);
      }
    } catch {
      // ignore
    }

    if (syncUrl && typeof window !== 'undefined') {
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('lang', lang);
        window.history.replaceState(null, '', url.pathname + url.search + url.hash);
      } catch {
        // ignore URL sync errors
      }
    }

    this.applyHtmlLangAttrs(lang);

    if (lang === 'es') {
      this.restoreOriginals();
      return;
    }

    await this.translateVisibleDocument(lang);
  }

  private restoreOriginals(): void {
    if (typeof document === 'undefined' || !document.body) return;
    this.applyingDomChanges = true;
    try {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode() as Text | null;
      while (node) {
        const orig = this.originalTextByNode.get(node);
        if (orig !== undefined && node.nodeValue !== orig) {
          node.nodeValue = orig;
        }
        node = walker.nextNode() as Text | null;
      }

      document
        .querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input[placeholder], textarea[placeholder]')
        .forEach((el) => {
          const origPh = this.originalPlaceholderByEl.get(el);
          if (origPh !== undefined) {
            el.placeholder = origPh;
          }
        });
    } finally {
      this.applyingDomChanges = false;
    }
  }

  private shouldSkipText(text: string): boolean {
    const trimmed = text.trim();
    if (trimmed.length < 2) return true;
    // Skip pure numbers, symbols, temperatures, hours, URLs, emails, GEL/cm counters
    if (/^[\d\s.,:%°/+→←↑↓↕\-•●★☆✦✕‹›()[\]{}]+$/.test(trimmed)) return true;
    if (/^[-+]?\d+([.,]\d+)?\s*(°C|cm|km|m|%|GEL|€|W\/m²|km\/h|s|m\s\d+s)$/i.test(trimmed)) return true;
    if (/^https?:\/\//i.test(trimmed)) return true;
    if (/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(trimmed)) return true;
    return false;
  }

  private collectTranslatableNodes(): {
    textItems: Array<{ node: Text; original: string; trimmed: string; leading: string; trailing: string }>;
    inputItems: Array<{ el: HTMLInputElement | HTMLTextAreaElement; original: string }>;
  } {
    const textItems: Array<{
      node: Text;
      original: string;
      trimmed: string;
      leading: string;
      trailing: string;
    }> = [];
    const inputItems: Array<{ el: HTMLInputElement | HTMLTextAreaElement; original: string }> = [];

    if (typeof document === 'undefined' || !document.body) {
      return { textItems, inputItems };
    }

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode() as Text | null;
    while (node) {
      const parent = node.parentElement;
      const tag = parent?.tagName?.toUpperCase() || '';
      if (
        parent &&
        tag !== 'SCRIPT' &&
        tag !== 'STYLE' &&
        tag !== 'NOSCRIPT' &&
        !parent.closest('[data-no-translate="true"]')
      ) {
        let original = this.originalTextByNode.get(node);
        if (original === undefined) {
          original = node.nodeValue || '';
          this.originalTextByNode.set(node, original);
        }
        if (!this.shouldSkipText(original)) {
          const match = original.match(/^(\s*)([\s\S]*?)(\s*)$/);
          const leading = match?.[1] || '';
          const trimmed = match?.[2] || original.trim();
          const trailing = match?.[3] || '';
          if (trimmed) {
            textItems.push({ node, original, trimmed, leading, trailing });
          }
        }
      }
      node = walker.nextNode() as Text | null;
    }

    document
      .querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input[placeholder], textarea[placeholder]')
      .forEach((el) => {
        if (el.closest('[data-no-translate="true"]')) return;
        let orig = this.originalPlaceholderByEl.get(el);
        if (orig === undefined) {
          orig = el.placeholder;
          this.originalPlaceholderByEl.set(el, orig);
        }
        if (orig && !this.shouldSkipText(orig)) {
          inputItems.push({ el, original: orig });
        }
      });

    return { textItems, inputItems };
  }

  private getCached(lang: SupportedLangCode, text: string): string | undefined {
    const glossaryHit = INSTANT_GLOSSARY[text]?.[lang];
    if (glossaryHit) return glossaryHit;
    return this.translationCache[lang]?.[text];
  }

  private async translateVisibleDocument(lang: SupportedLangCode): Promise<void> {
    const { textItems, inputItems } = this.collectTranslatableNodes();
    if (textItems.length === 0 && inputItems.length === 0) return;

    this.translationCache[lang] = this.translationCache[lang] || {};
    const missingSet = new Set<string>();

    for (const item of textItems) {
      if (!this.getCached(lang, item.trimmed)) {
        missingSet.add(item.trimmed);
      }
    }
    for (const inp of inputItems) {
      if (!this.getCached(lang, inp.original)) {
        missingSet.add(inp.original);
      }
    }

    // Apply immediately any cached / glossary translations
    this.applyTranslations(lang, textItems, inputItems);

    const missing = [...missingSet];
    if (missing.length === 0) return;

    this.translating.set(true);
    try {
      const BATCH_CHAR_LIMIT = 1400;
      const SEPARATOR = '\n§§§\n';
      let batch: string[] = [];
      let batchChars = 0;

      const batches: string[][] = [];
      for (const str of missing) {
        if (batchChars + str.length > BATCH_CHAR_LIMIT && batch.length > 0) {
          batches.push(batch);
          batch = [];
          batchChars = 0;
        }
        batch.push(str);
        batchChars += str.length + SEPARATOR.length;
      }
      if (batch.length > 0) batches.push(batch);

      // Process batches in parallel chunks of 4 for fast full-page translation
      for (let i = 0; i < batches.length; i += 4) {
        const slice = batches.slice(i, i + 4);
        await Promise.all(
          slice.map(async (b) => {
            if (b.length === 1) {
              const translated = await this.fetchGoogleTranslate(b[0], lang);
              if (translated) {
                this.translationCache[lang][b[0]] = translated;
              }
              return;
            }
            const joined = b.join(SEPARATOR);
            const translatedJoined = await this.fetchGoogleTranslate(joined, lang);
            if (!translatedJoined) return;
            const parts = translatedJoined.split(/\s*§§§\s*/);
            if (parts.length === b.length) {
              b.forEach((src, idx) => {
                const res = (parts[idx] || '').trim();
                if (res) this.translationCache[lang][src] = res;
              });
            } else {
              // Individual fallback if separator was altered by target script
              await Promise.all(
                b.map(async (src) => {
                  const single = await this.fetchGoogleTranslate(src, lang);
                  if (single) this.translationCache[lang][src] = single;
                })
              );
            }
          })
        );

        if (this.currentLang() !== lang) return;
        this.applyTranslations(lang, textItems, inputItems);
      }

      this.saveCache();
    } finally {
      this.translating.set(false);
    }
  }

  private applyTranslations(
    lang: SupportedLangCode,
    textItems: Array<{ node: Text; original: string; trimmed: string; leading: string; trailing: string }>,
    inputItems: Array<{ el: HTMLInputElement | HTMLTextAreaElement; original: string }>
  ): void {
    if (this.currentLang() !== lang) return;
    this.applyingDomChanges = true;
    try {
      for (const item of textItems) {
        const translated = this.getCached(lang, item.trimmed);
        if (translated) {
          const nextValue = `${item.leading}${translated}${item.trailing}`;
          if (item.node.nodeValue !== nextValue) {
            item.node.nodeValue = nextValue;
          }
        }
      }
      for (const inp of inputItems) {
        const translated = this.getCached(lang, inp.original);
        if (translated && inp.el.placeholder !== translated) {
          inp.el.placeholder = translated;
        }
      }
    } finally {
      this.applyingDomChanges = false;
    }
  }

  private async fetchGoogleTranslate(text: string, targetLang: SupportedLangCode): Promise<string | null> {
    try {
      const url =
        `https://translate.googleapis.com/translate_a/single` +
        `?client=gtx&sl=es&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(text)}`;
      const res = await fetch(url);
      if (!res.ok) return null;
      const data = await res.json();
      if (!Array.isArray(data?.[0])) return null;
      return (data[0] as Array<[string]>).map((seg) => seg[0] || '').join('');
    } catch {
      return null;
    }
  }
}
