# Rencana Perbaikan Laporan Stok Jejaring

## Tujuan (dari user)

1. **Loading lebih cepat** saat membuka Laporan Rekap Stok Seluruh Jejaring.
2. **Tampilkan SEMUA data obat sekaligus** — hilangkan pagination (saat ini 10/halaman).
3. **Kelompokkan per kategori obat**, seperti pola yang sudah ada di laporan inventori gudang (`groupedLaporanInventori` / `flatGroupedLaporanInventori`).

---

## Alur saat ini & bottleneck

| Lapisan | Lokasi | Masalah |
|---|---|---|
| Backend `getAllJejaringInventori()` | `Kode.js:292` | Membaca **semua sheet** via `ss.getSheets()` + `getDisplayValues()` dalam **3 pass terpisah** (Inventori → StokMasuk → StokOpname). O(3N) query — paling lambat. |
| Cache TTL | `Kode.js:405` | `GF_JEJ_ALL_INV` cuma **45 detik**. Data rekap jarang berubah → tiap kunjungan ulang sering fetch ulang. |
| Frontend getter | `JavaScript.html:3609` `laporanRekapStokJejaring` | `medicineMap` tidak menyimpan `kategori`. |
| Render | `Index.html:2771` | Tabel pakai `paginatedLaporanRekapStokJejaring` (10/halaman). Summary card & tfoot memanggil `reduce` berulang. |

Data **master** (`inventoriObat`) sudah punya kolom `Kategori` → dipakai sumber pengelompokan (pola yang sama dengan `JavaScript.html:2578`).

---

## Perubahan

### A. Backend (`Kode.js`) — buat lebih cepat
`getAllJejaringInventori()`:
1. Gabungkan **3 pass menjadi 1 pass** — satu iterasi `allSheets.forEach` membaca tiap sheet, memilah berdasarkan suffix (`_Inventori` / `_StokMasuk` / `_StokOpname`) di dalamnya, tanpa memanggil `getDataRange().getDisplayValues()` berulang per jenis.
2. Hanya bawa kolom yang dipakai frontend (`ID`, `Nama Obat`, `Satuan`, `Stok APBD`, `Stok JKN`) agar JSON lebih kecil.
3. Naikkan TTL cache `GF_JEJ_ALL_INV` dari `45` → `600` detik (data rekap jarang berubah; tetap ter-invalidate oleh `clearDataCache()`/`clearJejaringCache()`).

⚠️ Hati-hati: kolom yang dibaca di pass kedua/ketiga (`StokMasuk` col F/G/H, `Opname` col C/D/E/F/G) **harus tetap** dengan indeks yang sama agar agregasi tidak rusak. Hanya ringkas payload keluaran, bukan ubah logika agregasi.

### B. Frontend (`JavaScript.html`) — dukung grouping
Dalam `laporanRekapStokJejaring`:
1. Saat membangun `medicineMap` (baris ~3621-3633), **tambahkan `kategori`** dari master (`m['Kategori'] || m['kategori']`), sehingga tiap row hasil membawa `kategori`.
2. Tambahkan getter baru **`flatGroupedLaporanRekapStokJejaring`** (tiru pola `flatGroupedLaporanInventori` di `JavaScript.html:2468`) yang:
   - Mengelompokkan `laporanRekapStokJejaring` per `kategori` (default `'Lainnya / Tanpa Kategori'` untuk yang kosong, diletakkan di akhir).
   - Mengembalikan array flat dengan objek `_isGroupHeader: true` di awal tiap grup (berisi `kategori` + count), lalu item obat.
   - Urutan kategori mengikuti kemunculan di spreadsheet (tidak di-sort abjad), kategori kosong di akhir.

### C. Template (`Index.html`) — render semua + header grup + spinner berjalan
1. Ganti `x-for` di `<tbody>` (baris ~2771) agar iterasi `flatGroupedLaporanRekapStokJejaring`, dan render **baris header grup** ketika `row._isGroupHeader` (col-span penuh, tampilkan nama kategori + jumlah obat). Baris obat tetap sama.
2. **Info "Menampilkan X dari Y"**: ubah agar memakai total `flatGrouped...` atau hapus pagination controls (Prev/Next, `currentPageLaporanJejaring`). Hilangkan blok pagination, ganti jadi info "Total N obat".
3. Kosongkan `itemsPerPageLaporanJejaring: 10`, `currentPageLaporanJejaring`, `totalPagesLaporanJejaring`, `paginatedLaporanRekapStokJejaring` (hapus/abaikan).
4. (Opsional) Summary card: `.reduce` berulang tetap berfungsi karena membaca `laporanRekapStokJejaring`; biarkan agar scope kecil.

---

## Batasan / hal yang tidak diubah
- **Tidak** menyentuh logika agregasi stok (kolom & indeks sheet) — hanya efisiensi & tampilan.
- **Tidak** mengubah laporan opname / tab monitoring.
- **Tidak** menyentuh `dist/` (selalu rebuild).
- Getter `laporanRekapStokJejaring` tetap sebagai sumber truth (summary & export `exportLaporanStokJejaring` memakainya).

## Verifikasi
- `npm run build` sukses kompilasi ke `dist/`.
- Preview lokal (`npm run dev`): laporan mencakup semua obat, dikelompokkan per kategori, tanpa pagination.

## Catatan sinkronisasi
- Karena backend mengurangi payload & naikkan TTL, pastikan frontend `fetchAdminLaporanJejaring` tetap menerima objek `{ desa: [obat...] }` — bentuk keluaran **tidak diubah**, hanya isi kolom diperkecil.
