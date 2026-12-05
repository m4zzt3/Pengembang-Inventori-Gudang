# AGENTS.md — Gudang Farmasi PKM Sekar

Gudang Farmasi (pharmacy warehouse) inventory app for Puskesmas Sekar. One Google Apps Script backend (`apps-script/Kode.js`) against Google Sheets, modular frontend in `src/` compiled to `dist/` and hosted statically.

## Folder Structure

- `apps-script/` — Google Apps Script backend (`apps-script/Kode.js`).
- `src/` — Frontend entry files (`src/Index.html`, `src/Stylesheet.html`, `src/JavaScript.html`) and modular partials (`src/js/`, `src/layout/`, `src/modals/`, `src/pages/`, `src/print/`).
- `public/` — Static & PWA assets (`logo.png`, `manifest.json`, `sw.js`), copied to `dist/` during build.
- `scripts/` — Build & deployment scripts (`scripts/build.js`, `scripts/deploy-firebase.bat`, `scripts/push.bat`).
- `docs/` — Project documentation (`docs/CONFIG_PRODUKSI.md`, `docs/plans/`).
- Root — Mandatory tooling/hosting config (`package.json`, `firebase.json`, `.firebaserc`, `vercel.json`, `.gitignore`, `AGENTS.md`, `CLAUDE.md`).

## Architecture

- Backend: `apps-script/Kode.js` (Google Apps Script), database: Google Sheets.
- **Gudang** (`src/Index.html` → `dist/index.html`) — Alpine.js; uses `<?= include('Stylesheet') ?>` + `<?= include('JavaScript') ?>` + modular `src/*` partials. Root `<body x-data="appData()">`; `appData()` is assembled in `src/JavaScript.html` from `src/js/*.js`.
- Shared CSS fragment: `src/Stylesheet.html`. Shared JS fragment: `src/JavaScript.html` + `src/js/*`.
- Runtime: `google.script.run` inside Apps Script, or `runApi()` → `fetchFromAppsScript()` (in `src/js/api.js`) on Firebase/Vercel/localhost, which POSTs `{ action, args }` to the Web App URL.
- `doGet()` (`apps-script/Kode.js`) serves `Index` or `Index Apotek` via `?p=`, whitelisted against `validPages`. `doPost()` is the JSON API entrypoint; only actions in `ALLOWED_ACTIONS` are permitted. Line numbers drift — grep for `function doPost` / `ALLOWED_ACTIONS` rather than trusting a hardcoded number.

## Commands

```bash
npm install
npm run build             # node scripts/build.js → dist/
npm run dev               # serve dist/ locally (static only)
npm run deploy:firebase   # build, then firebase deploy
```

No test runner, linter, formatter, or typecheck. `npm run build` is the primary verification step. There is no dev server for the Apps Script backend — test backend logic only by deploying `apps-script/Kode.js` to the Apps Script editor and loading the Web App URL. `npm run deploy:firebase` is `npm run build && firebase deploy --project gudangfarmasi-pkmsekar`.

`docs/plans/laporan-stok-jejaring.md` is a completed planning doc. Do not wire it into tooling.

## Build & deploy

- **Never edit `dist/` directly**. Change source files in `src/` or `public/` and rebuild. `dist/` is gitignored.
- `scripts/build.js` does only static assembly (there is no environment switching — see below). It: sets up PWA icons/favicon from `public/` (copy local `logo-*.png`/`favicon.png`/`logo.png`, else download from a CDN fallback), copies `public/manifest.json` + `public/sw.js` to `dist/`, resolves recursive `<?= include(...) ?>` / `<?!= include(...) ?>` directives for `src/*.html` entries (excluding `Stylesheet.html` and `JavaScript.html`), replaces `<?= serverData ?>` with `{}`, and writes outputs with lowercased names (`src/Index.html` → `dist/index.html`).
- Only `src/Index.html` (capital I) exists in the repo; on Windows the filesystem is case-insensitive so `index.html` may appear — do not create a second lowercase copy.
- Two hosting targets, both serving `dist/` with clean URLs: **Vercel** (`vercel.json`, `outputDirectory: dist`) and **Firebase Hosting** (`firebase.json`, `public: dist`, project `gudangfarmasi-pkmsekar` in `.firebaserc`).
- `scripts/push.bat` runs `git add .` → commit → `git push origin main` + `git push dev main`. It commits **all** untracked changes — review the staged diff first.
- `scripts/deploy-firebase.bat` runs `node scripts/build.js` then `firebase deploy --project gudangfarmasi-pkmsekar` (falls back to the global `firebase` CLI). It has a build-failure guard.
- `public/sw.js` uses network-first for navigation and stale-while-revalidate for GET assets, bypassing `script.google.com` / `script.googleusercontent.com`. **Bump `CACHE_NAME` in `public/sw.js`** on releases that change cached assets.

## Environment switching (DEV vs PROD backend URL)

**There is no automated DEV/PROD switch — `scripts/build.js` ignores extra arguments and has no `applyEnvironment()`.** (`docs/CONFIG_PRODUKSI.md` documents the manual switch procedure.)

The active backend URL is a hardcoded source constant in `src/js/api.js`:

- `src/js/api.js` — `DEV_WEB_APP_URL` / `PROD_WEB_APP_URL` constants; `WEB_APP_URLS = [ PROD_WEB_APP_URL ]` selects which one is used. Currently set to **PROD** (used for both production and dev/backup repos).

To switch environments, edit those two selection lines, rebuild, then deploy. The `.bat` scripts do **not** switch the DB for you; whatever the source says is what ships. Flag this explicitly if the user asks about promoting DEV→PROD or vice-versa.

Apps Script Web App URLs:

PROD: `AKfycbxbiO7QEnEQPoNZO_Zyrp8epYxRUFErg_8yoWN48SX74JYzcIImyzp418szDQmoDSWrKA/exec`
DEV:  `AKfycbzjzqAXG0M4LJ_Jpnh19eg0pzO5efCURXx5Z9vjhzLhrXJXLMj2sQUpGuxTGVIgBLzJBQ/exec`

Two git remotes: `origin` → production (`m4zzt3/Gudang-Farmasi-Puskesmas-Sekar`), `dev` → development (`m4zzt3/Pengembang-Inventori-Gudang`).

## Frontend–backend sync rules

- Every `Kode.js` function called via `runApi('name')` must be in `ALLOWED_ACTIONS` inside `doPost()` (`Kode.js:2865`, 54 entries, 53 unique), or hosting rejects it with `Action not authorized: <name>`.
- Backend signature changes must also update the frontend caller and — for local preview — the inline fallback logic (scattered mock behavior, not a single mock object).
- Sheet schema changes require coordinated updates: `setupDatabase()` headers (`Kode.js:37-48`), data parsing in `Kode.js`, and frontend state in `JavaScript.html`.
- New client-callable backend functions must also be added to `WRITE_ACTIONS` in `JavaScript.html:54-64` if they write to the DB (see Caching/retry note below).

## Caching & retry

- Backend caches with `CacheService.getScriptCache()`:
  - `getAllData()`: keys `GF_DATA_ADMIN`/`GF_DATA_PUBLIC`, 60s TTL; per-sheet `GF_SH_<SHEET>` keys, 300s.
  - Jejaring list/inventory: `GF_JEJ_LIST`, `GF_JEJ_INV_<DESA>`, `GF_JEJ_ALL_INV`, 300s.
  - Jejaring opname status: **`GF_JEJ_OPNAME_STATUS_V5_<MONTH>`** (`Kode.js:395`), 600s.
- **Always call `clearDataCache()` after write operations.** It removes a fixed key list (`GF_DATA_*`, `GF_SETTINGS`, `GF_JEJ_LIST`, `GF_JEJ_ALL_INV`, and the `GF_SH_*` keys). It does **not** clear `GF_JEJ_INV_<DESA>`.
- **Gotcha:** `clearDataCache()` removes `GF_JEJ_OPNAME_STATUS_CURRENT` and `GF_JEJ_OPNAME_STATUS_<yyyy-mm>`, but the cache is actually written under the `_V5_`-suffixed key — so the V5 opname-status cache is **never invalidated**. If you touch opname status writes, either rename the write key to match the clear, or add the `_V5_` key to the clear path.
- For a per-desa write, additionally call `clearJejaringCache(namaDesa)` (removes `GF_JEJ_INV_<DESA>` and `GF_JEJ_ALL_INV`); the desa name is uppercased and spaces → underscores.
- Client retry policy (`JavaScript.html:54-110`): read actions retry up to 3× with backoff; actions in `WRITE_ACTIONS` get **exactly 1 attempt, no retry**, to prevent double-save when an Apps Script redirect/CORS makes a successful write look like a failure. Add any new DB-writing action to `WRITE_ACTIONS`.
- Frontend caches in `localStorage` (`GUDANG_MENUS`, `GUDANG_INFO`, `GUDANG_ALL_DATA`) for instant-load on repeat visits. Clear these keys when a data-shape change must reach a long-lived client.

## Data model

### Core sheets
`Inventori Obat`, `Permintaan Obat`, `Stok Masuk`, `Stok Keluar`, `Informasi`, `Settings`, `CustomMenus`, `Users`, `Jejaring`

### Dynamic sheets
- Jejaring: `JEJ_<DESA>_Inventori`, `JEJ_<DESA>_Permintaan`, `JEJ_<DESA>_StokOpname`, `JEJ_<DESA>_StokMasuk` (created by `createJejaringSheets()`, `Kode.js:116`).
- Apotek: `<USERNAME>_Inventori`, `<USERNAME>_Resep`, `<USERNAME>_StokMasuk`, `<USERNAME>_Wilayah`, `<USERNAME>_Aturan` (created by `createPharmacySheets()`, `Kode.js:89`).

Sheet names are uppercased with spaces → underscores.

## Conventions

- API responses: `{ success: boolean, message: string }`.
- Backend dates: `dd/MM/yyyy`; display: `dd MMM yyyy`.
- IDs: `'PREFIX-' + new Date().getTime()`.
- Medicine names stored uppercase.
- `Kode.js` mixes `var` and `let`; follow the existing style in the file you edit.
- **`JavaScript.html` is a build-time fragment, not a page** — it is only ever inlined into `Index.html` by `build.js`. Edit it, not `dist/`. `Index Apotek.html` is a full standalone page with its **own independent copy** of the API layer (`gasRun`/`fetch` instead of `fetchFromAppsScript`/`runApi`): editing `JavaScript.html` does **not** change `Index Apotek.html`, and vice-versa. Keep both in sync when the backend changes.
- The Gudang API layer lives in `JavaScript.html`: `fetchFromAppsScript()` (~line 65, with the `'Content-Type': 'text/plain;charset=utf-8'` header that works around Apps Script preflight), `runApi()` (~line 113). `appData()` (~line 126) is the Alpine root component.
- Local-preview fallbacks in `JavaScript.html` are scattered inline branches (not a centralized mock); grep the relevant `runApi` call site and keep its fallback in sync.
- Default user seeded by `setupDatabase()` (`Kode.js:34`): `admin`/`admin123` (role `admin`). `doLogin()` (`Kode.js:2451`) hardcode-fallbacks to `admin`/`admin123` when the `Users` sheet is empty.
