import fs from 'node:fs';
import path from 'node:path';

const BASE = 'https://mta.ski';
const RESORT_SLUGS = ['gudauri-kobi', 'mestia', 'bakuriani', 'goderdzi'];

function decodeNextF(html) {
  const matches = [...html.matchAll(/self\.__next_f\.push\(\[1,"([\s\S]*?)"\]\)/g)];
  return matches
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
  const keyToken = `"${key}":`;
  const idx = str.indexOf(keyToken, fromIndex);
  if (idx === -1) return null;
  let start = idx + keyToken.length;
  while (start < str.length && /\s/.test(str[start])) start++;
  const openChar = str[start];
  if (openChar !== '{' && openChar !== '[') return null;
  const closeChar = openChar === '{' ? '}' : ']';

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < str.length; i++) {
    const ch = str[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (!inString) {
      if (ch === openChar) depth++;
      else if (ch === closeChar) {
        depth--;
        if (depth === 0) {
          return JSON.parse(str.slice(start, i + 1));
        }
      }
    }
  }
  return null;
}

async function scrapeResort(slug) {
  const url = `${BASE}/en/resorts/${slug}`;
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 InfoSnowBot/1.0' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const html = await res.text();
  const payload = decodeNextF(html);

  const referenceCatalog = extractBalancedJson(payload, 'referenceCatalog') || { lifts: [], trails: [] };
  const trailList = extractBalancedJson(payload, 'trailList') || [];
  const operationalInventory = extractBalancedJson(payload, 'operationalInventory') || { areas: [], assets: [] };

  const mapMatches = [...new Set([...html.matchAll(/\/media\/map-[a-zA-Z0-9_-]+\.(?:jpg|png|webp)/gi)].map((m) => `${BASE}${m[0]}`))];
  const previewMaps = mapMatches.filter((m) => m.includes('-preview.webp'));
  const fullMaps = mapMatches.filter((m) => !m.includes('-preview.webp'));
  const galleryMatches = [...new Set([...html.matchAll(/\/media\/gallery-[a-zA-Z0-9_-]+\.(?:jpg|jpeg|png|webp)/gi)].map((m) => `${BASE}${m[0]}`))];
  const heroImgs = [...new Set([...html.matchAll(/\/media\/[a-zA-Z0-9_-]+\.jpg/gi)].map((m) => `${BASE}${m[0]}`))];
  const videos = [...new Set([...html.matchAll(/\/media\/[a-zA-Z0-9_-]+\.mp4/gi)].map((m) => `${BASE}${m[0]}`))];

  return {
    slug,
    sourceUrl: url,
    scrapedAt: new Date().toISOString(),
    lifts: referenceCatalog.lifts || [],
    trails: referenceCatalog.trails || [],
    trailList,
    operationalInventory,
    maps: {
      full: fullMaps,
      preview: previewMaps,
    },
    videos,
    galleryImages: [...new Set([...heroImgs, ...galleryMatches])].filter((img) => !img.includes('/media/map-')),
  };
}

async function scrapeWebcams() {
  const url = `${BASE}/en/webcams`;
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 InfoSnowBot/1.0' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const html = await res.text();
  const payload = decodeNextF(html);
  const camIdx = Math.max(0, payload.indexOf('"camera1":') - 40);
  const metadata = extractBalancedJson(payload, 'metadata', camIdx) || {};
  return Object.entries(metadata).map(([id, item]) => ({
    id,
    name: (item.name || '').trim(),
    description: item.description || '',
    imageUrl: item.image ? `${BASE}${item.image}` : '',
    resortName: item.resortName || '',
    resortSlug: item.resortSlug || '',
  }));
}

async function main() {
  console.log('Scraping MTA official Georgia ski resorts (mta.ski)...');
  const resorts = {};
  for (const slug of RESORT_SLUGS) {
    resorts[slug] = await scrapeResort(slug);
    console.log(
      `  -> ${slug}: ${resorts[slug].lifts.length} lifts, ${resorts[slug].trails.length} trails, ${resorts[slug].maps.full.length} maps, ${resorts[slug].videos.length} videos, ${resorts[slug].galleryImages.length} photos`
    );
  }
  const webcams = await scrapeWebcams();
  console.log(`  -> webcams: ${webcams.length} cameras extracted`);

  const outDir = path.resolve('apps/infosnow/src/app/core/data');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'mta-scraped-catalog.json');
  fs.writeFileSync(
    outPath,
    JSON.stringify(
      {
        scrapedAt: new Date().toISOString(),
        source: 'https://mta.ski',
        resorts,
        webcams,
      },
      null,
      2
    ),
    'utf-8'
  );
  console.log(`Saved scraped MTA catalog to ${outPath}`);
}

main().catch((err) => {
  console.error('Scrape failed:', err);
  process.exit(1);
});
