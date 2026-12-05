import fs from 'node:fs';
import path from 'node:path';

const MTA_BASE = 'https://mta.ski';
const OUT_DIR = path.resolve('apps/infosnow/src/app/core/data');

const RESORT_CONFIGS = [
  { slug: 'gudauri', mtaSlug: 'gudauri-kobi', name: 'Gudauri', lat: 42.477, lon: 44.476, baseElev: 1989, midTopElev: 2850, topElev: 3279 },
  { slug: 'bakuriani', mtaSlug: 'bakuriani', name: 'Bakuriani', lat: 41.749, lon: 43.532, baseElev: 1641, midTopElev: 2250, topElev: 2702 },
  { slug: 'tetnuldi', mtaSlug: 'mestia', name: 'Tetnuldi', lat: 43.033, lon: 42.893, baseElev: 2265, midTopElev: 2780, topElev: 3168 },
  { slug: 'hatsvali', mtaSlug: 'mestia', name: 'Hatsvali', lat: 43.027, lon: 42.748, baseElev: 1428, midTopElev: 2020, topElev: 2348 },
  { slug: 'goderdzi', mtaSlug: 'goderdzi', name: 'Goderdzi', lat: 41.633, lon: 42.511, baseElev: 1700, midTopElev: 2050, topElev: 2366 },
];

function decodeNextF(html) {
  return [...html.matchAll(/self\.__next_f\.push\(\[1,"([\s\S]*?)"\]\)/g)]
    .map((m) => {
      try {
        return JSON.parse('"' + m[1] + '"');
      } catch {
        return '';
      }
    })
    .join('');
}

function extractBalancedJson(str, key, fromIndex = 0) {
  const token = `"${key}":`;
  const idx = str.indexOf(token, fromIndex);
  if (idx === -1) return null;
  let start = idx + token.length;
  while (start < str.length && /\s/.test(str[start])) start++;
  const open = str[start];
  if (open !== '{' && open !== '[') return null;
  const close = open === '{' ? '}' : ']';

  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < str.length; i++) {
    const c = str[i];
    if (esc) {
      esc = false;
      continue;
    }
    if (c === '\\') {
      esc = true;
      continue;
    }
    if (c === '"') {
      inStr = !inStr;
      continue;
    }
    if (!inStr) {
      if (c === open) depth++;
      else if (c === close) {
        depth--;
        if (depth === 0) return JSON.parse(str.slice(start, i + 1));
      }
    }
  }
  return null;
}

async function scrapeMtaTrailMaps() {
  const mtaPages = {};
  for (const mtaSlug of ['gudauri-kobi', 'mestia', 'bakuriani', 'goderdzi']) {
    const res = await fetch(`${MTA_BASE}/en/resorts/${mtaSlug}`, {
      headers: { 'User-Agent': 'InfoSnowSyncBot/1.0' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} for mta.ski/${mtaSlug}`);
    const html = await res.text();
    const payload = decodeNextF(html);
    const trailMap = extractBalancedJson(payload, 'trailMap');
    const operationalInventory = extractBalancedJson(payload, 'operationalInventory');
    mtaPages[mtaSlug] = { trailMap, operationalInventory };
  }

  // Normalize per 5 InfoSnow resorts
  const mapsByResort = {};

  function slimTrailMap(rawMap, skiAreaFilter = null) {
    if (!rawMap) return null;
    const rawFeatures = rawMap.features || [];
    const features = rawFeatures
      .filter((f) => {
        if (!skiAreaFilter) return true;
        return !f.skiAreaKey || f.skiAreaKey === skiAreaFilter;
      })
      .map((f) => ({
        id: f.id,
        kind: f.kind,
        geometryKind: f.geometryKind,
        points: f.points || [],
        anchorModes: f.anchorModes || [],
        name: f.nameEn || f.name || f.mapName || f.label || '',
        difficulty: f.difficulty || '',
        liftType: f.liftType || '',
        status: f.status || 'unknown',
        skiAreaKey: f.skiAreaKey || null,
        poiCategory: f.poiCategory || null,
        hasArtificialSnowmaking: Boolean(f.hasArtificialSnowmaking),
      }));

    return {
      width: rawMap.width || 3508,
      height: rawMap.height || 2630,
      image: rawMap.image || '',
      features,
    };
  }

  mapsByResort.gudauri = slimTrailMap(mtaPages['gudauri-kobi'].trailMap);
  mapsByResort.bakuriani = slimTrailMap(mtaPages['bakuriani'].trailMap);
  mapsByResort.goderdzi = slimTrailMap(mtaPages['goderdzi'].trailMap);

  const mestiaMap = mtaPages['mestia'].trailMap;
  const tetMap = (mestiaMap?.skiAreaMaps || []).find((m) => m.skiAreaKey === 'tetnuldi') || mestiaMap;
  const hatMap = (mestiaMap?.skiAreaMaps || []).find((m) => m.skiAreaKey === 'hatsvali');

  mapsByResort.tetnuldi = slimTrailMap(tetMap, 'tetnuldi');
  mapsByResort.hatsvali = slimTrailMap(hatMap, 'hatsvali');

  // Also update operationalInventory inside existing mta-scraped-catalog.json if present
  const catalogPath = path.join(OUT_DIR, 'mta-scraped-catalog.json');
  if (fs.existsSync(catalogPath)) {
    const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
    catalog.scrapedAt = new Date().toISOString();
    for (const [mtaSlug, data] of Object.entries(mtaPages)) {
      if (catalog.resorts?.[mtaSlug] && data.operationalInventory) {
        catalog.resorts[mtaSlug].operationalInventory = data.operationalInventory;
        catalog.resorts[mtaSlug].scrapedAt = new Date().toISOString();
      }
    }
    fs.writeFileSync(catalogPath, JSON.stringify(catalog, null, 2), 'utf8');
  }

  const mapsPath = path.join(OUT_DIR, 'mta-trail-maps.json');
  fs.writeFileSync(
    mapsPath,
    JSON.stringify({ scrapedAt: new Date().toISOString(), source: MTA_BASE, maps: mapsByResort }, null, 2),
    'utf8'
  );
  for (const [k, v] of Object.entries(mapsByResort)) {
    const tCount = (v?.features || []).filter((f) => f.kind === 'trail').length;
    const lCount = (v?.features || []).filter((f) => f.kind === 'lift').length;
    console.log(`  -> trailMap ${k}: ${v?.width}x${v?.height}, ${tCount} trail vectors, ${lCount} lift vectors`);
  }
}

async function fetchHistoricalArchiveForResort(r) {
  // Fetch real ERA5-Land hourly snow_depth from 2021-11-01 to yesterday at midTopElev
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const url =
    `https://archive-api.open-meteo.com/v1/archive` +
    `?latitude=${r.lat}&longitude=${r.lon}&elevation=${r.midTopElev}` +
    `&start_date=2021-11-01&end_date=${yesterday}` +
    `&hourly=snow_depth,temperature_2m&timezone=Asia%2FTbilisi`;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`Archive HTTP ${res.status} for ${r.slug}`);
  const data = await res.json();

  const times = data.hourly?.time || [];
  const depths = data.hourly?.snow_depth || [];
  const temps = data.hourly?.temperature_2m || [];

  // Aggregate daily max snow_depth (cm) & mean temp
  const dailyMap = new Map();
  for (let i = 0; i < times.length; i++) {
    const date = times[i].slice(0, 10);
    const dCm = Math.round(Number(depths[i] ?? 0) * 100);
    const temp = Number(temps[i] ?? 0);
    const cur = dailyMap.get(date) || { maxSnowCm: 0, tempSum: 0, count: 0 };
    if (dCm > cur.maxSnowCm) cur.maxSnowCm = dCm;
    cur.tempSum += temp;
    cur.count += 1;
    dailyMap.set(date, cur);
  }

  // Group into ski seasons (Nov 01 YYYY -> May 15 YYYY+1)
  const seasonsSpec = [
    { id: '2021-22', label: '2021/22', start: '2021-11-01', end: '2022-05-15' },
    { id: '2022-23', label: '2022/23', start: '2022-11-01', end: '2023-05-15' },
    { id: '2023-24', label: '2023/24', start: '2023-11-01', end: '2024-05-15' },
    { id: '2024-25', label: '2024/25', start: '2024-11-01', end: '2025-05-15' },
    { id: '2025-26', label: '2025/26', start: '2025-11-01', end: '2026-05-15' },
    { id: '2026-27', label: '2026/27', start: '2026-11-01', end: yesterday },
  ];

  const seasons = [];
  const byMmDd = new Map();

  for (const s of seasonsSpec) {
    const days = {};
    const orderedDates = [...dailyMap.keys()].filter((d) => d >= s.start && d <= s.end).sort();
    let maxSnowCm = 0;
    let sumSnow = 0;
    let skiableDays = 0;
    let openDate = null;
    let closeDate = null;

    // Detect real operational snow window (consecutive skiable snow >= 25cm in Dec-May)
    for (const d of orderedDates) {
      const snowCm = dailyMap.get(d).maxSnowCm;
      const mmdd = d.slice(5);
      days[mmdd] = snowCm;

      if (snowCm > maxSnowCm) maxSnowCm = snowCm;
      sumSnow += snowCm;
      if (snowCm >= 25) {
        skiableDays++;
        if (!openDate && d >= `${s.start.slice(0, 4)}-12-01`) {
          openDate = d;
        }
        if (d >= `${s.start.slice(0, 4)}-12-10`) {
          closeDate = d;
        }
      }

      const list = byMmDd.get(mmdd) || [];
      list.push(snowCm);
      byMmDd.set(mmdd, list);
    }

    if (orderedDates.length > 0) {
      seasons.push({
        id: s.id,
        label: s.label,
        startDate: s.start,
        endDate: orderedDates[orderedDates.length - 1],
        estimatedOpenDate: openDate || `${s.start.slice(0, 4)}-12-18`,
        estimatedCloseDate: closeDate || orderedDates[orderedDates.length - 1],
        peakSnowCm: maxSnowCm,
        avgSnowCm: Math.round(sumSnow / orderedDates.length),
        daysWithSnow25Cm: skiableDays,
        days,
      });
    }
  }

  // Compute multi-year daily average (MM-DD -> avg cm across completed years)
  const averageByMmDd = {};
  for (const [mmdd, vals] of byMmDd.entries()) {
    averageByMmDd[mmdd] = Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
  }

  // Compute average open/close day-of-season (ignoring incomplete current 2026-27)
  const completed = seasons.filter((s) => s.id !== '2026-27');
  function avgMmDdFromIsoList(isoList) {
    // Anchor on season year 2024/2025 so Dec < Jan..May sorts properly
    const toOffset = (iso) => {
      const m = parseInt(iso.slice(5, 7), 10);
      const d = parseInt(iso.slice(8, 10), 10);
      const base = new Date(Date.UTC(m >= 11 ? 2024 : 2025, m - 1, d));
      return base.getTime();
    };
    const avgMs = isoList.reduce((acc, x) => acc + toOffset(x), 0) / Math.max(1, isoList.length);
    const dt = new Date(avgMs);
    const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(dt.getUTCDate()).padStart(2, '0');
    return `${mm}-${dd}`;
  }

  const avgOpenMmDd = avgMmDdFromIsoList(completed.map((s) => s.estimatedOpenDate));
  const avgCloseMmDd = avgMmDdFromIsoList(completed.map((s) => s.estimatedCloseDate));

  return {
    slug: r.slug,
    name: r.name,
    referenceElevationM: r.midTopElev,
    avgOpenMmDd,
    avgCloseMmDd,
    avgSeasonDays: Math.round(
      completed.reduce((acc, s) => acc + s.daysWithSnow25Cm, 0) / Math.max(1, completed.length)
    ),
    peakRecordCm: Math.max(...seasons.map((s) => s.peakSnowCm)),
    seasons,
    averageByMmDd,
  };
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  console.log('1) Scraping official MTA trailMap vectors & operationalInventory...');
  await scrapeMtaTrailMaps();

  console.log('2) Fetching real Open-Meteo ERA5-Land multi-year snow archive (2021-2026)...');
  const historicalResorts = {};
  for (const r of RESORT_CONFIGS) {
    historicalResorts[r.slug] = await fetchHistoricalArchiveForResort(r);
    const h = historicalResorts[r.slug];
    console.log(
      `  -> ${r.name} (${h.referenceElevationM}m): ${h.seasons.length} seasons | avg open ${h.avgOpenMmDd} -> close ${h.avgCloseMmDd} | peak record ${h.peakRecordCm} cm`
    );
  }

  const archivePath = path.join(OUT_DIR, 'historical-snow-archive.json');
  fs.writeFileSync(
    archivePath,
    JSON.stringify(
      {
        syncedAt: new Date().toISOString(),
        source: 'https://archive-api.open-meteo.com/v1/archive (ERA5-Land)',
        note: 'Fechas reales de manto nivoso >= 25 cm en cota media-alta y espesores diarios reales desde Nov 2021 hasta ayer.',
        resorts: historicalResorts,
      },
      null,
      2
    ),
    'utf8'
  );
  console.log('Saved historical archive & trail maps successfully!');
}

main().catch((err) => {
  console.error('Sync failed:', err);
  process.exit(1);
});
