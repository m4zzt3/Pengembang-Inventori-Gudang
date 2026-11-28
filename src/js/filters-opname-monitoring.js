            getPublicTotalStok(obat) {
                const apbd = parseInt(obat['Stok APBD']) || 0;
                const jkn = parseInt(obat['Stok JKN']) || 0;
                const cal = apbd + jkn;
                const t = parseInt(obat['Total Stok']);
                return isNaN(t) ? cal : cal > t ? cal : t;
            },

            get filteredPublicObat() {
                if (this.currentPage !== 'public-inventori') return this._cachedFilteredPublicObat || [];
                const depKey = `${this.currentPage}_${this.searchPublicObat}_${this.filterPublicStatus}_${this._dataUpdateToken}`;
                if (this._publicObatCacheKey === depKey && this._cachedFilteredPublicObat) {
                    return this._cachedFilteredPublicObat;
                }
                const result = this.inventoriObat.filter(item => {
                    let isMatchSearch = true;
                    if (this.searchPublicObat) {
                        isMatchSearch = String(item['Nama Obat'] || '').toLowerCase().includes(this.searchPublicObat.toLowerCase());
                    }

                    let isMatchStok = true;
                    const totalStok = item._totalStok !== undefined ? item._totalStok : this.getPublicTotalStok(item);
                    if (this.filterPublicStatus === 'tersedia') {
                        isMatchStok = totalStok > 0;
                    } else if (this.filterPublicStatus === 'kosong') {
                        isMatchStok = totalStok <= 0;
                    }

                    return isMatchSearch && isMatchStok;
                });
                this._publicObatCacheKey = depKey;
                this._cachedFilteredPublicObat = result;
                return result;
            },

            get groupedStokMasuk() {
                if (this.currentPage !== 'admin-stok-masuk') return this._cachedGroupedStokMasuk || [];
                const depKey = `${this.currentPage}_${this._dataUpdateToken}`;
                if (this._groupedStokMasukKey === depKey && this._cachedGroupedStokMasuk) {
                    return this._cachedGroupedStokMasuk;
                }
                const groups = {};
                this.stokMasukList.forEach(item => {
                    const key = item['Tanggal'] + '|' + (item['Keterangan'] || '');
                    if (!groups[key]) {
                        groups[key] = {
                            tanggal: item['Tanggal'],
                            keterangan: item['Keterangan'],
                            totalItems: 0,
                            obatList: [],
                            allIds: []
                        };
                    }
                    groups[key].obatList.push(item);
                    groups[key].allIds.push(item['ID Masuk']);
                    groups[key].totalItems += parseInt(item['Jumlah']) || 0;
                });
                const result = Object.values(groups);

                // Sort by descending date
                result.sort((a, b) => {
                    const parseDate = (dStr) => {
                        if (!dStr) return 0;
                        const parts = dStr.split(' ');
                        const [d, m, y] = parts[0].split('/');
                        const [hr, min, sec] = (parts[1] || '00:00:00').split(':');
                        return new Date(y, m - 1, d, hr || 0, min || 0, sec || 0).getTime();
                    };
                    return parseDate(b.tanggal) - parseDate(a.tanggal);
                });

                this._groupedStokMasukKey = depKey;
                this._cachedGroupedStokMasuk = result;
                return result;
            },
            get groupedStokKeluar() {
                if (this.currentPage !== 'admin-stok-keluar' && this.currentPage !== 'public-sbbk' && this.currentPage !== 'jejaring-sbbk') return this._cachedGroupedStokKeluar || [];
                const depKey = `${this.currentPage}_${this._dataUpdateToken}`;
                if (this._groupedStokKeluarKey === depKey && this._cachedGroupedStokKeluar) {
                    return this._cachedGroupedStokKeluar;
                }
                const groups = {};
                let sourceList = this.stokKeluarList;
                if (this.currentPage === 'jejaring-sbbk') {
                    sourceList = this.jejaringStokMasukList.map(sm => ({
                        'Tanggal': sm['Tanggal'],
                        'Unit/Tujuan': sm['Penerima'] || sm['Nama Desa'] || sm['unit/jejaring'] || this.loginData.currentNama || 'Jejaring',
                        'Pengirim': sm['Pengirim'] || 'Gudang Farmasi Puskesmas Sekar',
                        'ID Keluar': sm['ID Masuk'],
                        'Nama Obat': sm['Nama Obat'],
                        'Jumlah': sm['Jumlah'],
                        'Sumber Dana': sm['Sumber Dana'],
                        'No SBBK': sm['No SBBK'],
                        'No. Batch': sm['No. Batch'] || sm['noBatch'] || sm['No Batch'] || '',
                        'ED': sm['ED'] || sm['ed'] || ''
                    }));
                }
                sourceList.forEach(item => {
                    const key = item['Tanggal'] + '|' + (item['Unit/Tujuan'] || '');
                    if (!groups[key]) {
                        groups[key] = {
                            tanggal: item['Tanggal'],
                            unitTujuan: item['Unit/Tujuan'],
                            pengirim: item['Pengirim'] || 'Gudang Farmasi Puskesmas Sekar',
                            totalItems: 0,
                            obatList: [],
                            allIds: []
                        };
                    }
                    groups[key].obatList.push(item);
                    groups[key].allIds.push(item['ID Keluar']);
                    groups[key].totalItems += parseInt(item['Jumlah']) || 0;
                });
                const result = Object.values(groups);

                // Sort by descending date
                result.sort((a, b) => {
                    const parseDate = (dStr) => {
                        if (!dStr) return 0;
                        const parts = dStr.split(' ');
                        const [d, m, y] = parts[0].split('/');
                        const [hr, min, sec] = (parts[1] || '00:00:00').split(':');
                        return new Date(y, m - 1, d, hr || 0, min || 0, sec || 0).getTime();
                    };
                    return parseDate(b.tanggal) - parseDate(a.tanggal);
                });

                this._groupedStokKeluarKey = depKey;
                this._cachedGroupedStokKeluar = result;
                return result;
            },
            get filteredGroupedStokMasuk() {
                if (this.currentPage !== 'admin-stok-masuk') return this._cachedFilteredStokMasuk || [];
                const depKey = `${this.currentPage}_${this.filterBulanStokMasuk}_${this.searchStokMasuk}_${this._dataUpdateToken}`;
                if (this._filteredStokMasukKey === depKey && this._cachedFilteredStokMasuk) {
                    return this._cachedFilteredStokMasuk;
                }
                let result = this.groupedStokMasuk;

                if (this.filterBulanStokMasuk) {
                    const [selYear, selMonth] = this.filterBulanStokMasuk.split('-').map(Number);
                    result = result.filter(g => {
                        if (!g.tanggal) return false;
                        const parts = g.tanggal.split(' ')[0].split('/');
                        if (parts.length === 3) {
                            return parseInt(parts[2]) === selYear && parseInt(parts[1]) === selMonth;
                        }
                        return false;
                    });
                }

                if (this.searchStokMasuk) {
                    const val = this.searchStokMasuk.toLowerCase();
                    result = result.filter(g =>
                        (g.tanggal || '').toLowerCase().includes(val) ||
                        (g.keterangan || '').toLowerCase().includes(val)
                    );
                }
                this._filteredStokMasukKey = depKey;
                this._cachedFilteredStokMasuk = result;
                return result;
            },
            get filteredGroupedStokKeluar() {
                if (this.currentPage !== 'admin-stok-keluar' && this.currentPage !== 'public-sbbk' && this.currentPage !== 'jejaring-sbbk') return this._cachedFilteredStokKeluar || [];
                const activeMonthFilter = this.currentPage === 'admin-stok-keluar' ? this.filterBulanStokKeluar : this.filterBulanSbbk;
                const depKey = `${this.currentPage}_${activeMonthFilter}_${this.searchStokKeluar}_${this._dataUpdateToken}`;
                if (this._filteredStokKeluarKey === depKey && this._cachedFilteredStokKeluar) {
                    return this._cachedFilteredStokKeluar;
                }
                let result = this.groupedStokKeluar;

                if (activeMonthFilter) {
                    const [selYear, selMonth] = activeMonthFilter.split('-').map(Number);
                    result = result.filter(g => {
                        if (!g.tanggal) return false;
                        const parts = g.tanggal.split(' ')[0].split('/');
                        if (parts.length === 3) {
                            return parseInt(parts[2]) === selYear && parseInt(parts[1]) === selMonth;
                        }
                        return false;
                    });
                }

                if (this.searchStokKeluar) {
                    const val = this.searchStokKeluar.toLowerCase();
                    result = result.filter(g =>
                        (g.tanggal || '').toLowerCase().includes(val) ||
                        (g.unitTujuan || '').toLowerCase().includes(val)
                    );
                }
                this._filteredStokKeluarKey = depKey;
                this._cachedFilteredStokKeluar = result;
                return result;
            },
            get filteredPermintaan() {
                if (this.currentPage !== 'admin-permintaan') return this._cachedFilteredPermintaan || [];
                const depKey = `${this.currentPage}_${this.filterBulanPermintaan}_${this.searchPermintaan}_${this.statusPermintaan}_${this._dataUpdateToken}`;
                if (this._filteredPermintaanKey === depKey && this._cachedFilteredPermintaan) {
                    return this._cachedFilteredPermintaan;
                }
                let result = Array.isArray(this.permintaanList) ? [...this.permintaanList] : [];

                // Urutkan data: Permintaan terbaru selalu berada paling atas
                result.sort((a, b) => {
                    const getTime = (item) => {
                        if (!item) return 0;
                        const tStr = String(item['Tanggal'] || '').trim();
                        if (tStr) {
                            const [dPart, tPart] = tStr.split(' ');
                            const p = (dPart || '').split('/');
                            if (p.length === 3) {
                                const [h, min, sec] = (tPart || '0:0:0').split(':').map(Number);
                                return new Date(parseInt(p[2]), parseInt(p[1]) - 1, parseInt(p[0]), h || 0, min || 0, sec || 0).getTime();
                            }
                        }
                        const idStr = String(item['ID Permintaan'] || item['ID'] || '');
                        const digits = idStr.match(/\d+/);
                        return digits ? parseInt(digits[0]) : 0;
                    };
                    return getTime(b) - getTime(a);
                });

                if (this.filterBulanPermintaan) {
                    const [selYear, selMonth] = this.filterBulanPermintaan.split('-').map(Number);
                    result = result.filter(req => {
                        if (!req['Tanggal']) return false;
                        const parts = req['Tanggal'].split(' ')[0].split('/');
                        if (parts.length === 3) {
                            const y = parseInt(parts[2]);
                            const m = parseInt(parts[1]);
                            return y === selYear && m === selMonth;
                        }
                        return false;
                    });
                }

                if (this.searchPermintaan) {
                    const search = this.searchPermintaan.toLowerCase();
                    result = result.filter(req =>
                        (req['Unit/Jejaring'] || '').toLowerCase().includes(search) ||
                        (req['Tanggal'] || '').toLowerCase().includes(search)
                    );
                }

                if (this.statusPermintaan && this.statusPermintaan !== 'semua') {
                    result = result.filter(req => {
                        const status = String(req['Status'] || '').trim().toLowerCase();
                        const isSelesai = status === 'selesai' || status === 'divalidasi';
                        const isDitolak = status === 'ditolak';
                        if (this.statusPermintaan === 'selesai') return isSelesai;
                        if (this.statusPermintaan === 'ditolak') return isDitolak;
                        // menunggu = bukan selesai & bukan ditolak
                        return !isSelesai && !isDitolak;
                    });
                }

                this._filteredPermintaanKey = depKey;
                this._cachedFilteredPermintaan = result;
                return result;
            },
            get filteredObat() {
                if (!this.searchObat) return this.inventoriObat;
                const search = this.searchObat.toLowerCase();
                return this.inventoriObat.filter(o =>
                    (o['Nama Obat'] || '').toLowerCase().includes(search)
                );
            },
            get filteredUsers() {
                if (!this.searchUser) return this.usersList;
                const val = this.searchUser.toLowerCase();
                return this.usersList.filter(u =>
                    (u.username || '').toLowerCase().includes(val) ||
                    (u.nama || '').toLowerCase().includes(val)
                );
            },

            get filteredJejaring() {
                return this.jejaringList || [];
            },

            get jejaringOptions() {
                return (this.jejaringList || []).map(j => ({
                    value: j.namaDesa,
                    label: j.namaDesa + (j.kodeDesa ? ' (' + j.kodeDesa + ')' : ''),
                    username: j.username
                }));
            },

            get filteredJejaringPermintaan() {
                if (this.currentPage !== 'jejaring-permintaan') return this._cachedFilteredJejaringPermintaan || [];
                const depKey = `${this.currentPage}_${this.filterBulanJejaringPermintaan}_${this.searchPermintaan}_${this.statusPermintaan}_${this._dataUpdateToken}`;
                if (this._filteredPermintaanKey === depKey && this._cachedFilteredJejaringPermintaan) {
                    return this._cachedFilteredJejaringPermintaan;
                }
                const source = Array.isArray(this.permintaanList) ? this.permintaanList : [];
                let result = source.filter(req =>
                    String(req['Unit/Jejaring'] || '').trim().toUpperCase() === String(this.loginData.currentNama || '').trim().toUpperCase()
                );

                // Urutkan data: Permintaan terbaru selalu berada paling atas
                result.sort((a, b) => {
                    const getTime = (item) => {
                        if (!item) return 0;
                        const tStr = String(item['Tanggal'] || '').trim();
                        if (tStr) {
                            const [dPart, tPart] = tStr.split(' ');
                            const p = (dPart || '').split('/');
                            if (p.length === 3) {
                                const [h, min, sec] = (tPart || '0:0:0').split(':').map(Number);
                                return new Date(parseInt(p[2]), parseInt(p[1]) - 1, parseInt(p[0]), h || 0, min || 0, sec || 0).getTime();
                            }
                        }
                        const idStr = String(item['ID Permintaan'] || item['ID'] || '');
                        const digits = idStr.match(/\d+/);
                        return digits ? parseInt(digits[0]) : 0;
                    };
                    return getTime(b) - getTime(a);
                });

                if (this.filterBulanJejaringPermintaan) {
                    const [selYear, selMonth] = this.filterBulanJejaringPermintaan.split('-').map(Number);
                    result = result.filter(req => {
                        if (!req['Tanggal']) return false;
                        const parts = req['Tanggal'].split(' ')[0].split('/');
                        if (parts.length === 3) {
                            const y = parseInt(parts[2]);
                            const m = parseInt(parts[1]);
                            return y === selYear && m === selMonth;
                        }
                        return false;
                    });
                }

                if (this.searchPermintaan) {
                    const search = this.searchPermintaan.toLowerCase();
                    result = result.filter(req =>
                        (req['Unit/Jejaring'] || '').toLowerCase().includes(search) ||
                        (req['Tanggal'] || '').toLowerCase().includes(search)
                    );
                }

                if (this.statusPermintaan && this.statusPermintaan !== 'semua') {
                    result = result.filter(req => {
                        const status = String(req['Status'] || '').trim().toLowerCase();
                        const isSelesai = status === 'selesai' || status === 'divalidasi';
                        const isDitolak = status === 'ditolak';
                        if (this.statusPermintaan === 'selesai') return isSelesai;
                        if (this.statusPermintaan === 'ditolak') return isDitolak;
                        // menunggu = bukan selesai & bukan ditolak
                        return !isSelesai && !isDitolak;
                    });
                }

                this._filteredPermintaanKey = depKey;
                this._cachedFilteredJejaringPermintaan = result;
                return result;
            },

            get filteredJejaringInventori() {
                if (!Array.isArray(this.inventoriObat)) return [];

                // Pre-build O(1) Lookup Map for jejaringInventori to eliminate O(N^2) lag
                const jejMap = new Map();
                (this.jejaringInventori || []).forEach(j => {
                    if (j) {
                        if (j['ID']) jejMap.set(String(j['ID']).trim(), j);
                        if (j['Nama Obat']) jejMap.set(String(j['Nama Obat']).trim().toUpperCase(), j);
                    }
                });

                const drugs = this.inventoriObat.filter(Boolean).map(o => {
                    const idStr = String(o['ID'] || '').trim();
                    const nameStr = String(o['Nama Obat'] || '').trim().toUpperCase();
                    const jejItem = jejMap.get(idStr) || jejMap.get(nameStr);

                    const stokGudang = this.getPublicTotalStok(o);
                    return {
                        id: o['ID'] || '',
                        nama: o['Nama Obat'] || '',
                        satuan: o['Satuan'] || '',
                        stokAPBD: jejItem ? (parseInt(jejItem['Stok APBD']) || 0) : 0,
                        stokJKN: jejItem ? (parseInt(jejItem['Stok JKN']) || 0) : 0,
                        terakhirOpname: jejItem ? jejItem['Terakhir Opname'] : '-',
                        stokGudang: stokGudang
                    };
                });
                if (!this.searchObat) return drugs;
                const search = this.searchObat.toLowerCase();
                return drugs.filter(o =>
                    (o.nama || '').toLowerCase().includes(search)
                );
            },

            updateListOpname() {
                let sourceList = [];
                if (this.loginData.role === 'jejaring') {
                    if (Array.isArray(this.inventoriObat) && this.inventoriObat.length > 0) {
                        sourceList = this.inventoriObat;
                    } else if (Array.isArray(this.jejaringInventori) && this.jejaringInventori.length > 0) {
                        sourceList = this.jejaringInventori;
                    }
                } else {
                    sourceList = Array.isArray(this.inventoriObat) ? this.inventoriObat : [];
                }

                const existingMap = new Map();
                (this.listOpname || []).forEach(o => {
                    if (o && (o.id || o.nama)) {
                        existingMap.set(String(o.id || o.nama).trim().toUpperCase(), o);
                    }
                });

                const jejMap = new Map();
                if (Array.isArray(this.jejaringInventori)) {
                    this.jejaringInventori.forEach(j => {
                        if (j) {
                            const jId = String(j['ID'] || j.id || '').trim();
                            const jName = String(j['Nama Obat'] || j.namaObat || j.nama || '').trim().toUpperCase();
                            if (jId) jejMap.set(jId, j);
                            if (jName) jejMap.set(jName, j);
                        }
                    });
                }

                // Precompute dynamic stocks for Jejaring from StokMasuk (SBBK) + StokOpname history
                const jejDynamicStockMap = new Map();
                if (this.loginData.role === 'jejaring') {
                    (this.jejaringStokMasukList || []).forEach(sm => {
                        if (!sm) return;
                        const nameKey = String(sm['Nama Obat'] || sm.namaObat || '').trim().toUpperCase();
                        if (!nameKey) return;
                        const qty = parseInt(sm['Jumlah']) || 0;
                        const isAPBD = String(sm['Sumber Dana'] || 'APBD').trim().toUpperCase() === 'APBD';

                        if (!jejDynamicStockMap.has(nameKey)) {
                            jejDynamicStockMap.set(nameKey, { apbd: 0, jkn: 0 });
                        }
                        const s = jejDynamicStockMap.get(nameKey);
                        if (isAPBD) s.apbd += qty;
                        else s.jkn += qty;
                    });

                    (this.jejaringOpnameList || []).forEach(op => {
                        if (!op) return;
                        const nameKey = String(op['Nama Obat'] || op.namaObat || '').trim().toUpperCase();
                        if (!nameKey) return;
                        const diffAPBD = (parseInt(op['Stok Nyata APBD']) || 0) - (parseInt(op['Stok Sistem APBD']) || 0);
                        const diffJKN = (parseInt(op['Stok Nyata JKN']) || 0) - (parseInt(op['Stok Sistem JKN']) || 0);

                        if (!jejDynamicStockMap.has(nameKey)) {
                            jejDynamicStockMap.set(nameKey, { apbd: 0, jkn: 0 });
                        }
                        const s = jejDynamicStockMap.get(nameKey);
                        s.apbd = Math.max(0, s.apbd + diffAPBD);
                        s.jkn = Math.max(0, s.jkn + diffJKN);
                    });
                }

                this.listOpname = sourceList.filter(Boolean).map(item => {
                    const id = String(item['ID'] || item.id || '');
                    const nama = String(item['Nama Obat'] || item.nama || '');
                    const satuan = String(item['Satuan'] || item.satuan || '');
                    const kategori = String(item['Kategori'] || item.kategori || '');
                    const keyUpper = nama.trim().toUpperCase();
                    const idTrimmed = id.trim();

                    let stokAPBD = parseInt(item['Stok APBD'] ?? item.stokAPBD ?? item['Stok'] ?? item.stok ?? 0) || 0;
                    let stokJKN = parseInt(item['Stok JKN'] ?? item.stokJKN ?? 0) || 0;

                    if (this.loginData.role === 'jejaring') {
                        const jItem = (idTrimmed && jejMap.get(idTrimmed)) || jejMap.get(keyUpper);
                        const staticAPBD = jItem ? (parseInt(jItem['Stok APBD'] ?? jItem.stokAPBD ?? 0) || 0) : 0;
                        const staticJKN = jItem ? (parseInt(jItem['Stok JKN'] ?? jItem.stokJKN ?? 0) || 0) : 0;

                        const dyn = jejDynamicStockMap.get(keyUpper);
                        const dynAPBD = dyn ? dyn.apbd : 0;
                        const dynJKN = dyn ? dyn.jkn : 0;

                        stokAPBD = Math.max(staticAPBD, dynAPBD);
                        stokJKN = Math.max(staticJKN, dynJKN);
                    }

                    const existing = existingMap.get(idTrimmed.toUpperCase()) || existingMap.get(keyUpper);

                    return {
                        id: id,
                        nama: nama,
                        satuan: satuan,
                        kategori: kategori,
                        stokAPBD: stokAPBD,
                        stokJKN: stokJKN,
                        realAPBD: (existing && existing.realAPBD !== null && existing.realAPBD !== undefined) ? existing.realAPBD : null,
                        realJKN: (existing && existing.realJKN !== null && existing.realJKN !== undefined) ? existing.realJKN : null,
                        keterangan: existing ? (existing.keterangan || '') : ''
                    };
                }).filter(item => item.nama);
            },

            get filteredListOpname() {
                let list = (this.listOpname || []).filter(Boolean);

                // Filter ketersediaan stok & status opname
                if (this.filterStokOpname === 'tersedia') {
                    list = list.filter(item => ((parseInt(item.stokAPBD) || 0) + (parseInt(item.stokJKN) || 0)) > 0);
                } else if (this.filterStokOpname === 'kosong') {
                    list = list.filter(item => ((parseInt(item.stokAPBD) || 0) + (parseInt(item.stokJKN) || 0)) <= 0);
                } else if (this.filterStokOpname === 'diopname') {
                    list = list.filter(item => this.isOpnameItemFilled(item));
                } else if (this.filterStokOpname === 'belum_diopname') {
                    list = list.filter(item => !this.isOpnameItemFilled(item));
                }

                // Filter kategori obat
                if (this.filterKategoriOpname && this.filterKategoriOpname !== 'semua') {
                    if (this.filterKategoriOpname === 'tanpa_kategori') {
                        list = list.filter(item => !item.kategori || item.kategori.trim() === '' || item.kategori === '-');
                    } else {
                        const kat = this.filterKategoriOpname.trim().toLowerCase();
                        list = list.filter(item => (item.kategori || '').trim().toLowerCase() === kat);
                    }
                }

                // Filter pencarian teks
                if (this.searchOpname) {
                    const search = this.searchOpname.toLowerCase();
                    list = list.filter(item =>
                        item && (item.nama || '').toLowerCase().includes(search)
                    );
                }
                return list;
            },

            getSelisihText(stok, real) {
                if (real === null || real === '' || real === undefined) return '—';
                const s = parseInt(stok) || 0;
                const r = parseInt(real) || 0;
                const diff = r - s;
                return diff > 0 ? '+' + diff : String(diff);
            },

            getSelisihClass(stok, real) {
                if (real === null || real === '' || real === undefined) return 'text-gray-300 dark:text-slate-600';
                const s = parseInt(stok) || 0;
                const r = parseInt(real) || 0;
                const diff = r - s;
                if (diff > 0) return 'text-green-600 dark:text-green-400';
                if (diff < 0) return 'text-red-600 dark:text-red-400';
                return 'text-gray-400 dark:text-slate-400';
            },

            isOpnameItemFilled(item) {
                if (!item) return false;
                const hasAPBD = item.realAPBD !== null && item.realAPBD !== '' && item.realAPBD !== undefined;
                const hasJKN = item.realJKN !== null && item.realJKN !== '' && item.realJKN !== undefined;
                return hasAPBD || hasJKN;
            },

            isObatTersedia(item) {
                if (!item) return false;
                return ((parseInt(item.stokAPBD) || 0) + (parseInt(item.stokJKN) || 0)) > 0;
            },

            isObatTersediaFilled(item) {
                if (!item) return false;
                const apbd = parseInt(item.stokAPBD) || 0;
                const jkn = parseInt(item.stokJKN) || 0;
                if (apbd <= 0 && jkn <= 0) return false;

                const hasAPBD = item.realAPBD !== null && item.realAPBD !== '' && item.realAPBD !== undefined;
                const hasJKN = item.realJKN !== null && item.realJKN !== '' && item.realJKN !== undefined;

                if (apbd > 0 && !hasAPBD) return false;
                if (jkn > 0 && !hasJKN) return false;
                return true;
            },

            get totalObatTersediaOpname() {
                if (!Array.isArray(this.listOpname)) return 0;
                return this.listOpname.filter(item => this.isObatTersedia(item)).length;
            },

            get totalObatTersediaFilled() {
                if (!Array.isArray(this.listOpname)) return 0;
                return this.listOpname.filter(item => this.isObatTersedia(item) && this.isObatTersediaFilled(item)).length;
            },

            get unfilledTersediaList() {
                if (!Array.isArray(this.listOpname)) return [];
                return this.listOpname.filter(item => this.isObatTersedia(item) && !this.isObatTersediaFilled(item));
            },

            getFilledOpnameCount() {
                if (!Array.isArray(this.listOpname)) return 0;
                return this.listOpname.filter(item => this.isOpnameItemFilled(item)).length;
            },

            async fetchAdminLaporanJejaring() {
                this.isLoadingLaporanJejaring = true;
                try {
                    // No need to fetch getAllData here, it's handled by initial fetchData() or its cooldown
                    // Ensure inventoriObat is ready, if not, initial fetchData() might be slow or just finished
                    if (!Array.isArray(this.inventoriObat) || this.inventoriObat.length === 0) {
                        // If for some reason inventoriObat is empty, trigger a full (forced) data fetch
                        // This ensures master data is available for reporting
                        await this.fetchData(true);
                    }
                    const res = await runApi('getAllJejaringInventori');
                    this.allJejaringInventoriMap = (res && typeof res === 'object') ? res : {};
                    this._dataUpdateToken++;
                } catch (e) {
                    console.error('Fetch all jejaring error:', e);
                }
                this.isLoadingLaporanJejaring = false;
            },

            get jejaringSubHeaders() {
                const list = Array.isArray(this.jejaringList) ? this.jejaringList : [];
                const cols = [];

                // 1. Gudang Farmasi (Gudang Utama)
                cols.push({ desa: 'Gudang Farmasi', isGudang: true, type: 'APBD', label: 'APBD' });
                cols.push({ desa: 'Gudang Farmasi', isGudang: true, type: 'JKN', label: 'JKN' });

                // 2. Unit Jejaring
                list.forEach(j => {
                    if (j && j.namaDesa) {
                        cols.push({ desa: j.namaDesa, isGudang: false, type: 'APBD', label: 'APBD' });
                        cols.push({ desa: j.namaDesa, isGudang: false, type: 'JKN', label: 'JKN' });
                    }
                });
                return cols;
            },

            get laporanRekapStokJejaring() {
                if (this.currentPage !== 'admin-laporan-jejaring') {
                    return this._cachedLaporanRekapStokJejaring || [];
                }
                const depKey = `${this._dataUpdateToken}_${this.filterStokLaporanJejaring}_${this.filterKategoriLaporanJejaring}_${this.searchLaporanSeluruhJejaring}|${(this.jejaringList || []).length}|${(this.inventoriObat || []).length}|${Object.keys(this.allJejaringInventoriMap || {}).length}`;
                if (this._laporanRekapJejaringKey === depKey && this._cachedLaporanRekapStokJejaring) {
                    return this._cachedLaporanRekapStokJejaring;
                }
                const masterList = Array.isArray(this.inventoriObat) ? this.inventoriObat : [];
                const jejaringList = Array.isArray(this.jejaringList) ? this.jejaringList : [];
                const invMap = this.allJejaringInventoriMap || {};

                // Map all master drugs first to preserve master order & complete inventory list
                const medicineMap = new Map();

                masterList.filter(Boolean).forEach(m => {
                    const nama = String(m['Nama Obat'] || m.nama || '').trim();
                    const key = nama.toUpperCase();
                    if (key && !medicineMap.has(key)) {
                        medicineMap.set(key, {
                            id: String(m['ID'] || m.id || ''),
                            nama: nama,
                            satuan: String(m['Satuan'] || m.satuan || ''),
                            gudangAPBD: parseInt(m['Stok APBD']) || 0,
                            gudangJKN: parseInt(m['Stok JKN']) || 0,
                            kategori: (m['Kategori'] || m['kategori'] || m['KATEGORI'] || m[8] || '').toString().trim()
                        });
                    }
                });

                // Also append any extra drugs found in jejaring sheets not present in master
                Object.values(invMap).forEach(list => {
                    if (Array.isArray(list)) {
                        list.filter(Boolean).forEach(m => {
                            const nama = String(m['Nama Obat'] || m.nama || '').trim();
                            const key = nama.toUpperCase();
                            if (key && !medicineMap.has(key)) {
                                medicineMap.set(key, {
                                    id: String(m['ID'] || m.id || ''),
                                    nama: nama,
                                    satuan: String(m['Satuan'] || m.satuan || ''),
                                    gudangAPBD: 0,
                                    gudangJKN: 0,
                                    kategori: (m['Kategori'] || m['kategori'] || m['KATEGORI'] || '').toString().trim()
                                });
                            }
                        });
                    }
                });

                const allMedicines = Array.from(medicineMap.values());
                const subHeaders = this.jejaringSubHeaders;

                // Pre-build O(1) Lookup Maps per desa to eliminate O(N^3) nested scans
                const desaMaps = {};
                jejaringList.forEach(j => {
                    const desa = j.namaDesa || '';
                    if (!desa) return;
                    const list = Array.isArray(invMap[desa]) ? invMap[desa] : [];
                    const map = new Map();
                    list.forEach(x => {
                        if (x) {
                            if (x['ID']) map.set(String(x['ID']).trim(), x);
                            if (x['Nama Obat']) map.set(String(x['Nama Obat']).trim().toUpperCase(), x);
                        }
                    });
                    desaMaps[desa] = map;
                });

                const rows = allMedicines.map((obat, rIdx) => {
                    const id = obat.id;
                    const nama = obat.nama;
                    const satuan = obat.satuan;
                    const gudangAPBD = obat.gudangAPBD || 0;
                    const gudangJKN = obat.gudangJKN || 0;
                    const keyUpper = nama.toUpperCase();
                    const idTrimmed = id ? id.trim() : '';

                    const perJejaring = {
                        'Gudang Farmasi': { apbd: gudangAPBD, jkn: gudangJKN, total: gudangAPBD + gudangJKN }
                    };

                    let grandAPBD = gudangAPBD;
                    let grandJKN = gudangJKN;

                    jejaringList.forEach(j => {
                        const desa = j.namaDesa || '';
                        if (!desa) return;
                        const map = desaMaps[desa];
                        const item = map ? ((idTrimmed && map.get(idTrimmed)) || map.get(keyUpper)) : null;

                        const apbd = item ? (parseInt(item['Stok APBD']) || 0) : 0;
                        const jkn = item ? (parseInt(item['Stok JKN']) || 0) : 0;

                        perJejaring[desa] = { apbd, jkn, total: apbd + jkn };
                        grandAPBD += apbd;
                        grandJKN += jkn;
                    });

                    // Build cells per column for instant single-pass rendering in Alpine.js
                    const columns = subHeaders.map((col, cIdx) => {
                        const data = perJejaring[col.desa] || { apbd: 0, jkn: 0 };
                        const val = col.type === 'APBD' ? data.apbd : data.jkn;
                        return {
                            key: `cell_${rIdx}_${cIdx}`,
                            val: val,
                            isAPBD: col.type === 'APBD',
                            hasStock: val > 0
                        };
                    });

                    return {
                        id,
                        nama,
                        satuan,
                        kategori: obat.kategori || '',
                        perJejaring,
                        columns,
                        totalAPBD: grandAPBD,
                        totalJKN: grandJKN,
                        totalAkhir: grandAPBD + grandJKN
                    };
                });

                let result = rows;
                if (this.filterKategoriLaporanJejaring && this.filterKategoriLaporanJejaring !== 'semua') {
                    if (this.filterKategoriLaporanJejaring === 'Tanpa Kategori') {
                        result = result.filter(r => !r.kategori || r.kategori.trim() === '' || r.kategori === 'Lainnya / Tanpa Kategori');
                    } else {
                        const targetKat = this.filterKategoriLaporanJejaring.trim().toLowerCase();
                        result = result.filter(r => (r.kategori || '').trim().toLowerCase() === targetKat);
                    }
                }

                if (this.filterStokLaporanJejaring === 'tersedia') {
                    result = result.filter(r => r.totalAkhir > 0);
                } else if (this.filterStokLaporanJejaring === 'kosong') {
                    result = result.filter(r => r.totalAkhir <= 0);
                }

                if (this.searchLaporanSeluruhJejaring) {
                    const search = this.searchLaporanSeluruhJejaring.toLowerCase();
                    result = result.filter(r => r.nama.toLowerCase().includes(search));
                }

                this._cachedLaporanRekapStokJejaring = result;
                this._laporanRekapJejaringKey = depKey;
                return result;
            },

            // Flat grouped rows for the rekap table: category header rows interleaved with
            // medicine rows. Mirrors flatGroupedLaporanInventori so the table shows ALL drugs,
            // grouped per kategori, without pagination.
            get flatGroupedLaporanRekapStokJejaring() {
                const list = this.laporanRekapStokJejaring;
                if (!Array.isArray(list) || list.length === 0) return [];

                const groupsMap = {};
                const categoryOrder = [];

                list.forEach(item => {
                    const kat = (item.kategori || '').trim() || 'Lainnya / Tanpa Kategori';
                    if (kat && !groupsMap[kat]) {
                        groupsMap[kat] = [];
                        categoryOrder.push(kat);
                    }
                    groupsMap[kat].push(item);
                });

                // Urutan kategori mengikuti urutan kemunculan di spreadsheet;
                // kategori kosong ('Lainnya / Tanpa Kategori') selalu diletakkan di akhir.
                const tanpaIdx = categoryOrder.indexOf('Lainnya / Tanpa Kategori');
                if (tanpaIdx !== -1 && tanpaIdx !== categoryOrder.length - 1) {
                    categoryOrder.splice(tanpaIdx, 1);
                    categoryOrder.push('Lainnya / Tanpa Kategori');
                }

                const flat = [];
                categoryOrder.forEach(kat => {
                    flat.push({
                        _isGroupHeader: true,
                        _groupKategori: kat,
                        _groupCount: groupsMap[kat].length,
                        id: 'g_' + kat,
                        columns: []
                    });
                    groupsMap[kat].forEach(item => flat.push(item));
                });
                return flat;
            },

            async fetchAdminOpnameStatus(monthStr) {
                if (!this.opnameStatusJejaringList || this.opnameStatusJejaringList.length === 0) {
                    this.opnameStatusJejaringList = (this.jejaringList || []).map(j => ({
                        kodeDesa: j.kodeDesa,
                        namaDesa: j.namaDesa,
                        terakhirOpname: '...',
                        sudahOpnameBulanIni: false,
                        opnameItemCount: 0
                    }));
                }

                this.isLoadingOpnameStatus = true;
                const m = monthStr || this.filterBulanMonitoringOpname;
                try {
                    const res = await runApi('getAllJejaringOpnameStatus', m);
                    this.opnameStatusJejaringList = Array.isArray(res) ? res : [];
                } catch (e) {
                    console.error('Fetch opname status error:', e);
                }
                this.isLoadingOpnameStatus = false;
            },

            async openDetailOpnameJejaring(item) {
                if (!item || !item.namaDesa) return;
                this.modalDetailOpnameJejaring = {
                    show: true,
                    namaDesa: item.namaDesa,
                    date: item.terakhirOpname,
                    items: [],
                    isLoading: true
                };
                try {
                    const res = await runApi('getRiwayatOpname', item.namaDesa);
                    this.modalDetailOpnameJejaring.items = Array.isArray(res) ? res : [];
                } catch (e) {
                    console.error('Fetch detail opname error:', e);
                }
                this.modalDetailOpnameJejaring.isLoading = false;
            },

            get filteredOpnameStatusList() {
                let list = Array.isArray(this.opnameStatusJejaringList) ? this.opnameStatusJejaringList : [];
                if (this.searchMonitoringJejaring) {
                    const q = this.searchMonitoringJejaring.toLowerCase();
                    list = list.filter(item =>
                        (item.namaDesa || '').toLowerCase().includes(q) ||
                        (item.kodeDesa || '').toLowerCase().includes(q)
                    );
                }
                return list;
            },

            get statsMonitoringOpname() {
                const list = Array.isArray(this.opnameStatusJejaringList) ? this.opnameStatusJejaringList : [];
                const total = list.length;
                const sudah = list.filter(x => x.sudahOpnameBulanIni).length;
                const belum = total - sudah;
                const persen = total > 0 ? Math.round((sudah / total) * 100) : 0;
                return { total, sudah, belum, persen };
            },