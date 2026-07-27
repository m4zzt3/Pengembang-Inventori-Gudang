# AGENTS.md — Gudang Farmasi PKM Sekar

## Architecture

- Backend: `Kode.js` (Google Apps Script), database: Google Sheets.
- Three frontends sharing the same backend:
  - **Gudang** (`Index.html` → `dist/index.html`) — Alpine.js + `JavaScript.html` (`appData()`). Inventory, stock in/out, requests, user management.
  - **Apotek** (`Index Apotek.html` → `dist/apotek.html`) — React, standalone inline JS. E-Resep pharmacy app.
  - **Jejaring demo** (`demo-jejaring.html` → `dist/demo-jejaring.html`) — Self-contained Alpine.js prototype with its own `demoApp()` (does not use `appData()`).
- Shared CSS: `Stylesheet.html`. Shared JS: `JavaScript.html` (Gudang only; Apotek has its own inline JS).
- Runtime: `google.script.run` inside Apps Script, or `runApi()` (→ `fetchFromAppsScript()`) on Vercel/localhost, which POSTs `{ action, args }` to the Web App URL.
- `doPost()` in `Kode.js`:2039 is the JSON API entrypoint. Only actions in `ALLOWED_ACTIONS` (line 2040) are permitted.

## Commands

```bash
npm install
npm run build    # build.js → dist/
npm run dev      # serve dist/ via `serve`
```

No test runner, linter, formatter, or typecheck.

## Build & deploy

- **Never edit `dist/` directly**. Change source files in root and rebuild.
- `build.js` injects `Stylesheet.html` + `JavaScript.html` into each HTML page, replaces `serverData` with `{}`, renames `Index.html` → `index.html`, `Index Apotek.html` → `apotek.html`.
- `vercel.json`: serves `dist/`, clean URLs.
- `push.bat` stages everything (`git add .`), commits, pushes `origin main`. Review staged diff before using — it will commit any untracked changes.

## Frontend–backend sync rules

- Every `Kode.js` function called via `runApi('name')` must be whitelisted in `ALLOWED_ACTIONS` inside `doPost()`, or Vercel will reject it.
- Backend signature changes must also update the frontend caller and — for local preview — the inline fallback logic (scattered mock behavior, not a single mock object).
- Sheet schema changes require coordinated updates: `setupDatabase()` headers, data parsing in `Kode.js`, and frontend state in `JavaScript.html`.

## Environment switching

Two Apps Script Web App URLs are defined in both `JavaScript.html:15-16` and `Index Apotek.html:48-49`:
- **PROD**: `AKfycbxbiO7QEnEQPoNZO_Zyrp8epYxRUFErg_8yoWN48SX74JYzcIImyzp418szDQmoDSWrKA/exec`
- **DEV**: `AKfycbzjzqAXG0M4LJ_Jpnh19eg0pzO5efCURXx5Z9vjhzLhrXJXLMj2sQUpGuxTGVIgBLzJBQ/exec`

To switch environment, change `WEB_APP_URLS` in `JavaScript.html` and `webAppUrl` in `Index Apotek.html`, then rebuild.

## Caching

- `getAllData()` uses `CacheService.getScriptCache()` with 60s TTL (keys `GF_DATA_ADMIN`, `GF_DATA_PUBLIC`). Multiple other cache keys exist for jejaring/opname data.
- **Always call `clearDataCache()` after write operations.** It removes `GF_DATA_*`, `GF_JEJ_LIST`, `GF_JEJ_ALL_INV`, and `GF_JEJ_OPNAME_STATUS_*` keys.
- Frontend also caches in `localStorage` (`GUDANG_MENUS`, `GUDANG_INFO`, `GUDANG_ALL_DATA`) for instant-load on repeat visits.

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
