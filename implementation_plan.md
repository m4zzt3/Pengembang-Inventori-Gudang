# Fix Laporan Stok Jejaring (Data Sync & Pagination)

Ada 2 masalah utama pada "Laporan Rekap Stok Seluruh Jejaring" milik Admin:
1. **Bug Stok 0**: Stok obat Jejaring muncul sebagai 0 meskipun Jejaring memiliki riwayat Stok Masuk/Opname. Ini karena tabel Laporan membaca langsung dari sheet statis `JEJ_*_Inventori` yang bisa tidak tersinkronisasi jika data diedit manual di spreadsheet.
2. **Performa/Freeze**: Tabel Laporan merender ribuan sel sekaligus (250+ obat × 10+ Jejaring × 2 kolom) tanpa paginasi, yang membuat browser sangat lambat dan ngelag.

## Proposed Changes

### 1. `Kode.js` (Server-Side Calculation)
#### [MODIFY] `Kode.js`
- Tulis ulang fungsi `getAllJejaringInventori` agar tidak hanya membaca sheet statis `JEJ_*_Inventori`, tetapi **menghitung ulang stok secara dinamis** berdasarkan `JEJ_*_StokMasuk` dan `JEJ_*_StokOpname`.
- Perhitungan stok: `Stok Masuk - Penyesuaian Opname = Stok Akhir`. Ini menjamin data 100% akurat dan sama dengan yang dilihat Jejaring.
- Data tetap di-*cache* selama 45 detik agar tidak membebani server Google.

### 2. `JavaScript.html` (State Management & Pagination Logic)
#### [MODIFY] `JavaScript.html`
- Tambahkan variabel *state* untuk paginasi di `appData()`:
  - `currentPageLaporanJejaring: 1`
  - `itemsPerPageLaporanJejaring: 10`
- Buat *getter* `paginatedLaporanRekapStokJejaring` yang memotong data `laporanRekapStokJejaring` sesuai halaman aktif.
- Buat *getter* `totalPagesLaporanJejaring`.

### 3. `Index.html` (UI Pagination & Optimization)
#### [MODIFY] `Index.html`
- Ubah `x-for="item in laporanRekapStokJejaring"` menjadi `x-for="item in paginatedLaporanRekapStokJejaring"`.
- Tambahkan komponen Navigasi Paginasi (Prev/Next, Nomor Halaman) di bawah tabel matriks.
- Ini akan membatasi baris yang di-render menjadi hanya 10 per halaman, membuat halaman super ringan dan instan!

## Verification Plan
1. `npm run build` untuk melihat perubahan di frontend.
2. Verifikasi di browser bahwa stok Jejaring sekarang terisi angka asli (tidak lagi 0).
3. Verifikasi performa saat membuka tab "Laporan Stok Jejaring" sangat responsif karena adanya paginasi 10 data per halaman.
