# Catatan & Konfigurasi Lingkungan (Produksi & Pengembang)

Dokumen ini mencatat link konfigurasi **Produksi** dan **Pengembang (Development)** serta cara mudah untuk berpindah lingkungan tanpa mengganggu data Produksi.

---

## 1. Daftar URL Lingkungan

### A. Lingkungan Produksi (Production - ACTIVE)
- **Repository GitHub Produksi**:
  `https://github.com/m4zzt3/Gudang-Farmasi-Puskesmas-Sekar.git`
  *(Git Remote: `origin`)*
- **Apps Script Web App Produksi**:
  `https://script.google.com/macros/s/AKfycbxbiO7QEnEQPoNZO_Zyrp8epYxRUFErg_8yoWN48SX74JYzcIImyzp418szDQmoDSWrKA/exec`

---

### B. Lingkungan Pengembang (Development / Testing)
- **Repository GitHub Pengembang**:
  `https://github.com/m4zzt3/Pengembang-Inventori-Gudang`
  *(Git Remote: `dev`)*
- **Apps Script Web App Pengembang**:
  `https://script.google.com/macros/s/AKfycbzjzqAXG0M4LJ_Jpnh19eg0pzO5efCURXx5Z9vjhzLhrXJXLMj2sQUpGuxTGVIgBLzJBQ/exec`

---

## 2. Cara Perpindahan Lingkungan (Switch Environment)

### Cara Berpindah ke Lingkungan PRODUKSI (Production Mode)
1. **Atur Endpoint Backend di Codebase**:
   - Buka `JavaScript.html` line 18:
     Ubah `const WEB_APP_URLS = [ PROD_WEB_APP_URL ];`
   - Buka `Index Apotek.html` line 47:
     Ubah `const webAppUrl = prodWebAppUrl;`
2. **Build Ulang**:
   `npm run build`
3. **Commit & Push ke GitHub Produksi**:
   ```bash
   git add .
   git commit -m "update: deploy ke produksi"
   git push origin main
   ```

---

### Cara Berpindah ke Lingkungan PENGEMBANG (Development Mode)
1. **Atur Endpoint Backend di Codebase**:
   - Buka `JavaScript.html` line 18:
     Ubah `const WEB_APP_URLS = [ DEV_WEB_APP_URL ];`
   - Buka `Index Apotek.html` line 47:
     Ubah `const webAppUrl = devWebAppUrl;`
2. **Build Ulang**:
   `npm run build`
3. **Commit & Push ke GitHub Pengembang**:
   ```bash
   git add .
   git commit -m "feat: pengujian fitur baru di environment pengembang"
   git push dev main
   ```

