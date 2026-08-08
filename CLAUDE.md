# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

Pharmacy warehouse inventory system for Puskesmas Sekar. One backend serves three user-facing apps:
- **Gudang**: `Index.html` — admin inventory, stock in/out, requests, and user management (Alpine.js, uses `appData()` in `JavaScript.html`)
- **Apotek**: `Index Apotek.html` — E-Resep pharmacy app (React, standalone inline JS; does **not** use `appData()`)
- **Jejaring**: `demo-jejaring.html` — village pharmacy stock opname and requests (self-contained Alpine.js prototype with its own `demoApp()`; also does not use `appData()`)

`AGENTS.md` holds supplementary agent-oriented notes; `CLAUDE.md` is the canonical reference.

## Commands

```bash
npm install      # install dependencies (only dep: serve for `dev`)
npm run build    # node build.js → dist/
npm run dev      # serve dist/ locally
push.bat         # git add ., commit, push main → Vercel deploy
```

There is no test runner, linter, formatter, or typecheck configured. `npm run build` is the main verification step.

## Architecture

- `Kode.js` is the Google Apps Script backend; owns all Google Sheets CRUD.
- `JavaScript.html` holds the Gudang frontend logic: Alpine state in `appData()`, the API layer (`runApi()`), and environment detection at the top of the file.
- `Stylesheet.html` is the shared CSS / Tailwind overrides, injected into pages at build.
- `build.js` compiles the HTML sources into `dist/`: injects `Stylesheet.html` + `JavaScript.html`, replaces `<?= serverData ?>` with `{}`, and normalizes filenames (`Index.html` → `index.html`, `Index Apotek.html` → `apotek.html`). It also copies PWA icons and `sw.js`/`manifest.json`.
- **Never edit files in `dist/`** — edit root sources and rebuild. `dist/` is gitignored.

## Runtime model

One frontend runs in two environments:
1. **Google Apps Script** — `google.script.run` calls `Kode.js` functions directly.
2. **Vercel/local** — `runApi()` → `fetchFromAppsScript()` POSTs `{ action, args }` to the Web App URL.

Environment detection is in `JavaScript.html`: if `google.script` exists (host = `script.google.com`), it uses Apps Script; otherwise it uses the fetch-based API. Local preview falls back to inline mock behavior (see "Frontend–backend sync" below).

`doGet()` in `Kode.js:4` serves `Index` or `Index Apotek` based on the `?p=` parameter. `doPost()` in `Kode.js:2216` is the JSON API entrypoint; only actions listed in `ALLOWED_ACTIONS` (lines 2217–2255) are permitted.

## Critical sync rules

1. **Frontend/backend names must match exactly.** Every function called via `runApi('name')` must exist in `Kode.js` with the same name and compatible arguments.
2. **New client-facing backend actions must be whitelisted.** Add any new `Kode.js` function exposed to the client to the `ALLOWED_ACTIONS` array inside `doPost()`, or Vercel calls fail with "Action not authorized".
3. **Keep the API layer in sync.** When backend signatures or returned fields change, update the frontend caller in `JavaScript.html` (and `Index Apotek.html` where relevant).
4. **Sheet schema changes require coordinated updates.** If a Google Sheet's headers change, update `setupDatabase()` headers, the parsing functions in `Kode.js`, and the frontend consumers in `appData()`.
5. **Cache invalidation matters.** Call `clearDataCache()` after every write.

## Caching & invalidation

Backend uses `CacheService.getScriptCache()`:
- `getAllData()`: keys `GF_DATA_ADMIN`/`GF_DATA_PUBLIC`, ~60s TTL.
- Jejaring: `GF_JEJ_LIST`, `GF_JEJ_ALL_INV`, `GF_JEJ_INV_<DESA>`, `GF_JEJ_OPNAME_STATUS_<MONTH>`, 45–60s TTL.

**Always call `clearDataCache()` after write operations** (removes `GF_DATA_*`, `GF_JEJ_LIST`, `GF_JEJ_ALL_INV`, and current-month opname status). For a single-desa write, prefer `clearJejaringCache(namaDesa)` (removes `GF_JEJ_INV_<DESA>` and `GF_JEJ_ALL_INV`).

Frontend also caches in `localStorage` (`GUDANG_MENUS`, `GUDANG_INFO`, `GUDANG_ALL_DATA`) for instant-load on repeat visits — clear those keys if a data-shape change worries a long-lived client.

## Frontend–backend sync details

When you change a backend function or data shape, also update `JavaScript.html`. Its local-preview fallback is **not** a single centralized mock object — it consists of scattered inline fallback branches that run when an API call silently fails on localhost. Grep for the relevant `runApi` call site and keep its fallback branch in sync. When unsure an API call is genuinely exercised in preview, note it in your summary.

## Data model

### Core sheets
`Inventori Obat`, `Permintaan Obat`, `Stok Masuk`, `Stok Keluar`, `Informasi`, `Settings`, `CustomMenus`, `Users`, `Jejaring`

### Dynamic sheets (per-desa / per-username)
- **Jejaring**: `JEJ_<DESA>_Inventori`, `JEJ_<DESA>_Permintaan`, `JEJ_<DESA>_StokOpname`, `JEJ_<DESA>_StokMasuk`
- **Apotek**: `<USERNAME>_Inventori`, `<USERNAME>_Resep`, `<USERNAME>_StokMasuk`, `<USERNAME>_Wilayah`, `<USERNAME>_Aturan`

Sheet names are uppercased; spaces are replaced with underscores.

## Environment switching (PROD vs DEV)

Two Apps Script Web Apps and two git remotes:
- **PROD**: `AKfycbxbiO7QEnEQPoNZO_Zyrp8epYxRUFErg_8yoWN48SX74JYzcIImyzp418szDQmoDSWrKA/exec` → git remote `origin` (`m4zzt3/Gudang-Farmasi-Puskesmas-Sekar`)
- **DEV**: `AKfycbzjzqAXG0M4LJ_Jpnh19eg0pzO5efCURXx5Z9vjhzLhrXJXLMj2sQUpGuxTGVIgBLzJBQ/exec` → git remote `dev` (`m4zzt3/Pengembang-Inventori-Gudang`)

To switch the backend, change `WEB_APP_URLS` (single-element array) in `JavaScript.html:19-21` and `webAppUrl` in `Index Apotek.html` (~line 50), then rebuild. Push to `origin main` for production or `dev main` for development. `push.bat` pushes `origin main` only. See `CONFIG_PRODUKSI.md` for the full guide.

## Conventions

- API responses use `{ success: boolean, message: string }`; errors are returned with `success: false, message`.
- Backend dates use `dd/MM/yyyy`; informational display uses `dd MMM yyyy`.
- IDs are generated with `'PREFIX-' + new Date().getTime()`.
- Medicine names are stored uppercased.
- `Kode.js` mixes `var` and `let`; follow the existing style in the file you edit.
- Default user created by `setupDatabase()`: `admin`/`admin123` (role `admin`); `doLogin()` falls back to the same credentials when no users exist.
- Local preview mock credentials include `admin/admin123`, `admin/supermen97`, and `jejaring/jejaring123`.
- Frontend CDN dependencies load directly in the HTML heads: Tailwind CSS, Alpine.js 3.13.3, Font Awesome 6.4.0, and SweetAlert2 11.
