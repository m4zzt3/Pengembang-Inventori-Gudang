# AGENTS.md — Gudang Farmasi PKM Sekar

Bahasa Indonesia, padat, hanya fakta yang mudah terlewat.

## Arsitektur

- **Backend**: `Kode.js` — Google Apps Script, Google Sheets sebagai database.
- **Frontend**: SPA — HTML + Tailwind CDN + Alpine.js 3.13.3 + Font Awesome + SweetAlert2.
- **Dual deployment**: Sama persis kodenya jalan di Apps Script (`google.script.run`) maupun sebagai static site di Vercel (`POST` ke Apps Script Web App URL lewat `runApi()`).
- **Entrypoints frontend**: `Index.html` (gudang), `Index Apotek.html` (apotek), `demo-jejaring.html` (jejaring).
- **Semua logika frontend**: `JavaScript.html` — fungsi `appData()` untuk state Alpine.js, fungsi `runApi()` untuk akses data.
- **Semua styling**: `Stylesheet.html`.

## Perintah penting

```bash
npm install          # install serve (satu-satunya dependency)
npm run build        # node build.js -> output ke dist/
npm run dev          # serve dist/ (mock API, cocok preview statis)
push.bat             # git add . + commit + push ke main -> trigger Vercel deploy
```

Tidak ada test runner, linter, atau formatter.

## Build process (`build.js`)

1. Copy PWA assets (`manifest.json`, `sw.js`, logo, favicon) ke `dist/`.
2. Baca `Stylesheet.html` dan `JavaScript.html`.
3. Untuk setiap `.html` lain: replace `<?= include('Stylesheet') ?>` dan `<?= include('JavaScript') ?>` dengan isi file masing-masing.
4. Replace `<?= serverData ?>` dengan `{}`.
5. Rename output: `Index.html` → `index.html`, `Index Apotek.html` → `apotek.html`, lainnya lowercase dengan spasi jadi `-`.

**JANGAN EDIT FILE DI `dist/`** — selalu edit file sumber di root, lalu rebuild.

## Dogma backend-frontend

- Setiap fungsi di `Kode.js` yang dipanggil dari client harus terdaftar di array `ALLOWED_ACTIONS` dalam `doPost()` (baris ~1659).
- `runApi('namaFungsi', ...args)` di `JavaScript.html` harus match persis dengan nama fungsi di `Kode.js`.
- Mock API di `JavaScript.html` (baris ~4-56) harus diupdate tiap kali signature fungsi backend berubah — kalau tidak, preview lokal/Vercel bakal error.
- Ganti struktur sheet Google Sheets? Update header di `setupDatabase()` + parser di `getAllData()` + frontend.

## Sheet & data

9 sheet inti: `Inventori Obat`, `Permintaan Obat`, `Stok Masuk`, `Stok Keluar`, `Informasi`, `Settings`, `CustomMenus`, `Users`, `Jejaring`.

Sheet dinamis:
- `JEJ_<DESA>_Inventori`, `_Permintaan`, `_StokOpname` (jejaring/pustu).
- `<USERNAME>_Inventori`, `_Resep`, `_StokMasuk`, `_Wilayah`, `_Aturan` (apotek).

Header sheet ada di `setupDatabase()` baris ~37-48 dan `createJejaringSheets()` baris ~105-108.

## Caching

`getAllData()` pakai `CacheService` dengan TTL 60 detik. `clearDataCache()` wajib dipanggil tiap ada write.

## Konvensi kode

- `Kode.js` pakai `var` dan `let` campuran — pertahankan gaya existing.
- Tanggal format `dd/MM/yyyy` (backend) atau `dd MMM yyyy` (informasi).
- Semua response API pakai format `{ success: boolean, message: string }`.
- Mock login `JavaScript.html`: `admin/admin123` atau `admin/supermen97`, `jejaring/jejaring123`.