            // Auth
            async loginAction() {
                this.isLoading = true;

                // Pre-fetch data secara paralel dengan pengecekan login!
                let prefetchAllData = runApi('getAllData', true).catch(e => null);
                let prefetchJejaring = null;
                if (this.loginData.username) {
                    prefetchJejaring = Promise.all([
                        runApi('getJejaringInventori', this.loginData.username),
                        runApi('getJejaringStokMasuk', this.loginData.username),
                        runApi('getRiwayatOpname', this.loginData.username)
                    ]).catch(e => null);
                }

                try {
                    const res = await runApi('doLogin', this.loginData.username, this.loginData.password);
                    if (res.success) {
                        if (res.role === 'apotek') {
                            try {
                                localStorage.setItem('APOTEK_USER', JSON.stringify({
                                    username: res.username,
                                    nama: res.nama,
                                    role: res.role,
                                    token: res.token
                                }));
                            } catch (e) { }
                            if (window.serverInitialData && window.serverInitialData.DEV_WEB_APP_URL) {
                                window.top.location.href = window.serverInitialData.DEV_WEB_APP_URL + '?p=Index Apotek';
                            } else {
                                runApi('getWebAppUrl').then(url => {
                                    window.top.location.href = url + '?p=Index Apotek';
                                });
                            }
                            return;
                        }

                        this.isLoggedIn = true;
                        this.showLogin = false;
                        this.loginData.currentUsername = res.username;
                        this.loginData.currentNama = res.nama;
                        this.loginData.role = res.role || 'user';

                        let parsedAkses = [];
                        try {
                            if (res.aksesMenu) {
                                if (typeof res.aksesMenu === 'string') {
                                    if (res.aksesMenu.trim().startsWith('[')) {
                                        parsedAkses = JSON.parse(res.aksesMenu);
                                    } else {
                                        parsedAkses = res.aksesMenu.split(',').map(s => s.trim()).filter(Boolean);
                                    }
                                } else if (Array.isArray(res.aksesMenu)) {
                                    parsedAkses = res.aksesMenu;
                                }
                            }
                        } catch (e) {
                            parsedAkses = [];
                        }
                        if (!Array.isArray(parsedAkses)) parsedAkses = [];
                        this.loginData.aksesMenu = parsedAkses;

                        try {
                            localStorage.setItem('GUDANG_TOKEN', res.token);
                            localStorage.setItem('GUDANG_ROLE', this.loginData.role);
                            localStorage.setItem('GUDANG_USERNAME', this.loginData.currentUsername);
                            localStorage.setItem('GUDANG_NAMA', this.loginData.currentNama);
                            localStorage.setItem('GUDANG_AKSES', JSON.stringify(this.loginData.aksesMenu));
                        } catch (e) {
                            console.warn('localStorage is blocked:', e);
                        }
                        Swal.fire({ icon: 'success', title: 'Login Berhasil', text: `Selamat datang, ${res.nama || res.username}`, toast: true, position: 'top-end', showConfirmButton: false, timer: 2000 });
                        this.loadReadNotifs();
                        document.documentElement.classList.remove('is-login-route');
                        this.showLandingLogin = false;
                        this.showLandingPwd = false;

                        if (this.loginData.role === 'jejaring') {
                            this.currentPage = 'jejaring-dashboard';
                            this.loadingMessage = 'Menyiapkan data obat, sebentar...';
                        } else {
                            this.currentPage = 'dashboard';
                            this.loadingMessage = 'Memuat...';
                        }
                        this.syncUrlWithPage(this.currentPage, false);

                        // Gunakan hasil pre-fetch jika berhasil
                        let resData = await prefetchAllData;
                        if (resData) {
                            this.processFetchedData(resData);
                            this.initialDataLoaded = true;
                        }

                        if (this.loginData.role === 'jejaring') {
                            const param = this.loginData.currentNama || this.loginData.currentUsername || '';
                            if (param.toLowerCase() === this.loginData.username.toLowerCase() && prefetchJejaring) {
                                const jejRes = await prefetchJejaring;
                                if (jejRes) {
                                    this.jejaringInventori = Array.isArray(jejRes[0]) ? jejRes[0] : [];
                                    this.jejaringStokMasukList = Array.isArray(jejRes[1]) ? jejRes[1] : [];
                                    this.jejaringOpnameList = Array.isArray(jejRes[2]) ? jejRes[2] : [];
                                    this._dataUpdateToken++;

                                    try {
                                        localStorage.setItem('GUDANG_JEJARING_CACHE', JSON.stringify({
                                            jejaringInventori: this.jejaringInventori,
                                            jejaringStokMasukList: this.jejaringStokMasukList,
                                            jejaringOpnameList: this.jejaringOpnameList
                                        }));
                                    } catch (e) { }

                                    this.updateListOpname();
                                } else {
                                    await this.fetchData(true);
                                }
                            } else {
                                await this.fetchData(true);
                            }
                        } else if (!resData) {
                            await this.fetchData(true);
                        }
                        this.lastFetchTime = Date.now();
                    } else {
                        Swal.fire('Login Gagal', res.message, 'error');
                    }
                } catch (e) {
                    Swal.fire('Error', 'Terjadi kesalahan sistem', 'error');
                }
                this.isLoading = false;
            },

            logout() {
                this.isLoggedIn = false;
                this.notifOpen = false;
                this.notifReadIds = [];
                this.jejaringInventori = [];
                this.jejaringStokMasukList = [];
                this.jejaringOpnameList = [];
                this._dataUpdateToken++; // Force reactivity update

                try {
                    localStorage.removeItem('GUDANG_TOKEN');
                    localStorage.removeItem('GUDANG_ROLE');
                    localStorage.removeItem('GUDANG_USERNAME');
                    localStorage.removeItem('GUDANG_NAMA');
                    localStorage.removeItem('GUDANG_AKSES');
                    localStorage.removeItem('APOTEK_USER'); // Tambahkan pembersihan apotek session
                    localStorage.removeItem('GUDANG_JEJARING_CACHE'); // Clear jejaring cache
                } catch (e) {
                    console.warn('localStorage is blocked:', e);
                }
                this.currentPage = 'dashboard';
                this.showLandingLogin = true;
                this.showLandingPwd = false;
                this.syncUrlWithPage('login', false);
                Swal.fire({ icon: 'info', title: 'Logout Berhasil', toast: true, position: 'top-end', showConfirmButton: false, timer: 2000 });
            },

            // Informasi Logic
            openModalInfo() {
                this.modalInfo = { show: true, id: null, tanggal: '', judul: '', isi: '' };
            },
            editInfo(info) {
                this.modalInfo = {
                    show: true,
                    id: info['ID Info'],
                    tanggal: info['Tanggal'],
                    judul: info['Judul'],
                    isi: info['Isi']
                };
            },
            async simpanInfoAction() {
                if (!this.modalInfo.judul || !this.modalInfo.isi) return Swal.fire('Perhatian', 'Judul dan Isi harus diisi!', 'warning');

                this.isLoading = true;
                this.modalInfo.show = false;
                try {
                    const res = await runApi('saveInformasi', {
                        id: this.modalInfo.id,
                        tanggal: this.modalInfo.tanggal,
                        judul: this.modalInfo.judul,
                        isi: this.modalInfo.isi
                    });
                    if (res && res.success) {
                        Swal.fire({ icon: 'success', title: 'Info Tersimpan', toast: true, position: 'top-end', showConfirmButton: false, timer: 1500 });
                        this.fetchData();
                    }
                } catch (e) {
                    Swal.fire('Error', 'Gagal menyimpan info.', 'error');
                }
                this.isLoading = false;
            },
            hapusInfo(id) {
                Swal.fire({
                    title: 'Hapus Info?',
                    text: "Info ini akan dihapus permanen.",
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonColor: '#d33',
                    confirmButtonText: 'Ya, Hapus'
                }).then(async (result) => {
                    if (result.isConfirmed) {
                        this.isLoading = true;
                        await runApi('deleteInformasi', id);
                        this.fetchData();
                    }
                });
            },