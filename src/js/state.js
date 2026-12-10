            _dataUpdateToken: 0,
            _isPopStateNav: false,
            isDarkMode: false,
            isLoggedIn: false,
            isLoading: false,
            isSyncing: false,
            // True saat aksi stok masuk/keluar berjalan lewat startProgress() —
            // membuat indikator "Memuat" navbar tersembunyi (digantikan notif mengambang).
            actionInProgress: false,
            loadedTabs: { stokMasuk: false, stokKeluar: false, obatEd: false, permintaan: false, users: false, jejaring: false },
            loadingMessage: 'Memuat...',
            // Notif proses mengambang di pojok kanan atas (selain indikator navbar)
            progressNotif: { visible: false, message: '', subMessage: '', startedAt: 0, timerId: null, _tick: 0 },
            showLogin: false,
            showLandingLogin: !!window.__isInitialLoginRoute,
            showLandingPwd: false,
            currentPage: 'dashboard',
            sidebarOpen: false, // Ditambahkan untuk mobile
            showScrollTop: false, // Tombol scroll ke atas di inventori
            showScrollBottom: true, // Tombol scroll ke bawah di inventori
            initialDataLoaded: !!window.__isInitialLoginRoute,
            lastFetchTime: 0,

            loginData: { username: '', password: '', currentUsername: '', currentNama: '', role: 'user', aksesMenu: [] },
            jejaringInventori: [],
            jejaringStokMasukList: [],
            jejaringOpnameList: [],
            jejaringStokAwal: {},

            // Daftar opsi akses granular (Halaman & Aksi Khusus)
            aksesOptions: [
                { id: 'page_inventori', label: 'Halaman Inventori Obat' },
                { id: 'action_tambah_obat', label: 'Tombol Tambah/Edit Obat' },
                { id: 'page_stok_masuk', label: 'Halaman Stok Masuk' },
                { id: 'action_tambah_masuk', label: 'Tombol Tambah Stok Masuk' },
                { id: 'page_stok_keluar', label: 'Halaman Stok Keluar' },
                { id: 'action_tambah_keluar', label: 'Tombol Tambah Stok Keluar' },
                { id: 'page_permintaan', label: 'Halaman Daftar Permintaan' },
                { id: 'action_validasi_permintaan', label: 'Tombol Validasi & Cetak SBBK' }
            ],

            hasAccess(kodeAkses) {
                if (!this.isLoggedIn) return false;
                if (this.loginData.role === 'admin') return true;
                if (Array.isArray(this.loginData.aksesMenu)) {
                    return this.loginData.aksesMenu.includes(kodeAkses);
                }
                return false;
            },

            // ---- Progress notif mengambang (pojok kanan) ----
            // Mulai proses aksi (stok masuk/keluar): tampilkan notif mengambang dan kunci UI
            // (isLoading=true agar tombol ter-disable), TAPI indikator "Memuat" di navbar tidak
            // ditampilkan (lihat actionInProgress) — navbar hanya untuk status sinkron/fetch data.
            startProgress(message, subMessage = '') {
                this.isLoading = true;
                this.actionInProgress = true;
                this.progressNotif.message = message || 'Memproses...';
                this.progressNotif.subMessage = subMessage;
                this.progressNotif.startedAt = Date.now();
                this.progressNotif.visible = true;
                if (this.progressNotif.timerId) {
                    clearInterval(this.progressNotif.timerId);
                    this.progressNotif.timerId = null;
                }
                // Tick tiap detik agar teks durasi (progressElapsedText) ikut diperbarui
                this.progressNotif.timerId = setInterval(() => {
                    // Memaksa Alpine re-evaluasi getter durasi
                    this.progressNotif._tick = Date.now();
                }, 1000);
            },
            // Perbarui pesan saat proses berjalan tanpa menutup notif.
            updateProgress(message, subMessage) {
                if (message) this.progressNotif.message = message;
                if (subMessage !== undefined) this.progressNotif.subMessage = subMessage;
            },
            // Selesai/gagal: sembunyikan notif mengambang & lepas kunci UI.
            stopProgress() {
                this.isLoading = false;
                this.actionInProgress = false;
                this.progressNotif.visible = false;
                if (this.progressNotif.timerId) {
                    clearInterval(this.progressNotif.timerId);
                }
                this.progressNotif.timerId = null;
                this.progressNotif.startedAt = 0;
            },
            // Durasi proses berjalan (dalam detik), untuk teks "Sudah Xs".
            progressElapsedText() {
                // Baca _tick agar Alpine tahu fungsi ini perlu dihitung ulang tiap detik.
                void this.progressNotif._tick;
                if (!this.progressNotif.startedAt) return '';
                const secs = Math.max(0, Math.floor((Date.now() - this.progressNotif.startedAt) / 1000));
                return secs > 0 ? `Sudah berjalan ${secs}s...` : 'Memulai...';
            },

            inventoriObat: [],
            permintaanList: [],
            stokMasukList: [],
            groupedStokMasuk: [], // Added for grouped display
            stokKeluarList: [],
            groupedStokKeluar: [], // Added for grouped display
            obatEdList: [],
            customMenus: [],
            informasiList: [],
            usersList: [], // Data User Admin
            jejaringList: [],
            activeCustomMenu: null,

            // Modal Jejaring
            modalJejaring: {
                show: false,
                isEdit: false,
                id: null,
                data: { kodeDesa: '', namaDesa: '', alamat: '', username: '', password: '' }
            },

            searchObat: '',
            filterStokObat: 'semua',
            filterKategoriObat: 'semua',
            searchPublicObat: '',
            filterPublicStatus: 'semua',
            searchPermintaan: '',
            statusPermintaan: 'semua', // Filter status permintaan: semua/menunggu/selesai
            searchStokMasuk: '',
            searchStokKeluar: '',
            searchObatEd: '',
            filterBulanObatEd: '',
            filterStatusObatEd: 'semua',
            filterKondisiObatEd: 'semua',
            searchUser: '', // Search filter user
            searchOpname: '',
            filterStokOpname: 'tersedia',
            filterKategoriOpname: 'semua',
            pageOpname: 1,
            perPageOpname: 50,
            isMobile: typeof window !== 'undefined' ? window.innerWidth < 768 : false,
            searchLaporanSeluruhJejaring: '',
            filterStokLaporanJejaring: 'semua',
            filterKategoriLaporanJejaring: 'semua',
            allJejaringInventoriMap: {},
            isLoadingLaporanJejaring: false,
            _cachedLaporanRekapStokJejaring: null,
            _laporanRekapJejaringKey: null,

            // Sub-Tab & Monitoring Opname Jejaring State
            subTabLaporanJejaring: 'rekap-stok', // 'rekap-stok' | 'monitoring-opname'
            filterBulanMonitoringOpname: new Date().getFullYear() + '-' + String(new Date().getMonth() + 1).padStart(2, '0'),
            searchMonitoringJejaring: '',
            opnameStatusJejaringList: [],
            isLoadingOpnameStatus: false,
            modalDetailOpnameJejaring: { show: false, namaDesa: '', date: '', items: [], isLoading: false },

            listOpname: [],
            filterBulanInventori: new Date().getFullYear() + '-' + String(new Date().getMonth() + 1).padStart(2, '0'), // Default current month YYYY-MM
            filterSatuTahun: false,
            filterBulanPermintaan: new Date().getFullYear() + '-' + String(new Date().getMonth() + 1).padStart(2, '0'), // Default bulan aktif (Admin)
            filterBulanStokMasuk: new Date().getFullYear() + '-' + String(new Date().getMonth() + 1).padStart(2, '0'), // Default bulan aktif (Admin)
            filterBulanStokKeluar: new Date().getFullYear() + '-' + String(new Date().getMonth() + 1).padStart(2, '0'), // Default bulan aktif (Admin)
            filterBulanJejaringPermintaan: '',
            filterBulanSbbk: '',
            filterAnalisaBulan: '1',
            filterAnalisaJenis: 'kekurangan',

            // State Laporan Penerimaan / Stok Masuk (APBD & JKN)
            activeTabPenerimaan: 'APBD', // 'APBD' | 'JKN' | 'SEMUA'
            searchLaporanPenerimaan: '',
            filterBulanAwalPenerimaan: '',
            filterBulanAkhirPenerimaan: '',
            _cachedFilteredLaporanPenerimaanDep: null,
            _cachedFilteredLaporanPenerimaan: null,

            // Pengaturan Cetak & Kop Surat
            appSettings: {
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
            },
            settingsForm: {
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
            },
            isSavingSettings: false,

            // Keranjang public
            publicCart: [],
            publicCartUnitName: '',
            isCartModalOpen: false,

            // Modal Validasi
            modalValidasi: {
                show: false,
                reqData: {},
                items: [] // array of reqItems + 'pemberian'
            },

            // Modal Obat
            modalObat: {
                show: false,
                fromStokMasuk: false,
                stokMasukTargetUid: null,
                data: { id: null, nama: '', satuan: 'Tablet', stokAPBD: 0, stokJKN: 0, keterangan: '', kategori: '', rincianStok: [] }
            },

            // Modal Detail Stok Masuk/Keluar Groups
            modalDetailStok: {
                show: false,
                title: 'Detail Transaksi Stok',
                items: [],
                currentGroup: null,
                isKeluar: false
            },

            // Modal Kartu Stok
            modalKartuStok: {
                show: false,
                obat: null,
                riwayat: [],
                filterBulan: ''
            },

            // Modal Minta Obat
            modalMintaObat: {
                show: false,
                obat: null,
                jumlah: 1,
                maxStok: 0
            },

            // Modal Riwayat Masuk (Riwayat Penuh)
            modalRiwayatMasuk: {
                show: false,
                obat: null,
                riwayat: []
            },

            // Modal Stok Masuk
            modalStok: {
                show: false,
                isEdit: false,
                oldIds: [],
                oldItems: [],
                sumberUmum: '',
                sumberDanaUmum: 'APBD',
                hasMixedSumberDana: false,
                tanggal: '',
                items: []
            },

            // Modal Stok Keluar
            modalStokKeluar: {
                show: false,
                isEdit: false,
                oldIds: [],
                oldItems: [],
                unitTujuanUmum: '',
                tanggal: '',
                items: []
            },

            // Modal Catatan Obat ED / Rusak
            modalObatEd: {
                show: false,
                tanggal: '',
                kondisiUmum: 'ED',
                statusUmum: 'Karantina',
                keteranganUmum: '',
                items: []
            },

            // Modal Edit Single Item Stok Keluar
            modalEditItemKeluar: {
                show: false,
                idKeluar: '',
                idObat: '',
                namaObat: '',
                jumlah: 1,
                sumberDana: 'APBD',
                noBatch: '',
                ed: '',
                selectedBatchKey: '',
                unitTujuan: '',
                tanggal: '',
                _batches: [],
                originalObat: null
            },

            // Modal Ubah Tanggal Transaksi Stok Keluar (grup)
            modalUbahTanggalKeluar: {
                show: false,
                tanggalLama: '',
                tanggalBaru: '',
                unitTujuan: '',
                allIds: []
            },

            // Modal Edit Single Item Stok Masuk
            modalEditItemMasuk: {
                show: false,
                idMasuk: '',
                idObat: '',
                namaObat: '',
                jumlah: 1,
                sumberDana: 'APBD',
                harga: 0,
                noBatch: '',
                ed: '',
                keterangan: '',
                tanggal: '',
                originalObat: null
            },

            // Modal Informasi
            modalInfo: {
                show: false,
                id: null,
                tanggal: '',
                judul: '',
                isi: ''
            },

            // Modal Menus (Replaces Form Menu)
            modalMenu: { show: false, id: null, nama: '', icon: 'fas fa-folder', links: [] },

            // Modal User Admin
            modalUser: {
                show: false,
                isEdit: false,
                isChangePasswordOnly: false,
                oldUsername: '',
                data: { username: '', password: '', nama: '', role: 'user' }
            },

            // Icon library options
            iconOptions: [
                { class: 'fas fa-chart-pie', label: 'Dashboard' },
                { class: 'fas fa-file-alt', label: 'Dokumen' },
                { class: 'fas fa-archive', label: 'Arsip' },
                { class: 'fas fa-box', label: 'Barang' },
                { class: 'fas fa-folder', label: 'Folder' },
                { class: 'fas fa-users', label: 'Anggota' },
                { class: 'fas fa-store', label: 'Toko' },
                { class: 'fas fa-chart-line', label: 'Laporan' },
                { class: 'fas fa-link', label: 'External Link' },
                { class: 'fas fa-file-excel', label: 'Spreadsheet' },
                { class: 'fas fa-file-pdf', label: 'PDF' },
                { class: 'fas fa-cloud', label: 'Cloud' }
            ],

            // Data for Print
            printData: {},