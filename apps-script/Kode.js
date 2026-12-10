// GUDANG FARMASI PUSKESMAS SEKAR - GOOGLE APPS SCRIPT BACKEND

// 1. Inisialisasi Aplikasi (doGet)
function doGet(e) {
    e = e || { parameter: {} };
    let page = e.parameter.p || 'Index';
    const validPages = ['Index', 'Index Apotek'];
    if (!validPages.includes(page)) page = 'Index';

    const template = HtmlService.createTemplateFromFile(page);

    // Dioptimalkan: ServerData dikosongkan agar server langsung merender HTML.
    // Data akan diambil secara asinkron dari sisi client dengan loading screen yang indah.
    template.serverData = "{}";

    return template.evaluate()
        .setTitle(page === 'Index' ? 'Gudang Farmasi PKM Sekar' : 'Apotek PKM Sekar')
        .setFaviconUrl('https://cdn-icons-png.flaticon.com/512/754/754877.png')
        .addMetaTag('viewport', 'width=device-width, initial-scale=1')
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

// Function to get Web App URL for redirection
function getWebAppUrl() {
    return ScriptApp.getService().getUrl();
}

// Untuk import file html lain (seperti css / javascript jika dipisah)
function include(filename) {
    return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

// 2. Setup Database (Spreadsheet)
function setupDatabase() {
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    const sheets = ['Inventori Obat', 'Permintaan Obat', 'Stok Masuk', 'Stok Keluar', 'Obat ED', 'Informasi', 'Settings', 'CustomMenus', 'Users', 'Jejaring'];
    const headers = [
        ['ID', 'Nama Obat', 'Satuan', 'Stok APBD', 'Stok JKN', 'Total Stok', 'Keterangan Obat', 'Rincian Stok', 'Kategori'],
        ['ID Permintaan', 'Tanggal', 'Unit/Jejaring', 'Detail Obat (JSON)', 'Status', 'Catatan'],
        ['ID Masuk', 'Tanggal', 'Nama Obat', 'Jumlah', 'Sumber Dana', 'Keterangan', 'Harga', 'Total', 'No. Batch', 'ED'],
        ['ID Keluar', 'Tanggal', 'Nama Obat', 'Jumlah', 'Sumber Dana', 'Unit/Tujuan', 'No. Batch', 'ED'],
        ['ID ED', 'Tanggal', 'Nama Obat', 'Satuan', 'Jumlah', 'Sumber Dana', 'No. Batch', 'ED', 'Kondisi', 'Status', 'Keterangan'],
        ['ID Info', 'Tanggal', 'Judul', 'Isi'],
        ['Kunci', 'Nilai'],
        ['ID Menu', 'Nama', 'Icon', 'Link Eksternal'],
        ['Username', 'Password', 'Nama Lengkap', 'Role', 'Akses Menu'],
        ['ID', 'Kode Desa', 'Nama Desa', 'Alamat', 'Username', 'Password', 'Tanggal Dibuat']
    ];

    sheets.forEach((sheetName, index) => {
        let sheet = ss.getSheetByName(sheetName);
        if (!sheet) {
            sheet = ss.insertSheet(sheetName);
            sheet.getRange(1, 1, 1, headers[index].length).setValues([headers[index]]).setFontWeight("bold").setBackground("#f3f4f6");
        } else {
            // Update headers if exists
            const currentHeaders = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
            if (currentHeaders.length < headers[index].length) {
                sheet.getRange(1, 1, 1, headers[index].length).setValues([headers[index]]).setFontWeight("bold").setBackground("#f3f4f6");
            }
        }

        // Seed default admin user
        if (sheetName === 'Users') {
            // Default admin access is empty string or all, here we just put 'ALL'
            sheet.appendRow(['admin', 'admin123', 'Administrator Default', 'admin', '']);
        }

        if (sheetName === 'Settings' && sheet.getLastRow() <= 1) {
            const defaultSettings = [
                ['namaKepalaPuskesmas', 'SUKIR, S.Kep, Ns,. M.M'],
                ['nipKepalaPuskesmas', '19730601 199503 1 004'],
                ['jabatanKepalaPuskesmas', 'Kepala Puskesmas'],
                ['namaPetugas', 'TEGUH BUDIONO'],
                ['nipPetugas', ''],
                ['jabatanPetugas', 'Petugas Gudang Farmasi'],
                ['namaPuskesmas', 'PUSKESMAS SEKAR'],
                ['alamatPuskesmas', 'Jl. Raya Sekar No. 01 Kec. Sekar - Bojonegoro'],
                ['dinasKesehatan', 'DINAS KESEHATAN'],
                ['pemerintahKabupaten', 'PEMERINTAH KABUPATEN BOJONEGORO']
            ];
            defaultSettings.forEach(pair => sheet.appendRow(pair));
        }
    });
    return "Setup Berhasil!";
}

// 2.5 Pharmacy Sheet Setup
function createPharmacySheets(username) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const cleanUsername = username.trim().toUpperCase();

    const pharmacySheets = [
        { name: cleanUsername + '_Inventori', headers: ['ID', 'Nama Obat', 'Satuan', 'Stok', 'Stok Minimal'] },
        { name: cleanUsername + '_Resep', headers: ['ID Resep', 'Tanggal', 'No RM', 'Nama Pasien', 'Gender', 'Wilayah', 'Items JSON'] },
        { name: cleanUsername + '_StokMasuk', headers: ['ID Masuk', 'Tanggal', 'No Bukti', 'Keterangan', 'Items JSON'] },
        { name: cleanUsername + '_Wilayah', headers: ['ID', 'Nama Wilayah'], seed: [['W-1', 'WILAYAH DALAM'], ['W-2', 'WILAYAH LUAR']] },
        { name: cleanUsername + '_Aturan', headers: ['ID', 'Teks Aturan'], seed: [['A-1', '3 X 1 SEHARI'], ['A-2', '2 X 1 SEHARI'], ['A-3', '1 X 1 SEHARI']] }
    ];

    pharmacySheets.forEach(config => {
        let sheet = ss.getSheetByName(config.name);
        if (!sheet) {
            sheet = ss.insertSheet(config.name);
            sheet.appendRow(config.headers);
            sheet.getRange(1, 1, 1, config.headers.length).setFontWeight("bold").setBackground("#f3f4f6");

            if (config.seed) {
                config.seed.forEach(row => sheet.appendRow(row));
            }
        }
    });
}

// 2.75 Jejaring Sheet Setup
function createJejaringSheets(desaName) {
    if (!desaName || typeof desaName !== 'string' || desaName.trim() === '') return;
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var cleanName = desaName.trim().toUpperCase().replace(/\s+/g, '_');

    var sheetsToCreate = [
        { name: 'JEJ_' + cleanName + '_Permintaan', headers: ['ID Permintaan', 'Tanggal', 'Detail Obat (JSON)', 'Status', 'Catatan'] },
        { name: 'JEJ_' + cleanName + '_StokOpname', headers: ['ID Opname', 'Tanggal', 'Nama Obat', 'Stok Sistem APBD', 'Stok Sistem JKN', 'Stok Nyata APBD', 'Stok Nyata JKN', 'Keterangan'] },
        { name: 'JEJ_' + cleanName + '_StokMasuk', headers: ['ID Masuk', 'No SBBK', 'Tanggal', 'Pengirim', 'Tujuan Jejaring', 'Nama Obat', 'Jumlah', 'Sumber Dana', 'No. Batch', 'ED', 'Status', 'ID Keluar'] }
    ];
    sheetsToCreate.forEach(function (c) {
        if (!ss.getSheetByName(c.name)) {
            var s = ss.insertSheet(c.name);
            s.appendRow(c.headers);
            s.getRange(1, 1, 1, c.headers.length).setFontWeight("bold").setBackground("#f3f4f6");
        }
    });

    var invName = 'JEJ_' + cleanName + '_Inventori';
    var invSheet = ss.getSheetByName(invName);
    if (!invSheet) {
        invSheet = ss.insertSheet(invName);
        invSheet.appendRow(['ID', 'Nama Obat', 'Satuan', 'Stok APBD', 'Stok JKN', 'Terakhir Opname']);
        invSheet.getRange(1, 1, 1, 6).setFontWeight("bold").setBackground("#f3f4f6");
    }

    // Isi semua obat dari admin
    var adminSheet = ss.getSheetByName('Inventori Obat');
    if (adminSheet && adminSheet.getLastRow() > 1) {
        var adminRows = adminSheet.getRange(2, 1, adminSheet.getLastRow() - 1, 3).getValues();
        var rowsToAdd = [];
        for (var r = 0; r < adminRows.length; r++) {
            var id = String(adminRows[r][0]).trim();
            var nama = String(adminRows[r][1]).trim();
            var satuan = String(adminRows[r][2]).trim();
            if (id && nama) {
                rowsToAdd.push([id, nama, satuan, 0, 0, '-']);
            }
        }
        if (rowsToAdd.length > 0) {
            invSheet.getRange(invSheet.getLastRow() + 1, 1, rowsToAdd.length, 6).setValues(rowsToAdd);
        }
    }
}

function saveJejaring(data) {
    // data: { id, kodeDesa, namaDesa, alamat, username, password }
    if (!data || !data.kodeDesa || !data.namaDesa || !data.username) {
        return { success: false, message: 'Data lengkap wajib diisi!' };
    }
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Jejaring');
    if (!sheet) return { success: false, message: 'Sheet Jejaring tidak ditemukan!' };

    const rows = sheet.getDataRange().getValues();

    if (data.id) {
        // Edit existing
        for (let i = 1; i < rows.length; i++) {
            if (String(rows[i][0]) === String(data.id)) {
                sheet.getRange(i + 1, 1, 1, 7).setValues([[
                    data.id,
                    data.kodeDesa,
                    data.namaDesa,
                    data.alamat || '',
                    data.username,
                    data.password,
                    rows[i][6] // keep original date
                ]]);
                clearDataCache();
                syncDrugsToJejaring();
                return { success: true, message: 'Jejaring berhasil diupdate!' };
            }
        }
        return { success: false, message: 'Jejaring tidak ditemukan!' };
    } else {
        // New
        const newId = 'JEJ-' + new Date().getTime();
        const today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM/yyyy');
        sheet.appendRow([newId, data.kodeDesa, data.namaDesa, data.alamat || '', data.username, data.password, today]);

        // Create jejaring sheets
        createJejaringSheets(data.namaDesa);
        SpreadsheetApp.flush();
        syncDrugsToJejaring();

        // Also create user account for this jejaring
        const userSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Users');
        if (userSheet) {
            userSheet.appendRow([data.username, data.password, data.namaDesa, 'jejaring', '']);
        }

        clearDataCache();
        return { success: true, message: 'Jejaring berhasil ditambahkan!' };
    }
}

function getJejaringList() {
    var cache = CacheService.getScriptCache();
    var cacheKey = "GF_JEJ_LIST";
    var cached = cache.get(cacheKey);
    if (cached) {
        try { return JSON.parse(cached); } catch (e) { }
    }

    const data = getSheetData('Jejaring');
    var result = data.map(j => {
        const getVal = (possibleKeys) => {
            for (let pk of possibleKeys) {
                for (let k in j) {
                    if (k.trim().toLowerCase() === pk.toLowerCase()) return j[k] || "";
                }
            }
            return "";
        };
        return {
            id: getVal(['ID', 'id']),
            kodeDesa: getVal(['Kode Desa', 'kodeDesa', 'KodeDesa', 'Kode_Desa']),
            namaDesa: getVal(['Nama Desa', 'namaDesa', 'NamaDesa', 'Nama_Desa']),
            alamat: getVal(['Alamat', 'alamat']),
            username: getVal(['Username', 'username']),
            password: getVal(['Password', 'password']),
            tanggalDibuat: getVal(['Tanggal Dibuat', 'tanggalDibuat', 'Tanggal_Dibuat'])
        };
    });

    try { cache.put(cacheKey, JSON.stringify(result), 300); } catch (e) { }
    return result;
}

function findJejaringSheetName(nameOrUser, suffix) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let cleanName = String(nameOrUser).trim().toUpperCase().replace(/\s+/g, '_');
    let sheetName = 'JEJ_' + cleanName + suffix;
    if (ss.getSheetByName(sheetName)) return sheetName;

    // Look up in Jejaring list
    const jejaringSheet = ss.getSheetByName('Jejaring');
    if (jejaringSheet && jejaringSheet.getLastRow() > 1) {
        const rows = jejaringSheet.getDataRange().getValues();
        for (let i = 1; i < rows.length; i++) {
            const username = String(rows[i][4]).trim().toUpperCase();
            const name = String(rows[i][2]).trim().toUpperCase().replace(/\s+/g, '_');
            const searchUpper = String(nameOrUser).trim().toUpperCase().replace(/\s+/g, '_');
            if (username === searchUpper || name === searchUpper) {
                sheetName = 'JEJ_' + name + suffix;
                if (ss.getSheetByName(sheetName)) return sheetName;
            }
        }
    }
    return null;
}

function getJejaringInventori(namaDesa) {
    if (!namaDesa) return [];
    var cache = CacheService.getScriptCache();
    var cleanName = String(namaDesa).trim().toUpperCase().replace(/\s+/g, '_');
    var cacheKey = "GF_JEJ_INV_" + cleanName;
    var cached = cache.get(cacheKey);
    if (cached) {
        try { return JSON.parse(cached); } catch (e) { /* fallback */ }
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheetName = findJejaringSheetName(namaDesa, '_Inventori');
    if (!sheetName) return [];
    const sheet = ss.getSheetByName(sheetName);
    if (!sheet) return [];

    const data = sheet.getDataRange().getValues();
    if (data.length <= 1) return [];
    const headers = ['ID', 'Nama Obat', 'Satuan', 'Stok APBD', 'Stok JKN', 'Terakhir Opname'];
    const tz = Session.getScriptTimeZone();
    var result = data.slice(1).map(row => {
        let obj = {};
        headers.forEach((h, i) => {
            let val = row[i];
            if (val instanceof Date) {
                val = Utilities.formatDate(val, tz, "dd/MM/yyyy");
            } else if (val === null || val === undefined) {
                val = '';
            } else {
                val = String(val);
            }
            obj[h] = val;
        });
        return obj;
    });

    try { cache.put(cacheKey, JSON.stringify(result), 300); } catch (e) { }
    return result;
}

function getAllJejaringInventori() {
    var cache = CacheService.getScriptCache();
    var cacheKey = "GF_JEJ_ALL_INV";
    var cached = cache.get(cacheKey);
    if (cached) {
        try { return JSON.parse(cached); } catch (e) { /* fallback */ }
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var allSheets = ss.getSheets();

    var jejaringList = getJejaringList();
    var desaMap = {};
    var result = {};

    jejaringList.forEach(function (j) {
        if (j && j.namaDesa) {
            var cleanName = String(j.namaDesa).trim().toUpperCase().replace(/\s+/g, '_');
            desaMap['JEJ_' + cleanName + '_Inventori'] = j.namaDesa;
            desaMap[cleanName + '_Inventori'] = j.namaDesa;
            if (j.username) {
                var cleanUser = String(j.username).trim().toUpperCase().replace(/\s+/g, '_');
                desaMap['JEJ_' + cleanUser + '_Inventori'] = j.namaDesa;
                desaMap[cleanUser + '_Inventori'] = j.namaDesa;
            }
            result[j.namaDesa] = {};
        }
    });

    allSheets.forEach(function (sheet) {
        var sheetName = sheet.getName();
        var desaName = desaMap[sheetName];
        if (!desaName) return;

        var data = sheet.getDataRange().getDisplayValues();
        if (data.length <= 1) return;

        for (var i = 1; i < data.length; i++) {
            var row = data[i];
            var namaObat = String(row[1] || '').trim().toUpperCase();
            if (namaObat) {
                var id = String(row[0] || '').trim();
                var satuan = String(row[2] || '').trim();
                var apbd = parseInt(row[3]) || 0;
                var jkn = parseInt(row[4]) || 0;
                var opnameDate = row[5] || '-';

                // If drug is already present, aggregate stock
                if (!result[desaName][namaObat]) {
                    result[desaName][namaObat] = {
                        'ID': id,
                        'Nama Obat': row[1] || '',
                        'Satuan': satuan,
                        'Stok APBD': apbd,
                        'Stok JKN': jkn,
                        'Terakhir Opname': opnameDate
                    };
                } else {
                    result[desaName][namaObat]['Stok APBD'] += apbd;
                    result[desaName][namaObat]['Stok JKN'] += jkn;
                }
            }
        }
    });

    // Finalize result format (convert map back to array)
    var finalResult = {};
    jejaringList.forEach(function (j) {
        var desaName = j.namaDesa;
        if (desaName && result[desaName]) {
            finalResult[desaName] = Object.values(result[desaName]);
        } else if (desaName) {
            finalResult[desaName] = [];
        }
    });

    try { cache.put(cacheKey, JSON.stringify(finalResult), 600); } catch (e) { }
    return finalResult;
}

function getAllJejaringOpnameStatus(targetMonth) {
    if (!targetMonth) {
        const now = new Date();
        targetMonth = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
    }

    var cache = CacheService.getScriptCache();
    var cacheKey = "GF_JEJ_OPNAME_STATUS_V5_" + targetMonth;
    var cached = cache.get(cacheKey);
    if (cached) {
        try { return JSON.parse(cached); } catch (e) { /* fallback */ }
    }

    const list = getJejaringList();
    const parts = targetMonth.split('-');
    const tYear = parseInt(parts[0]);
    const tMonth = parseInt(parts[1]);

    var ss = SpreadsheetApp.getActiveSpreadsheet();

    var result = list.map(function (j) {
        const namaDesa = j.namaDesa || '';
        const opnameSheetName = findJejaringSheetName(namaDesa, '_StokOpname') || findJejaringSheetName(j.username, '_StokOpname');
        const invSheetName = findJejaringSheetName(namaDesa, '_Inventori') || findJejaringSheetName(j.username, '_Inventori');

        var riwayat = [];
        if (opnameSheetName) {
            var sheetOp = ss.getSheetByName(opnameSheetName);
            if (sheetOp) {
                var dataOp = sheetOp.getDataRange().getDisplayValues();
                if (dataOp.length > 1) {
                    var rowsOp = dataOp.slice(1);
                    var opnameHeaders = ['ID Opname', 'Tanggal', 'Nama Obat', 'Stok Sistem APBD', 'Stok Sistem JKN', 'Stok Nyata APBD', 'Stok Nyata JKN', 'Keterangan'];
                    riwayat = rowsOp.map(function (row) {
                        var obj = {};
                        opnameHeaders.forEach(function (h, i) { obj[h] = row[i] || ''; });
                        return obj;
                    });
                }
            }
        }

        var inv = [];
        if (invSheetName) {
            var sheetInv = ss.getSheetByName(invSheetName);
            if (sheetInv) {
                var dataInv = sheetInv.getDataRange().getDisplayValues();
                if (dataInv.length > 1) {
                    var rowsInv = dataInv.slice(1);
                    var headersInv = ['ID', 'Nama Obat', 'Satuan', 'Stok APBD', 'Stok JKN', 'Terakhir Opname'];
                    inv = rowsInv.map(function (row) {
                        var obj = {};
                        headersInv.forEach(function (h, i) { obj[h] = row[i] || ''; });
                        return obj;
                    });
                }
            }
        }

        let targetMonthDateStr = '';
        let targetMonthTimestamp = 0;
        let isDoneTargetMonth = false;
        var monthItemSet = {};

        // 1. Scan riwayat opname (_StokOpname sheet) untuk bulan & tahun yang dipilih
        riwayat.forEach(function (r) {
            const dateVal = r['Tanggal'];
            if (dateVal) {
                const p = String(dateVal).trim().split('/');
                if (p.length === 3) {
                    const d = parseInt(p[0]);
                    const m = parseInt(p[1]);
                    const y = parseInt(p[2]);
                    if (y === tYear && m === tMonth) {
                        isDoneTargetMonth = true;
                        var dt = new Date(y, m - 1, d);
                        if (dt.getTime() > targetMonthTimestamp) {
                            targetMonthTimestamp = dt.getTime();
                            targetMonthDateStr = String(dateVal).trim();
                        }
                        var itemKey = String(r['Nama Obat'] || '').trim().toUpperCase();
                        if (itemKey) monthItemSet[itemKey] = true;
                    }
                }
            }
        });

        // 2. Scan inventori HANYA jika riwayat opname belum mencatat tanggal
        if (!isDoneTargetMonth) {
            inv.forEach(function (item) {
                const dateVal = item['Terakhir Opname'];
                if (dateVal) {
                    const p = String(dateVal).trim().split('/');
                    if (p.length === 3) {
                        const d = parseInt(p[0]);
                        const m = parseInt(p[1]);
                        const y = parseInt(p[2]);
                        if (y === tYear && m === tMonth) {
                            isDoneTargetMonth = true;
                            if (!targetMonthDateStr) {
                                targetMonthDateStr = String(dateVal).trim();
                            }
                        }
                    }
                }
            });
        }

        // Jumlah item obat unik yang diopname di bulan tersebut
        const itemCountInMonth = isDoneTargetMonth ? Object.keys(monthItemSet).length : 0;

        return {
            id: j.id,
            kodeDesa: j.kodeDesa,
            namaDesa: namaDesa,
            username: j.username,
            terakhirOpname: isDoneTargetMonth ? (targetMonthDateStr || '-') : '-',
            sudahOpnameBulanIni: isDoneTargetMonth,
            opnameItemCount: itemCountInMonth,
            riwayatCount: riwayat.length
        };
    });

    try { cache.put(cacheKey, JSON.stringify(result), 30); } catch (e) { }
    return result;
}

function deleteJejaring(id) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName('Jejaring');
    if (!sheet) return { success: false, message: 'Sheet Jejaring tidak ditemukan!' };

    const rows = sheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
        if (String(rows[i][0]) === String(id)) {
            const namaDesa = String(rows[i][2]).trim();
            const username = String(rows[i][4]).trim();
            const cleanName = namaDesa.toUpperCase().replace(/\s+/g, '_');

            // Delete all jejaring sheets
            const sheetNames = [
                'JEJ_' + cleanName + '_Inventori',
                'JEJ_' + cleanName + '_Permintaan',
                'JEJ_' + cleanName + '_StokMasuk',
                'JEJ_' + cleanName + '_StokOpname'
            ];
            sheetNames.forEach(function (sn) {
                var s = ss.getSheetByName(sn);
                if (s) ss.deleteSheet(s);
            });

            // Delete user account
            var userSheet = ss.getSheetByName('Users');
            if (userSheet && username) {
                var userRows = userSheet.getDataRange().getValues();
                for (var j = 1; j < userRows.length; j++) {
                    if (String(userRows[j][0]).trim() === username) {
                        userSheet.deleteRow(j + 1);
                        break;
                    }
                }
            }

            var extSheetId = String(rows[i][7] || '').trim();
            if (extSheetId) {
                try {
                    DriveApp.getFileById(extSheetId).setTrashed(true);
                } catch (e) {
                    console.error('Failed to trash external spreadsheet: ' + e.toString());
                }
            }

            // Delete row from Jejaring sheet
            sheet.deleteRow(i + 1);
            clearDataCache();
            clearJejaringCache(namaDesa);
            return { success: true, message: 'Jejaring dan seluruh datanya berhasil dihapus!' };
        }
    }
    return { success: false, message: 'Jejaring tidak ditemukan!' };
}

function getSheetData(sheetName) {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(sheetName);
    if (!sheet) return [];
    const data = sheet.getDataRange().getValues();
    if (data.length <= 1) return [];

    let headers = data[0].map(h => String(h || '').trim());
    if (sheetName === 'Stok Masuk') headers = ['ID Masuk', 'Tanggal', 'Nama Obat', 'Jumlah', 'Sumber Dana', 'Keterangan', 'Harga', 'Total', 'No. Batch', 'ED'];
    else if (sheetName === 'Stok Keluar') headers = ['ID Keluar', 'Tanggal', 'Nama Obat', 'Jumlah', 'Sumber Dana', 'Unit/Tujuan', 'No. Batch', 'ED'];
    
    const tz = Session.getScriptTimeZone();
    const rows = data.slice(1);
    return rows.map(row => {
        let obj = {};
        headers.forEach((header, i) => {
            let val = row[i];
            if (val instanceof Date) {
                val = Utilities.formatDate(val, tz, "dd/MM/yyyy");
            } else if (val === null || val === undefined) {
                val = "";
            } else {
                val = String(val);
            }
            if (header === 'ED' && val && val !== '-') {
                val = formatEDDateStr(val);
            } else if (header === 'No. Batch' && typeof val === 'string' && val.startsWith("'")) {
                val = val.substring(1);
            }
            obj[header] = val;
        });
        return obj;
    });
}

function getJejaringStokAwalForMonth(namaDesa, year, month) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const invSheetName = findJejaringSheetName(namaDesa, '_Inventori');
    if (!invSheetName) return {};

    const sheetInv = ss.getSheetByName(invSheetName);
    if (!sheetInv || sheetInv.getLastRow() <= 1) return {};

    const prefix = invSheetName.replace('_Inventori', '');
    const sheetMasuk = ss.getSheetByName(prefix + '_StokMasuk');
    const sheetOpname = ss.getSheetByName(prefix + '_StokOpname');
    const targetYear = parseInt(year) || new Date().getFullYear();
    const targetMonth = parseInt(month) || (new Date().getMonth() + 1);

    function parsePeriod(dateStr) {
        if (!dateStr) return null;
        const parts = String(dateStr).split(' ')[0].split('/');
        if (parts.length !== 3) return null;
        return { y: parseInt(parts[2], 10), m: parseInt(parts[1], 10) };
    }

    function isOnOrAfterTarget(period) {
        if (!period || !period.y || !period.m) return false;
        return period.y > targetYear || (period.y === targetYear && period.m >= targetMonth);
    }

    const invData = sheetInv.getDataRange().getDisplayValues();
    const result = {};
    invData.slice(1).forEach(row => {
        const namaObat = String(row[1] || '').trim();
        if (!namaObat) return;
        result[namaObat] = {
            'Stok APBD': parseInt(row[3]) || 0,
            'Stok JKN': parseInt(row[4]) || 0,
            'Satuan': row[2] || ''
        };
    });

    if (sheetMasuk && sheetMasuk.getLastRow() > 1) {
        const masukData = sheetMasuk.getDataRange().getDisplayValues();
        masukData.slice(1).forEach(row => {
            const period = parsePeriod(row[2]);
            if (!isOnOrAfterTarget(period)) return;

            const namaObat = String(row[5] || '').trim();
            if (!namaObat || !result[namaObat]) return;

            const qty = parseInt(row[6]) || 0;
            const sumberDana = String(row[7] || 'APBD').trim().toUpperCase();
            if (sumberDana === 'JKN') {
                result[namaObat]['Stok JKN'] = Math.max(0, result[namaObat]['Stok JKN'] - qty);
            } else {
                result[namaObat]['Stok APBD'] = Math.max(0, result[namaObat]['Stok APBD'] - qty);
            }
        });
    }

    if (sheetOpname && sheetOpname.getLastRow() > 1) {
        const opnameData = sheetOpname.getDataRange().getDisplayValues();
        opnameData.slice(1).forEach(row => {
            const period = parsePeriod(row[1]);
            if (!isOnOrAfterTarget(period)) return;

            const namaObat = String(row[2] || '').trim();
            if (!namaObat || !result[namaObat]) return;

            const sysAPBD = parseInt(row[3]) || 0;
            const sysJKN = parseInt(row[4]) || 0;
            const realAPBD = parseInt(row[5]) || 0;
            const realJKN = parseInt(row[6]) || 0;
            const diffAPBD = realAPBD - sysAPBD;
            const diffJKN = realJKN - sysJKN;

            result[namaObat]['Stok APBD'] = Math.max(0, result[namaObat]['Stok APBD'] - diffAPBD);
            result[namaObat]['Stok JKN'] = Math.max(0, result[namaObat]['Stok JKN'] - diffJKN);
        });
    }

    return result;
}

// Helper format tanggal ED (Menjaga agar angka 0 di depan tanggal/bulan tidak hilang)
function formatEDDateStr(edVal) {
    if (!edVal || edVal === '-' || edVal === 'null' || edVal === 'undefined') return '';
    
    // 1. Jika bertipe Date object (dari spreadsheet getValues())
    if (edVal instanceof Date) {
        if (isNaN(edVal.getTime())) return '';
        var dd = String(edVal.getDate()).padStart(2, '0');
        var mm = String(edVal.getMonth() + 1).padStart(2, '0');
        var yyyy = edVal.getFullYear();
        return dd + '/' + mm + '/' + yyyy;
    }

    var str = String(edVal).trim();
    if (!str || str === '-') return '';

    // 2. Format strip: YYYY-MM-DD atau DD-MM-YYYY
    if (str.indexOf('-') !== -1) {
        var clean = str.split('T')[0].split(' ')[0];
        var parts = clean.split('-');
        if (parts.length === 3) {
            var p0 = parseInt(parts[0], 10);
            var p1 = parseInt(parts[1], 10);
            var p2 = parseInt(parts[2], 10);
            if (!isNaN(p0) && !isNaN(p1) && !isNaN(p2)) {
                if (p0 > 1000) { // YYYY-MM-DD
                    return String(p2).padStart(2, '0') + '/' + String(p1).padStart(2, '0') + '/' + p0;
                } else if (p2 > 1000) { // DD-MM-YYYY
                    return String(p0).padStart(2, '0') + '/' + String(p1).padStart(2, '0') + '/' + p2;
                }
            }
        }
    }

    // 3. Format garis miring: DD/MM/YYYY atau MM/YYYY atau D/M/YYYY
    if (str.indexOf('/') !== -1) {
        var clean = str.split('T')[0].split(' ')[0];
        var parts = clean.split('/');
        if (parts.length === 3) {
            var p0 = parseInt(parts[0], 10);
            var p1 = parseInt(parts[1], 10);
            var p2 = parseInt(parts[2], 10);
            if (!isNaN(p0) && !isNaN(p1) && !isNaN(p2)) {
                if (p0 > 1000) { // YYYY/MM/DD
                    return String(p2).padStart(2, '0') + '/' + String(p1).padStart(2, '0') + '/' + p0;
                }
                var yyyy = p2 < 100 ? (2000 + p2) : p2;
                return String(p0).padStart(2, '0') + '/' + String(p1).padStart(2, '0') + '/' + yyyy;
            }
        } else if (parts.length === 2) { // MM/YYYY atau M/YYYY
            var p0 = parseInt(parts[0], 10);
            var p1 = parseInt(parts[1], 10);
            if (!isNaN(p0) && !isNaN(p1)) {
                var yyyy = p1 < 100 ? (2000 + p1) : p1;
                return '01/' + String(p0).padStart(2, '0') + '/' + yyyy;
            }
        }
    }

    // 4. Fallback Date parsing
    try {
        var d = new Date(str);
        if (!isNaN(d.getTime())) {
            var dd = String(d.getDate()).padStart(2, '0');
            var mm = String(d.getMonth() + 1).padStart(2, '0');
            var yyyy = d.getFullYear();
            return dd + '/' + mm + '/' + yyyy;
        }
    } catch (e) { }

    return str;
}

// 3. API: Inventori Obat (Public & Admin)
function getAllData(isAdmin) {
    // 1. Cek Cache
    const cache = CacheService.getScriptCache();
    const cacheKey = "GF_DATA_" + (isAdmin ? "ADMIN" : "PUBLIC");
    const cached = cache.get(cacheKey);
    if (cached) {
        try {
            return JSON.parse(cached);
        } catch (e) { /* fallback if corrupted */ }
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheetsMap = {};
    try {
        ss.getSheets().forEach(function (s) { sheetsMap[s.getName()] = s; });
    } catch (e) { }

    function fetchSheetData(sheetName) {
        const cache = CacheService.getScriptCache();
        const sheetCacheKey = "GF_SH_" + sheetName.toUpperCase().replace(/\s+/g, '_');
        const cachedSheet = cache.get(sheetCacheKey);
        if (cachedSheet) {
            try {
                return JSON.parse(cachedSheet);
            } catch (e) { }
        }

        const sheet = sheetsMap[sheetName] || ss.getSheetByName(sheetName);
        if (!sheet) return [];
        const data = sheet.getDataRange().getValues();
        if (data.length <= 1) return [];

        let headers = data[0].map(h => String(h || '').trim());
        if (sheetName === 'Stok Masuk') headers = ['ID Masuk', 'Tanggal', 'Nama Obat', 'Jumlah', 'Sumber Dana', 'Keterangan', 'Harga', 'Total', 'No. Batch', 'ED'];
        else if (sheetName === 'Stok Keluar') headers = ['ID Keluar', 'Tanggal', 'Nama Obat', 'Jumlah', 'Sumber Dana', 'Unit/Tujuan', 'No. Batch', 'ED'];
        else if (sheetName === 'Obat ED') headers = ['ID ED', 'Tanggal', 'Nama Obat', 'Satuan', 'Jumlah', 'Sumber Dana', 'No. Batch', 'ED', 'Kondisi', 'Status', 'Keterangan'];
        else if (sheetName === 'Permintaan Obat') headers = ['ID Permintaan', 'Tanggal', 'Unit/Jejaring', 'Detail Obat (JSON)', 'Status', 'Catatan'];
        else if (sheetName === 'Inventori Obat') {
            headers = ['ID', 'Nama Obat', 'Satuan', 'Stok APBD', 'Stok JKN', 'Total Stok', 'Keterangan Obat', 'Rincian Stok', 'Kategori'];
            if (data[0] && data[0].length > 9) {
                for (let i = 9; i < data[0].length; i++) {
                    headers.push(String(data[0][i] || '').trim() || ('Col_' + (i + 1)));
                }
            }
        }

        const tz = Session.getScriptTimeZone();
        const rows = data.slice(1);
        const parsedRows = rows.map(row => {
            let obj = {};
            headers.forEach((header, i) => {
                let val = row[i];
                if (val instanceof Date) {
                    val = Utilities.formatDate(val, tz, "dd/MM/yyyy");
                } else if (val === null || val === undefined) {
                    val = "";
                } else {
                    val = String(val);
                }

                // Normalisasi ED langsung ke format dd/MM/yyyy
                if (header === 'ED' && val && val !== '-') {
                    val = formatEDDateStr(val);
                } else if (header === 'No. Batch' && typeof val === 'string' && val.startsWith("'")) {
                    val = val.substring(1);
                } else if (header === 'Rincian Stok' && val && typeof val === 'string' && val.indexOf('[') !== -1) {
                    try {
                        var parsedR = JSON.parse(val);
                        if (Array.isArray(parsedR)) {
                            parsedR.forEach(function (item) {
                                if (item.ed) item.ed = formatEDDateStr(item.ed);
                                if (item.batch) item.batch = String(item.batch).trim();
                            });
                            val = JSON.stringify(parsedR);
                        }
                    } catch (e) { }
                }

                obj[header] = val;
            });
            return obj;
        });

        // Simpan cache individual per-sheet (jika ukuran JSON < 95KB)
        try {
            const jsonStr = JSON.stringify(parsedRows);
            if (jsonStr.length < 95000) {
                cache.put(sheetCacheKey, jsonStr, 300);
            }
        } catch (e) { }

        return parsedRows;
    }

    const result = {
        obatList: fetchSheetData('Inventori Obat'),
        customMenus: fetchSheetData('CustomMenus'),
        informasiList: fetchSheetData('Informasi'),
        stokKeluarList: fetchSheetData('Stok Keluar'),
        settings: getSettings(),
        permintaanList: fetchSheetData('Permintaan Obat').map(function (item) {
            var detail = item['Detail Obat (JSON)'];
            try {
                if (typeof detail === 'string') {
                    detail = detail.trim().startsWith('[') ? JSON.parse(detail) : [];
                }
            } catch (e) {
                detail = [];
            }
            if (!Array.isArray(detail)) {
                if (detail && Array.isArray(detail.items)) {
                    detail = detail.items;
                } else if (detail && typeof detail === 'object') {
                    detail = Object.keys(detail).map(function (k) { return detail[k]; }).filter(function (v) { return v && typeof v === 'object'; });
                } else {
                    detail = [];
                }
            }
            item['Detail Obat (JSON)'] = detail;
            return item;
        })
    };

    if (isAdmin) {
        result.stokMasukList = fetchSheetData('Stok Masuk');
        result.obatEdList = fetchSheetData('Obat ED');

        result.usersList = fetchSheetData('Users').map(u => ({
            username: u['Username'],
            nama: u['Nama Lengkap'],
            role: u['Role'],
            aksesMenu: u['Akses Menu']
        }));

        result.jejaringList = getJejaringList();
    }

    // 2. Simpan ke Cache keseluruhan jika muat (300 detik / 5 menit)
    try {
        const fullJson = JSON.stringify(result);
        if (fullJson.length < 95000) {
            cache.put(cacheKey, fullJson, 300);
        }
    } catch (e) { }

    return result;
}

// Fungsi untuk membersihkan cache (panggil saat ada perubahan data)
function clearDataCache(specificSheet) {
    const cache = CacheService.getScriptCache();
    const allKeys = [
        "GF_DATA_ADMIN",
        "GF_DATA_PUBLIC",
        "GF_SETTINGS",
        "GF_JEJ_LIST",
        "GF_JEJ_ALL_INV",
        "GF_SH_INVENTORI_OBAT",
        "GF_SH_STOK_MASUK",
        "GF_SH_STOK_KELUAR",
        "GF_SH_OBAT_ED",
        "GF_SH_PERMINTAAN_OBAT",
        "GF_SH_INFORMASI",
        "GF_SH_CUSTOMMENUS",
        "GF_SH_USERS",
        "GF_SH_JEJARING",
        "GF_SH_SETTINGS"
    ];

    if (specificSheet) {
        cache.remove("GF_SH_" + specificSheet.toUpperCase().replace(/\s+/g, '_'));
        cache.remove("GF_DATA_ADMIN");
        cache.remove("GF_DATA_PUBLIC");
        if (specificSheet.toUpperCase() === 'SETTINGS') cache.remove("GF_SETTINGS");
    } else {
        allKeys.forEach(function (k) { cache.remove(k); });
    }

    // Clear current & previous month opname status cache (V5 + legacy keys)
    const now = new Date();
    const currentMonth = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
    const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevMonth = prevDate.getFullYear() + '-' + String(prevDate.getMonth() + 1).padStart(2, '0');
    cache.removeAll([
        "GF_JEJ_OPNAME_STATUS_CURRENT",
        "GF_JEJ_OPNAME_STATUS_" + currentMonth,
        "GF_JEJ_OPNAME_STATUS_V5_" + currentMonth,
        "GF_JEJ_OPNAME_STATUS_V5_" + prevMonth
    ]);
}

// Fungsi helper: Kurangi stok dari Rincian Batch di Inventori Obat
function isBatchIdentical(b1, b2) {
    var s1 = String(b1 || '').trim().toUpperCase();
    var s2 = String(b2 || '').trim().toUpperCase();
    if (s1 === s2) return true;
    if (/^\d+$/.test(s1) && /^\d+$/.test(s2)) {
        return parseInt(s1, 10) === parseInt(s2, 10);
    }
    return false;
}

// Dipanggil setelah memotong stok APBD/JKN untuk memperbarui rincian per-batch
function deductFromRincianStok(sheetInventori, rowIndex, noBatch, jumlahKeluar, sumberDana, currentRawValue) {
    if (!noBatch || noBatch === '-' || noBatch === '') return;

    let rawRincian = currentRawValue;
    if (rawRincian === undefined) {
        const rincianCell = sheetInventori.getRange(rowIndex, 8); // Kolom H = Rincian Stok
        rawRincian = rincianCell.getValue();
    }
    if (!rawRincian || String(rawRincian).trim() === '') return;

    let rincianArr = [];
    try {
        rincianArr = JSON.parse(String(rawRincian).trim());
    } catch (e) {
        return; // Jika tidak bisa di-parse, skip
    }

    if (!Array.isArray(rincianArr) || rincianArr.length === 0) return;

    let sisa = parseInt(jumlahKeluar) || 0;
    let updated = false;
    const targetBatch = String(noBatch).trim().toUpperCase();
    const targetSumber = String(sumberDana || 'APBD').trim().toUpperCase();

    // Kurangi dari batch yang sesuai (cocokkan No. Batch dan Sumber Dana secara toleran zero-padding)
    rincianArr = rincianArr.map(function (r) {
        if (sisa <= 0) return r; // Sudah selesai
        const rBatch = String(r.batch || r.Batch || r.noBatch || r['No. Batch'] || '').trim().toUpperCase();
        const rSumber = String(r.sumber || r.Sumber || r.sumberDana || 'APBD').trim().toUpperCase();
        if (isBatchIdentical(rBatch, targetBatch) && rSumber === targetSumber) {
            const stokSaatIni = parseInt(r.jumlah) || 0;
            const dipotong = Math.min(sisa, stokSaatIni);
            sisa -= dipotong;
            r.jumlah = stokSaatIni - dipotong;
            updated = true;
        }
        return r;
    });

    if (!updated) return; // Batch tidak ditemukan di rincian, tidak ada yang diupdate

    // Hapus batch yang sudah habis (jumlah <= 0)
    rincianArr = rincianArr.filter(function (r) {
        return (parseInt(r.jumlah) || 0) > 0;
    });

    const newJson = JSON.stringify(rincianArr);
    sheetInventori.getRange(rowIndex, 8).setValue(newJson);
    return newJson;
}

// Fungsi helper: Tambah stok ke Rincian Batch di Inventori Obat saat stok masuk
function addToRincianStok(sheetInventori, rowIndex, noBatch, ed, jumlahMasuk, sumberDana, currentRawValue) {
    if (!noBatch || noBatch === '-' || noBatch === '') return;

    let rawRincian = currentRawValue;
    if (rawRincian === undefined) {
        const rincianCell = sheetInventori.getRange(rowIndex, 8); // Kolom H = Rincian Stok
        rawRincian = rincianCell.getValue();
    }

    let rincianArr = [];
    if (rawRincian && String(rawRincian).trim() !== '') {
        try {
            rincianArr = JSON.parse(String(rawRincian).trim());
            if (!Array.isArray(rincianArr)) rincianArr = [];
        } catch (e) {
            rincianArr = [];
        }
    }

    const jumlah = parseInt(jumlahMasuk) || 0;
    const batchStr = String(noBatch).trim();
    const batchUpper = batchStr.toUpperCase();
    const sumberStr = String(sumberDana || 'APBD').trim();
    const sumberUpper = sumberStr.toUpperCase();
    const edStr = formatEDDateStr(ed);

    // Cek apakah batch + sumber sudah ada (toleran zero-padding)
    const existing = rincianArr.find(function (r) {
        const rBatch = String(r.batch || r.Batch || r.noBatch || r['No. Batch'] || '').trim().toUpperCase();
        const rSumber = String(r.sumber || r.Sumber || r.sumberDana || 'APBD').trim().toUpperCase();
        return isBatchIdentical(rBatch, batchUpper) && rSumber === sumberUpper;
    });

    if (existing) {
        // Batch sudah ada: tambahkan ke jumlah yang sudah ada dan pertahankan batchStr asli
        existing.jumlah = (parseInt(existing.jumlah) || 0) + jumlah;
        // Update ED jika ada
        if (edStr && edStr !== '-') existing.ed = edStr;
    } else {
        // Batch baru: tambahkan entry baru
        rincianArr.push({
            batch: batchStr,
            ed: edStr,
            sumber: sumberStr,
            jumlah: jumlah
        });
    }

    const newJson = JSON.stringify(rincianArr);
    sheetInventori.getRange(rowIndex, 8).setValue(newJson);
    return newJson;
}

function getObatList() {
    return getSheetData('Inventori Obat');
}

function saveObat(data) {
    // data: { id, nama, satuan, stokAPBD, stokJKN, keterangan }
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName('Inventori Obat');

    const stokAPBD = parseInt(data.stokAPBD) || 0;
    const stokJKN = parseInt(data.stokJKN) || 0;
    const totalStok = stokAPBD + stokJKN;
    const namaObat = (data.nama || '').trim().toUpperCase();
    const satuanObat = (data.satuan || '').trim().toUpperCase();

    const kategoriVal = (data.kategori || '').trim();

    if (data.id) {
        // Edit
        const rows = sheet.getDataRange().getValues();
        for (let i = 1; i < rows.length; i++) {
            if (rows[i][0] == data.id) {
                const oldNamaObat = String(rows[i][1] || '').trim();
                const rincianJson = JSON.stringify(data.rincianStok || []);
                sheet.getRange(i + 1, 2, 1, 8).setValues([[namaObat, satuanObat, stokAPBD, stokJKN, totalStok, data.keterangan, rincianJson, kategoriVal]]);

                if (oldNamaObat && oldNamaObat.toUpperCase() !== namaObat.toUpperCase()) {
                    updateStockHistoryProductName(oldNamaObat, namaObat);
                }

                clearDataCache();
                syncDrugsToJejaring(); // Sync to all jejaring when drug updated
                return { success: true, message: 'Obat berhasil diupdate!' };
            }
        }
    } else {
        // Tambah Baru
        const newId = 'OBT-' + new Date().getTime();
        const rincianJson = JSON.stringify(data.rincianStok || []);
        sheet.appendRow([newId, namaObat, satuanObat, stokAPBD, stokJKN, totalStok, data.keterangan || '', rincianJson, kategoriVal]);
        clearDataCache();
        syncDrugsToJejaring(); // Sync to all jejaring when drug added
        return { success: true, id: newId, nama: namaObat, message: 'Obat berhasil ditambahkan!' };
    }
}

function updateStockHistoryProductName(oldName, newName) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheetsToUpdate = ['Stok Masuk', 'Stok Keluar'];
    const normalizedOldName = String(oldName || '').trim().toUpperCase();

    sheetsToUpdate.forEach(sheetName => {
        const sheet = ss.getSheetByName(sheetName);
        if (!sheet) return;

        const values = sheet.getDataRange().getValues();
        if (values.length <= 1) return;

        const updates = [];
        for (let i = 1; i < values.length; i++) {
            const rowName = String(values[i][2] || '').trim();
            if (rowName.toUpperCase() === normalizedOldName) {
                updates.push({ row: i + 1, value: newName });
            }
        }

        updates.forEach(item => {
            sheet.getRange(item.row, 3).setValue(item.value);
        });
    });
}

function deleteObat(id) {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Inventori Obat');
    const rows = sheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
        if (rows[i][0] == id) {
            sheet.deleteRow(i + 1);
            clearDataCache();
            return { success: true, message: 'Obat berhasil dihapus!' };
        }
    }
    return { success: false, message: 'Obat tidak ditemukan!' };
}

// 4. API: Stok Masuk (Admin)
function getStokMasukList() {
    return getSheetData('Stok Masuk');
}

function saveStokMasuk(paramData) {
    // paramData: array of { idObat, namaObat, jumlah, sumberDana, keterangan, tanggal }
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheetMasuk = ss.getSheetByName('Stok Masuk');
    const sheetInventori = ss.getSheetByName('Inventori Obat');

    const dataList = Array.isArray(paramData) ? paramData : [paramData];
    const rowsInventori = sheetInventori.getDataRange().getValues();

    dataList.forEach(data => {
        const newId = 'IN-' + new Date().getTime() + Math.floor(Math.random() * 1000);
        let dateStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy");
        if (data.tanggal) {
            const parts = data.tanggal.split('-');
            if (parts.length === 3) {
                dateStr = `${parts[2]}/${parts[1]}/${parts[0]}`;
            }
        }

        const edFormatted = formatEDDateStr(data.ed);
        const batchToSave = (data.noBatch && data.noBatch !== '-') ? ("'" + String(data.noBatch).trim()) : (data.noBatch || '-');

        // Simpan riwayat masuk
        sheetMasuk.appendRow([newId, dateStr, data.namaObat, data.jumlah, data.sumberDana, data.keterangan, data.harga || '', data.total || '', batchToSave, edFormatted]);

        // Update stok di inventori
        for (let i = 1; i < rowsInventori.length; i++) {
            if (String(rowsInventori[i][0]).trim() === String(data.idObat).trim()) {
                const isAPBD = data.sumberDana === 'APBD';
                const colIndex = isAPBD ? 4 : 5; // Column D (4) for APBD, E (5) for JKN

                const currentStokSource = parseInt(rowsInventori[i][colIndex - 1]) || 0;
                const newStokSource = currentStokSource + parseInt(data.jumlah);
                rowsInventori[i][colIndex - 1] = newStokSource;

                // Update Total (Column F = 6)
                const stokAPBD = parseInt(rowsInventori[i][3]) || 0;
                const stokJKN = parseInt(rowsInventori[i][4]) || 0;
                rowsInventori[i][5] = stokAPBD + stokJKN;

                // Tambahkan juga ke Rincian Stok (Batch) jika batch diisi
                if (data.noBatch && data.noBatch !== '-' && data.noBatch !== '') {
                    const newRincian = addToRincianStok(sheetInventori, i + 1, data.noBatch, edFormatted, data.jumlah, data.sumberDana, rowsInventori[i][7]);
                    if (newRincian !== undefined) {
                        rowsInventori[i][7] = newRincian;
                    }
                }

                break;
            }
        }
    });

    if (rowsInventori.length > 1) {
        sheetInventori.getRange(1, 1, rowsInventori.length, rowsInventori[0].length).setValues(rowsInventori);
    }

    SpreadsheetApp.flush();
    clearDataCache();
    return { success: true, message: 'Stok masuk berhasil dicatat!' };
}

function saveStokOpnameJejaring(namaDesa, dataList) {
    if (!namaDesa || !dataList) return { success: false, message: 'Data tidak lengkap' };
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var dateStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy");

    var invSheetName = findJejaringSheetName(namaDesa, '_Inventori');
    var opnameSheetName = findJejaringSheetName(namaDesa, '_StokOpname');
    if (!invSheetName) return { success: false, message: 'Sheet inventori tidak ditemukan' };

    var invSheet = ss.getSheetByName(invSheetName);
    var opnameSheet = opnameSheetName ? ss.getSheetByName(opnameSheetName) : null;
    if (!invSheet) return { success: false, message: 'Sheet inventori tidak ditemukan' };

    var invRows = invSheet.getDataRange().getValues();
    var updated = 0;

    dataList.forEach(function (item) {
        for (var i = 1; i < invRows.length; i++) {
            if (String(invRows[i][1]).trim().toUpperCase() === String(item.namaObat).trim().toUpperCase()) {
                var realAPBD = parseInt(item.realAPBD) || 0;
                var realJKN = parseInt(item.realJKN) || 0;

                // Update array inventori
                invRows[i][3] = realAPBD; // Kolom D = Stok APBD
                invRows[i][4] = realJKN;  // Kolom E = Stok JKN
                invRows[i][5] = dateStr;  // Kolom F = Terakhir Opname

                // Catat ke riwayat opname
                if (opnameSheet) {
                    opnameSheet.appendRow([
                        'OP-' + new Date().getTime(),
                        dateStr,
                        item.namaObat,
                        item.stokAPBD || 0,
                        item.stokJKN || 0,
                        realAPBD,
                        realJKN,
                        item.keterangan || ''
                    ]);
                }
                updated++;
                break;
            }
        }
    });

    if (invRows.length > 1) {
        invSheet.getRange(1, 1, invRows.length, invRows[0].length).setValues(invRows);
    }

    SpreadsheetApp.flush();
    clearDataCache();
    clearJejaringCache(namaDesa);
    return { success: true, message: updated + ' obat berhasil diopname' };
}

function clearJejaringCache(namaDesa) {
    if (!namaDesa) return;
    const cache = CacheService.getScriptCache();
    var cleanName = String(namaDesa).trim().toUpperCase().replace(/\s+/g, '_');
    cache.remove("GF_JEJ_INV_" + cleanName);
    cache.remove("GF_JEJ_ALL_INV");
}

function deleteStokMasuk(id) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheetMasuk = ss.getSheetByName('Stok Masuk');
    const sheetInventori = ss.getSheetByName('Inventori Obat');

    const rowsMasuk = sheetMasuk.getDataRange().getValues();
    const rowsInventori = sheetInventori.getDataRange().getValues();
    const targetIds = Array.isArray(id) ? id : [id];
    let deletedCount = 0;

    // Loop backwards to prevent index shifting issues during deletion
    for (let i = rowsMasuk.length - 1; i >= 1; i--) {
        if (targetIds.includes(rowsMasuk[i][0])) {
            const namaObat = rowsMasuk[i][2];
            const jumlahBatal = parseInt(rowsMasuk[i][3]) || 0;
            const sumberDana = rowsMasuk[i][4];

            // Potong stok inventori karena riwayat masuk dihapus
            for (let j = 1; j < rowsInventori.length; j++) {
                if (String(rowsInventori[j][1]).trim() === String(namaObat).trim()) {
                    const isAPBD = sumberDana === 'APBD';
                    const colIndex = isAPBD ? 4 : 5; // D=4, E=5

                    const currentStokSource = parseInt(rowsInventori[j][colIndex - 1]) || 0;
                    const resultStok = currentStokSource - jumlahBatal;

                    sheetInventori.getRange(j + 1, colIndex).setValue(resultStok);
                    rowsInventori[j][colIndex - 1] = resultStok;

                    // Update Total
                    const stokAPBD = parseInt(rowsInventori[j][3]) || 0;
                    const stokJKN = parseInt(rowsInventori[j][4]) || 0;
                    sheetInventori.getRange(j + 1, 6).setValue(stokAPBD + stokJKN);

                    // Kembalikan juga pengurangan di Rincian Stok (Batch) jika ada batch
                    const noBatchRow = String(rowsMasuk[i][8] || '').trim();
                    if (noBatchRow && noBatchRow !== '-') {
                        const newRincian = deductFromRincianStok(sheetInventori, j + 1, noBatchRow, jumlahBatal, sumberDana, rowsInventori[j][7]);
                        if (newRincian !== undefined) {
                            rowsInventori[j][7] = newRincian;
                        }
                    }

                    break;
                }
            }

            sheetMasuk.deleteRow(i + 1);
            deletedCount++;
        }
    }

    SpreadsheetApp.flush();
    clearDataCache();
    return { success: deletedCount > 0, message: deletedCount > 0 ? deletedCount + ' riwayat dihapus dan stok disesuaikan!' : 'Data tidak ditemukan!' };
}

function updateSingleStokMasuk(itemData) {
    if (!itemData || !itemData.idMasuk) {
        return { success: false, message: 'ID Stok Masuk tidak valid!' };
    }
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheetMasuk = ss.getSheetByName('Stok Masuk');
    const sheetInventori = ss.getSheetByName('Inventori Obat');

    const rowsMasuk = sheetMasuk.getDataRange().getValues();
    const rowsInventori = sheetInventori.getDataRange().getValues();

    let targetRowIndex = -1;
    let oldItem = null;

    for (let i = 1; i < rowsMasuk.length; i++) {
        if (String(rowsMasuk[i][0]).trim() === String(itemData.idMasuk).trim()) {
            targetRowIndex = i + 1; // 1-based index
            oldItem = {
                idMasuk: rowsMasuk[i][0],
                tanggal: rowsMasuk[i][1],
                namaObat: rowsMasuk[i][2],
                jumlah: parseInt(rowsMasuk[i][3]) || 0,
                sumberDana: String(rowsMasuk[i][4] || 'APBD').trim(),
                keterangan: rowsMasuk[i][5],
                harga: rowsMasuk[i][6],
                total: rowsMasuk[i][7],
                noBatch: String(rowsMasuk[i][8] || '').trim(),
                ed: String(rowsMasuk[i][9] || '').trim()
            };
            break;
        }
    }

    if (targetRowIndex === -1 || !oldItem) {
        return { success: false, message: 'Baris stok masuk tidak ditemukan!' };
    }

    const newJumlah = parseInt(itemData.jumlah) || 0;
    const newSumber = String(itemData.sumberDana || 'APBD').trim();
    const newBatch = String(itemData.noBatch || '').trim();
    const newEdFormatted = formatEDDateStr(itemData.ed);
    const newHarga = parseFloat(itemData.harga) || 0;
    const newTotal = (newJumlah * newHarga);

    // 1. Update Inventori Obat: Kembalikan / Kurangi stok lama & Tambahkan stok baru
    const targetNama = String(itemData.namaObat || oldItem.namaObat).trim().toUpperCase();
    for (let j = 1; j < rowsInventori.length; j++) {
        const rowNama = String(rowsInventori[j][1]).trim().toUpperCase();
        if (rowNama === targetNama) {
            // A. Kurangi stok lama dari sumber dana lama
            const oldCol = (oldItem.sumberDana === 'APBD') ? 4 : 5;
            let curOldStok = parseInt(rowsInventori[j][oldCol - 1]) || 0;
            curOldStok = Math.max(0, curOldStok - oldItem.jumlah);
            rowsInventori[j][oldCol - 1] = curOldStok;

            // Kurangi dari Rincian Stok (Batch) jika batch lama ada
            if (oldItem.noBatch && oldItem.noBatch !== '-') {
                const updatedRincian = deductFromRincianStok(sheetInventori, j + 1, oldItem.noBatch, oldItem.jumlah, oldItem.sumberDana, rowsInventori[j][7]);
                if (updatedRincian !== undefined) {
                    rowsInventori[j][7] = updatedRincian;
                }
            }

            // B. Tambahkan stok baru ke sumber dana baru
            const newCol = (newSumber === 'APBD') ? 4 : 5;
            let curNewStok = parseInt(rowsInventori[j][newCol - 1]) || 0;
            curNewStok += newJumlah;
            rowsInventori[j][newCol - 1] = curNewStok;

            // Tambahkan ke Rincian Stok (Batch) jika batch baru ada
            if (newBatch && newBatch !== '-') {
                const addedRincian = addToRincianStok(sheetInventori, j + 1, newBatch, newEdFormatted, newJumlah, newSumber, rowsInventori[j][7]);
                if (addedRincian !== undefined) {
                    rowsInventori[j][7] = addedRincian;
                }
            }

            // C. Hitung Total Stok (Column F = 6)
            const apbdStok = parseInt(rowsInventori[j][3]) || 0;
            const jknStok = parseInt(rowsInventori[j][4]) || 0;
            rowsInventori[j][5] = apbdStok + jknStok;

            // D. Tulis kembali row inventori ke Sheet
            sheetInventori.getRange(j + 1, 1, 1, rowsInventori[j].length).setValues([rowsInventori[j]]);
            break;
        }
    }

    // 2. Format Tanggal
    let dateStr = oldItem.tanggal;
    if (itemData.tanggal) {
        if (itemData.tanggal.includes('-')) {
            const parts = itemData.tanggal.split('-');
            if (parts.length === 3) {
                dateStr = `${parts[2]}/${parts[1]}/${parts[0]}`;
            }
        } else {
            dateStr = itemData.tanggal;
        }
    }

    // 3. Update Baris di Sheet Stok Masuk
    const batchToSave = (newBatch && newBatch !== '-') ? ("'" + String(newBatch).trim()) : (newBatch || '-');
    sheetMasuk.getRange(targetRowIndex, 1, 1, 10).setValues([[
        oldItem.idMasuk,
        dateStr,
        itemData.namaObat || oldItem.namaObat,
        newJumlah,
        newSumber,
        itemData.keterangan !== undefined ? itemData.keterangan : oldItem.keterangan,
        itemData.harga !== undefined ? itemData.harga : oldItem.harga,
        newTotal,
        batchToSave,
        newEdFormatted || '-'
    ]]);

    SpreadsheetApp.flush();
    clearDataCache();
    return { success: true, message: 'Item stok masuk berhasil diperbarui!' };
}

function updateStokMasuk(payloadObj) {
    // payloadObj: { oldIds: [], oldItems: [], newPayload: [] }
    const { oldIds, oldItems, newPayload } = payloadObj;
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheetMasuk = ss.getSheetByName('Stok Masuk');
    const sheetInventori = ss.getSheetByName('Inventori Obat');

    // 1. Hapus data lama dari riwayat & Kurangi Stoknya
    const rowsMasuk = sheetMasuk.getDataRange().getValues();
    const rowsInventori = sheetInventori.getDataRange().getValues();
    const targetIds = Array.isArray(oldIds) ? oldIds : [oldIds];

    for (let i = rowsMasuk.length - 1; i >= 1; i--) {
        if (targetIds.includes(rowsMasuk[i][0])) {
            const namaObat = rowsMasuk[i][2];
            const jumlahBatal = parseInt(rowsMasuk[i][3]) || 0;
            const sumberDana = rowsMasuk[i][4];

            // Kurangi stok di inventori untuk setiap item yang dihapus/batal
            for (let j = 1; j < rowsInventori.length; j++) {
                if (String(rowsInventori[j][1]).trim() === String(namaObat).trim()) {
                    const isAPBD = sumberDana === 'APBD';
                    const colIndex = isAPBD ? 4 : 5; // D=4, E=5

                    const currentStokSource = parseInt(rowsInventori[j][colIndex - 1]) || 0;
                    const resultStok = currentStokSource - jumlahBatal;

                    sheetInventori.getRange(j + 1, colIndex).setValue(resultStok);
                    rowsInventori[j][colIndex - 1] = resultStok;

                    // Update Total
                    const stokAPBD = parseInt(rowsInventori[j][3]) || 0;
                    const stokJKN = parseInt(rowsInventori[j][4]) || 0;
                    sheetInventori.getRange(j + 1, 6).setValue(stokAPBD + stokJKN);

                    // Kembalikan juga pengurangan di Rincian Stok (Batch) jika ada batch
                    const noBatchRow = String(rowsMasuk[i][8] || '').trim();
                    if (noBatchRow && noBatchRow !== '-') {
                        deductFromRincianStok(sheetInventori, j + 1, noBatchRow, jumlahBatal, sumberDana);
                    }
                    break;
                }
            }

            sheetMasuk.deleteRow(i + 1);
        }
    }

    SpreadsheetApp.flush();

    // 3. Simpan data baru dengan memanggil saveStokMasuk lagi
    return saveStokMasuk(newPayload);
}

// 4.5 API: Stok Keluar (Admin)
function getStokKeluarList() {
    return getSheetData('Stok Keluar');
}

function reverseJejaringStock(idKeluarArray) {
    if (!idKeluarArray || idKeluarArray.length === 0) return;
    const targetIds = Array.isArray(idKeluarArray) ? idKeluarArray : [idKeluarArray];
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    // Cari semua sheet Jejaring StokMasuk
    const jejaringList = getJejaringList();

    jejaringList.forEach(j => {
        const cleanName = normalizeJejaringName(j.namaDesa);
        const sheetMasuk = ss.getSheetByName('JEJ_' + cleanName + '_StokMasuk');
        const sheetInv = ss.getSheetByName('JEJ_' + cleanName + '_Inventori');

        if (!sheetMasuk || !sheetInv) return;

        const rowsMasuk = sheetMasuk.getDataRange().getValues();
        const invRows = sheetInv.getDataRange().getValues();

        // Looping mundur karena kita akan delete row
        for (let i = rowsMasuk.length - 1; i >= 1; i--) {
            const idKeluar = String(rowsMasuk[i][11] || '').trim(); // Kolom L = ID Keluar
            if (targetIds.includes(idKeluar)) {
                const namaObat = String(rowsMasuk[i][5] || '').trim().toUpperCase(); // Kolom F = Nama Obat
                const jumlah = parseInt(rowsMasuk[i][6]) || 0; // Kolom G = Jumlah
                const sumberDana = String(rowsMasuk[i][7] || '').trim().toUpperCase(); // Kolom H = Sumber Dana

                // Potong stok inventori jejaring
                const colIndex = sumberDana === 'JKN' ? 5 : 4;
                for (let k = 1; k < invRows.length; k++) {
                    if (String(invRows[k][1] || '').trim().toUpperCase() === namaObat) {
                        const current = parseInt(invRows[k][colIndex - 1]) || 0;
                        const result = Math.max(0, current - jumlah);
                        sheetInv.getRange(k + 1, colIndex).setValue(result);
                        invRows[k][colIndex - 1] = result;
                        break;
                    }
                }

                // Hapus riwayat masuk
                sheetMasuk.deleteRow(i + 1);
            }
        }
    });
}

function deleteStokKeluar(id) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheetKeluar = ss.getSheetByName('Stok Keluar');
    const sheetInventori = ss.getSheetByName('Inventori Obat');

    const rowsKeluar = sheetKeluar.getDataRange().getValues();
    const rowsInventori = sheetInventori.getDataRange().getValues();
    const targetIds = Array.isArray(id) ? id.map(String) : [String(id)];
    let deletedCount = 0;

    // Reverse jejaring stock first
    reverseJejaringStock(targetIds);

    // Build map of inventori rows
    const invMap = {};
    for (let j = 1; j < rowsInventori.length; j++) {
        const idObat = String(rowsInventori[j][0] || '').trim();
        const namaObat = String(rowsInventori[j][1] || '').trim().toUpperCase();
        if (idObat) invMap['ID_' + idObat] = j;
        if (namaObat) invMap['NAME_' + namaObat] = j;
    }

    for (let i = rowsKeluar.length - 1; i >= 1; i--) {
        const rowId = String(rowsKeluar[i][0] || '').trim();
        if (targetIds.includes(rowId)) {
            const namaObat = String(rowsKeluar[i][2] || '').trim();
            const namaObatUpper = namaObat.toUpperCase();
            const jumlahBatal = parseInt(rowsKeluar[i][3]) || 0;
            const sumberDana = String(rowsKeluar[i][4] || 'APBD').trim().toUpperCase();

            const j = invMap['NAME_' + namaObatUpper];
            if (j !== undefined) {
                const isAPBD = sumberDana === 'APBD';
                const colIndex = isAPBD ? 4 : 5; // D=4, E=5

                const currentStokSource = parseInt(rowsInventori[j][colIndex - 1]) || 0;
                const resultStok = currentStokSource + jumlahBatal;

                rowsInventori[j][colIndex - 1] = resultStok;

                // Update Total
                const stokAPBD = parseInt(rowsInventori[j][3]) || 0;
                const stokJKN = parseInt(rowsInventori[j][4]) || 0;
                rowsInventori[j][5] = stokAPBD + stokJKN;

                // Kembalikan juga ke Rincian Stok (Batch) jika ada batch
                const noBatchRow = String(rowsKeluar[i][6] || '').trim();
                const edRow = String(rowsKeluar[i][7] || '').trim();
                if (noBatchRow && noBatchRow !== '-') {
                    const newRincian = addToRincianStok(sheetInventori, j + 1, noBatchRow, edRow, jumlahBatal, sumberDana, rowsInventori[j][7]);
                    if (newRincian !== undefined) {
                        rowsInventori[j][7] = newRincian;
                    }
                }
            }

            sheetKeluar.deleteRow(i + 1);
            deletedCount++;
        }
    }

    if (rowsInventori.length > 1) {
        sheetInventori.getRange(1, 1, rowsInventori.length, rowsInventori[0].length).setValues(rowsInventori);
    }

    SpreadsheetApp.flush();
    clearDataCache();
    return { success: deletedCount > 0, message: deletedCount > 0 ? deletedCount + ' riwayat dihapus dan stok dikembalikan!' : 'Data tidak ditemukan!' };
}

function saveStokKeluar(paramData) {
    // paramData: array of { idObat, namaObat, jumlah, sumberDana, unitTujuan, tanggal, noBatch, ed }
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheetKeluar = ss.getSheetByName('Stok Keluar');
    const sheetInventori = ss.getSheetByName('Inventori Obat');

    const dataList = Array.isArray(paramData) ? paramData : [paramData];
    const rowsInventori = sheetInventori.getDataRange().getValues();

    // Map inventori
    const invMap = {};
    for (let i = 1; i < rowsInventori.length; i++) {
        const id = String(rowsInventori[i][0] || '').trim();
        const nama = String(rowsInventori[i][1] || '').trim().toUpperCase();
        if (id) invMap['ID_' + id] = i;
        if (nama) invMap['NAME_' + nama] = i;
    }

    dataList.forEach(data => {
        const jumlahKeluar = parseInt(data.jumlah) || 0;
        if (jumlahKeluar <= 0) return;

        const namaObatClean = String(data.namaObat || '').trim().toUpperCase();
        let invRowIdx = data.idObat ? invMap['ID_' + String(data.idObat).trim()] : undefined;
        if (invRowIdx === undefined && namaObatClean) {
            invRowIdx = invMap['NAME_' + namaObatClean];
        }

        const newId = 'OUT-' + new Date().getTime() + Math.floor(Math.random() * 1000);
        let dateStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy");
        if (data.tanggal) {
            const parts = data.tanggal.split('-');
            if (parts.length === 3) {
                dateStr = `${parts[2]}/${parts[1]}/${parts[0]}`;
            }
        }

        const edFormatted = formatEDDateStr(data.ed);
        const resolvedNamaObat = invRowIdx !== undefined ? String(rowsInventori[invRowIdx][1]).trim().toUpperCase() : (namaObatClean || 'OBAT');
        const resolvedIdObat = invRowIdx !== undefined ? String(rowsInventori[invRowIdx][0]).trim() : (data.idObat || ('OBT-' + new Date().getTime()));

        data.idObat = resolvedIdObat;
        data.namaObat = resolvedNamaObat;
        data.idKeluar = newId;
        data.dateStr = dateStr;

        const batchToSave = (data.noBatch && data.noBatch !== '-') ? ("'" + String(data.noBatch).trim()) : (data.noBatch || '-');

        // Catat ke riwayat keluar
        sheetKeluar.appendRow([newId, dateStr, resolvedNamaObat, jumlahKeluar, data.sumberDana, data.unitTujuan, batchToSave, edFormatted]);

        // Potong stok di inventori
        if (invRowIdx !== undefined) {
            const isAPBD = data.sumberDana === 'APBD';
            const colIndex = isAPBD ? 4 : 5;

            const currentStok = parseInt(rowsInventori[invRowIdx][colIndex - 1]) || 0;
            const resultStok = Math.max(0, currentStok - jumlahKeluar);
            rowsInventori[invRowIdx][colIndex - 1] = resultStok;

            // Update Total (Column F = 6)
            const stokAPBD = parseInt(rowsInventori[invRowIdx][3]) || 0;
            const stokJKN = parseInt(rowsInventori[invRowIdx][4]) || 0;
            rowsInventori[invRowIdx][5] = stokAPBD + stokJKN;

            // Kurangi juga dari Rincian Stok (Batch) jika batch dipilih
            if (data.noBatch && data.noBatch !== '-' && data.noBatch !== '') {
                const newRincian = deductFromRincianStok(sheetInventori, invRowIdx + 1, data.noBatch, jumlahKeluar, data.sumberDana, rowsInventori[invRowIdx][7]);
                if (newRincian !== undefined) {
                    rowsInventori[invRowIdx][7] = newRincian;
                }
            }
        }
    });

    if (rowsInventori.length > 1) {
        sheetInventori.getRange(1, 1, rowsInventori.length, rowsInventori[0].length).setValues(rowsInventori);
    }

    try {
        // Otomatis Sinkronisasi ke Apotek jika tujuan adalah User Apotek
        syncStockToPharmacy(dataList);
    } catch (e) {
        console.warn('Sync pharmacy warning:', e);
    }

    try {
        // Otomatis Sinkronisasi ke Jejaring jika tujuan adalah Jejaring (local sheets)
        syncStockToJejaring(dataList);
    } catch (e) {
        console.warn('Sync jejaring warning:', e);
    }

    SpreadsheetApp.flush();
    clearDataCache();

    try {
        syncDrugsToJejaring(); // Sync to all jejaring
    } catch (e) {
        console.warn('Sync drugs warning:', e);
    }

    return { success: true, message: 'Stok keluar berhasil dicatat!' };
}

// =========================================================
// 5.5 API: Catatan Obat ED / Rusak (Keluar dari Inventori, Terpisah dari SBBK)
// =========================================================
function getOrCreateObatEdSheet(ss) {
    ss = ss || SpreadsheetApp.getActiveSpreadsheet();
    const headers = ['ID ED', 'Tanggal', 'Nama Obat', 'Satuan', 'Jumlah', 'Sumber Dana', 'No. Batch', 'ED', 'Kondisi', 'Status', 'Keterangan'];
    let sheet = ss.getSheetByName('Obat ED');
    if (!sheet) {
        sheet = ss.insertSheet('Obat ED');
        sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight("bold").setBackground("#fee2e2");
    } else if (sheet.getLastRow() === 0) {
        sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight("bold").setBackground("#fee2e2");
    }
    return sheet;
}

function getObatEdList() {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = getOrCreateObatEdSheet(ss);
    const data = sheet.getDataRange().getValues();
    if (data.length <= 1) return [];

    const headers = ['ID ED', 'Tanggal', 'Nama Obat', 'Satuan', 'Jumlah', 'Sumber Dana', 'No. Batch', 'ED', 'Kondisi', 'Status', 'Keterangan'];
    const tz = Session.getScriptTimeZone();
    return data.slice(1).map(function (row) {
        let obj = {};
        headers.forEach(function (header, i) {
            let val = row[i];
            if (val instanceof Date) {
                val = Utilities.formatDate(val, tz, "dd/MM/yyyy");
            } else if (val === null || val === undefined) {
                val = "";
            } else {
                val = String(val);
            }
            if (header === 'ED' && val && val !== '-') {
                val = formatEDDateStr(val);
            } else if (header === 'No. Batch' && typeof val === 'string' && val.startsWith("'")) {
                val = val.substring(1);
            }
            obj[header] = val;
        });
        return obj;
    });
}

function saveObatEd(paramData) {
    // paramData: array of { idObat, namaObat, satuan, jumlah, sumberDana, noBatch, ed, kondisi, status, keterangan, tanggal }
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheetEd = getOrCreateObatEdSheet(ss);
    const sheetInventori = ss.getSheetByName('Inventori Obat');
    if (!sheetInventori) return { success: false, message: 'Sheet Inventori Obat tidak ditemukan.' };

    const dataList = Array.isArray(paramData) ? paramData : [paramData];
    const rowsInventori = sheetInventori.getDataRange().getValues();

    const invMap = {};
    for (let i = 1; i < rowsInventori.length; i++) {
        const id = String(rowsInventori[i][0] || '').trim();
        const nama = String(rowsInventori[i][1] || '').trim().toUpperCase();
        if (id) invMap['ID_' + id] = i;
        if (nama) invMap['NAME_' + nama] = i;
    }

    let savedCount = 0;
    const rowsToAppend = [];

    dataList.forEach(function (data) {
        const jumlahKeluar = parseInt(data.jumlah) || 0;
        if (jumlahKeluar <= 0) return;

        const namaObatClean = String(data.namaObat || '').trim().toUpperCase();
        let invRowIdx = data.idObat ? invMap['ID_' + String(data.idObat).trim()] : undefined;
        if (invRowIdx === undefined && namaObatClean) {
            invRowIdx = invMap['NAME_' + namaObatClean];
        }

        const newId = 'ED-' + new Date().getTime() + Math.floor(Math.random() * 1000);
        let dateStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy");
        if (data.tanggal) {
            const parts = String(data.tanggal).split('-');
            if (parts.length === 3) {
                dateStr = parts[2] + '/' + parts[1] + '/' + parts[0];
            }
        }

        const resolvedNamaObat = invRowIdx !== undefined ? String(rowsInventori[invRowIdx][1]).trim().toUpperCase() : (namaObatClean || 'OBAT');
        const resolvedSatuan = invRowIdx !== undefined ? String(rowsInventori[invRowIdx][2] || '').trim() : String(data.satuan || '').trim();
        const sumberDana = String(data.sumberDana || 'APBD').trim().toUpperCase() === 'JKN' ? 'JKN' : 'APBD';
        const batchClean = String(data.noBatch || '').trim();
        const batchToSave = (batchClean && batchClean !== '-') ? ("'" + batchClean) : '-';
        const edFormatted = data.ed ? formatEDDateStr(data.ed) : '-';
        const kondisi = String(data.kondisi || 'ED').trim() || 'ED';
        const status = String(data.status || 'Karantina').trim() || 'Karantina';
        const keterangan = String(data.keterangan || '').trim();

        rowsToAppend.push([newId, dateStr, resolvedNamaObat, resolvedSatuan, jumlahKeluar, sumberDana, batchToSave, edFormatted, kondisi, status, keterangan]);

        // Potong stok langsung di Inventori Obat (APBD/JKN, Total, dan Rincian Batch)
        if (invRowIdx !== undefined) {
            const isAPBD = sumberDana === 'APBD';
            const colIndex = isAPBD ? 4 : 5;
            const currentStok = parseInt(rowsInventori[invRowIdx][colIndex - 1]) || 0;
            rowsInventori[invRowIdx][colIndex - 1] = Math.max(0, currentStok - jumlahKeluar);

            const stokAPBD = parseInt(rowsInventori[invRowIdx][3]) || 0;
            const stokJKN = parseInt(rowsInventori[invRowIdx][4]) || 0;
            rowsInventori[invRowIdx][5] = stokAPBD + stokJKN;

            if (batchClean && batchClean !== '-') {
                const newRincian = deductFromRincianStok(sheetInventori, invRowIdx + 1, batchClean, jumlahKeluar, sumberDana, rowsInventori[invRowIdx][7]);
                if (newRincian !== undefined) {
                    rowsInventori[invRowIdx][7] = newRincian;
                }
            }
        }
        savedCount++;
    });

    if (savedCount === 0) {
        return { success: false, message: 'Tidak ada item obat ED yang valid untuk disimpan.' };
    }

    if (rowsToAppend.length > 0) {
        sheetEd.getRange(sheetEd.getLastRow() + 1, 1, rowsToAppend.length, rowsToAppend[0].length).setValues(rowsToAppend);
    }

    if (rowsInventori.length > 1) {
        sheetInventori.getRange(1, 1, rowsInventori.length, rowsInventori[0].length).setValues(rowsInventori);
    }

    SpreadsheetApp.flush();
    clearDataCache();
    return { success: true, message: savedCount + ' item obat ED berhasil dicatat dan dikeluarkan dari inventori!' };
}

function updateStatusObatEd(id, newStatus, newKeterangan) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheetEd = ss.getSheetByName('Obat ED');
    if (!sheetEd) return { success: false, message: 'Sheet Obat ED tidak ditemukan.' };

    const targetIds = Array.isArray(id) ? id.map(String) : [String(id)];
    const rows = sheetEd.getDataRange().getValues();
    let updatedCount = 0;

    for (let i = 1; i < rows.length; i++) {
        const rowId = String(rows[i][0] || '').trim();
        if (targetIds.includes(rowId)) {
            if (newStatus) rows[i][9] = String(newStatus).trim(); // Kolom J = Status
            if (newKeterangan !== undefined && newKeterangan !== null) {
                rows[i][10] = String(newKeterangan).trim(); // Kolom K = Keterangan
            }
            updatedCount++;
        }
    }

    if (updatedCount > 0) {
        sheetEd.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
        SpreadsheetApp.flush();
        clearDataCache();
    }

    return {
        success: updatedCount > 0,
        message: updatedCount > 0 ? ('Status ' + updatedCount + ' catatan obat ED berhasil diperbarui!') : 'Data obat ED tidak ditemukan!'
    };
}

function deleteObatEd(id) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheetEd = ss.getSheetByName('Obat ED');
    const sheetInventori = ss.getSheetByName('Inventori Obat');
    if (!sheetEd || !sheetInventori) return { success: false, message: 'Sheet Obat ED / Inventori tidak ditemukan.' };

    const rowsEd = sheetEd.getDataRange().getValues();
    const rowsInventori = sheetInventori.getDataRange().getValues();
    const targetIds = Array.isArray(id) ? id.map(String) : [String(id)];
    let deletedCount = 0;

    const invMap = {};
    for (let j = 1; j < rowsInventori.length; j++) {
        const namaObat = String(rowsInventori[j][1] || '').trim().toUpperCase();
        if (namaObat) invMap['NAME_' + namaObat] = j;
    }

    for (let i = rowsEd.length - 1; i >= 1; i--) {
        const rowId = String(rowsEd[i][0] || '').trim();
        if (targetIds.includes(rowId)) {
            const namaObatUpper = String(rowsEd[i][2] || '').trim().toUpperCase();
            const jumlahBatal = parseInt(rowsEd[i][4]) || 0;
            const sumberDana = String(rowsEd[i][5] || 'APBD').trim().toUpperCase();
            let noBatchRow = String(rowsEd[i][6] || '').trim();
            if (noBatchRow.startsWith("'")) noBatchRow = noBatchRow.substring(1);
            const edRow = String(rowsEd[i][7] || '').trim();

            const j = invMap['NAME_' + namaObatUpper];
            if (j !== undefined && jumlahBatal > 0) {
                const isAPBD = sumberDana === 'APBD';
                const colIndex = isAPBD ? 4 : 5;
                const currentStokSource = parseInt(rowsInventori[j][colIndex - 1]) || 0;
                rowsInventori[j][colIndex - 1] = currentStokSource + jumlahBatal;

                const stokAPBD = parseInt(rowsInventori[j][3]) || 0;
                const stokJKN = parseInt(rowsInventori[j][4]) || 0;
                rowsInventori[j][5] = stokAPBD + stokJKN;

                if (noBatchRow && noBatchRow !== '-') {
                    const newRincian = addToRincianStok(sheetInventori, j + 1, noBatchRow, edRow, jumlahBatal, sumberDana, rowsInventori[j][7]);
                    if (newRincian !== undefined) {
                        rowsInventori[j][7] = newRincian;
                    }
                }
            }

            sheetEd.deleteRow(i + 1);
            deletedCount++;
        }
    }

    if (rowsInventori.length > 1) {
        sheetInventori.getRange(1, 1, rowsInventori.length, rowsInventori[0].length).setValues(rowsInventori);
    }

    SpreadsheetApp.flush();
    clearDataCache();
    return {
        success: deletedCount > 0,
        message: deletedCount > 0 ? (deletedCount + ' catatan obat ED dihapus dan stok dikembalikan ke inventori!') : 'Data tidak ditemukan!'
    };
}

function generateSBBKNumber() {
    const now = new Date();
    const ym = Utilities.formatDate(now, Session.getScriptTimeZone(), "yyyyMM");
    return 'SBBK/' + ym + '/' + now.getTime();
}

function normalizeJejaringName(value) {
    return String(value || '').trim().toUpperCase().replace(/\s+/g, '_');
}

function syncStockToJejaring(items) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const jejaringList = getJejaringList();
    const jejaringMap = {};

    // Normalization helper for loose matching
    const cleanStr = function (str) {
        return String(str || '')
            .trim()
            .toUpperCase()
            .replace(/^DESA\s+/, '')
            .replace(/^JEJ_/, '')
            .replace(/_/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    };

    jejaringList.forEach(j => {
        const realName = j.namaDesa;
        if (!realName) return;

        const nama = String(j.namaDesa).trim().toUpperCase();
        const user = String(j.username || '').trim().toUpperCase();
        const kode = String(j.kodeDesa || '').trim().toUpperCase();

        // 1. Direct match mappings (highest priority)
        jejaringMap[nama] = realName;
        if (user) jejaringMap[user] = realName;
        if (kode) jejaringMap[kode] = realName;

        // 2. Loose match mappings (lower priority)
        const normNama = cleanStr(j.namaDesa);
        const normUser = cleanStr(j.username);
        const normKode = cleanStr(j.kodeDesa);

        if (normNama && !jejaringMap[normNama]) jejaringMap[normNama] = realName;
        if (normUser && !jejaringMap[normUser]) jejaringMap[normUser] = realName;
        if (normKode && !jejaringMap[normKode]) jejaringMap[normKode] = realName;
    });

    const groupedByDest = {};
    let usersCache = null; // Dibaca sekali saja (lazy), bukan per-item, untuk menghindari timeout
    (Array.isArray(items) ? items : [items]).forEach(item => {
        const rawDest = String(item.unitTujuan || item['Unit/Tujuan'] || '').trim();
        const destUpper = rawDest.toUpperCase();
        const destClean = cleanStr(rawDest);

        // Try direct match first, then fallback to normalized/loose match, then check if any key is contained
        let namaDesa = jejaringMap[destUpper] || jejaringMap[destClean];
        if (!namaDesa) {
            // Substring search
            const keys = Object.keys(jejaringMap);
            for (let k = 0; k < keys.length; k++) {
                const key = keys[k];
                if (key.length > 2 && (destClean.indexOf(key) !== -1 || key.indexOf(destClean) !== -1)) {
                    namaDesa = jejaringMap[key];
                    break;
                }
            }
        }

        // Try matching Nama Lengkap in Users sheet to resolve user's username if still not found
        if (!namaDesa) {
            if (usersCache === null) usersCache = getSheetData('Users');
            const matchedUser = usersCache.find(u => String(u['Nama Lengkap'] || '').trim().toUpperCase() === destUpper);
            if (matchedUser) {
                const username = String(matchedUser['Username'] || '').trim().toUpperCase();
                namaDesa = jejaringMap[username];
            }
        }

        if (namaDesa) {
            const cleanName = normalizeJejaringName(namaDesa);
            if (!groupedByDest[cleanName]) groupedByDest[cleanName] = { namaDesa: namaDesa, items: [] };
            groupedByDest[cleanName].items.push(item);
        }
    });

    Object.keys(groupedByDest).forEach(cleanName => {
        const group = groupedByDest[cleanName];
        createJejaringSheets(group.namaDesa);
        const sheetMasuk = ss.getSheetByName('JEJ_' + cleanName + '_StokMasuk');
        const sheetInv = ss.getSheetByName('JEJ_' + cleanName + '_Inventori');
        if (!sheetInv) return;

        const dateStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy");
        const noSbbk = generateSBBKNumber();
        const invRows = sheetInv.getDataRange().getValues();

        group.items.forEach(item => {
            const jumlah = parseInt(item.jumlah || item.Jumlah) || 0;
            if (jumlah <= 0) return;
            const namaObat = String(item.namaObat || item['Nama Obat'] || '').trim().toUpperCase();
            const sumberDana = String(item.sumberDana || item['Sumber Dana'] || 'APBD').trim().toUpperCase();
            const colIndex = sumberDana === 'JKN' ? 5 : 4; // D = APBD, E = JKN
            const idObat = item.idObat || item.ID || ('OBT-' + new Date().getTime());
            const satuan = item.satuan || item.Satuan || '-';
            const idKeluar = item.idKeluar || item['ID Keluar'] || '';

            // Gunakan tanggal persis dari Stok Keluar (bukan real-time)
            let itemDateStr = item.dateStr || item.tanggal || item['Tanggal'] || '';
            if (itemDateStr && itemDateStr.indexOf('-') !== -1) {
                const parts = itemDateStr.split(' ')[0].split('-');
                if (parts.length === 3) {
                    itemDateStr = `${parts[2]}/${parts[1]}/${parts[0]}`;
                }
            }
            if (!itemDateStr) {
                itemDateStr = dateStr;
            }

            let found = false;
            for (let i = 1; i < invRows.length; i++) {
                const rowName = String(invRows[i][1] || '').trim().toUpperCase();
                const rowId = String(invRows[i][0] || '').trim();
                if (rowName === namaObat || (idObat && rowId === String(idObat))) {
                    const currentStock = parseInt(invRows[i][colIndex - 1]) || 0;
                    const nextStock = currentStock + jumlah;
                    sheetInv.getRange(i + 1, colIndex).setValue(nextStock);
                    invRows[i][colIndex - 1] = nextStock;
                    found = true;
                    break;
                }
            }

            if (!found) {
                const stokAPBD = sumberDana === 'JKN' ? 0 : jumlah;
                const stokJKN = sumberDana === 'JKN' ? jumlah : 0;
                sheetInv.appendRow([idObat, namaObat, satuan, stokAPBD, stokJKN, '-']);
            }

            if (sheetMasuk) {
                const idMasuk = 'JMASUK-' + new Date().getTime() + Math.floor(Math.random() * 1000);
                sheetMasuk.appendRow([
                    idMasuk,
                    noSbbk,
                    itemDateStr,
                    'GUDANG FARMASI PUSKESMAS SEKAR',
                    group.namaDesa,
                    namaObat,
                    jumlah,
                    sumberDana,
                    item.noBatch || item['No. Batch'] || '',
                    item.ed || item.ED || '',
                    'Diterima',
                    idKeluar
                ]);
            }
        });
        clearJejaringCache(group.namaDesa);
    });
}

function syncDrugsToJejaring() {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    SpreadsheetApp.flush();

    // Read admin drugs (columns: ID, Nama Obat, Satuan)
    var adminSheet = ss.getSheetByName('Inventori Obat');
    if (!adminSheet || adminSheet.getLastRow() <= 1) return { success: false, message: 'Tidak ada obat di admin' };
    var adminRows = adminSheet.getRange(2, 1, adminSheet.getLastRow() - 1, 3).getValues();

    // Read jejaring list
    var jejaringSheet = ss.getSheetByName('Jejaring');
    if (!jejaringSheet || jejaringSheet.getLastRow() <= 1) return { success: false, message: 'Belum ada jejaring' };
    var jejaringRaw = jejaringSheet.getRange(2, 1, jejaringSheet.getLastRow() - 1, 7).getValues();

    var totalSynced = 0;
    var totalUpdated = 0;
    for (var jr = 0; jr < jejaringRaw.length; jr++) {
        var namaDesa = String(jejaringRaw[jr][2] || '').trim();
        if (!namaDesa) continue;

        var cleanName = namaDesa.toUpperCase().replace(/\s+/g, '_');
        var invSheet = ss.getSheetByName('JEJ_' + cleanName + '_Inventori');
        if (!invSheet) continue;

        // Build map of existing drugs: ID -> { rowIndex, nama, satuan }
        var existingMap = {};
        if (invSheet.getLastRow() > 1) {
            var existing = invSheet.getRange(2, 1, invSheet.getLastRow() - 1, 3).getValues();
            for (var ex = 0; ex < existing.length; ex++) {
                var exId = String(existing[ex][0]).trim();
                if (exId) {
                    existingMap[exId] = {
                        row: ex + 2, // sheet row index (1-based)
                        nama: String(existing[ex][1] || '').trim(),
                        satuan: String(existing[ex][2] || '').trim()
                    };
                }
            }
        }

        for (var ar = 0; ar < adminRows.length; ar++) {
            var adminId = String(adminRows[ar][0]).trim();
            if (!adminId) continue;
            var adminNama = String(adminRows[ar][1] || '').trim();
            var adminSatuan = String(adminRows[ar][2] || '').trim();
            if (!adminNama) continue;

            var existing = existingMap[adminId];
            if (existing) {
                // Drug exists — update nama and satuan if changed
                if (existing.nama !== adminNama || existing.satuan !== adminSatuan) {
                    invSheet.getRange(existing.row, 2).setValue(adminNama);
                    invSheet.getRange(existing.row, 3).setValue(adminSatuan);
                    totalUpdated++;
                    // Update the map so subsequent loops see the new values
                    existing.nama = adminNama;
                    existing.satuan = adminSatuan;
                }
            } else {
                // New drug — append with stock 0
                invSheet.appendRow([adminId, adminNama, adminSatuan, 0, 0, '-']);
                totalSynced++;
            }
        }
        clearJejaringCache(namaDesa);
    }

    SpreadsheetApp.flush();
    var msg = totalSynced + ' obat baru ditambahkan';
    if (totalUpdated > 0) msg += ', ' + totalUpdated + ' obat diperbarui';
    return { success: true, message: msg };
}

function syncStockToPharmacy(items) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const users = getSheetData('Users');
    const apotekUsers = users.filter(u => u['Role'] === 'apotek').map(u => String(u['Username']).trim().toUpperCase());

    // Group items by destination
    const groupedByDest = {};
    items.forEach(item => {
        const dest = String(item.unitTujuan || '').trim().toUpperCase();
        if (apotekUsers.includes(dest)) {
            if (!groupedByDest[dest]) groupedByDest[dest] = [];
            groupedByDest[dest].push(item);
        }
    });

    for (const username in groupedByDest) {
        const pharmacyItems = groupedByDest[username];
        const sheetMasuk = ss.getSheetByName(username + '_StokMasuk');
        const sheetInv = ss.getSheetByName(username + '_Inventori');
        if (!sheetMasuk || !sheetInv) continue;

        const dateStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy");
        const idMasuk = 'IN-' + new Date().getTime();
        const itemsJson = JSON.summarize ? "[]" : JSON.stringify(pharmacyItems.map(it => ({ nama: it.namaObat, qty: it.jumlah })));

        // 1. Tambah ke Riwayat Masuk Apotek
        sheetMasuk.appendRow([idMasuk, dateStr, 'PENGIRIMAN GUDANG INDUK', 'Dari Gudang Farmasi', itemsJson]);

        // 2. Update Inventori Apotek
        const invRows = sheetInv.getDataRange().getValues();
        pharmacyItems.forEach(item => {
            let found = false;
            for (let i = 1; i < invRows.length; i++) {
                if (String(invRows[i][1]).trim().toUpperCase() === String(item.namaObat).trim().toUpperCase()) {
                    const currentStok = parseInt(invRows[i][3]) || 0;
                    sheetInv.getRange(i + 1, 4).setValue(currentStok + parseInt(item.jumlah));
                    found = true;
                    break;
                }
            }
            if (!found) {
                const newId = 'OBT-' + new Date().getTime() + Math.floor(Math.random() * 100);
                sheetInv.appendRow([newId, item.namaObat.toUpperCase(), '-', item.jumlah, 10]);
            }
        });
    }
}

function updateStokKeluar(payloadObj) {
    // payloadObj: { oldIds: [], oldItems: [], newPayload: [] }
    const { oldIds, oldItems, newPayload } = payloadObj;
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheetKeluar = ss.getSheetByName('Stok Keluar');
    const sheetInventori = ss.getSheetByName('Inventori Obat');

    const targetIds = Array.isArray(oldIds) ? oldIds.map(String) : (oldIds ? [String(oldIds)] : []);

    // 1. Reverse jejaring stock first
    reverseJejaringStock(targetIds);

    // 2. Kembalikan stok lama ke inventori
    const rowsKeluar = sheetKeluar.getDataRange().getValues();
    const rowsInventori = sheetInventori.getDataRange().getValues();

    // Map inventori
    const invMap = {};
    for (let j = 1; j < rowsInventori.length; j++) {
        const idObat = String(rowsInventori[j][0] || '').trim();
        const namaObat = String(rowsInventori[j][1] || '').trim().toUpperCase();
        if (idObat) invMap['ID_' + idObat] = j;
        if (namaObat) invMap['NAME_' + namaObat] = j;
    }

    // Ambil data item lama dari sheetKeluar berdasarkan targetIds (atau fallback ke oldItems)
    const itemsToRefund = [];
    for (let i = rowsKeluar.length - 1; i >= 1; i--) {
        const rowId = String(rowsKeluar[i][0] || '').trim();
        if (targetIds.includes(rowId)) {
            itemsToRefund.push({
                namaObat: String(rowsKeluar[i][2] || '').trim(),
                jumlah: parseInt(rowsKeluar[i][3]) || 0,
                sumberDana: String(rowsKeluar[i][4] || 'APBD').trim().toUpperCase(),
                noBatch: String(rowsKeluar[i][6] || '').trim(),
                ed: String(rowsKeluar[i][7] || '').trim()
            });
            sheetKeluar.deleteRow(i + 1);
        }
    }

    // Jika targetIds tidak ditemukan di sheetKeluar tapi oldItems ada, gunakan oldItems sebagai fallback
    const finalRefundList = itemsToRefund.length > 0 ? itemsToRefund : (Array.isArray(oldItems) ? oldItems : []);

    finalRefundList.forEach(oldItem => {
        const jumlahRefund = parseInt(oldItem.jumlah || oldItem.Jumlah) || 0;
        const namaObat = String(oldItem.namaObat || oldItem['Nama Obat'] || '').trim().toUpperCase();
        if (jumlahRefund <= 0 || !namaObat) return;

        const invRowIndex = invMap['NAME_' + namaObat];
        if (invRowIndex !== undefined) {
            const isAPBD = String(oldItem.sumberDana || oldItem['Sumber Dana'] || 'APBD').trim().toUpperCase() === 'APBD';
            const colIndex = isAPBD ? 4 : 5; // D=4, E=5

            const currentStok = parseInt(rowsInventori[invRowIndex][colIndex - 1]) || 0;
            const resultStok = currentStok + jumlahRefund;
            rowsInventori[invRowIndex][colIndex - 1] = resultStok;

            const stokAPBD = parseInt(rowsInventori[invRowIndex][3]) || 0;
            const stokJKN = parseInt(rowsInventori[invRowIndex][4]) || 0;
            rowsInventori[invRowIndex][5] = stokAPBD + stokJKN;

            // Kembalikan juga ke Rincian Stok (Batch)
            const noBatchOld = String(oldItem.noBatch || oldItem['No. Batch'] || '').trim();
            const edOld = String(oldItem.ed || oldItem.ED || '').trim();
            if (noBatchOld && noBatchOld !== '-') {
                const newRincian = addToRincianStok(sheetInventori, invRowIndex + 1, noBatchOld, edOld, jumlahRefund, isAPBD ? 'APBD' : 'JKN', rowsInventori[invRowIndex][7]);
                if (newRincian !== undefined) {
                    rowsInventori[invRowIndex][7] = newRincian;
                }
            }
        }
    });

    if (rowsInventori.length > 1) {
        sheetInventori.getRange(1, 1, rowsInventori.length, rowsInventori[0].length).setValues(rowsInventori);
    }
    SpreadsheetApp.flush();

    // 3. Simpan data baru dengan memanggil saveStokKeluar
    return saveStokKeluar(newPayload);
}

function updateSingleStokKeluar(itemData) {
    // itemData: { idKeluar, idObat, namaObat, jumlah, sumberDana, noBatch, ed, unitTujuan, tanggal }
    if (!itemData || !itemData.idKeluar) {
        return { success: false, message: 'ID Keluar tidak valid' };
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheetKeluar = ss.getSheetByName('Stok Keluar');
    const sheetInventori = ss.getSheetByName('Inventori Obat');

    const rowsKeluar = sheetKeluar.getDataRange().getValues();
    const rowsInventori = sheetInventori.getDataRange().getValues();

    const targetId = String(itemData.idKeluar).trim();
    let keluarRowIndex = -1;

    for (let i = 1; i < rowsKeluar.length; i++) {
        if (String(rowsKeluar[i][0]).trim() === targetId) {
            keluarRowIndex = i;
            break;
        }
    }

    if (keluarRowIndex === -1) {
        return { success: false, message: 'Data stok keluar tidak ditemukan di database' };
    }

    // Nilai lama
    const oldDateStr = String(rowsKeluar[keluarRowIndex][1] || '').trim();
    const oldNamaObat = String(rowsKeluar[keluarRowIndex][2] || '').trim();
    const oldJumlah = parseInt(rowsKeluar[keluarRowIndex][3]) || 0;
    const oldSumberDana = String(rowsKeluar[keluarRowIndex][4] || 'APBD').trim().toUpperCase();
    const oldUnitTujuan = String(rowsKeluar[keluarRowIndex][5] || '').trim();
    const oldNoBatch = String(rowsKeluar[keluarRowIndex][6] || '').trim();
    const oldEd = String(rowsKeluar[keluarRowIndex][7] || '').trim();

    // Nilai baru
    const newJumlah = parseInt(itemData.jumlah) || 0;
    if (newJumlah <= 0) {
        return { success: false, message: 'Jumlah obat harus lebih dari 0' };
    }
    const newSumberDana = String(itemData.sumberDana || oldSumberDana || 'APBD').trim().toUpperCase();
    const newNoBatch = String(itemData.noBatch !== undefined ? itemData.noBatch : oldNoBatch).trim();
    const newEd = formatEDDateStr(itemData.ed !== undefined ? itemData.ed : oldEd);
    const newUnitTujuan = String(itemData.unitTujuan || oldUnitTujuan).trim();
    let dateStr = oldDateStr;
    if (itemData.tanggal) {
        const parts = itemData.tanggal.split('-');
        if (parts.length === 3) {
            dateStr = `${parts[2]}/${parts[1]}/${parts[0]}`;
        }
    }

    // Map inventori
    const invMap = {};
    for (let j = 1; j < rowsInventori.length; j++) {
        const id = String(rowsInventori[j][0] || '').trim();
        const nama = String(rowsInventori[j][1] || '').trim().toUpperCase();
        if (id) invMap['ID_' + id] = j;
        if (nama) invMap['NAME_' + nama] = j;
    }

    const namaObatClean = String(itemData.namaObat || oldNamaObat).trim().toUpperCase();
    let invRowIdx = itemData.idObat ? invMap['ID_' + String(itemData.idObat).trim()] : undefined;
    if (invRowIdx === undefined && namaObatClean) {
        invRowIdx = invMap['NAME_' + namaObatClean];
    }

    // 1. Sesuaikan Stok Inventori Obat
    if (invRowIdx !== undefined) {
        // A. Kembalikan stok lama
        const oldColIndex = oldSumberDana === 'APBD' ? 4 : 5;
        const curOldStok = parseInt(rowsInventori[invRowIdx][oldColIndex - 1]) || 0;
        rowsInventori[invRowIdx][oldColIndex - 1] = curOldStok + oldJumlah;

        if (oldNoBatch && oldNoBatch !== '-') {
            const refundedRincian = addToRincianStok(sheetInventori, invRowIdx + 1, oldNoBatch, oldEd, oldJumlah, oldSumberDana, rowsInventori[invRowIdx][7]);
            if (refundedRincian !== undefined) {
                rowsInventori[invRowIdx][7] = refundedRincian;
            }
        }

        // B. Potong stok baru
        const newColIndex = newSumberDana === 'APBD' ? 4 : 5;
        const curNewStok = parseInt(rowsInventori[invRowIdx][newColIndex - 1]) || 0;
        rowsInventori[invRowIdx][newColIndex - 1] = Math.max(0, curNewStok - newJumlah);

        // Update Total
        const stokAPBD = parseInt(rowsInventori[invRowIdx][3]) || 0;
        const stokJKN = parseInt(rowsInventori[invRowIdx][4]) || 0;
        rowsInventori[invRowIdx][5] = stokAPBD + stokJKN;

        // Potong dari rincian batch baru jika ada
        if (newNoBatch && newNoBatch !== '-') {
            const deductedRincian = deductFromRincianStok(sheetInventori, invRowIdx + 1, newNoBatch, newJumlah, newSumberDana, rowsInventori[invRowIdx][7]);
            if (deductedRincian !== undefined) {
                rowsInventori[invRowIdx][7] = deductedRincian;
            }
        }

        sheetInventori.getRange(1, 1, rowsInventori.length, rowsInventori[0].length).setValues(rowsInventori);
    }

    const resolvedNamaObat = invRowIdx !== undefined ? String(rowsInventori[invRowIdx][1]).trim().toUpperCase() : (namaObatClean || oldNamaObat);

    // 2. Update Baris Tunggal di Sheet Stok Keluar
    const batchToSave = (newNoBatch && newNoBatch !== '-') ? ("'" + String(newNoBatch).trim()) : (newNoBatch || '-');
    sheetKeluar.getRange(keluarRowIndex + 1, 1, 1, 8).setValues([[
        targetId,
        dateStr,
        resolvedNamaObat,
        newJumlah,
        newSumberDana,
        newUnitTujuan,
        batchToSave,
        newEd
    ]]);

    // 3. Sinkronisasi Jejaring & Apotek
    try {
        reverseJejaringStock([targetId]);
        syncStockToJejaring([{
            idKeluar: targetId,
            idObat: invRowIdx !== undefined ? String(rowsInventori[invRowIdx][0]).trim() : (itemData.idObat || ''),
            namaObat: resolvedNamaObat,
            jumlah: newJumlah,
            sumberDana: newSumberDana,
            unitTujuan: newUnitTujuan,
            dateStr: dateStr,
            noBatch: newNoBatch,
            ed: newEd
        }]);
    } catch (e) {
        console.warn('Sync jejaring error in updateSingleStokKeluar:', e);
    }

    SpreadsheetApp.flush();
    clearDataCache();

    return {
        success: true,
        message: 'Item stok keluar berhasil diperbarui!',
        updatedItem: {
            'ID Keluar': targetId,
            'Tanggal': dateStr,
            'Nama Obat': resolvedNamaObat,
            'Jumlah': newJumlah,
            'Sumber Dana': newSumberDana,
            'Unit/Tujuan': newUnitTujuan,
            'No. Batch': newNoBatch,
            'ED': newEd
        }
    };
}

// 4b. API: Ubah Tanggal Transaksi Stok Keluar (HANYA tanggal, tanpa menyentuh stok)
function updateTanggalStokKeluar(payload) {
    // payload: { ids: [ID Keluar, ...], newTanggal: 'YYYY-MM-DD' }
    if (!payload || typeof payload !== 'object') {
        return { success: false, message: 'Payload tidak valid' };
    }

    const ids = Array.isArray(payload.ids) ? payload.ids : (payload.ids ? [payload.ids] : []);
    const newTanggal = String(payload.newTanggal || '').trim();

    if (ids.length === 0 || !newTanggal) {
        return { success: false, message: 'Data tidak lengkap (ids / newTanggal wajib diisi)' };
    }

    const parts = newTanggal.split('-');
    if (parts.length !== 3) {
        return { success: false, message: 'Format tanggal tidak valid' };
    }
    const dateStr = parts[2] + '/' + parts[1] + '/' + parts[0];

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheetKeluar = ss.getSheetByName('Stok Keluar');
    const lastRow = sheetKeluar.getLastRow();
    if (lastRow < 2) {
        return { success: false, message: 'Sheet Stok Keluar masih kosong' };
    }

    const targetIds = ids.map(function (id) { return String(id).trim(); });
    const rows = sheetKeluar.getDataRange().getValues();
    let count = 0;

    for (let i = 1; i < rows.length; i++) {
        if (targetIds.indexOf(String(rows[i][0]).trim()) !== -1) {
            sheetKeluar.getRange(i + 1, 2).setValue(dateStr); // Kolom 2 = Tanggal
            count++;
        }
    }

    if (count === 0) {
        return { success: false, message: 'Tidak ada baris Stok Keluar yang cocok dengan ID tersebut' };
    }

    SpreadsheetApp.flush();

    // Sinkronisasi tanggal ke sheet Jejaring (JEJ_<DESA>_StokMasuk) jika transaksi ini ditujukan ke Jejaring.
    // Sheet Jejaring menyimpan ID Keluar (referensi ke Stok Keluar pusat) pada kolom L (index 11).
    // Tanggal di sheet Jejaring StokMasuk ada di kolom 3 (C).
    try {
        const jejaringList = getJejaringList();
        jejaringList.forEach(function (j) {
            const cleanName = normalizeJejaringName(j.namaDesa);
            const sheetJejMasuk = ss.getSheetByName('JEJ_' + cleanName + '_StokMasuk');
            if (!sheetJejMasuk) return;

            const rowsJej = sheetJejMasuk.getDataRange().getValues();
            let updatedJej = false;
            for (let k = 1; k < rowsJej.length; k++) {
                const refIdKeluar = String(rowsJej[k][11] || '').trim(); // Kolom L = ID Keluar
                if (targetIds.indexOf(refIdKeluar) !== -1) {
                    sheetJejMasuk.getRange(k + 1, 3).setValue(dateStr); // Kolom 3 = Tanggal
                    updatedJej = true;
                }
            }
            if (updatedJej) {
                clearJejaringCache(j.namaDesa);
            }
        });
    } catch (e) {
        console.warn('Gagal sinkronisasi tanggal ke sheet Jejaring:', e);
    }

    clearDataCache();

    return {
        success: true,
        message: 'Tanggal transaksi berhasil diubah untuk ' + count + ' item.',
        newTanggal: dateStr,
        updatedCount: count
    };
}

// 5. API: Permintaan Obat (Public)
function submitPermintaan(unitName, obatList) {
    // obatList = [{ namaObat, jumlah }] -> simpan sebagai JSON string
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Permintaan Obat');
    const newId = 'REQ-' + new Date().getTime();
    const dateStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy");

    sheet.appendRow([newId, dateStr, unitName, JSON.stringify(obatList), 'Menunggu', '']);
    clearDataCache();
    return { success: true, message: 'Permintaan berhasil dikirim!' };
}

// 5. API: Data Permintaan (Admin)
function getPermintaanList() {
    return getSheetData('Permintaan Obat').map(item => {
        let detail = item['Detail Obat (JSON)'];
        try {
            if (typeof detail === 'string') {
                detail = detail.trim().startsWith('[') ? JSON.parse(detail) : [];
            }
        } catch (e) {
            detail = [];
        }
        if (!Array.isArray(detail)) {
            if (detail && Array.isArray(detail.items)) {
                detail = detail.items;
            } else if (detail && typeof detail === 'object') {
                detail = Object.keys(detail).map(function (k) { return detail[k]; }).filter(function (v) { return v && typeof v === 'object'; });
            } else {
                detail = [];
            }
        }
        item['Detail Obat (JSON)'] = detail;
        return item;
    }).reverse();
}

function getDashboardStats() {
    const permintaan = getSheetData('Permintaan Obat');
    let pending = 0;
    let selesai = 0;
    let ditolak = 0;

    permintaan.forEach(p => {
        const status = String(p['Status'] || '').trim().toLowerCase();
        if (status === 'selesai' || status === 'divalidasi') selesai++;
        else if (status === 'ditolak') ditolak++;
        else pending++;
    });

    return {
        pending: pending,
        selesai: selesai,
        ditolak: ditolak,
        total: pending + selesai + ditolak
    };
}

function validasiPermintaan(id, validatedItemsObj, unitTujuan) {
    // validatedItemsObj = [{ idObat, namaObat, satuan, jumlah, pemberian, sumberDana }]
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheetPermintaan = ss.getSheetByName('Permintaan Obat');
    const sheetInventori = ss.getSheetByName('Inventori Obat');
    const sheetKeluar = ss.getSheetByName('Stok Keluar');

    const reqRows = sheetPermintaan.getDataRange().getValues();
    const invRows = sheetInventori.getDataRange().getValues();
    const dateStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy");

    // GUARD IDEMPOTENSI: kalau permintaan ini sudah berstatus 'Selesai', JANGAN proses ulang.
    // Mencegah pemotongan stok ganda saat frontend melakukan retry karena response gagal
    // di-parse (mis. kendala CORS/redirect di deployment PROD) padahal backend sudah sukses.
    let idFoundIndex = -1;
    for (let i = 1; i < reqRows.length; i++) {
        if (String(reqRows[i][0]).trim() === String(id).trim()) {
            idFoundIndex = i;
            const statusSaatIni = String(reqRows[i][4] || '').trim();
            if (statusSaatIni === 'Selesai') {
                return { success: true, message: 'Permintaan ini sudah divalidasi sebelumnya. Tidak ada perubahan.' };
            }
            break;
        }
    }

    if (idFoundIndex === -1) {
        return { success: false, message: 'ID Permintaan tidak ditemukan: ' + id + ' (total rows: ' + reqRows.length + ')' };
    }

    // 1. Potong Stok Inventori & Catat Stok Keluar
    validatedItemsObj.forEach(item => {
        const jumlahDiberikan = parseInt(item.pemberian) || 0;
        if (jumlahDiberikan > 0 && item.idObat) {

            // Catat ke Sheet Stok Keluar
            const newIdKeluar = 'OUT-' + new Date().getTime() + Math.floor(Math.random() * 1000);
            item.idKeluar = newIdKeluar; // Save ID Keluar to the item object reference
            const batchToSave = (item.noBatch && item.noBatch !== '-') ? ("'" + String(item.noBatch).trim()) : (item.noBatch || '-');
            sheetKeluar.appendRow([newIdKeluar, dateStr, item.namaObat, jumlahDiberikan, item.sumberDana, unitTujuan, batchToSave, item.ed || '']);

            // Potong Stok
            for (let i = 1; i < invRows.length; i++) {
                if (invRows[i][0] == item.idObat) {
                    const isAPBD = item.sumberDana === 'APBD';
                    const colIndex = isAPBD ? 4 : 5; // Column D (4) for APBD, E (5) for JKN

                    const currentStokSource = parseInt(invRows[i][colIndex - 1]) || 0;
                    const resultStok = Math.max(0, currentStokSource - jumlahDiberikan);

                    sheetInventori.getRange(i + 1, colIndex).setValue(resultStok);
                    invRows[i][colIndex - 1] = resultStok;

                    // Update Total Column (F = 6)
                    const stokAPBD = parseInt(invRows[i][3]) || 0;
                    const stokJKN = parseInt(invRows[i][4]) || 0;
                    sheetInventori.getRange(i + 1, 6).setValue(stokAPBD + stokJKN);

                    // Kurangi juga dari Rincian Stok (Batch) jika batch dipilih
                    if (item.noBatch && item.noBatch !== '-' && item.noBatch !== '') {
                        const newRincian = deductFromRincianStok(sheetInventori, i + 1, item.noBatch, jumlahDiberikan, item.sumberDana, invRows[i][7]);
                        if (newRincian !== undefined) {
                            invRows[i][7] = newRincian;
                        }
                    }

                    break;
                }
            }
        }
    });

    // 2. Update Status Permintaan
    sheetPermintaan.getRange(idFoundIndex + 1, 4).setValue(JSON.stringify(validatedItemsObj));
    sheetPermintaan.getRange(idFoundIndex + 1, 5).setValue('Selesai');

    // Pastikan semua pemotongan stok & update status sudah ditulis sebelum sinkronisasi
    SpreadsheetApp.flush();
    clearDataCache();

    // Sync stock to Jejaring if destination is a jejaring.
    // Best-effort: kegagalan sinkronisasi TIDAK boleh menggagalkan validasi,
    // karena stok inventori & status permintaan sudah terlanjur dipotong/diubah.
    try {
        const stokKeluarData = validatedItemsObj.map(item => ({
            unitTujuan: unitTujuan,
            idObat: item.idObat,
            namaObat: item.namaObat,
            jumlah: item.pemberian || 0,
            sumberDana: item.sumberDana,
            noBatch: item.noBatch || '',
            ed: item.ed || '',
            satuan: item.satuan || '-',
            dateStr: dateStr,
            tanggal: dateStr,
            idKeluar: item.idKeluar || '' // Map the ID Keluar for syncStockToJejaring
        }));
        syncStockToJejaring(stokKeluarData);
        clearDataCache();
    } catch (e) {
        console.warn('Sync jejaring warning saat validasi permintaan:', e);
    }

    return { success: true, message: 'Permintaan divalidasi, stok dikirim ke Jejaring!' };
}

function selesaikanPermintaan(id) {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Permintaan Obat');
    const rows = sheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
        if (rows[i][0] == id) {
            sheet.getRange(i + 1, 5).setValue('Selesai');
            clearDataCache();
            return { success: true, message: 'Status permintaan diubah menjadi Selesai!' };
        }
    }
    return { success: false, message: 'Permintaan tidak ditemukan.' };
}

// Tolak permintaan: status -> 'Ditolak', alasan disimpan di kolom Catatan (kolom 6)
function tolakPermintaan(id, alasan) {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Permintaan Obat');
    if (!sheet) return { success: false, message: 'Sheet Permintaan Obat tidak ditemukan.' };
    const rows = sheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
        if (rows[i][0] == id) {
            const statusSaatIni = String(rows[i][4] || '').trim();
            if (statusSaatIni === 'Selesai' || statusSaatIni === 'Divalidasi') {
                return { success: false, message: 'Permintaan ini sudah selesai dan tidak dapat ditolak.' };
            }
            sheet.getRange(i + 1, 5).setValue('Ditolak');
            sheet.getRange(i + 1, 6).setValue(alasan || '');
            clearDataCache();
            return { success: true, message: 'Permintaan berhasil ditolak.' };
        }
    }
    return { success: false, message: 'Permintaan tidak ditemukan.' };
}

// 7. API: Authentikasi & User Management
function doLogin(username, password) {
    const users = getSheetData('Users');

    // Check if sheet Users is empty/missing, fallback to hardcode if needed
    if (users.length === 0 && username === 'admin' && password === 'admin123') {
        return { success: true, message: 'Login berhasil (fallback)', token: 'ADMIN_TOKEN_999', role: 'admin', nama: 'Administrator' };
    }

    for (let i = 0; i < users.length; i++) {
        const u = users[i];
        if (String(u['Username']).trim() === String(username).trim() && String(u['Password']) === String(password)) {
            // Kita gunakan username sebagai token sederhana sementara
            const userToken = Utilities.base64Encode(u['Username'] + '|' + new Date().getTime());
            return {
                success: true,
                message: 'Login berhasil',
                token: userToken,
                username: u['Username'],
                role: u['Role'] || 'user',
                nama: u['Nama Lengkap'] || username,
                aksesMenu: u['Akses Menu'] || '' // JSON string atau CSV dari ID Menu
            };
        }
    }
    return { success: false, message: 'Username atau password salah!' };
}

function saveUser(currentUser, userData) {
    // userData format: { username, password, nama, role, isNew, oldUsername }
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Users');
    const rows = sheet.getDataRange().getValues();

    // Check duplicate username if new or if username changed
    if (userData.isNew || (userData.oldUsername && userData.username !== userData.oldUsername)) {
        for (let i = 1; i < rows.length; i++) {
            if (String(rows[i][0]).toLowerCase().trim() === String(userData.username).toLowerCase().trim()) {
                return { success: false, message: 'Username sudah digunakan!' };
            }
        }
    }

    if (userData.isNew) {
        if (!userData.password) return { success: false, message: 'Password harus diisi untuk user baru' };
        sheet.appendRow([userData.username.trim(), userData.password, userData.nama, userData.role || 'user', userData.aksesMenu || '']);

        // Create pharmacy sheets if role is apotek
        if (userData.role === 'apotek') {
            createPharmacySheets(userData.username);
        }

        clearDataCache();
        return { success: true, message: 'User berhasil ditambahkan' };
    } else {
        // Edit User
        for (let i = 1; i < rows.length; i++) {
            if (String(rows[i][0]).trim() === String(userData.oldUsername || userData.username).trim()) {
                // If password provided, update it. If empty, keep old.
                const newPass = userData.password ? userData.password : rows[i][1];

                sheet.getRange(i + 1, 1, 1, 5).setValues([[
                    userData.username.trim(),
                    newPass,
                    userData.nama,
                    userData.role || rows[i][3], // If current user changes own pass, don't change role silently
                    userData.aksesMenu || '' // Save menu permissions
                ]]);
                clearDataCache();
                return { success: true, message: 'Data user berhasil diupdate' };
            }
        }
    }
    return { success: false, message: 'User tidak ditemukan' };
}

function changeOwnPassword(username, oldPassword, newPassword) {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Users');
    const rows = sheet.getDataRange().getValues();

    for (let i = 1; i < rows.length; i++) {
        if (String(rows[i][0]).trim() === String(username).trim()) {
            if (String(rows[i][1]) !== String(oldPassword)) {
                return { success: false, message: 'Password lama tidak cocok!' };
            }
            sheet.getRange(i + 1, 2).setValue(newPassword);
            return { success: true, message: 'Password Anda berhasil diubah' };
        }
    }
    return { success: false, message: 'User tidak valid' };
}

function deleteUser(usernameToDelete, currentOnlineUsername) {
    if (String(usernameToDelete).trim() === String(currentOnlineUsername).trim()) {
        return { success: false, message: 'Anda tidak dapat menghapus akun yang sedang Anda gunakan saat ini.' };
    }

    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Users');
    const rows = sheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
        if (String(rows[i][0]).trim() === String(usernameToDelete).trim()) {
            sheet.deleteRow(i + 1);
            return { success: true, message: 'User berhasil dihapus' };
        }
    }
    return { success: false, message: 'User tidak ditemukan.' };
}

// 8. API: Custom Menu Sidebar
function getCustomMenus() {
    return getSheetData('CustomMenus');
}

function saveMenu(data) {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('CustomMenus');
    if (data.id) {
        const rows = sheet.getDataRange().getValues();
        for (let i = 1; i < rows.length; i++) {
            if (rows[i][0] == data.id) {
                sheet.getRange(i + 1, 2, 1, 3).setValues([[data.nama, data.icon, data.link]]);
                return { success: true };
            }
        }
    } else {
        const newId = 'MENU-' + new Date().getTime();
        sheet.appendRow([newId, data.nama, data.icon, data.link]);
        return { success: true };
    }
}

function deleteMenu(id) {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('CustomMenus');
    const rows = sheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
        if (rows[i][0] == id) {
            sheet.deleteRow(i + 1);
            clearDataCache();
            return { success: true };
        }
    }
}

// 9. API: Informasi Dashboard
function getInformasiList() {
    return getSheetData('Informasi');
}

function saveInformasi(data) {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Informasi');
    const dateStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd MMM yyyy");
    if (data.id) {
        const rows = sheet.getDataRange().getValues();
        for (let i = 1; i < rows.length; i++) {
            if (rows[i][0] == data.id) {
                // Keep old date or update? Let's keep data.tanggal if we want to freeze it, or update it. In the UI we'll just pass data.tanggal or leave it.
                sheet.getRange(i + 1, 2, 1, 3).setValues([[data.tanggal || dateStr, data.judul, data.isi]]);
                return { success: true };
            }
        }
    } else {
        const newId = 'INFO-' + new Date().getTime();
        sheet.appendRow([newId, dateStr, data.judul, data.isi]);
        clearDataCache();
        return { success: true };
    }
}

function deleteInformasi(id) {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Informasi');
    const rows = sheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
        if (rows[i][0] == id) {
            sheet.deleteRow(i + 1);
            clearDataCache();
            return { success: true };
        }
    }
}

// 9.5 API: Pengaturan Sistem / Cetak (Settings)
function getSettings() {
    const defaultSettings = {
        namaKepalaPuskesmas: 'SUKIR, S.Kep, Ns,. M.M',
        nipKepalaPuskesmas: '19730601 199503 1 004',
        jabatanKepalaPuskesmas: 'Kepala Puskesmas',
        namaPetugas: 'TEGUH BUDIONO',
        nipPetugas: '',
        jabatanPetugas: 'Petugas Gudang Farmasi',
        namaPuskesmas: 'PUSKESMAS SEKAR',
        alamatPuskesmas: 'Jl. Raya Sekar No. 01 Kec. Sekar - Bojonegoro',
        dinasKesehatan: 'DINAS KESEHATAN',
        pemerintahKabupaten: 'PEMERINTAH KABUPATEN BOJONEGORO'
    };

    const cache = CacheService.getScriptCache();
    const cached = cache.get("GF_SETTINGS");
    if (cached) {
        try {
            return Object.assign({}, defaultSettings, JSON.parse(cached));
        } catch (e) { }
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName('Settings');
    if (!sheet) {
        sheet = ss.insertSheet('Settings');
        sheet.appendRow(['Kunci', 'Nilai']);
        sheet.getRange(1, 1, 1, 2).setFontWeight("bold").setBackground("#f3f4f6");
        Object.keys(defaultSettings).forEach(k => {
            sheet.appendRow([k, defaultSettings[k]]);
        });
        return defaultSettings;
    }

    const rows = sheet.getDataRange().getValues();
    if (rows.length <= 1) {
        Object.keys(defaultSettings).forEach(k => {
            sheet.appendRow([k, defaultSettings[k]]);
        });
        return defaultSettings;
    }

    const result = Object.assign({}, defaultSettings);
    for (let i = 1; i < rows.length; i++) {
        const k = String(rows[i][0] || '').trim();
        const v = rows[i][1] !== undefined && rows[i][1] !== null ? String(rows[i][1]) : '';
        if (k) {
            result[k] = v;
        }
    }

    try {
        cache.put("GF_SETTINGS", JSON.stringify(result), 300);
    } catch (e) { }

    return result;
}

function saveSettings(settingsObj) {
    if (!settingsObj || typeof settingsObj !== 'object') {
        return { success: false, message: 'Data pengaturan tidak valid' };
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName('Settings');
    if (!sheet) {
        sheet = ss.insertSheet('Settings');
        sheet.appendRow(['Kunci', 'Nilai']);
        sheet.getRange(1, 1, 1, 2).setFontWeight("bold").setBackground("#f3f4f6");
    }

    const rows = sheet.getDataRange().getValues();
    const existingKeys = {};
    for (let i = 1; i < rows.length; i++) {
        const k = String(rows[i][0] || '').trim();
        if (k) {
            existingKeys[k] = i + 1; // 1-based row index
        }
    }

    Object.keys(settingsObj).forEach(k => {
        const val = String(settingsObj[k] || '');
        if (existingKeys[k]) {
            sheet.getRange(existingKeys[k], 2).setValue(val);
        } else {
            sheet.appendRow([k, val]);
        }
    });

    SpreadsheetApp.flush();
    clearDataCache('Settings');
    const cache = CacheService.getScriptCache();
    cache.remove("GF_SETTINGS");

    return { success: true, message: 'Pengaturan cetak berhasil disimpan!' };
}

// 10. API KHUSUS APOTEK & JEJARING
function getRiwayatOpname(namaDesa) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheetName = findJejaringSheetName(namaDesa, '_StokOpname');
    if (!sheetName) return [];
    const sheet = ss.getSheetByName(sheetName);
    if (!sheet) return [];
    const data = sheet.getDataRange().getValues();
    if (data.length <= 1) return [];
    const headers = ['ID Opname', 'Tanggal', 'Nama Obat', 'Stok Sistem APBD', 'Stok Sistem JKN', 'Stok Nyata APBD', 'Stok Nyata JKN', 'Keterangan'];
    const tz = Session.getScriptTimeZone();
    return data.slice(1).map(row => {
        let obj = {};
        headers.forEach((h, i) => {
            let val = row[i];
            if (val instanceof Date) {
                val = Utilities.formatDate(val, tz, "dd/MM/yyyy");
            } else if (val === null || val === undefined) {
                val = '';
            } else {
                val = String(val);
            }
            obj[h] = val;
        });
        return obj;
    });
}

function getJejaringStokMasuk(namaDesa) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheetName = findJejaringSheetName(namaDesa, '_StokMasuk');
    if (!sheetName) return [];
    const sheet = ss.getSheetByName(sheetName);
    if (!sheet) return [];
    const data = sheet.getDataRange().getValues();
    if (data.length <= 1) return [];
    const headers = ['ID Masuk', 'No SBBK', 'Tanggal', 'Pengirim', 'Tujuan Jejaring', 'Nama Obat', 'Jumlah', 'Sumber Dana', 'No. Batch', 'ED', 'Status', 'ID Keluar'];
    const tz = Session.getScriptTimeZone();
    return data.slice(1).map(row => {
        let obj = {};
        headers.forEach((h, i) => {
            let val = row[i];
            if (val instanceof Date) {
                val = Utilities.formatDate(val, tz, "dd/MM/yyyy");
            } else if (val === null || val === undefined) {
                val = '';
            } else {
                val = String(val);
            }
            obj[h] = val;
        });
        return obj;
    });
}

function getAllDataApotek(username) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const prefix = username.trim().toUpperCase();

    function fetchApotekSheet(suffix) {
        const sheet = ss.getSheetByName(prefix + suffix);
        if (!sheet) return [];
        const data = sheet.getDataRange().getDisplayValues();
        if (data.length <= 1) return [];
        const headers = data[0];
        return data.slice(1).map(row => {
            let obj = {};
            headers.forEach((h, i) => obj[h.toLowerCase().replace(' ', '_')] = row[i]);
            return obj;
        });
    }

    return {
        success: true,
        obat: fetchApotekSheet('_Inventori'),
        resep: fetchApotekSheet('_Resep'),
        masuk: fetchApotekSheet('_StokMasuk'),
        wilayah: fetchApotekSheet('_Wilayah'),
        aturan: fetchApotekSheet('_Aturan')
    };
}

function saveResepToSheet(data, username) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const prefix = username.trim().toUpperCase();
    const sheet = ss.getSheetByName(prefix + '_Resep');
    const sheetInv = ss.getSheetByName(prefix + '_Inventori');
    if (!sheet) return { success: false, message: 'Sheet Resep tidak ditemukan' };

    const newId = 'RSP-' + new Date().getTime();
    sheet.appendRow([newId, data.tanggal, data.no_rm, data.nama_pasien, data.gender, data.wilayah, JSON.stringify(data.items)]);

    // Deduct stock
    const invRows = sheetInv.getDataRange().getValues();
    data.items.forEach(item => {
        for (let i = 1; i < invRows.length; i++) {
            if (String(invRows[i][1]).trim().toUpperCase() === String(item.nama).trim().toUpperCase()) {
                const current = parseInt(invRows[i][3]) || 0;
                sheetInv.getRange(i + 1, 4).setValue(Math.max(0, current - parseInt(item.qty)));
                break;
            }
        }
    });

    return { success: true };
}

function saveStokMasukToSheet(data, username) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const prefix = username.trim().toUpperCase();
    const sheet = ss.getSheetByName(prefix + '_StokMasuk');
    const sheetInv = ss.getSheetByName(prefix + '_Inventori');
    if (!sheet) return { success: false, message: 'Sheet Stok Masuk tidak ditemukan' };

    const newId = 'IN-' + new Date().getTime();
    sheet.appendRow([newId, data.tanggal, data.no_bukti, data.keterangan, JSON.stringify(data.items)]);

    // Add stock
    const invRows = sheetInv.getDataRange().getValues();
    data.items.forEach(item => {
        let found = false;
        for (let i = 1; i < invRows.length; i++) {
            if (String(invRows[i][1]).trim().toUpperCase() === String(item.nama).trim().toUpperCase()) {
                const current = parseInt(invRows[i][3]) || 0;
                sheetInv.getRange(i + 1, 4).setValue(current + parseInt(item.qty));
                found = true;
                break;
            }
        }
        if (!found) {
            sheetInv.appendRow(['OBT-' + new Date().getTime(), item.nama.toUpperCase(), '-', item.qty, 10]);
        }
    });

    return { success: true };
}

// 11. API Web Endpoint (doPost) untuk Vercel
function doPost(e) {
    const ALLOWED_ACTIONS = [
        'setupDatabase',
        'createPharmacySheets',
        'createJejaringSheets',
        'getJejaringStokAwalForMonth',
        'saveJejaring',
        'getJejaringList',
        'getJejaringInventori',
        'getAllJejaringInventori',
        'getAllJejaringOpnameStatus',
        'getJejaringStokMasuk',
        'deleteJejaring',
        'syncDrugsToJejaring',
        'getSheetData',
        'getAllData',
        'getObatList',
        'saveObat',
        'deleteObat',
        'getStokMasukList',
        'saveStokMasuk',
        'deleteStokMasuk',
        'updateStokMasuk',
        'updateSingleStokMasuk',
        'getJejaringStokMasuk',
        'saveStokOpnameJejaring',
        'getRiwayatOpname',
        'reverseJejaringStock',
        'getStokKeluarList',
        'deleteStokKeluar',
        'saveStokKeluar',
        'updateStokKeluar',
        'updateSingleStokKeluar',
        'submitPermintaan',
        'getPermintaanList',
        'getDashboardStats',
        'validasiPermintaan',
        'selesaikanPermintaan',
        'tolakPermintaan',
        'doLogin',
        'saveUser',
        'changeOwnPassword',
        'deleteUser',
        'getCustomMenus',
        'saveMenu',
        'deleteMenu',
        'getInformasiList',
        'saveInformasi',
        'deleteInformasi',
        'getSettings',
        'saveSettings',
        'getAllDataApotek',
        'saveResepToSheet',
        'saveStokMasukToSheet',
        'getWebAppUrl',
        'updateTanggalStokKeluar',
        'getObatEdList',
        'saveObatEd',
        'updateStatusObatEd',
        'deleteObatEd'
    ];

    try {
        if (!e || !e.postData || !e.postData.contents) {
            throw new Error('No post data received.');
        }

        const payload = JSON.parse(e.postData.contents);
        const action = payload.action;
        const args = payload.args || [];

        if (!ALLOWED_ACTIONS.includes(action)) {
            throw new Error('Action not authorized: ' + action);
        }

        // Call the function dynamically
        const func = this[action];
        if (typeof func !== 'function') {
            throw new Error('Function not found: ' + action);
        }

        const result = func.apply(null, args);
        return ContentService.createTextOutput(JSON.stringify(result))
            .setMimeType(ContentService.MimeType.JSON);

    } catch (error) {
        return ContentService.createTextOutput(JSON.stringify({
            success: false,
            message: error.toString()
        })).setMimeType(ContentService.MimeType.JSON);
    }
}

