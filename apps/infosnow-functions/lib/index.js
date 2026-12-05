"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.syncSnowNow = exports.dailySnowAndMtaSync = void 0;
const app_1 = require("firebase-admin/app");
const firestore_1 = require("firebase-admin/firestore");
const https_1 = require("firebase-functions/v2/https");
const scheduler_1 = require("firebase-functions/v2/scheduler");
(0, app_1.initializeApp)();
const db = (0, firestore_1.getFirestore)();
const RESORTS = [
    { slug: 'gudauri', mtaSlug: 'gudauri-kobi', name: 'Gudauri', lat: 42.477, lon: 44.476, minElev: 1989, maxElev: 3279 },
    { slug: 'bakuriani', mtaSlug: 'bakuriani', name: 'Bakuriani', lat: 41.749, lon: 43.532, minElev: 1641, maxElev: 2702 },
    { slug: 'tetnuldi', mtaSlug: 'mestia', name: 'Tetnuldi', lat: 43.033, lon: 42.893, minElev: 2265, maxElev: 3168 },
    { slug: 'hatsvali', mtaSlug: 'mestia', name: 'Hatsvali', lat: 43.027, lon: 42.748, minElev: 1428, maxElev: 2348 },
    { slug: 'goderdzi', mtaSlug: 'goderdzi', name: 'Goderdzi', lat: 41.633, lon: 42.511, minElev: 1700, maxElev: 2366 },
];
function decodeNextF(html) {
    const matches = [...html.matchAll(/self\.__next_f\.push\(\[1,"([\s\S]*?)"\]\)/g)];
    return matches
        .map((m) => {
        try {
            return JSON.parse('"' + m[1] + '"');
        }
        catch {
            return '';
        }
    })
        .join('');
}
function extractBalancedJson(str, key) {
    const token = `"${key}":`;
    const idx = str.indexOf(token);
    if (idx === -1)
        return null;
    let start = idx + token.length;
    while (start < str.length && /\s/.test(str[start]))
        start++;
    const open = str[start];
    if (open !== '{' && open !== '[')
        return null;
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
            if (c === open)
                depth++;
            else if (c === close) {
                depth--;
                if (depth === 0)
                    return JSON.parse(str.slice(start, i + 1));
            }
        }
    }
    return null;
}
async function fetchMtaOperationalMap() {
    const slugs = ['gudauri-kobi', 'bakuriani', 'mestia', 'goderdzi'];
    const out = {};
    for (const s of slugs) {
        const res = await fetch(`https://mta.ski/en/resorts/${s}`, {
            headers: { 'User-Agent': 'InfoSnowGeorgiaCloudBot/1.0' },
        });
        if (!res.ok)
            continue;
        const html = await res.text();
        const payload = decodeNextF(html);
        out[s] = extractBalancedJson(payload, 'operationalInventory');
    }
    return out;
}
async function fetchOpenMeteo14d(r) {
    const baseUrl = `https://api.open-meteo.com/v1/forecast?latitude=${r.lat}&longitude=${r.lon}&elevation=${r.minElev}` +
        `&current=temperature_2m,relative_humidity_2m,wind_speed_10m,snow_depth,weather_code` +
        `&daily=temperature_2m_max,temperature_2m_min,snowfall_sum,precipitation_probability_max,wind_speed_10m_max,uv_index_max,sunshine_duration,weather_code` +
        `&hourly=temperature_2m,apparent_temperature,relative_humidity_2m,shortwave_radiation,uv_index,wind_speed_10m,wind_gusts_10m,cloud_cover,visibility,freezing_level_height,snowfall,snow_depth,weather_code` +
        `&forecast_days=14&timezone=Asia%2FTbilisi`;
    const topUrl = `https://api.open-meteo.com/v1/forecast?latitude=${r.lat}&longitude=${r.lon}&elevation=${r.maxElev}` +
        `&current=temperature_2m,snow_depth` +
        `&hourly=temperature_2m,snow_depth` +
        `&forecast_days=14&timezone=Asia%2FTbilisi`;
    const [baseRes, topRes] = await Promise.all([fetch(baseUrl), fetch(topUrl)]);
    if (!baseRes.ok || !topRes.ok) {
        throw new Error(`Open-Meteo error for ${r.slug}: ${baseRes.status}/${topRes.status}`);
    }
    const [baseJson, topJson] = await Promise.all([baseRes.json(), topRes.json()]);
    return {
        slug: r.slug,
        name: r.name,
        fetchedAtIso: new Date().toISOString(),
        snowBaseCm: Math.round(Number(baseJson.current?.snow_depth ?? 0) * 100),
        snowTopCm: Math.round(Number(topJson.current?.snow_depth ?? 0) * 100),
        currentTempBaseC: Number(baseJson.current?.temperature_2m ?? 0),
        currentTempTopC: Number(topJson.current?.temperature_2m ?? 0),
        daily: baseJson.daily,
        hourlyBase: baseJson.hourly,
        hourlyTop: topJson.hourly,
    };
}
async function runDailySyncRoutine() {
    const nowIso = new Date().toISOString();
    const dateYmd = nowIso.slice(0, 10);
    const [mtaOperational, weatherList] = await Promise.all([
        fetchMtaOperationalMap(),
        Promise.all(RESORTS.map((r) => fetchOpenMeteo14d(r))),
    ]);
    const snapshot = {
        date: dateYmd,
        syncedAtIso: nowIso,
        sources: ['https://mta.ski', 'https://api.open-meteo.com/v1/forecast'],
        mtaOperational,
        resortsWeatherAndSnow: Object.fromEntries(weatherList.map((w) => [w.slug, w])),
    };
    await db.collection('infosnow_daily_snapshots').doc(dateYmd).set(snapshot, { merge: true });
    await db.collection('infosnow_live_state').doc('current').set(snapshot, { merge: true });
    return snapshot;
}
/**
 * Rutina diaria automática a las 05:00 hora de Georgia (Asia/Tbilisi)
 * Consulta mta.ski (estado pistas/remontes) y Open-Meteo (grosores base/cima + 14 días).
 */
exports.dailySnowAndMtaSync = (0, scheduler_1.onSchedule)({
    schedule: '0 5 * * *',
    timeZone: 'Asia/Tbilisi',
    region: 'europe-west1',
}, async () => {
    await runDailySyncRoutine();
});
/**
 * Endpoint HTTP bajo demanda para consultar o forzar actualización desde la web o cron externo.
 */
exports.syncSnowNow = (0, https_1.onRequest)({ region: 'europe-west1', cors: true }, async (req, res) => {
    try {
        const force = req.query['force'] === 'true';
        if (!force) {
            const currentDoc = await db.collection('infosnow_live_state').doc('current').get();
            if (currentDoc.exists) {
                const data = currentDoc.data();
                const today = new Date().toISOString().slice(0, 10);
                if (data?.['date'] === today) {
                    res.status(200).json({ ok: true, cachedToday: true, snapshot: data });
                    return;
                }
            }
        }
        const snapshot = await runDailySyncRoutine();
        res.status(200).json({ ok: true, cachedToday: false, snapshot });
    }
    catch (err) {
        res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
});
//# sourceMappingURL=index.js.map