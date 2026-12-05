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
const CACHE_STORAGE_KEY = 'infosnow_i18n_cache_v1';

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
  public readonly currentLang = signal<SupportedLangCode>('es');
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
      const initial = urlLang || this.getSavedLang();
      if (initial && initial !== 'es') {
        setTimeout(() => void this.setLanguage(initial, false), 250);
      }
    }
  }

  public getCurrentOption(): LanguageOption {
    const code = this.currentLang();
    return this.languages.find((l) => l.code === code) || this.languages[this.languages.length - 1];
  }

  private getUrlLang(): SupportedLangCode | null {
    try {
      const val = new URLSearchParams(window.location.search).get('lang') as SupportedLangCode | null;
      return val && this.languages.some((l) => l.code === val) ? val : null;
    } catch {
      return null;
    }
  }

  private getSavedLang(): SupportedLangCode | null {
    try {
      const val = localStorage.getItem(LANG_STORAGE_KEY) as SupportedLangCode | null;
      return val && this.languages.some((l) => l.code === val) ? val : null;
    } catch {
      return null;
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

  public async setLanguage(lang: SupportedLangCode, syncUrl = true): Promise<void> {
    this.currentLang.set(lang);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore
    }

    if (syncUrl && typeof window !== 'undefined') {
      try {
        const url = new URL(window.location.href);
        if (lang === 'es') {
          url.searchParams.delete('lang');
        } else {
          url.searchParams.set('lang', lang);
        }
        window.history.replaceState(null, '', url.pathname + url.search + url.hash);
      } catch {
        // ignore URL sync errors
      }
    }

    const opt = this.languages.find((l) => l.code === lang);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
      document.documentElement.dir = opt?.dir || 'ltr';
    }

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
