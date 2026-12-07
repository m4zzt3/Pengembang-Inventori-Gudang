    // Global SweetAlert2 patch to prevent all layout shifts, body padding-right, and height glitch
    (function () {
        const patchSwal = function () {
            if (window.Swal && !window.Swal._antiGlitchPatched) {
                window.Swal._antiGlitchPatched = true;
                const origFire = window.Swal.fire.bind(window.Swal);
                window.Swal.fire = function (...args) {
                    if (args.length === 1 && typeof args[0] === 'object' && args[0] !== null) {
                        args[0].scrollbarPadding = false;
                        args[0].heightAuto = false;
                    }
                    return origFire(...args);
                };
                if (window.Swal.mixin) {
                    const origMixin = window.Swal.mixin.bind(window.Swal);
                    window.Swal.mixin = function (options) {
                        options = Object.assign({ scrollbarPadding: false, heightAuto: false }, options);
                        return origMixin(options);
                    };
                }
            }
        };
        patchSwal();
        document.addEventListener('DOMContentLoaded', patchSwal);
        window.addEventListener('load', patchSwal);
    })();

    // Environment detection: use google.script.run in Apps Script, fetchFromAppsScript elsewhere (localhost, Vercel)

    // Helper untuk mendeteksi lingkungan Vercel/Lokal
    const isVercelEnv = () => {
        return window.location.hostname !== 'script.google.com' && window.location.hostname !== 'script.googleusercontent.com';
    };

    const isLocalhostEnv = () => {
        return window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    };

    // Environment Web App URLs
    const DEV_WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbzjzqAXG0M4LJ_Jpnh19eg0pzO5efCURXx5Z9vjhzLhrXJXLMj2sQUpGuxTGVIgBLzJBQ/exec';
    const PROD_WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbxbiO7QEnEQPoNZO_Zyrp8epYxRUFErg_8yoWN48SX74JYzcIImyzp418szDQmoDSWrKA/exec';

    // Aktifkan PROD_WEB_APP_URL untuk Produksi, atau ubah ke DEV_WEB_APP_URL untuk Pengembang
    // >>> SEMENTARA AKTIF KE PRODUKSI (untuk pengujian) <<<
    const WEB_APP_URLS = [
        PROD_WEB_APP_URL
    ];

    // Aksi yang MENULIS ke database. Aksi ini TIDAK boleh di-retry otomatis,
    // karena kalau response gagal di-parse (mis. CORS/redirect Apps Script) padahal
    // backend sudah sukses menyimpan, retry akan menyimpan data BERULANG (double/triple save).
    const WRITE_ACTIONS = [
        'saveObat', 'deleteObat', 'saveStokMasuk', 'updateStokMasuk', 'updateSingleStokMasuk',
        'deleteStokMasuk', 'saveStokKeluar', 'updateStokKeluar', 'updateSingleStokKeluar',
        'deleteStokKeluar', 'submitPermintaan', 'validasiPermintaan', 'selesaikanPermintaan', 'tolakPermintaan',
        'saveUser', 'deleteUser', 'changeOwnPassword', 'saveMenu', 'deleteMenu',
        'saveInformasi', 'deleteInformasi', 'saveSettings', 'saveJejaring', 'deleteJejaring',
        'saveStokOpnameJejaring', 'reverseJejaringStock', 'syncDrugsToJejaring',
        'saveResepToSheet', 'saveStokMasukToSheet', 'setupDatabase',
        'createPharmacySheets', 'createJejaringSheets', 'updateTanggalStokKeluar',
        'saveObatEd', 'updateStatusObatEd', 'deleteObatEd'
    ];

    async function fetchFromAppsScript(funcName, args, retries = 3) {
        // Operasi tulis: hanya 1 percobaan (tanpa retry) untuk mencegah double-save.
        const isWrite = WRITE_ACTIONS.includes(funcName);
        const maxAttempts = isWrite ? 1 : retries;
        let lastErr;
        for (const webAppUrl of WEB_APP_URLS) {
            for (let attempt = 1; attempt <= maxAttempts; attempt++) {
                try {
                    const response = await fetch(webAppUrl, {
                        method: 'POST',
                        redirect: 'follow',
                        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                        body: JSON.stringify({ action: funcName, args: args })
                    });
                    if (!response.ok) {
                        throw new Error('Network response was not ok: ' + response.status);
                    }
                    // Baca sebagai teks dulu supaya pesan error asli (HTML/CORS) bisa dilog,
                    // bukan sekadar "Unexpected token < in JSON".
                    const raw = await response.text();
                    let data;
                    try {
                        data = JSON.parse(raw);
                    } catch (parseErr) {
                        console.error(`[API ${funcName}] Respons backend bukan JSON. Kemungkinan deployment PROD memerlukan login/redirect (cek 'Who has access: Anyone'). Cuplikan respons:`, raw.slice(0, 200));
                        throw new Error('Respons backend tidak valid (bukan JSON). Cek Console untuk detail.');
                    }
                    if (data && data.success === false && data.message) {
                        throw new Error(data.message);
                    }
                    return data;
                } catch (err) {
                    console.warn(`API ${isWrite ? '(write, no-retry) ' : ''}attempt ${attempt}/${maxAttempts} (${funcName}):`, err);
                    lastErr = err;
                    if (attempt < maxAttempts) {
                        await new Promise(r => setTimeout(r, attempt * 800));
                    }
                }
            }
        }
        const host = window.location.hostname;
        if (host === 'localhost' || host === '127.0.0.1') {
            lastErr = new Error('Localhost tidak terhubung ke database riil Apps Script. Periksa WEB_APP_URLS atau deployment Web App.');
        }
        throw lastErr;
    }

    // Helper untuk Promise pembungkus google.script.run
    function runApi(funcName, ...args) {
        return new Promise((resolve, reject) => {
            if (typeof google !== 'undefined' && google.script) {
                google.script.run
                    .withSuccessHandler(resolve)
                    .withFailureHandler(reject)[funcName](...args);
            } else {
                fetchFromAppsScript(funcName, args).then(resolve).catch(reject);
            }
        });
    }