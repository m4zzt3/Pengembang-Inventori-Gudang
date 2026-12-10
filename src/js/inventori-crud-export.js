            // Helper parsing tanggal fleksibel: 'dd/MM/yyyy', 'dd/MM/yyyy HH:mm:ss', 'yyyy-MM-dd', atau Date
            parseTanggalToTimestamp(dStr) {
                if (!dStr || dStr === '-') return 0;
                if (dStr instanceof Date) return isNaN(dStr.getTime()) ? 0 : dStr.getTime();
                const str = String(dStr).trim();
                if (!str) return 0;

                const parts = str.split(/\s+/);
                const datePart = parts[0];
                const timePart = parts[1] || '00:00:00';
                const [hr = 0, min = 0, sec = 0] = timePart.split(':').map(n => parseInt(n, 10) || 0);

                if (datePart.includes('/')) {
                    const segs = datePart.split('/');
                    if (segs.length === 3) {
                        const d = parseInt(segs[0], 10);
                        const m = parseInt(segs[1], 10);
                        const y = parseInt(segs[2], 10);
                        if (!isNaN(d) && !isNaN(m) && !isNaN(y)) {
                            return new Date(y, m - 1, d, hr, min, sec).getTime();
                        }
                    }
                } else if (datePart.includes('-')) {
                    const segs = datePart.split('T')[0].split('-');
                    if (segs.length === 3) {
                        const y = parseInt(segs[0], 10);
                        const m = parseInt(segs[1], 10);
                        const d = parseInt(segs[2], 10);
                        if (!isNaN(d) && !isNaN(m) && !isNaN(y)) {
                            return new Date(y, m - 1, d, hr, min, sec).getTime();
                        }
                    }
                }

                const fallback = new Date(str).getTime();
                return isNaN(fallback) ? 0 : fallback;
            },

            // Inventori Logic
            openKartuStok(obat) {
                // Jika di halaman jejaring, gunakan kartu stok jejaring
                if (this.currentPage === 'jejaring-inventori') {
                    this.openKartuStokJejaring(obat);
                    return;
                }
                this.modalKartuStok.obat = obat;
                this.modalKartuStok.filterBulan = this.filterSatuTahun ? this.filterBulanInventori.split('-')[0] : this.filterBulanInventori;

                if (!this.filterBulanInventori) {
                    Swal.fire('Info', 'Pilih bulan terlebih dahulu', 'info');
                    return;
                }
                const [selYear, selMonth] = this.filterBulanInventori.split('-').map(Number);
                const isTahunan = this.filterSatuTahun;

                let riwayat = [];

                // Filter Stok Masuk
                this.stokMasukList.forEach(sm => {
                    if (sm['Nama Obat'] === obat['Nama Obat']) {
                        const ts = this.parseTanggalToTimestamp(sm['Tanggal']);
                        const dt = ts ? new Date(ts) : null;
                        const y = dt ? dt.getFullYear() : 0;
                        const m = dt ? (dt.getMonth() + 1) : 0;
                        if (y === selYear && (isTahunan || m === selMonth)) {
                            riwayat.push({
                                tanggal: sm['Tanggal'],
                                _ts: ts,
                                _order: 0,
                                jenis: 'Masuk',
                                sumberTujuan: sm['Keterangan'] || '-',
                                jumlah: parseInt(sm['Jumlah']) || 0,
                                sumberDana: sm['Sumber Dana'],
                                keterangan: '-'
                            });
                        }
                    }
                });

                // Filter Stok Keluar
                this.stokKeluarList.forEach(sk => {
                    if (sk['Nama Obat'] === obat['Nama Obat']) {
                        const ts = this.parseTanggalToTimestamp(sk['Tanggal']);
                        const dt = ts ? new Date(ts) : null;
                        const y = dt ? dt.getFullYear() : 0;
                        const m = dt ? (dt.getMonth() + 1) : 0;
                        if (y === selYear && (isTahunan || m === selMonth)) {
                            riwayat.push({
                                tanggal: sk['Tanggal'],
                                _ts: ts,
                                _order: 1,
                                jenis: 'Keluar',
                                sumberTujuan: sk['Unit/Tujuan'] || '-',
                                jumlah: parseInt(sk['Jumlah']) || 0,
                                sumberDana: sk['Sumber Dana'],
                                keterangan: '-'
                            });
                        }
                    }
                });

                // Filter Catatan Obat ED / Rusak (tetap dihitung keluar di Kartu Stok agar saldo klop)
                (this.obatEdList || []).forEach(ed => {
                    if (String(ed['Nama Obat'] || '').trim().toUpperCase() === String(obat['Nama Obat'] || '').trim().toUpperCase()) {
                        const ts = this.parseTanggalToTimestamp(ed['Tanggal']);
                        const dt = ts ? new Date(ts) : null;
                        const y = dt ? dt.getFullYear() : 0;
                        const m = dt ? (dt.getMonth() + 1) : 0;
                        if (y === selYear && (isTahunan || m === selMonth)) {
                            const kondisi = ed['Kondisi'] || 'ED';
                            const status = ed['Status'] || 'Karantina';
                            const batchInfo = ed['No. Batch'] && ed['No. Batch'] !== '-' ? `Batch ${ed['No. Batch']}` : '';
                            const ketExtra = [status, batchInfo, ed['Keterangan'] || ''].filter(Boolean).join(' • ');
                            riwayat.push({
                                tanggal: ed['Tanggal'],
                                _ts: ts,
                                _order: 2,
                                jenis: `Keluar (${kondisi})`,
                                sumberTujuan: `Catatan Obat ${kondisi}${ketExtra ? ' — ' + ketExtra : ''}`,
                                jumlah: parseInt(ed['Jumlah']) || 0,
                                sumberDana: ed['Sumber Dana'] || 'APBD',
                                keterangan: ed['Keterangan'] || '-'
                            });
                        }
                    }
                });

                // Urutkan kronologis berdasarkan tanggal (jika tanggal sama, Masuk di atas Keluar)
                riwayat.sort((a, b) => (a._ts - b._ts) || (a._order - b._order));

                this.modalKartuStok.riwayat = riwayat;
                this.modalKartuStok.show = true;
            },

            // Kartu Stok untuk Jejaring (menggunakan jejaringStokMasukList)
            openKartuStokJejaring(obat) {
                this.modalKartuStok.obat = obat;
                this.modalKartuStok.filterBulan = this.filterSatuTahun ? this.filterBulanInventori.split('-')[0] : this.filterBulanInventori;

                if (!this.filterBulanInventori) {
                    Swal.fire('Info', 'Pilih bulan terlebih dahulu', 'info');
                    return;
                }
                const [selYear, selMonth] = this.filterBulanInventori.split('-').map(Number);
                const isTahunan = this.filterSatuTahun;

                let riwayat = [];

                // Filter Stok Masuk dari jejaring (SBBK dari Admin Gudang)
                this.jejaringStokMasukList.forEach(sm => {
                    if (sm['Nama Obat'] === obat['Nama Obat']) {
                        const ts = this.parseTanggalToTimestamp(sm['Tanggal']);
                        const dt = ts ? new Date(ts) : null;
                        const y = dt ? dt.getFullYear() : 0;
                        const m = dt ? (dt.getMonth() + 1) : 0;
                        if (y === selYear && (isTahunan || m === selMonth)) {
                            riwayat.push({
                                tanggal: sm['Tanggal'],
                                _ts: ts,
                                _order: 0,
                                jenis: 'Masuk (SBBK)',
                                sumberTujuan: sm['Pengirim'] || sm['Tujuan Jejaring'] || '-',
                                jumlah: parseInt(sm['Jumlah']) || 0,
                                sumberDana: sm['Sumber Dana'],
                                keterangan: 'No. SBBK: ' + (sm['No SBBK'] || '-')
                            });
                        }
                    }
                });

                // Tambahkan penyesuaian opname ke Kartu Stok
                this.jejaringOpnameList.forEach(op => {
                    if (op['Nama Obat'] === obat['Nama Obat']) {
                        const ts = this.parseTanggalToTimestamp(op['Tanggal']);
                        const dt = ts ? new Date(ts) : null;
                        const y = dt ? dt.getFullYear() : 0;
                        const m = dt ? (dt.getMonth() + 1) : 0;
                        if (y === selYear && (isTahunan || m === selMonth)) {
                            const sysAPBD = parseInt(op['Stok Sistem APBD']) || 0;
                            const realAPBD = parseInt(op['Stok Nyata APBD']) || 0;
                            const diffAPBD = realAPBD - sysAPBD;

                            const sysJKN = parseInt(op['Stok Sistem JKN']) || 0;
                            const realJKN = parseInt(op['Stok Nyata JKN']) || 0;
                            const diffJKN = realJKN - sysJKN;

                            if (diffAPBD !== 0) {
                                riwayat.push({
                                    tanggal: op['Tanggal'],
                                    _ts: ts,
                                    _order: diffAPBD > 0 ? 0 : 1,
                                    jenis: diffAPBD > 0 ? 'Masuk (Penyesuaian)' : 'Keluar (Penyesuaian)',
                                    sumberTujuan: 'Stok Opname',
                                    jumlah: Math.abs(diffAPBD),
                                    sumberDana: 'APBD',
                                    keterangan: op['Keterangan'] || 'Penyesuaian Stok'
                                });
                            }

                            if (diffJKN !== 0) {
                                riwayat.push({
                                    tanggal: op['Tanggal'],
                                    _ts: ts,
                                    _order: diffJKN > 0 ? 0 : 1,
                                    jenis: diffJKN > 0 ? 'Masuk (Penyesuaian)' : 'Keluar (Penyesuaian)',
                                    sumberTujuan: 'Stok Opname',
                                    jumlah: Math.abs(diffJKN),
                                    sumberDana: 'JKN',
                                    keterangan: op['Keterangan'] || 'Penyesuaian Stok'
                                });
                            }
                        }
                    }
                });

                // Urutkan kronologis berdasarkan tanggal (jika tanggal sama, Masuk di atas Keluar)
                riwayat.sort((a, b) => (a._ts - b._ts) || (a._order - b._order));

                this.modalKartuStok.riwayat = riwayat;
                this.modalKartuStok.show = true;
            },

            // Minta Obat dari Inventori Jejaring
            mintaObatJejaring(original, calcObat) {
                const stokGudang = calcObat.stokGudang;
                if (stokGudang <= 0) {
                    return Swal.fire({ icon: 'warning', title: 'Stok Kosong di Gudang', text: 'Obat ini sedang tidak tersedia di Gudang.' });
                }
                const nama = calcObat.nama || (original ? original['Nama Obat'] : '');
                const id = (original ? original['ID'] : '') || calcObat.id || '';
                const satuan = calcObat.satuan || (original ? original['Satuan'] : '');

                this.openModalMintaObat(id, nama, satuan, stokGudang);
            },

            openRiwayatMasuk(obat) {
                if (this.loginData.role !== 'admin') return;

                this.modalRiwayatMasuk.obat = obat;
                let riwayat = [];

                // Filter Stok Masuk (Semua waktu)
                this.stokMasukList.forEach(sm => {
                    if (sm['Nama Obat'] === obat['Nama Obat']) {
                        riwayat.push({
                            tanggal: sm['Tanggal'] || '-',
                            _ts: this.parseTanggalToTimestamp(sm['Tanggal']),
                            sumberTujuan: sm['Keterangan'] || '-',
                            jumlah: parseInt(sm['Jumlah']) || 0,
                            harga: this.parseNumberSafe(sm['Harga']),
                            sumberDana: sm['Sumber Dana'] || '-',
                            'No. Batch': sm['No. Batch'] || '-',
                            'ED': sm['ED'] || '-'
                        });
                    }
                });

                // Urutkan terbaru di atas
                riwayat.sort((a, b) => b._ts - a._ts);

                this.modalRiwayatMasuk.riwayat = riwayat;
                this.modalRiwayatMasuk.show = true;
            },

            openModalObat(isEdit = false) {
                this.modalObat.fromStokMasuk = false;
                this.modalObat.stokMasukTargetUid = null;
                if (!isEdit) {
                    this.modalObat.data = { id: null, nama: '', satuan: 'Tablet', stokAPBD: 0, stokJKN: 0, keterangan: '', kategori: '', rincianStok: [] };
                }
                this.modalObat.show = true;
            },
            openModalObatFromStokMasuk(prefillName = '', targetUid = null) {
                const cleanName = String(prefillName || '').trim().toUpperCase();
                this.modalObat.fromStokMasuk = true;
                this.modalObat.stokMasukTargetUid = targetUid;
                this.modalObat.data = {
                    id: null,
                    nama: cleanName,
                    satuan: 'TABLET',
                    stokAPBD: 0,
                    stokJKN: 0,
                    keterangan: '',
                    kategori: '',
                    rincianStok: []
                };
                this.modalObat.show = true;
                this.$nextTick(() => {
                    if (cleanName && this.$refs.inputSatuanObatModal) {
                        this.$refs.inputSatuanObatModal.focus();
                        this.$refs.inputSatuanObatModal.select();
                    } else if (this.$refs.inputNamaObatModal) {
                        this.$refs.inputNamaObatModal.focus();
                    }
                });
            },
            closeModalObat() {
                this.modalObat.show = false;
                this.modalObat.fromStokMasuk = false;
                this.modalObat.stokMasukTargetUid = null;
            },
            assignObatToStokMasukRow(obat, targetUid = null) {
                if (!obat || !this.modalStok || !Array.isArray(this.modalStok.items)) return;
                let targetIdx = -1;
                if (targetUid !== null && targetUid !== undefined) {
                    targetIdx = this.modalStok.items.findIndex(it => it.uid === targetUid);
                }
                if (targetIdx === -1) {
                    targetIdx = this.modalStok.items.findIndex(it => !it.idObat);
                }
                if (targetIdx === -1) {
                    this.modalStok.items.unshift({
                        uid: Date.now() + Math.random(),
                        idObat: obat['ID'],
                        tempNamaObat: obat['Nama Obat'],
                        namaObat: obat['Nama Obat'],
                        jumlah: '',
                        sumberDana: (this.modalStok && this.modalStok.sumberDanaUmum) || 'APBD',
                        harga: 0,
                        noBatch: '',
                        ed: ''
                    });
                } else {
                    const row = this.modalStok.items[targetIdx];
                    row.idObat = obat['ID'];
                    row.tempNamaObat = obat['Nama Obat'];
                    row.namaObat = obat['Nama Obat'];
                }
            },
            editObat(obat, fullObatData = null) {
                let rincian = [];
                try {
                    if (obat['Rincian Stok']) {
                        let parsed = typeof obat['Rincian Stok'] === 'string' ? JSON.parse(obat['Rincian Stok']) : obat['Rincian Stok'];
                        if (Array.isArray(parsed)) rincian = parsed;
                    }
                } catch (e) { }

                const currentStokAPBD = parseInt(obat['Stok APBD']) || 0;
                const currentStokJKN = parseInt(obat['Stok JKN']) || 0;

                // Jika rincian kosong, coba buatkan default berdasarkan stok saat ini & history terakhir
                if (rincian.length === 0) {
                    // Karena stokMasukList sudah di-reverse di fetchData, index awal adalah data terbaru
                    const history = this.stokMasukList.filter(sm => sm['Nama Obat'] === obat['Nama Obat']);

                    if (currentStokAPBD > 0) {
                        const latestAPBD = history.find(h => h['Sumber Dana'] === 'APBD' && h['ED'] && h['ED'] !== '-');
                        rincian.push({
                            jumlah: currentStokAPBD,
                            sumber: 'APBD',
                            batch: latestAPBD ? latestAPBD['No. Batch'] : '',
                            ed: latestAPBD ? latestAPBD['ED'] : ''
                        });
                    }

                    if (currentStokJKN > 0) {
                        const latestJKN = history.find(h => h['Sumber Dana'] === 'JKN' && h['ED'] && h['ED'] !== '-');
                        rincian.push({
                            jumlah: currentStokJKN,
                            sumber: 'JKN',
                            batch: latestJKN ? latestJKN['No. Batch'] : '',
                            ed: latestJKN ? latestJKN['ED'] : ''
                        });
                    }
                }

                // Normalisasi semua ED pada rincianStok ke format YYYY-MM-DD untuk input date
                const normalizedRincian = rincian.map(item => ({
                    jumlah: parseInt(item.jumlah || item.Jumlah) || 0,
                    sumber: item.sumber || item.Sumber || item.sumberDana || 'APBD',
                    batch: item.batch || item.Batch || item.noBatch || item['No. Batch'] || '',
                    ed: this.formatDateForInput(item.ed || item.ED || item['ED'] || item.expired || '')
                }));

                this.modalObat.data = {
                    id: obat['ID'],
                    nama: obat['Nama Obat'],
                    satuan: obat['Satuan'],
                    stokAPBD: currentStokAPBD,
                    stokJKN: currentStokJKN,
                    keterangan: obat['Keterangan Obat'],
                    kategori: (obat['Kategori'] || obat['kategori'] || obat[''] || '').trim(),
                    rincianStok: normalizedRincian
                };
                if (fullObatData) {
                    this.modalObat.data.sisaStok = fullObatData.totalAkhir;
                    this.modalObat.data.nearestBatch = fullObatData.nearestBatch;
                    this.modalObat.data.nearestED = fullObatData.nearestED;
                    this.modalObat.data.nearestSumber = fullObatData.nearestSumber;
                } else {
                    this.modalObat.data.sisaStok = undefined;
                    this.modalObat.data.nearestBatch = '-';
                    this.modalObat.data.nearestED = '-';
                    this.modalObat.data.nearestSumber = '-';
                }
                this.openModalObat(true);
            },
            tambahRincianStok() {
                if (!this.modalObat.data.rincianStok) this.modalObat.data.rincianStok = [];
                this.modalObat.data.rincianStok.push({ jumlah: 0, sumber: 'APBD', batch: '', ed: '' });
            },
            hapusRincianStok(index) {
                this.modalObat.data.rincianStok.splice(index, 1);
            },
            hitungTotalStokDariRincian() {
                let apbd = 0; let jkn = 0;
                if (this.modalObat.data.rincianStok) {
                    this.modalObat.data.rincianStok.forEach(item => {
                        let jml = parseInt(item.jumlah) || 0;
                        if (item.sumber === 'APBD') apbd += jml;
                        if (item.sumber === 'JKN') jkn += jml;
                    });
                }
                this.modalObat.data.stokAPBD = apbd;
                this.modalObat.data.stokJKN = jkn;
            },
            async simpanObatAction() {
                const namaObat = String(this.modalObat.data.nama || '').trim().toUpperCase();
                if (!namaObat) {
                    return Swal.fire('Perhatian', 'Nama obat wajib diisi.', 'warning');
                }
                this.modalObat.data.nama = namaObat;

                const isFromStokMasuk = !!this.modalObat.fromStokMasuk;
                const targetUid = this.modalObat.stokMasukTargetUid;

                // Cek duplikat saat tambah obat baru
                if (!this.modalObat.data.id) {
                    const existing = this.inventoriObat.find(o => String(o['Nama Obat'] || '').trim().toUpperCase() === namaObat);
                    if (existing) {
                        if (isFromStokMasuk) {
                            this.assignObatToStokMasukRow(existing, targetUid);
                            this.closeModalObat();
                            Swal.fire({
                                icon: 'info',
                                title: 'Obat sudah ada & otomatis dipilih',
                                text: existing['Nama Obat'],
                                toast: true,
                                position: 'top-end',
                                showConfirmButton: false,
                                timer: 2000
                            });
                            return;
                        }
                        return Swal.fire('Perhatian', `Obat "${namaObat}" sudah ada di Inventori.`, 'warning');
                    }
                }

                const payload = Object.assign({}, this.modalObat.data, { nama: namaObat });
                if (isFromStokMasuk) {
                    payload.stokAPBD = 0;
                    payload.stokJKN = 0;
                    payload.rincianStok = [];
                }

                this.closeModalObat();

                if (isFromStokMasuk) {
                    this.startProgress('Menyimpan obat baru...', 'Menambahkan ke Inventori & memilih di Stok Masuk');
                    try {
                        const res = await runApi('saveObat', payload);
                        if (res && res.success) {
                            this.updateProgress('Menyinkronkan daftar obat...', 'Memilih obat baru di form Stok Masuk');
                            await this.fetchData(true);
                            const createdObat = (res.id ? this.inventoriObat.find(o => String(o['ID']) === String(res.id)) : null)
                                || this.inventoriObat.find(o => String(o['Nama Obat'] || '').trim().toUpperCase() === namaObat);
                            if (createdObat) {
                                this.assignObatToStokMasukRow(createdObat, targetUid);
                                Swal.fire({
                                    icon: 'success',
                                    title: 'Obat ditambahkan & dipilih',
                                    text: createdObat['Nama Obat'],
                                    toast: true,
                                    position: 'top-end',
                                    showConfirmButton: false,
                                    timer: 2000
                                });
                            } else {
                                Swal.fire({
                                    icon: 'success',
                                    title: 'Obat tersimpan',
                                    text: 'Silakan pilih obat dari daftar pencarian.',
                                    toast: true,
                                    position: 'top-end',
                                    showConfirmButton: false,
                                    timer: 2000
                                });
                            }
                        } else {
                            Swal.fire('Gagal', (res && res.message) || 'Gagal menyimpan obat baru.', 'error');
                        }
                    } catch (e) {
                        Swal.fire('Error', 'Gagal menyimpan obat baru.', 'error');
                    } finally {
                        this.stopProgress();
                    }
                    return;
                }

                this.isLoading = true;
                try {
                    const res = await runApi('saveObat', payload);
                    if (res && res.success) {
                        Swal.fire({ icon: 'success', title: 'Tersimpan', toast: true, position: 'top-end', showConfirmButton: false, timer: 1500 });
                        await this.fetchData(true);
                    } else {
                        Swal.fire('Gagal', (res && res.message) || 'Gagal menyimpan.', 'error');
                    }
                } catch (e) {
                    Swal.fire('Error', 'Gagal menyimpan.', 'error');
                }
                this.isLoading = false;
            },
            hapusObat(id) {
                Swal.fire({
                    title: 'Hapus Obat?',
                    text: "Data yang dihapus tidak dapat dikembalikan!",
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonColor: '#d33',
                    cancelButtonColor: '#3085d6',
                    confirmButtonText: 'Ya, Hapus!'
                }).then(async (result) => {
                    if (result.isConfirmed) {
                        this.isLoading = true;
                        await runApi('deleteObat', id);
                        this.fetchData();
                    }
                });
            },

            exportInventori() {
                let katSuffix = '';
                if (this.filterKategoriObat && this.filterKategoriObat !== 'semua') {
                    if (this.filterKategoriObat === 'tanpa_kategori') {
                        katSuffix = 'Tanpa_Kategori_';
                    } else {
                        katSuffix = this.filterKategoriObat.trim().replace(/[^a-zA-Z0-9_-]/g, '_') + '_';
                    }
                }

                let tableHtml = `
                    <table border="1">
                        <thead>
                            <tr>
                                <th rowspan="2" style="background-color: #f3f4f6;">Nama Obat</th>
                                <th rowspan="2" style="background-color: #f3f4f6;">Satuan</th>
                                <th colspan="4" style="background-color: #f3f4f6; text-align: center;">APBD</th>
                                <th colspan="4" style="background-color: #f3f4f6; text-align: center;">JKN</th>
                                <th rowspan="2" style="background-color: #f3f4f6;">Total Akhir</th>
                            </tr>
                            <tr>
                                <th style="background-color: #f3f4f6;">Awal</th>
                                <th style="background-color: #f3f4f6;">Masuk</th>
                                <th style="background-color: #f3f4f6;">Keluar</th>
                                <th style="background-color: #f3f4f6;">Akhir</th>
                                <th style="background-color: #f3f4f6;">Awal</th>
                                <th style="background-color: #f3f4f6;">Masuk</th>
                                <th style="background-color: #f3f4f6;">Keluar</th>
                                <th style="background-color: #f3f4f6;">Akhir</th>
                            </tr>
                        </thead>
                        <tbody>
                `;

                this.groupedLaporanInventori.forEach(group => {
                    tableHtml += `
                        <tr style="background-color: #e5e7eb; font-weight: bold;">
                            <td colspan="11" style="background-color: #e5e7eb; font-weight: bold;">${group.kategori} (${group.items.length} obat)</td>
                        </tr>
                    `;
                    group.items.forEach(obat => {
                        tableHtml += `
                            <tr>
                                <td>${obat.nama}</td>
                                <td>${obat.satuan}</td>
                                <td>${obat.awalAPBD}</td>
                                <td>${obat.masukAPBD}</td>
                                <td>${obat.keluarAPBD}</td>
                                <td>${obat.akhirAPBD}</td>
                                <td>${obat.awalJKN}</td>
                                <td>${obat.masukJKN}</td>
                                <td>${obat.keluarJKN}</td>
                                <td>${obat.akhirJKN}</td>
                                <td>${obat.totalAkhir}</td>
                            </tr>
                        `;
                    });
                });

                tableHtml += `</tbody></table>`;

                const blob = new Blob([tableHtml], { type: 'application/vnd.ms-excel' });
                const link = document.createElement("a");
                link.href = URL.createObjectURL(blob);
                let fileName = `Laporan_Inventori_${katSuffix}${this.filterBulanInventori || 'Semua'}${this.filterSatuTahun ? '_1Tahun' : ''}.xls`;
                link.download = fileName;
                link.click();
            },

            printStatusOpnameJejaring() {
                const dataList = this.filteredOpnameStatusList || [];
                if (dataList.length === 0) {
                    return Swal.fire({ icon: 'warning', title: 'Data Kosong', text: 'Tidak ada data pemantauan stok opname untuk dicetak.' });
                }

                const blnText = this.filterBulanMonitoringOpname ? 'Bulan ' + this.getMonthName(this.filterBulanMonitoringOpname) : 'Semua Bulan';
                const totalUnit = this.statsMonitoringOpname.total || dataList.length;
                const sudahOpname = this.statsMonitoringOpname.sudah || 0;
                const belumOpname = this.statsMonitoringOpname.belum || 0;
                const persen = totalUnit > 0 ? Math.round((sudahOpname / totalUnit) * 100) : 0;

                let rowsHtml = '';
                dataList.forEach((item, idx) => {
                    const isDone = item.sudahOpnameBulanIni !== undefined ? item.sudahOpnameBulanIni : item.sudahOpname;
                    const statusText = isDone ? 'Sudah Opname' : 'Belum Opname';
                    const statusColor = isDone ? '#15803d' : '#b91c1c';
                    const lastDate = item.terakhirOpname || item.tanggalTerakhir || '-';
                    const itemCount = item.opnameItemCount !== undefined ? item.opnameItemCount : (item.totalItemDiopname || 0);

                    rowsHtml += `
                        <tr>
                            <td style="text-align: center;">${idx + 1}</td>
                            <td style="font-weight: bold; text-transform: uppercase;">${item.namaDesa || '-'}</td>
                            <td style="text-align: center; font-weight: bold; color: ${statusColor};">${statusText}</td>
                            <td style="text-align: center;">${lastDate}</td>
                            <td style="text-align: center; font-weight: bold;">${itemCount} Item</td>
                        </tr>
                    `;
                });

                const printWindow = window.open('', '_blank', 'width=950,height=750');
                printWindow.document.write(`
                    <!DOCTYPE html>
                    <html>
                    <head>
                        <title>Cetak Pemantauan Status Stok Opname Jejaring</title>
                        <style>
                            @page { size: A4 portrait; margin: 10mm; }
                            body { font-family: Arial, sans-serif; font-size: 9.5pt; color: #0f172a; margin: 0; padding: 8px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                            .kop-surat { display: flex; justify-content: space-between; align-items: center; border-bottom: 4px double #000; padding-bottom: 8px; margin-bottom: 10px; }
                            .kop-logo { width: 65px; flex-shrink: 0; }
                            .kop-logo img { width: 100%; height: auto; }
                            .kop-text { flex-grow: 1; text-align: center; padding: 0 12px; color: #000; }
                            .kop-text h1 { font-size: 14pt; font-weight: bold; margin: 0; line-height: 1.2; text-transform: uppercase; }
                            .kop-text h2 { font-size: 12.5pt; font-weight: bold; margin: 2px 0; line-height: 1.2; text-transform: uppercase; }
                            .kop-text p { margin: 2px 0 0 0; font-size: 9pt; color: #000; }
                            .judul-laporan { text-align: center; margin-bottom: 10px; }
                            .judul-laporan h3 { margin: 0; font-size: 11.5pt; font-weight: bold; text-transform: uppercase; text-decoration: underline; color: #0f172a; }
                            .judul-laporan p { margin: 3px 0 0 0; font-size: 9pt; color: #334155; }
                            .summary-box { display: flex; justify-content: space-around; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px; margin-bottom: 12px; font-size: 9pt; text-align: center; }
                            .summary-item { font-weight: bold; }
                            .summary-item span { display: block; font-size: 11pt; margin-top: 2px; }
                            table.data-table { width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 9pt; }
                            table.data-table th, table.data-table td { border: 1px solid #94a3b8; padding: 5px 8px; }
                            table.data-table th { background-color: #f1f5f9; text-transform: uppercase; font-size: 8pt; text-align: center; font-weight: bold; }
                            .ttd-table { width: 100%; border: none !important; margin-top: 24px; font-size: 9.5pt; page-break-inside: avoid; break-inside: avoid; color: #000; }
                            .ttd-table td { border: none !important; padding: 0; text-align: center; width: 50%; vertical-align: top; }
                        </style>
                    </head>
                    <body>
                        <div class="kop-surat">
                            <div class="kop-logo">
                                <img src="https://lh3.googleusercontent.com/u/0/d/1OcAlBObUw6Xa_tU5mAx8U2lLv55VDtyw" alt="Logo Pemkab">
                            </div>
                            <div class="kop-text">
                                <h1>${(this.appSettings && this.appSettings.pemerintahKabupaten) || 'PEMERINTAH KABUPATEN BOJONEGORO'}</h1>
                                <h2>${(this.appSettings && this.appSettings.dinasKesehatan) || 'DINAS KESEHATAN'}</h2>
                                <h2>${(this.appSettings && this.appSettings.namaPuskesmas) || 'PUSKESMAS SEKAR'}</h2>
                                <p>${(this.appSettings && this.appSettings.alamatPuskesmas) || 'Jl. Raya Sekar No. 01 Kec. Sekar - Bojonegoro'}</p>
                            </div>
                            <div class="kop-logo">
                                <img src="https://lh3.googleusercontent.com/u/0/d/1DXv6uRXIm4gJ_uCtvAYb2r_qBx39UHn4" alt="Logo Bakti Husada">
                            </div>
                        </div>

                        <div class="judul-laporan">
                            <h3>PEMANTAUAN STATUS STOK OPNAME JEJARING</h3>
                            <p>Periode: <strong>${blnText}</strong> | Dicetak pada: ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                        </div>

                        <div class="summary-box">
                            <div class="summary-item">Total Unit Jejaring <span style="color:#2563eb;">${totalUnit}</span></div>
                            <div class="summary-item">Sudah Opname <span style="color:#15803d;">${sudahOpname} Unit</span></div>
                            <div class="summary-item">Belum Opname <span style="color:#b91c1c;">${belumOpname} Unit</span></div>
                            <div class="summary-item">Capaian Opname <span style="color:#059669;">${persen}%</span></div>
                        </div>

                        <table class="data-table">
                            <thead>
                                <tr>
                                    <th style="width: 35px;">No</th>
                                    <th>Nama Jejaring</th>
                                    <th style="width: 140px;">Status Stok Opname</th>
                                    <th style="width: 150px;">Tanggal Opname</th>
                                    <th style="width: 110px;">Jumlah Item</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${rowsHtml}
                            </tbody>
                        </table>

                        <table class="ttd-table">
                            <tr>
                                <td>
                                    Mengetahui,<br><span>${(this.appSettings && this.appSettings.jabatanKepalaPuskesmas) || 'Kepala Puskesmas'}</span><br><br><br><br>
                                    <span style="font-weight: bold; text-decoration: underline;">${(this.appSettings && this.appSettings.namaKepalaPuskesmas) || 'SUKIR, S.Kep, Ns,. M.M'}</span><br>
                                    <span>NIP. ${(this.appSettings && this.appSettings.nipKepalaPuskesmas) || '19730601 199503 1 004'}</span>
                                </td>
                                <td>
                                    <span>${(this.appSettings && this.appSettings.jabatanPetugas) || 'Petugas Gudang Farmasi'}</span>,<br><br><br><br><br>
                                    <span style="font-weight: bold; text-decoration: underline;">${(this.appSettings && this.appSettings.namaPetugas) || 'TEGUH BUDIONO'}</span>
                                    ${(this.appSettings && this.appSettings.nipPetugas) ? ('<br><span>NIP. ' + this.appSettings.nipPetugas + '</span>') : ''}
                                </td>
                            </tr>
                        </table>

                        <script>
                            window.onload = function() {
                                window.print();
                                setTimeout(function() { window.close(); }, 500);
                            };
                        <\/script>
                    </body>
                    </html>
                `);
                printWindow.document.close();
            },

            exportLaporanStokJejaring() {
                if (this.subTabLaporanJejaring === 'monitoring-opname') {
                    // Export Monitoring Status Stok Opname
                    const dataList = this.filteredOpnameStatusList || [];
                    if (dataList.length === 0) {
                        return Swal.fire({ icon: 'warning', title: 'Data Kosong', text: 'Tidak ada data monitoring stok opname untuk diexport.' });
                    }
                    let tableHtml = `
                        <table border="1">
                            <thead>
                                <tr>
                                    <th colspan="7" style="background-color: #059669; color: #ffffff; text-align: center; font-size: 14px; font-weight: bold; height: 35px;">
                                        PEMANTAUAN STATUS STOK OPNAME JEJARING (${this.filterBulanMonitoringOpname || 'SEMUA'})
                                    </th>
                                </tr>
                                <tr style="background-color: #e2e8f0; font-weight: bold;">
                                    <th>NO</th>
                                    <th>NAMA UNIT / JEJARING</th>
                                    <th>KODE DESA</th>
                                    <th>STATUS STOK OPNAME</th>
                                    <th>TANGGAL OPNAME TERAKHIR</th>
                                    <th>JUMLAH ITEM OBAT DIOPNAME</th>
                                    <th>KETERANGAN</th>
                                </tr>
                            </thead>
                            <tbody>
                    `;
                    dataList.forEach((item, idx) => {
                        tableHtml += `
                            <tr>
                                <td style="text-align: center;">${idx + 1}</td>
                                <td>${item.namaDesa}</td>
                                <td>${item.kodeDesa}</td>
                                <td style="font-weight: bold; color: ${item.sudahOpname ? '#15803d' : '#b91c1c'};">${item.statusText}</td>
                                <td style="text-align: center;">${item.tanggalTerakhir}</td>
                                <td style="text-align: center;">${item.totalItemDiopname} Item</td>
                                <td>${item.sudahOpname ? 'Opname Lengkap' : 'Belum Melakukan Opname Bulan Ini'}</td>
                            </tr>
                        `;
                    });
                    tableHtml += `</tbody></table>`;

                    const blob = new Blob([tableHtml], { type: 'application/vnd.ms-excel' });
                    const link = document.createElement("a");
                    link.href = URL.createObjectURL(blob);
                    link.download = `Pemantauan_Stok_Opname_Jejaring_${this.filterBulanMonitoringOpname || 'Bulan_Ini'}.xls`;
                    link.click();
                    return;
                }

                // Export Matrix Rekap Stok Seluruh Jejaring
                const flatRows = this.flatGroupedLaporanRekapStokJejaring || [];
                const rows = this.laporanRekapStokJejaring || [];
                if (rows.length === 0 || flatRows.length === 0) {
                    return Swal.fire({ icon: 'warning', title: 'Data Kosong', text: 'Tidak ada data rekap stok jejaring untuk diexport.' });
                }
                const subHeaders = this.jejaringSubHeaders || [];
                const jejaringList = Array.isArray(this.jejaringList) ? this.jejaringList : [];

                let tableHtml = `
                    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
                    <head>
                        <meta http-equiv="Content-Type" content="text/html; charset=utf-8">
                    </head>
                    <body>
                    <table border="1">
                        <thead>
                            <tr>
                                <th colspan="${subHeaders.length + 5}" style="background-color: #059669; color: #ffffff; text-align: center; font-size: 14px; font-weight: bold; height: 40px;">
                                    LAPORAN REKAP STOK OBAT SELURUH JEJARING - GUDANG FARMASI PKM SEKAR
                                </th>
                            </tr>
                            <tr style="background-color: #f1f5f9;">
                                <th rowspan="2" style="background-color: #e2e8f0; vertical-align: middle; text-align: center;">NAMA OBAT</th>
                                <th rowspan="2" style="background-color: #e2e8f0; vertical-align: middle; text-align: center;">SATUAN</th>
                                <th colspan="2" style="background-color: #dbeafe; text-align: center;">GUDANG FARMASI</th>
                `;

                jejaringList.forEach(j => {
                    tableHtml += `<th colspan="2" style="background-color: #e0e7ff; text-align: center;">${j.namaDesa || ''}</th>`;
                });

                tableHtml += `
                                <th colspan="3" style="background-color: #d1fae5; text-align: center;">TOTAL SELURUH JEJARING</th>
                            </tr>
                            <tr style="background-color: #f8fafc;">
                                <th style="background-color: #eff6ff; text-align: center;">APBD</th>
                                <th style="background-color: #eff6ff; text-align: center;">JKN</th>
                `;

                jejaringList.forEach(() => {
                    tableHtml += `
                        <th style="background-color: #f5f3ff; text-align: center;">APBD</th>
                        <th style="background-color: #f5f3ff; text-align: center;">JKN</th>
                    `;
                });

                tableHtml += `
                                <th style="background-color: #ecfdf5; text-align: center; font-weight: bold;">TOTAL APBD</th>
                                <th style="background-color: #ecfdf5; text-align: center; font-weight: bold;">TOTAL JKN</th>
                                <th style="background-color: #d1fae5; text-align: center; font-weight: bold;">TOTAL AKHIR</th>
                            </tr>
                        </thead>
                        <tbody>
                `;

                flatRows.forEach(row => {
                    if (row._isGroupHeader) {
                        const katTitle = String(row._groupKategori || 'Lainnya / Tanpa Kategori').toUpperCase();
                        tableHtml += `
                            <tr style="background-color: #fef3c7;">
                                <td colspan="${subHeaders.length + 5}" style="background-color: #fef3c7; color: #92400e; font-weight: bold; text-align: left; padding: 6px 12px; font-size: 11px;">
                                    KATEGORI: ${katTitle} (${row._groupCount || 0} OBAT)
                                </td>
                            </tr>
                        `;
                    } else {
                        tableHtml += `
                            <tr>
                                <td><b>${row.nama}</b></td>
                                <td style="text-align: center;">${row.satuan}</td>
                        `;
                        subHeaders.forEach(col => {
                            const data = (row.perJejaring && row.perJejaring[col.desa]) || { apbd: 0, jkn: 0 };
                            const val = col.type === 'APBD' ? data.apbd : data.jkn;
                            tableHtml += `<td style="text-align: center; ${val > 0 ? 'font-weight: bold;' : 'color: #94a3b8;'}">${val}</td>`;
                        });
                        tableHtml += `
                                <td style="text-align: center; font-weight: bold; color: #166534; background-color: #f0fdf4;">${row.totalAPBD || 0}</td>
                                <td style="text-align: center; font-weight: bold; color: #6b21a8; background-color: #faf5ff;">${row.totalJKN || 0}</td>
                                <td style="text-align: center; font-weight: bold; color: #047857; background-color: #d1fae5;">${row.totalAkhir || 0}</td>
                            </tr>
                        `;
                    }
                });

                // Summary Footer
                tableHtml += `
                        <tr style="background-color: #e2e8f0; font-weight: bold;">
                            <td colspan="2" style="text-align: center;">TOTAL KESELURUHAN</td>
                `;

                subHeaders.forEach(col => {
                    const totalVal = rows.reduce((acc, r) => {
                        const data = (r.perJejaring && r.perJejaring[col.desa]) || { apbd: 0, jkn: 0 };
                        return acc + (col.type === 'APBD' ? (data.apbd || 0) : (data.jkn || 0));
                    }, 0);
                    tableHtml += `<td style="text-align: center;">${totalVal}</td>`;
                });

                const grandAPBD = rows.reduce((acc, r) => acc + (r.totalAPBD || 0), 0);
                const grandJKN = rows.reduce((acc, r) => acc + (r.totalJKN || 0), 0);
                const grandAkhir = rows.reduce((acc, r) => acc + (r.totalAkhir || 0), 0);

                tableHtml += `
                            <td style="text-align: center; color: #166534;">${grandAPBD}</td>
                            <td style="text-align: center; color: #6b21a8;">${grandJKN}</td>
                            <td style="text-align: center; color: #047857; background-color: #a7f3d0;">${grandAkhir}</td>
                        </tr>
                    </tbody>
                </table>
                </body>
                </html>
                `;

                const blob = new Blob([tableHtml], { type: 'application/vnd.ms-excel' });
                const link = document.createElement("a");
                link.href = URL.createObjectURL(blob);
                link.download = `Laporan_Rekap_Stok_Seluruh_Jejaring_${new Date().toISOString().slice(0, 10)}.xls`;
                link.click();
            },

            printInventori() {
                let namaBulan = 'Semua Bulan';
                if (this.filterBulanInventori) {
                    const [y, m] = this.filterBulanInventori.split('-');
                    const bulanIndo = ['', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
                    namaBulan = `Bulan ${bulanIndo[parseInt(m, 10)]} ${y}`;
                }

                let namaKategoriText = 'Semua Kategori';
                if (this.filterKategoriObat && this.filterKategoriObat !== 'semua') {
                    if (this.filterKategoriObat === 'tanpa_kategori') {
                        namaKategoriText = 'Tanpa Kategori';
                    } else {
                        namaKategoriText = this.filterKategoriObat;
                    }
                }

                let tableHtml = `
                    <html><head><title>Cetak Laporan Inventori Obat</title>
                    <style>
                        body { font-family: sans-serif; padding: 20px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                        h2 { text-align: center; text-transform: uppercase; margin-bottom: 4px; font-size: 16px; }
                        h3 { text-align: center; text-transform: uppercase; margin-top: 0; margin-bottom: 20px; font-size: 13px; color: #374151; }
                        table { width: 100%; border-collapse: collapse; font-size: 11px; }
                        th, td { border: 1px solid #333; padding: 4px 2px; text-align: left; }
                        th { background-color: #f3f4f6; text-align: center; }
                        .cat-row { background-color: #f3f4f6; font-weight: bold; }
                        .apbd-akhir { color: #16a34a; font-weight: bold; text-align: center; }
                        .jkn-akhir { color: #9333ea; font-weight: bold; text-align: center; }
                        @media print {
                            @page { size: portrait; margin: 1cm; }
                        }
                    </style>
                    </head><body>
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
                `;

                tableHtml += `
                    <h2>Laporan Inventori Obat ${namaBulan}${this.filterSatuTahun ? ' (1 Tahun)' : ''}</h2>
                    <h3>${namaKategoriText}</h3>
                    <table>
                        <thead>
                            <tr>
                                <th rowspan="2">Nama Obat</th>
                                <th rowspan="2">Satuan</th>
                                <th colspan="4">APBD</th>
                                <th colspan="4">JKN</th>
                                <th rowspan="2">Total<br>Akhir</th>
                                <th rowspan="2">ED<br>Terdekat</th>
                            </tr>
                            <tr>
                                <th>Awal</th>
                                <th>Msk</th>
                                <th>Klr</th>
                                <th class="apbd-akhir">Akhir</th>
                                <th>Awal</th>
                                <th>Msk</th>
                                <th>Klr</th>
                                <th class="jkn-akhir">Akhir</th>
                            </tr>
                        </thead>
                        <tbody>
                `;

                this.groupedLaporanInventori.forEach(group => {
                    tableHtml += `
                        <tr class="cat-row">
                            <td colspan="12">${group.kategori} (${group.items.length} obat)</td>
                        </tr>
                    `;
                    group.items.forEach(obat => {
                        tableHtml += `
                            <tr>
                                <td>${obat.nama}</td>
                                <td>${obat.satuan}</td>
                                <td style="text-align: center;">${obat.awalAPBD}</td>
                                <td style="text-align: center;">${obat.masukAPBD}</td>
                                <td style="text-align: center;">${obat.keluarAPBD}</td>
                                <td class="apbd-akhir">${obat.akhirAPBD}</td>
                                <td style="text-align: center;">${obat.awalJKN}</td>
                                <td style="text-align: center;">${obat.masukJKN}</td>
                                <td style="text-align: center;">${obat.keluarJKN}</td>
                                <td class="jkn-akhir">${obat.akhirJKN}</td>
                                <td style="text-align: center; font-weight: bold;">${obat.totalAkhir}</td>
                                <td style="text-align: center; white-space: nowrap;">${this.formatDisplayED(obat.nearestED)}</td>
                            </tr>
                        `;
                    });
                });

                tableHtml += `
                    </tbody></table>
                    <table style="width: 100%; border: none !important; margin-top: 40px; font-size: 12px;">
                        <tr>
                            <td style="text-align: center; width: 50%; border: none !important; padding: 0;">
                                Mengetahui,<br><span>${this.appSettings.jabatanKepalaPuskesmas || 'Kepala Puskesmas'}</span><br><br><br><br>
                                <span style="font-weight: bold; text-decoration: underline;">${this.appSettings.namaKepalaPuskesmas || 'SUKIR, S.Kep, Ns,. M.M'}</span><br>
                                <span>${this.appSettings.nipKepalaPuskesmas ? ('NIP. ' + this.appSettings.nipKepalaPuskesmas) : ''}</span>
                            </td>
                            <td style="text-align: center; width: 50%; border: none !important; padding: 0;">
                                <span>${this.appSettings.jabatanPetugas || 'Petugas Gudang Farmasi'}</span>,<br><br><br><br><br>
                                <span style="font-weight: bold; text-decoration: underline;">${this.appSettings.namaPetugas || 'TEGUH BUDIONO'}</span>
                                ${this.appSettings.nipPetugas ? ('<br><span>NIP. ' + this.appSettings.nipPetugas + '</span>') : ''}
                            </td>
                        </tr>
                    </table>
                </body></html>`;

                let iframe = document.getElementById('printIframe');
                if (!iframe) {
                    iframe = document.createElement('iframe');
                    iframe.id = 'printIframe';
                    iframe.style.display = 'none';
                    document.body.appendChild(iframe);
                }

                iframe.contentDocument.open();
                iframe.contentDocument.write(tableHtml);
                iframe.contentDocument.close();

                setTimeout(() => {
                    iframe.contentWindow.focus();
                    iframe.contentWindow.print();
                }, 500);
            },

            printInventoriJejaring() {
                let tableHtml = `
                    <html><head><title>Cetak Laporan Inventori Obat Jejaring</title>
                    <style>
                        body { font-family: sans-serif; padding: 20px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                        h2 { text-align: center; text-transform: uppercase; margin-bottom: 4px; font-size: 16px; }
                        h3 { text-align: center; text-transform: uppercase; margin-top: 0; margin-bottom: 20px; font-size: 13px; color: #374151; }
                        table { width: 100%; border-collapse: collapse; font-size: 11px; }
                        th, td { border: 1px solid #333; padding: 4px 2px; text-align: left; }
                        th { background-color: #f3f4f6; text-align: center; }
                        .cat-row { background-color: #f3f4f6; font-weight: bold; }
                        .apbd-akhir { color: #16a34a; font-weight: bold; text-align: center; }
                        .jkn-akhir { color: #9333ea; font-weight: bold; text-align: center; }
                        @media print {
                            @page { size: portrait; margin: 1cm; }
                        }
                    </style>
                    </head><body>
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
                `;

                let namaBulan = 'Semua Bulan';
                if (this.filterBulanInventori) {
                    const [y, m] = this.filterBulanInventori.split('-');
                    const bulanIndo = ['', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
                    namaBulan = `Bulan ${bulanIndo[parseInt(m, 10)]} ${y}`;
                }
                const namaUnit = this.loginData.currentNama ? ` (${this.loginData.currentNama})` : '';

                let namaKategoriText = 'Semua Kategori';
                if (this.filterKategoriObat && this.filterKategoriObat !== 'semua') {
                    if (this.filterKategoriObat === 'tanpa_kategori') {
                        namaKategoriText = 'Tanpa Kategori';
                    } else {
                        namaKategoriText = this.filterKategoriObat;
                    }
                }

                tableHtml += `
                    <h2>Laporan Inventori Obat Jejaring${namaUnit} ${namaBulan}${this.filterSatuTahun ? ' (1 Tahun)' : ''}</h2>
                    <h3>${namaKategoriText}</h3>
                    <table>
                        <thead>
                            <tr>
                                <th rowspan="2">Nama Obat</th>
                                <th rowspan="2">Satuan</th>
                                <th colspan="4">APBD</th>
                                <th colspan="4">JKN</th>
                                <th rowspan="2">Total<br>Akhir</th>
                            </tr>
                            <tr>
                                <th>Awal</th>
                                <th>Msk</th>
                                <th>Klr</th>
                                <th class="apbd-akhir">Akhir</th>
                                <th>Awal</th>
                                <th>Msk</th>
                                <th>Klr</th>
                                <th class="jkn-akhir">Akhir</th>
                            </tr>
                        </thead>
                        <tbody>
                `;

                this.groupedLaporanInventoriJejaring.forEach(group => {
                    tableHtml += `
                        <tr class="cat-row">
                            <td colspan="11">${group.kategori} (${group.items.length} obat)</td>
                        </tr>
                    `;
                    group.items.forEach(obat => {
                        tableHtml += `
                            <tr>
                                <td>${obat.nama}</td>
                                <td>${obat.satuan}</td>
                                <td style="text-align: center;">${obat.awalAPBD}</td>
                                <td style="text-align: center;">${obat.masukAPBD}</td>
                                <td style="text-align: center;">${obat.keluarAPBD}</td>
                                <td class="apbd-akhir">${obat.akhirAPBD}</td>
                                <td style="text-align: center;">${obat.awalJKN}</td>
                                <td style="text-align: center;">${obat.masukJKN}</td>
                                <td style="text-align: center;">${obat.keluarJKN}</td>
                                <td class="jkn-akhir">${obat.akhirJKN}</td>
                                <td style="text-align: center; font-weight: bold;">${obat.totalAkhir}</td>
                            </tr>
                        `;
                    });
                });

                tableHtml += `
                    </tbody></table>
                    <table style="width: 100%; border: none !important; margin-top: 40px; font-size: 12px;">
                        <tr>
                            <td style="text-align: center; width: 50%; border: none !important; padding: 0;">
                                Mengetahui,<br><span>${this.appSettings.jabatanKepalaPuskesmas || 'Kepala Puskesmas'}</span><br><br><br><br>
                                <span style="font-weight: bold; text-decoration: underline;">${this.appSettings.namaKepalaPuskesmas || 'SUKIR, S.Kep, Ns,. M.M'}</span><br>
                                <span>${this.appSettings.nipKepalaPuskesmas ? ('NIP. ' + this.appSettings.nipKepalaPuskesmas) : ''}</span>
                            </td>
                            <td style="text-align: center; width: 50%; border: none !important; padding: 0;">
                                <span>PJ. ${this.loginData.currentNama || 'Jejaring'}</span>,<br><br><br><br><br>
                                <span style="display: inline-block; min-width: 180px; border-bottom: 1px solid #000;">&nbsp;</span>
                            </td>
                        </tr>
                    </table>
                </body></html>`;

                let iframe = document.getElementById('printIframe');
                if (!iframe) {
                    iframe = document.createElement('iframe');
                    iframe.id = 'printIframe';
                    iframe.style.display = 'none';
                    document.body.appendChild(iframe);
                }

                iframe.contentDocument.open();
                iframe.contentDocument.write(tableHtml);
                iframe.contentDocument.close();

                setTimeout(() => {
                    iframe.contentWindow.focus();
                    iframe.contentWindow.print();
                }, 500);
            },

            exportInventoriJejaring() {
                let katSuffix = '';
                if (this.filterKategoriObat && this.filterKategoriObat !== 'semua') {
                    if (this.filterKategoriObat === 'tanpa_kategori') {
                        katSuffix = 'Tanpa_Kategori_';
                    } else {
                        katSuffix = this.filterKategoriObat.trim().replace(/[^a-zA-Z0-9_-]/g, '_') + '_';
                    }
                }

                let tableHtml = `
                    <table border="1">
                        <thead>
                            <tr>
                                <th rowspan="2" style="background-color: #f3f4f6;">Nama Obat</th>
                                <th rowspan="2" style="background-color: #f3f4f6;">Satuan</th>
                                <th colspan="4" style="background-color: #f3f4f6; text-align: center;">APBD</th>
                                <th colspan="4" style="background-color: #f3f4f6; text-align: center;">JKN</th>
                                <th rowspan="2" style="background-color: #f3f4f6;">Total Akhir</th>
                            </tr>
                            <tr>
                                <th style="background-color: #f3f4f6;">Awal</th>
                                <th style="background-color: #f3f4f6;">Masuk</th>
                                <th style="background-color: #f3f4f6;">Keluar</th>
                                <th style="background-color: #f3f4f6;">Akhir</th>
                                <th style="background-color: #f3f4f6;">Awal</th>
                                <th style="background-color: #f3f4f6;">Masuk</th>
                                <th style="background-color: #f3f4f6;">Keluar</th>
                                <th style="background-color: #f3f4f6;">Akhir</th>
                            </tr>
                        </thead>
                        <tbody>
                `;

                this.groupedLaporanInventoriJejaring.forEach(group => {
                    tableHtml += `
                        <tr style="background-color: #e5e7eb; font-weight: bold;">
                            <td colspan="11" style="background-color: #e5e7eb; font-weight: bold;">${group.kategori} (${group.items.length} obat)</td>
                        </tr>
                    `;
                    group.items.forEach(obat => {
                        tableHtml += `
                            <tr>
                                <td>${obat.nama}</td>
                                <td>${obat.satuan}</td>
                                <td>${obat.awalAPBD}</td>
                                <td>${obat.masukAPBD}</td>
                                <td>${obat.keluarAPBD}</td>
                                <td>${obat.akhirAPBD}</td>
                                <td>${obat.awalJKN}</td>
                                <td>${obat.masukJKN}</td>
                                <td>${obat.keluarJKN}</td>
                                <td>${obat.akhirJKN}</td>
                                <td>${obat.totalAkhir}</td>
                            </tr>
                        `;
                    });
                });

                tableHtml += `</tbody></table>`;

                const blob = new Blob(['\ufeff' + tableHtml], { type: 'application/vnd.ms-excel' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `Laporan_Inventori_Jejaring_${this.loginData.currentNama || 'Jejaring'}_${katSuffix}${this.filterBulanInventori}.xls`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
            },