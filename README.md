# InfoSnow Georgia

Portal alpino en vivo y archivo histórico de nieve para las 5 estaciones de esquí de Georgia (**Gudauri**, **Bakuriani**, **Tetnuldi**, **Hatsvali** y **Goderdzi**).

## Arquitectura

- **`apps/infosnow/`**: Frontend en Angular 22 + Tailwind CSS + DaisyUI + Chart.js (`ng2-charts`) con mapas interactivos de pistas vectoriales MTA, parte de nieve en vivo, previsión Open-Meteo a 14 días, histórico multi-temporada (ERA5-Land), webcams, vídeos POV, opiniones en Firestore y panel de administración.
- **`apps/infosnow-functions/`**: Firebase Cloud Functions v2 (Node.js 22, región `europe-west1`):
  - `dailySnowAndMtaSync`: cron diario automático a las 05:00 (`Asia/Tbilisi`) que consulta `mta.ski` y Open-Meteo 14 días y guarda snapshots en Firestore (`infosnow_daily_snapshots` y `infosnow_live_state`).
  - `syncSnowNow`: endpoint HTTP (`/api/sync-snow`) para consultar o forzar sincronización bajo demanda.
- **`scripts/`**: Scripts Node para scraping de catálogo y mapas vectoriales oficiales de `mta.ski`, descarga de media (`apps/infosnow/public/mta-media/`) y sincronización del archivo histórico Open-Meteo ERA5-Land (`historical-snow-archive.json`).
- **`firestore.rules` & `storage.rules`**: Reglas de seguridad de Firestore y Firebase Storage del proyecto `infosnow-georgia`.

## Comandos principales

```bash
# Instalar dependencias
npm install
cd apps/infosnow-functions && npm install && cd ../..

# Servir en desarrollo (http://localhost:4201)
npm start

# Compilar producción
npm run build

# Actualizar catálogo MTA, media e histórico ERA5-Land
npm run sync:mta

# Desplegar a Firebase (proyecto infosnow-georgia)
npm run deploy
```

## Despliegue

Configurado en `firebase.json` y `.firebaserc` para el proyecto de Firebase **`infosnow-georgia`** (`https://infosnow-georgia.web.app/`).
