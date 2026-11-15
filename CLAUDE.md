# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

> **Referensi kanonik:** `AGENTS.md` adalah referensi utama dan terverifikasi untuk repo ini (arsitektur, perintah, build/deploy, peralihan environment, caching, model data, konvensi). Dokumen ini adalah ringkasan operasional berbahasa Indonesia; jika keduanya berbeda, **`AGENTS.md` yang berlaku** — perbarui keduanya agar tidak melenceng.

## Ringkasan Proyek

Aplikasi inventori **Gudang Farmasi Puskesmas Sekar**. Satu backend Google Apps Script (`Kode.js`) dengan database Google Sheets, melayani tiga frontend yang dikompilasi ke `dist/` lalu di-host statis.

- **Backend:** `Kode.js` (Google Apps Script), database: Google Sheets.
- **Gudang** (`Index.html` → `dist/index.html`) — Alpine.js. **Satu-satunya** frontend yang memakai direktif build-time `<?= include('Stylesheet') ?>` + `<?= include('JavaScript') ?>`. Root `<body x-data="appData()">`; `appData()` ada di `JavaScript.html`.
- **Apotek** (`Index Apotek.html` → `dist/apotek.html`) — React 18 via CDN unpkg, seluruh JS inline. Aplikasi E-Resep; punya **salinan sendiri** lapisan API (`gasRun`, bukan `runApi`).
- **Jejaring demo** (`demo-jejaring.html` → `dist/demo-jejaring.html`) — prototipe Alpine.js mandiri dengan `demoApp()` sendiri (tidak memakai `appData()`).

## Perintah

```bash
npm install
npm run build             # node build.js → dist/
npm run dev               # serve dist/ lokal (statis saja)
npm run deploy:firebase   # build, lalu firebase deploy
```

- Tidak ada test runner, linter, formatter, maupun typecheck. **`npm run build` adalah langkah verifikasi utama.**
- Tidak ada dev server untuk backend Apps Script — uji logika backend hanya dengan meng-deploy `Kode.js` ke editor Apps Script lalu memuat Web App URL.
- `npm run deploy:firebase` = `npm run build && firebase deploy --project gudangfarmasi-pkmsekar`.

## Arsitektur Backend

- `doGet()` (`Kode.js:4`) menyajikan `Index` atau `Index Apotek` via `?p=`, di-whitelist terhadap `validPages = ['Index', 'Index Apotek']` (`Kode.js:7`). `demo-jejaring.html` **tidak** disajikan oleh `doGet`.
- `doPost()` (`Kode.js:2838`) adalah entrypoint API JSON. Hanya action di `ALLOWED_ACTIONS` (`Kode.js:2839`, 52 entri) yang diizinkan; action lain ditolak dengan `Action not authorized: <name>`.
- `getWebAppUrl()` ada di `Kode.js:24`. **Nomor baris bergeser** — grep `function doPost` / `ALLOWED_ACTIONS` daripada mempercayai angka hardcoded.
- Runtime: `google.script.run` di dalam Apps Script, atau `runApi()` → `fetchFromAppsScript()` di Vercel/localhost yang POST `{ action, args }` ke Web App URL.

## Build & Deploy

- **Jangan pernah mengedit `dist/` langsung.** Ubah sumber di root lalu rebuild. `dist/` di-gitignore.
- `build.js` hanya melakukan perakitan statis (tidak ada peralihan environment otomatis). Langkahnya: menyiapkan ikon PWA/favicon (salin `logo-*.png`/`favicon.png` lokal, jika tidak ada unduh dari CDN fallback), menyalin `manifest.json` + `sw.js` ke `dist/`, menyuntikkan `Stylesheet.html` + `JavaScript.html` ke setiap `*.html` yang memuat direktif `<?= include(...) ?>`, mengganti `<?= serverData ?>` menjadi `{}`, dan menulis output dengan nama huruf kecil: `Index.html` → `index.html`, `Index Apotek.html` → `apotek.html`, nama lain di-lowercase dan spasi → tanda hubung.
- Hanya `Index.html` (I kapital) yang ada di repo; di Windows filesystem tidak case-sensitive sehingga `index.html` bisa tampak — jangan membuat salinan huruf kecil kedua.
- Dua target hosting, keduanya menyajikan `dist/` dengan clean URL: **Vercel** (`vercel.json`) dan **Firebase Hosting** (`firebase.json`, proyek `gudangfarmasi-pkmsekar` di `.firebaserc`).
- `push.bat` menjalankan `git add .` → commit → `git push origin main` (Vercel auto-deploy). Ia meng-commit **semua** perubahan untracked — tinjau diff ter-staging dulu.
- `deploy-firebase.bat` menjalankan `node build.js` lalu `firebase deploy` (fallback ke `npx firebase-tools`), dengan guard jika build gagal.
- `sw.js` memakai stale-while-revalidate untuk request GET dan mem-bypass `script.google.com`/`script.googleusercontent.com`. **Naikkan `CACHE_NAME` di `sw.js`** (saat ini `gudang-farmasi-v6`) pada rilis yang mengubah aset ter-cache.

## Peralihan Environment (DEV vs PROD)

**Tidak ada lagi sakelar DEV/PROD otomatis — `build.js` mengabaikan argumen `prod` dan tidak punya `applyEnvironment()`.** URL backend aktif adalah konstanta sumber yang di-hardcode, jadi source yang di-commit menentukan apa yang dikirim setiap deploy:

- `JavaScript.html:42-49` — konstanta `DEV_WEB_APP_URL` / `PROD_WEB_APP_URL`; `WEB_APP_URLS = [ PROD_WEB_APP_URL ]` memilih mana yang dipakai. Saat ini **PROD**.
- `Index Apotek.html:48-50` — pola sama; `const webAppUrl = prodWebAppUrl;`. Saat ini **PROD**.

Untuk berpindah environment: edit dua baris pemilihan itu, rebuild, lalu deploy. Skrip `.bat` **tidak** mengalihkan DB untuk Anda. Prosedur manual ada di `CONFIG_PRODUKSI.md`.

- PROD: `AKfycbxbiO7QEnEQPoNZO_Zyrp8epYxRUFErg_8yoWN48SX74JYzcIImyzp418szDQmoDSWrKA/exec`
- DEV: `AKfycbzjzqAXG0M4LJ_Jpnh19eg0pzO5efCURXx5Z9vjhzLhrXJXLMj2sQUpGuxTGVIgBLzJBQ/exec`
- Remote git: `origin` → produksi (`m4zzt3/Gudang-Farmasi-Puskesmas-Sekar`), `dev` → pengembangan (`m4zzt3/Pengembang-Inventori-Gudang`).

## Aturan Sinkronisasi Frontend–Backend

- Setiap fungsi `Kode.js` yang dipanggil via `runApi('name')` **harus** ada di `ALLOWED_ACTIONS` dalam `doPost()`, atau hosting menolaknya.
- Perubahan signature backend harus ikut memperbarui pemanggil frontend dan — untuk pratinjau lokal — logika fallback inline (tersebar, bukan satu objek mock).
- Perubahan skema sheet butuh pembaruan terkoordinasi: header `setupDatabase()` (`Kode.js:37-48`), parsing data di `Kode.js`, dan state frontend di `JavaScript.html`.
- Fungsi backend baru yang dapat dipanggil klien dan **menulis** ke DB harus ditambahkan juga ke `WRITE_ACTIONS` (`JavaScript.html:54-63`).

## Caching & Retry

- Backend memakai `CacheService.getScriptCache()`:
  - `getAllData()`: key `GF_DATA_ADMIN`/`GF_DATA_PUBLIC` TTL 60s; per-sheet `GF_SH_<SHEET>` TTL 300s.
  - Daftar/inventori Jejaring: `GF_JEJ_LIST`, `GF_JEJ_INV_<DESA>`, `GF_JEJ_ALL_INV`, TTL 300s.
  - Status opname Jejaring: **`GF_JEJ_OPNAME_STATUS_V5_<MONTH>`** (`Kode.js:395`), TTL 600s.
- **Selalu panggil `clearDataCache()` setelah operasi tulis.** Ia menghapus daftar key tetap (`GF_DATA_*`, `GF_SETTINGS`, `GF_JEJ_LIST`, `GF_JEJ_ALL_INV`, dan key `GF_SH_*`). Ia **tidak** menghapus `GF_JEJ_INV_<DESA>`.
- **Jebakan:** `clearDataCache()` menghapus `GF_JEJ_OPNAME_STATUS_CURRENT` dan `GF_JEJ_OPNAME_STATUS_<yyyy-mm>`, padahal cache ditulis dengan sufiks `_V5_` — sehingga cache status opname V5 **tidak pernah** ter-invalidasi. Jika menyentuh penulisan status opname, samakan nama key tulis dengan yang dihapus, atau tambahkan key `_V5_` ke jalur penghapusan.
- Untuk tulis per-desa, tambahan panggil `clearJejaringCache(namaDesa)` (menghapus `GF_JEJ_INV_<DESA>` dan `GF_JEJ_ALL_INV`); nama desa di-uppercase dan spasi → underscore.
- Kebijakan retry klien (`JavaScript.html:54-110`): action baca retry maksimal 3× dengan backoff; action di `WRITE_ACTIONS` hanya **1 percobaan, tanpa retry**, untuk mencegah double-save ketika redirect/CORS Apps Script membuat tulis sukses tampak gagal.
- Frontend menyimpan cache di `localStorage` (`GUDANG_MENUS`, `GUDANG_INFO`, `GUDANG_ALL_DATA`) untuk load instan. Bersihkan key ini saat perubahan bentuk data harus sampai ke klien lama.

## Model Data

### Sheet inti
`Inventori Obat`, `Permintaan Obat`, `Stok Masuk`, `Stok Keluar`, `Informasi`, `Settings`, `CustomMenus`, `Users`, `Jejaring`

### Sheet dinamis
- Jejaring: `JEJ_<DESA>_Inventori`, `JEJ_<DESA>_Permintaan`, `JEJ_<DESA>_StokOpname`, `JEJ_<DESA>_StokMasuk` (dibuat oleh `createJejaringSheets()`, `Kode.js:116`).
- Apotek: `<USERNAME>_Inventori`, `<USERNAME>_Resep`, `<USERNAME>_StokMasuk`, `<USERNAME>_Wilayah`, `<USERNAME>_Aturan` (dibuat oleh `createPharmacySheets()`, `Kode.js:89`).

Nama sheet di-uppercase dengan spasi → underscore.

## Konvensi

- Respons API: `{ success: boolean, message: string }`.
- Tanggal backend: `dd/MM/yyyy`; tampilan: `dd MMM yyyy`.
- ID: `'PREFIX-' + new Date().getTime()`.
- Nama obat disimpan uppercase.
- `Kode.js` mencampur `var` dan `let`; ikuti gaya yang ada di file yang Anda edit.
- **`JavaScript.html` adalah fragmen build-time, bukan halaman** — hanya di-inline ke `Index.html` oleh `build.js`. Edit file itu, bukan `dist/`. `Index Apotek.html` adalah halaman mandiri dengan **salinan independen** lapisan API (`gasRun`/`fetch`, bukan `fetchFromAppsScript`/`runApi`): mengedit `JavaScript.html` **tidak** mengubah `Index Apotek.html`, dan sebaliknya. Jaga keduanya sinkron saat backend berubah.
- Lapisan API Gudang ada di `JavaScript.html`: `fetchFromAppsScript()` (~baris 65, dengan header `'Content-Type': 'text/plain;charset=utf-8'` yang menghindari preflight Apps Script), `runApi()` (~baris 113). `appData()` (~baris 126) adalah komponen root Alpine.
- Fallback pratinjau lokal di `JavaScript.html` adalah cabang inline yang tersebar (bukan mock terpusat); grep call site `runApi` terkait dan jaga fallback-nya tetap sinkron.
- User default yang di-seed `setupDatabase()` (`Kode.js:66`): `admin`/`admin123` (role `admin`). `doLogin()` (`Kode.js:2425`) fallback hardcode ke `admin`/`admin123` saat sheet `Users` kosong.

## Artefak Historis (jangan dijadikan tooling)

- `fix_sidebar.py` di root — artefak sekali pakai, **bukan** bagian build.
- `implementation_plan.md` dan `.claude/plans/laporan-stok-jejaring.md` — dokumen perencanaan yang sudah selesai.
- `CONFIG_PRODUKSI.md` — referensi **akurat** untuk prosedur peralihan environment secara manual.
