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

    const sheets = ['Inventori Obat', 'Permintaan Obat', 'Stok Masuk', 'Stok Keluar', 'Informasi', 'Settings', 'CustomMenus', 'Users', 'Jejaring'];
    const headers = [
        ['ID', 'Nama Obat', 'Satuan', 'Stok APBD', 'Stok JKN', 'Total Stok', 'Keterangan Obat', 'Rincian Stok', 'Kategori'],
        ['ID Permintaan', 'Tanggal', 'Unit/Jejaring', 'Detail Obat (JSON)', 'Status', 'Catatan'],
        ['ID Masuk', 'Tanggal', 'Nama Obat', 'Jumlah', 'Sumber Dana', 'Keterangan', 'Harga', 'Total', 'No. Batch', 'ED'],
        ['ID Keluar', 'Tanggal', 'Nama Obat', 'Jumlah', 'Sumber Dana', 'Unit/Tujuan', 'No. Batch', 'ED'],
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
    sheetsToCreate.forEach(function(c) {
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
    
    jejaringList.forEach(function(j) {
        if (j && j.namaDesa) {
            var cleanName = String(j.namaDesa).trim().toUpperCase().replace(/\s+/g, '_');
            desaMap['JEJ_' + cleanName + '_Inventori'] = { type: 'inv', name: j.namaDesa };
            desaMap['JEJ_' + cleanName + '_StokMasuk'] = { type: 'masuk', name: j.namaDesa };
            desaMap['JEJ_' + cleanName + '_StokOpname'] = { type: 'opname', name: j.namaDesa };
            result[j.namaDesa] = {};
        }
    });

    // First pass: extract catalog from Inventori sheets
    allSheets.forEach(function(sheet) {
        var sheetName = sheet.getName();
        var mapping = desaMap[sheetName];
        if (mapping && mapping.type === 'inv') {
            var data = sheet.getDataRange().getDisplayValues();
            if (data.length > 1) {
                var desaName = mapping.name;
                for (var i = 1; i < data.length; i++) {
                    var row = data[i];
                    var namaObat = String(row[1] || '').trim().toUpperCase();
                    if (namaObat) {
                        result[desaName][namaObat] = {
                            'ID': row[0] || '',
                            'Nama Obat': row[1] || '',
                            'Satuan': row[2] || '',
                            'Stok APBD': 0, // Start at 0, dynamically compute
                            'Stok JKN': 0,
                            'Terakhir Opname': row[5] || '-'
                        };
                    }
                }
            }
        }
    });

    // Second pass: aggregate Masuk
    allSheets.forEach(function(sheet) {
        var sheetName = sheet.getName();
        var mapping = desaMap[sheetName];
        if (mapping && mapping.type === 'masuk') {
            var data = sheet.getDataRange().getDisplayValues();
            if (data.length > 1) {
                var desaName = mapping.name;
                for (var i = 1; i < data.length; i++) {
                    var row = data[i];
                    var namaObat = String(row[5] || '').trim().toUpperCase(); // Col F
                    if (namaObat && result[desaName][namaObat]) {
                        var qty = parseInt(row[6]) || 0; // Col G
                        var sumber = String(row[7] || '').trim().toUpperCase(); // Col H
                        if (sumber === 'JKN') {
                            result[desaName][namaObat]['Stok JKN'] += qty;
                        } else {
                            result[desaName][namaObat]['Stok APBD'] += qty;
                        }
                    }
                }
            }
        }
    });

    // Third pass: aggregate Opname differences
    allSheets.forEach(function(sheet) {
        var sheetName = sheet.getName();
        var mapping = desaMap[sheetName];
        if (mapping && mapping.type === 'opname') {
            var data = sheet.getDataRange().getDisplayValues();
            if (data.length > 1) {
                var desaName = mapping.name;
                for (var i = 1; i < data.length; i++) {
                    var row = data[i];
                    var namaObat = String(row[2] || '').trim().toUpperCase(); // Col C
                    if (namaObat && result[desaName][namaObat]) {
                        var sysAPBD = parseInt(row[3]) || 0; // Col D
                        var sysJKN = parseInt(row[4]) || 0; // Col E
                        var realAPBD = parseInt(row[5]) || 0; // Col F
                        var realJKN = parseInt(row[6]) || 0; // Col G
                        
                        // Opname mathematically resets the baseline up to that point
                        result[desaName][namaObat]['Stok APBD'] += (realAPBD - sysAPBD);
                        result[desaName][namaObat]['Stok JKN'] += (realJKN - sysJKN);
                    }
                }
            }
        }
    });

    // Finalize result format (convert map back to array)
    var finalResult = {};
    jejaringList.forEach(function(j) {
        var desaName = j.namaDesa;
        if (desaName && result[desaName]) {
            finalResult[desaName] = Object.values(result[desaName]);
        } else if (desaName) {
            finalResult[desaName] = [];
        }
    });

    try { cache.put(cacheKey, JSON.stringify(finalResult), 45); } catch (e) { }
    return finalResult;
}

function getAllJejaringOpnameStatus(targetMonth) {
    // Performance: batch-read all JEJ_*_Inventori and JEJ_*_StokOpname sheets
    // in one pass instead of 2N+1 separate sheet queries
    var cache = CacheService.getScriptCache();
    var cacheKey = "GF_JEJ_OPNAME_STATUS_" + (targetMonth || "CURRENT");
    var cached = cache.get(cacheKey);
    if (cached) {
        try { return JSON.parse(cached); } catch (e) { /* fallback */ }
    }

    const list = getJejaringList();
    if (!targetMonth) {
        const now = new Date();
        targetMonth = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
    }
    const parts = targetMonth.split('-');
    const tYear = parseInt(parts[0]);
    const tMonth = parseInt(parts[1]);

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var allSheets = ss.getSheets();

    var invSheetsMap = {};
    var opnameSheetsMap = {};

    // Map clean desa name to real name
    var cleanDesaMap = {};
    list.forEach(function(j) {
        if (j && j.namaDesa) {
            var cleanName = String(j.namaDesa).trim().toUpperCase().replace(/\s+/g, '_');
            cleanDesaMap[cleanName] = j.namaDesa;
        }
    });

    allSheets.forEach(function(sheet) {
        var name = sheet.getName();
        if (name.indexOf('JEJ_') === 0) {
            var sParts = name.split('_');
            var suffix = sParts[sParts.length - 1]; // e.g. "Inventori" or "StokOpname"

            // Clean name part: JEJ_DESA_NAME_Inventori -> parts is ["JEJ", "DESA", "NAME", "Inventori"]
            // Clean name is DESA_NAME
            var cleanDesa = sParts.slice(1, -1).join('_');
            var actualDesa = cleanDesaMap[cleanDesa];
            if (!actualDesa) return;

            var data = sheet.getDataRange().getDisplayValues();
            var parsed = [];
            if (data.length > 1) {
                var rows = data.slice(1);
                if (suffix === 'Inventori') {
                    var headers = ['ID', 'Nama Obat', 'Satuan', 'Stok APBD', 'Stok JKN', 'Terakhir Opname'];
                    parsed = rows.map(function(row) {
                        var obj = {};
                        headers.forEach(function(h, i) { obj[h] = row[i] || ''; });
                        return obj;
                    });
                    invSheetsMap[actualDesa] = parsed;
                } else if (suffix === 'StokOpname') {
                    var opnameHeaders = ['ID Opname', 'Tanggal', 'Nama Obat', 'Stok Sistem APBD', 'Stok Sistem JKN', 'Stok Nyata APBD', 'Stok Nyata JKN', 'Keterangan'];
                    parsed = rows.map(function(row) {
                        var obj = {};
                        opnameHeaders.forEach(function(h, i) { obj[h] = row[i] || ''; });
                        return obj;
                    });
                    opnameSheetsMap[actualDesa] = parsed;
                }
            }
        }
    });

    var result = list.map(function(j) {
        const namaDesa = j.namaDesa || '';
        const inv = invSheetsMap[namaDesa] || [];
        const riwayat = opnameSheetsMap[namaDesa] || [];

        let latestDateStr = '';
        let latestTimestamp = 0;
        let isDoneTargetMonth = false;

        inv.forEach(function(item) {
            const dateVal = item['Terakhir Opname'];
            if (dateVal) {
                const p = String(dateVal).trim().split('/');
                if (p.length === 3) {
                    const d = parseInt(p[0]);
                    const m = parseInt(p[1]);
                    const y = parseInt(p[2]);
                    const dt = new Date(y, m - 1, d);
                    if (dt.getTime() > latestTimestamp) {
                        latestTimestamp = dt.getTime();
                        latestDateStr = String(dateVal).trim();
                    }
                    if (y === tYear && m === tMonth) {
                        isDoneTargetMonth = true;
                    }
                }
            }
        });

        riwayat.forEach(function(r) {
            const dateVal = r['Tanggal'];
            if (dateVal) {
                const p = String(dateVal).trim().split('/');
                if (p.length === 3) {
                    const d = parseInt(p[0]);
                    const m = parseInt(p[1]);
                    const y = parseInt(p[2]);
                    const dt = new Date(y, m - 1, d);
                    if (dt.getTime() > latestTimestamp) {
                        latestTimestamp = dt.getTime();
                        latestDateStr = String(dateVal).trim();
                    }
                    if (y === tYear && m === tMonth) {
                        isDoneTargetMonth = true;
                    }
                }
            }
        });

        let opnameItemCount = 0;
        if (latestDateStr) {
            opnameItemCount = inv.filter(function(item) { return String(item['Terakhir Opname']).trim() === latestDateStr; }).length;
            if (opnameItemCount === 0 && riwayat.length > 0) {
                opnameItemCount = riwayat.filter(function(r) { return String(r['Tanggal']).trim() === latestDateStr; }).length;
            }
        }

        return {
            id: j.id,
            kodeDesa: j.kodeDesa,
            namaDesa: namaDesa,
            username: j.username,
            terakhirOpname: latestDateStr || 'Belum Pernah',
            sudahOpnameBulanIni: isDoneTargetMonth,
            opnameItemCount: opnameItemCount,
            riwayatCount: riwayat.length
        };
    });

    // Cache for 45 seconds
    try { cache.put(cacheKey, JSON.stringify(result), 45); } catch (e) { }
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
            sheetNames.forEach(function(sn) {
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
    const data = sheet.getDataRange().getDisplayValues();
    if (data.length <= 1) return [];

    let headers = data[0];
    if (sheetName === 'Stok Masuk') headers = ['ID Masuk', 'Tanggal', 'Nama Obat', 'Jumlah', 'Sumber Dana', 'Keterangan', 'Harga', 'Total', 'No. Batch', 'ED'];
    else if (sheetName === 'Stok Keluar') headers = ['ID Keluar', 'Tanggal', 'Nama Obat', 'Jumlah', 'Sumber Dana', 'Unit/Tujuan', 'No. Batch', 'ED'];
    const rows = data.slice(1);
    return rows.map(row => {
        let obj = {};
        headers.forEach((header, i) => {
            obj[header] = row[i];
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
        ss.getSheets().forEach(function(s) { sheetsMap[s.getName()] = s; });
    } catch (e) { }

    function fetchSheetData(sheetName) {
        const sheet = sheetsMap[sheetName] || ss.getSheetByName(sheetName);
        if (!sheet) return [];
        const data = sheet.getDataRange().getValues();
        if (data.length <= 1) return [];

        let headers = data[0].map(h => String(h || '').trim());
        if (sheetName === 'Stok Masuk') headers = ['ID Masuk', 'Tanggal', 'Nama Obat', 'Jumlah', 'Sumber Dana', 'Keterangan', 'Harga', 'Total', 'No. Batch', 'ED'];
        else if (sheetName === 'Stok Keluar') headers = ['ID Keluar', 'Tanggal', 'Nama Obat', 'Jumlah', 'Sumber Dana', 'Unit/Tujuan', 'No. Batch', 'ED'];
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
                obj[header] = val;
            });
            return obj;
        });
    }

    const result = {
        obatList: fetchSheetData('Inventori Obat'),
        customMenus: fetchSheetData('CustomMenus'),
        informasiList: fetchSheetData('Informasi'),
        stokKeluarList: fetchSheetData('Stok Keluar'),
        permintaanList: fetchSheetData('Permintaan Obat').map(item => {
            try {
                if (item['Detail Obat (JSON)'] && item['Detail Obat (JSON)'].trim().startsWith('[')) {
                    item['Detail Obat (JSON)'] = JSON.parse(item['Detail Obat (JSON)']);
                }
            } catch (e) {
                item['Detail Obat (JSON)'] = [];
            }
            return item;
        })
    };

    if (isAdmin) {
        result.stokMasukList = fetchSheetData('Stok Masuk');

        result.usersList = fetchSheetData('Users').map(u => ({
            username: u['Username'],
            nama: u['Nama Lengkap'],
            role: u['Role'],
            aksesMenu: u['Akses Menu']
        }));

        result.jejaringList = getJejaringList();
    }

    // 2. Simpan ke Cache (300 detik / 5 menit)
    try {
        cache.put(cacheKey, JSON.stringify(result), 300);
    } catch (e) { }

    return result;
}

// Fungsi untuk membersihkan cache (panggil saat ada perubahan data)
function clearDataCache() {
    const cache = CacheService.getScriptCache();
    cache.remove("GF_DATA_ADMIN");
    cache.remove("GF_DATA_PUBLIC");
    cache.remove("GF_JEJ_LIST");
    cache.remove("GF_JEJ_ALL_INV");

    // Clear current month opname status cache
    const now = new Date();
    const currentMonth = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
    cache.remove("GF_JEJ_OPNAME_STATUS_CURRENT");
    cache.remove("GF_JEJ_OPNAME_STATUS_" + currentMonth);
}

// Fungsi helper: Kurangi stok dari Rincian Batch di Inventori Obat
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

    // Kurangi dari batch yang sesuai (cocokkan No. Batch dan Sumber Dana secara case-insensitive)
    rincianArr = rincianArr.map(function (r) {
        if (sisa <= 0) return r; // Sudah selesai
        const rBatch = String(r.batch || r.Batch || r.noBatch || r['No. Batch'] || '').trim().toUpperCase();
        const rSumber = String(r.sumber || r.Sumber || r.sumberDana || 'APBD').trim().toUpperCase();
        if (rBatch === targetBatch && rSumber === targetSumber) {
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
    const edStr = String(ed || '').trim();

    // Cek apakah batch + sumber sudah ada (case-insensitive)
    const existing = rincianArr.find(function (r) {
        const rBatch = String(r.batch || r.Batch || r.noBatch || r['No. Batch'] || '').trim().toUpperCase();
        const rSumber = String(r.sumber || r.Sumber || r.sumberDana || 'APBD').trim().toUpperCase();
        return rBatch === batchUpper && rSumber === sumberUpper;
    });

    if (existing) {
        // Batch sudah ada: tambahkan ke jumlah yang sudah ada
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
        return { success: true, message: 'Obat berhasil ditambahkan!' };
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

        // Simpan riwayat masuk
        sheetMasuk.appendRow([newId, dateStr, data.namaObat, data.jumlah, data.sumberDana, data.keterangan, data.harga || '', data.total || '', data.noBatch || '', data.ed || '']);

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
                    const newRincian = addToRincianStok(sheetInventori, i + 1, data.noBatch, data.ed || '', data.jumlah, data.sumberDana, rowsInventori[i][7]);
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

    dataList.forEach(function(item) {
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
    return { success: deletedCount > 0, message: deletedCount > 0 ? deletedCount + ' riwayat dihapus dan stok dikembalikan!' : 'Data tidak ditemukan!' };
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
    const targetIds = Array.isArray(id) ? id : [id];
    let deletedCount = 0;

    // Reverse jejaring stock first
    reverseJejaringStock(targetIds);

    for (let i = rowsKeluar.length - 1; i >= 1; i--) {
        if (targetIds.includes(rowsKeluar[i][0])) {
            const namaObat = rowsKeluar[i][2];
            const jumlahBatal = parseInt(rowsKeluar[i][3]) || 0;
            const sumberDana = rowsKeluar[i][4];

            // Kembalikan stok inventori karena riwayat keluar dihapus (direfund)
            for (let j = 1; j < rowsInventori.length; j++) {
                if (String(rowsInventori[j][1]).trim() === String(namaObat).trim()) {
                    const isAPBD = sumberDana === 'APBD';
                    const colIndex = isAPBD ? 4 : 5; // D=4, E=5

                    const currentStokSource = parseInt(rowsInventori[j][colIndex - 1]) || 0;
                    const resultStok = currentStokSource + jumlahBatal;

                    sheetInventori.getRange(j + 1, colIndex).setValue(resultStok);
                    rowsInventori[j][colIndex - 1] = resultStok;

                    // Update Total
                    const stokAPBD = parseInt(rowsInventori[j][3]) || 0;
                    const stokJKN = parseInt(rowsInventori[j][4]) || 0;
                    sheetInventori.getRange(j + 1, 6).setValue(stokAPBD + stokJKN);

                    // Kembalikan juga ke Rincian Stok (Batch) jika ada batch
                    const noBatchRow = String(rowsKeluar[i][6] || '').trim();
                    const edRow = String(rowsKeluar[i][7] || '').trim();
                    if (noBatchRow && noBatchRow !== '-') {
                        const newRincian = addToRincianStok(sheetInventori, j + 1, noBatchRow, edRow, jumlahBatal, sumberDana, rowsInventori[j][7]);
                        if (newRincian !== undefined) {
                            rowsInventori[j][7] = newRincian;
                        }
                    }
                    break;
                }
            }

            sheetKeluar.deleteRow(i + 1);
            deletedCount++;
        }
    }

    SpreadsheetApp.flush();
    clearDataCache();
    return { success: deletedCount > 0, message: deletedCount > 0 ? deletedCount + ' riwayat dihapus dan stok dikembalikan!' : 'Data tidak ditemukan!' };
}

function saveStokKeluar(paramData) {
    // paramData: array of { idObat, namaObat, jumlah, sumberDana, unitTujuan }
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheetKeluar = ss.getSheetByName('Stok Keluar');
    const sheetInventori = ss.getSheetByName('Inventori Obat');

    const dataList = Array.isArray(paramData) ? paramData : [paramData];
    const rowsInventori = sheetInventori.getDataRange().getValues();

    dataList.forEach(data => {
        const jumlahKeluar = parseInt(data.jumlah) || 0;
        if (jumlahKeluar <= 0 || !data.idObat) return;

        const newId = 'OUT-' + new Date().getTime() + Math.floor(Math.random() * 1000);
        let dateStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy");
        if (data.tanggal) {
            const parts = data.tanggal.split('-');
            if (parts.length === 3) {
                dateStr = `${parts[2]}/${parts[1]}/${parts[0]}`;
            }
        }

        // Catat ke riwayat keluar
        sheetKeluar.appendRow([newId, dateStr, data.namaObat, jumlahKeluar, data.sumberDana, data.unitTujuan, data.noBatch || '', data.ed || '']);
        data.idKeluar = newId; // Save ID Keluar to the item object reference
        data.dateStr = dateStr;

        // Potong stok di inventori
        for (let i = 1; i < rowsInventori.length; i++) {
            if (String(rowsInventori[i][0]).trim() === String(data.idObat).trim()) {
                const isAPBD = data.sumberDana === 'APBD';
                const colIndex = isAPBD ? 4 : 5;

                const currentStok = parseInt(rowsInventori[i][colIndex - 1]) || 0;
                const resultStok = Math.max(0, currentStok - jumlahKeluar);
                rowsInventori[i][colIndex - 1] = resultStok;

                // Update Total (Column F = 6)
                const stokAPBD = parseInt(rowsInventori[i][3]) || 0;
                const stokJKN = parseInt(rowsInventori[i][4]) || 0;
                rowsInventori[i][5] = stokAPBD + stokJKN;

                // Kurangi juga dari Rincian Stok (Batch) jika batch dipilih
                if (data.noBatch && data.noBatch !== '-' && data.noBatch !== '') {
                    const newRincian = deductFromRincianStok(sheetInventori, i + 1, data.noBatch, jumlahKeluar, data.sumberDana, rowsInventori[i][7]);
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

    // Otomatis Sinkronisasi ke Apotek jika tujuan adalah User Apotek
    syncStockToPharmacy(dataList);

    // Otomatis Sinkronisasi ke Jejaring jika tujuan adalah Jejaring (local sheets)
    syncStockToJejaring(dataList);

    SpreadsheetApp.flush();
    clearDataCache();
    syncDrugsToJejaring(); // Sync to all jejaring
    return { success: true, message: 'Stok keluar berhasil dicatat!' };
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
    const cleanStr = function(str) {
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
            const users = getSheetData('Users');
            const matchedUser = users.find(u => String(u['Nama Lengkap'] || '').trim().toUpperCase() === destUpper);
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

    // Reverse jejaring stock first
    reverseJejaringStock(oldIds);
    const sheetKeluar = ss.getSheetByName('Stok Keluar');
    const sheetInventori = ss.getSheetByName('Inventori Obat');

    // 1. Hapus data lama dari riwayat
    const rowsKeluar = sheetKeluar.getDataRange().getValues();
    const targetIds = Array.isArray(oldIds) ? oldIds : [oldIds];
    for (let i = rowsKeluar.length - 1; i >= 1; i--) {
        if (targetIds.includes(rowsKeluar[i][0])) {
            sheetKeluar.deleteRow(i + 1);
        }
    }

    // 2. Kembalikan stok lama ke inventori
    const rowsInventori = sheetInventori.getDataRange().getValues();
    oldItems.forEach(oldItem => {
        const jumlahRefund = parseInt(oldItem.jumlah) || 0;
        if (jumlahRefund <= 0 || !oldItem.namaObat) return;

        for (let i = 1; i < rowsInventori.length; i++) {
            if (String(rowsInventori[i][1]).trim() === String(oldItem.namaObat).trim()) { // Kolom indeks 1 = 'Nama Obat'
                const isAPBD = oldItem.sumberDana === 'APBD';
                const colIndex = isAPBD ? 4 : 5; // D=4, E=5

                const currentStok = parseInt(rowsInventori[i][colIndex - 1]) || 0;
                const resultStok = currentStok + jumlahRefund;
                sheetInventori.getRange(i + 1, colIndex).setValue(resultStok);
                rowsInventori[i][colIndex - 1] = resultStok;

                const stokAPBD = parseInt(rowsInventori[i][3]) || 0;
                const stokJKN = parseInt(rowsInventori[i][4]) || 0;
                sheetInventori.getRange(i + 1, 6).setValue(stokAPBD + stokJKN);

                // Kembalikan juga ke Rincian Stok (Batch)
                const noBatchOld = String(oldItem.noBatch || '').trim();
                const edOld = String(oldItem.ed || '').trim();
                if (noBatchOld && noBatchOld !== '-') {
                    const newRincian = addToRincianStok(sheetInventori, i + 1, noBatchOld, edOld, jumlahRefund, oldItem.sumberDana, rowsInventori[i][7]);
                    if (newRincian !== undefined) {
                        rowsInventori[i][7] = newRincian;
                    }
                }
                break;
            }
        }
    });

    SpreadsheetApp.flush();

    // 3. Simpan data baru dengan memanggil saveStokKeluar lagi
    return saveStokKeluar(newPayload);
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
        try {
            item['Detail Obat (JSON)'] = JSON.parse(item['Detail Obat (JSON)']);
        } catch (e) {
            item['Detail Obat (JSON)'] = [];
        }
        return item;
    }).reverse();
}

function getDashboardStats() {
    const permintaan = getSheetData('Permintaan Obat');
    let pending = 0;
    let selesai = 0;

    permintaan.forEach(p => {
        if (p['Status'] === 'Selesai' || p['Status'] === 'Divalidasi') selesai++;
        else pending++;
    });

    return {
        pending: pending,
        selesai: selesai,
        total: pending + selesai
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

    // 1. Potong Stok Inventori & Catat Stok Keluar
    validatedItemsObj.forEach(item => {
        const jumlahDiberikan = parseInt(item.pemberian) || 0;
        if (jumlahDiberikan > 0 && item.idObat) {

            // Catat ke Sheet Stok Keluar
            const newIdKeluar = 'OUT-' + new Date().getTime() + Math.floor(Math.random() * 1000);
            item.idKeluar = newIdKeluar; // Save ID Keluar to the item object reference
            sheetKeluar.appendRow([newIdKeluar, dateStr, item.namaObat, jumlahDiberikan, item.sumberDana, unitTujuan, item.noBatch || '', item.ed || '']);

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
    for (let i = 1; i < reqRows.length; i++) {
        if (reqRows[i][0] == id) {
            sheetPermintaan.getRange(i + 1, 4).setValue(JSON.stringify(validatedItemsObj));
            sheetPermintaan.getRange(i + 1, 5).setValue('Selesai');

            // Sync stock to Jejaring if destination is a jejaring
            SpreadsheetApp.flush();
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

            return { success: true, message: 'Permintaan divalidasi, stok dikirim ke Jejaring!' };
        }
    }
    return { success: false, message: 'ID Permintaan tidak ditemukan.' };
}

function selesaikanPermintaan(id) {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Permintaan Obat');
    const rows = sheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
        if (rows[i][0] == id) {
            sheet.getRange(i + 1, 5).setValue('Selesai');
            return { success: true, message: 'Status permintaan diubah menjadi Selesai!' };
        }
    }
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
        'getJejaringStokMasuk',
        'saveStokOpnameJejaring',
        'getRiwayatOpname',
        'reverseJejaringStock',
        'getStokKeluarList',
        'deleteStokKeluar',
        'saveStokKeluar',
        'updateStokKeluar',
        'submitPermintaan',
        'getPermintaanList',
        'getDashboardStats',
        'validasiPermintaan',
        'selesaikanPermintaan',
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
        'getAllDataApotek',
        'saveResepToSheet',
        'saveStokMasukToSheet',
        'getWebAppUrl'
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

