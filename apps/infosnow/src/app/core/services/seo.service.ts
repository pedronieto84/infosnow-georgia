import { Injectable, effect, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs/operators';
import { GEORGIA_RESORTS, RESORTS_BY_SLUG } from '../data/georgia-resorts.data';
import { ResortProfile, ResortSlug } from '../models/resort.model';
import { SupportedLangCode, TranslationService } from './translation.service';
import { WeatherService } from './weather.service';

const SITE_ORIGIN = 'https://infosnow-georgia.web.app';

interface LocalizedRouteCopy {
  title: string;
  description: string;
  keywords: string;
}

const OG_LOCALE_BY_LANG: Record<SupportedLangCode, string> = {
  es: 'es_ES',
  en: 'en_GB',
  ka: 'ka_GE',
  tr: 'tr_TR',
  az: 'az_AZ',
  ru: 'ru_RU',
  'zh-CN': 'zh_CN',
  fa: 'fa_IR',
  ar: 'ar_SA',
};

const RESORT_LOCALIZED_NAMES: Record<ResortSlug, Record<SupportedLangCode, string>> = {
  gudauri: {
    es: 'Gudauri',
    en: 'Gudauri',
    ka: 'გუდაური',
    tr: 'Gudauri',
    az: 'Qudauri',
    ru: 'Гудаури',
    'zh-CN': '古多里',
    fa: 'گودائوری',
    ar: 'غودوري',
  },
  bakuriani: {
    es: 'Bakuriani',
    en: 'Bakuriani',
    ka: 'ბაკურიანი',
    tr: 'Bakuriani',
    az: 'Bakuriani',
    ru: 'Бакуриани',
    'zh-CN': '巴库里阿尼',
    fa: 'باکوریانی',
    ar: 'باكورياني',
  },
  tetnuldi: {
    es: 'Tetnuldi',
    en: 'Tetnuldi',
    ka: 'თეთნულდი',
    tr: 'Tetnuldi',
    az: 'Tetnuldi',
    ru: 'Тетнулди',
    'zh-CN': '特特努尔迪',
    fa: 'تتنولدی',
    ar: 'تيتنولدي',
  },
  hatsvali: {
    es: 'Hatsvali',
    en: 'Hatsvali',
    ka: 'ჰაწვალი',
    tr: 'Hatsvali',
    az: 'Hatsvali',
    ru: 'Хацвали',
    'zh-CN': '哈茨瓦利',
    fa: 'هاتسوالی',
    ar: 'هاتسفالي',
  },
  goderdzi: {
    es: 'Goderdzi',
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

const HOME_SEO: Record<SupportedLangCode, LocalizedRouteCopy> = {
  es: {
    title: 'InfoSnow Georgia | Parte de Nieve en Vivo, Pistas y Meteo del Cáucaso',
    description:
      'Parte de nieve diario en Georgia: espesores reales, mapas oficiales de pistas MTA, previsión meteo 14 días, forfaits, webcams, vídeos POV y opiniones de Gudauri, Bakuriani, Tetnuldi, Hatsvali y Goderdzi.',
    keywords:
      'esquí Georgia, Gudauri, Bakuriani, Tetnuldi, Hatsvali, Goderdzi, parte de nieve Georgia, MTA pistas, forfaits Georgia',
  },
  en: {
    title: 'InfoSnow Georgia | Live Ski Report, Trail Maps & Caucasus Weather',
    description:
      'Daily Georgia ski report: real snow depth at base and summit, interactive MTA trail maps, 14-day weather forecast, skipass prices, webcams, POV videos and skier reviews for Gudauri, Bakuriani, Tetnuldi, Hatsvali and Goderdzi.',
    keywords:
      'ski Georgia, Gudauri snow report, Bakuriani ski, Tetnuldi freeride, Hatsvali Mestia, Goderdzi snow depth, MTA ski Georgia',
  },
  ka: {
    title: 'InfoSnow საქართველო | თოვლის ანგარიში, ტრასები და ამინდი ლაივში',
    description:
      'საქართველოს სამთო-სათხილამურო კურორტების სრული პორტალი: გუდაური, ბაკურიანი, თეთნულდი, ჰაწვალი და გოდერძი — თოვლის საფარი, MTA ტრასების რუკები, 14-დღიანი ამინდი და კამერები.',
    keywords: 'სათხილამურო კურორტები, გუდაური, ბაკურიანი, თეთნულდი, ჰაწვალი, გოდერძი, თოვლი, MTA',
  },
  tr: {
    title: 'InfoSnow Gürcistan | Canlı Kar Raporu, Pistler ve 14 Günlük Hava',
    description:
      'Gürcistan kayak merkezleri canlı kar kalınlığı, resmi MTA pist haritaları, 14 günlük hava durumu, skipass fiyatları ve web kameraları: Gudauri, Bakuriani, Tetnuldi, Hatsvali ve Goderdzi.',
    keywords: 'Gürcistan kayak, Gudauri kar kalınlığı, Bakuriani pist haritası, Tetnuldi, Hatsvali, Goderdzi',
  },
  az: {
    title: 'InfoSnow Gürcüstan | Canlı Qar Hesabatı, Xizək Trasları və Hava',
    description:
      'Gürcüstanın 5 rəsmi xizək kurortu üzrə canlı qar qalınlığı, MTA tras xəritələri, 14 günlük proqnoz, skipass qiymətləri və vebkameralar: Qudauri, Bakuriani, Tetnuldi, Hatsvali və Goderdzi.',
    keywords: 'Gürcüstan xizək, Qudauri qar, Bakuriani, Tetnuldi, Hatsvali, Goderdzi',
  },
  ru: {
    title: 'InfoSnow Грузия | Сводка снега онлайн, карты трасс и погода на 14 дней',
    description:
      'Актуальный снежный отчёт по курортам Грузии: Гудаури, Бакуриани, Тетнулди, Хацвали и Годердзи. Интерактивные карты трасс MTA, прогноз погоды на 14 дней, цены на ски-пассы и веб-камеры.',
    keywords: 'горные лыжи Грузия, Гудаури снег, Бакуриани трассы, Тетнулди, Хацвали, Годердзи, MTA',
  },
  'zh-CN': {
    title: 'InfoSnow 格鲁吉亚 | 高加索实时雪况、雪道地图与14天天气预报',
    description:
      '格鲁吉亚五大官方滑雪场实时雪报：古多里、巴库里阿尼、特特努尔迪、哈茨瓦利与戈代尔济。包含MTA互动雪道图、14天逐小时天气、雪票价格、实况摄像头与滑行视频。',
    keywords: '格鲁吉亚滑雪, 古多里雪况, 巴库里阿尼, 特特努尔迪, 哈茨瓦利, 戈代尔济',
  },
  fa: {
    title: 'InfoSnow گرجستان | گزارش لحظه‌ای برف، نقشه پیست‌ها و هواشناسی',
    description:
      'گزارش روزانه برف در ۵ پیست اسکی رسمی گرجستان: گودائوری، باکوریانی، تتنولدی، هاتسوالی و گودردزی؛ نقشه پیست‌های MTA، پیش‌بینی ۱۴ روزه هوا، قیمت اسکی‌پس و وب‌کم زنده.',
    keywords: 'اسکی گرجستان، پیست گودائوری، باکوریانی، تتنولدی، هاتسوالی، گودردزی',
  },
  ar: {
    title: 'InfoSnow جورجيا | تقارير الثلوج المباشرة وخرائط المسارات والطقس',
    description:
      'الدليل الشامل لمنتجعات التزلج في جورجيا: غودوري، باكورياني، تيتنولدي، هاتسفالي وغوديردزي. سماكة الثلج المباشرة، خرائط MTA التفاعلية، توقعات الطقس لـ 14 يوماً وأسعار التذاكر.',
    keywords: 'التزلج في جورجيا، غودوري، باكورياني، تيتنولدي، هاتسفالي، غوديردزي',
  },
};

type SectionKey = 'comparador' | 'historico' | 'webcams' | 'videos' | 'opiniones' | 'comunidad' | 'admin';

const SECTION_SEO: Record<SectionKey, Record<SupportedLangCode, LocalizedRouteCopy>> = {
  comparador: {
    es: {
      title: 'Comparador de Estaciones de Georgia | InfoSnow Georgia',
      description: 'Compara en gráficos interactivos cotas, km de pistas, precios de forfait, espesores reales y escuelas entre Gudauri, Bakuriani, Tetnuldi, Hatsvali y Goderdzi.',
      keywords: 'comparar estaciones Georgia, Gudauri vs Tetnuldi, precios forfait Georgia',
    },
    en: {
      title: 'Georgia Ski Resorts Comparison | InfoSnow Georgia',
      description: 'Side-by-side comparison of altitude, skiable km, official MTA lift pass prices, real snow depths and services across Gudauri, Bakuriani, Tetnuldi, Hatsvali and Goderdzi.',
      keywords: 'compare Georgia ski resorts, Gudauri vs Bakuriani, Tetnuldi snow comparison',
    },
    ka: {
      title: 'საქართველოს კურორტების შედარება | InfoSnow',
      description: 'შეადარეთ გუდაურის, ბაკურიანის, თეთნულდის, ჰაწვალისა და გოდერძის სიმაღლეები, ტრასები, ფასები და თოვლის საფარი.',
      keywords: 'კურორტების შედარება, გუდაური ბაკურიანი თეთნულდი',
    },
    tr: {
      title: 'Gürcistan Kayak Merkezleri Karşılaştırması | InfoSnow',
      description: 'Gudauri, Bakuriani, Tetnuldi, Hatsvali ve Goderdzi pist uzunluğu, irtifa, skipass fiyatı ve kar kalınlığı karşılaştırması.',
      keywords: 'Gürcistan kayak karşılaştırma, Gudauri Bakuriani farkları',
    },
    az: {
      title: 'Gürcüstan Xizək Kurortlarının Müqayisəsi | InfoSnow',
      description: 'Qudauri, Bakuriani, Tetnuldi, Hatsvali və Goderdzi yüksəklik, tras uzunluğu, qar qalınlığı və skipass qiymətlərinin müqayisəsi.',
      keywords: 'Qudauri Bakuriani müqayisə, Gürcüstan xizək kurortları',
    },
    ru: {
      title: 'Сравнение горнолыжных курортов Грузии | InfoSnow',
      description: 'Сравнение высот, длины трасс, глубины снега и цен на ски-пассы в Гудаури, Бакуриани, Тетнулди, Хацвали и Годердзи.',
      keywords: 'сравнение курортов Грузии, Гудаури или Бакуриани, Тетнулди',
    },
    'zh-CN': {
      title: '格鲁吉亚滑雪场横向对比 | InfoSnow Georgia',
      description: '对比古多里、巴库里阿尼、特特努尔迪、哈茨瓦利和戈代尔济的海拔落差、雪道公里数、雪票价格与实时积雪厚度。',
      keywords: '格鲁吉亚雪场对比, 古多里对比巴库里阿尼',
    },
    fa: {
      title: 'مقایسه پیست‌های اسکی گرجستان | InfoSnow',
      description: 'مقایسه ارتفاع، طول پیست، عمق برف و قیمت بلیط گودائوری، باکوریانی، تتنولدی، هاتسوالی و گودردزی.',
      keywords: 'مقایسه پیست اسکی گرجستان، گودائوری باکوریانی',
    },
    ar: {
      title: 'مقارنة منتجعات التزلج في جورجيا | InfoSnow',
      description: 'مقارنة شاملة للارتفاعات، طول المسارات، عمق الثلوج وأسعار التذاكر بين غودوري وباكورياني وتيتنولدي وهاتسفالي وغوديردزي.',
      keywords: 'مقارنة منتجعات جورجيا، غودوري باكورياني',
    },
  },
  historico: {
    es: {
      title: 'Calendario Histórico de Nieve y Fechas de Apertura | InfoSnow Georgia',
      description: 'Histórico multi-temporada (2021–2027) de espesores diarios de nieve, promedios anuales y Timeline de apertura y cierre de las 5 estaciones de Georgia.',
      keywords: 'histórico nieve Georgia, cuando abre Gudauri, mejor época esquiar Georgia, Google Charts Timeline',
    },
    en: {
      title: 'Historical Snow Calendar & Opening/Closing Dates | InfoSnow Georgia',
      description: 'Multi-season daily snow depth archive (2021–2027), historical snow averages and interactive opening/closing season timeline for all 5 Georgian ski resorts.',
      keywords: 'Georgia ski season dates, when does Gudauri open, historical snow depth Georgia',
    },
    ka: {
      title: 'თოვლის ისტორიული კალენდარი და სეზონის ვადები | InfoSnow',
      description: '2021–2027 წლების თოვლის ყოველდღიური არქივი, საშუალო მაჩვენებლები და სეზონის გახსნა-დახურვის გრაფიკი საქართველოს 5 კურორტზე.',
      keywords: 'სეზონის გახსნა გუდაური, თოვლის ისტორია საქართველო',
    },
    tr: {
      title: 'Tarihsel Kar Takvimi ve Sezon Açılış Tarihleri | InfoSnow',
      description: 'Gürcistan kayak merkezleri 2021–2027 günlük kar derinliği arşivi, çok yıllı ortalamalar ve ortalama sezon açılış/kapanış zaman çizelgesi.',
      keywords: 'Gudauri ne zaman açılır, Gürcistan kar takvimi',
    },
    az: {
      title: 'Tarixi Qar Təqvimi və Mövsüm Açılış Tarixləri | InfoSnow',
      description: 'Gürcüstan kurortları üzrə 2021–2027 illik qar qalınlığı arxivi, orta göstəricilər və açılış/bağlanış cədvəli.',
      keywords: 'Qudauri mövsüm açılışı, tarixi qar qalınlığı',
    },
    ru: {
      title: 'Архив снега и даты открытия/закрытия сезона в Грузии | InfoSnow',
      description: 'Многолетний календарь толщины снега (2021–2027), средние значения и таймлайн открытия/закрытия сезона на 5 курортах Грузии.',
      keywords: 'когда открывается сезон в Гудаури, архив снега Грузия',
    },
    'zh-CN': {
      title: '格鲁吉亚历年积雪日历与开板闭板时间线 | InfoSnow',
      description: '查询2021–2027年格鲁吉亚五大雪场每日积雪深度热力日历、多年均值曲线及平均开季与闭季时间表。',
      keywords: '古多里开板时间, 格鲁吉亚雪季日历, 历年积雪深度',
    },
    fa: {
      title: 'تقویم تاریخی برف و زمان بازگشایی پیست‌های گرجستان | InfoSnow',
      description: 'آرشیو روزانه عمق برف (۲۰۲۱ تا ۲۰۲۷)، میانگین سالانه و جدول زمانی باز و بسته شدن پیست‌های گرجستان.',
      keywords: 'زمان بازگشایی پیست گودائوری، تقویم برف گرجستان',
    },
    ar: {
      title: 'السجل التاريخي للثلوج ومواعيد افتتاح المواسم في جورجيا | InfoSnow',
      description: 'أرشيف سماكة الثلوج اليومية (2021–2027)، المتوسطات السنوية والجدول الزمني لافتتاح وإغلاق موسم التزلج في جورجيا.',
      keywords: 'موسم التزلج في جورجيا، متى يفتح منتجع غودوري',
    },
  },
  webcams: {
    es: {
      title: 'Webcams en Vivo y Galería Oficial MTA | InfoSnow Georgia',
      description: 'Cámaras web oficiales e imágenes recientes en alta resolución de Gudauri, Bakuriani, Tetnuldi, Hatsvali y Goderdzi con visor interno HD.',
      keywords: 'webcams Gudauri, cámaras en vivo Georgia, fotos pistas Bakuriani Tetnuldi',
    },
    en: {
      title: 'Live Webcams & Official Mountain Gallery | InfoSnow Georgia',
      description: 'Live mountain webcams and recent high-resolution photos from Gudauri, Bakuriani, Tetnuldi, Hatsvali and Goderdzi.',
      keywords: 'Gudauri live webcam, Georgia ski cameras, Bakuriani Tetnuldi photos',
    },
    ka: {
      title: 'ლაივ ვებკამერები და ფოტო გალერეა | InfoSnow',
      description: 'გუდაურის, ბაკურიანის, თეთნულდის, ჰაწვალისა და გოდერძის ოფიციალური ვებკამერები და ფოტოები.',
      keywords: 'გუდაური ლაივ კამერა, ბაკურიანი ვებკამერა',
    },
    tr: {
      title: 'Canlı Web Kameraları ve Resmi Fotoğraf Galerisi | InfoSnow',
      description: 'Gudauri, Bakuriani, Tetnuldi, Hatsvali ve Goderdzi canlı dağ kameraları ve yüksek çözünürlüklü pist fotoğrafları.',
      keywords: 'Gudauri canlı kamera, Gürcistan kayak webcam',
    },
    az: {
      title: 'Canlı Vebkameralar və Rəsmi Qalereya | InfoSnow',
      description: 'Qudauri, Bakuriani, Tetnuldi, Hatsvali və Goderdzi canlı dağ kameraları və fotoşəkilləri.',
      keywords: 'Qudauri canlı kamera, Gürcüstan xizək kameraları',
    },
    ru: {
      title: 'Веб-камеры онлайн и официальные фото курортов Грузии | InfoSnow',
      description: 'Прямые веб-камеры и свежие фотографии склонов Гудаури, Бакуриани, Тетнулди, Хацвали и Годердзи.',
      keywords: 'веб камеры Гудаури онлайн, камеры Бакуриани Тетнулди',
    },
    'zh-CN': {
      title: '格鲁吉亚滑雪场实时摄像头与高清图库 | InfoSnow',
      description: '查看古多里、巴库里阿尼、特特努尔迪、哈茨瓦利和戈代尔济的实时山地摄像头和最新高清照片。',
      keywords: '古多里摄像头, 格鲁吉亚雪场实况照片',
    },
    fa: {
      title: 'وب‌کم‌های زنده و گالری تصاویر پیست‌های گرجستان | InfoSnow',
      description: 'دوربین‌های زنده کوهستان و تصاویر باکیفیت از گودائوری، باکوریانی، تتنولدی، هاتسوالی و گودردزی.',
      keywords: 'وب کم زنده گودائوری، عکس پیست باکوریانی',
    },
    ar: {
      title: 'الكاميرات المباشرة ومعرض الصور الرسمي | InfoSnow',
      description: 'كاميرات البث المباشر وأحدث الصور عالية الدقة من منتجعات التزلج في جورجيا.',
      keywords: 'كاميرات غودوري المباشرة، صور تزلج جورجيا',
    },
  },
  videos: {
    es: {
      title: 'Vídeos de Descenso POV por Pista y Dron 4K | InfoSnow Georgia',
      description: 'Vídeos oficiales MTA y descensos en cámara subjetiva POV de cada una de las 80 pistas oficiales de esquí en Georgia.',
      keywords: 'vídeos esquí Gudauri, descensos POV Tetnuldi Hatsvali, dron Cáucaso',
    },
    en: {
      title: 'Ski Run POV Videos & Official Resort Footage | InfoSnow Georgia',
      description: 'Watch official MTA clips and skier POV descent videos mapped trail by trail across all 80 runs in Georgia.',
      keywords: 'Gudauri POV ski video, Tetnuldi freeride video, Georgia ski trails video',
    },
    ka: {
      title: 'სათხილამურო ტრასების ვიდეოები და დრონის კადრები | InfoSnow',
      description: 'საქართველოს კურორტების ოფიციალური ვიდეოები და თითოეული ტრასის POV დაშვება.',
      keywords: 'გუდაური ვიდეო, ტრასების დაშვება',
    },
    tr: {
      title: 'Pist İniş POV Videoları ve Resmi Görüntüler | InfoSnow',
      description: 'Gürcistan resmi kayak merkezlerinin her bir pisti için POV iniş videoları ve MTA tanıtım görüntüleri.',
      keywords: 'Gudauri kayak videosu, Gürcistan pist inişleri',
    },
    az: {
      title: 'Tras Eniş POV Videoları və Rəsmi Görüntülər | InfoSnow',
      description: 'Gürcüstan kurortlarının bütün xizək trasları üzrə POV eniş videoları və MTA görüntüləri.',
      keywords: 'Qudauri xizək videosu, eniş videoları',
    },
    ru: {
      title: 'Видео спуска по трассам (POV) и съёмка с дрона | InfoSnow Грузия',
      description: 'Официальные ролики MTA и видео спусков от первого лица по каждой трассе Гудаури, Бакуриани, Тетнулди, Хацвали и Годердзи.',
      keywords: 'видео трасс Гудаури, спуск на лыжах Грузия POV',
    },
    'zh-CN': {
      title: '雪道滑行第一视角视频与航拍影像 | InfoSnow Georgia',
      description: '按雪道点播格鲁吉亚五大雪场80条官方雪道的POV第一视角滑行视频与官方航拍大片。',
      keywords: '古多里滑行视频, 格鲁吉亚雪道POV',
    },
    fa: {
      title: 'ویدیوهای اسکی از نمای اول‌شخص پیست‌های گرجستان | InfoSnow',
      description: 'تماشای ویدیوهای رسمی و اسکی POV برای تمام ۸۰ پیست رسمی اسکی در گرجستان.',
      keywords: 'ویدیو اسکی گودائوری، ویدیو پیست تتنولدی',
    },
    ar: {
      title: 'فيديوهات التزلج والتصوير الجوي لمسارات جورجيا | InfoSnow',
      description: 'شاهد مقاطع الفيديو الرسمية ومشاهد النزول لكل مسار تزلج في منتجعات جورجيا الخمسة.',
      keywords: 'فيديو تزلج غودوري، مسارات جورجيا',
    },
  },
  opiniones: {
    es: {
      title: 'Opiniones de Esquiadores y Reportes de Pistas | InfoSnow Georgia',
      description: 'Lee y publica valoraciones por pista sobre calidad de la nieve, afluencia y estado real en Gudauri, Bakuriani, Tetnuldi, Hatsvali y Goderdzi.',
      keywords: 'opiniones Gudauri, reseñas estaciones Georgia, calidad nieve Cáucaso',
    },
    en: {
      title: 'Skier Reviews & Trail Condition Reports | InfoSnow Georgia',
      description: 'Read and post real skier feedback by trail covering snow quality, crowd levels and photos across Georgia ski resorts.',
      keywords: 'Gudauri reviews, Georgia ski conditions feedback, Tetnuldi opinions',
    },
    ka: {
      title: 'მოთხილამურეთა შეფასებები და გამოხმაურებები | InfoSnow',
      description: 'წაიკითხეთ და დატოვეთ შეფასებები თოვლის ხარისხსა და ტრასების მდგომარეობაზე საქართველოს კურორტებზე.',
      keywords: 'გუდაური შეფასებები, ბაკურიანი კომენტარები',
    },
    tr: {
      title: 'Kayakçı Yorumları ve Pist Değerlendirmeleri | InfoSnow',
      description: 'Gürcistan kayak merkezlerindeki kar kalitesi, kalabalık durumu ve pist koşulları hakkında gerçek kullanıcı yorumları.',
      keywords: 'Gudauri yorumları, Gürcistan kayak tavsiyeleri',
    },
    az: {
      title: 'Xizəkçilərin Rəyləri və Tras Şərhləri | InfoSnow',
      description: 'Gürcüstan xizək kurortlarında qar keyfiyyəti və trasların vəziyyəti barədə istifadəçi rəyləri.',
      keywords: 'Qudauri rəylər, Gürcüstan xizək rəyləri',
    },
    ru: {
      title: 'Отзывы лыжников и отчёты о состоянии трасс | InfoSnow Грузия',
      description: 'Реальные отзывы о качестве снега, очередях и трассах в Гудаури, Бакуриани, Тетнулди, Хацвали и Годердзи.',
      keywords: 'отзывы Гудаури, состояние трасс Бакуриани Тетнулди',
    },
    'zh-CN': {
      title: '雪友真实评价与雪道状态反馈 | InfoSnow Georgia',
      description: '查看或发布关于古多里、巴库里阿尼、特特努尔迪、哈茨瓦利和戈代尔济各雪道雪质与人流量的真实评价。',
      keywords: '古多里滑雪评价, 格鲁吉亚滑雪攻略反馈',
    },
    fa: {
      title: 'نظرات اسکی‌بازان و گزارش وضعیت پیست‌ها | InfoSnow',
      description: 'خواندن و ثبت نظرات واقعی درباره کیفیت برف و شلوغی پیست‌های گرجستان.',
      keywords: 'نظرات پیست گودائوری، گزارش برف گرجستان',
    },
    ar: {
      title: 'آراء المتزلجين وتقارير حالة المسارات | InfoSnow جورجيا',
      description: 'اقرأ وشارك تقييمات المتزلجين حول جودة الثلوج والازدحام في منتجعات التزلج الجورجية.',
      keywords: 'آراء التزلج غودوري، تقييم منتجعات جورجيا',
    },
  },
  comunidad: {
    es: {
      title: 'Comunidad Ski Tinder & Quedadas en Georgia | InfoSnow Georgia',
      description: 'Conoce otros esquiadores en Gudauri, Bakuriani, Tetnuldi, Hatsvali y Goderdzi: perfiles Tinder con fotos y vídeos, calendario con puntos de encuentro, excursiones grupales, swipes y chats 1 a 1.',
      keywords: 'comunidad esquí Georgia, tinder esquiadores, quedadas Gudauri, compañeros esquí',
    },
    en: {
      title: 'Ski Community, Meetups & Skier Tinder | InfoSnow Georgia',
      description: 'Meet skiers and snowboarders in Georgia: Tinder-style skier profiles, ski calendar with meeting points, group trips, swipe right/left and 1-on-1 chats.',
      keywords: 'Georgia ski community, meet skiers Gudauri, ski buddy Georgia',
    },
    ka: { title: 'მოთხილამურეთა საზოგადოება | InfoSnow', description: 'გაიცანით მოთხილამურეები საქართველოში', keywords: 'comunidad' },
    tr: { title: 'Kayak Topluluğu ve Buluşmalar | InfoSnow', description: 'Gürcistan kayakçıları ile tanışın', keywords: 'comunidad' },
    az: { title: 'Xizək İcması və Görüşlər | InfoSnow', description: 'Gürcüstanda xizəkçilərlə tanış olun', keywords: 'comunidad' },
    ru: { title: 'Сообщество лыжников Грузии | InfoSnow', description: 'Знакомства и совместное катание на курортах Грузии', keywords: 'comunidad' },
    'zh-CN': { title: '格鲁吉亚滑雪社区与约伴 | InfoSnow', description: '结识雪友、约伴滑雪与群聊', keywords: 'comunidad' },
    fa: { title: 'انجمن اسکی‌بازان گرجستان | InfoSnow', description: 'آشنایی با اسکی‌بازان و هماهنگی گروهی', keywords: 'comunidad' },
    ar: { title: 'مجتمع المتزلجين في جورجيا | InfoSnow', description: 'تعارف المتزلجين وتنظيم الرحلات الجماعية', keywords: 'comunidad' },
  },
  admin: {
    es: {
      title: 'Panel de Administración y Analítica | InfoSnow Georgia',
      description: 'Acceso restringido al administrador para consultar tráfico diario y permanencia.',
      keywords: 'admin infosnow',
    },
    en: {
      title: 'Admin Analytics Panel | InfoSnow Georgia',
      description: 'Restricted admin analytics console.',
      keywords: 'admin infosnow',
    },
    ka: { title: 'ადმინ პანელი | InfoSnow', description: 'ადმინისტრატორის ანალიტიკა', keywords: 'admin' },
    tr: { title: 'Yönetici Paneli | InfoSnow', description: 'Yönetici analitik paneli', keywords: 'admin' },
    az: { title: 'Admin Paneli | InfoSnow', description: 'Admin analitikası', keywords: 'admin' },
    ru: { title: 'Панель администратора | InfoSnow', description: 'Аналитика посещаемости', keywords: 'admin' },
    'zh-CN': { title: '管理后台 | InfoSnow', description: '管理员访问统计面板', keywords: 'admin' },
    fa: { title: 'پنل مدیریت | InfoSnow', description: 'آمار بازدیدکنندگان', keywords: 'admin' },
    ar: { title: 'لوحة الإدارة | InfoSnow', description: 'تحليلات الزوار', keywords: 'admin' },
  },
};

@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly titleSvc = inject(Title);
  private readonly metaSvc = inject(Meta);
  private readonly router = inject(Router);
  private readonly i18n = inject(TranslationService);
  private readonly weatherSvc = inject(WeatherService);

  constructor() {
    if (typeof window !== 'undefined') {
      this.applySeo();
      this.router.events
        .pipe(filter((ev): ev is NavigationEnd => ev instanceof NavigationEnd))
        .subscribe(() => this.applySeo());

      effect(() => {
        const _lang = this.i18n.currentLang();
        const _weather = this.weatherSvc.weatherByResort();
        this.applySeo();
      });
    }
  }

  public applySeo(): void {
    if (typeof document === 'undefined') return;

    const rawUrl = this.router.url || (typeof window !== 'undefined' ? window.location.pathname : '/');
    const cleanPath = this.normalizePath(rawUrl);
    const lang = this.i18n.currentLang();
    const langOpt = this.i18n.getCurrentOption();

    document.documentElement.lang = lang;
    document.documentElement.dir = langOpt.dir;

    const isAdmin = cleanPath.startsWith('/admin');
    const resortMatch = cleanPath.match(/^\/estacion\/([a-z0-9-]+)$/i);
    const resort = resortMatch ? RESORTS_BY_SLUG[resortMatch[1] as ResortSlug] : undefined;

    const copy = resort
      ? this.buildResortSeo(resort, lang)
      : this.getStaticRouteCopy(cleanPath, lang);

    const canonicalUrl = this.buildLocalizedUrl(cleanPath, lang);
    const imageUrl = this.toAbsoluteUrl(resort?.heroImageUrl || '/mta-media/gudauri-map.jpg');

    this.titleSvc.setTitle(copy.title);

    this.metaSvc.updateTag({ name: 'description', content: copy.description });
    this.metaSvc.updateTag({ name: 'keywords', content: copy.keywords });
    this.metaSvc.updateTag({
      name: 'robots',
      content: isAdmin ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1',
    });
    this.metaSvc.updateTag({ name: 'language', content: lang });

    this.metaSvc.updateTag({ property: 'og:type', content: 'website' });
    this.metaSvc.updateTag({ property: 'og:site_name', content: 'InfoSnow Georgia' });
    this.metaSvc.updateTag({ property: 'og:title', content: copy.title });
    this.metaSvc.updateTag({ property: 'og:description', content: copy.description });
    this.metaSvc.updateTag({ property: 'og:url', content: canonicalUrl });
    this.metaSvc.updateTag({ property: 'og:locale', content: OG_LOCALE_BY_LANG[lang] });
    this.metaSvc.updateTag({ property: 'og:image', content: imageUrl });

    this.metaSvc.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
    this.metaSvc.updateTag({ name: 'twitter:title', content: copy.title });
    this.metaSvc.updateTag({ name: 'twitter:description', content: copy.description });
    this.metaSvc.updateTag({ name: 'twitter:image', content: imageUrl });

    this.updateCanonicalAndHreflang(cleanPath, canonicalUrl);
    this.updateStructuredData(cleanPath, lang, canonicalUrl, copy, imageUrl, resort);
  }

  private normalizePath(url: string): string {
    const base = url.split('?')[0].split('#')[0] || '/';
    return base.startsWith('/') ? base : `/${base}`;
  }

  private buildLocalizedUrl(cleanPath: string, lang: SupportedLangCode): string {
    const pathPart = cleanPath === '/' ? '' : cleanPath;
    return lang === 'es' ? `${SITE_ORIGIN}${pathPart || '/'}` : `${SITE_ORIGIN}${pathPart || '/'}?lang=${encodeURIComponent(lang)}`;
  }

  private toAbsoluteUrl(assetUrl: string): string {
    if (/^https?:\/\//i.test(assetUrl)) return assetUrl;
    const clean = assetUrl.startsWith('/') ? assetUrl : `/${assetUrl}`;
    return `${SITE_ORIGIN}${clean}`;
  }

  private getStaticRouteCopy(cleanPath: string, lang: SupportedLangCode): LocalizedRouteCopy {
    const key = cleanPath.replace(/^\//, '').split('/')[0] as SectionKey;
    if (key && SECTION_SEO[key]) {
      return SECTION_SEO[key][lang] || SECTION_SEO[key].es;
    }
    return HOME_SEO[lang] || HOME_SEO.es;
  }

  private buildResortSeo(r: ResortProfile, lang: SupportedLangCode): LocalizedRouteCopy {
    const rName = RESORT_LOCALIZED_NAMES[r.slug]?.[lang] || r.name;
    const w = this.weatherSvc.weatherByResort()[r.slug];
    const snowTop = w?.currentSnowTopCm ?? 0;
    const snowBase = w?.currentSnowBaseCm ?? 0;
    const tempBase = w?.currentTempBaseC ?? 0;
    const passGel = r.skipassTiers[0]?.foreignerGel ?? 0;

    switch (lang) {
      case 'en':
        return {
          title: `${rName} Ski Resort | Snow Depth (${snowTop}cm), Trails & Weather | InfoSnow`,
          description: `${rName} live report (${r.minElevationM}m–${r.maxElevationM}m): ${r.trails.length} official MTA trails (${r.officialCatalogKm} km), ${r.lifts.length} lifts, snow depth ${snowBase}/${snowTop} cm, ${tempBase}°C, 14-day forecast and skipass ${passGel} GEL.`,
          keywords: `${rName} ski, ${rName} snow report, ${rName} trail map, ${rName} weather, MTA Georgia`,
        };
      case 'ka':
        return {
          title: `${rName} | თოვლის საფარი (${snowTop} სმ), ტრასები და ამინდი | InfoSnow`,
          description: `${rName} (${r.minElevationM}მ–${r.maxElevationM}მ): ${r.trails.length} ოფიციალური ტრასა (${r.officialCatalogKm} კმ), ${r.lifts.length} საბაგირო, თოვლი ${snowBase}/${snowTop} სმ, სკიპასი ${passGel} ლარი.`,
          keywords: `${rName}, თოვლი, სათხილამურო ტრასები, MTA საქართველო`,
        };
      case 'tr':
        return {
          title: `${rName} Kayak Merkezi | Kar (${snowTop}cm), Pist Haritası ve Hava | InfoSnow`,
          description: `${rName} (${r.minElevationM}m–${r.maxElevationM}m): ${r.trails.length} resmi MTA pisti (${r.officialCatalogKm} km), ${r.lifts.length} lift, kar ${snowBase}/${snowTop} cm, 14 günlük hava, skipass ${passGel} GEL.`,
          keywords: `${rName} kayak, ${rName} kar kalınlığı, ${rName} pist haritası, Gürcistan kayak`,
        };
      case 'az':
        return {
          title: `${rName} Xizək Kurortu | Qar (${snowTop}sm), Traslar və Hava | InfoSnow`,
          description: `${rName} (${r.minElevationM}m–${r.maxElevationM}m): ${r.trails.length} rəsmi MTA trası (${r.officialCatalogKm} km), qar ${snowBase}/${snowTop} sm, 14 günlük hava və skipass ${passGel} GEL.`,
          keywords: `${rName} xizək, ${rName} qar qalınlığı, Gürcüstan xizək`,
        };
      case 'ru':
        return {
          title: `${rName} | Снег (${snowTop} см), карта трасс MTA и погода | InfoSnow`,
          description: `Курорт ${rName} (${r.minElevationM}–${r.maxElevationM} м): ${r.trails.length} официальных трасс MTA (${r.officialCatalogKm} км), ${r.lifts.length} подъёмников, глубина снега ${snowBase}/${snowTop} см, ски-пасс ${passGel} лари.`,
          keywords: `${rName} снег онлайн, ${rName} карта трасс, ${rName} погода, ски пасс ${rName}`,
        };
      case 'zh-CN':
        return {
          title: `${rName} 滑雪场 | 实时积雪 (${snowTop}cm)、雪道图与14天天气 | InfoSnow`,
          description: `${rName}（海拔 ${r.minElevationM}m–${r.maxElevationM}m）：${r.trails.length} 条MTA官方雪道（${r.officialCatalogKm}公里），${r.lifts.length} 条缆车，积雪 ${snowBase}/${snowTop}cm，雪票 ${passGel} GEL。`,
          keywords: `${rName}滑雪, ${rName}雪况, ${rName}雪道图, 格鲁吉亚滑雪`,
        };
      case 'fa':
        return {
          title: `${rName} | عمق برف (${snowTop} سانتی‌متر)، نقشه پیست و هواشناسی | InfoSnow`,
          description: `پیست اسکی ${rName} (${r.minElevationM} تا ${r.maxElevationM} متر): ${r.trails.length} پیست رسمی MTA، برف ${snowBase}/${snowTop} سانتی‌متر، پیش‌بینی ۱۴ روزه و بلیط ${passGel} لاری.`,
          keywords: `اسکی ${rName}، نقشه پیست ${rName}، برف ${rName}`,
        };
      case 'ar':
        return {
          title: `${rName} | سماكة الثلج (${snowTop} سم)، خريطة المسارات والطقس | InfoSnow`,
          description: `منتجع ${rName} (${r.minElevationM}م–${r.maxElevationM}م): ${r.trails.length} مساراً رسمياً، ${r.lifts.length} مصاعد، ثلج ${snowBase}/${snowTop} سم وتذكرة ${passGel} لاري.`,
          keywords: `تزلج ${rName}، طقس ${rName}، خريطة مسارات ${rName}`,
        };
      case 'es':
      default:
        return {
          title: `${rName} | Nieve (${snowTop}cm), Mapa de Pistas y Meteo 14d | InfoSnow Georgia`,
          description: `Parte oficial de ${rName} (${r.minElevationM}m–${r.maxElevationM}m): ${r.trails.length} pistas MTA (${r.officialCatalogKm} km), ${r.lifts.length} remontes, espesor ${snowBase}/${snowTop} cm, meteo 14 días, forfait ${passGel} GEL y vídeos.`,
          keywords: `esquiar ${rName}, parte de nieve ${rName}, mapa pistas ${rName}, forfait ${rName} Georgia`,
        };
    }
  }

  private updateCanonicalAndHreflang(cleanPath: string, canonicalUrl: string): void {
    let canonical = document.querySelector<HTMLLinkElement>('link#infosnow-canonical, link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.id = 'infosnow-canonical';
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;

    document.querySelectorAll('link[data-infosnow-hreflang="true"]').forEach((el) => el.remove());

    for (const langOpt of this.i18n.languages) {
      const link = document.createElement('link');
      link.rel = 'alternate';
      link.hreflang = langOpt.code;
      link.href = this.buildLocalizedUrl(cleanPath, langOpt.code);
      link.setAttribute('data-infosnow-hreflang', 'true');
      document.head.appendChild(link);
    }

    const xDefault = document.createElement('link');
    xDefault.rel = 'alternate';
    xDefault.hreflang = 'x-default';
    xDefault.href = this.buildLocalizedUrl(cleanPath, 'en');
    xDefault.setAttribute('data-infosnow-hreflang', 'true');
    document.head.appendChild(xDefault);
  }

  private updateStructuredData(
    cleanPath: string,
    lang: SupportedLangCode,
    canonicalUrl: string,
    copy: LocalizedRouteCopy,
    imageUrl: string,
    resort?: ResortProfile
  ): void {
    const graph: Record<string, unknown>[] = [
      {
        '@type': 'WebSite',
        '@id': `${SITE_ORIGIN}/#website`,
        url: SITE_ORIGIN,
        name: 'InfoSnow Georgia',
        inLanguage: this.i18n.languages.map((l) => l.code),
        description: HOME_SEO[lang]?.description || HOME_SEO.es.description,
      },
      {
        '@type': 'WebPage',
        url: canonicalUrl,
        name: copy.title,
        description: copy.description,
        inLanguage: lang,
        isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
      },
    ];

    if (resort) {
      const w = this.weatherSvc.weatherByResort()[resort.slug];
      graph.push({
        '@type': 'SkiResort',
        name: RESORT_LOCALIZED_NAMES[resort.slug]?.[lang] || resort.name,
        url: canonicalUrl,
        image: imageUrl,
        description: copy.description,
        address: {
          '@type': 'PostalAddress',
          addressRegion: resort.region,
          addressCountry: 'GE',
        },
        geo: {
          '@type': 'GeoCoordinates',
          latitude: resort.coordinates.lat,
          longitude: resort.coordinates.lon,
          elevation: `${resort.maxElevationM} m`,
        },
        priceRange: `${resort.skipassTiers[0]?.foreignerGel || 70} GEL`,
        additionalProperty: [
          { '@type': 'PropertyValue', name: 'SummitElevation', value: `${resort.maxElevationM} m` },
          { '@type': 'PropertyValue', name: 'BaseElevation', value: `${resort.minElevationM} m` },
          { '@type': 'PropertyValue', name: 'SnowDepthTopCm', value: `${w?.currentSnowTopCm ?? 0} cm` },
          { '@type': 'PropertyValue', name: 'SkiTrailsCount', value: resort.trails.length },
          { '@type': 'PropertyValue', name: 'SkiLiftsCount', value: resort.lifts.length },
        ],
      });
    } else if (cleanPath === '/' || cleanPath === '') {
      graph.push({
        '@type': 'ItemList',
        name: 'Georgia Official MTA Ski Resorts',
        numberOfItems: GEORGIA_RESORTS.length,
        itemListElement: GEORGIA_RESORTS.map((r, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: RESORT_LOCALIZED_NAMES[r.slug]?.[lang] || r.name,
          url: this.buildLocalizedUrl(`/estacion/${r.slug}`, lang),
        })),
      });
    }

    let script = document.querySelector<HTMLScriptElement>('script#infosnow-jsonld');
    if (!script) {
      script = document.createElement('script');
      script.id = 'infosnow-jsonld';
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': graph,
    });
  }
}
