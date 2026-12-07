            // Permintaan Admin Logic
            get laporanInventori() {
                if (this.currentPage !== 'admin-inventori') return this._cachedLaporanInventori || [];
                if (!this.filterBulanInventori) return [];
                const depKey = `${this.currentPage}_${this.filterBulanInventori}_${this.filterSatuTahun}_${this.searchObat}_${this.filterStokObat}_${this.filterKategoriObat}_${this._dataUpdateToken}`;
                if (this._laporanCacheKey === depKey && this._cachedLaporanInventori) {
                    return this._cachedLaporanInventori;
                }
                const [selYear, selMonth] = this.filterBulanInventori.split('-').map(Number);
                const isTahunan = this.filterSatuTahun;
                const calcMap = {};
                // Inisialisasi dari Stok Skrg (Live Stock)
                this.inventoriObat.forEach(o => {
                    if (!o || !o['Nama Obat']) return;
                    const nama = o['Nama Obat'];
                    let rincian = [];
                    try {
                        if (o['Rincian Stok']) rincian = JSON.parse(o['Rincian Stok']);
                    } catch (e) { }

                    calcMap[nama] = {
                        original: o,
                        nama: nama,
                        satuan: o['Satuan'],
                        liveAPBD: parseInt(o['Stok APBD']) || 0,
                        liveJKN: parseInt(o['Stok JKN']) || 0,
                        masukAPBD: 0, keluarAPBD: 0,
                        masukJKN: 0, keluarJKN: 0,
                        masukAfterAPBD: 0, keluarAfterAPBD: 0,
                        masukAfterJKN: 0, keluarAfterJKN: 0,
                        keterangan: o['Keterangan Obat'],
                        kategori: (o['Kategori'] || o['kategori'] || o[''] || '').trim(),
                        nearestBatch: '-',
                        nearestED: '-',
                        nearestSumber: '-'
                    };

                    if (rincian && rincian.length > 0) {
                        const validRincian = rincian.filter(r => r.ed && r.ed !== '-');
                        if (validRincian.length > 0) {
                            validRincian.sort((a, b) => {
                                const parseTime = (val) => {
                                    const norm = this.formatDateForInput(val);
                                    return norm ? new Date(norm).getTime() : Infinity;
                                };
                                return parseTime(a.ed) - parseTime(b.ed);
                            });
                            calcMap[nama].nearestBatch = validRincian[0].batch || '-';
                            calcMap[nama].nearestED = this.formatDisplayED(validRincian[0].ed);
                            calcMap[nama].nearestSumber = validRincian[0].sumber || '-';
                        }
                    }
                });

                let batchEdMap = {};

                // Parse Transaksi Masuk
                this.stokMasukList.forEach(sm => {
                    const nama = sm['Nama Obat'];
                    if (!calcMap[nama]) return;

                    // Hanya tambahkan ke batchEdMap jika belum ada rincian manual yang set nearestED
                    if (calcMap[nama].nearestED === '-') {
                        if (sm['ED'] && sm['ED'] !== '-') {
                            if (!batchEdMap[nama]) batchEdMap[nama] = [];
                            batchEdMap[nama].push({ batch: sm['No. Batch'], ed: sm['ED'], sumber: sm['Sumber Dana'] || '-' });
                        }
                    }

                    let y = 0, m = 0;
                    if (sm['Tanggal']) {
                        const [dStr, mStr, yStr] = sm['Tanggal'].split(' ')[0].split('/');
                        y = parseInt(yStr); m = parseInt(mStr);
                    }
                    const isAPBD = sm['Sumber Dana'] === 'APBD';
                    const qty = parseInt(sm['Jumlah']) || 0;

                    if (y === selYear && (isTahunan || m === selMonth)) {
                        if (isAPBD) calcMap[nama].masukAPBD += qty; else calcMap[nama].masukJKN += qty;
                    } else if (y > selYear || (y === selYear && !isTahunan && m > selMonth)) {
                        // Transaksi setelah bulan terpilih, kurangi untuk menyesuaikan live stok ke belakang
                        if (isAPBD) calcMap[nama].masukAfterAPBD += qty; else calcMap[nama].masukAfterJKN += qty;
                    }
                });

                Object.keys(batchEdMap).forEach(nama => {
                    if (batchEdMap[nama].length > 0 && calcMap[nama].nearestED === '-') {
                        batchEdMap[nama].sort((a, b) => {
                            const parseTime = (val) => {
                                const norm = this.formatDateForInput(val);
                                return norm ? new Date(norm).getTime() : Infinity;
                            };
                            return parseTime(a.ed) - parseTime(b.ed);
                        });
                        calcMap[nama].nearestBatch = batchEdMap[nama][0].batch || '-';
                        calcMap[nama].nearestED = this.formatDisplayED(batchEdMap[nama][0].ed);
                        calcMap[nama].nearestSumber = batchEdMap[nama][0].sumber || '-';
                    }
                });

                // Parse Transaksi Keluar
                this.stokKeluarList.forEach(sk => {
                    const nama = sk['Nama Obat'];
                    if (!calcMap[nama]) return;

                    let y = 0, m = 0;
                    if (sk['Tanggal']) {
                        const [dStr, mStr, yStr] = sk['Tanggal'].split(' ')[0].split('/');
                        y = parseInt(yStr); m = parseInt(mStr);
                    }
                    const isAPBD = sk['Sumber Dana'] === 'APBD';
                    const qty = parseInt(sk['Jumlah']) || 0;

                    if (y === selYear && (isTahunan || m === selMonth)) {
                        if (isAPBD) calcMap[nama].keluarAPBD += qty; else calcMap[nama].keluarJKN += qty;
                    } else if (y > selYear || (y === selYear && !isTahunan && m > selMonth)) {
                        if (isAPBD) calcMap[nama].keluarAfterAPBD += qty; else calcMap[nama].keluarAfterJKN += qty;
                    }
                });

                // Parse Catatan Obat ED / Rusak (ikut pengurang stok agar saldo Awal-Akhir akurat, terpisah dari Analisa Stok)
                (this.obatEdList || []).forEach(ed => {
                    const nama = ed['Nama Obat'];
                    if (!calcMap[nama]) return;

                    let y = 0, m = 0;
                    if (ed['Tanggal']) {
                        const [dStr, mStr, yStr] = String(ed['Tanggal']).split(' ')[0].split('/');
                        y = parseInt(yStr); m = parseInt(mStr);
                    }
                    const isAPBD = String(ed['Sumber Dana'] || 'APBD').trim().toUpperCase() === 'APBD';
                    const qty = parseInt(ed['Jumlah']) || 0;

                    if (y === selYear && (isTahunan || m === selMonth)) {
                        if (isAPBD) calcMap[nama].keluarAPBD += qty; else calcMap[nama].keluarJKN += qty;
                    } else if (y > selYear || (y === selYear && !isTahunan && m > selMonth)) {
                        if (isAPBD) calcMap[nama].keluarAfterAPBD += qty; else calcMap[nama].keluarAfterJKN += qty;
                    }
                });

                // Perhitungan Stok Awal dan Stok Akhir untuk bulan terpilih
                const result = Object.values(calcMap).map(item => {
                    // Stok Akhir = Live Stok - Transaksi Setelah Bulan Terpilih
                    // (rollback dari stok terkini ke kondisi akhir periode)
                    item.akhirAPBD = Math.max(0, item.liveAPBD - item.masukAfterAPBD + item.keluarAfterAPBD);
                    item.akhirJKN = Math.max(0, item.liveJKN - item.masukAfterJKN + item.keluarAfterJKN);

                    // Stok Awal = Stok Akhir - Masuk Bulan Ini + Keluar Bulan Ini
                    // (rollback ke awal periode, akhir bulan lalu = awal bulan ini)
                    item.awalAPBD = Math.max(0, item.akhirAPBD - item.masukAPBD + item.keluarAPBD);
                    item.awalJKN = Math.max(0, item.akhirJKN - item.masukJKN + item.keluarJKN);

                    item.totalAkhir = item.akhirAPBD + item.akhirJKN;
                    return item;
                }).filter(item => {
                    let isMatchSearch = true;
                    if (this.searchObat) {
                        isMatchSearch = item.nama.toLowerCase().includes(this.searchObat.toLowerCase());
                    }

                    let isMatchStok = true;
                    if (this.filterStokObat === 'tersedia') {
                        isMatchStok = item.totalAkhir > 0;
                    } else if (this.filterStokObat === 'kosong') {
                        isMatchStok = item.totalAkhir <= 0;
                    } else if (this.filterStokObat === 'ada_masuk') {
                        isMatchStok = (item.masukAPBD + item.masukJKN) > 0;
                    } else if (this.filterStokObat.startsWith('exp_')) {
                        const months = parseInt(this.filterStokObat.split('_')[1]) || 3;
                        if (item.nearestED === '-') {
                            isMatchStok = false;
                        } else {
                            try {
                                const edStr = this.formatDateForInput(item.nearestED);
                                if (!edStr) {
                                    isMatchStok = false;
                                } else {
                                    const edDate = new Date(edStr);
                                    const limitDate = new Date();
                                    limitDate.setMonth(limitDate.getMonth() + months);
                                    isMatchStok = edDate <= limitDate && item.totalAkhir > 0;
                                }
                            } catch (e) {
                                isMatchStok = false;
                            }
                        }
                    }

                    let isMatchKategori = true;
                    if (this.filterKategoriObat && this.filterKategoriObat !== 'semua') {
                        if (this.filterKategoriObat === 'tanpa_kategori') {
                            isMatchKategori = !item.kategori;
                        } else {
                            isMatchKategori = (item.kategori || '').toLowerCase() === this.filterKategoriObat.toLowerCase();
                        }
                    }

                    return isMatchSearch && isMatchStok && isMatchKategori;
                });
                this._laporanCacheKey = depKey;
                this._cachedLaporanInventori = result;
                return result;
            },

            get kategoriList() {
                if (!Array.isArray(this.inventoriObat)) return [];
                const setKat = new Set();
                const categoriesInOrder = [];
                this.inventoriObat.forEach(o => {
                    if (!o) return;
                    const k = (o['Kategori'] || o['kategori'] || o[''] || '').trim();
                    if (k && !setKat.has(k)) {
                        setKat.add(k);
                        categoriesInOrder.push(k);
                    }
                });
                return categoriesInOrder;
            },

            get groupedLaporanInventori() {
                const list = this.laporanInventori;
                if (!Array.isArray(list) || list.length === 0) return [];

                const groupsMap = {};
                const categoryOrder = [];

                list.forEach(item => {
                    const kat = (item.kategori || '').trim() || 'Lainnya / Tanpa Kategori';
                    if (!groupsMap[kat]) {
                        groupsMap[kat] = [];
                        categoryOrder.push(kat);
                    }
                    groupsMap[kat].push(item);
                });

                // Urutan kategori mengikuti urutan kemunculan di spreadsheet (tanpa sort abjad)
                const tanpaKatIdx = categoryOrder.indexOf('Lainnya / Tanpa Kategori');
                if (tanpaKatIdx !== -1 && tanpaKatIdx !== categoryOrder.length - 1) {
                    categoryOrder.splice(tanpaKatIdx, 1);
                    categoryOrder.push('Lainnya / Tanpa Kategori');
                }

                return categoryOrder.map(kat => ({
                    kategori: kat,
                    items: groupsMap[kat]
                }));
            },

            get flatGroupedLaporanInventori() {
                const groups = this.groupedLaporanInventori;
                if (!Array.isArray(groups) || groups.length === 0) return [];

                const flat = [];
                groups.forEach(g => {
                    flat.push({
                        _isGroupHeader: true,
                        kategori: g.kategori,
                        count: g.items.length
                    });
                    g.items.forEach(item => {
                        flat.push({
                            _isGroupHeader: false,
                            ...item
                        });
                    });
                });
                return flat;
            },

            // Tampilan Inventori Jejaring — Akumulasi Maju (Forward) per Obat
            // Karena jejaring TIDAK mencatat stok keluar formal (konsumsi ke pasien),
            // rumus rollback dari stok hidup (akhir = live - masukAfter + keluarAfter)
            // tidak bisa dipakai — menyebabkan stok negatif atau nol padahal ada masuk.
            // Solusi: mulai dari 0, akumulasi maju per obat secara kronologis.
            get laporanInventoriJejaring() {
                if (this.currentPage !== 'jejaring-inventori') return this._cachedLaporanJejaring || [];
                if (!this.filterBulanInventori) return [];
                const depKey = `jejaring_${this.filterBulanInventori}_${this.filterSatuTahun}_${this.searchObat}_${this.filterStokObat}_${this.filterKategoriObat}_${this._dataUpdateToken}`;
                if (this._laporanJejaringKey === depKey && this._cachedLaporanJejaring) {
                    return this._cachedLaporanJejaring;
                }
                const [selYear, selMonth] = this.filterBulanInventori.split('-').map(Number);
                const isTahunan = this.filterSatuTahun;
                const selectedKey = `${selYear}-${String(selMonth).padStart(2, '0')}`;

                // Helper parse tanggal dd/mm/yyyy -> { y, m }
                const parseDate = (str) => {
                    if (!str) return null;
                    const parts = str.split(' ')[0].split('/');
                    if (parts.length !== 3) return null;
                    return { y: parseInt(parts[2]), m: parseInt(parts[1]) };
                };

                // Kumpulkan transaksi per obat: { [nama]: [{ dateKey, masukAPBD, masukJKN, keluarAPBD, keluarJKN }] }
                const txByDrug = {};

                function addTx(nama, dateKey, masukAPBD, masukJKN, keluarAPBD, keluarJKN) {
                    if (!nama) return;
                    if (!txByDrug[nama]) txByDrug[nama] = [];
                    const existing = txByDrug[nama].find(t => t.dateKey === dateKey);
                    if (existing) {
                        existing.masukAPBD += masukAPBD || 0;
                        existing.masukJKN += masukJKN || 0;
                        existing.keluarAPBD += keluarAPBD || 0;
                        existing.keluarJKN += keluarJKN || 0;
                    } else {
                        txByDrug[nama].push({ dateKey, masukAPBD: masukAPBD || 0, masukJKN: masukJKN || 0, keluarAPBD: keluarAPBD || 0, keluarJKN: keluarJKN || 0 });
                    }
                }

                // Stok Masuk (SBBK dari Admin Gudang)
                this.jejaringStokMasukList.forEach(sm => {
                    const d = parseDate(sm['Tanggal']);
                    if (!d) return;
                    const dateKey = `${d.y}-${String(d.m).padStart(2, '0')}`;
                    const isAPBD = sm['Sumber Dana'] === 'APBD';
                    const qty = parseInt(sm['Jumlah']) || 0;
                    addTx(sm['Nama Obat'], dateKey, isAPBD ? qty : 0, !isAPBD ? qty : 0, 0, 0);
                });

                // Penyesuaian Stok Opname
                this.jejaringOpnameList.forEach(op => {
                    const d = parseDate(op['Tanggal']);
                    if (!d) return;
                    const dateKey = `${d.y}-${String(d.m).padStart(2, '0')}`;
                    const diffAPBD = (parseInt(op['Stok Nyata APBD']) || 0) - (parseInt(op['Stok Sistem APBD']) || 0);
                    const diffJKN = (parseInt(op['Stok Nyata JKN']) || 0) - (parseInt(op['Stok Sistem JKN']) || 0);
                    addTx(op['Nama Obat'], dateKey,
                        diffAPBD > 0 ? diffAPBD : 0, diffJKN > 0 ? diffJKN : 0,
                        diffAPBD < 0 ? Math.abs(diffAPBD) : 0, diffJKN < 0 ? Math.abs(diffJKN) : 0);
                });

                // Gabungkan catalog Master Obat Gudang dan Inventori Jejaring agar Jejaring selalu menampilkan katalog obat
                const drugMap = {};
                (this.inventoriObat || []).forEach(o => {
                    if (o && o['Nama Obat']) {
                        const namaKey = o['Nama Obat'].trim().toUpperCase();
                        drugMap[namaKey] = { 'Nama Obat': o['Nama Obat'], 'Satuan': o['Satuan'] || '', master: o };
                    }
                });
                (this.jejaringInventori || []).forEach(j => {
                    if (j && j['Nama Obat']) {
                        const namaKey = j['Nama Obat'].trim().toUpperCase();
                        if (!drugMap[namaKey]) {
                            drugMap[namaKey] = { 'Nama Obat': j['Nama Obat'], 'Satuan': j['Satuan'] || '', master: {} };
                        } else if (j['Satuan']) {
                            drugMap[namaKey].Satuan = j['Satuan'];
                        }
                    }
                });

                // Akumulasi maju per obat
                const result = [];
                Object.values(drugMap).forEach(j => {
                    const nama = j['Nama Obat'];
                    if (!nama) return;
                    const masterObat = j.master || {};
                    const drugTx = (txByDrug[nama.trim().toUpperCase()] || []).sort((a, b) => a.dateKey.localeCompare(b.dateKey));
                    const kat = ((masterObat['Kategori'] || masterObat['kategori'] || masterObat['KATEGORI'] || masterObat[8] || '').toString().trim()) || 'Lainnya / Tanpa Kategori';

                    let runAPBD = 0, runJKN = 0;
                    let totalMasukAPBD = 0, totalMasukJKN = 0;
                    let totalKeluarAPBD = 0, totalKeluarJKN = 0;
                    let foundSelected = false;

                    for (const tx of drugTx) {
                        const [y, m] = tx.dateKey.split('-').map(Number);

                        if (isTahunan) {
                            // Yearly: semua transaksi dalam tahun terpilih
                            if (y < selYear) {
                                runAPBD += tx.masukAPBD - tx.keluarAPBD;
                                runJKN += tx.masukJKN - tx.keluarJKN;
                            } else if (y === selYear) {
                                totalMasukAPBD += tx.masukAPBD;
                                totalMasukJKN += tx.masukJKN;
                                totalKeluarAPBD += tx.keluarAPBD;
                                totalKeluarJKN += tx.keluarJKN;
                                runAPBD += tx.masukAPBD - tx.keluarAPBD;
                                runJKN += tx.masukJKN - tx.keluarJKN;
                            }
                        } else {
                            // Monthly: transaksi sebelum bulan terpilih → stok awal
                            if (tx.dateKey < selectedKey) {
                                runAPBD += tx.masukAPBD - tx.keluarAPBD;
                                runJKN += tx.masukJKN - tx.keluarJKN;
                            } else if (tx.dateKey === selectedKey) {
                                foundSelected = true;
                                const awalAPBD = runAPBD;
                                const awalJKN = runJKN;
                                runAPBD += tx.masukAPBD - tx.keluarAPBD;
                                runJKN += tx.masukJKN - tx.keluarJKN;

                                result.push({
                                    original: masterObat,
                                    nama,
                                    kategori: kat,
                                    satuan: j['Satuan'] || masterObat['Satuan'] || '-',
                                    awalAPBD, awalJKN,
                                    masukAPBD: tx.masukAPBD, masukJKN: tx.masukJKN,
                                    keluarAPBD: tx.keluarAPBD, keluarJKN: tx.keluarJKN,
                                    akhirAPBD: runAPBD, akhirJKN: runJKN,
                                    totalAkhir: runAPBD + runJKN,
                                    stokGudang: this.getPublicTotalStok(masterObat),
                                    keterangan: masterObat['Keterangan Obat'] || '',
                                    nearestBatch: '-', nearestED: '-', nearestSumber: '-'
                                });
                            }
                        }
                    }

                    if (isTahunan) {
                        // Yearly: satu baris per obat total setahun
                        const awalAPBD = runAPBD - totalMasukAPBD + totalKeluarAPBD;
                        const awalJKN = runJKN - totalMasukJKN + totalKeluarJKN;
                        result.push({
                            original: masterObat,
                            nama,
                            kategori: kat,
                            satuan: j['Satuan'] || masterObat['Satuan'] || '-',
                            awalAPBD: Math.max(0, awalAPBD), awalJKN: Math.max(0, awalJKN),
                            masukAPBD: totalMasukAPBD, masukJKN: totalMasukJKN,
                            keluarAPBD: totalKeluarAPBD, keluarJKN: totalKeluarJKN,
                            akhirAPBD: runAPBD, akhirJKN: runJKN,
                            totalAkhir: runAPBD + runJKN,
                            stokGudang: this.getPublicTotalStok(masterObat),
                            keterangan: masterObat['Keterangan Obat'] || '',
                            nearestBatch: '-', nearestED: '-', nearestSumber: '-'
                        });
                    } else if (!foundSelected) {
                        // Tidak ada transaksi di bulan terpilih, tampilkan stok apa adanya
                        result.push({
                            original: masterObat,
                            nama,
                            kategori: kat,
                            satuan: j['Satuan'] || masterObat['Satuan'] || '-',
                            awalAPBD: runAPBD, awalJKN: runJKN,
                            masukAPBD: 0, masukJKN: 0,
                            keluarAPBD: 0, keluarJKN: 0,
                            akhirAPBD: runAPBD, akhirJKN: runJKN,
                            totalAkhir: runAPBD + runJKN,
                            stokGudang: this.getPublicTotalStok(masterObat),
                            keterangan: masterObat['Keterangan Obat'] || '',
                            nearestBatch: '-', nearestED: '-', nearestSumber: '-'
                        });
                    }
                });

                const finalResult = result.filter(item => {
                    let isMatchSearch = true;
                    if (this.searchObat) isMatchSearch = item.nama.toLowerCase().includes(this.searchObat.toLowerCase());
                    let isMatchStok = true;
                    if (this.filterStokObat === 'tersedia') isMatchStok = item.totalAkhir > 0;
                    else if (this.filterStokObat === 'kosong') isMatchStok = item.totalAkhir <= 0;
                    else if (this.filterStokObat === 'ada_masuk') isMatchStok = (item.masukAPBD + item.masukJKN) > 0;

                    let isMatchKategori = true;
                    if (this.filterKategoriObat && this.filterKategoriObat !== 'semua') {
                        if (this.filterKategoriObat === 'tanpa_kategori') {
                            isMatchKategori = !item.kategori || item.kategori === 'Lainnya / Tanpa Kategori';
                        } else {
                            isMatchKategori = (item.kategori || '').toLowerCase() === this.filterKategoriObat.toLowerCase();
                        }
                    }
                    return isMatchSearch && isMatchStok && isMatchKategori;
                });

                this._laporanJejaringKey = depKey;
                this._cachedLaporanJejaring = finalResult;
                return finalResult;
            },

            get groupedLaporanInventoriJejaring() {
                const list = this.laporanInventoriJejaring;
                if (!Array.isArray(list) || list.length === 0) return [];

                const groupsMap = {};
                const categoryOrder = [];

                list.forEach(item => {
                    const kat = (item.kategori || '').trim() || 'Lainnya / Tanpa Kategori';
                    if (!groupsMap[kat]) {
                        groupsMap[kat] = [];
                        categoryOrder.push(kat);
                    }
                    groupsMap[kat].push(item);
                });

                const getKatIndex = (k) => {
                    const idx = (this.kategoriList || []).indexOf(k);
                    return idx === -1 ? 999999 : idx;
                };
                categoryOrder.sort((a, b) => getKatIndex(a) - getKatIndex(b));

                const tanpaKatIdx = categoryOrder.indexOf('Lainnya / Tanpa Kategori');
                if (tanpaKatIdx !== -1 && tanpaKatIdx !== categoryOrder.length - 1) {
                    categoryOrder.splice(tanpaKatIdx, 1);
                    categoryOrder.push('Lainnya / Tanpa Kategori');
                }

                return categoryOrder.map(kat => ({
                    kategori: kat,
                    items: groupsMap[kat]
                }));
            },

            get flatGroupedLaporanInventoriJejaring() {
                const groups = this.groupedLaporanInventoriJejaring;
                if (!Array.isArray(groups) || groups.length === 0) return [];

                const flat = [];
                groups.forEach(g => {
                    flat.push({
                        _isGroupHeader: true,
                        kategori: g.kategori,
                        count: g.items.length
                    });
                    g.items.forEach(item => {
                        flat.push({
                            _isGroupHeader: false,
                            ...item
                        });
                    });
                });
                return flat;
            },

            // Analisa Stok: hitung total keluar dalam N bulan ke belakang vs stok terkini
            get analisaStok() {
                if (this.currentPage !== 'admin-analisa-stok') return [];
                const mode = this.filterAnalisaBulan;

                // Tentukan range bulan yang masuk hitungan
                const today = new Date();
                const currentYear = today.getFullYear();
                const months = [];

                if (mode === 'tahunan') {
                    // Semua bulan dalam tahun ini
                    for (let i = 0; i < 12; i++) {
                        const d = new Date(currentYear, i, 1);
                        months.push({ y: d.getFullYear(), m: d.getMonth() + 1 });
                    }
                } else {
                    const nBulan = parseInt(mode) || 1;
                    for (let i = 0; i < nBulan; i++) {
                        const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
                        months.push({ y: d.getFullYear(), m: d.getMonth() + 1 });
                    }
                }

                // Hitung total keluar per obat dalam range bulan tsb
                const keluarMap = {};
                this.stokKeluarList.forEach(sk => {
                    const nama = sk['Nama Obat'];
                    if (!nama) return;
                    let y = 0, m = 0;
                    if (sk['Tanggal']) {
                        const parts = sk['Tanggal'].split(' ')[0].split('/');
                        if (parts.length === 3) { y = parseInt(parts[2]); m = parseInt(parts[1]); }
                    }
                    const match = months.some(mo => mo.y === y && mo.m === m);
                    if (!match) return;
                    const qty = parseInt(sk['Jumlah']) || 0;
                    keluarMap[nama] = (keluarMap[nama] || 0) + qty;
                });

                const jenis = this.filterAnalisaJenis;
                const result = this.inventoriObat
                    .map(o => {
                        const nama = o['Nama Obat'];
                        const liveTotal = (parseInt(o['Stok APBD']) || 0) + (parseInt(o['Stok JKN']) || 0);
                        const totalKeluar = keluarMap[nama] || 0;
                        const needed = Math.max(0, totalKeluar - liveTotal);
                        return { nama, satuan: o['Satuan'], liveTotal, totalKeluar, needed };
                    })
                    .filter(item => {
                        if (jenis === 'kekurangan') return item.needed > 0;
                        if (jenis === 'kosong_aktif') return item.liveTotal === 0 && item.totalKeluar > 0;
                        if (jenis === 'aman') return item.needed === 0 && item.totalKeluar > 0;
                        return true; // 'semua'
                    })
                    .sort((a, b) => {
                        if (jenis === 'kekurangan') return b.needed - a.needed;
                        return b.totalKeluar - a.totalKeluar;
                    });
                return result;
            },

            get filteredAnalisaStok() {
                const data = this.analisaStok;
                if (!this.searchObat) return data;
                const q = this.searchObat.toLowerCase();
                return data.filter(item => item.nama.toLowerCase().includes(q));
            },

            get filteredLaporanPenerimaan() {
                if (this.currentPage !== 'admin-laporan-penerimaan') return [];

                const depKey = `${this.activeTabPenerimaan}_${this.filterBulanAwalPenerimaan}_${this.filterBulanAkhirPenerimaan}_${this.searchLaporanPenerimaan}_${this._dataUpdateToken}`;
                if (this._cachedFilteredLaporanPenerimaanDep === depKey && this._cachedFilteredLaporanPenerimaan) {
                    return this._cachedFilteredLaporanPenerimaan;
                }

                // Map urutan master inventori obat
                const orderMap = {};
                if (Array.isArray(this.inventoriObat)) {
                    this.inventoriObat.forEach((ob, idx) => {
                        if (ob && ob['Nama Obat']) {
                            orderMap[String(ob['Nama Obat']).trim().toUpperCase()] = idx;
                        }
                    });
                }

                const list = [];
                const search = (this.searchLaporanPenerimaan || '').toLowerCase().trim();
                const tab = this.activeTabPenerimaan;

                let startYM = null;
                if (this.filterBulanAwalPenerimaan) {
                    const parts = this.filterBulanAwalPenerimaan.split('-');
                    if (parts.length === 2) {
                        startYM = parseInt(parts[0]) * 100 + parseInt(parts[1]);
                    }
                }

                let endYM = null;
                if (this.filterBulanAkhirPenerimaan) {
                    const parts = this.filterBulanAkhirPenerimaan.split('-');
                    if (parts.length === 2) {
                        endYM = parseInt(parts[0]) * 100 + parseInt(parts[1]);
                    }
                }

                // Jika user memilih bulan awal > bulan akhir, balik batasnya
                if (startYM && endYM && startYM > endYM) {
                    const temp = startYM;
                    startYM = endYM;
                    endYM = temp;
                }

                if (Array.isArray(this.stokMasukList)) {
                    this.stokMasukList.forEach((sm, smIdx) => {
                        const sDana = (sm['Sumber Dana'] || 'APBD').trim().toUpperCase();

                        // Filter Tab APBD / JKN / SEMUA
                        if (tab === 'APBD' && sDana !== 'APBD') return;
                        if (tab === 'JKN' && sDana !== 'JKN') return;

                        // Filter Range Bulan (Awal s/d Akhir)
                        if ((startYM || endYM) && sm['Tanggal']) {
                            const dateParts = String(sm['Tanggal']).split(' ')[0].split('/');
                            if (dateParts.length === 3) {
                                const dYear = parseInt(dateParts[2]);
                                const dMonth = parseInt(dateParts[1]);
                                const ymValue = dYear * 100 + dMonth;

                                if (startYM && ymValue < startYM) return;
                                if (endYM && ymValue > endYM) return;
                            }
                        }

                        const namaObat = String(sm['Nama Obat'] || '').trim();
                        const noBatch = String(sm['No. Batch'] || '').trim();
                        const penyedia = String(sm['Keterangan'] || '').trim();

                        // Filter Search text
                        if (search) {
                            const matchNama = namaObat.toLowerCase().includes(search);
                            const matchBatch = noBatch.toLowerCase().includes(search);
                            const matchPenyedia = penyedia.toLowerCase().includes(search);
                            if (!matchNama && !matchBatch && !matchPenyedia) return;
                        }

                        const jumlah = parseInt(sm['Jumlah']) || 0;
                        const harga = this.parseNumberSafe(sm['Harga']) || 0;
                        let total = this.parseNumberSafe(sm['Total']);
                        if (!total || total <= 0) {
                            total = jumlah * harga;
                        }

                        const upperNama = namaObat.toUpperCase();
                        const orderIndex = orderMap[upperNama] !== undefined ? orderMap[upperNama] : 999999;

                        list.push({
                            id: sm['ID Masuk'] || ('SM-' + smIdx),
                            namaObat: namaObat,
                            jumlah: jumlah,
                            harga: harga,
                            total: total,
                            noBatch: noBatch || '-',
                            ed: this.formatDisplayED(sm['ED']),
                            tanggal: sm['Tanggal'] || '-',
                            penyedia: penyedia || '-',
                            sumberDana: sDana,
                            orderIndex: orderIndex,
                            smIdx: smIdx
                        });
                    });
                }

                // Sort: Urut berdasarkan posisi di master inventori obat, lalu urutan transaksi
                list.sort((a, b) => {
                    if (a.orderIndex !== b.orderIndex) {
                        return a.orderIndex - b.orderIndex;
                    }
                    return a.smIdx - b.smIdx;
                });

                // Assign nomor urut 1, 2, 3...
                list.forEach((item, index) => {
                    item.no = index + 1;
                });

                this._cachedFilteredLaporanPenerimaanDep = depKey;
                this._cachedFilteredLaporanPenerimaan = list;
                return list;
            },

            get statsLaporanPenerimaan() {
                const list = this.filteredLaporanPenerimaan;
                const totalItem = list.length;
                let totalJumlah = 0;
                let totalNominal = 0;
                const uniqueObat = new Set();

                list.forEach(item => {
                    totalJumlah += item.jumlah;
                    totalNominal += item.total;
                    if (item.namaObat) uniqueObat.add(item.namaObat);
                });

                return {
                    totalItem,
                    totalJumlah,
                    totalNominal,
                    totalObatUnik: uniqueObat.size
                };
            },

            getPeriodeLaporanPenerimaanText() {
                if (this.filterBulanAwalPenerimaan && this.filterBulanAkhirPenerimaan) {
                    if (this.filterBulanAwalPenerimaan === this.filterBulanAkhirPenerimaan) {
                        return 'Bulan ' + this.getMonthName(this.filterBulanAwalPenerimaan);
                    }
                    return `Periode ${this.getMonthName(this.filterBulanAwalPenerimaan)} s/d ${this.getMonthName(this.filterBulanAkhirPenerimaan)}`;
                }
                if (this.filterBulanAwalPenerimaan) {
                    return `Mulai ${this.getMonthName(this.filterBulanAwalPenerimaan)}`;
                }
                if (this.filterBulanAkhirPenerimaan) {
                    return `Sampai ${this.getMonthName(this.filterBulanAkhirPenerimaan)}`;
                }
                return 'Semua Periode';
            },

            exportLaporanPenerimaanExcel() {
                const list = this.filteredLaporanPenerimaan;
                if (!list || list.length === 0) {
                    if (typeof Swal !== 'undefined') {
                        Swal.fire({ icon: 'warning', title: 'Data Kosong', text: 'Tidak ada data penerimaan obat untuk diexport.' });
                    } else {
                        alert('Tidak ada data penerimaan obat untuk diexport.');
                    }
                    return;
                }

                let tabName = this.activeTabPenerimaan || 'APBD';
                let periodeStr = this.getPeriodeLaporanPenerimaanText();

                let tableHtml = `
                    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
                    <head>
                        <meta charset="utf-8">
                        <!--[if gte mso 9]>
                        <xml>
                            <x:ExcelWorkbook>
                                <x:ExcelWorksheets>
                                    <x:ExcelWorksheet>
                                        <x:Name>Laporan Penerimaan ${tabName}</x:Name>
                                        <x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions>
                                    </x:ExcelWorksheet>
                                </x:ExcelWorksheets>
                            </x:ExcelWorkbook>
                        </xml>
                        <![endif]-->
                        <style>
                            table { border-collapse: collapse; width: 100%; font-family: Arial, sans-serif; font-size: 11pt; }
                            th, td { border: 1px solid #cccccc; padding: 6px 10px; text-align: left; }
                            th { background-color: #2563eb; color: #ffffff; font-weight: bold; text-align: center; }
                            .text-center { text-align: center; }
                            .text-right { text-align: right; }
                            .num-fmt { mso-number-format:"\\#\\,\\#\\#0"; }
                            .header-title { font-size: 14pt; font-weight: bold; text-align: center; margin-bottom: 4px; }
                            .header-sub { font-size: 11pt; text-align: center; margin-bottom: 15px; color: #475569; }
                            .tfoot-total { font-weight: bold; background-color: #f1f5f9; }
                        </style>
                    </head>
                    <body>
                        <div class="header-title">LAPORAN PENERIMAAN / STOK MASUK OBAT (${tabName})</div>
                        <div class="header-sub">PUSKESMAS SEKAR - ${periodeStr}</div>
                        <table>
                            <thead>
                                <tr>
                                    <th style="width: 40px;">No</th>
                                    <th style="width: 250px;">Nama Obat</th>
                                    <th style="width: 90px;">Jumlah Masuk</th>
                                    <th style="width: 120px;">Harga Satuan (Rp)</th>
                                    <th style="width: 130px;">Total Nominal (Rp)</th>
                                    <th style="width: 100px;">No. Batch</th>
                                    <th style="width: 90px;">ED</th>
                                    <th style="width: 100px;">Tanggal Masuk</th>
                                    <th style="width: 180px;">Penyedia / Keterangan</th>
                                    <th style="width: 90px;">Sumber Dana</th>
                                </tr>
                            </thead>
                            <tbody>
                `;

                list.forEach(item => {
                    tableHtml += `
                        <tr>
                            <td class="text-center">${item.no}</td>
                            <td>${item.namaObat || ''}</td>
                            <td class="text-center num-fmt">${item.jumlah || 0}</td>
                            <td class="text-right num-fmt">${item.harga || 0}</td>
                            <td class="text-right num-fmt">${item.total || 0}</td>
                            <td class="text-center">${item.noBatch || '-'}</td>
                            <td class="text-center">${item.ed || '-'}</td>
                            <td class="text-center">${item.tanggal || '-'}</td>
                            <td>${item.penyedia || '-'}</td>
                            <td class="text-center">${item.sumberDana || 'APBD'}</td>
                        </tr>
                    `;
                });

                const stats = this.statsLaporanPenerimaan;
                tableHtml += `
                            </tbody>
                            <tfoot>
                                <tr class="tfoot-total">
                                    <td colspan="2" class="text-right">TOTAL KESELURUHAN:</td>
                                    <td class="text-center num-fmt">${stats.totalJumlah || 0}</td>
                                    <td></td>
                                    <td class="text-right num-fmt">${stats.totalNominal || 0}</td>
                                    <td colspan="5"></td>
                                </tr>
                            </tfoot>
                        </table>
                    </body>
                    </html>
                `;

                const blob = new Blob(['\ufeff' + tableHtml], { type: 'application/vnd.ms-excel' });
                const link = document.createElement("a");
                link.href = URL.createObjectURL(blob);
                let fileName = `Laporan_Penerimaan_${tabName}_${this.filterBulanLaporanPenerimaan || 'Semua'}_${new Date().toISOString().slice(0, 10)}.xls`;
                link.download = fileName;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
            },

            generateLaporanPenerimaanHtml() {
                const tabName = this.activeTabPenerimaan || 'Umum';
                const periodeText = this.getPeriodeLaporanPenerimaanText();
                const list = this.filteredLaporanPenerimaan || [];
                const stats = this.statsLaporanPenerimaan || { totalJumlah: 0, totalNominal: 0 };

                let rowsHtml = '';
                list.forEach(item => {
                    rowsHtml += `
                        <tr style="border: 1px solid black; page-break-inside: avoid; break-inside: avoid;">
                            <td style="border: 1px solid black; padding: 6px 8px; text-align: center;">${item.no}</td>
                            <td style="border: 1px solid black; padding: 6px 8px;">${item.namaObat || ''}</td>
                            <td style="border: 1px solid black; padding: 6px 8px; text-align: center;">${item.jumlah || 0}</td>
                            <td style="border: 1px solid black; padding: 6px 8px; text-align: right;">${(item.harga || 0).toLocaleString('id-ID')}</td>
                            <td style="border: 1px solid black; padding: 6px 8px; text-align: right;">${(item.total || 0).toLocaleString('id-ID')}</td>
                            <td style="border: 1px solid black; padding: 6px 8px; text-align: center;">${item.noBatch || '-'}</td>
                            <td style="border: 1px solid black; padding: 6px 8px; text-align: center;">${item.ed || '-'}</td>
                            <td style="border: 1px solid black; padding: 6px 8px; text-align: center;">${item.tanggal || ''}</td>
                            <td style="border: 1px solid black; padding: 6px 8px;">${item.penyedia || ''}</td>
                        </tr>
                    `;
                });

                return `
                    <!DOCTYPE html>
                    <html>
                    <head>
                        <title>Laporan Penerimaan Obat - ${tabName}</title>
                        <style>
                            @page { size: portrait; margin: 10mm 12mm; }
                            * { box-sizing: border-box; }
                            body { font-family: 'Times New Roman', serif; background: #fff; color: #000; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                            table { width: 100%; border-collapse: collapse; margin-bottom: 25px; font-size: 13px; }
                            th, td { border: 1px solid black; padding: 6px 8px; }
                            thead th { font-weight: bold; text-align: center; background-color: #f0f0f0; }
                            thead { display: table-header-group; }
                            tfoot { display: table-footer-group; }
                            tr { page-break-inside: avoid; break-inside: avoid; }
                            .signature-table { border: none !important; margin-top: 30px; font-size: 14px; page-break-inside: avoid; break-inside: avoid; }
                            .signature-table td { border: none !important; text-align: center; vertical-align: top; width: 50%; }
                        </style>
                    </head>
                    <body>
                        <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 4px double black; padding-bottom: 10px; margin-bottom: 20px;">
                            <div style="width: 80px; flex-shrink: 0;"><img src="https://lh3.googleusercontent.com/u/0/d/1OcAlBObUw6Xa_tU5mAx8U2lLv55VDtyw" alt="Logo Pemkab" style="width: 100%; height: auto;"></div>
                            <div style="flex-grow: 1; text-align: center; padding: 0 15px;">
                                <h1 style="font-size: 20px; font-weight: bold; margin: 0; line-height: 1.2;">${this.appSettings.pemerintahKabupaten || 'PEMERINTAH KABUPATEN BOJONEGORO'}</h1>
                                <h2 style="font-size: 18px; font-weight: bold; margin: 2px 0; line-height: 1.2;">${this.appSettings.dinasKesehatan || 'DINAS KESEHATAN'}</h2>
                                <h2 style="font-size: 18px; font-weight: bold; margin: 2px 0 5px 0; line-height: 1.2;">${this.appSettings.namaPuskesmas || 'PUSKESMAS SEKAR'}</h2>
                                <p style="margin: 0; font-size: 12px;">${this.appSettings.alamatPuskesmas || 'Jl. Raya Sekar No. 01 Kec. Sekar - Bojonegoro'}</p>
                            </div>
                            <div style="width: 80px; flex-shrink: 0;"><img src="https://lh3.googleusercontent.com/u/0/d/1DXv6uRXIm4gJ_uCtvAYb2r_qBx39UHn4" alt="Logo Bakti Husada" style="width: 100%; height: auto;"></div>
                        </div>

                        <div style="text-align: center; margin-bottom: 20px;">
                            <h3 style="font-size: 16px; font-weight: bold; text-transform: uppercase; margin: 0;">
                                LAPORAN PENERIMAAN / STOK MASUK OBAT (${tabName})
                            </h3>
                            <p style="font-size: 13px; margin-top: 5px; font-weight: bold;">${periodeText}</p>
                        </div>

                        <table>
                            <thead>
                                <tr>
                                    <th style="width: 30px;">No</th>
                                    <th>Nama Obat</th>
                                    <th style="width: 70px;">Jumlah</th>
                                    <th style="width: 90px;">Harga (Rp)</th>
                                    <th style="width: 100px;">Total (Rp)</th>
                                    <th style="width: 90px;">No. Batch</th>
                                    <th style="width: 80px;">ED</th>
                                    <th style="width: 80px;">Tanggal</th>
                                    <th>Penyedia</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${rowsHtml}
                            </tbody>
                            <tfoot>
                                <tr style="font-weight: bold;">
                                    <td colspan="2" style="text-align: right;">TOTAL:</td>
                                    <td style="text-align: center;">${stats.totalJumlah.toLocaleString('id-ID')}</td>
                                    <td></td>
                                    <td style="text-align: right;">${stats.totalNominal.toLocaleString('id-ID')}</td>
                                    <td colspan="4"></td>
                                </tr>
                            </tfoot>
                        </table>

                        <table class="signature-table">
                            <tr>
                                <td>
                                    Mengetahui,<br>${this.appSettings.jabatanKepalaPuskesmas || 'Kepala Puskesmas'}<br><br><br><br>
                                    <span style="font-weight: bold; text-decoration: underline;">${this.appSettings.namaKepalaPuskesmas || 'SUKIR, S.Kep, Ns,. M.M'}</span><br>
                                    ${this.appSettings.nipKepalaPuskesmas ? 'NIP. ' + this.appSettings.nipKepalaPuskesmas : ''}
                                </td>
                                <td>
                                    ${this.appSettings.jabatanPetugas || 'Petugas Gudang Farmasi'},<br><br><br><br><br>
                                    <span style="font-weight: bold; text-decoration: underline;">${this.appSettings.namaPetugas || 'TEGUH BUDIONO'}</span>
                                    ${this.appSettings.nipPetugas ? '<br>NIP. ' + this.appSettings.nipPetugas : ''}
                                </td>
                            </tr>
                        </table>
                    </body>
                    </html>
                `;
            },

            printLaporanPenerimaan() {
                const html = this.generateLaporanPenerimaanHtml();
                this.printHtmlViaIframe(html);
            },