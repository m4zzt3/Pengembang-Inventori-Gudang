# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

Pharmacy warehouse inventory system for Puskesmas Sekar. One codebase serves three user-facing apps:
- **Gudang**: `Index.html` — admin inventory, stock in/out, requests, and user management
- **Apotek**: `Index Apotek.html` — prescriptions and pharmacy-specific stock
- **Jejaring**: `demo-jejaring.html` — village pharmacy stock opname and requests

## Commands

```bash
npm install      # install dependencies
npm run build    # compile source files into dist/
npm run dev      # serve dist/ locally with the mock API
push.bat         # git add, commit, and push main for Vercel deploys
```

There is no configured test runner, linter, formatter, or single-test command in this repo. `npm run build` is the main verification step.

## Architecture

- `Kode.js` is the Google Apps Script backend and owns all Google Sheets CRUD logic.
- `JavaScript.html` contains all frontend logic: Alpine state in `appData()`, API access in `runApi()`, and the local mock API at the top of the file.
- `Stylesheet.html` contains the shared CSS and Tailwind overrides.
- `build.js` compiles the HTML source files into `dist/`, injects shared CSS/JS, replaces `serverData`, copies PWA assets, and normalizes filenames (`Index.html` -> `index.html`, `Index Apotek.html` -> `apotek.html`).
- Never edit files in `dist/`; change source files in the repository root and rebuild.

## Runtime model

The same frontend runs in two environments:
1. **Google Apps Script** — `google.script.run` calls `Kode.js` functions directly.
2. **Vercel/local** — `runApi()` sends `POST { action, args }` requests to the Apps Script Web App URL, which is handled by `doPost()`.

Environment detection happens in `JavaScript.html`: if `google.script` exists, the app uses Apps Script; otherwise it falls back to fetch-based API calls. Local preview uses the in-file mock API.

`doGet()` in `Kode.js` serves either `Index` or `Index Apotek` based on the `p` parameter. `doPost()` is the JSON API entrypoint for Vercel and only allows actions listed in `ALLOWED_ACTIONS`.

## Critical sync rules

1. **Frontend/backend names must match exactly**
   Every function called via `runApi('name')` must exist in `Kode.js` with the same name and compatible arguments.

2. **New client-facing backend actions must be whitelisted**
   If a `Kode.js` function is exposed to the client, add it to `ALLOWED_ACTIONS` in `doPost()` or Vercel calls will fail with authorization errors.

3. **Keep the mock API in sync**
   When backend signatures or returned fields change, update the mock object at the top of `JavaScript.html` so local preview still works.

4. **Sheet schema changes require coordinated updates**
   If Google Sheet headers change, update `setupDatabase()` headers, the data parsing functions, and the frontend state/consumers in `appData()`.

5. **Cache invalidation matters**
   `getAllData()` is cached for 60 seconds. Call `clearDataCache()` after every write operation.

## Data model

### Core sheets
`Inventori Obat`, `Permintaan Obat`, `Stok Masuk`, `Stok Keluar`, `Informasi`, `Settings`, `CustomMenus`, `Users`, `Jejaring`

### Dynamic sheets
- **Jejaring**: `JEJ_<DESA>_Inventori`, `JEJ_<DESA>_Permintaan`, `JEJ_<DESA>_StokOpname`, `JEJ_<DESA>_StokMasuk`
- **Apotek**: `<USERNAME>_Inventori`, `<USERNAME>_Resep`, `<USERNAME>_StokMasuk`, `<USERNAME>_Wilayah`, `<USERNAME>_Aturan`

Sheet names are uppercased and spaces are replaced with underscores.

## Conventions

- API responses use `{ success: boolean, message: string }`.
- Backend dates use `dd/MM/yyyy`; informational display uses `dd MMM yyyy`.
- IDs are generated with `'PREFIX-' + new Date().getTime()`.
- Medicine names are stored uppercased.
- `Kode.js` mixes `var` and `let`; follow the existing style in the file you edit.
- Frontend CDN dependencies are loaded directly in the HTML heads: Tailwind CSS, Alpine.js 3.13.3, Font Awesome 6.4.0, and SweetAlert2 11.

## Local development notes

- Mock login credentials used by local preview include `admin/admin123`, `admin/supermen97`, and `jejaring/jejaring123`.
- `push.bat` stages all changes, commits, and pushes `main`; review the staged diff before using it.
- `vercel.json` serves the built app from `dist/` with clean URLs.
