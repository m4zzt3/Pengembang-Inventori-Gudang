# AGENTS.md — Gudang Farmasi PKM Sekar

## Arsitektur

- Backend Google Apps Script ada di `Kode.js`; database adalah Google Sheets.
- Tiga aplikasi berbagi frontend: `Index.html` (gudang), `Index Apotek.html` (apotek), dan `demo-jejaring.html` (jejaring).
- Seluruh state Alpine.js dan akses data berada di `JavaScript.html` (`appData()` dan `runApi()`); seluruh CSS ada di `Stylesheet.html`.
- Kode berjalan langsung di Apps Script melalui `google.script.run`, atau di Vercel/lokal melalui `runApi()` yang mengirim `POST` ke Web App Apps Script.

## Perintah

```bash
npm install
npm run build    # hasil ke dist/
npm run dev      # serve dist/ dengan mock API
```

Tidak ada test runner, linter, formatter, atau typecheck. `vercel.json` menerbitkan `dist/` dengan clean URL.

## Build dan deployment

- Jangan edit `dist/`; ubah file sumber di root lalu jalankan `npm run build`.
- `build.js` menyisipkan `Stylesheet.html` dan `JavaScript.html` ke setiap halaman, mengganti `serverData` menjadi `{}`, dan mengubah `Index Apotek.html` menjadi `dist/apotek.html`.
- Build dapat mengunduh ikon PWA cadangan bila aset ikon lokal tidak tersedia.
- `push.bat` menjalankan `git add .`, commit, lalu push ke `origin main`; jangan gunakan tanpa meninjau perubahan yang akan ikut ter-stage.

## Sinkronisasi backend–frontend

- Setiap fungsi `Kode.js` yang dipanggil melalui `runApi()` harus memiliki nama dan argumen yang sama, serta didaftarkan di `ALLOWED_ACTIONS` dalam `doPost()` agar berfungsi di Vercel.
- Perbarui mock API di awal `JavaScript.html` bila signature backend berubah; mock dipakai preview lokal.
- Perubahan skema sheet harus memperbarui header `setupDatabase()`, parser pembacaan data, dan state/frontend yang mengonsumsi field tersebut.
- `getAllData()` memakai cache 60 detik; selalu panggil `clearDataCache()` setelah operasi tulis.

## Koneksi gagal

- Error "Gagal mengambil data dari server" umumnya terjadi karena filter download CNAME Vercel:
  - `https://script.google.com/macros/s/AKfycbzAZoGVgvXiXiq-Gn9YIbC6UJ8cerTeKti04e36ScY9BdBi6RvUmFj3ItYIj-gHO7QxYw/exec` bisa diblokir oleh jaringan perusahaan/ISP
  - Solusi: aktifkan bypass (localhost/ScriptApp) agar Apps Script fallback ke `google.script.run`
- Use `npm run dev` untuk preview lokal yang stabil
- Isi `webAppUrl` cadangan di `Index Apotek.html:48` dan `JavaScript.html:71`
  untuk mencegah error di Vercel.

## Data dan konvensi

- Sheet inti: `Inventori Obat`, `Permintaan Obat`, `Stok Masuk`, `Stok Keluar`, `Informasi`, `Settings`, `CustomMenus`, `Users`, dan `Jejaring`.
- Sheet dinamis jejaring memakai awalan `JEJ_<DESA>_`; sheet apotek memakai awalan `<USERNAME>_`.
- Pertahankan gaya `var`/`let` di fungsi yang diedit. Response API memakai `{ success: boolean, message: string }`; tanggal backend memakai `dd/MM/yyyy`.

