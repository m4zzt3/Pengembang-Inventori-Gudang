            // =========================================================
            // Modul Catatan Obat ED / Rusak (Terpisah dari Stok Keluar / SBBK)
            // =========================================================
            get expiredInventoryBatches() {
                if (!Array.isArray(this.inventoriObat) || this.inventoriObat.length === 0) return [];
                const depKey = `${this.inventoriObat.length}_${this._dataUpdateToken}`;
                if (this._expiredBatchesKey === depKey && this._cachedExpiredBatches) {
                    return this._cachedExpiredBatches;
                }

                const list = [];
                this.inventoriObat.forEach(ob => {
                    const namaObat = String(ob['Nama Obat'] || '').trim();
                    if (!namaObat) return;
                    const batches = this.getBatchesForObat(namaObat, false);
                    batches.forEach(b => {
                        if ((parseInt(b.jumlah) || 0) > 0 && b.ed && this.isExpired(b.ed)) {
                            list.push({
                                idObat: ob['ID'] || '',
                                namaObat: namaObat,
                                satuan: ob['Satuan'] || '',
                                noBatch: b.batch || '-',
                                ed: b.ed,
                                sumberDana: b.sumber || 'APBD',
                                jumlah: parseInt(b.jumlah) || 0,
                                batchKey: `${b.batch}|${b.ed}|${b.sumber}`
                            });
                        }
                    });
                });

                list.sort((a, b) => {
                    const da = this.formatDateForInput(a.ed) ? new Date(this.formatDateForInput(a.ed)).getTime() : 0;
                    const db = this.formatDateForInput(b.ed) ? new Date(this.formatDateForInput(b.ed)).getTime() : 0;
                    return da - db;
                });

                this._expiredBatchesKey = depKey;
                this._cachedExpiredBatches = list;
                return list;
            },

            get filteredObatEdList() {
                let result = Array.isArray(this.obatEdList) ? [...this.obatEdList] : [];

                if (this.filterBulanObatEd) {
                    const [selYear, selMonth] = this.filterBulanObatEd.split('-').map(Number);
                    result = result.filter(item => {
                        if (!item['Tanggal']) return false;
                        const parts = String(item['Tanggal']).split(' ')[0].split('/');
                        if (parts.length === 3) {
                            return parseInt(parts[2]) === selYear && parseInt(parts[1]) === selMonth;
                        }
                        return false;
                    });
                }

                if (this.filterStatusObatEd && this.filterStatusObatEd !== 'semua') {
                    const target = this.filterStatusObatEd.toLowerCase();
                    result = result.filter(item => String(item['Status'] || 'Karantina').trim().toLowerCase() === target);
                }

                if (this.filterKondisiObatEd && this.filterKondisiObatEd !== 'semua') {
                    const target = this.filterKondisiObatEd.toLowerCase();
                    result = result.filter(item => String(item['Kondisi'] || 'ED').trim().toLowerCase() === target);
                }

                if (this.searchObatEd) {
                    const q = this.searchObatEd.toLowerCase();
                    result = result.filter(item =>
                        String(item['Nama Obat'] || '').toLowerCase().includes(q) ||
                        String(item['No. Batch'] || '').toLowerCase().includes(q) ||
                        String(item['Tanggal'] || '').toLowerCase().includes(q) ||
                        String(item['Keterangan'] || '').toLowerCase().includes(q) ||
                        String(item['Status'] || '').toLowerCase().includes(q)
                    );
                }

                return result;
            },

            get obatEdStats() {
                const list = Array.isArray(this.obatEdList) ? this.obatEdList : [];
                let karantina = 0;
                let selesai = 0;
                let totalQty = 0;
                list.forEach(item => {
                    const st = String(item['Status'] || 'Karantina').trim().toLowerCase();
                    const qty = parseInt(item['Jumlah']) || 0;
                    totalQty += qty;
                    if (st === 'karantina') karantina++;
                    else selesai++;
                });
                return {
                    totalCatatan: list.length,
                    totalQty,
                    karantina,
                    selesai,
                    expiredInStock: this.expiredInventoryBatches.length
                };
            },

            _createEmptyObatEdRow() {
                return {
                    idObat: '',
                    namaObat: '',
                    satuan: '',
                    tempNamaObat: '',
                    showDropdown: false,
                    sumberDana: 'APBD',
                    noBatch: '',
                    ed: '',
                    selectedBatchKey: '',
                    jumlah: 1,
                    maxStok: 0,
                    kondisi: this.modalObatEd.kondisiUmum || 'ED',
                    keterangan: '',
                    _batches: []
                };
            },

            openModalObatEd(prefillBatch = null) {
                const today = new Date();
                const yyyy = today.getFullYear();
                const mm = String(today.getMonth() + 1).padStart(2, '0');
                const dd = String(today.getDate()).padStart(2, '0');

                this.modalObatEd.tanggal = `${yyyy}-${mm}-${dd}`;
                this.modalObatEd.kondisiUmum = 'ED';
                this.modalObatEd.statusUmum = 'Karantina';
                this.modalObatEd.keteranganUmum = prefillBatch ? 'Dikeluarkan otomatis dari batch kadaluarsa' : '';

                if (prefillBatch) {
                    const batches = this.getBatchesForObat(prefillBatch.namaObat, false);
                    this.modalObatEd.items = [{
                        idObat: prefillBatch.idObat || '',
                        namaObat: prefillBatch.namaObat,
                        satuan: prefillBatch.satuan || '',
                        tempNamaObat: prefillBatch.namaObat,
                        showDropdown: false,
                        sumberDana: prefillBatch.sumberDana || 'APBD',
                        noBatch: prefillBatch.noBatch || '',
                        ed: prefillBatch.ed || '',
                        selectedBatchKey: prefillBatch.batchKey || `${prefillBatch.noBatch}|${prefillBatch.ed}|${prefillBatch.sumberDana}`,
                        jumlah: parseInt(prefillBatch.jumlah) || 1,
                        maxStok: parseInt(prefillBatch.jumlah) || 0,
                        kondisi: 'ED',
                        keterangan: '',
                        _batches: batches
                    }];
                } else {
                    this.modalObatEd.items = [this._createEmptyObatEdRow()];
                }
                this.modalObatEd.show = true;
            },

            openModalObatEdAllExpired() {
                const expired = this.expiredInventoryBatches;
                if (expired.length === 0) {
                    return Swal.fire('Info', 'Tidak ada batch obat kadaluarsa dengan stok > 0 di inventori.', 'info');
                }
                const today = new Date();
                const yyyy = today.getFullYear();
                const mm = String(today.getMonth() + 1).padStart(2, '0');
                const dd = String(today.getDate()).padStart(2, '0');

                this.modalObatEd.tanggal = `${yyyy}-${mm}-${dd}`;
                this.modalObatEd.kondisiUmum = 'ED';
                this.modalObatEd.statusUmum = 'Karantina';
                this.modalObatEd.keteranganUmum = 'Penarikan massal batch sudah kadaluarsa';
                this.modalObatEd.items = expired.map(b => ({
                    idObat: b.idObat || '',
                    namaObat: b.namaObat,
                    satuan: b.satuan || '',
                    tempNamaObat: b.namaObat,
                    showDropdown: false,
                    sumberDana: b.sumberDana || 'APBD',
                    noBatch: b.noBatch || '',
                    ed: b.ed || '',
                    selectedBatchKey: b.batchKey,
                    jumlah: parseInt(b.jumlah) || 1,
                    maxStok: parseInt(b.jumlah) || 0,
                    kondisi: 'ED',
                    keterangan: '',
                    _batches: this.getBatchesForObat(b.namaObat, false)
                }));
                this.modalObatEd.show = true;
            },

            addObatEdRow() {
                this.modalObatEd.items.push(this._createEmptyObatEdRow());
            },

            removeObatEdRow(idx) {
                if (this.modalObatEd.items.length > 1) {
                    this.modalObatEd.items.splice(idx, 1);
                }
            },

            selectObatForEdRow(row, obat) {
                row.idObat = obat['ID'] || '';
                row.namaObat = obat['Nama Obat'] || '';
                row.satuan = obat['Satuan'] || '';
                row.tempNamaObat = obat['Nama Obat'] || '';
                row.showDropdown = false;

                const batches = this.getBatchesForObat(row.namaObat, false);
                row._batches = batches;

                if (batches.length > 0) {
                    // Prioritaskan batch yang sudah ED, jika tidak ada ambil ED terdekat
                    const expiredFirst = batches.find(b => b.ed && this.isExpired(b.ed)) || batches[0];
                    row.selectedBatchKey = `${expiredFirst.batch}|${expiredFirst.ed}|${expiredFirst.sumber}`;
                    row.noBatch = expiredFirst.batch;
                    row.ed = expiredFirst.ed;
                    row.sumberDana = expiredFirst.sumber || 'APBD';
                    row.maxStok = parseInt(expiredFirst.jumlah) || 0;
                    row.jumlah = row.maxStok > 0 ? row.maxStok : 1;
                } else {
                    const stokAPBD = parseInt(obat['Stok APBD']) || 0;
                    const stokJKN = parseInt(obat['Stok JKN']) || 0;
                    row.selectedBatchKey = '';
                    row.noBatch = '-';
                    row.ed = '';
                    row.sumberDana = stokAPBD > 0 ? 'APBD' : (stokJKN > 0 ? 'JKN' : 'APBD');
                    row.maxStok = row.sumberDana === 'APBD' ? stokAPBD : stokJKN;
                    row.jumlah = row.maxStok > 0 ? Math.min(1, row.maxStok) : 1;
                }
            },

            onObatEdBatchChange(row) {
                if (!row.selectedBatchKey) {
                    row.noBatch = '-';
                    row.ed = '';
                    const ob = this.inventoriObat.find(o => String(o['Nama Obat'] || '').trim().toUpperCase() === String(row.namaObat || '').trim().toUpperCase());
                    if (ob) {
                        row.maxStok = row.sumberDana === 'APBD' ? (parseInt(ob['Stok APBD']) || 0) : (parseInt(ob['Stok JKN']) || 0);
                    }
                    return;
                }
                const [b, e, s] = row.selectedBatchKey.split('|');
                const found = (row._batches || []).find(x => x.batch === b && x.ed === e && x.sumber === s);
                row.noBatch = b || '-';
                row.ed = e || '';
                row.sumberDana = s || 'APBD';
                row.maxStok = found ? (parseInt(found.jumlah) || 0) : 0;
                if (row.maxStok > 0) {
                    row.jumlah = row.maxStok;
                }
            },

            onObatEdSumberChange(row) {
                if (row.selectedBatchKey) return;
                const ob = this.inventoriObat.find(o => String(o['Nama Obat'] || '').trim().toUpperCase() === String(row.namaObat || '').trim().toUpperCase());
                if (ob) {
                    row.maxStok = row.sumberDana === 'APBD' ? (parseInt(ob['Stok APBD']) || 0) : (parseInt(ob['Stok JKN']) || 0);
                }
            },

            async simpanObatEd() {
                if (!this.modalObatEd.tanggal) {
                    return Swal.fire('Perhatian', 'Tanggal pencatatan wajib diisi.', 'warning');
                }
                const validItems = this.modalObatEd.items.filter(it => it.namaObat && (parseInt(it.jumlah) || 0) > 0);
                if (validItems.length === 0) {
                    return Swal.fire('Perhatian', 'Pilih minimal 1 obat dengan jumlah lebih dari 0.', 'warning');
                }

                // Validasi stok tersedia
                for (let i = 0; i < validItems.length; i++) {
                    const it = validItems[i];
                    const qty = parseInt(it.jumlah) || 0;
                    if (it.maxStok > 0 && qty > it.maxStok) {
                        return Swal.fire('Stok Tidak Cukup', `Jumlah ${it.namaObat} (${qty}) melebihi stok batch/sumber tersedia (${it.maxStok}).`, 'warning');
                    }
                    if (it.maxStok === 0) {
                        const ob = this.inventoriObat.find(o => String(o['Nama Obat'] || '').trim().toUpperCase() === String(it.namaObat || '').trim().toUpperCase());
                        const liveStok = ob ? (it.sumberDana === 'APBD' ? (parseInt(ob['Stok APBD']) || 0) : (parseInt(ob['Stok JKN']) || 0)) : 0;
                        if (qty > liveStok) {
                            return Swal.fire('Stok Tidak Cukup', `Stok ${it.sumberDana} untuk ${it.namaObat} saat ini ${liveStok}, tidak mencukupi untuk mengeluarkan ${qty}.`, 'warning');
                        }
                    }
                }

                const totalQty = validItems.reduce((sum, it) => sum + (parseInt(it.jumlah) || 0), 0);
                const confirm = await Swal.fire({
                    icon: 'warning',
                    title: 'Catat & Keluarkan Obat ED?',
                    html: `
                        <div class="text-left text-xs text-gray-600 bg-red-50 p-3 rounded-xl border border-red-200 space-y-1">
                            <p>Jumlah item: <strong>${validItems.length} baris</strong> (total <strong>${totalQty} pcs</strong>)</p>
                            <p>Status awal: <strong>${this.modalObatEd.statusUmum}</strong></p>
                            <p class="text-[11px] text-red-700 pt-1">Stok di <strong>Inventori Obat</strong> akan langsung dikurangi sesuai batch &amp; sumber dana, dan dicatat terpisah pada <strong>Catatan Obat ED</strong> (tidak masuk SBBK).</p>
                        </div>
                    `,
                    showCancelButton: true,
                    confirmButtonText: '<i class="fas fa-check mr-1.5"></i>Ya, Catat & Keluarkan',
                    cancelButtonText: 'Batal',
                    confirmButtonColor: '#dc2626',
                    cancelButtonColor: '#64748b'
                });
                if (!confirm.isConfirmed) return;

                const payload = validItems.map(it => ({
                    idObat: it.idObat || '',
                    namaObat: it.namaObat,
                    satuan: it.satuan || '',
                    jumlah: parseInt(it.jumlah) || 0,
                    sumberDana: it.sumberDana || 'APBD',
                    noBatch: it.noBatch || '-',
                    ed: it.ed || '-',
                    kondisi: it.kondisi || this.modalObatEd.kondisiUmum || 'ED',
                    status: this.modalObatEd.statusUmum || 'Karantina',
                    keterangan: (it.keterangan && it.keterangan.trim()) ? it.keterangan.trim() : (this.modalObatEd.keteranganUmum || ''),
                    tanggal: this.modalObatEd.tanggal
                }));

                this.modalObatEd.show = false;
                this.startProgress('Menyimpan Catatan Obat ED...', `${payload.length} item sedang dikeluarkan dari inventori`);
                try {
                    const res = await runApi('saveObatEd', payload);
                    this.stopProgress();
                    if (res && res.success) {
                        Swal.fire({
                            icon: 'success',
                            title: 'Berhasil Dicatat!',
                            text: res.message || 'Obat ED berhasil dicatat & dikeluarkan dari inventori.',
                            toast: true,
                            position: 'top-end',
                            showConfirmButton: false,
                            timer: 2500
                        });
                        await this.fetchData(true);
                        await this.lazyLoadObatEd();
                    } else {
                        Swal.fire('Gagal', (res && res.message) || 'Gagal menyimpan catatan obat ED.', 'error');
                    }
                } catch (err) {
                    this.stopProgress();
                    Swal.fire('Error', err.message || 'Gagal menghubungi server. Pastikan Kode.js terbaru sudah di-deploy di Apps Script.', 'error');
                }
            },

            async ubahStatusObatEd(item) {
                const currentStatus = item['Status'] || 'Karantina';
                const currentKet = item['Keterangan'] || '';

                const { value: formValues } = await Swal.fire({
                    title: 'Update Status Obat ED',
                    html: `
                        <div class="text-left space-y-3 text-sm">
                            <div class="p-2.5 rounded-xl bg-gray-50 border border-gray-200 text-xs">
                                <div class="font-bold text-gray-800">${this._escapeSBBKHtml(item['Nama Obat'])}</div>
                                <div class="text-gray-500 mt-0.5">Batch: <strong>${this._escapeSBBKHtml(item['No. Batch'] || '-')}</strong> &bull; ED: <strong>${this._escapeSBBKHtml(this.formatDisplayED(item['ED']))}</strong> &bull; Qty: <strong>${item['Jumlah']} ${this._escapeSBBKHtml(item['Satuan'] || '')}</strong></div>
                            </div>
                            <div>
                                <label class="block text-xs font-bold text-gray-700 mb-1">Status Tindak Lanjut</label>
                                <select id="swal-ed-status" class="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm outline-none">
                                    <option value="Karantina" ${currentStatus === 'Karantina' ? 'selected' : ''}>Karantina (Menunggu Pemusnahan)</option>
                                    <option value="Dimusnahkan" ${currentStatus === 'Dimusnahkan' ? 'selected' : ''}>Dimusnahkan</option>
                                    <option value="Dikembalikan" ${currentStatus === 'Dikembalikan' ? 'selected' : ''}>Dikembalikan ke Dinkes / IFK</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-xs font-bold text-gray-700 mb-1">Keterangan / No. Berita Acara</label>
                                <textarea id="swal-ed-ket" rows="2" class="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm outline-none" placeholder="Misal: BA Pemusnahan No. ...">${this._escapeSBBKHtml(currentKet)}</textarea>
                            </div>
                        </div>
                    `,
                    showCancelButton: true,
                    confirmButtonText: 'Simpan Status',
                    cancelButtonText: 'Batal',
                    confirmButtonColor: '#2563eb',
                    preConfirm: () => ({
                        status: document.getElementById('swal-ed-status').value,
                        keterangan: document.getElementById('swal-ed-ket').value
                    })
                });

                if (!formValues) return;

                this.startProgress('Memperbarui status...', item['Nama Obat']);
                try {
                    const res = await runApi('updateStatusObatEd', item['ID ED'], formValues.status, formValues.keterangan);
                    this.stopProgress();
                    if (res && res.success) {
                        item['Status'] = formValues.status;
                        item['Keterangan'] = formValues.keterangan;
                        this._dataUpdateToken++;
                        Swal.fire({ icon: 'success', title: 'Status Diperbarui', toast: true, position: 'top-end', showConfirmButton: false, timer: 1800 });
                        this.lazyLoadObatEd();
                    } else {
                        Swal.fire('Gagal', (res && res.message) || 'Gagal mengubah status.', 'error');
                    }
                } catch (err) {
                    this.stopProgress();
                    Swal.fire('Error', err.message || 'Gagal memperbarui status obat ED.', 'error');
                }
            },

            async hapusObatEd(item) {
                const confirm = await Swal.fire({
                    icon: 'warning',
                    title: 'Hapus Catatan Obat ED?',
                    html: `
                        <div class="text-left text-xs text-gray-600 bg-amber-50 p-3 rounded-xl border border-amber-200 space-y-1">
                            <p>Obat: <strong>${this._escapeSBBKHtml(item['Nama Obat'])}</strong></p>
                            <p>Jumlah: <strong>${item['Jumlah']} ${this._escapeSBBKHtml(item['Satuan'] || '')} (${this._escapeSBBKHtml(item['Sumber Dana'] || 'APBD')})</strong></p>
                            <p>Batch / ED: <strong>${this._escapeSBBKHtml(item['No. Batch'] || '-')} / ${this._escapeSBBKHtml(this.formatDisplayED(item['ED']))}</strong></p>
                            <p class="text-amber-800 pt-1">Menghapus catatan ini akan <strong>mengembalikan stok &amp; batch</strong> ke Inventori Obat.</p>
                        </div>
                    `,
                    showCancelButton: true,
                    confirmButtonText: 'Ya, Hapus & Kembalikan Stok',
                    cancelButtonText: 'Batal',
                    confirmButtonColor: '#dc2626'
                });
                if (!confirm.isConfirmed) return;

                this.startProgress('Menghapus catatan ED...', 'Mengembalikan stok ke inventori');
                try {
                    const res = await runApi('deleteObatEd', item['ID ED']);
                    this.stopProgress();
                    if (res && res.success) {
                        Swal.fire({ icon: 'success', title: 'Dihapus & Stok Dikembalikan', toast: true, position: 'top-end', showConfirmButton: false, timer: 2200 });
                        await this.fetchData(true);
                        await this.lazyLoadObatEd();
                    } else {
                        Swal.fire('Gagal', (res && res.message) || 'Gagal menghapus catatan obat ED.', 'error');
                    }
                } catch (err) {
                    this.stopProgress();
                    Swal.fire('Error', err.message || 'Gagal menghapus catatan obat ED.', 'error');
                }
            },

            printLaporanObatEd() {
                const list = this.filteredObatEdList || [];
                const periodeLabel = this.filterBulanObatEd ? ('Bulan ' + this.getMonthName(this.filterBulanObatEd)) : 'Semua Periode';
                const statusLabel = (this.filterStatusObatEd && this.filterStatusObatEd !== 'semua') ? ('Status: ' + this.filterStatusObatEd) : 'Semua Status';

                let rowsHtml = '';
                let totalQty = 0;
                if (list.length === 0) {
                    rowsHtml = `<tr><td colspan="9" style="text-align: center; padding: 18px;">Tidak ada data obat ED pada filter ini.</td></tr>`;
                } else {
                    list.forEach((item, idx) => {
                        const qty = parseInt(item['Jumlah']) || 0;
                        totalQty += qty;
                        rowsHtml += `
                            <tr>
                                <td style="text-align: center;">${idx + 1}</td>
                                <td style="text-align: center; white-space: nowrap;">${this._escapeSBBKHtml(item['Tanggal'] || '-')}</td>
                                <td style="font-weight: 600;">${this._escapeSBBKHtml(item['Nama Obat'] || '-')}</td>
                                <td style="text-align: center;">${this._escapeSBBKHtml(item['Satuan'] || '-')}</td>
                                <td style="text-align: center; font-weight: bold;">${qty}</td>
                                <td style="text-align: center;">${this._escapeSBBKHtml(item['Sumber Dana'] || '-')}</td>
                                <td style="text-align: center; white-space: nowrap;">${this._escapeSBBKHtml(item['No. Batch'] || '-')} / ${this._escapeSBBKHtml(this.formatDisplayED(item['ED']))}</td>
                                <td style="text-align: center;">${this._escapeSBBKHtml(item['Kondisi'] || 'ED')} &bull; ${this._escapeSBBKHtml(item['Status'] || 'Karantina')}</td>
                                <td>${this._escapeSBBKHtml(item['Keterangan'] || '-')}</td>
                            </tr>
                        `;
                    });
                    rowsHtml += `
                        <tr style="background-color: #f3f4f6; font-weight: bold;">
                            <td colspan="4" style="text-align: right;">TOTAL (${list.length} item)</td>
                            <td style="text-align: center;">${totalQty}</td>
                            <td colspan="4"></td>
                        </tr>
                    `;
                }

                const html = `
                    <!DOCTYPE html>
                    <html>
                    <head>
                        <title>Laporan Obat Kadaluarsa (ED) / Rusak</title>
                        <style>
                            @page { size: A4 landscape; margin: 10mm 12mm; }
                            * { box-sizing: border-box; }
                            body { font-family: 'Times New Roman', serif; background: #fff; color: #000; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                            table { width: 100%; border-collapse: collapse; font-size: 11.5px; margin-bottom: 18px; }
                            th, td { border: 1px solid #000; padding: 5px 6px; vertical-align: middle; }
                            thead th { background-color: #f3f4f6; font-weight: bold; text-align: center; }
                            thead { display: table-header-group; }
                            tr { page-break-inside: avoid; break-inside: avoid; }
                            .sig-table { border: none !important; margin-top: 24px; font-size: 13px; page-break-inside: avoid; }
                            .sig-table td { border: none !important; text-align: center; vertical-align: top; width: 50%; }
                        </style>
                    </head>
                    <body>
                        <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 4px double #000; padding-bottom: 8px; margin-bottom: 14px;">
                            <div style="width: 72px; flex-shrink: 0;"><img src="https://lh3.googleusercontent.com/u/0/d/1OcAlBObUw6Xa_tU5mAx8U2lLv55VDtyw" alt="Logo Pemkab" style="width: 100%; height: auto;"></div>
                            <div style="flex-grow: 1; text-align: center; padding: 0 12px;">
                                <h1 style="font-size: 18px; font-weight: bold; margin: 0; line-height: 1.2;">${this._escapeSBBKHtml(this.appSettings.pemerintahKabupaten || 'PEMERINTAH KABUPATEN BOJONEGORO')}</h1>
                                <h2 style="font-size: 16px; font-weight: bold; margin: 2px 0; line-height: 1.2;">${this._escapeSBBKHtml(this.appSettings.dinasKesehatan || 'DINAS KESEHATAN')}</h2>
                                <h2 style="font-size: 16px; font-weight: bold; margin: 2px 0 4px 0; line-height: 1.2;">${this._escapeSBBKHtml(this.appSettings.namaPuskesmas || 'PUSKESMAS SEKAR')}</h2>
                                <p style="margin: 0; font-size: 11px;">${this._escapeSBBKHtml(this.appSettings.alamatPuskesmas || 'Jl. Raya Sekar No. 01 Kec. Sekar - Bojonegoro')}</p>
                            </div>
                            <div style="width: 72px; flex-shrink: 0;"><img src="https://lh3.googleusercontent.com/u/0/d/1DXv6uRXIm4gJ_uCtvAYb2r_qBx39UHn4" alt="Logo Bakti Husada" style="width: 100%; height: auto;"></div>
                        </div>

                        <div style="text-align: center; margin-bottom: 14px;">
                            <h3 style="font-size: 16px; font-weight: bold; text-decoration: underline; margin: 0;">LAPORAN CATATAN OBAT KADALUARSA (ED) / RUSAK</h3>
                            <p style="margin: 4px 0 0 0; font-size: 12.5px;">${this._escapeSBBKHtml(periodeLabel)} &bull; ${this._escapeSBBKHtml(statusLabel)}</p>
                        </div>

                        <table>
                            <thead>
                                <tr>
                                    <th style="width: 30px;">No</th>
                                    <th style="width: 78px;">Tgl Catat</th>
                                    <th>Nama Obat</th>
                                    <th style="width: 65px;">Satuan</th>
                                    <th style="width: 52px;">Jumlah</th>
                                    <th style="width: 58px;">Sumber</th>
                                    <th style="width: 135px;">No. Batch / ED</th>
                                    <th style="width: 125px;">Kondisi &amp; Status</th>
                                    <th style="width: 140px;">Keterangan</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${rowsHtml}
                            </tbody>
                        </table>

                        <table class="sig-table">
                            <tr>
                                <td>
                                    Mengetahui,<br>${this._escapeSBBKHtml(this.appSettings.jabatanKepalaPuskesmas || 'Kepala Puskesmas')}<br><br><br><br>
                                    <span style="font-weight: bold; text-decoration: underline;">${this._escapeSBBKHtml(this.appSettings.namaKepalaPuskesmas || 'SUKIR, S.Kep, Ns,. M.M')}</span><br>
                                    ${this.appSettings.nipKepalaPuskesmas ? 'NIP. ' + this._escapeSBBKHtml(this.appSettings.nipKepalaPuskesmas) : ''}
                                </td>
                                <td>
                                    ${this._escapeSBBKHtml(this.appSettings.jabatanPetugas || 'Petugas Gudang Farmasi')},<br><br><br><br><br>
                                    <span style="font-weight: bold; text-decoration: underline;">${this._escapeSBBKHtml(this.appSettings.namaPetugas || 'TEGUH BUDIONO')}</span>
                                    ${this.appSettings.nipPetugas ? '<br>NIP. ' + this._escapeSBBKHtml(this.appSettings.nipPetugas) : ''}
                                </td>
                            </tr>
                        </table>
                    </body>
                    </html>
                `;
                this.printHtmlViaIframe(html);
            },
