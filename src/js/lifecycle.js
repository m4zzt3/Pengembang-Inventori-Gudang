            initApp() {
                // Register Service Worker for PWA
                if ('serviceWorker' in navigator) {
                    navigator.serviceWorker.register('/sw.js')
                        .then(reg => console.log('Service Worker registered:', reg.scope))
                        .catch(err => console.error('Service Worker registration failed:', err));
                }

                try {
                    if (localStorage.theme === 'dark') {
                        this.isDarkMode = true;
                        document.documentElement.classList.add('dark');
                    } else {
                        this.isDarkMode = false;
                        document.documentElement.classList.remove('dark');
                        if (!('theme' in localStorage)) {
                            localStorage.setItem('theme', 'light');
                        }
                    }

                    const token = localStorage.getItem('GUDANG_TOKEN');
                    this.sidebarOpen = window.innerWidth >= 768;
                    window.addEventListener('resize', () => {
                        if (window.innerWidth >= 768) {
                            this.sidebarOpen = true;
                        }
                    });
                    if (token) {
                        this.isLoggedIn = true;
                        this.loginData.role = localStorage.getItem('GUDANG_ROLE') || 'user';
                        this.loginData.currentUsername = localStorage.getItem('GUDANG_USERNAME') || '';
                        this.loginData.currentNama = localStorage.getItem('GUDANG_NAMA') || '';
                        try {
                            const ak = localStorage.getItem('GUDANG_AKSES');
                            if (ak) {
                                if (ak.trim().startsWith('[')) {
                                    this.loginData.aksesMenu = JSON.parse(ak);
                                } else {
                                    this.loginData.aksesMenu = ak.split(',').map(s => s.trim()).filter(Boolean);
                                }
                            } else {
                                this.loginData.aksesMenu = [];
                            }
                        } catch (e) { this.loginData.aksesMenu = []; }

                        if (!Array.isArray(this.loginData.aksesMenu)) {
                            this.loginData.aksesMenu = [];
                        }
                        if (this.loginData.role === 'jejaring') {
                            this.currentPage = 'jejaring-dashboard';
                        }
                    }

                    // Load cached menu so it appears immediately
                    const cachedMenus = localStorage.getItem('GUDANG_MENUS');
                    if (cachedMenus) {
                        try { this.customMenus = JSON.parse(cachedMenus); } catch (e) { }
                    }

                    // Terapkan URL route awal (/dashboard, /inventori, /admin/*, /jejaring/*, /menu/*)
                    this.applyRouteFromUrl(true);
                    this.loadReadNotifs();
                    this.$nextTick(() => {
                        document.documentElement.classList.remove('is-login-route');
                    });

                    // Load cached info for dashboard so it appears immediately
                    const cachedInfo = localStorage.getItem('GUDANG_INFO');
                    if (cachedInfo) {
                        try { this.informasiList = JSON.parse(cachedInfo); } catch (e) { }
                    }

                    // Load cached settings so print info appears immediately
                    const cachedSettings = localStorage.getItem('GUDANG_SETTINGS');
                    if (cachedSettings) {
                        try {
                            this.appSettings = Object.assign({}, this.appSettings, JSON.parse(cachedSettings));
                            this.initSettingsForm();
                        } catch (e) { }
                    }

                    // Fast First Paint: Load cached data instantly so opening app is instant
                    const cachedAllData = localStorage.getItem('GUDANG_ALL_DATA');
                    if (cachedAllData) {
                        try {
                            this.processFetchedData(JSON.parse(cachedAllData));
                            this.initialDataLoaded = true;
                        } catch (e) {
                            console.error('Failed to parse cached all data', e);
                        }
                    }

                    // Fast First Paint for Jejaring data so Jejaring Inventory displays INSTANTLY (0ms)
                    const cachedJejaring = localStorage.getItem('GUDANG_JEJARING_CACHE');
                    if (cachedJejaring) {
                        try {
                            const jData = JSON.parse(cachedJejaring);
                            this.jejaringInventori = Array.isArray(jData.jejaringInventori) ? jData.jejaringInventori : [];
                            this.jejaringStokMasukList = Array.isArray(jData.jejaringStokMasukList) ? jData.jejaringStokMasukList : [];
                            this.jejaringOpnameList = Array.isArray(jData.jejaringOpnameList) ? jData.jejaringOpnameList : [];
                            this.updateListOpname();
                        } catch (e) { }
                    }

                    // Gunakan data yang di-inject dari server jika ada
                    if (window.serverInitialData && Object.keys(window.serverInitialData).length > 0) {
                        console.log("Loading with injected server data...");
                        this.processFetchedData(window.serverInitialData);
                        this.initialDataLoaded = true;
                    }
                } catch (e) {
                    console.warn('localStorage is blocked:', e);
                }

                // Setup scroll listener untuk tombol "Ke Atas" di halaman inventori
                // Setiap halaman sekarang punya scroll container sendiri (absolute inset-0 overflow-y-auto)                // Scroll isolation listener
                const self = this;
                const mainWrapper = document.querySelector('.flex-1.overflow-hidden.relative');
                if (mainWrapper) {
                    mainWrapper.addEventListener('scroll', (e) => {
                        if (e.target && e.target.classList.contains('overflow-y-auto')) {
                            if (self.currentPage === 'admin-inventori') {
                                self.showScrollTop = e.target.scrollTop > 200;
                                self.showScrollBottom = (e.target.scrollHeight - e.target.scrollTop - e.target.clientHeight) > 200;
                            }
                        }
                    }, { passive: true, capture: true });
                }

                this.$watch('currentPage', (value) => {
                    if (!this.showLandingLogin) {
                        this.syncUrlWithPage(value, this._isPopStateNav);
                    }
                    if (value === 'admin-inventori') {
                        this.showScrollTop = false;
                        this.showScrollBottom = true;
                        this.$nextTick(() => {
                            const scroller = document.querySelector('div[x-show="currentPage === \'admin-inventori\'"]');
                            if (scroller) {
                                this.showScrollTop = scroller.scrollTop > 200;
                                this.showScrollBottom = (scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight) > 200;
                            }
                        });
                    }
                    this.handlePageNavigation(value);
                });

                // Sinkronkan tombol Back / Forward browser dengan currentPage
                if (isVercelEnv()) {
                    window.addEventListener('popstate', () => {
                        this._isPopStateNav = true;
                        this.applyRouteFromUrl(true);
                        this.$nextTick(() => { this._isPopStateNav = false; });
                    });
                }

                this.$watch('searchObat', () => {
                    this.$nextTick(() => {
                        const scroller = document.querySelector('div[x-show="currentPage === \'admin-inventori\'"]');
                        if (scroller) {
                            this.showScrollTop = scroller.scrollTop > 200;
                            this.showScrollBottom = (scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight) > 200;
                        }
                    });
                });

                this.fetchData();
                if (this.currentPage && this.currentPage !== 'dashboard' && this.currentPage !== 'jejaring-dashboard') {
                    this.handlePageNavigation(this.currentPage);
                }

                this.$watch('subTabLaporanJejaring', (tab) => {
                    if (tab === 'monitoring-opname') {
                        this.fetchAdminOpnameStatus();
                    } else if (tab === 'rekap-stok') {
                        this.fetchAdminLaporanJejaring();
                    }
                });

                this.$watch('filterBulanMonitoringOpname', (month) => {
                    if (this.subTabLaporanJejaring === 'monitoring-opname') {
                        this.fetchAdminOpnameStatus(month);
                    }
                });

                this.$watch('searchOpname', () => { this.pageOpname = 1; });
                this.$watch('filterStokOpname', () => { this.pageOpname = 1; });
                this.$watch('filterKategoriOpname', () => { this.pageOpname = 1; });
                if (typeof window !== 'undefined') {
                    window.addEventListener('resize', () => {
                        this.isMobile = window.innerWidth < 768;
                    });
                }
            },

            scrollToTopInventori() {
                // Cari scroll container aktif (halaman admin-inventori)
                const mainWrapper = document.querySelector('.flex-1.overflow-hidden.relative');
                if (mainWrapper) {
                    const activeScroller = Array.from(mainWrapper.children).find(el =>
                        el.style.display !== 'none' && el.classList.contains('overflow-y-auto')
                    );
                    if (activeScroller) {
                        activeScroller.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                }
            },

            scrollToBottomInventori() {
                // Cari scroll container aktif (halaman admin-inventori)
                const mainWrapper = document.querySelector('.flex-1.overflow-hidden.relative');
                if (mainWrapper) {
                    const activeScroller = Array.from(mainWrapper.children).find(el =>
                        el.style.display !== 'none' && el.classList.contains('overflow-y-auto')
                    );
                    if (activeScroller) {
                        activeScroller.scrollTo({ top: activeScroller.scrollHeight, behavior: 'smooth' });
                    }
                }
            },

            handleFastScrollTouch(e) {
                e.preventDefault();
                const touchY = e.touches[0].clientY;
                this.performFastScroll(touchY);
            },

            handleFastScrollMouse(e) {
                e.preventDefault();
                const performScroll = (moveEvent) => {
                    const clientY = moveEvent.clientY || (moveEvent.touches && moveEvent.touches[0].clientY);
                    this.performFastScroll(clientY);
                };
                const stopScroll = () => {
                    window.removeEventListener('mousemove', performScroll);
                    window.removeEventListener('mouseup', stopScroll);
                };
                window.addEventListener('mousemove', performScroll);
                window.addEventListener('mouseup', stopScroll);
                this.performFastScroll(e.clientY);
            },

            performFastScroll(clientY) {
                const track = document.getElementById('mobile-fast-scrollbar');
                if (!track) return;
                const rect = track.getBoundingClientRect();
                const percentage = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));

                const mainWrapper = document.querySelector('.flex-1.overflow-hidden.relative');
                if (mainWrapper) {
                    const activeScroller = Array.from(mainWrapper.children).find(el =>
                        el.style.display !== 'none' && el.classList.contains('overflow-y-auto')
                    );
                    if (activeScroller) {
                        activeScroller.scrollTop = percentage * (activeScroller.scrollHeight - activeScroller.clientHeight);
                        this.updateThumbPosition(activeScroller);
                    }
                }
            },

            updateThumbPosition(scroller) {
                const thumb = document.getElementById('fast-scroll-thumb');
                const track = document.getElementById('mobile-fast-scrollbar');
                const container = document.getElementById('mobile-fast-scrollbar-container');
                if (!thumb || !track || !container) return;

                const maxScroll = scroller.scrollHeight - scroller.clientHeight;
                if (maxScroll <= 0) {
                    container.style.display = 'none';
                    return;
                } else {
                    container.style.display = '';
                }

                const percentage = scroller.scrollTop / maxScroll;
                const trackHeight = track.clientHeight;
                const thumbHeight = thumb.clientHeight;

                const topPos = percentage * (trackHeight - thumbHeight);
                thumb.style.top = `${topPos}px`;
            },

            toggleDarkMode() {
                this.isDarkMode = !this.isDarkMode;
                if (this.isDarkMode) {
                    document.documentElement.classList.add('dark');
                    localStorage.setItem('theme', 'dark');
                } else {
                    document.documentElement.classList.remove('dark');
                    localStorage.setItem('theme', 'light');
                }
            },

            getPageTitle() {
                const titles = {
                    'dashboard': 'Dashboard Informasi',
                    'public-inventori': 'Katalog Gudang',
                    'jejaring-dashboard': 'Dashboard (Jejaring)',
                    'jejaring-inventori': 'Inventori Obat (Jejaring)',
                    'jejaring-sbbk': 'Stok Masuk / SBBK (Jejaring)',
                    'jejaring-permintaan': 'Permintaan Obat (Jejaring)',
                    'stok-opname': 'Stok Opname',
                    'admin-permintaan': 'Daftar Permintaan Masuk',
                    'admin-inventori': 'Data Inventori Obat',
                    'admin-stok-masuk': 'Riwayat Stok Masuk',
                    'admin-stok-keluar': 'Riwayat Stok Keluar',
                    'admin-obat-ed': 'Catatan Obat ED / Rusak',
                    'admin-menus': 'Pengaturan Menu Eksternal',
                    'admin-users': 'Manajemen Akun User',
                    'admin-analisa-stok': 'Laporan Analisa Stok',
                    'admin-laporan-penerimaan': 'Laporan Penerimaan Obat',
                    'admin-pengaturan-cetak': 'Pengaturan Cetak & Tanda Tangan'
                };
                if (this.currentPage.startsWith('custom-')) {
                    return this.activeCustomMenu ? this.activeCustomMenu.nama : 'Menu Custom';
                }
                return titles[this.currentPage] || '';
            },

            getPermintaanStats() {
                if (this._permintaanStatsCache && this._permintaanStatsCacheLen === this.permintaanList.length) {
                    return this._permintaanStatsCache;
                }
                const stats = { total: 0, proses: 0, selesai: 0, pending: 0, ditolak: 0 };
                if (!Array.isArray(this.permintaanList) || this.permintaanList.length === 0) {
                    return stats;
                }
                stats.total = this.permintaanList.length;
                this.permintaanList.forEach(item => {
                    const status = String(item['Status'] || '').trim().toLowerCase();
                    if (status === 'selesai') {
                        stats.selesai += 1;
                    } else if (status === 'menunggu') {
                        stats.pending += 1;
                    } else if (status === 'divalidasi') {
                        stats.selesai += 1;
                    } else if (status === 'ditolak') {
                        stats.ditolak += 1;
                    } else {
                        stats.proses += 1;
                    }
                });
                stats.proses += stats.pending;
                this._permintaanStatsCache = stats;
                this._permintaanStatsCacheLen = this.permintaanList.length;
                return stats;
            },

            getInventoriStats() {
                if (this._inventoriStatsCache && this._inventoriStatsCacheLen === this.inventoriObat.length) {
                    return this._inventoriStatsCache;
                }
                const stats = { totalItem: 0, tersedia: 0, kosong: 0 };
                if (!Array.isArray(this.inventoriObat) || this.inventoriObat.length === 0) {
                    return stats;
                }
                stats.totalItem = this.inventoriObat.length;
                this.inventoriObat.forEach(item => {
                    const apbd = parseInt(item['Stok APBD']) || 0;
                    const jkn = parseInt(item['Stok JKN']) || 0;
                    const total = apbd + jkn;
                    if (total > 0) {
                        stats.tersedia += 1;
                    } else {
                        stats.kosong += 1;
                    }
                });
                this._inventoriStatsCache = stats;
                this._inventoriStatsCacheLen = this.inventoriObat.length;
                return stats;
            },

            canAccessPage(page) {
                if (!page) return false;
                if (page.startsWith('custom-')) return true;
                const cfg = PAGE_ROUTES[page];
                if (!cfg) return false;
                if (cfg.role === 'admin') {
                    return this.isLoggedIn && this.loginData.role !== 'jejaring';
                }
                if (cfg.role === 'jejaring') {
                    return this.isLoggedIn && this.loginData.role === 'jejaring';
                }
                return true;
            },

            syncUrlWithPage(page, replace = false) {
                document.title = getTitleForPage(page, this.activeCustomMenu);
                if (!isVercelEnv() || !window.history || typeof window.history.pushState !== 'function') return;
                const targetPath = getPathForPage(page);
                if (normalizePathname(window.location.pathname) !== targetPath) {
                    const method = replace ? 'replaceState' : 'pushState';
                    try {
                        window.history[method]({ page }, '', targetPath);
                    } catch (e) { /* ignore history errors */ }
                }
            },

            enterGuestMode() {
                document.documentElement.classList.remove('is-login-route');
                this.showLandingLogin = false;
                this.currentPage = 'dashboard';
                this.syncUrlWithPage('dashboard', false);
            },

            openLoginScreen() {
                this.showLogin = false;
                this.showLandingLogin = true;
                this.syncUrlWithPage('login', false);
            },

            applyRouteFromUrl(replaceInvalid = true) {
                if (!isVercelEnv()) {
                    this.showLandingLogin = !this.isLoggedIn;
                    return;
                }
                const cleanPath = normalizePathname(window.location.pathname);
                const requested = getPageFromPathname(cleanPath);
                const defaultPage = (this.isLoggedIn && this.loginData.role === 'jejaring') ? 'jejaring-dashboard' : 'dashboard';

                // Jika belum login & membuka / atau /login (atau halaman terproteksi), tampilkan Landing Login
                if (!this.isLoggedIn) {
                    if (cleanPath === '/' || requested === 'login' || !requested || !this.canAccessPage(requested)) {
                        this.showLandingLogin = true;
                        this.currentPage = 'dashboard';
                        if (replaceInvalid) {
                            this.syncUrlWithPage('login', true);
                        }
                        return;
                    }
                    // Link publik langsung (/dashboard, /inventori, /sbbk, /menu/*) tetap bisa dibuka langsung
                    this.showLandingLogin = false;
                    if (requested.startsWith('custom-')) {
                        const targetId = requested.slice('custom-'.length);
                        const found = (this.customMenus || []).find(m => String(m.id) === String(targetId));
                        if (found) this.activeCustomMenu = found;
                    }
                    this.currentPage = requested;
                    this.syncUrlWithPage(requested, true);
                    return;
                }

                // Sudah login: jangan tampilkan halaman login
                this.showLandingLogin = false;
                if (requested && requested !== 'login' && this.canAccessPage(requested)) {
                    if (requested.startsWith('custom-')) {
                        const targetId = requested.slice('custom-'.length);
                        const found = (this.customMenus || []).find(m => String(m.id) === String(targetId));
                        if (found) this.activeCustomMenu = found;
                    }
                    this.currentPage = requested;
                    this.syncUrlWithPage(requested, true);
                } else {
                    this.currentPage = defaultPage;
                    if (replaceInvalid) {
                        this.syncUrlWithPage(defaultPage, true);
                    }
                }
            },

            openCustomMenuPage(menu) {
                this.activeCustomMenu = menu;
                this.currentPage = 'custom-' + menu.id;
                if (window.innerWidth < 768) {
                    this.sidebarOpen = false;
                }
            },

            async handlePageNavigation(page) {
                if (page === 'admin-stok-masuk' || page === 'admin-laporan-penerimaan') {
                    if (!this.loadedTabs.stokMasuk || this.stokMasukList.length === 0) {
                        await this.lazyLoadStokMasuk();
                    }
                } else if (page === 'admin-stok-keluar' || page === 'public-sbbk') {
                    if (!this.loadedTabs.stokKeluar || this.stokKeluarList.length === 0) {
                        await this.lazyLoadStokKeluar();
                    }
                } else if (page === 'admin-obat-ed') {
                    if (!this.loadedTabs.obatEd) {
                        await this.lazyLoadObatEd();
                    }
                } else if (page === 'admin-inventori') {
                    if (!this.loadedTabs.obatEd && this.obatEdList.length === 0) {
                        this.lazyLoadObatEd();
                    }
                } else if (page === 'admin-permintaan') {
                    if (!this.loadedTabs.permintaan || this.permintaanList.length === 0) {
                        await this.lazyLoadPermintaan();
                    }
                } else if (page === 'admin-users') {
                    if (!this.loadedTabs.users || this.usersList.length === 0) {
                        await this.lazyLoadUsers();
                    }
                } else if (page === 'admin-jejaring') {
                    if (!this.loadedTabs.jejaring || this.jejaringList.length === 0) {
                        await this.lazyLoadJejaring();
                    }
                } else if (page === 'admin-laporan-jejaring') {
                    if (this.subTabLaporanJejaring === 'rekap-stok') {
                        this.fetchAdminLaporanJejaring();
                    } else {
                        this.fetchAdminOpnameStatus();
                    }
                } else if (page === 'admin-pemantauan-opname') {
                    this.fetchAdminOpnameStatus();
                } else if (page === 'jejaring-dashboard' || page === 'jejaring-sbbk' || page === 'jejaring-inventori' || page === 'jejaring-permintaan' || page === 'stok-opname') {
                    this.fetchData();
                    this.updateListOpname();
                }
            },

            async lazyLoadStokMasuk() {
                this.isSyncing = true;
                try {
                    const data = await runApi('getStokMasukList');
                    if (Array.isArray(data)) {
                        this.stokMasukList = data.reverse();
                        this.loadedTabs.stokMasuk = true;
                        this._dataUpdateToken++;
                    }
                } catch (e) { console.warn('Lazy load Stok Masuk failed:', e); }
                this.isSyncing = false;
            },

            async lazyLoadStokKeluar() {
                this.isSyncing = true;
                try {
                    const data = await runApi('getStokKeluarList');
                    if (Array.isArray(data)) {
                        this.stokKeluarList = data.reverse();
                        this.loadedTabs.stokKeluar = true;
                        this._dataUpdateToken++;
                    }
                } catch (e) { console.warn('Lazy load Stok Keluar failed:', e); }
                this.isSyncing = false;
            },

            async lazyLoadObatEd() {
                this.isSyncing = true;
                try {
                    const data = await runApi('getObatEdList');
                    if (Array.isArray(data)) {
                        this.obatEdList = data.reverse();
                        this.loadedTabs.obatEd = true;
                        this._dataUpdateToken++;
                    }
                } catch (e) { console.warn('Lazy load Obat ED failed:', e); }
                this.isSyncing = false;
            },

            async lazyLoadPermintaan() {
                this.isSyncing = true;
                try {
                    const data = await runApi('getPermintaanList');
                    if (Array.isArray(data)) {
                        this.permintaanList = this.normalizePermintaanList(data);
                        this.loadedTabs.permintaan = true;
                        this._dataUpdateToken++;
                    }
                } catch (e) { console.warn('Lazy load Permintaan failed:', e); }
                this.isSyncing = false;
            },

            // Pastikan setiap permintaan selalu punya 'Detail Obat (JSON)' berupa array
            // agar x-for tidak gagal mengiterasi dan membuat tabel tampak kosong.
            normalizePermintaanList(list) {
                if (!Array.isArray(list)) return [];
                return list.map(req => {
                    if (req && typeof req === 'object') {
                        // Alias keys just in case sheet headers were renamed
                        req['ID Permintaan'] = req['ID Permintaan'] || req['ID'] || req['id permintaan'] || Object.values(req)[0];
                        req['Tanggal'] = req['Tanggal'] || req['tanggal'] || Object.values(req)[1];
                        req['Unit/Jejaring'] = req['Unit/Jejaring'] || req['Unit'] || req['Jejaring'] || req['unit/jejaring'] || Object.values(req)[2];
                        req['Status'] = req['Status'] || req['status'] || Object.values(req)[4];

                        let detail = req['Detail Obat (JSON)'] || req['Detail Obat'] || req['detail obat (json)'];
                        if (typeof detail === 'string') {
                            try {
                                detail = JSON.parse(detail);
                            } catch (e) {
                                detail = [];
                            }
                        }
                        if (!Array.isArray(detail)) {
                            // Dukung format object { items: [...] } atau { 0: ... }
                            if (detail && Array.isArray(detail.items)) {
                                detail = detail.items;
                            } else if (detail && typeof detail === 'object') {
                                detail = Object.values(detail).filter(v => v && typeof v === 'object');
                            } else {
                                detail = [];
                            }
                        }
                        req['Detail Obat (JSON)'] = detail;
                    }
                    return req;
                });
            },

            async lazyLoadUsers() {
                this.isSyncing = true;
                try {
                    const data = await runApi('getSheetData', 'Users');
                    if (Array.isArray(data)) {
                        this.usersList = data.map(u => ({
                            username: u['Username'],
                            nama: u['Nama Lengkap'],
                            role: u['Role'],
                            aksesMenu: u['Akses Menu']
                        }));
                        this.loadedTabs.users = true;
                        this._dataUpdateToken++;
                    }
                } catch (e) { console.warn('Lazy load Users failed:', e); }
                this.isSyncing = false;
            },

            async lazyLoadJejaring() {
                this.isSyncing = true;
                try {
                    const data = await runApi('getJejaringList');
                    if (Array.isArray(data)) {
                        this.jejaringList = data;
                        this.loadedTabs.jejaring = true;
                        this._dataUpdateToken++;
                    }
                } catch (e) { console.warn('Lazy load Jejaring failed:', e); }
                this.isSyncing = false;
            },

            async fetchData(force = false) {
                // Performance: skip re-fetch if data was loaded recently (15s cooldown)
                // This prevents redundant API calls when user rapidly switches sidebar menus
                const now = Date.now();
                if (!force && this.initialDataLoaded && this.lastFetchTime && (now - this.lastFetchTime < 15000) && (!this.isLoggedIn || (this.jejaringList && this.jejaringList.length > 0))) {
                    return;
                }

                if (!this.initialDataLoaded) {
                    this.isLoading = true;
                } else {
                    this.isSyncing = true;
                }

                try {
                    let getAllDataPromise = runApi('getAllData', this.isLoggedIn);
                    let jejaringPromises = null;

                    if (this.loginData && this.loginData.role === 'jejaring') {
                        const param = this.loginData.currentNama || this.loginData.currentUsername || '';
                        jejaringPromises = Promise.all([
                            runApi('getJejaringInventori', param),
                            runApi('getJejaringStokMasuk', param),
                            runApi('getRiwayatOpname', param)
                        ]);
                    }

                    let resData = await getAllDataPromise;
                    this.processFetchedData(resData);
                    this.initialDataLoaded = true;

                    // Fetch jejaring-specific inventory if logged in as jejaring
                    if (jejaringPromises) {
                        const [jejaringRes, jejaringMasukRes, jejaringOpnameRes] = await jejaringPromises;
                        this.jejaringInventori = Array.isArray(jejaringRes) ? jejaringRes : [];
                        this.jejaringStokMasukList = Array.isArray(jejaringMasukRes) ? jejaringMasukRes : [];
                        this.jejaringOpnameList = Array.isArray(jejaringOpnameRes) ? jejaringOpnameRes : [];

                        // Force reactivity update for cached getters
                        this._dataUpdateToken++;

                        // Save jejaring cache for instant loading on next visit
                        try {
                            localStorage.setItem('GUDANG_JEJARING_CACHE', JSON.stringify({
                                jejaringInventori: this.jejaringInventori,
                                jejaringStokMasukList: this.jejaringStokMasukList,
                                jejaringOpnameList: this.jejaringOpnameList
                            }));
                        } catch (e) { }

                        // Re-initialize listOpname with jejaring inventory merged with master list
                        this.updateListOpname();
                    }

                    this.lastFetchTime = Date.now();
                } catch (e) {
                    console.error('Fetch error:', e);
                    if (!this.initialDataLoaded || this.inventoriObat.length === 0) {
                        Swal.fire({
                            icon: 'error',
                            title: 'Koneksi Gagal',
                            text: 'Gagal mengambil data dari server. Silakan coba lagi.',
                            confirmButtonText: '<i class="fas fa-sync-alt mr-2"></i>Coba Lagi',
                            confirmButtonColor: '#2563eb'
                        }).then((result) => {
                            if (result.isConfirmed) {
                                this.fetchData(true);
                            }
                        });
                    }
                }
                this.isLoading = false;
                this.isSyncing = false;
                this.loadingMessage = 'Memuat...';
            },


            processFetchedData(resData) {
                if (!resData) return;
                // Invalidate caches
                this._permintaanStatsCache = null;
                this._inventoriStatsCache = null;
                this._cachedLaporanInventori = null;
                this._laporanCacheKey = null;
                this._cachedLaporanJejaring = null;
                this._laporanJejaringKey = null;
                this._cachedLaporanRekapStokJejaring = null;
                this._laporanRekapJejaringKey = null;
                this._cachedFilteredPublicObat = null;
                this._publicObatCacheKey = null;
                this._cachedGroupedStokMasuk = null;
                this._groupedStokMasukKey = null;
                this._cachedGroupedStokKeluar = null;
                this._groupedStokKeluarKey = null;
                this._cachedFilteredStokMasuk = null;
                this._filteredStokMasukKey = null;
                this._cachedFilteredStokKeluar = null;
                this._filteredStokKeluarKey = null;
                this._cachedFilteredPermintaan = null;
                this._filteredPermintaanKey = null;
                this._cachedFilteredJejaringPermintaan = null;
                this._dataUpdateToken++;

                // 1. Ambil Inventori Obat
                this.inventoriObat = Array.isArray(resData.obatList) ? resData.obatList : [];

                // Precompute properties for rendering performance (avoids layout/parsing overhead on scroll)
                this.inventoriObat.forEach(obat => {
                    obat._totalStok = this.getPublicTotalStok(obat);
                    obat._nearestBatchInfo = this.getNearestBatchInfo(obat);
                });

                // Initialize listOpname with master data as base
                this.updateListOpname();

                if (this.currentPage === 'admin-laporan-jejaring') {
                    this.fetchAdminLaporanJejaring();
                }

                // 2. Ambil Custom Menus
                this.customMenus = Array.isArray(resData.customMenus) ? resData.customMenus.map(m => {
                    let linksObj = [];
                    let rawLink = m['Link Eksternal'] || m['Link'] || '';

                    // Parse JSON array if string looks like an array
                    if (rawLink && rawLink.trim().startsWith('[')) {
                        try {
                            linksObj = JSON.parse(rawLink);
                        } catch (e) {
                            console.error('Failed parsing menu links', e);
                            linksObj = [];
                        }
                    } else if (rawLink) {
                        // Fallback for legacy single link setup
                        linksObj = [{ namaLink: m['Nama'], url: rawLink }];
                    }

                    return {
                        id: m['ID Menu'] || m['ID'],
                        nama: m['Nama'],
                        icon: m['Icon'],
                        link: rawLink,
                        links: linksObj
                    };
                }) : [];

                // Caching menus to localStorage so they show immediately on next load
                try {
                    localStorage.setItem('GUDANG_MENUS', JSON.stringify(this.customMenus));
                } catch (e) { /* ignore if blocked */ }

                // Hydrate activeCustomMenu jika user membuka/refresh langsung URL /menu/<id>
                if (this.currentPage && this.currentPage.startsWith('custom-')) {
                    const targetId = this.currentPage.slice('custom-'.length);
                    const foundMenu = this.customMenus.find(m => String(m.id) === String(targetId));
                    if (foundMenu) {
                        this.activeCustomMenu = foundMenu;
                        document.title = getTitleForPage(this.currentPage, this.activeCustomMenu);
                    }
                }

                // 3. Ambil Informasi/Dashboard
                this.informasiList = Array.isArray(resData.informasiList) ? resData.informasiList : [];
                this.informasiList.reverse(); // Terbaru di atas

                try {
                    localStorage.setItem('GUDANG_INFO', JSON.stringify(this.informasiList));
                } catch (e) { /* ignore if blocked */ }

                // 4. Data Stok Keluar & Permintaan untuk Publik
                this.stokKeluarList = Array.isArray(resData.stokKeluarList) ? resData.stokKeluarList : [];
                this.stokKeluarList.reverse();
                this.permintaanList = this.normalizePermintaanList(resData.permintaanList);

                // 4.5 Pengaturan Cetak & Kop Surat
                if (resData.settings) {
                    this.appSettings = Object.assign({}, this.appSettings, resData.settings);
                    this.initSettingsForm();
                    try {
                        localStorage.setItem('GUDANG_SETTINGS', JSON.stringify(this.appSettings));
                    } catch (e) { }
                }

                // 5. Data untuk Admin jika sudah login
                if (this.isLoggedIn) {
                    this.stokMasukList = Array.isArray(resData.stokMasukList) ? resData.stokMasukList : [];
                    this.stokMasukList.reverse();

                    if (Array.isArray(resData.obatEdList)) {
                        this.obatEdList = resData.obatEdList.slice().reverse();
                        this.loadedTabs.obatEd = true;
                    }

                    this.usersList = Array.isArray(resData.usersList) ? resData.usersList : [];
                    this.jejaringList = Array.isArray(resData.jejaringList) ? resData.jejaringList : [];
                }

                // Save latest data to localStorage for instant load on next open
                try {
                    localStorage.setItem('GUDANG_ALL_DATA', JSON.stringify(resData));
                } catch (e) { /* ignore */ }
            },