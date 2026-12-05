import fs from 'node:fs';
import path from 'node:path';

const CATALOG_PATH = path.resolve('apps/infosnow/src/app/core/data/mta-scraped-catalog.json');
const OUT_DIR = path.resolve('apps/infosnow/public/mta-media');

async function downloadFile(url, outDir) {
  const cleanName = path.basename(new URL(url).pathname);
  const dest = path.join(outDir, cleanName);
  if (fs.existsSync(dest) && fs.statSync(dest).size > 500) {
    return { url, dest, status: 'cached' };
  }

  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 InfoSnowMediaFetcher/1.0' } });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} downloading ${url}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(dest, buf);
  return { url, dest, status: 'downloaded', bytes: buf.length };
}

async function main() {
  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
  const urls = new Set();

  for (const r of Object.values(catalog.resorts || {})) {
    (r.maps?.full || []).forEach((u) => urls.add(u));
    (r.maps?.preview || []).forEach((u) => urls.add(u));
    (r.galleryImages || []).forEach((u) => urls.add(u));
  }
  (catalog.webcams || []).forEach((w) => {
    if (w.imageUrl) urls.add(w.imageUrl);
  });

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const list = [...urls];
  console.log(`Downloading ${list.length} MTA media assets to ${OUT_DIR}...`);

  let downloaded = 0;
  let cached = 0;
  let failed = 0;

  const BATCH = 8;
  for (let i = 0; i < list.length; i += BATCH) {
    const chunk = list.slice(i, i + BATCH);
    const results = await Promise.allSettled(chunk.map((u) => downloadFile(u, OUT_DIR)));
    for (const r of results) {
      if (r.status === 'fulfilled') {
        if (r.value.status === 'cached') cached++;
        else downloaded++;
      } else {
        failed++;
        console.error('  ERR:', r.reason?.message || r.reason);
      }
    }
  }

  console.log(`Done! Downloaded: ${downloaded}, Cached: ${cached}, Failed: ${failed}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
