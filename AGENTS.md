# AGENTS.md — Gudang Farmasi PKM Sekar

## Architecture

- Backend: `Kode.js` (Google Apps Script), database: Google Sheets.
- Three frontends sharing the same backend:
  - **Gudang** (`Index.html` → `dist/index.html`) — Alpine.js + `JavaScript.html` (`appData()`). Inventory, stock in/out, requests, user management.
  - **Apotek** (`Index Apotek.html` → `dist/apotek.html`) — React, standalone inline JS. E-Resep pharmacy app.
  - **Jejaring demo** (`demo-jejaring.html` → `dist/demo-jejaring.html`) — Self-contained Alpine.js prototype with its own `demoApp()` (does not use `appData()`).
- Shared CSS: `Stylesheet.html`. Shared JS: `JavaScript.html` (Gudang only; Apotek has its own inline JS).
- Runtime: `google.script.run` inside Apps Script, or `runApi()` via `fetchFromAppsScript()` on Vercel/localhost, which POSTs `{ action, args }` to the Web App URL.
- `doGet()` in `Kode.js:4` serves `Index` or `Index Apotek` based on `?p=` parameter. `doPost()` in `Kode.js:2179` is the JSON API entrypoint; only actions in `ALLOWED_ACTIONS` (lines 2180-2231) are permitted.

## Commands

```bash
npm install
npm run build    # build.js → dist/
npm run dev      # serve dist/ via `serve`
```

No test runner, linter, formatter, or typecheck. `npm run build` is the primary verification step.

## Build & deploy

- **Never edit `dist/` directly**. Change source files in root and rebuild.
- `build.js` injects `Stylesheet.html` + `JavaScript.html` into each HTML page, replaces `<?= serverData ?>` with `{}`, renames `Index.html` → `index.html`, `Index Apotek.html` → `apotek.html`. Also copies PWA icons and `sw.js`/`manifest.json` to `dist/`.
- `dist/` is gitignored.
- `vercel.json`: serves `dist/`, clean URLs.
- `push.bat` stages everything, commits, pushes `origin main`. Review staged diff before using — it will commit any untracked changes.
- `sw.js` uses stale-while-revalidate for GET requests, bypasses `script.google.com`.

## Environment switching

PROD: `AKfycbxbiO7QEnEQPoNZO_Zyrp8epYxRUFErg_8yoWN48SX74JYzcIImyzp418szDQmoDSWrKA/exec`
DEV:  `AKfycbzjzqAXG0M4LJ_Jpnh19eg0pzO5efCURXx5Z9vjhzLhrXJXLMj2sQUpGuxTGVIgBLzJBQ/exec`

To switch, update `WEB_APP_URLS` (single-element array) in `JavaScript.html:19-21` and `webAppUrl` in `Index Apotek.html:50`, then rebuild. See `CONFIG_PRODUKSI.md` for full guide.

Two git remotes: `origin` → production (`m4zzt3/Gudang-Farmasi-Puskesmas-Sekar`), `dev` → development (`m4zzt3/Pengembang-Inventori-Gudang`). `push.bat` pushes `origin main`.

## Frontend–backend sync rules

- Every `Kode.js` function called via `runApi('name')` must be in `ALLOWED_ACTIONS` inside `doPost()` (lines 2180-2231), or Vercel will reject it.
- Backend signature changes must also update the frontend caller and — for local preview — the inline fallback logic (scattered mock behavior, not a single mock object).
- Sheet schema changes require coordinated updates: `setupDatabase()` headers, data parsing in `Kode.js`, and frontend state in `JavaScript.html`.

## Caching

- Backend caches with `CacheService.getScriptCache()`:
  - `getAllData()`: keys `GF_DATA_ADMIN`/`GF_DATA_PUBLIC`, 60s TTL.
  - Jejaring data: keys `GF_JEJ_LIST`, `GF_JEJ_ALL_INV`, `GF_JEJ_INV_<DESA>`, `GF_JEJ_OPNAME_STATUS_<MONTH>`, 45-60s TTL.
- **Always call `clearDataCache()` after write operations** (removes `GF_DATA_*`, `GF_JEJ_LIST`, `GF_JEJ_ALL_INV`, `GF_JEJ_OPNAME_STATUS_CURRENT`, `GF_JEJ_OPNAME_STATUS_<MONTH>`).
- For per-desa cache, call `clearJejaringCache(namaDesa)` (removes `GF_JEJ_INV_<DESA>` and `GF_JEJ_ALL_INV`).
- Frontend caches in `localStorage` (`GUDANG_MENUS`, `GUDANG_INFO`, `GUDANG_ALL_DATA`) for instant-load on repeat visits.

## Data model

### Core sheets
`Inventori Obat`, `Permintaan Obat`, `Stok Masuk`, `Stok Keluar`, `Informasi`, `Settings`, `CustomMenus`, `Users`, `Jejaring`

### Dynamic sheets
- Jejaring: `JEJ_<DESA>_Inventori`, `JEJ_<DESA>_Permintaan`, `JEJ_<DESA>_StokOpname`, `JEJ_<DESA>_StokMasuk`
- Apotek: `<USERNAME>_Inventori`, `<USERNAME>_Resep`, `<USERNAME>_StokMasuk`, `<USERNAME>_Wilayah`, `<USERNAME>_Aturan`

Sheet names are uppercased with spaces → underscores.

## Conventions

- API responses: `{ success: boolean, message: string }`.
- Backend dates: `dd/MM/yyyy`; display: `dd MMM yyyy`.
- IDs: `'PREFIX-' + new Date().getTime()`.
- Medicine names stored uppercase.
- `Kode.js` mixes `var` and `let`; follow existing style in the file you edit.
- Also update `JavaScript.html` when backend data shape changes — it uses inline fallback branches (not a centralized mock) when the API call silently fails.
- Default user created by `setupDatabase()`: `admin`/`admin123` (role `admin`). Fallback login in `doLogin()`: `admin`/`admin123` when no users exist.
- Local preview mock credentials: `admin/admin123`, `admin/supermen97`, `jejaring/jejaring123`.
