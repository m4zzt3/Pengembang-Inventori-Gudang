            openModalMintaObat(id, nama, satuan, maxStok) {
                if (maxStok <= 0) {
                    return Swal.fire({ icon: 'warning', title: 'Stok Kosong', text: 'Obat ini sedang tidak tersedia.' });
                }
                const existingIndex = this.publicCart.findIndex(item => item.idObat === id || item.namaObat === nama);
                const initialQty = existingIndex !== -1 ? this.publicCart[existingIndex].jumlah : '';

                this.modalMintaObat.obat = { id, nama, satuan };
                this.modalMintaObat.jumlah = initialQty;
                this.modalMintaObat.maxStok = maxStok;
                this.modalMintaObat.show = true;

                requestAnimationFrame(() => {
                    if (this.$refs.inputMintaQty) {
                        this.$refs.inputMintaQty.focus({ preventScroll: true });
                        this.$refs.inputMintaQty.select();
                    }
                });
            },

            confirmMintaObat() {
                if (!this.modalMintaObat.obat) return;
                const obat = this.modalMintaObat.obat;
                const qty = parseInt(this.modalMintaObat.jumlah);
                const maxStok = this.modalMintaObat.maxStok;

                if (!qty || qty < 1) {
                    return Swal.fire({ icon: 'warning', title: 'Jumlah Tidak Valid', text: 'Minimal 1 ' + (obat.satuan || '') });
                }
                if (qty > maxStok) {
                    return Swal.fire({ icon: 'warning', title: 'Stok Melebihi Batas', text: 'Maksimal tersedia: ' + maxStok + ' ' + (obat.satuan || '') });
                }

                // Tutup modal secara instan
                this.modalMintaObat.show = false;

                const existingIndex = this.publicCart.findIndex(item => item.idObat === obat.id || item.namaObat === obat.nama);
                if (existingIndex !== -1) {
                    this.publicCart[existingIndex].jumlah = qty;
                } else {
                    this.publicCart.push({
                        idObat: obat.id,
                        namaObat: obat.nama,
                        tempNamaObat: obat.nama,
                        satuan: obat.satuan,
                        jumlah: qty,
                        maxStok: maxStok
                    });
                }

                Swal.fire({
                    icon: 'success',
                    title: 'Berhasil Dimasukkan',
                    text: `${qty} ${obat.satuan} ${obat.nama} dimasukkan ke keranjang.`,
                    toast: true,
                    position: 'top-end',
                    showConfirmButton: false,
                    timer: 1500,
                    heightAuto: false,
                    scrollbarPadding: false
                });

                if (this.$refs.searchPublicInput) {
                    setTimeout(() => {
                        this.$refs.searchPublicInput.focus({ preventScroll: true });
                        this.$refs.searchPublicInput.select();
                    }, 50);
                }
            },

            addToCartFromJejaring(obat) {
                if (!this.isLoggedIn) {
                    return Swal.fire({
                        icon: 'warning',
                        title: 'Akses Dibatasi',
                        text: 'Anda harus login terlebih dahulu untuk mengajukan permintaan obat!',
                        confirmButtonText: '<i class="fas fa-sign-in-alt mr-2"></i>Login Sekarang',
                        confirmButtonColor: '#059669',
                        showCancelButton: true,
                        cancelButtonText: 'Batal'
                    }).then((result) => {
                        if (result.isConfirmed) {
                            this.openLoginModal();
                        }
                    });
                }
                const stokAPBD = parseInt(obat['Stok APBD'] || 0);
                const stokJKN = parseInt(obat['Stok JKN'] || 0);
                const maxStok = stokAPBD + stokJKN;
                this.openModalMintaObat(obat['ID'], obat['Nama Obat'], obat['Satuan'], maxStok);
            },

            addToCart(obat) {
                if (!this.isLoggedIn) {
                    return Swal.fire({
                        icon: 'warning',
                        title: 'Akses Dibatasi',
                        text: 'Anda harus login terlebih dahulu untuk mengajukan permintaan obat!',
                        confirmButtonText: '<i class="fas fa-sign-in-alt mr-2"></i>Login Sekarang',
                        confirmButtonColor: '#059669',
                        showCancelButton: true,
                        cancelButtonText: 'Batal'
                    }).then((result) => {
                        if (result.isConfirmed) {
                            this.openLoginModal();
                        }
                    });
                }
                const maxStok = this.getPublicTotalStok(obat);
                this.openModalMintaObat(obat['ID'], obat['Nama Obat'], obat['Satuan'], maxStok);
            },

            // Jejaring Management Logic
            openModalJejaring() {
                this.modalJejaring.isEdit = false;
                this.modalJejaring.id = null;
                this.modalJejaring.data = { kodeDesa: '', namaDesa: '', alamat: '', username: '', password: '' };
                this.modalJejaring.show = true;
            },

            editJejaring(j) {
                this.modalJejaring.isEdit = true;
                this.modalJejaring.id = j.id;
                this.modalJejaring.data = {
                    kodeDesa: j.kodeDesa || '',
                    namaDesa: j.namaDesa || j.nama || '',
                    alamat: j.alamat || '',
                    username: j.username || '',
                    password: ''
                };
                this.modalJejaring.show = true;
            },

            async simpanJejaringAction() {
                const d = this.modalJejaring.data;
                if (!d.kodeDesa || !d.namaDesa || !d.username) {
                    return Swal.fire('Perhatian', 'Kode Desa, Nama Desa, dan Username wajib diisi!', 'warning');
                }
                if (!this.modalJejaring.isEdit && !d.password) {
                    return Swal.fire('Perhatian', 'Password harus diisi untuk jejaring baru!', 'warning');
                }

                const payload = {
                    id: this.modalJejaring.id || null,
                    kodeDesa: d.kodeDesa.trim(),
                    namaDesa: d.namaDesa.trim(),
                    alamat: d.alamat.trim(),
                    username: d.username.trim(),
                    password: d.password
                };

                this.isLoading = true;
                this.modalJejaring.show = false;
                try {
                    const res = await runApi('saveJejaring', payload);
                    if (res && res.success) {
                        Swal.fire({ icon: 'success', title: 'Tersimpan', text: res.message, toast: true, position: 'top-end', showConfirmButton: false, timer: 1500 });
                        this.fetchData(true);
                    } else {
                        if (res) Swal.fire('Gagal', res.message, 'error');
                    }
                } catch (e) {
                    Swal.fire('Error', 'Gagal menyimpan jejaring.', 'error');
                }
                this.isLoading = false;
            },

            async hapusJejaring(id) {
                Swal.fire({
                    title: 'Hapus Jejaring?',
                    text: 'Data jejaring ini akan dihapus permanen.',
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonColor: '#d33',
                    confirmButtonText: 'Ya, Hapus'
                }).then(async (result) => {
                    if (result.isConfirmed) {
                        this.isLoading = true;
                        try {
                            const res = await runApi('deleteJejaring', id);
                            if (res && res.success) {
                                Swal.fire({ icon: 'success', title: 'Jejaring Dihapus', toast: true, position: 'top-end', showConfirmButton: false, timer: 1500 });
                                this.fetchData(true);
                            } else {
                                if (res) Swal.fire('Gagal', res.message, 'error');
                            }
                        } catch (e) {
                            Swal.fire('Error', 'Gagal menghapus jejaring.', 'error');
                        }
                        this.isLoading = false;
                    }
                });
            },

            async syncJejaringObat() {
                this.isLoading = true;
                try {
                    const res = await runApi('syncDrugsToJejaring');
                    Swal.fire({ icon: 'success', title: 'Sinkronisasi Berhasil', text: 'Obat jejaring telah disamakan dengan admin.', toast: true, position: 'top-end', showConfirmButton: false, timer: 2000 });
                    this.fetchData(true);
                } catch (e) {
                    Swal.fire('Error', 'Gagal sinkronisasi.', 'error');
                }
                this.isLoading = false;
            },

            initSettingsForm() {
                this.settingsForm = {
                    namaKepalaPuskesmas: this.appSettings.namaKepalaPuskesmas || 'SUKIR, S.Kep, Ns,. M.M',
                    nipKepalaPuskesmas: this.appSettings.nipKepalaPuskesmas || '19730601 199503 1 004',
                    jabatanKepalaPuskesmas: this.appSettings.jabatanKepalaPuskesmas || 'Kepala Puskesmas',
                    namaPetugas: this.appSettings.namaPetugas || 'TEGUH BUDIONO',
                    nipPetugas: this.appSettings.nipPetugas || '',
                    jabatanPetugas: this.appSettings.jabatanPetugas || 'Petugas Gudang Farmasi',
                    namaPuskesmas: this.appSettings.namaPuskesmas || 'PUSKESMAS SEKAR',
                    alamatPuskesmas: this.appSettings.alamatPuskesmas || 'Jl. Raya Sekar No. 01 Kec. Sekar - Bojonegoro',
                    dinasKesehatan: this.appSettings.dinasKesehatan || 'DINAS KESEHATAN',
                    pemerintahKabupaten: this.appSettings.pemerintahKabupaten || 'PEMERINTAH KABUPATEN BOJONEGORO'
                };
            },

            resetSettingsFormToDefault() {
                this.settingsForm = {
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
                Swal.fire({
                    icon: 'info',
                    title: 'Form Direset',
                    text: 'Form pengaturan cetak telah diisi dengan nilai default. Klik "Simpan Pengaturan" untuk menerapkan.',
                    timer: 2000,
                    showConfirmButton: false,
                    toast: true,
                    position: 'top-end'
                });
            },

            async saveSettingsAction() {
                this.isSavingSettings = true;
                try {
                    const res = await runApi('saveSettings', this.settingsForm);
                    if (res && res.success) {
                        this.appSettings = JSON.parse(JSON.stringify(this.settingsForm));
                        try {
                            localStorage.setItem('GUDANG_SETTINGS', JSON.stringify(this.appSettings));
                        } catch (e) { }
                        Swal.fire({
                            icon: 'success',
                            title: 'Pengaturan Disimpan!',
                            text: 'Informasi kepala puskesmas, petugas, dan kop surat berhasil diperbarui untuk semua hasil cetak.',
                            confirmButtonColor: '#059669'
                        });
                    } else {
                        throw new Error(res ? res.message : 'Gagal menyimpan');
                    }
                } catch (err) {
                    console.error('Save settings error:', err);
                    Swal.fire({
                        icon: 'error',
                        title: 'Gagal Menyimpan',
                        text: err.message || 'Terjadi kesalahan saat menyimpan pengaturan ke server.',
                        confirmButtonColor: '#dc2626'
                    });
                } finally {
                    this.isSavingSettings = false;
                }
            },

            removeFromCart(index) {
                this.publicCart.splice(index, 1);
            },

            submitPublicCart() {
                if (!this.isLoggedIn) {
                    Swal.fire({
                        icon: 'warning',
                        title: 'Wajib Login',
                        text: 'Pengajuan permintaan obat hanya dapat dilakukan oleh akun Unit / Jejaring yang telah login.',
                        confirmButtonText: '<i class="fas fa-sign-in-alt mr-2"></i>Login Sekarang',
                        confirmButtonColor: '#059669',
                        showCancelButton: true,
                        cancelButtonText: 'Batal'
                    }).then((result) => {
                        if (result.isConfirmed) {
                            this.isCartModalOpen = false;
                            this.openLoginModal();
                        }
                    });
                    return;
                }
                // Auto-fill unit name for jejaring users
                if (this.loginData.role === 'jejaring' && this.loginData.currentNama) {
                    this.publicCartUnitName = this.loginData.currentNama;
                }
                if (!this.publicCartUnitName) {
                    Swal.fire({ icon: 'error', title: 'Wajib Diisi', text: 'Nama Unit / Jejaring harus diisi.' });
                    return;
                }
                if (this.publicCart.length === 0) {
                    Swal.fire({ icon: 'error', title: 'Keranjang Kosong', text: 'Pilih minimal satu obat.' });
                    return;
                }

                this.isLoading = true;
                const payloadArray = this.publicCart.map(item => ({
                    idObat: item.idObat,
                    namaObat: item.namaObat,
                    satuan: item.satuan,
                    jumlah: parseInt(item.jumlah) || 0
                }));

                runApi('submitPermintaan', this.publicCartUnitName, payloadArray).then(res => {
                    this.isLoading = false;
                    if (res.success) {
                        Swal.fire({ icon: 'success', title: 'Berhasil', text: res.message });
                        this.publicCart = [];
                        this.publicCartUnitName = '';
                        this.isCartModalOpen = false;
                    } else {
                        Swal.fire({ icon: 'error', title: 'Gagal', text: res.message });
                    }
                }).catch(err => {
                    this.isLoading = false;
                    Swal.fire({ icon: 'error', title: 'Error', text: 'Gagal mengirim permintaan.' });
                });
            },

            hasUnsavedOpname() {
                if (this.currentPage !== 'stok-opname') return false;
                if (!Array.isArray(this.listOpname) || this.listOpname.length === 0) return false;
                return this.listOpname.some(item =>
                    (item.realAPBD !== null && item.realAPBD !== '' && item.realAPBD !== undefined) ||
                    (item.realJKN !== null && item.realJKN !== '' && item.realJKN !== undefined)
                );
            },

            navigateTo(page) {
                if (page === this.currentPage) return;
                if (this.hasUnsavedOpname()) {
                    Swal.fire({
                        icon: 'warning',
                        title: 'Opname Belum Disimpan!',
                        html: `
                            <div class="text-sm text-gray-600 dark:text-slate-300 space-y-2">
                                <p>Anda belum melakukan <strong>Simpan Opname</strong>.</p>
                                <p>Harap lakukan <strong>Simpan Opname</strong> sebelum melakukan hal lain, agar data stok fisik yang sudah Anda isi tidak hilang.</p>
                            </div>
                        `,
                        confirmButtonText: '<i class="fas fa-save mr-1.5"></i>Simpan Opname',
                        confirmButtonColor: '#059669',
                        allowOutsideClick: false,
                        allowEscapeKey: false,
                        heightAuto: false
                    }).then((result) => {
                        if (result.isConfirmed) {
                            this.simpanOpname();
                        }
                    });
                    return;
                }
                this.currentPage = page;
                this.sidebarOpen = false;
            },

            resetOpname() {
                this.listOpname.forEach(item => {
                    item.realAPBD = null;
                    item.realJKN = null;
                    item.keterangan = '';
                });
                this.searchOpname = '';
                this.filterStokOpname = 'tersedia';
                this.filterKategoriOpname = 'semua';
                this.pageOpname = 1;
                Swal.fire({ icon: 'info', title: 'Reset Berhasil', toast: true, position: 'top-end', showConfirmButton: false, timer: 1500 });
            },

            printBlangkoOpname() {
                // Cetak blangko (form kosong) untuk menghitung stok fisik.
                // Hanya obat yang TERSEDIA (memiliki stok) yang perlu dihitung fisiknya.
                const dataList = (this.listOpname || []).filter(item =>
                    ((parseInt(item.stokAPBD) || 0) + (parseInt(item.stokJKN) || 0)) > 0
                );

                if (dataList.length === 0) {
                    return Swal.fire({
                        icon: 'warning',
                        title: 'Tidak Ada Obat Tersedia',
                        text: 'Tidak ada obat dengan stok untuk dibuat blangko opname.'
                    });
                }

                const namaUnit = this.loginData.currentNama || this.loginData.currentUsername || 'Jejaring';
                const tanggalCetak = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

                let rowsHtml = '';
                dataList.forEach((item, idx) => {
                    rowsHtml += `
                        <tr>
                            <td style="text-align: center;">${idx + 1}</td>
                            <td class="cell-nama">${item.nama || '-'}</td>
                            <td style="text-align: center;">${(item.satuan || '-').toUpperCase()}</td>
                            <td style="text-align: center; font-weight: bold;">${item.stokAPBD || 0}</td>
                            <td></td>
                            <td style="text-align: center; font-weight: bold;">${item.stokJKN || 0}</td>
                            <td></td>
                        </tr>
                    `;
                });

                const printWindow = window.open('', '_blank', 'width=950,height=750');
                printWindow.document.write(`
                    <!DOCTYPE html>
                    <html>
                    <head>
                        <title>Cetak Blangko Stok Opname - ${namaUnit}</title>
                        <style>
                            @page { size: A4 portrait; margin: 8mm; }
                            body { font-family: Arial, sans-serif; font-size: 9pt; color: #0f172a; margin: 0; padding: 8px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                            .kop-surat { display: flex; justify-content: space-between; align-items: center; border-bottom: 4px double #000; padding-bottom: 8px; margin-bottom: 10px; }
                            .kop-logo { width: 65px; flex-shrink: 0; }
                            .kop-logo img { width: 100%; height: auto; }
                            .kop-text { flex-grow: 1; text-align: center; padding: 0 12px; color: #000; }
                            .kop-text h1 { font-size: 13.5pt; font-weight: bold; margin: 0; line-height: 1.2; text-transform: uppercase; }
                            .kop-text h2 { font-size: 12pt; font-weight: bold; margin: 2px 0; line-height: 1.2; text-transform: uppercase; }
                            .kop-text p { margin: 2px 0 0 0; font-size: 8.5pt; color: #000; }
                            .judul-laporan { text-align: center; margin-bottom: 8px; }
                            .judul-laporan p { margin: 0; font-size: 10pt; font-weight: bold; text-decoration: underline; color: #0f172a; }
                            .info-box { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 6px 10px; margin-bottom: 10px; font-size: 9pt; display: flex; justify-content: space-between; }
                            .info-box strong { color: #0f172a; }
                            table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
                            th, td { border: 1px solid #475569; padding: 4px 6px; font-size: 8.5pt; vertical-align: middle; }
                            th { background-color: #e2e8f0; text-transform: uppercase; font-size: 8pt; text-align: center; font-weight: bold; }
                            .cell-nama {
                                word-break: break-word;
                                line-height: 1.25;
                            }
                        </style>
                    </head>
                    <body>
                        <div class="kop-surat">
                            <div class="kop-logo">
                                <img src="https://lh3.googleusercontent.com/u/0/d/1OcAlBObUw6Xa_tU5mAx8U2lLv55VDtyw" alt="Logo Pemkab">
                            </div>
                            <div class="kop-text">
                                <h1>${this.appSettings.pemerintahKabupaten || 'PEMERINTAH KABUPATEN BOJONEGORO'}</h1>
                                <h2>${this.appSettings.dinasKesehatan || 'DINAS KESEHATAN'}</h2>
                                <h2>${this.appSettings.namaPuskesmas || 'PUSKESMAS SEKAR'}</h2>
                                <p>${this.appSettings.alamatPuskesmas || 'Jl. Raya Sekar No. 01 Kec. Sekar - Bojonegoro'}</p>
                            </div>
                            <div class="kop-logo">
                                <img src="https://lh3.googleusercontent.com/u/0/d/1DXv6uRXIm4gJ_uCtvAYb2r_qBx39UHn4" alt="Logo Bakti Husada">
                            </div>
                        </div>

                        <div class="judul-laporan">
                            <p>BLANGKO STOK OPNAME (PERHITUNGAN STOK FISIK)</p>
                        </div>

                        <div class="info-box">
                            <div>Unit Jejaring: <strong>${namaUnit}</strong></div>
                            <div>Petugas: <strong>${this.loginData.currentNama || '-'}</strong></div>
                            <div>Tanggal Opname: <strong>...............................</strong></div>
                        </div>

                        <table>
                            <thead>
                                <tr>
                                    <th style="width: 28px;">No</th>
                                    <th>Nama Obat</th>
                                    <th style="width: 58px;">Satuan</th>
                                    <th style="width: 58px;">Sistem APBD</th>
                                    <th style="width: 65px; background-color: #dcfce7;">Fisik APBD</th>
                                    <th style="width: 58px;">Sistem JKN</th>
                                    <th style="width: 65px; background-color: #ccfbf1;">Fisik JKN</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${rowsHtml}
                            </tbody>
                        </table>

                        <p style="font-size: 8.5pt; color: #64748b; margin-top: -8px; margin-bottom: 10px;">
                            * Isi kolom <strong>Stok Fisik</strong> dengan hasil perhitungan nyata di gudang, lalu masukkan kembali ke aplikasi &amp; klik <strong>Simpan Opname</strong>.
                        </p>

                        <table style="width: 100%; border: none !important; margin-top: 16px; font-size: 9pt; page-break-inside: avoid; break-inside: avoid;">
                            <tr>
                                <td style="border: none !important; padding: 0; text-align: center; width: 50%; vertical-align: top;">
                                    Mengetahui,<br><span>${(this.appSettings && this.appSettings.jabatanKepalaPuskesmas) || 'Kepala Puskesmas'}</span><br><br><br><br>
                                    <span style="font-weight: bold; text-decoration: underline;">${(this.appSettings && this.appSettings.namaKepalaPuskesmas) || 'SUKIR, S.Kep, Ns,. M.M'}</span><br>
                                    <span>NIP. ${(this.appSettings && this.appSettings.nipKepalaPuskesmas) || '19730601 199503 1 004'}</span>
                                </td>
                                <td style="border: none !important; padding: 0; text-align: center; width: 50%; vertical-align: top;">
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

            simpanOpname() {
                var filled = this.listOpname.filter(item =>
                    (item.realAPBD !== null && item.realAPBD !== '' && item.realAPBD !== undefined) ||
                    (item.realJKN !== null && item.realJKN !== '' && item.realJKN !== undefined)
                );
                if (filled.length === 0) {
                    Swal.fire({
                        icon: 'warning',
                        title: 'Data Masih Kosong',
                        text: 'Belum ada stok nyata (fisik) yang diisi untuk disimpan.',
                        confirmButtonColor: '#059669'
                    });
                    return;
                }

                // VALIDASI: Semua obat tersedia wajib diisi lengkap
                var unfilled = this.unfilledTersediaList;
                if (unfilled.length > 0) {
                    Swal.fire({
                        icon: 'warning',
                        title: 'Obat Tersedia Belum Lengkap!',
                        html: `
                            <div class="text-left text-xs text-gray-600 dark:text-slate-300 space-y-2.5">
                                <div class="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200">
                                    <p class="font-bold flex items-center gap-1.5">
                                        <i class="fas fa-exclamation-triangle text-amber-600"></i>
                                        Ada <span>${unfilled.length}</span> dari <span>${this.totalObatTersediaOpname}</span> obat tersedia yang belum diisi!
                                    </p>
                                </div>
                                <p class="text-gray-500 dark:text-slate-400 text-[11px] leading-relaxed">
                                    Semua obat yang berstatus <b>tersedia (memiliki stok)</b> wajib diisi nilai fisiknya secara manual, meskipun jumlah stoknya masih sama / tidak ada perubahan.
                                </p>
                                <div class="max-h-36 overflow-y-auto p-2 bg-gray-50 dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 text-[11px] space-y-1">
                                    <p class="font-bold text-gray-700 dark:text-slate-200">Daftar obat yang belum diisi (${unfilled.length} item):</p>
                                    <ul class="list-disc list-inside space-y-0.5 text-gray-600 dark:text-slate-400">
                                        ${unfilled.slice(0, 5).map(o => `<li><b>${o.nama}</b> (APBD: ${o.stokAPBD || 0}, JKN: ${o.stokJKN || 0})</li>`).join('')}
                                        ${unfilled.length > 5 ? `<li class="font-bold text-amber-600">...dan ${unfilled.length - 5} obat lainnya</li>` : ''}
                                    </ul>
                                </div>
                            </div>
                        `,
                        confirmButtonText: '<i class="fas fa-edit mr-1"></i> Lengkapi Sekarang',
                        confirmButtonColor: '#d97706',
                        heightAuto: false
                    }).then(() => {
                        this.filterStokOpname = 'tersedia';
                        this.pageOpname = 1;
                    });
                    return;
                }

                var payload = filled.map(item => ({
                    id: item.id,
                    namaObat: item.nama,
                    satuan: item.satuan,
                    stokAPBD: item.stokAPBD || 0,
                    stokJKN: item.stokJKN || 0,
                    realAPBD: parseInt(item.realAPBD) || 0,
                    realJKN: parseInt(item.realJKN) || 0,
                    keterangan: item.keterangan || ''
                }));

                // Konfirmasi sebelum simpan
                Swal.fire({
                    title: 'Simpan Stok Opname?',
                    html: `
                        <div class="text-left text-xs text-gray-600 bg-gray-50 dark:bg-slate-800 p-3 rounded-xl border border-gray-200 dark:border-slate-700 my-2">
                            <p class="font-bold text-gray-800 dark:text-slate-200 mb-1">Ringkasan:</p>
                            <p>Jumlah obat yang diopname: <strong class="text-emerald-600 font-bold">${payload.length} item</strong></p>
                            <p class="text-[11px] text-gray-500 mt-1">Stok di sistem jejaring akan disesuaikan dengan nilai stok nyata yang Anda input.</p>
                        </div>
                    `,
                    icon: 'question',
                    showCancelButton: true,
                    confirmButtonText: '<i class="fas fa-save mr-1.5"></i>Ya, Simpan',
                    cancelButtonText: 'Batal',
                    confirmButtonColor: '#059669',
                    cancelButtonColor: '#64748b',
                    heightAuto: false
                }).then((result) => {
                    if (!result.isConfirmed) return;

                    // Tampilkan notifikasi proses tunggu
                    Swal.fire({
                        title: 'Menyimpan Stok Opname...',
                        html: `
                            <div class="py-2">
                                <p class="text-xs text-gray-500">Sedang memperbarui data ke server spreadsheet...</p>
                                <p class="text-[11px] text-amber-600 font-semibold mt-2">Mohon tunggu sampai proses selesai.</p>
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

                    this.isLoading = true;
                    this.loadingMessage = 'Menyimpan Stok Opname...';
                    var targetNama = this.loginData.currentNama || this.loginData.currentUsername || '';

                    runApi('saveStokOpnameJejaring', targetNama, payload).then(res => {
                        this.isLoading = false;
                        this.loadingMessage = 'Memuat...';

                        if (res && res.success) {
                            // Update local listOpname and clear input values
                            this.listOpname.forEach(item => {
                                const saved = payload.find(p => p.namaObat === item.nama);
                                if (saved) {
                                    item.stokAPBD = saved.realAPBD;
                                    item.stokJKN = saved.realJKN;
                                    item.realAPBD = null;
                                    item.realJKN = null;
                                    item.keterangan = '';
                                }
                            });

                            // Update master inventoriObat
                            payload.forEach(item => {
                                var invItem = this.inventoriObat.find(o => o['Nama Obat'] === item.namaObat);
                                if (invItem) {
                                    invItem['Stok APBD'] = item.realAPBD;
                                    invItem['Stok JKN'] = item.realJKN;
                                    invItem._totalStok = item.realAPBD + item.realJKN;
                                }
                            });

                            this._dataUpdateToken++;

                            // Notifikasi berhasil disimpan
                            Swal.fire({
                                icon: 'success',
                                title: 'Stok Opname Berhasil Disimpan!',
                                html: `
                                    <div class="py-2 text-center">
                                        <p class="text-sm text-gray-600">Seluruh penyesuaian stok opname telah sukses tercatat di sistem.</p>
                                        <div class="mt-3 inline-flex items-center gap-2 px-3.5 py-1.5 bg-emerald-50 text-emerald-700 rounded-xl text-xs font-bold border border-emerald-200">
                                            <i class="fas fa-check-circle text-emerald-600"></i>
                                            <span><b>${payload.length}</b> obat berhasil diopname</span>
                                        </div>
                                    </div>
                                `,
                                confirmButtonText: '<i class="fas fa-check mr-1.5"></i> Selesai',
                                confirmButtonColor: '#059669',
                                heightAuto: false
                            });

                            // Background silent data sync without UI jump
                            setTimeout(() => {
                                this.fetchData(true);
                            }, 300);
                        } else {
                            Swal.fire({
                                icon: 'error',
                                title: 'Gagal Menyimpan Opname',
                                text: res ? res.message : 'Terjadi kesalahan saat menyimpan data.',
                                confirmButtonText: 'Tutup',
                                confirmButtonColor: '#dc2626',
                                heightAuto: false
                            });
                        }
                    }).catch(err => {
                        this.isLoading = false;
                        this.loadingMessage = 'Memuat...';
                        console.error('Error simpan opname:', err);
                        Swal.fire({
                            icon: 'error',
                            title: 'Koneksi Terputus',
                            text: 'Gagal menyimpan stok opname ke server. Silakan periksa jaringan dan coba lagi.',
                            confirmButtonText: 'Tutup',
                            confirmButtonColor: '#dc2626',
                            heightAuto: false
                        });
                    });
                });
            },