            // Stok Masuk Admin Logic
            openModalDetailStok(title, items, group = null) {
                let sortedItems = [...items].sort((a, b) => String(a['Nama Obat']).localeCompare(String(b['Nama Obat'])));
                this.modalDetailStok.title = title;
                this.modalDetailStok.items = sortedItems;
                this.modalDetailStok.currentGroup = group;
                this.modalDetailStok.isKeluar = title.includes('Keluar') || title.includes('SBBK');
                this.modalDetailStok.show = true;
            },
            openModalStokMasuk() {
                this.modalStok.isEdit = false;
                this.modalStok.oldIds = [];
                this.modalStok.oldItems = [];
                this.modalStok.sumberUmum = '';
                this.modalStok.sumberDanaUmum = 'APBD';
                this.modalStok.hasMixedSumberDana = false;
                this.modalStok.tanggal = '';
                this.modalStok.items = [{ uid: Date.now(), idObat: '', tempNamaObat: '', namaObat: '', jumlah: '', sumberDana: 'APBD', harga: 0, noBatch: '', ed: '' }];
                this.modalStok.show = true;
            },
            setSumberDanaStokMasuk(sumber) {
                const normalized = (sumber === 'JKN') ? 'JKN' : 'APBD';
                this.modalStok.sumberDanaUmum = normalized;
                if (Array.isArray(this.modalStok.items)) {
                    this.modalStok.items.forEach(item => {
                        item.sumberDana = normalized;
                    });
                }
            },
            editStokMasuk(group) {
                this.modalStok.isEdit = true;
                this.modalStok.oldIds = group.allIds;
                this.modalStok.oldItems = group.obatList.map(item => ({
                    namaObat: item['Nama Obat'],
                    jumlah: parseInt(item['Jumlah']) || 0,
                    sumberDana: item['Sumber Dana']
                }));
                this.modalStok.sumberUmum = group.keterangan;

                const uniqueSumber = [...new Set(group.obatList.map(item => (item['Sumber Dana'] || 'APBD').trim().toUpperCase()).filter(Boolean))];
                const defaultSumber = uniqueSumber[0] === 'JKN' ? 'JKN' : 'APBD';
                this.modalStok.sumberDanaUmum = defaultSumber;
                this.modalStok.hasMixedSumberDana = uniqueSumber.length > 1;

                if (group.tanggal) {
                    this.modalStok.tanggal = this.formatDateForInput(group.tanggal);
                }

                this.modalStok.items = group.obatList.map((item, idx) => {
                    const ob = this.inventoriObat.find(o => (o['Nama Obat'] || '').trim().toUpperCase() === (item['Nama Obat'] || '').trim().toUpperCase());
                    return {
                        uid: Date.now() + idx + Math.random(),
                        idObat: ob ? ob['ID'] : '',
                        tempNamaObat: item['Nama Obat'],
                        namaObat: item['Nama Obat'],
                        jumlah: this.parseNumberSafe(item['Jumlah']) || 1,
                        harga: this.parseNumberSafe(item['Harga']),
                        sumberDana: defaultSumber,
                        noBatch: item['No. Batch'] || '',
                        ed: this.formatDateForInput(item['ED'] || item.ed || '')
                    };
                });
                this.modalStok.show = true;
            },
            addStokRow() {
                const activeSumber = this.modalStok.sumberDanaUmum || 'APBD';
                this.modalStok.items.unshift({ uid: Date.now() + Math.random(), idObat: '', tempNamaObat: '', namaObat: '', jumlah: '', sumberDana: activeSumber, harga: 0, noBatch: '', ed: '' });
            },
            handleStokMasukEnter(index) {
                this.addStokRow();
                this.$nextTick(() => this.focusStokMasukRowSearch(0));
            },
            focusStokMasukRowSearch(rowIndex) {
                const container = document.getElementById('stokMasukRows');
                if (!container) return;
                const rows = container.querySelectorAll('[data-stok-masuk-row]');
                const row = rows[rowIndex];
                if (!row) return;
                const trigger = row.querySelector('[data-search-trigger]');
                if (trigger) {
                    trigger.click();
                    setTimeout(() => {
                        const input = row.querySelector('input[data-field="search-obat"]');
                        if (input) input.focus();
                    }, 150);
                }
            },
            removeStokRow(index) {
                this.modalStok.items.splice(index, 1);
            },
            updateObatDetailStok(index) {
                const id = this.modalStok.items[index].idObat;
                const obat = this.inventoriObat.find(o => o['ID'] == id);
                if (obat) {
                    this.modalStok.items[index].namaObat = obat['Nama Obat'];
                }
            },
            async simpanStokMasukAction() {
                if (!this.modalStok.sumberUmum) return Swal.fire('Perhatian', 'Sumber/Keterangan Umum harus diisi', 'warning');
                if (this.modalStok.items.length === 0) return Swal.fire('Perhatian', 'Pilih minimal satu obat', 'warning');

                const isValid = this.modalStok.items.every(item => item.idObat && this.parseNumberSafe(item.jumlah) > 0);
                if (!isValid) return Swal.fire('Perhatian', 'Pastikan semua obat telah dipilih dan jumlah lebih dari 0', 'warning');

                // Format data ke layout yang diminta backend API saveStokMasuk (yaitu array of objects)
                const activeSumber = this.modalStok.sumberDanaUmum || 'APBD';
                const payload = this.modalStok.items.map(item => ({
                    idObat: item.idObat,
                    namaObat: item.namaObat,
                    jumlah: item.jumlah,
                    sumberDana: activeSumber,
                    harga: this.parseNumberSafe(item.harga),
                    total: (this.parseNumberSafe(item.jumlah) * this.parseNumberSafe(item.harga)),
                    keterangan: this.modalStok.sumberUmum,
                    tanggal: this.modalStok.tanggal,
                    noBatch: item.noBatch || '',
                    ed: item.ed || ''
                }));

                this.startProgress(
                    this.modalStok.isEdit ? 'Memperbarui stok masuk...' : 'Menyimpan stok masuk...',
                    this.modalStok.isEdit ? 'Menyesuaikan stok Inventori' : 'Menambahkan stok ke Inventori'
                );
                this.modalStok.show = false;
                try {
                    let res;
                    if (this.modalStok.isEdit) {
                        res = await runApi('updateStokMasuk', {
                            oldIds: this.modalStok.oldIds,
                            oldItems: this.modalStok.oldItems,
                            newPayload: payload
                        });
                    } else {
                        res = await runApi('saveStokMasuk', payload);
                    }

                    if (res.success) {
                        Swal.fire({ icon: 'success', title: 'Stok Masuk Tersimpan', toast: true, position: 'top-end', showConfirmButton: false, timer: 1500 });
                        this.fetchData();
                    } else {
                        Swal.fire('Gagal', res.message || 'Terjadi kesalahan sistem', 'error');
                    }
                } catch (e) {
                    Swal.fire('Error', 'Gagal menyimpan stok masuk', 'error');
                } finally {
                    this.stopProgress();
                }
            },
            hapusStokMasuk(id) {
                Swal.fire({
                    title: 'Hapus Riwayat?',
                    text: "Stok akan disesuaikan ulang berdasarkan penghapusan riwayat stok masuk.",
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonText: 'Ya, Hapus'
                }).then(async (result) => {
                    if (result.isConfirmed) {
                        this.startProgress('Menghapus riwayat stok masuk...', 'Menyesuaikan ulang stok Inventori');
                        try {
                            const res = await runApi('deleteStokMasuk', id);
                            if (res && res.success === false) {
                                Swal.fire({ icon: 'error', title: 'Gagal Menghapus', text: res.message || 'Terjadi kesalahan.', confirmButtonText: 'Tutup', confirmButtonColor: '#dc2626' });
                            } else {
                                Swal.fire({ icon: 'success', title: 'Riwayat Dihapus', text: 'Stok telah disesuaikan.', toast: true, position: 'top-end', showConfirmButton: false, timer: 1800 });
                                this.fetchData();
                            }
                        } catch (e) {
                            console.error('Hapus stok masuk error:', e);
                            Swal.fire({ icon: 'error', title: 'Gagal Menghapus', text: 'Terjadi kesalahan sistem. Silakan coba lagi.', confirmButtonText: 'Tutup', confirmButtonColor: '#dc2626' });
                        } finally {
                            this.stopProgress();
                        }
                    }
                });
            },

            // Stok Keluar Admin Logic
            openModalStokKeluar() {
                this.modalStokKeluar.isEdit = false;
                this.modalStokKeluar.oldIds = [];
                this.modalStokKeluar.oldItems = [];
                this.modalStokKeluar.unitTujuanUmum = '';
                this.modalStokKeluar.tanggal = '';
                this.modalStokKeluar.items = [{ uid: Date.now(), idObat: '', tempNamaObat: '', namaObat: '', jumlah: '', sumberDana: 'APBD', noBatch: '', ed: '' }];
                this.modalStokKeluar.show = true;
            },
            editStokKeluar(group) {
                this.modalStokKeluar.isEdit = true;
                this.modalStokKeluar.oldIds = group.allIds;
                this.modalStokKeluar.oldItems = group.obatList.map(item => ({
                    namaObat: item['Nama Obat'],
                    jumlah: parseInt(item['Jumlah']) || 0,
                    sumberDana: item['Sumber Dana'],
                    noBatch: item['No. Batch'] || item['noBatch'] || '',
                    ed: item['ED'] || item['ed'] || ''
                }));
                this.modalStokKeluar.unitTujuanUmum = group.unitTujuan;

                // Isi tanggal dari data group
                if (group.tanggal) {
                    this.modalStokKeluar.tanggal = this.formatDateForInput(group.tanggal);
                }

                this.modalStokKeluar.items = group.obatList.map((item, idx) => {
                    const ob = this.inventoriObat.find(o => (o['Nama Obat'] || '').trim().toUpperCase() === (item['Nama Obat'] || '').trim().toUpperCase());
                    return {
                        uid: Date.now() + idx + Math.random(),
                        idObat: ob ? ob['ID'] : (item.idObat || item['ID'] || ''),
                        tempNamaObat: item['Nama Obat'],
                        namaObat: item['Nama Obat'],
                        jumlah: parseInt(item['Jumlah']) || 1,
                        sumberDana: item['Sumber Dana'] || 'APBD',
                        noBatch: item['No. Batch'] || item['noBatch'] || '',
                        ed: this.formatDateForInput(item['ED'] || item.ed || ''),
                        _batches: ob ? this.getBatchesForObat(ob['Nama Obat']) : [] // Precompute batches list!
                    };
                });
                this.modalStokKeluar.show = true;

                // Fix: Set noBatch using setTimeout to guarantee x-for has completely finished rendering DOM options
                setTimeout(() => {
                    this.modalStokKeluar.items.forEach((item, idx) => {
                        const b = String(group.obatList[idx]['No. Batch'] || group.obatList[idx]['noBatch'] || '').trim();
                        if (b) item.noBatch = b;
                    });
                }, 50);
            },
            addStokKeluarRow() {
                this.modalStokKeluar.items.unshift({ uid: Date.now(), idObat: '', tempNamaObat: '', namaObat: '', jumlah: '', sumberDana: 'APBD', noBatch: '', ed: '' });
            },
            removeStokKeluarRow(index) {
                this.modalStokKeluar.items.splice(index, 1);
            },
            handleJumlahEnter(index) {
                this.modalStokKeluar.items.unshift({
                    uid: Date.now(), idObat: '', tempNamaObat: '', namaObat: '',
                    jumlah: '', sumberDana: 'APBD', noBatch: '', ed: ''
                });
                this.$nextTick(() => this.focusRowSearch(0));
            },
            handleJumlahTab(index) {
                this.$nextTick(() => this.focusRowSearch(index));
            },
            focusRowSearch(rowIndex) {
                const container = document.getElementById('stokKeluarRows');
                if (!container) return;
                const rows = container.querySelectorAll(':scope > div');
                const row = rows[rowIndex];
                if (!row) return;
                const trigger = row.querySelector('.cursor-pointer');
                if (trigger) {
                    trigger.click();
                    setTimeout(() => {
                        const input = row.querySelector('input[type="text"]');
                        if (input) input.focus();
                    }, 150);
                }
            },
            updateObatDetailStokKeluar(index) {
                const id = this.modalStokKeluar.items[index].idObat;
                const obat = this.inventoriObat.find(o => o['ID'] == id);
                if (obat) {
                    const item = this.modalStokKeluar.items[index];
                    item.namaObat = obat['Nama Obat'];
                    // Precompute batches agar dropdown x-for punya data untuk di-render
                    item._batches = this.getBatchesForObat(obat['Nama Obat']);
                    // Pilih batch terdekat dari seluruh sumber dana secara otomatis (FEFO)
                    this.selectNearestBatch(item);
                }
            },
            async simpanStokKeluarAction() {
                if (!this.modalStokKeluar.unitTujuanUmum) return Swal.fire('Perhatian', 'Unit Tujuan/Keterangan Umum harus diisi', 'warning');
                if (this.modalStokKeluar.items.length === 0) return Swal.fire('Perhatian', 'Pilih minimal satu obat', 'warning');

                const isValid = this.modalStokKeluar.items.every(item => item.idObat && this.parseNumberSafe(item.jumlah) > 0);
                if (!isValid) return Swal.fire('Perhatian', 'Pastikan semua obat telah dipilih dan jumlah lebih dari 0', 'warning');

                // Fix 2: Saat edit, tambahkan kembali stok lama ke stok tersedia
                // (backend akan refund stok lama sebelum memotong stok baru)
                const overStok = this.modalStokKeluar.items.some(item => {
                    let stokTersedia = this.getStokSaatIni(item.idObat, item.sumberDana);
                    if (this.modalStokKeluar.isEdit) {
                        const oldItem = this.modalStokKeluar.oldItems.find(
                            o => o.namaObat === item.namaObat && o.sumberDana === item.sumberDana
                        );
                        if (oldItem) stokTersedia += oldItem.jumlah;
                    }
                    return parseInt(item.jumlah) > stokTersedia;
                });
                if (overStok) return Swal.fire('Perhatian', 'Terdapat jumlah pemberian yang melebihi stok pada sumber dana yang dipilih!', 'warning');

                // Validasi stok per-batch (jika batch dipilih dan memiliki data jumlah di rincianStok)
                for (const item of this.modalStokKeluar.items) {
                    if (!item.noBatch || item.noBatch === '-' || item.noBatch === '') continue;
                    const batches = this.getBatchesForObat(item.namaObat || item.tempNamaObat);
                    const batchInfo = batches.find(b => b.batch === item.noBatch && b.sumber === item.sumberDana);
                    if (batchInfo && batchInfo.jumlah !== undefined) {
                        let availableBatchStock = batchInfo.jumlah;
                        if (this.modalStokKeluar.isEdit) {
                            const oldItem = this.modalStokKeluar.oldItems.find(
                                o => (o.namaObat === item.namaObat || o.namaObat === item.tempNamaObat) &&
                                    o.sumberDana === item.sumberDana &&
                                    o.noBatch === item.noBatch
                            );
                            if (oldItem) availableBatchStock += oldItem.jumlah;
                        }
                        if (parseInt(item.jumlah) > availableBatchStock) {
                            return Swal.fire({
                                icon: 'warning',
                                title: 'Stok Batch Tidak Cukup!',
                                html: `Stok pada Batch <b>${item.noBatch}</b> untuk obat <b>${item.namaObat}</b> tidak mencukupi.<br>` +
                                    `Stok tersedia di batch ini hanya <b>${availableBatchStock}</b>.`,
                                confirmButtonText: 'Mengerti'
                            });
                        }
                    }
                }

                const payload = this.modalStokKeluar.items.map(item => ({
                    idObat: item.idObat,
                    namaObat: item.namaObat,
                    jumlah: item.jumlah,
                    sumberDana: item.sumberDana,
                    unitTujuan: this.modalStokKeluar.unitTujuanUmum,
                    tanggal: this.modalStokKeluar.tanggal,
                    noBatch: item.noBatch || '',
                    ed: item.ed || ''
                }));

                this.startProgress(
                    this.modalStokKeluar.isEdit ? 'Memperbarui stok keluar...' : 'Menyimpan stok keluar...',
                    this.modalStokKeluar.isEdit ? 'Menyesuaikan stok Inventori' : 'Memotong stok Inventori'
                );
                this.modalStokKeluar.show = false;
                try {
                    let res;
                    if (this.modalStokKeluar.isEdit) {
                        res = await runApi('updateStokKeluar', {
                            oldIds: this.modalStokKeluar.oldIds,
                            oldItems: this.modalStokKeluar.oldItems,
                            newPayload: payload
                        });
                    } else {
                        res = await runApi('saveStokKeluar', payload);
                    }

                    if (res.success) {
                        Swal.fire({ icon: 'success', title: this.modalStokKeluar.isEdit ? 'Stok Diperbarui' : 'Stok Dipotong', toast: true, position: 'top-end', showConfirmButton: false, timer: 1500 });
                        this.fetchData();
                    } else {
                        Swal.fire('Gagal', res.message, 'error');
                    }
                } catch (e) {
                    Swal.fire('Error', 'Gagal menyimpan stok manual', 'error');
                } finally {
                    this.stopProgress();
                }
            },
            hapusStokKeluar(id) {
                Swal.fire({
                    title: 'Hapus Riwayat?',
                    text: "Menghapus riwayat ini akan mengembalikan stok obat ke Inventori secara otomatis.",
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonText: 'Ya, Hapus',
                    cancelButtonText: 'Batal'
                }).then(async (result) => {
                    if (result.isConfirmed) {
                        this.startProgress('Menghapus riwayat stok keluar...', 'Mengembalikan stok ke Inventori');
                        try {
                            const res = await runApi('deleteStokKeluar', id);
                            if (res && res.success === false) {
                                Swal.fire({ icon: 'error', title: 'Gagal Menghapus', text: res.message || 'Terjadi kesalahan.', confirmButtonText: 'Tutup', confirmButtonColor: '#dc2626' });
                            } else {
                                Swal.fire({ icon: 'success', title: 'Riwayat Dihapus', text: 'Stok telah dikembalikan ke Inventori.', toast: true, position: 'top-end', showConfirmButton: false, timer: 1800 });
                                this.fetchData();
                            }
                        } catch (e) {
                            console.error('Hapus stok keluar error:', e);
                            Swal.fire({ icon: 'error', title: 'Gagal Menghapus', text: 'Terjadi kesalahan sistem. Silakan coba lagi.', confirmButtonText: 'Tutup', confirmButtonColor: '#dc2626' });
                        } finally {
                            this.stopProgress();
                        }
                    }
                });
            },

            // Edit & Hapus Single Item Stok Keluar
            openModalEditItemStokKeluar(obat) {
                const namaObat = obat['Nama Obat'] || '';
                const ob = this.inventoriObat.find(o => (o['Nama Obat'] || '').trim().toUpperCase() === namaObat.trim().toUpperCase());
                const rawBatches = ob ? this.getBatchesForObat(ob['Nama Obat'], true) : [];
                
                const group = this.modalDetailStok.currentGroup;
                const rawDate = group ? group.tanggal : (obat['Tanggal'] || '');
                const rawDest = group ? (group.unitTujuan || group.keterangan) : (obat['Unit/Tujuan'] || '');

                const curBatch = String(obat['No. Batch'] || obat['noBatch'] || obat['Batch'] || '').trim();
                const curEd = String(obat['ED'] || obat['ed'] || obat['Tanggal Kadaluarsa'] || obat['Tgl Kadaluarsa'] || '').trim();
                const curSumber = String(obat['Sumber Dana'] || obat['sumberDana'] || 'APBD').trim().toUpperCase();
                const parsedEd = this.formatDateForInput(curEd) || curEd;

                const curKey = (curBatch || '-') + '|' + (parsedEd || '-') + '|' + (curSumber || 'APBD');

                let batchList = (Array.isArray(rawBatches) ? rawBatches : []).map(b => {
                    const bEd = this.formatDateForInput(b.ed) || b.ed || '-';
                    const bSumber = String(b.sumber || 'APBD').trim().toUpperCase();
                    const bBatch = String(b.batch || '-').trim();
                    return {
                        ...b,
                        batch: bBatch,
                        ed: bEd,
                        sumber: bSumber,
                        key: bBatch + '|' + bEd + '|' + bSumber
                    };
                });

                // Pastikan batch/ED sebelumnya selalu ada dan terpilih langsung
                const exactMatch = batchList.find(b => b.key === curKey);
                if (!exactMatch) {
                    batchList.unshift({
                        key: curKey,
                        batch: curBatch || '-',
                        ed: parsedEd,
                        sumber: curSumber,
                        jumlah: parseInt(obat['Jumlah']) || 0
                    });
                }

                this.modalEditItemKeluar = {
                    show: true,
                    idKeluar: obat['ID Keluar'] || obat['ID'] || '',
                    idObat: ob ? ob['ID'] : (obat['idObat'] || ''),
                    namaObat: namaObat,
                    jumlah: parseInt(obat['Jumlah']) || 1,
                    sumberDana: curSumber || 'APBD',
                    noBatch: curBatch || '-',
                    ed: parsedEd,
                    selectedBatchKey: curKey,
                    unitTujuan: rawDest,
                    tanggal: this.formatDateForInput(rawDate),
                    _batches: batchList,
                    originalObat: { ...obat }
                };

                // Sinkronkan ke DOM dropdown seketika
                this.$nextTick(() => {
                    const sel = document.getElementById('selectEditItemBatch');
                    if (sel) sel.value = curKey;
                    if (this.modalEditItemKeluar) this.modalEditItemKeluar.selectedBatchKey = curKey;
                });
                setTimeout(() => {
                    const sel = document.getElementById('selectEditItemBatch');
                    if (sel) sel.value = curKey;
                    if (this.modalEditItemKeluar) this.modalEditItemKeluar.selectedBatchKey = curKey;
                }, 50);
                setTimeout(() => {
                    const sel = document.getElementById('selectEditItemBatch');
                    if (sel) sel.value = curKey;
                    if (this.modalEditItemKeluar) this.modalEditItemKeluar.selectedBatchKey = curKey;
                }, 150);
            },

            onBatchChangeEditItem() {
                const item = this.modalEditItemKeluar;
                if (!item || !item.selectedBatchKey) return;
                const batches = item._batches || [];
                const b = batches.find(x => x.key === item.selectedBatchKey);
                if (b) {
                    item.noBatch = b.batch || '-';
                    item.ed = this.formatDateForInput(b.ed) || b.ed;
                    item.sumberDana = b.sumber === 'JKN' ? 'JKN' : 'APBD';
                }
            },

            async simpanEditItemStokKeluarAction() {
                const item = this.modalEditItemKeluar;
                const newJumlah = parseInt(item.jumlah) || 0;
                if (newJumlah <= 0) {
                    return Swal.fire('Perhatian', 'Jumlah obat harus lebih dari 0', 'warning');
                }

                // Hitung stok yang tersedia di inventori
                let stokTersedia = this.getStokSaatIni(item.idObat, item.sumberDana);
                const oldJumlah = parseInt(item.originalObat?.['Jumlah']) || 0;
                const oldSumber = item.originalObat?.['Sumber Dana'] || 'APBD';
                if (oldSumber === item.sumberDana) {
                    stokTersedia += oldJumlah;
                }
                if (newJumlah > stokTersedia) {
                    return Swal.fire('Perhatian', `Jumlah keluar (${newJumlah}) melebihi stok tersedia (${stokTersedia}) pada sumber dana ${item.sumberDana}!`, 'warning');
                }

                // Cek stok batch jika batch dipilih
                if (item.noBatch && item.noBatch !== '-' && item.noBatch !== '') {
                    const batches = this.getBatchesForObat(item.namaObat);
                    const bInfo = batches.find(b => b.batch === item.noBatch && b.sumber === item.sumberDana);
                    if (bInfo && bInfo.jumlah !== undefined) {
                        let availBatch = bInfo.jumlah;
                        if (oldSumber === item.sumberDana && item.originalObat?.['No. Batch'] === item.noBatch) {
                            availBatch += oldJumlah;
                        }
                        if (newJumlah > availBatch) {
                            return Swal.fire({
                                icon: 'warning',
                                title: 'Stok Batch Tidak Cukup!',
                                html: `Stok pada Batch <b>${item.noBatch}</b> untuk obat <b>${item.namaObat}</b> tidak mencukupi.<br>` +
                                    `Stok tersedia di batch ini hanya <b>${availBatch}</b>.`,
                                confirmButtonText: 'Mengerti'
                            });
                        }
                    }
                }

                const payload = {
                    idKeluar: item.idKeluar,
                    idObat: item.idObat,
                    namaObat: item.namaObat,
                    jumlah: newJumlah,
                    sumberDana: item.sumberDana,
                    noBatch: item.noBatch || '',
                    ed: item.ed || '',
                    unitTujuan: item.unitTujuan,
                    tanggal: item.tanggal
                };

                this.startProgress('Memperbarui item stok keluar...', 'Menyesuaikan stok Inventori');

                try {
                    const res = await runApi('updateSingleStokKeluar', payload);
                    if (res && res.success) {
                        this.modalEditItemKeluar.show = false;
                        // Update item di modalDetailStok secara in-place
                        const foundIdx = this.modalDetailStok.items.findIndex(o => (o['ID Keluar'] || o['ID']) === item.idKeluar);
                        if (foundIdx !== -1) {
                            this.modalDetailStok.items[foundIdx]['Jumlah'] = newJumlah;
                            this.modalDetailStok.items[foundIdx]['Sumber Dana'] = item.sumberDana;
                            this.modalDetailStok.items[foundIdx]['No. Batch'] = item.noBatch || '-';
                            this.modalDetailStok.items[foundIdx]['ED'] = item.ed ? this.formatDisplayED(item.ed) : '-';
                        }
                        // Update item di currentGroup.obatList jika ada
                        if (this.modalDetailStok.currentGroup && Array.isArray(this.modalDetailStok.currentGroup.obatList)) {
                            const gIdx = this.modalDetailStok.currentGroup.obatList.findIndex(o => (o['ID Keluar'] || o['ID']) === item.idKeluar);
                            if (gIdx !== -1) {
                                this.modalDetailStok.currentGroup.obatList[gIdx]['Jumlah'] = newJumlah;
                                this.modalDetailStok.currentGroup.obatList[gIdx]['Sumber Dana'] = item.sumberDana;
                                this.modalDetailStok.currentGroup.obatList[gIdx]['No. Batch'] = item.noBatch || '-';
                                this.modalDetailStok.currentGroup.obatList[gIdx]['ED'] = item.ed ? this.formatDisplayED(item.ed) : '-';
                            }
                        }

                        Swal.fire({
                            icon: 'success',
                            title: 'Item Berhasil Diperbarui',
                            text: `${item.namaObat} (${newJumlah} ${item.sumberDana})`,
                            toast: true,
                            position: 'top-end',
                            showConfirmButton: false,
                            timer: 2000
                        });
                        this.fetchData();
                    } else {
                        Swal.fire('Gagal', res ? res.message : 'Gagal memperbarui item.', 'error');
                    }
                } catch (e) {
                    Swal.fire('Error', 'Terjadi kesalahan sistem saat memperbarui item.', 'error');
                } finally {
                    this.stopProgress();
                }
            },

            bukaModalUbahTanggalKeluar() {
                const group = this.modalDetailStok.currentGroup;
                if (!group || !group.allIds || group.allIds.length === 0) {
                    return Swal.fire('Perhatian', 'Tidak ada data transaksi yang dapat diubah tanggalnya.', 'warning');
                }
                this.modalUbahTanggalKeluar = {
                    show: true,
                    tanggalLama: group.tanggal || '',
                    tanggalBaru: this.formatDateForInput(group.tanggal),
                    unitTujuan: group.unitTujuan || '',
                    allIds: [...group.allIds]
                };
            },

            async simpanUbahTanggalKeluarAction() {
                const modal = this.modalUbahTanggalKeluar;
                if (!modal.tanggalBaru) {
                    return Swal.fire('Perhatian', 'Tanggal baru harus diisi.', 'warning');
                }
                if (modal.allIds.length === 0) {
                    return Swal.fire('Perhatian', 'Tidak ada item yang dipilih.', 'warning');
                }

                this.startProgress('Mengubah tanggal transaksi...', 'Memperbarui data');
                try {
                    const res = await runApi('updateTanggalStokKeluar', {
                        ids: modal.allIds,
                        newTanggal: modal.tanggalBaru
                    });
                    if (res && res.success) {
                        // Update in-place di modalDetailStok
                        if (this.modalDetailStok.currentGroup) {
                            this.modalDetailStok.currentGroup.tanggal = res.newTanggal || modal.tanggalBaru;
                        }
                        // Update tanggal di setiap item list juga
                        this.modalDetailStok.items.forEach(item => {
                            item['Tanggal'] = res.newTanggal || modal.tanggalBaru;
                        });
                        this.modalUbahTanggalKeluar.show = false;
                        Swal.fire({
                            icon: 'success',
                            title: 'Tanggal Diubah',
                            text: res.message || 'Tanggal transaksi berhasil diperbarui.',
                            toast: true,
                            position: 'top-end',
                            showConfirmButton: false,
                            timer: 2000
                        });
                        this.fetchData();
                    } else {
                        Swal.fire('Gagal', res ? res.message : 'Gagal mengubah tanggal.', 'error');
                    }
                } catch (e) {
                    Swal.fire('Error', 'Terjadi kesalahan sistem saat mengubah tanggal.', 'error');
                } finally {
                    this.stopProgress();
                }
            },

            hapusItemStokKeluar(obat) {
                const idKeluar = obat['ID Keluar'] || obat['ID'];
                const namaObat = obat['Nama Obat'] || 'obat';
                const jumlah = obat['Jumlah'] || 0;
                const sumberDana = obat['Sumber Dana'] || 'APBD';

                Swal.fire({
                    title: 'Hapus Item Obat Ini?',
                    html: `Apakah Anda yakin ingin menghapus <b>${namaObat}</b> sebanyak <b>${jumlah} (${sumberDana})</b> dari riwayat pengeluaran ini?<br><br><span class="text-xs text-blue-600 font-semibold">Stok akan otomatis dikembalikan ke Inventori Obat.</span>`,
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonColor: '#d33',
                    cancelButtonColor: '#64748b',
                    confirmButtonText: 'Ya, Hapus Item',
                    cancelButtonText: 'Batal'
                }).then(async (result) => {
                    if (result.isConfirmed) {
                        this.startProgress('Menghapus item stok keluar...', 'Mengembalikan stok ke Inventori');
                        try {
                            const res = await runApi('deleteStokKeluar', idKeluar);
                            if (res && res.success) {
                                // Hapus dari items di modal
                                this.modalDetailStok.items = this.modalDetailStok.items.filter(o => (o['ID Keluar'] || o['ID']) !== idKeluar);
                                if (this.modalDetailStok.currentGroup && Array.isArray(this.modalDetailStok.currentGroup.obatList)) {
                                    this.modalDetailStok.currentGroup.obatList = this.modalDetailStok.currentGroup.obatList.filter(o => (o['ID Keluar'] || o['ID']) !== idKeluar);
                                }
                                // Jika sudah tidak ada item di transaksi ini, tutup modal detail
                                if (this.modalDetailStok.items.length === 0) {
                                    this.modalDetailStok.show = false;
                                }

                                Swal.fire({
                                    icon: 'success',
                                    title: 'Item Dihapus',
                                    text: `${namaObat} dihapus & stok dikembalikan!`,
                                    toast: true,
                                    position: 'top-end',
                                    showConfirmButton: false,
                                    timer: 2000
                                });
                                this.fetchData();
                            } else {
                                Swal.fire('Gagal', res ? res.message : 'Gagal menghapus item.', 'error');
                            }
                        } catch (e) {
                            Swal.fire('Error', 'Gagal menghapus item.', 'error');
                        } finally {
                            this.stopProgress();
                        }
                    }
                });
            },

            // Edit & Hapus Single Item Stok Masuk
            openModalEditItemStokMasuk(obat) {
                const namaObat = obat['Nama Obat'] || '';
                const ob = this.inventoriObat.find(o => (o['Nama Obat'] || '').trim().toUpperCase() === namaObat.trim().toUpperCase());
                const group = this.modalDetailStok.currentGroup;
                const rawDate = group ? group.tanggal : (obat['Tanggal'] || '');
                const rawKet = group ? (group.keterangan || group.penyedia) : (obat['Keterangan'] || obat['Penyedia'] || '');

                const curBatch = String(obat['No. Batch'] || obat['noBatch'] || obat['Batch'] || '').trim();
                const curEd = String(obat['ED'] || obat['ed'] || obat['Tanggal Kadaluarsa'] || obat['Tgl Kadaluarsa'] || '').trim();
                const curSumber = String(obat['Sumber Dana'] || obat['sumberDana'] || 'APBD').trim().toUpperCase();
                const parsedEd = this.formatDateForInput(curEd) || curEd;

                this.modalEditItemMasuk = {
                    show: true,
                    idMasuk: obat['ID Masuk'] || obat['ID'] || '',
                    idObat: ob ? ob['ID'] : (obat['idObat'] || ''),
                    namaObat: namaObat,
                    jumlah: parseInt(obat['Jumlah']) || 1,
                    sumberDana: curSumber || 'APBD',
                    harga: parseFloat(obat['Harga']) || 0,
                    noBatch: curBatch === '-' ? '' : curBatch,
                    ed: parsedEd,
                    keterangan: rawKet,
                    tanggal: this.formatDateForInput(rawDate),
                    originalObat: { ...obat }
                };
            },

            async simpanEditItemStokMasukAction() {
                const item = this.modalEditItemMasuk;
                const newJumlah = parseInt(item.jumlah) || 0;
                if (newJumlah <= 0) {
                    return Swal.fire('Perhatian', 'Jumlah obat masuk harus lebih dari 0', 'warning');
                }

                const payload = {
                    idMasuk: item.idMasuk,
                    idObat: item.idObat,
                    namaObat: item.namaObat,
                    jumlah: newJumlah,
                    sumberDana: item.sumberDana,
                    harga: parseFloat(item.harga) || 0,
                    total: (newJumlah * (parseFloat(item.harga) || 0)),
                    noBatch: (item.noBatch || '').trim(),
                    ed: item.ed ? this.formatDateForInput(item.ed) || item.ed : '',
                    keterangan: item.keterangan,
                    tanggal: item.tanggal
                };

                this.startProgress('Memperbarui item stok masuk...', 'Menyesuaikan stok Inventori');
                try {
                    const res = await runApi('updateSingleStokMasuk', payload);
                    if (res && res.success) {
                        // Update in-place di modalDetailStok
                        const foundIdx = this.modalDetailStok.items.findIndex(o => (o['ID Masuk'] || o['ID']) === item.idMasuk);
                        if (foundIdx !== -1) {
                            this.modalDetailStok.items[foundIdx]['Jumlah'] = newJumlah;
                            this.modalDetailStok.items[foundIdx]['Sumber Dana'] = item.sumberDana;
                            this.modalDetailStok.items[foundIdx]['Harga'] = payload.harga;
                            this.modalDetailStok.items[foundIdx]['Total'] = payload.total;
                            this.modalDetailStok.items[foundIdx]['No. Batch'] = payload.noBatch || '-';
                            this.modalDetailStok.items[foundIdx]['ED'] = payload.ed ? this.formatDisplayED(payload.ed) : '-';
                        }
                        if (this.modalDetailStok.currentGroup && Array.isArray(this.modalDetailStok.currentGroup.obatList)) {
                            const gIdx = this.modalDetailStok.currentGroup.obatList.findIndex(o => (o['ID Masuk'] || o['ID']) === item.idMasuk);
                            if (gIdx !== -1) {
                                this.modalDetailStok.currentGroup.obatList[gIdx]['Jumlah'] = newJumlah;
                                this.modalDetailStok.currentGroup.obatList[gIdx]['Sumber Dana'] = item.sumberDana;
                                this.modalDetailStok.currentGroup.obatList[gIdx]['Harga'] = payload.harga;
                                this.modalDetailStok.currentGroup.obatList[gIdx]['Total'] = payload.total;
                                this.modalDetailStok.currentGroup.obatList[gIdx]['No. Batch'] = payload.noBatch || '-';
                                this.modalDetailStok.currentGroup.obatList[gIdx]['ED'] = payload.ed ? this.formatDisplayED(payload.ed) : '-';
                            }
                        }

                        this.modalEditItemMasuk.show = false;
                        Swal.fire({
                            icon: 'success',
                            title: 'Item Berhasil Diperbarui',
                            text: `${item.namaObat} (${newJumlah} ${item.sumberDana})`,
                            toast: true,
                            position: 'top-end',
                            showConfirmButton: false,
                            timer: 2000
                        });
                        this.fetchData();
                    } else {
                        Swal.fire('Gagal', res ? res.message : 'Gagal memperbarui item stok masuk.', 'error');
                    }
                } catch (e) {
                    Swal.fire('Error', 'Terjadi kesalahan sistem saat memperbarui item stok masuk.', 'error');
                } finally {
                    this.stopProgress();
                }
            },

            hapusItemStokMasuk(obat) {
                const idMasuk = obat['ID Masuk'] || obat['ID'];
                const namaObat = obat['Nama Obat'] || 'obat';
                const jumlah = obat['Jumlah'] || 0;
                const sumberDana = obat['Sumber Dana'] || 'APBD';

                Swal.fire({
                    title: 'Hapus Item Obat Ini?',
                    html: `Apakah Anda yakin ingin menghapus <b>${namaObat}</b> sebanyak <b>${jumlah} (${sumberDana})</b> dari riwayat penerimaan ini?<br><br><span class="text-xs text-red-600 font-semibold">Stok akan otomatis dikurangkan dari Inventori Obat.</span>`,
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonColor: '#d33',
                    cancelButtonColor: '#64748b',
                    confirmButtonText: 'Ya, Hapus Item',
                    cancelButtonText: 'Batal'
                }).then(async (result) => {
                    if (result.isConfirmed) {
                        this.startProgress('Menghapus item stok masuk...', 'Menyesuaikan stok Inventori');
                        try {
                            const res = await runApi('deleteStokMasuk', idMasuk);
                            if (res && res.success) {
                                // Hapus dari items di modal
                                this.modalDetailStok.items = this.modalDetailStok.items.filter(o => (o['ID Masuk'] || o['ID']) !== idMasuk);
                                if (this.modalDetailStok.currentGroup && Array.isArray(this.modalDetailStok.currentGroup.obatList)) {
                                    this.modalDetailStok.currentGroup.obatList = this.modalDetailStok.currentGroup.obatList.filter(o => (o['ID Masuk'] || o['ID']) !== idMasuk);
                                }
                                // Jika sudah tidak ada item di transaksi ini, tutup modal detail
                                if (this.modalDetailStok.items.length === 0) {
                                    this.modalDetailStok.show = false;
                                }

                                Swal.fire({
                                    icon: 'success',
                                    title: 'Item Dihapus',
                                    text: `${namaObat} dihapus & stok disesuaikan!`,
                                    toast: true,
                                    position: 'top-end',
                                    showConfirmButton: false,
                                    timer: 2000
                                });
                                this.fetchData();
                            } else {
                                Swal.fire('Gagal', res ? res.message : 'Gagal menghapus item.', 'error');
                            }
                        } catch (e) {
                            Swal.fire('Error', 'Gagal menghapus item.', 'error');
                        } finally {
                            this.stopProgress();
                        }
                    }
                });
            },

            // Menu Logic
            openModalMenu() {
                this.modalMenu = { show: true, id: null, nama: '', icon: 'fas fa-folder', links: [{ namaLink: '', url: '' }] };
            },
            editMenu(menu) {
                this.modalMenu = {
                    show: true,
                    id: menu.id,
                    nama: menu.nama,
                    icon: menu.icon || 'fas fa-folder',
                    // Deep clone to avoid mutating main state until save
                    links: (menu.links && menu.links.length) ? JSON.parse(JSON.stringify(menu.links)) : []
                };
                if (this.modalMenu.links.length === 0) {
                    this.modalMenu.links.push({ namaLink: '', url: '' });
                }
            },
            addMenuLink() {
                this.modalMenu.links.push({ namaLink: '', url: '' });
            },
            removeMenuLink(idx) {
                this.modalMenu.links.splice(idx, 1);
            },
            async simpanMenuAction() {
                if (!this.modalMenu.nama) return Swal.fire('Perhatian', 'Label Menu harus diisi!', 'warning');

                // Filter valid links
                const validLinks = this.modalMenu.links.filter(lk => lk.namaLink.trim() !== '' && lk.url.trim() !== '');
                if (validLinks.length === 0) return Swal.fire('Perhatian', 'Tambahkan minimal satu pasang Nama Link dan URL yang valid!', 'warning');

                const payload = {
                    id: this.modalMenu.id,
                    nama: this.modalMenu.nama,
                    icon: this.modalMenu.icon,
                    link: JSON.stringify(validLinks) // Serialize for backend saving
                };

                this.isLoading = true;
                this.modalMenu.show = false;
                try {
                    const res = await runApi('saveMenu', payload);
                    if (res && res.success) {
                        Swal.fire({ icon: 'success', title: 'Menu Tersimpan', toast: true, position: 'top-end', showConfirmButton: false, timer: 1500 });
                        this.fetchData(true);
                    } else if (res) {
                        Swal.fire('Gagal', res.message, 'error');
                    }
                } catch (e) {
                    Swal.fire('Error', 'Gagal menyimpan menu.', 'error');
                }
                this.isLoading = false;
            },
            async hapusMenu(id) {
                Swal.fire({
                    title: 'Hapus Menu?',
                    text: "Apakah Anda yakin ingin menghapus menu berserta link-nya?",
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonColor: '#d33',
                    confirmButtonText: 'Ya, Hapus'
                }).then(async (result) => {
                    if (result.isConfirmed) {
                        this.isLoading = true;
                        await runApi('deleteMenu', id);
                        this.fetchData();
                    }
                });
            }