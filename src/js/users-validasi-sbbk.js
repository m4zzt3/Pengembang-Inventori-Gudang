            // User Management Logic
            openModalUser() {
                this.modalUser.isEdit = false;
                this.modalUser.isChangePasswordOnly = false;
                this.modalUser.oldUsername = '';
                this.modalUser.data = { username: '', password: '', nama: '', role: 'user', aksesMenu: [] };
                this.modalUser.show = true;
            },

            editUser(userObj, isChangePasswordOnly) {
                this.modalUser.isEdit = true;
                this.modalUser.isChangePasswordOnly = isChangePasswordOnly;
                this.modalUser.oldUsername = userObj.username;

                let parsedAkses = [];
                if (!isChangePasswordOnly && userObj.aksesMenu) {
                    try {
                        if (typeof userObj.aksesMenu === 'string') {
                            if (userObj.aksesMenu.trim().startsWith('[')) {
                                parsedAkses = JSON.parse(userObj.aksesMenu);
                            } else {
                                parsedAkses = userObj.aksesMenu.split(',').map(s => s.trim()).filter(Boolean);
                            }
                        } else if (Array.isArray(userObj.aksesMenu)) {
                            parsedAkses = userObj.aksesMenu;
                        }
                    } catch (e) {
                        parsedAkses = [];
                    }
                }
                if (!Array.isArray(parsedAkses)) parsedAkses = [];

                this.modalUser.data = {
                    username: userObj.username,
                    nama: userObj.nama || '',
                    role: userObj.role || 'user',
                    aksesMenu: parsedAkses,
                    password: '' // Kosongkan selalu di frontend (keamanan dasar)
                };
                this.modalUser.show = true;
            },

            async simpanUserAction() {
                // Validasi username tanpa spasi
                let userStr = this.modalUser.data.username;
                if (!userStr || userStr.indexOf(' ') >= 0) {
                    return Swal.fire('Perhatian', 'Username tidak boleh kosong atau mengandung spasi!', 'warning');
                }

                if (!this.modalUser.isEdit && !this.modalUser.data.password) {
                    return Swal.fire('Perhatian', 'Password harus diisi untuk user baru!', 'warning');
                }

                if (this.modalUser.isChangePasswordOnly && !this.modalUser.data.password) {
                    return Swal.fire('Perhatian', 'Isi password baru jika ingin mengubah password!', 'warning');
                }

                const payload = {
                    username: this.modalUser.data.username.trim(),
                    password: this.modalUser.data.password,
                    nama: this.modalUser.data.nama,
                    role: this.modalUser.data.role,
                    aksesMenu: JSON.stringify(this.modalUser.data.aksesMenu),
                    isNew: !this.modalUser.isEdit,
                    oldUsername: this.modalUser.oldUsername
                };

                this.isLoading = true;
                this.modalUser.show = false;
                try {
                    const res = await runApi('saveUser', this.loginData.currentUsername, payload);
                    if (res && res.success) {
                        Swal.fire({ icon: 'success', title: 'Data Tersimpan', text: res.message, toast: true, position: 'top-end', showConfirmButton: false, timer: 1500 });

                        // Logout if user renamed themselves
                        if (this.modalUser.isEdit && this.loginData.currentUsername === this.modalUser.oldUsername && payload.username !== this.modalUser.oldUsername) {
                            Swal.fire('Informasi', 'Anda mengubah username Anda sendiri. Silakan login kembali dengan username baru.', 'info').then(() => {
                                this.logout();
                            });
                        } else {
                            this.fetchData(true);
                        }
                    } else {
                        if (res) Swal.fire('Gagal', res.message, 'error');
                        else Swal.fire('Gagal', 'Terjadi kesalahan sistem.', 'error');
                    }
                } catch (e) {
                    Swal.fire('Error', 'Gagal menyimpan data user.', 'error');
                    console.error(e);
                }
                this.isLoading = false;
            },

            async hapusUser(usernameToDelete) {
                if (usernameToDelete === this.loginData.currentUsername) {
                    return Swal.fire('Ditolak', 'Anda tidak dapat menghapus akun Anda sendiri saat sedang login.', 'error');
                }

                Swal.fire({
                    title: 'Hapus User?',
                    text: `User '${usernameToDelete}' akan dihapus secara permanen.`,
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonColor: '#d33',
                    confirmButtonText: 'Ya, Hapus'
                }).then(async (result) => {
                    if (result.isConfirmed) {
                        this.isLoading = true;
                        try {
                            const res = await runApi('deleteUser', usernameToDelete, this.loginData.currentUsername);
                            if (res && res.success) {
                                Swal.fire({ icon: 'success', title: 'User Dihapus', toast: true, position: 'top-end', showConfirmButton: false, timer: 1500 });
                                this.fetchData();
                            } else {
                                if (res) Swal.fire('Gagal', res.message, 'error');
                            }
                        } catch (e) {
                            Swal.fire('Error', 'Gagal menghapus user.', 'error');
                        }
                        this.isLoading = false;
                    }
                });
            },

            parseNumberSafe(val) {
                if (val === undefined || val === null || val === '') return 0;
                let str = String(val).replace(/Rp\s?/ig, '').trim();
                if (str.includes(',') && !str.includes('.')) {
                    str = str.replace(',', '.');
                } else if (str.includes(',') && str.includes('.')) {
                    str = str.replace(/\./g, '').replace(',', '.');
                }
                return parseFloat(str) || 0;
            },

            openModalValidasi(reqData) {
                this.modalValidasi.reqData = reqData;
                // Salin item permintaan dan beri initial state untuk 'pemberian' dan 'sumberDana'
                this.modalValidasi.items = JSON.parse(JSON.stringify(reqData['Detail Obat (JSON)']));
                this.modalValidasi.items.forEach(item => {
                    const batches = this.getBatchesForObat(item.namaObat, false); // hanya batch dengan stok > 0
                    item._batches = batches;

                    // Auto-select rekomendasi ED terdekat (FEFO)
                    this.selectNearestBatch(item);

                    const stokReal = this.getStokSaatIni(item.idObat, item.sumberDana);
                    item.pemberian = item.jumlah > stokReal ? stokReal : item.jumlah;
                });
                this.modalValidasi.show = true;
            },

            getMonthName(yyyyMM) {
                if (!yyyyMM) return '';
                const parts = yyyyMM.split('-');
                if (parts.length !== 2) return yyyyMM;
                const monthNames = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
                return `${monthNames[parseInt(parts[1], 10) - 1]} ${parts[0]}`;
            },

            getJudulBulan() {
                if (this.filterBulanStokKeluar) {
                    return 'Bulan ' + this.getMonthName(this.filterBulanStokKeluar);
                }

                // Jika tidak ada filter, cek apakah ada data
                if (this.filteredGroupedStokKeluar && this.filteredGroupedStokKeluar.length > 0) {
                    let firstDate = this.filteredGroupedStokKeluar[0].tanggal; // format: DD/MM/YYYY
                    if (firstDate) {
                        let parts = firstDate.split(' ')[0].split('/');
                        if (parts.length === 3) {
                            let yyyyMM = parts[2] + '-' + parts[1];
                            // Cek apakah semua baris data ada di bulan yang sama
                            let isSameMonth = this.filteredGroupedStokKeluar.every(g => {
                                if (!g.tanggal) return false;
                                let p = g.tanggal.split(' ')[0].split('/');
                                return p.length === 3 && p[2] + '-' + p[1] === yyyyMM;
                            });
                            if (isSameMonth) {
                                return 'Bulan ' + this.getMonthName(yyyyMM);
                            }
                        }
                    }
                }

                return 'Semua Data';
            },

            formatDisplayED(dateStr) {
                if (!dateStr || dateStr === '-' || dateStr === 'null' || dateStr === 'undefined') return '-';
                if (dateStr instanceof Date) {
                    if (isNaN(dateStr.getTime())) return '-';
                    const dd = String(dateStr.getDate()).padStart(2, '0');
                    const mm = String(dateStr.getMonth() + 1).padStart(2, '0');
                    const yyyy = dateStr.getFullYear();
                    return `${dd}/${mm}/${yyyy}`;
                }
                const str = String(dateStr).trim();
                if (!str || str === '-') return '-';

                // Format garis miring: DD/MM/YYYY atau MM/YYYY atau D/M/YYYY
                if (str.includes('/')) {
                    const clean = str.split('T')[0].split(' ')[0];
                    const parts = clean.split('/');
                    if (parts.length === 3) {
                        let p0 = parseInt(parts[0], 10);
                        let p1 = parseInt(parts[1], 10);
                        let p2 = parseInt(parts[2], 10);
                        if (!isNaN(p0) && !isNaN(p1) && !isNaN(p2)) {
                            if (p0 > 1000) { // YYYY/MM/DD
                                return `${String(p2).padStart(2, '0')}/${String(p1).padStart(2, '0')}/${p0}`;
                            }
                            const yyyy = p2 < 100 ? (2000 + p2) : p2;
                            return `${String(p0).padStart(2, '0')}/${String(p1).padStart(2, '0')}/${yyyy}`;
                        }
                    } else if (parts.length === 2) {
                        let p0 = parseInt(parts[0], 10);
                        let p1 = parseInt(parts[1], 10);
                        if (!isNaN(p0) && !isNaN(p1)) {
                            const yyyy = p1 < 100 ? (2000 + p1) : p1;
                            return `01/${String(p0).padStart(2, '0')}/${yyyy}`;
                        }
                    }
                }

                // Gunakan formatDateForInput untuk mendapatkan format standar YYYY-MM-DD
                const iso = this.formatDateForInput(str);
                if (iso && iso.includes('-')) {
                    const parts = iso.split('-');
                    if (parts.length === 3 && parts[0].length === 4) {
                        return `${String(parts[2]).padStart(2, '0')}/${String(parts[1]).padStart(2, '0')}/${parts[0]}`;
                    }
                }
                return str;
            },

            formatDateForInput(dateStr) {
                if (!dateStr || dateStr === '-' || dateStr === 'null' || dateStr === 'undefined') return '';
                if (dateStr instanceof Date) {
                    if (isNaN(dateStr.getTime())) return '';
                    const yyyy = dateStr.getFullYear();
                    const mm = String(dateStr.getMonth() + 1).padStart(2, '0');
                    const dd = String(dateStr.getDate()).padStart(2, '0');
                    return `${yyyy}-${mm}-${dd}`;
                }

                const str = String(dateStr).trim();
                if (!str || str === '-') return '';

                // Handle ISO / standard with dash: YYYY-MM-DD or YYYY-MM-DDTHH:mm:ss or DD-MM-YYYY
                if (str.includes('-')) {
                    const clean = str.split('T')[0].split(' ')[0];
                    const parts = clean.split('-');
                    if (parts.length === 3) {
                        let p0 = parseInt(parts[0], 10);
                        let p1 = parseInt(parts[1], 10);
                        let p2 = parseInt(parts[2], 10);
                        if (!isNaN(p0) && !isNaN(p1) && !isNaN(p2)) {
                            if (p0 > 1000) { // YYYY-MM-DD
                                return `${p0}-${String(p1).padStart(2, '0')}-${String(p2).padStart(2, '0')}`;
                            } else if (p2 > 1000) { // DD-MM-YYYY
                                return `${p2}-${String(p1).padStart(2, '0')}-${String(p0).padStart(2, '0')}`;
                            }
                        }
                    }
                }

                // Handle slash formatted: DD/MM/YYYY, MM/DD/YYYY, YYYY/MM/DD, DD/MM/YY, MM/YYYY
                if (str.includes('/')) {
                    const clean = str.split('T')[0].split(' ')[0];
                    const parts = clean.split('/');
                    if (parts.length === 3) {
                        let p0 = parseInt(parts[0], 10);
                        let p1 = parseInt(parts[1], 10);
                        let p2 = parseInt(parts[2], 10);
                        if (!isNaN(p0) && !isNaN(p1) && !isNaN(p2)) {
                            if (p0 > 1000) { // YYYY/MM/DD
                                return `${p0}-${String(p1).padStart(2, '0')}-${String(p2).padStart(2, '0')}`;
                            }
                            const yyyy = p2 < 100 ? (2000 + p2) : p2;
                            return `${yyyy}-${String(p1).padStart(2, '0')}-${String(p0).padStart(2, '0')}`;
                        }
                    } else if (parts.length === 2) { // MM/YYYY atau M/YYYY
                        let p0 = parseInt(parts[0], 10);
                        let p1 = parseInt(parts[1], 10);
                        if (!isNaN(p0) && !isNaN(p1)) {
                            const yyyy = p1 < 100 ? (2000 + p1) : p1;
                            return `${yyyy}-${String(p0).padStart(2, '0')}-01`;
                        }
                    }
                }

                // Handle Text Date format e.g. "30 Nov 2029", "30 November 2029", "15 Agustus 2028"
                const monthMap = {
                    'jan': 1, 'januari': 1, 'january': 1,
                    'feb': 2, 'februari': 2, 'february': 2,
                    'mar': 3, 'maret': 3, 'march': 3,
                    'apr': 4, 'april': 4,
                    'mei': 5, 'may': 5,
                    'jun': 6, 'juni': 6, 'june': 6,
                    'jul': 7, 'juli': 7, 'july': 7,
                    'agu': 8, 'ags': 8, 'agustus': 8, 'aug': 8, 'august': 8,
                    'sep': 9, 'september': 9,
                    'okt': 10, 'oktober': 10, 'oct': 10, 'october': 10,
                    'nov': 11, 'november': 11,
                    'des': 12, 'desember': 12, 'dec': 12, 'december': 12
                };
                const textParts = str.replace(/,/g, '').split(/\s+/);
                if (textParts.length === 3) {
                    const day = parseInt(textParts[0], 10);
                    const monthStr = textParts[1].toLowerCase();
                    const year = parseInt(textParts[2], 10);
                    if (!isNaN(day) && monthMap[monthStr] && !isNaN(year)) {
                        const yyyy = year < 100 ? (2000 + year) : year;
                        return `${yyyy}-${String(monthMap[monthStr]).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                    }
                }

                try {
                    const d = new Date(str);
                    if (!isNaN(d.getTime())) {
                        const yyyy = d.getFullYear();
                        const mm = String(d.getMonth() + 1).padStart(2, '0');
                        const dd = String(d.getDate()).padStart(2, '0');
                        return `${yyyy}-${mm}-${dd}`;
                    }
                } catch (e) { }

                return str;
            },

            getBatchesForObat(namaObat, includeZeroStock = false) {
                if (!namaObat) return [];
                const normalized = String(namaObat).trim().toUpperCase();
                let batches = [];

                const isSameBatch = (x, bUpper, edNorm, sUpper) => {
                    const xBUpper = String(x.batch || '').trim().toUpperCase();
                    const xSUpper = String(x.sumber || 'APBD').trim().toUpperCase();
                    const xEdNorm = this.formatDateForInput(x.ed);
                    const isBatchMatch = (xBUpper === bUpper) || (/^\d+$/.test(xBUpper) && /^\d+$/.test(bUpper) && parseInt(xBUpper, 10) === parseInt(bUpper, 10));
                    return isBatchMatch && xSUpper === sUpper && (xEdNorm === edNorm || String(x.ed).trim() === edNorm);
                };

                // 1. Dari Rincian Stok Manual di Master (Inventori Obat)
                const ob = this.inventoriObat.find(o => {
                    const n = String(o['Nama Obat'] || o['namaObat'] || o['nama'] || '').trim().toUpperCase();
                    return n === normalized;
                });

                if (ob) {
                    let rawRincian = ob['Rincian Stok'] || ob['rincianStok'] || ob['rincian'];
                    if (rawRincian) {
                        try {
                            if (typeof rawRincian === 'string' && rawRincian.trim().startsWith('[')) {
                                rawRincian = JSON.parse(rawRincian);
                            }
                            if (Array.isArray(rawRincian)) {
                                rawRincian.forEach(r => {
                                    let b = String(r.batch || r.Batch || r.noBatch || r['No. Batch'] || '').trim();
                                    let e = String(r.ed || r.ED || r.expired || r.expiredDate || '').trim();
                                    let s = String(r.sumber || r.Sumber || r.sumberDana || 'APBD').trim().toUpperCase();
                                    let j = parseInt(r.jumlah || r.Jumlah || r.stok || 0) || 0;
                                    if (b && e && (includeZeroStock || j > 0)) {
                                        const bUpper = b.toUpperCase();
                                        const edNorm = this.formatDateForInput(e) || e;
                                        const exist = batches.find(x => isSameBatch(x, bUpper, edNorm, s));
                                        if (exist) {
                                            exist.jumlah += j;
                                        } else {
                                            batches.push({ batch: b, ed: edNorm, sumber: s, jumlah: j });
                                        }
                                    }
                                });
                            }
                        } catch (err) {
                            console.error("Error parsing rincian for", normalized, err);
                        }
                    }
                }

                // 2. Dari Riwayat Stok Masuk (Hanya jika includeZeroStock = true)
                if (includeZeroStock && this.stokMasukList && Array.isArray(this.stokMasukList)) {
                    this.stokMasukList.forEach(m => {
                        const mNama = String(m['Nama Obat'] || m['namaObat'] || '').trim().toUpperCase();
                        if (mNama === normalized && m['ED'] && m['ED'] !== '-') {
                            const b = String(m['No. Batch'] || m['batch'] || '').trim();
                            const e = String(m['ED'] || m['ed'] || '').trim();
                            const s = String(m['Sumber Dana'] || m['sumberDana'] || 'APBD').trim().toUpperCase();
                            if (b) {
                                const bUpper = b.toUpperCase();
                                const edNorm = this.formatDateForInput(e) || e;
                                const exist = batches.find(x => isSameBatch(x, bUpper, edNorm, s));
                                if (!exist) {
                                    batches.push({
                                        batch: b,
                                        ed: edNorm,
                                        sumber: s,
                                        jumlah: 0
                                    });
                                }
                            }
                        }
                    });
                }

                // Sort by ED
                batches.sort((a, b) => {
                    const dateA = this.formatDateForInput(a.ed) ? new Date(this.formatDateForInput(a.ed)) : new Date(0);
                    const dateB = this.formatDateForInput(b.ed) ? new Date(this.formatDateForInput(b.ed)) : new Date(0);
                    return dateA - dateB;
                });

                return batches;
            },

            getBatchStock(namaObat, noBatch, sumberDana, cachedBatches) {
                if (!namaObat || !noBatch || noBatch === '-') return null;
                const batches = cachedBatches || this.getBatchesForObat(namaObat, false);
                const targetBatch = String(noBatch).trim().toUpperCase();
                const targetSumber = String(sumberDana || 'APBD').trim().toUpperCase();
                const b = batches.find(x => {
                    const xB = String(x.batch || '').trim().toUpperCase();
                    const isMatch = (xB === targetBatch) || (/^\d+$/.test(xB) && /^\d+$/.test(targetBatch) && parseInt(xB, 10) === parseInt(targetBatch, 10));
                    return isMatch && String(x.sumber || 'APBD').trim().toUpperCase() === targetSumber;
                });
                return b ? (b.jumlah !== undefined ? b.jumlah : 0) : 0;
            },

            selectNearestBatch(item, source) {
                const batches = item._batches || this.getBatchesForObat(item.namaObat || item.tempNamaObat, false);

                let targetBatch = null;
                if (source) {
                    // Filter by source and find closest with stock > 0
                    const filtered = batches.filter(b => b.sumber === source && b.jumlah > 0);
                    const nonExpired = filtered.filter(b => !this.isExpired(b.ed));
                    targetBatch = nonExpired.length > 0 ? nonExpired[0] : (filtered.length > 0 ? filtered[0] : null);
                    item.sumberDana = source;
                } else {
                    // Overall closest mode: find closest across all sources with stock > 0
                    const activeBatches = batches.filter(b => b.jumlah > 0);
                    const nonExpired = activeBatches.filter(b => !this.isExpired(b.ed));
                    targetBatch = nonExpired.length > 0 ? nonExpired[0] : (activeBatches.length > 0 ? activeBatches[0] : null);
                    if (targetBatch) {
                        item.sumberDana = targetBatch.sumber;
                    } else {
                        item.sumberDana = 'APBD';
                    }
                }

                if (targetBatch) {
                    item.noBatch = targetBatch.batch;
                    item.ed = this.formatDateForInput(targetBatch.ed);
                } else {
                    item.noBatch = '-';
                    item.ed = '';
                }
            },

            getStokSaatIni(idObat, sumberDana = 'Total') {
                const obat = this.inventoriObat.find(o => o['ID'] == idObat);
                if (!obat) return 0;
                if (sumberDana === 'APBD') return parseInt(obat['Stok APBD']) || 0;
                if (sumberDana === 'JKN') return parseInt(obat['Stok JKN']) || 0;
                return parseInt(obat['Total Stok']) || 0;
            },

            getNearestBatchInfo(obat) {
                const batches = this.getBatchesForObat(obat['Nama Obat']);
                if (batches && batches.length > 0) {
                    return {
                        batch: batches[0].batch || '-',
                        ed: this.formatDisplayED(batches[0].ed),
                        sumber: batches[0].sumber || '-'
                    };
                }
                return { batch: '-', ed: '-', sumber: '-' };
            },

            isExpired(dateStr) {
                if (!dateStr || dateStr === '-') return false;
                try {
                    const edStr = this.formatDateForInput(dateStr);
                    if (!edStr) return false;
                    return new Date(edStr) < new Date();
                } catch (e) { return false; }
            },

            onBatchChange(item) {
                const batches = item._batches || this.getBatchesForObat(item.namaObat);
                // Cari yang cocok dengan nomor batch dan sumber dana aktif dahulu
                let b = batches.find(x => x.batch === item.noBatch && x.sumber === item.sumberDana);
                if (!b) {
                    // Jika tidak ada yang cocok dengan sumber dana aktif, cari yang cocok dengan nomor batch saja
                    b = batches.find(x => x.batch === item.noBatch);
                }
                if (b) {
                    item.ed = this.formatDateForInput(b.ed);
                    item.sumberDana = b.sumber === 'JKN' ? 'JKN' : 'APBD';
                } else {
                    item.ed = '';
                }
            },

            async simpanValidasiAction() {
                const isValid = this.modalValidasi.items.every(item => item.pemberian !== '' && parseInt(item.pemberian) >= 0);
                if (!isValid) return Swal.fire('Perhatian', 'Pastikan semua kolom pemberian diisi angka bulat minimal 0.', 'warning');

                const overStok = this.modalValidasi.items.some(item => parseInt(item.pemberian) > this.getStokSaatIni(item.idObat, item.sumberDana));
                if (overStok) return Swal.fire('Perhatian', 'Terdapat jumlah pemberian yang melebihi stok pada sumber dana yang dipilih!', 'warning');

                // Validasi stok per-batch di modal validasi
                for (const item of this.modalValidasi.items) {
                    if (!item.noBatch || item.noBatch === '-' || item.noBatch === '') continue;
                    if (!parseInt(item.pemberian)) continue;
                    const batches = this.getBatchesForObat(item.namaObat);
                    const batchInfo = batches.find(b => b.batch === item.noBatch && b.sumber === item.sumberDana);
                    if (batchInfo && batchInfo.jumlah !== undefined) {
                        if (parseInt(item.pemberian) > batchInfo.jumlah) {
                            return Swal.fire({
                                icon: 'warning',
                                title: 'Stok Batch Tidak Cukup!',
                                html: `Stok pada Batch <b>${item.noBatch}</b> untuk obat <b>${item.namaObat}</b> tidak mencukupi.<br>` +
                                    `Stok tersedia di batch ini hanya <b>${batchInfo.jumlah}</b>.`,
                                confirmButtonText: 'Mengerti'
                            });
                        }
                    }
                }

                Swal.fire({
                    title: 'Konfirmasi Validasi',
                    text: "Memvalidasi akan memotong stok di inventori sesuai dengan jumlah 'Diberikan' dari sumber yang dipilih. Anda yakin?",
                    icon: 'question',
                    showCancelButton: true,
                    confirmButtonText: 'Ya, Validasi!',
                    cancelButtonText: 'Batal',
                    confirmButtonColor: '#10b981',
                    cancelButtonColor: '#64748b'
                }).then(async (result) => {
                    if (result.isConfirmed) {
                        const idReq = this.modalValidasi.reqData['ID Permintaan'] || this.modalValidasi.reqData['ID'] || Object.values(this.modalValidasi.reqData)[0];
                        const unitTujuan = this.modalValidasi.reqData['Unit/Jejaring'] || Object.values(this.modalValidasi.reqData)[2];
                        const validatedReqData = {
                            ...this.modalValidasi.reqData,
                            'Status': 'Selesai',
                            'Detail Obat (JSON)': JSON.parse(JSON.stringify(this.modalValidasi.items))
                        };

                        this.isLoading = true;
                        this.modalValidasi.show = false;

                        // Tampilkan modal proses validasi
                        Swal.fire({
                            title: 'Memproses Validasi...',
                            html: `
                                <div class="py-2 text-center">
                                    <p class="text-xs text-gray-500 dark:text-slate-400">Sedang memotong stok inventori & memperbarui status permintaan...</p>
                                    <p class="text-[11px] text-amber-600 font-semibold mt-2">Mohon tunggu hingga proses selesai.</p>
                                </div>
                            `,
                            allowOutsideClick: false,
                            allowEscapeKey: false,
                            showConfirmButton: false,
                            heightAuto: false,
                            didOpen: () => {
                                Swal.showLoading();
                            }
                        });

                        try {
                            const res = await runApi('validasiPermintaan', idReq, this.modalValidasi.items, unitTujuan);
                            this.isLoading = false;

                            if (res && res.success) {
                                // Tampilkan popup validasi berhasil dengan opsi Print dan Kembali
                                Swal.fire({
                                    icon: 'success',
                                    title: 'Validasi Berhasil!',
                                    html: `
                                        <div class="py-2 text-center space-y-2.5">
                                            <p class="text-sm text-gray-600 dark:text-slate-300">
                                                Permintaan <b>${idReq}</b> untuk <b>${unitTujuan}</b> telah berhasil divalidasi dan stok inventori telah disesuaikan.
                                            </p>
                                            <div class="p-2.5 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 font-semibold flex items-center justify-center gap-1.5">
                                                <i class="fas fa-check-circle text-emerald-600"></i>
                                                <span>Status permintaan: <b>Selesai</b></span>
                                            </div>
                                        </div>
                                    `,
                                    showCancelButton: true,
                                    confirmButtonText: '<i class="fas fa-print mr-1.5"></i> Cetak / Print SBBK',
                                    cancelButtonText: '<i class="fas fa-arrow-left mr-1.5"></i> Kembali',
                                    confirmButtonColor: '#059669',
                                    cancelButtonColor: '#64748b',
                                    heightAuto: false
                                }).then((popResult) => {
                                    if (popResult.isConfirmed) {
                                        this.printSBBK(validatedReqData);
                                    }
                                });

                                this.fetchData(); // Refresh data permintaan dan data stok terbaru
                            } else {
                                Swal.fire({
                                    icon: 'error',
                                    title: 'Validasi Gagal',
                                    text: res ? res.message : 'Terjadi kesalahan saat memvalidasi permintaan.',
                                    confirmButtonText: 'Tutup',
                                    confirmButtonColor: '#dc2626'
                                });
                            }
                        } catch (e) {
                            this.isLoading = false;
                            console.error('Validation error:', e);
                            Swal.fire({
                                icon: 'error',
                                title: 'Error',
                                text: (e && e.message) ? e.message : 'Terjadi kesalahan sistem saat memvalidasi permintaan. Silakan coba lagi.',
                                confirmButtonText: 'Tutup',
                                confirmButtonColor: '#dc2626'
                            });
                        }
                    }
                });
            },

            async tandaiSelesai(id) {
                this.isLoading = true;
                await runApi('selesaikanPermintaan', id);
                this.fetchData();
            },

            // Tolak permintaan dari modal Validasi (dengan alasan wajib)
            async tolakValidasiAction() {
                const reqData = this.modalValidasi.reqData;
                if (!reqData || !reqData['ID Permintaan']) return;
                const idReq = reqData['ID Permintaan'];
                const unit = reqData['Unit/Jejaring'] || '-';

                const confirm = await Swal.fire({
                    title: 'Tolak Permintaan?',
                    html: `Permintaan dari <b>${unit}</b> akan ditolak.<br>Alasan penolakan akan dicatat pada kolom Catatan.`,
                    input: 'textarea',
                    inputLabel: 'Alasan Penolakan (opsional)',
                    inputPlaceholder: 'Contoh: Obat sudah diminta pada permintaan lain / stok tidak tersedia...',
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonColor: '#dc2626',
                    confirmButtonText: 'Ya, Tolak',
                    cancelButtonText: 'Batal'
                });

                if (!confirm.isConfirmed) return;

                this.isLoading = true;
                this.modalValidasi.show = false;
                try {
                    const res = await runApi('tolakPermintaan', idReq, confirm.value || '');
                    if (res && res.success) {
                        Swal.fire({ icon: 'success', title: 'Permintaan Ditolak', text: res.message, toast: true, position: 'top-end', showConfirmButton: false, timer: 1800 });
                        this.fetchData(true);
                    } else {
                        Swal.fire({ icon: 'error', title: 'Gagal', text: res ? res.message : 'Terjadi kesalahan sistem.', confirmButtonColor: '#dc2626' });
                    }
                } catch (e) {
                    console.error('Tolak permintaan error:', e);
                    Swal.fire({ icon: 'error', title: 'Error', text: (e && e.message) ? e.message : 'Gagal menolak permintaan.', confirmButtonColor: '#dc2626' });
                }
                this.isLoading = false;
            },

            buildGroupedDetailObat(rawList) {
                if (typeof rawList === 'string') {
                    try {
                        rawList = JSON.parse(rawList);
                    } catch (e) {
                        rawList = [];
                    }
                }
                if (!Array.isArray(rawList) || rawList.length === 0) return [];
                
                const groups = {};
                const categoryOrder = [];

                rawList.forEach(item => {
                    if (!item) return;
                    const name = (item.namaObat || item['Nama Obat'] || item.nama || item['nama'] || '').toString().trim();
                    if (!name) return;

                    // Match with inventoriObat
                    const nameUpper = name.toUpperCase();
                    const ob = (this.inventoriObat || []).find(o => {
                        if (!o) return false;
                        const oName = (o['Nama Obat'] || o['nama'] || o['namaObat'] || '').toString().trim().toUpperCase();
                        return oName === nameUpper;
                    });

                    // Get Kategori name
                    let kat = (item.kategori || item.Kategori || '').toString().trim();
                    if (!kat && ob) {
                        kat = (ob['Kategori'] || ob['kategori'] || ob['KATEGORI'] || ob[8] || '').toString().trim();
                    }
                    if (!kat) {
                        kat = 'Lainnya / Tanpa Kategori';
                    }
                    
                    if (!groups[kat]) {
                        groups[kat] = [];
                        categoryOrder.push(kat);
                    }
                    groups[kat].push({
                        namaObat: name,
                        kategori: kat,
                        satuan: (item.satuan || item['Satuan'] || (ob ? ob['Satuan'] : '-')).toString(),
                        jumlah: item['Jumlah'] !== undefined ? item['Jumlah'] : (item.jumlah !== undefined ? item.jumlah : ''),
                        pemberian: item['Pemberian'] !== undefined ? item['Pemberian'] : (item.pemberian !== undefined ? item.pemberian : (item['Jumlah'] !== undefined ? item['Jumlah'] : (item.jumlah !== undefined ? item.jumlah : ''))),
                        sumberDana: item['Sumber Dana'] || item.sumberDana || (ob ? ob['Sumber Dana'] : '-'),
                        noBatch: item['No. Batch'] || item.noBatch || '-',
                        ed: item['ED'] || item.ed || '-'
                    });
                });

                // Order categories according to this.kategoriList (spreadsheet order)
                const getKatIndex = (k) => {
                    const idx = (this.kategoriList || []).indexOf(k);
                    return idx === -1 ? 999999 : idx;
                };
                categoryOrder.sort((a, b) => getKatIndex(a) - getKatIndex(b));

                const flat = [];
                let itemNo = 1;
                categoryOrder.forEach(kat => {
                    groups[kat].sort((a, b) => String(a.namaObat).localeCompare(String(b.namaObat)));
                    flat.push({
                        _isCategoryHeader: true,
                        kategori: kat,
                        count: groups[kat].length
                    });
                    groups[kat].forEach(item => {
                        flat.push({
                            _isCategoryHeader: false,
                            no: itemNo++,
                            ...item
                        });
                    });
                });

                return flat;
            },

            printHtmlViaIframe(htmlContent) {
                let iframe = document.getElementById('printIframe');
                if (!iframe) {
                    iframe = document.createElement('iframe');
                    iframe.id = 'printIframe';
                    iframe.style.position = 'fixed';
                    iframe.style.right = '0';
                    iframe.style.bottom = '0';
                    iframe.style.width = '0';
                    iframe.style.height = '0';
                    iframe.style.border = '0';
                    document.body.appendChild(iframe);
                }

                iframe.contentDocument.open();
                iframe.contentDocument.write(htmlContent);
                iframe.contentDocument.close();

                // Wait a moment for images/fonts to render inside iframe
                setTimeout(() => {
                    iframe.contentWindow.focus();
                    iframe.contentWindow.print();
                }, 400);
            },

            generateSBBKHtml(data) {
                const idPermintaan = data['ID Permintaan'] || '-';
                const tanggal = data['Tanggal'] || '-';
                const unitTujuan = data['Unit/Jejaring'] || '-';
                const items = data['Detail Obat (JSON)'] || [];

                let rowsHtml = '';
                items.forEach((item, index) => {
                    if (item._isCategoryHeader) {
                        rowsHtml += `
                            <tr style="border: 1px solid black; background-color: #f3f4f6 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; page-break-after: avoid; break-after: avoid;">
                                <td colspan="7" style="border: 1px solid black; padding: 6px 8px; font-weight: bold; font-size: 13px; text-transform: uppercase; background-color: #f3f4f6 !important;">
                                    ${item.kategori || ''} <span style="font-size: 11px; font-weight: normal; color: #555;">(${item.count || 0} obat)</span>
                                </td>
                            </tr>
                        `;
                    } else {
                        const sumberColor = item.sumberDana === 'APBD' ? '#16a34a' : (item.sumberDana === 'JKN' ? '#9333ea' : '#000000');
                        rowsHtml += `
                            <tr style="border: 1px solid black; page-break-inside: avoid; break-inside: avoid;">
                                <td style="border: 1px solid black; padding: 6px 4px; text-align: center;">${item.no || (index + 1)}</td>
                                <td style="border: 1px solid black; padding: 6px 4px; font-weight: 500; font-size: 12px; white-space: nowrap;">${item.namaObat || ''}</td>
                                <td style="border: 1px solid black; padding: 6px 4px; text-align: center;">${item.satuan || ''}</td>
                                <td style="border: 1px solid black; padding: 6px 4px; text-align: center;">${item.jumlah !== undefined ? item.jumlah : ''}</td>
                                <td style="border: 1px solid black; padding: 6px 4px; text-align: center; color: #1e3a8a; font-weight: bold;">${item.pemberian !== undefined ? item.pemberian : ''}</td>
                                <td style="border: 1px solid black; padding: 6px 4px; text-align: center; font-weight: bold; color: ${sumberColor};">${item.sumberDana || ''}</td>
                                <td style="border: 1px solid black; padding: 6px 4px; font-size: 11px; text-align: center; white-space: nowrap;">${item.noBatch || '-'} / ${this.formatDisplayED(item.ed)}</td>
                            </tr>
                        `;
                    }
                });

                return `
                    <!DOCTYPE html>
                    <html>
                    <head>
                        <title>Cetak SBBK - ${idPermintaan}</title>
                        <style>
                            @page {
                                size: portrait;
                                margin: 10mm 15mm;
                            }
                            * {
                                box-sizing: border-box;
                            }
                            body {
                                font-family: 'Times New Roman', serif;
                                background: #ffffff !important;
                                color: #000000 !important;
                                margin: 0;
                                padding: 0;
                                -webkit-print-color-adjust: exact;
                                print-color-adjust: exact;
                            }
                            table {
                                width: 100%;
                                border-collapse: collapse;
                            }
                            .obat-table {
                                margin-bottom: 25px;
                                font-size: 13px;
                            }
                            .obat-table th {
                                border: 1px solid black;
                                padding: 8px 4px;
                                font-weight: bold;
                                text-align: center;
                                background-color: #ffffff;
                            }
                            .obat-table td {
                                border: 1px solid black;
                            }
                            thead {
                                display: table-header-group;
                            }
                            tfoot {
                                display: table-footer-group;
                            }
                            tr {
                                page-break-inside: avoid;
                                break-inside: avoid;
                            }
                            .signature-table {
                                width: 100%;
                                border: none !important;
                                margin-top: 30px;
                                font-size: 14px;
                                page-break-inside: avoid;
                                break-inside: avoid;
                            }
                            .signature-table td {
                                border: none !important;
                                text-align: center;
                                vertical-align: top;
                            }
                        </style>
                    </head>
                    <body>
                        <!-- Kop Surat -->
                        <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 4px double black; padding-bottom: 10px; margin-bottom: 20px;">
                            <div style="width: 80px; flex-shrink: 0;">
                                <img src="https://lh3.googleusercontent.com/u/0/d/1OcAlBObUw6Xa_tU5mAx8U2lLv55VDtyw" alt="Logo Pemkab" style="width: 100%; height: auto;">
                            </div>
                            <div style="flex-grow: 1; text-align: center; padding: 0 15px;">
                                <h1 style="font-size: 20px; font-weight: bold; margin: 0; line-height: 1.2;">${this.appSettings.pemerintahKabupaten || 'PEMERINTAH KABUPATEN BOJONEGORO'}</h1>
                                <h2 style="font-size: 18px; font-weight: bold; margin: 2px 0; line-height: 1.2;">${this.appSettings.dinasKesehatan || 'DINAS KESEHATAN'}</h2>
                                <h2 style="font-size: 18px; font-weight: bold; margin: 2px 0 5px 0; line-height: 1.2;">${this.appSettings.namaPuskesmas || 'PUSKESMAS SEKAR'}</h2>
                                <p style="margin: 0; font-size: 12px;">${this.appSettings.alamatPuskesmas || 'Jl. Raya Sekar No. 01 Kec. Sekar - Bojonegoro'}</p>
                            </div>
                            <div style="width: 80px; flex-shrink: 0;">
                                <img src="https://lh3.googleusercontent.com/u/0/d/1DXv6uRXIm4gJ_uCtvAYb2r_qBx39UHn4" alt="Logo Bakti Husada" style="width: 100%; height: auto;">
                            </div>
                        </div>

                        <!-- Judul Dokumen -->
                        <div style="text-align: center; margin-bottom: 20px;">
                            <h3 style="font-size: 18px; font-weight: bold; text-decoration: underline; margin: 0;">SURAT BUKTI BARANG KELUAR (SBBK)</h3>
                        </div>

                        <!-- Metadata Permintaan -->
                        <table style="width: 100%; margin-bottom: 20px; font-size: 14px; border: none;">
                            <tr>
                                <td style="width: 150px; padding: 4px 0; border: none;"><strong>No. Permintaan</strong></td>
                                <td style="width: 10px; border: none;">:</td>
                                <td style="border: none;">${idPermintaan}</td>

                                <td style="width: 100px; padding: 4px 0; border: none;"><strong>Tanggal</strong></td>
                                <td style="width: 10px; border: none;">:</td>
                                <td style="border: none;">${tanggal}</td>
                            </tr>
                            <tr>
                                <td style="padding: 4px 0; border: none;"><strong>Unit / Jejaring Tujuan</strong></td>
                                <td style="border: none;">:</td>
                                <td colspan="4" style="font-weight: bold; border: none;">${unitTujuan}</td>
                            </tr>
                        </table>

                        <!-- Tabel Daftar Obat -->
                        <table class="obat-table">
                            <thead>
                                <tr>
                                    <th style="padding: 8px 4px; width: 35px; text-align: center;">No.</th>
                                    <th style="padding: 8px 4px; text-align: left; white-space: nowrap;">Nama Obat / Barang</th>
                                    <th style="padding: 8px 4px; width: 60px; text-align: center;">Satuan</th>
                                    <th style="padding: 8px 4px; width: 65px; text-align: center;">Jml Diminta</th>
                                    <th style="padding: 8px 4px; width: 65px; text-align: center;">Pemberian</th>
                                    <th style="padding: 8px 4px; width: 65px; text-align: center;">Sumber</th>
                                    <th style="padding: 8px 4px; width: 160px; text-align: center; white-space: nowrap;">No. Batch & ED</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${rowsHtml}
                            </tbody>
                        </table>

                        <!-- Tabel Tanda Tangan -->
                        <table class="signature-table">
                            <tr>
                                <td style="width: 33%;">
                                    Mengetahui,<br>${this.appSettings.jabatanKepalaPuskesmas || 'Kepala Puskesmas'}<br><br><br><br>
                                    <span style="font-weight: bold; text-decoration: underline;">${this.appSettings.namaKepalaPuskesmas || 'SUKIR, S.Kep, Ns,. M.M'}</span><br>
                                    ${this.appSettings.nipKepalaPuskesmas ? 'NIP. ' + this.appSettings.nipKepalaPuskesmas : ''}
                                </td>
                                <td style="width: 33%;">
                                    ${this.appSettings.jabatanPetugas || 'Petugas Gudang Farmasi'},<br><br><br><br><br>
                                    <span style="font-weight: bold; text-decoration: underline;">${this.appSettings.namaPetugas || 'TEGUH BUDIONO'}</span>
                                    ${this.appSettings.nipPetugas ? '<br>NIP. ' + this.appSettings.nipPetugas : ''}
                                </td>
                                <td style="width: 33%;">
                                    Penerima Barang,<br>
                                    <span style="font-weight: bold; text-decoration: underline;">${unitTujuan}</span><br><br><br><br>
                                    (.............................................)
                                </td>
                            </tr>
                        </table>
                    </body>
                    </html>
                `;
            },

            printSBBK(reqData) {
                let dataToPrint = JSON.parse(JSON.stringify(reqData));
                const rawList = dataToPrint['Detail Obat (JSON)'] || [];
                dataToPrint['Detail Obat (JSON)'] = this.buildGroupedDetailObat(rawList);
                this.printData = dataToPrint;

                const html = this.generateSBBKHtml(dataToPrint);
                this.printHtmlViaIframe(html);
            },

            generateRekapSBBKHtml() {
                let judul = '';
                try {
                    judul = this.getJudulBulan() || 'Semua Data';
                } catch (e) {
                    judul = 'Semua Data';
                }
                let rowsHtml = '';
                const groups = this.filteredGroupedStokKeluar || [];

                if (groups.length === 0) {
                    rowsHtml = `<tr><td colspan="5" style="text-align: center; padding: 20px;">Tidak ada data rekap SBBK</td></tr>`;
                } else {
                    groups.forEach((group, gIndex) => {
                        rowsHtml += `
                            <tr style="border: 1px solid black; page-break-inside: avoid; break-inside: avoid;">
                                <td style="border: 1px solid black; padding: 8px; text-align: center;">${gIndex + 1}</td>
                                <td style="border: 1px solid black; padding: 8px; text-align: center;">${group.tanggal || ''}</td>
                                <td style="border: 1px solid black; padding: 8px;">${group.unitTujuan || '-'}</td>
                                <td style="border: 1px solid black; padding: 8px; text-align: center;">${(group.obatList || []).length} Macam</td>
                                <td style="border: 1px solid black; padding: 8px; text-align: center;">${group.totalItems || 0} Pcs</td>
                            </tr>
                        `;
                    });
                }

                return `
                    <!DOCTYPE html>
                    <html>
                    <head>
                        <title>Laporan Distribusi Obat - ${judul}</title>
                        <style>
                            @page { size: portrait; margin: 10mm 15mm; }
                            * { box-sizing: border-box; }
                            body { font-family: 'Times New Roman', serif; background: #fff; color: #000; margin: 0; padding: 0; }
                            table { width: 100%; border-collapse: collapse; margin-bottom: 25px; font-size: 14px; }
                            th, td { border: 1px solid black; padding: 8px; }
                            thead th { font-weight: bold; text-align: center; }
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
                            <h3 style="font-size: 18px; font-weight: bold; text-decoration: underline; margin: 0; text-transform: uppercase;">LAPORAN DISTRIBUSI OBAT</h3>
                            <p style="margin: 5px 0 0 0; font-size: 14px;">${judul}</p>
                        </div>

                        <table>
                            <thead>
                                <tr>
                                    <th style="width: 50px;">No</th>
                                    <th>Tanggal</th>
                                    <th>Tujuan / Unit</th>
                                    <th>Jenis Obat</th>
                                    <th>Total Item Keluar</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${rowsHtml}
                            </tbody>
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

            printSemuaRekapSBBK() {
                const html = this.generateRekapSBBKHtml();
                this.printHtmlViaIframe(html);
            },

            printStokKeluar(group) {
                const rawList = group.obatList || [];
                const dataToPrint = {
                    'ID Permintaan': (group.allIds && group.allIds.length > 0) ? group.allIds[0].split('-').join('') : '-',
                    'Tanggal': group.tanggal || '',
                    'Unit/Jejaring': group.unitTujuan || '-',
                    'Detail Obat (JSON)': this.buildGroupedDetailObat(rawList)
                };
                this.printData = dataToPrint;

                const html = this.generateSBBKHtml(dataToPrint);
                this.printHtmlViaIframe(html);
            },

            _loadExternalScriptOnce(src, globalName) {
                return new Promise((resolve, reject) => {
                    if (window[globalName]) return resolve(window[globalName]);
                    const existing = document.querySelector(`script[src="${src}"]`);
                    if (existing) {
                        const wait = setInterval(() => {
                            if (window[globalName]) {
                                clearInterval(wait);
                                resolve(window[globalName]);
                            }
                        }, 50);
                        setTimeout(() => {
                            clearInterval(wait);
                            if (window[globalName]) resolve(window[globalName]);
                            else reject(new Error('Gagal memuat library ' + globalName));
                        }, 15000);
                        return;
                    }
                    const s = document.createElement('script');
                    s.src = src;
                    s.onload = () => window[globalName] ? resolve(window[globalName]) : reject(new Error(globalName + ' tidak tersedia'));
                    s.onerror = () => reject(new Error('Gagal mengunduh library ' + globalName));
                    document.head.appendChild(s);
                });
            },

            async _fetchImageAsDataUrl(url) {
                window.__SBBK_LOGO_CACHE__ = window.__SBBK_LOGO_CACHE__ || {};
                if (window.__SBBK_LOGO_CACHE__[url]) return window.__SBBK_LOGO_CACHE__[url];
                try {
                    const res = await fetch(url, { mode: 'cors' });
                    if (!res.ok) return url;
                    const blob = await res.blob();
                    const dataUrl = await new Promise((resolve, reject) => {
                        const reader = new FileReader();
                        reader.onloadend = () => resolve(reader.result);
                        reader.onerror = reject;
                        reader.readAsDataURL(blob);
                    });
                    window.__SBBK_LOGO_CACHE__[url] = dataUrl;
                    return dataUrl;
                } catch (e) {
                    return url;
                }
            },

            _escapeSBBKHtml(val) {
                return String(val === null || val === undefined ? '' : val)
                    .replace(/&/g, '&amp;')
                    .replace(/</g, '&lt;')
                    .replace(/>/g, '&gt;')
                    .replace(/"/g, '&quot;');
            },

            _sanitizeFilename(str) {
                return String(str || '')
                    .trim()
                    .replace(/[\/\\:*?"<>|]+/g, '-')
                    .replace(/\s+/g, '_')
                    .replace(/_+/g, '_')
                    .replace(/^[-_]+|[-_]+$/g, '') || 'SBBK';
            },

            _buildSBBKCaptureRowHtml(item, index) {
                if (item._isCategoryHeader) {
                    return `
                        <tr style="border: 1px solid #000; background-color: #f3f4f6;">
                            <td colspan="7" style="border: 1px solid #000; padding: 6px 8px; font-weight: bold; font-size: 13px; text-transform: uppercase; background-color: #f3f4f6; color: #000;">
                                ${this._escapeSBBKHtml(item.kategori || '')} <span style="font-size: 11px; font-weight: normal; color: #555;">(${item.count || 0} obat)</span>
                            </td>
                        </tr>
                    `;
                }
                const sumberColor = item.sumberDana === 'APBD' ? '#16a34a' : (item.sumberDana === 'JKN' ? '#9333ea' : '#000000');
                return `
                    <tr style="border: 1px solid #000; background-color: #ffffff;">
                        <td style="border: 1px solid #000; padding: 6px 4px; text-align: center; color: #000;">${this._escapeSBBKHtml(item.no || (index + 1))}</td>
                        <td style="border: 1px solid #000; padding: 6px 6px; font-weight: 500; font-size: 12px; color: #000; word-break: break-word; line-height: 1.25;">${this._escapeSBBKHtml(item.namaObat || '')}</td>
                        <td style="border: 1px solid #000; padding: 6px 4px; text-align: center; color: #000;">${this._escapeSBBKHtml(item.satuan || '')}</td>
                        <td style="border: 1px solid #000; padding: 6px 4px; text-align: center; color: #000;">${item.jumlah !== undefined ? this._escapeSBBKHtml(item.jumlah) : ''}</td>
                        <td style="border: 1px solid #000; padding: 6px 4px; text-align: center; color: #1e3a8a; font-weight: bold;">${item.pemberian !== undefined ? this._escapeSBBKHtml(item.pemberian) : ''}</td>
                        <td style="border: 1px solid #000; padding: 6px 4px; text-align: center; font-weight: bold; color: ${sumberColor};">${this._escapeSBBKHtml(item.sumberDana || '')}</td>
                        <td style="border: 1px solid #000; padding: 6px 4px; font-size: 11px; text-align: center; white-space: nowrap; color: #000;">${this._escapeSBBKHtml(item.noBatch || '-')} / ${this._escapeSBBKHtml(this.formatDisplayED(item.ed))}</td>
                    </tr>
                `;
            },

            _crc32Bytes(bytes) {
                let crc = 0xffffffff;
                for (let i = 0; i < bytes.length; i++) {
                    crc ^= bytes[i];
                    for (let j = 0; j < 8; j++) {
                        crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
                    }
                }
                return (crc ^ 0xffffffff) >>> 0;
            },

            async _setPngDpi(pngBlob, dpi = 300) {
                try {
                    const buf = await pngBlob.arrayBuffer();
                    const src = new Uint8Array(buf);
                    // Validasi signature PNG (89 50 4E 47 0D 0A 1A 0A)
                    if (src.length < 33 || src[0] !== 0x89 || src[1] !== 0x50 || src[2] !== 0x4e || src[3] !== 0x47) {
                        return pngBlob;
                    }

                    // Buat chunk pHYs (21 byte: 4 length + 4 type + 9 data + 4 crc)
                    const ppm = Math.round(dpi / 0.0254); // 300 DPI = 11811 px/meter
                    const physChunk = new Uint8Array(21);
                    const physView = new DataView(physChunk.buffer);
                    physView.setUint32(0, 9, false); // panjang data = 9 byte
                    physChunk[4] = 0x70; // 'p'
                    physChunk[5] = 0x48; // 'H'
                    physChunk[6] = 0x59; // 'Y'
                    physChunk[7] = 0x73; // 's'
                    physView.setUint32(8, ppm, false);  // X px/meter
                    physView.setUint32(12, ppm, false); // Y px/meter
                    physChunk[16] = 1;                  // unit: meter
                    const crc = this._crc32Bytes(physChunk.subarray(4, 17));
                    physView.setUint32(17, crc, false);

                    // Sisipkan pHYs tepat setelah IHDR (dan ganti jika sudah ada pHYs)
                    const srcView = new DataView(buf);
                    const parts = [src.subarray(0, 8)];
                    let offset = 8;
                    let inserted = false;

                    while (offset + 12 <= src.length) {
                        const chunkLen = srcView.getUint32(offset, false);
                        const chunkTotal = 12 + chunkLen;
                        if (offset + chunkTotal > src.length) {
                            return pngBlob;
                        }
                        const type = String.fromCharCode(src[offset + 4], src[offset + 5], src[offset + 6], src[offset + 7]);
                        if (type === 'pHYs') {
                            if (!inserted) {
                                parts.push(physChunk);
                                inserted = true;
                            }
                        } else {
                            parts.push(src.subarray(offset, offset + chunkTotal));
                            if (type === 'IHDR' && !inserted) {
                                parts.push(physChunk);
                                inserted = true;
                            }
                        }
                        offset += chunkTotal;
                    }

                    return new Blob(parts, { type: 'image/png' });
                } catch (e) {
                    return pngBlob;
                }
            },

            _triggerBlobDownload(blob, filename) {
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = filename;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                setTimeout(() => URL.revokeObjectURL(url), 5000);
            },

            async downloadSBBKImageFromData(data) {
                const idPermintaan = data['ID Permintaan'] || '-';
                const tanggal = data['Tanggal'] || '-';
                const unitTujuan = data['Unit/Jejaring'] || '-';
                const items = Array.isArray(data['Detail Obat (JSON)']) ? data['Detail Obat (JSON)'] : [];

                Swal.fire({
                    title: 'Menyiapkan Gambar SBBK...',
                    text: 'Sedang merender lembar SBBK, mohon tunggu sebentar.',
                    allowOutsideClick: false,
                    allowEscapeKey: false,
                    showConfirmButton: false,
                    heightAuto: false,
                    didOpen: () => Swal.showLoading()
                });

                let captureRoot = null;
                try {
                    const logoKiriUrl = 'https://lh3.googleusercontent.com/u/0/d/1OcAlBObUw6Xa_tU5mAx8U2lLv55VDtyw';
                    const logoKananUrl = 'https://lh3.googleusercontent.com/u/0/d/1DXv6uRXIm4gJ_uCtvAYb2r_qBx39UHn4';

                    const [html2canvasFn, JSZipCtor, logoKiriSrc, logoKananSrc] = await Promise.all([
                        this._loadExternalScriptOnce('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js', 'html2canvas'),
                        this._loadExternalScriptOnce('https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js', 'JSZip'),
                        this._fetchImageAsDataUrl(logoKiriUrl),
                        this._fetchImageAsDataUrl(logoKananUrl)
                    ]);

                    // Dimensi standar A4 Portrait pada 96 DPI (210mm x 297mm)
                    const PAGE_W = 794;
                    const PAGE_H = 1123;
                    const PAD_Y = 38;
                    const PAD_X = 56;
                    const CONTENT_W = PAGE_W - (PAD_X * 2);
                    const CONTENT_H = PAGE_H - (PAD_Y * 2) - 24; // Sisakan ruang untuk nomor halaman saat >1 lembar

                    const headerHtml = `
                        <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 4px double #000; padding-bottom: 10px; margin-bottom: 18px;">
                            <div style="width: 76px; flex-shrink: 0;">
                                <img src="${logoKiriSrc}" crossorigin="anonymous" alt="Logo Pemkab" style="width: 76px; height: auto; display: block;">
                            </div>
                            <div style="flex-grow: 1; text-align: center; padding: 0 12px; color: #000;">
                                <div style="font-size: 19px; font-weight: bold; margin: 0; line-height: 1.2;">${this._escapeSBBKHtml(this.appSettings.pemerintahKabupaten || 'PEMERINTAH KABUPATEN BOJONEGORO')}</div>
                                <div style="font-size: 17px; font-weight: bold; margin: 2px 0; line-height: 1.2;">${this._escapeSBBKHtml(this.appSettings.dinasKesehatan || 'DINAS KESEHATAN')}</div>
                                <div style="font-size: 17px; font-weight: bold; margin: 2px 0 4px 0; line-height: 1.2;">${this._escapeSBBKHtml(this.appSettings.namaPuskesmas || 'PUSKESMAS SEKAR')}</div>
                                <div style="margin: 0; font-size: 12px;">${this._escapeSBBKHtml(this.appSettings.alamatPuskesmas || 'Jl. Raya Sekar No. 01 Kec. Sekar - Bojonegoro')}</div>
                            </div>
                            <div style="width: 76px; flex-shrink: 0;">
                                <img src="${logoKananSrc}" crossorigin="anonymous" alt="Logo Bakti Husada" style="width: 76px; height: auto; display: block;">
                            </div>
                        </div>
                        <div style="text-align: center; margin-bottom: 16px;">
                            <div style="font-size: 17px; font-weight: bold; text-decoration: underline; margin: 0; color: #000;">SURAT BUKTI BARANG KELUAR (SBBK)</div>
                        </div>
                        <table style="width: 100%; border-collapse: collapse; margin-bottom: 14px; font-size: 13.5px; color: #000;">
                            <tr>
                                <td style="width: 155px; padding: 3px 0; border: none; color: #000;"><strong>No. Permintaan</strong></td>
                                <td style="width: 10px; padding: 3px 0; border: none; color: #000;">:</td>
                                <td style="padding: 3px 0; border: none; color: #000;">${this._escapeSBBKHtml(idPermintaan)}</td>
                                <td style="width: 75px; padding: 3px 0; border: none; color: #000;"><strong>Tanggal</strong></td>
                                <td style="width: 10px; padding: 3px 0; border: none; color: #000;">:</td>
                                <td style="padding: 3px 0; border: none; color: #000;">${this._escapeSBBKHtml(tanggal)}</td>
                            </tr>
                            <tr>
                                <td style="padding: 3px 0; border: none; color: #000;"><strong>Unit / Jejaring Tujuan</strong></td>
                                <td style="padding: 3px 0; border: none; color: #000;">:</td>
                                <td colspan="4" style="padding: 3px 0; font-weight: bold; border: none; color: #000;">${this._escapeSBBKHtml(unitTujuan)}</td>
                            </tr>
                        </table>
                    `;

                    const contHeaderHtml = `
                        <div style="display: flex; justify-content: space-between; align-items: baseline; border-bottom: 2px solid #000; padding-bottom: 6px; margin-bottom: 12px; font-size: 12px; color: #000;">
                            <div style="font-weight: bold;">SURAT BUKTI BARANG KELUAR (SBBK) — LANJUTAN</div>
                            <div>${this._escapeSBBKHtml(unitTujuan)} &bull; ${this._escapeSBBKHtml(tanggal)}</div>
                        </div>
                    `;

                    const tableHeadHtml = `
                        <thead>
                            <tr>
                                <th style="border: 1px solid #000; padding: 7px 4px; width: 34px; text-align: center; font-weight: bold; background-color: #ffffff; color: #000;">No.</th>
                                <th style="border: 1px solid #000; padding: 7px 6px; text-align: left; font-weight: bold; background-color: #ffffff; color: #000;">Nama Obat / Barang</th>
                                <th style="border: 1px solid #000; padding: 7px 4px; width: 56px; text-align: center; font-weight: bold; background-color: #ffffff; color: #000;">Satuan</th>
                                <th style="border: 1px solid #000; padding: 7px 4px; width: 60px; text-align: center; font-weight: bold; background-color: #ffffff; color: #000;">Jml Diminta</th>
                                <th style="border: 1px solid #000; padding: 7px 4px; width: 64px; text-align: center; font-weight: bold; background-color: #ffffff; color: #000;">Pemberian</th>
                                <th style="border: 1px solid #000; padding: 7px 4px; width: 58px; text-align: center; font-weight: bold; background-color: #ffffff; color: #000;">Sumber</th>
                                <th style="border: 1px solid #000; padding: 7px 4px; width: 145px; text-align: center; font-weight: bold; background-color: #ffffff; color: #000; white-space: nowrap;">No. Batch &amp; ED</th>
                            </tr>
                        </thead>
                    `;

                    const signatureHtml = `
                        <table style="width: 100%; border-collapse: collapse; border: none; margin-top: 24px; font-size: 13.5px; color: #000;">
                            <tr>
                                <td style="width: 33%; border: none; text-align: center; vertical-align: top; color: #000;">
                                    Mengetahui,<br>${this._escapeSBBKHtml(this.appSettings.jabatanKepalaPuskesmas || 'Kepala Puskesmas')}<br><br><br><br>
                                    <span style="font-weight: bold; text-decoration: underline;">${this._escapeSBBKHtml(this.appSettings.namaKepalaPuskesmas || 'SUKIR, S.Kep, Ns,. M.M')}</span><br>
                                    ${this.appSettings.nipKepalaPuskesmas ? 'NIP. ' + this._escapeSBBKHtml(this.appSettings.nipKepalaPuskesmas) : ''}
                                </td>
                                <td style="width: 33%; border: none; text-align: center; vertical-align: top; color: #000;">
                                    ${this._escapeSBBKHtml(this.appSettings.jabatanPetugas || 'Petugas Gudang Farmasi')},<br><br><br><br><br>
                                    <span style="font-weight: bold; text-decoration: underline;">${this._escapeSBBKHtml(this.appSettings.namaPetugas || 'TEGUH BUDIONO')}</span>
                                    ${this.appSettings.nipPetugas ? '<br>NIP. ' + this._escapeSBBKHtml(this.appSettings.nipPetugas) : ''}
                                </td>
                                <td style="width: 33%; border: none; text-align: center; vertical-align: top; color: #000;">
                                    Penerima Barang,<br>
                                    <span style="font-weight: bold; text-decoration: underline;">${this._escapeSBBKHtml(unitTujuan)}</span><br><br><br><br>
                                    (.............................................)
                                </td>
                            </tr>
                        </table>
                    `;

                    // 1. Mount container offscreen untuk mengukur tinggi tiap bagian secara presisi
                    captureRoot = document.createElement('div');
                    captureRoot.id = 'sbbk-capture-root';
                    captureRoot.style.cssText = `position: fixed; left: -10000px; top: 0; width: ${PAGE_W}px; background: #ffffff; color: #000000; font-family: 'Times New Roman', serif; z-index: -1; pointer-events: none;`;
                    document.body.appendChild(captureRoot);

                    const rowHtmlList = items.map((item, idx) => this._buildSBBKCaptureRowHtml(item, idx));
                    const measureBox = document.createElement('div');
                    measureBox.style.cssText = `width: ${CONTENT_W}px; box-sizing: border-box; font-family: 'Times New Roman', serif; color: #000; background: #fff;`;
                    measureBox.innerHTML = `
                        <div data-m="header">${headerHtml}</div>
                        <div data-m="cont-header">${contHeaderHtml}</div>
                        <table data-m="table" style="width: 100%; border-collapse: collapse; font-size: 13px; color: #000;">
                            ${tableHeadHtml}
                            <tbody>${rowHtmlList.join('')}</tbody>
                        </table>
                        <div data-m="signature">${signatureHtml}</div>
                    `;
                    captureRoot.appendChild(measureBox);

                    // Tunggu logo selesai dimuat agar tinggi kop surat akurat
                    const imgs = Array.from(measureBox.querySelectorAll('img'));
                    await Promise.all(imgs.map(img => img.complete ? Promise.resolve() : new Promise(res => {
                        img.onload = res;
                        img.onerror = res;
                        setTimeout(res, 3000);
                    })));

                    const headerH = measureBox.querySelector('[data-m="header"]').getBoundingClientRect().height;
                    const contHeaderH = measureBox.querySelector('[data-m="cont-header"]').getBoundingClientRect().height;
                    const theadH = measureBox.querySelector('[data-m="table"] thead').getBoundingClientRect().height;
                    const sigH = measureBox.querySelector('[data-m="signature"]').getBoundingClientRect().height;
                    const trEls = Array.from(measureBox.querySelectorAll('[data-m="table"] tbody tr'));
                    const rowHeights = trEls.map(tr => tr.getBoundingClientRect().height);

                    // 2. Bagi baris menjadi beberapa lembar A4 tanpa memotong baris atau meninggalkan header kategori sendirian
                    const pages = [{ isFirstPage: true, rowsHtml: [], includeSignature: false }];
                    let usedH = headerH + theadH;

                    for (let i = 0; i < items.length; i++) {
                        const rowH = rowHeights[i] || 28;
                        const currentPage = pages[pages.length - 1];
                        const isCat = !!items[i]._isCategoryHeader;
                        const nextRowH = (isCat && i + 1 < items.length) ? (rowHeights[i + 1] || 28) : 0;
                        const neededH = isCat ? (rowH + nextRowH) : rowH;

                        if (currentPage.rowsHtml.length > 0 && (usedH + neededH > CONTENT_H)) {
                            pages.push({ isFirstPage: false, rowsHtml: [], includeSignature: false });
                            usedH = contHeaderH + theadH;
                        }

                        pages[pages.length - 1].rowsHtml.push(rowHtmlList[i]);
                        usedH += rowH;
                    }

                    // Tempatkan blok tanda tangan di halaman terakhir jika muat, atau buat halaman baru
                    if (usedH + sigH <= CONTENT_H) {
                        pages[pages.length - 1].includeSignature = true;
                    } else {
                        pages.push({ isFirstPage: false, rowsHtml: [], includeSignature: true });
                    }

                    // 3. Render setiap lembar A4 dan capture sebagai PNG 300 DPI (~2481 x 3509 px)
                    captureRoot.innerHTML = '';
                    const TARGET_DPI = 300;
                    const CAPTURE_SCALE = TARGET_DPI / 96; // 3.125x dari 96 DPI -> 300 DPI
                    const totalPages = pages.length;
                    const blobs = [];

                    for (let pIdx = 0; pIdx < totalPages; pIdx++) {
                        const page = pages[pIdx];
                        const pageEl = document.createElement('div');
                        pageEl.style.cssText = `
                            width: ${PAGE_W}px;
                            height: ${PAGE_H}px;
                            box-sizing: border-box;
                            padding: ${PAD_Y}px ${PAD_X}px;
                            background: #ffffff;
                            color: #000000;
                            font-family: 'Times New Roman', serif;
                            position: relative;
                            overflow: hidden;
                        `;

                        const tableBlockHtml = page.rowsHtml.length > 0 ? `
                            <table style="width: 100%; border-collapse: collapse; font-size: 13px; color: #000;">
                                ${tableHeadHtml}
                                <tbody>${page.rowsHtml.join('')}</tbody>
                            </table>
                        ` : '';

                        const footerHtml = totalPages > 1 ? `
                            <div style="position: absolute; bottom: 16px; right: ${PAD_X}px; left: ${PAD_X}px; display: flex; justify-content: space-between; font-size: 11px; color: #475569;">
                                <span>SBBK — ${this._escapeSBBKHtml(unitTujuan)}</span>
                                <span>Halaman ${pIdx + 1} dari ${totalPages}</span>
                            </div>
                        ` : '';

                        pageEl.innerHTML = `
                            ${page.isFirstPage ? headerHtml : contHeaderHtml}
                            ${tableBlockHtml}
                            ${page.includeSignature ? signatureHtml : ''}
                            ${footerHtml}
                        `;

                        captureRoot.appendChild(pageEl);

                        // Pastikan gambar pada halaman sudah siap sebelum capture
                        const pageImgs = Array.from(pageEl.querySelectorAll('img'));
                        await Promise.all(pageImgs.map(img => img.complete ? Promise.resolve() : new Promise(res => {
                            img.onload = res;
                            img.onerror = res;
                            setTimeout(res, 2000);
                        })));

                        const canvas = await html2canvasFn(pageEl, {
                            scale: CAPTURE_SCALE,
                            useCORS: true,
                            backgroundColor: '#ffffff',
                            width: PAGE_W,
                            height: PAGE_H,
                            windowWidth: PAGE_W,
                            logging: false
                        });

                        const rawPngBlob = await new Promise((resolve, reject) => {
                            canvas.toBlob(b => b ? resolve(b) : reject(new Error('Gagal mengonversi gambar PNG')), 'image/png');
                        });
                        const pngBlob = await this._setPngDpi(rawPngBlob, TARGET_DPI);
                        blobs.push(pngBlob);
                        captureRoot.removeChild(pageEl);
                    }

                    // 4. Download: 1 lembar -> PNG langsung, 2+ lembar -> ZIP langsung
                    const safeUnit = this._sanitizeFilename(unitTujuan);
                    const safeDate = this._sanitizeFilename(String(tanggal).split(' ')[0]);
                    const baseName = `SBBK_${safeUnit}_${safeDate}`;

                    if (blobs.length === 1) {
                        this._triggerBlobDownload(blobs[0], `${baseName}.png`);
                        Swal.fire({
                            icon: 'success',
                            title: 'Gambar SBBK Disimpan',
                            text: `${baseName}.png berhasil diunduh.`,
                            toast: true,
                            position: 'top-end',
                            showConfirmButton: false,
                            timer: 2500
                        });
                    } else {
                        const zip = new JSZipCtor();
                        blobs.forEach((blob, idx) => {
                            zip.file(`${baseName}_Lembar-${idx + 1}.png`, blob);
                        });
                        const zipBlob = await zip.generateAsync({ type: 'blob' });
                        this._triggerBlobDownload(zipBlob, `${baseName}.zip`);
                        Swal.fire({
                            icon: 'success',
                            title: 'SBBK Disimpan (ZIP)',
                            text: `${blobs.length} lembar SBBK dikemas ke ${baseName}.zip.`,
                            toast: true,
                            position: 'top-end',
                            showConfirmButton: false,
                            timer: 3000
                        });
                    }
                } catch (err) {
                    console.error('Gagal menyimpan gambar SBBK:', err);
                    Swal.fire({
                        icon: 'error',
                        title: 'Gagal Menyimpan Gambar',
                        text: err.message || 'Terjadi kesalahan saat membuat gambar SBBK.',
                        confirmButtonColor: '#dc2626'
                    });
                } finally {
                    if (captureRoot && captureRoot.parentNode) {
                        captureRoot.parentNode.removeChild(captureRoot);
                    }
                }
            },

            downloadSBBKImage(reqData) {
                const dataToPrint = JSON.parse(JSON.stringify(reqData));
                const rawList = dataToPrint['Detail Obat (JSON)'] || [];
                dataToPrint['Detail Obat (JSON)'] = this.buildGroupedDetailObat(rawList);
                return this.downloadSBBKImageFromData(dataToPrint);
            },

            downloadSBBKImageFromGroup(group) {
                const rawList = (group && group.obatList) ? group.obatList : [];
                const dataToPrint = {
                    'ID Permintaan': (group && group.allIds && group.allIds.length > 0) ? group.allIds[0].split('-').join('') : '-',
                    'Tanggal': (group && group.tanggal) || '',
                    'Unit/Jejaring': (group && group.unitTujuan) || '-',
                    'Detail Obat (JSON)': this.buildGroupedDetailObat(rawList)
                };
                return this.downloadSBBKImageFromData(dataToPrint);
            },