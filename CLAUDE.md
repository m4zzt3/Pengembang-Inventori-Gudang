# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Pharmacy warehouse inventory system (Gudang Farmasi) for Puskesmas Sekar. Three user-facing apps share one codebase:
- **Gudang (warehouse)**: `Index.html` → admin inventory, stock in/out, requests, user management
- **Apotek (pharmacy)**: `Index Apotek.html` → prescriptions, pharmacy-specific stock
- **Jejaring (network)**: `demo-jejaring.html` → village pharmacy stock opname & requests

## Commands

```bash
npm install          # install serve (sole dev dependency)
npm run build        # node build.js → compiles to dist/
npm run dev          # serve dist/ (uses mock API, no Apps Script needed)
push.bat             # git add . + commit + push main → triggers Vercel auto-deploy
```

No test runner, linter, or formatter is configured.

## Architecture

### Dual-Environment Execution
The same code runs in two environments:
1. **Google Apps Script** — `google.script.run` calls `Kode.js` functions directly
2. **Vercel/local** — `runApi()` in `JavaScript.html` sends `POST {action, args}` to the deployed Apps Script Web App URL, which routes through `doPost()` → `ALLOWED_ACTIONS` whitelist

Environment detection: `typeof google !== 'undefined' && google.script` → Apps Script; otherwise → fetch to Web App URL (line ~71 in `JavaScript.html`). Local preview uses the mock API object (lines 4–56).

### File Roles
- **`JavaScript.html`** (~3280 lines) — ALL frontend logic. `appData()` is the Alpine.js state root. `runApi(funcName, ...args)` is the sole data-access abstraction.
- **`Stylesheet.html`** (~1080 lines) — All CSS, animations, Tailwind overrides.
- **`Kode.js`** (~1737 lines) — ALL backend. `doGet()` serves HTML templates, `doPost()` handles API calls from Vercel. Every other function is a Google Sheets CRUD operation.
- **`build.js`** — Compiles source → `dist/`. Replaces `<?= include('...') ?>` with file contents, `<?= serverData ?>` with `{}`, renames `Index Apotek.html` → `apotek.html`.

### Build Process (`build.js`)
1. Copies PWA assets (`manifest.json`, `sw.js`, logos, favicon) to `dist/`
2. Reads `Stylesheet.html` and `JavaScript.html` content
3. For each other `.html` file: injects CSS/JS by replacing `<?= include('Stylesheet') ?>` and `<?= include('JavaScript') ?>` directives
4. Replaces `<?= serverData ?>` with `{}`
5. Normalizes filenames: `Index.html` → `index.html`, `Index Apotek.html` → `apotek.html`, others → lowercase with spaces as hyphens

**NEVER edit files in `dist/`** — always edit source files in root, then `npm run build`.

## Critical Sync Rules

These are the most common sources of bugs:

1. **Backend ↔ Frontend function names**: Every function in `Kode.js` called via `runApi('functionName')` must exist with that exact name. Renaming one side without the other breaks the app.

2. **`ALLOWED_ACTIONS` whitelist**: Any new `Kode.js` function exposed to the client MUST be added to the `ALLOWED_ACTIONS` array in `doPost()` (line ~1659). Without this, Vercel deployments get "Action not authorized" errors while Apps Script works fine.

3. **Mock API**: The mock object at the top of `JavaScript.html` (lines 4–56) must be updated when backend function signatures change — otherwise local preview and the mock fallback break silently.

4. **Sheet schema changes**: Updating Google Sheets headers requires changes in three places: `setupDatabase()` headers → `getAllData()` / `getSheetData()` parser → frontend state in `appData()`.

## Google Sheets Database

### Core Sheets (9)
`Inventori Obat`, `Permintaan Obat`, `Stok Masuk`, `Stok Keluar`, `Informasi`, `Settings`, `CustomMenus`, `Users`, `Jejaring`

Headers are defined in `setupDatabase()` (lines ~37–48).

### Dynamic Sheets
Created automatically when entities are added:
- **Jejaring (network pharmacies)**: `JEJ_<DESA_NAME>_Inventori`, `JEJ_<DESA_NAME>_Permintaan`, `JEJ_<DESA_NAME>_StokOpname` — created by `createJejaringSheets()` (line ~100)
- **Apotek (pharmacy users)**: `<USERNAME>_Inventori`, `<USERNAME>_Resep`, `<USERNAME>_StokMasuk`, `<USERNAME>_Wilayah`, `<USERNAME>_Aturan` — created by `createPharmacySheets()` (line ~73)

Sheet name convention: desa names are `UPPERCASED` with spaces replaced by `_`.

### Caching
`getAllData()` uses `CacheService` with 60-second TTL. **`clearDataCache()` must be called after every write operation** — omitting it causes stale data for up to 60 seconds.

## Code Conventions

- `Kode.js` mixes `var` and `let` — maintain existing style per-function
- All API responses use `{ success: boolean, message: string }` format
- Drug/medicine names are stored UPPERCASED
- Date format: `dd/MM/yyyy` (backend), `dd MMM yyyy` (informasi display)
- ID generation pattern: `'PREFIX-' + new Date().getTime()` (e.g., `OBT-`, `JEJ-`, `RSP-`, `SK-`, `SM-`)
- Frontend CDNs (loaded from HTML heads, not bundled): Tailwind CSS (CDN), Alpine.js 3.13.3, Font Awesome 6.4.0, SweetAlert2 11
- Mock login credentials for local dev: `admin`/`admin123`, `admin`/`supermen97`, `jejaring`/`jejaring123`

## Vercel Deployment

`vercel.json` config: `{ "cleanUrls": true, "outputDirectory": "dist" }`. Push to `main` triggers auto-deploy.
