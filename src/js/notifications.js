    // =========================================================
    // Notification Center Module (Admin & Jejaring)
    // =========================================================
    function createNotificationModule() {
        return {
            notifOpen: false,
            notifTab: 'semua', // 'semua' | 'permintaan' | 'ed'
            notifReadIds: [],
            notifVersion: 0,
            _notifCacheKey: '',
            _notifCacheData: null,

            getNotifStorageKey() {
                const user = (this.loginData && this.loginData.currentUsername) ? this.loginData.currentUsername : 'guest';
                return 'GUDANG_READ_NOTIFS_' + String(user).toLowerCase();
            },

            loadReadNotifs() {
                try {
                    const raw = localStorage.getItem(this.getNotifStorageKey());
                    const parsed = raw ? JSON.parse(raw) : [];
                    this.notifReadIds = Array.isArray(parsed) ? parsed : [];
                } catch (e) {
                    this.notifReadIds = [];
                }
                this.notifVersion++;
            },

            saveReadNotifs() {
                try {
                    // Simpan maksimal 300 ID terakhir agar localStorage tetap ringan
                    const trimmed = this.notifReadIds.slice(-300);
                    this.notifReadIds = trimmed;
                    localStorage.setItem(this.getNotifStorageKey(), JSON.stringify(trimmed));
                } catch (e) { /* ignore */ }
                this.notifVersion++;
            },

            isNotifRead(id) {
                return Array.isArray(this.notifReadIds) && this.notifReadIds.includes(id);
            },

            markNotifRead(id) {
                if (!id) return;
                if (!this.isNotifRead(id)) {
                    this.notifReadIds.push(id);
                    this.saveReadNotifs();
                }
            },

            markAllNotifsRead() {
                const list = this.getNotifications();
                let changed = false;
                list.forEach(n => {
                    if (!this.isNotifRead(n.id)) {
                        this.notifReadIds.push(n.id);
                        changed = true;
                    }
                });
                if (changed) this.saveReadNotifs();
            },

            toggleNotifPanel() {
                this.notifOpen = !this.notifOpen;
                if (this.notifOpen) {
                    this.loadReadNotifs();
                    // Pastikan data permintaan sudah ter-load saat admin/jejaring buka lonceng
                    if (!this.loadedTabs.permintaan && (!Array.isArray(this.permintaanList) || this.permintaanList.length === 0)) {
                        this.lazyLoadPermintaan();
                    }
                }
            },

            getNotifications() {
                if (!this.isLoggedIn) return [];

                const role = String(this.loginData.role || '').toLowerCase();
                const nama = String(this.loginData.currentNama || '').trim().toUpperCase();
                const permLen = Array.isArray(this.permintaanList) ? this.permintaanList.length : 0;
                const invLen = Array.isArray(this.inventoriObat) ? this.inventoriObat.length : 0;
                const smLen = Array.isArray(this.stokMasukList) ? this.stokMasukList.length : 0;
                const depKey = `${role}_${nama}_${permLen}_${invLen}_${smLen}_${this._dataUpdateToken}_${this.notifVersion}`;

                if (this._notifCacheKey === depKey && Array.isArray(this._notifCacheData)) {
                    return this._notifCacheData;
                }

                const items = [];

                if (role === 'jejaring') {
                    // ==========================================
                    // NOTIFIKASI JEJARING: Permintaan selesai / ditolak
                    // ==========================================
                    const mine = (Array.isArray(this.permintaanList) ? this.permintaanList : [])
                        .filter(req => String(req['Unit/Jejaring'] || '').trim().toUpperCase() === nama)
                        .map(req => ({
                            req,
                            ts: this.parseTanggalToTimestamp(req['Tanggal'])
                        }))
                        .sort((a, b) => b.ts - a.ts);

                    mine.slice(0, 25).forEach(({ req, ts }) => {
                        const rawStatus = String(req['Status'] || '').trim();
                        const st = rawStatus.toLowerCase();
                        const reqId = String(req['ID Permintaan'] || req['ID'] || req['Tanggal'] || '');
                        const itemCount = Array.isArray(req['Detail Obat (JSON)']) ? req['Detail Obat (JSON)'].length : 0;
                        const tgl = req['Tanggal'] || '-';

                        if (st === 'selesai' || st === 'divalidasi') {
                            const id = `jej_req_${reqId}_${st}`;
                            items.push({
                                id,
                                category: 'permintaan',
                                level: 'success',
                                icon: 'fa-check-circle',
                                title: 'Permintaan Selesai Diproses',
                                message: `Permintaan tanggal ${tgl} (${itemCount} item obat) telah ${rawStatus.toLowerCase()} oleh Gudang Farmasi.`,
                                badge: rawStatus,
                                time: tgl,
                                ts,
                                read: this.isNotifRead(id),
                                targetPage: 'jejaring-permintaan',
                                meta: { reqId, status: 'selesai' }
                            });
                        } else if (st === 'ditolak') {
                            const id = `jej_req_${reqId}_ditolak`;
                            items.push({
                                id,
                                category: 'permintaan',
                                level: 'danger',
                                icon: 'fa-times-circle',
                                title: 'Permintaan Ditolak',
                                message: `Permintaan tanggal ${tgl} (${itemCount} item obat) ditolak oleh Gudang Farmasi.`,
                                badge: 'Ditolak',
                                time: tgl,
                                ts,
                                read: this.isNotifRead(id),
                                targetPage: 'jejaring-permintaan',
                                meta: { reqId, status: 'ditolak' }
                            });
                        }
                    });
                    // Tambahkan juga pengingat Obat Sudah ED & ED Terdekat (disamakan dengan Admin)
                    items.push(...this.buildEdNotifications('jejaring'));
                } else {
                    // ==========================================
                    // NOTIFIKASI ADMIN:
                    // 1) Permintaan masuk (Menunggu)
                    // 2) Obat Sudah ED (Kadaluarsa) dengan stok > 0
                    // 3) Obat ED Terdekat (<= 3 bulan) dengan stok > 0
                    // ==========================================
                    const pendingReqs = (Array.isArray(this.permintaanList) ? this.permintaanList : [])
                        .filter(req => {
                            const st = String(req['Status'] || '').trim().toLowerCase();
                            return st !== 'selesai' && st !== 'divalidasi' && st !== 'ditolak';
                        })
                        .map(req => ({ req, ts: this.parseTanggalToTimestamp(req['Tanggal']) }))
                        .sort((a, b) => b.ts - a.ts);

                    pendingReqs.forEach(({ req, ts }) => {
                        const reqId = String(req['ID Permintaan'] || req['ID'] || req['Tanggal'] || '');
                        const unit = req['Unit/Jejaring'] || 'Unit/Jejaring';
                        const itemCount = Array.isArray(req['Detail Obat (JSON)']) ? req['Detail Obat (JSON)'].length : 0;
                        const tgl = req['Tanggal'] || '-';
                        const id = `adm_req_${reqId}_menunggu`;
                        items.push({
                            id,
                            category: 'permintaan',
                            level: 'info',
                            icon: 'fa-clipboard-list',
                            title: `Permintaan Baru: ${unit}`,
                            message: `${itemCount} item obat menunggu validasi Gudang Farmasi.`,
                            badge: 'Menunggu',
                            time: tgl,
                            ts,
                            priority: 1,
                            read: this.isNotifRead(id),
                            targetPage: 'admin-permintaan',
                            meta: { reqId }
                        });
                    });

                    items.push(...this.buildEdNotifications('admin'));
                }

                this._notifCacheKey = depKey;
                this._notifCacheData = items;
                return items;
            },

            // Pengingat Obat Sudah ED & ED Terdekat (<= 3 bulan) — sumber & filter sama untuk Admin & Jejaring
            buildEdNotifications(targetRole = 'admin') {
                const isJejaring = targetRole === 'jejaring';
                const idPrefix = isJejaring ? 'jej_ed_' : 'adm_ed_';
                const targetPage = isJejaring ? 'jejaring-inventori' : 'admin-inventori';

                // Fallback ED dari stokMasukList untuk obat tanpa Rincian Stok
                const fallbackEdMap = {};
                if (Array.isArray(this.stokMasukList)) {
                    this.stokMasukList.forEach(sm => {
                        const namaObat = sm['Nama Obat'];
                        if (!namaObat || !sm['ED'] || sm['ED'] === '-') return;
                        const norm = this.formatDateForInput(sm['ED']);
                        if (!norm) return;
                        const edMs = new Date(norm).getTime();
                        if (isNaN(edMs)) return;
                        if (!fallbackEdMap[namaObat] || edMs < fallbackEdMap[namaObat].ms) {
                            fallbackEdMap[namaObat] = { ms: edMs, norm, batch: sm['No. Batch'] || '-', sumber: sm['Sumber Dana'] || '-' };
                        }
                    });
                }

                const today = new Date();
                today.setHours(0, 0, 0, 0);
                const todayMs = today.getTime();
                const nearLimit = new Date(today);
                nearLimit.setMonth(nearLimit.getMonth() + 3);
                const nearLimitMs = nearLimit.getTime();
                const MS_PER_DAY = 86400000;

                const edNotifs = [];
                (Array.isArray(this.inventoriObat) ? this.inventoriObat : []).forEach(o => {
                    const stokAPBD = parseInt(o['Stok APBD']) || 0;
                    const stokJKN = parseInt(o['Stok JKN']) || 0;
                    const totalStok = stokAPBD + stokJKN;
                    if (totalStok <= 0) return;

                    const namaObat = o['Nama Obat'] || '';
                    let nearest = null;

                    // 1. Cek Rincian Stok terlebih dahulu (pakai sisa stok batch ED terdekat, bukan stok total)
                    let rincian = [];
                    try {
                        if (o['Rincian Stok'] && typeof o['Rincian Stok'] === 'string') {
                            rincian = JSON.parse(o['Rincian Stok']);
                        } else if (Array.isArray(o['Rincian Stok'])) {
                            rincian = o['Rincian Stok'];
                        }
                    } catch (e) { rincian = []; }

                    const hasRincianArray = Array.isArray(rincian) && rincian.length > 0;
                    if (hasRincianArray) {
                        const activeBatches = [];
                        rincian.forEach(r => {
                            if (!r) return;
                            const rawEd = r.ed || r.ED || r.expired || r.expiredDate || '';
                            if (!rawEd || rawEd === '-') return;
                            const rawQty = r.jumlah ?? r.Jumlah ?? r.stok ?? r.Stok;
                            const qty = rawQty !== undefined ? (parseInt(rawQty, 10) || 0) : null;
                            if (qty !== null && qty <= 0) return; // Abaikan batch yang stoknya sudah habis
                            const norm = this.formatDateForInput(rawEd);
                            if (!norm) return;
                            const edMs = new Date(norm).getTime();
                            if (isNaN(edMs)) return;
                            const batchNo = String(r.batch || r.Batch || r.noBatch || r['No. Batch'] || '').trim();
                            const sumber = String(r.sumber || r.Sumber || r.sumberDana || '').trim().toUpperCase();
                            activeBatches.push({ ms: edMs, norm, qty, batch: batchNo, sumber });
                        });

                        if (activeBatches.length > 0) {
                            activeBatches.sort((a, b) => a.ms - b.ms);
                            const minNorm = activeBatches[0].norm;
                            const minMs = activeBatches[0].ms;
                            const sameEdBatches = activeBatches.filter(b => b.norm === minNorm);

                            let sumQty = 0;
                            let hasQty = false;
                            const batchSet = new Set();
                            const sumberSet = new Set();
                            sameEdBatches.forEach(b => {
                                if (b.qty !== null) {
                                    sumQty += b.qty;
                                    hasQty = true;
                                }
                                if (b.batch && b.batch !== '-') batchSet.add(b.batch);
                                if (b.sumber && b.sumber !== '-') sumberSet.add(b.sumber);
                            });

                            nearest = {
                                ms: minMs,
                                norm: minNorm,
                                qty: hasQty ? sumQty : null,
                                batch: Array.from(batchSet).join(', ') || '-',
                                sumber: Array.from(sumberSet).join('/') || '-',
                                isExactBatch: hasQty
                            };
                        }
                    }

                    // 2. Fallback ke stokMasukList hanya jika Rincian Stok belum ada sama sekali
                    if (!nearest && !hasRincianArray && fallbackEdMap[namaObat]) {
                        const fb = fallbackEdMap[namaObat];
                        const fbSumber = String(fb.sumber || '').trim().toUpperCase();
                        let fbQty = totalStok;
                        if (fbSumber === 'APBD') fbQty = stokAPBD;
                        else if (fbSumber === 'JKN') fbQty = stokJKN;
                        if (fbQty <= 0) return;
                        nearest = {
                            ms: fb.ms,
                            norm: fb.norm,
                            qty: fbQty,
                            batch: fb.batch || '-',
                            sumber: fb.sumber || '-',
                            isExactBatch: false
                        };
                    }

                    if (!nearest) return;

                    const displayEd = this.formatDisplayED ? this.formatDisplayED(nearest.norm) : nearest.norm;
                    const diffDays = Math.ceil((nearest.ms - todayMs) / MS_PER_DAY);
                    const satuan = o['Satuan'] || '';
                    const detailParts = [];
                    if (nearest.sumber && nearest.sumber !== '-') detailParts.push(nearest.sumber);
                    if (nearest.batch && nearest.batch !== '-') detailParts.push('Batch ' + nearest.batch);
                    const detailSuffix = detailParts.length > 0 ? ` (${detailParts.join(' • ')})` : '';
                    const qtyToDisplay = nearest.qty !== null ? nearest.qty : totalStok;
                    const stokPrefix = nearest.isExactBatch ? 'Sisa ED ini' : 'Sisa stok';

                    const stokLabel = isJejaring
                        ? `ED ${displayEd} • Pengingat cek stok obat${detailSuffix}`
                        : `ED ${displayEd} • ${stokPrefix} ${qtyToDisplay.toLocaleString('id-ID')} ${satuan}${detailSuffix}`;

                    if (nearest.ms <= todayMs) {
                        const id = `${idPrefix}${namaObat}_${nearest.norm}_expired`;
                        edNotifs.push({
                            id,
                            category: 'ed',
                            level: 'danger',
                            icon: 'fa-exclamation-triangle',
                            title: `Sudah ED: ${namaObat}`,
                            message: stokLabel,
                            badge: 'Sudah ED',
                            time: diffDays === 0 ? 'Hari ini' : `Lewat ${Math.abs(diffDays)} hr`,
                            edMs: nearest.ms,
                            priority: 2,
                            read: this.isNotifRead(id),
                            targetPage,
                            meta: { namaObat, edType: 'expired' }
                        });
                    } else if (nearest.ms <= nearLimitMs) {
                        const id = `${idPrefix}${namaObat}_${nearest.norm}_near`;
                        edNotifs.push({
                            id,
                            category: 'ed',
                            level: 'warning',
                            icon: 'fa-clock',
                            title: `ED Terdekat: ${namaObat}`,
                            message: stokLabel,
                            badge: `${diffDays} hr lagi`,
                            time: displayEd,
                            edMs: nearest.ms,
                            priority: 3,
                            read: this.isNotifRead(id),
                            targetPage,
                            meta: { namaObat, edType: 'near' }
                        });
                    }
                });

                // Urutkan obat ED dari yang paling kritis/terdekat dulu
                edNotifs.sort((a, b) => a.edMs - b.edMs);
                return edNotifs;
            },

            getFilteredNotifications() {
                const all = this.getNotifications();
                if (this.notifTab === 'semua') {
                    return all;
                }
                return all.filter(n => n.category === this.notifTab);
            },

            getNotifCounts() {
                const all = this.getNotifications();
                let unread = 0, permintaan = 0, ed = 0, expired = 0;
                all.forEach(n => {
                    if (!n.read) unread++;
                    if (n.category === 'permintaan') permintaan++;
                    if (n.category === 'ed') {
                        ed++;
                        if (n.level === 'danger') expired++;
                    }
                });
                return { total: all.length, unread, permintaan, ed, expired };
            },

            handleNotifClick(notif) {
                if (!notif) return;
                this.markNotifRead(notif.id);
                this.notifOpen = false;

                if (notif.targetPage === 'admin-permintaan') {
                    this.statusPermintaan = 'menunggu';
                    this.currentPage = 'admin-permintaan';
                } else if (notif.targetPage === 'admin-inventori') {
                    this.filterStokObat = 'tersedia';
                    this.searchObat = (notif.meta && notif.meta.namaObat) ? notif.meta.namaObat : '';
                    this.currentPage = 'admin-inventori';
                } else if (notif.targetPage === 'jejaring-inventori') {
                    this.filterStokObat = 'semua';
                    this.searchObat = (notif.meta && notif.meta.namaObat) ? notif.meta.namaObat : '';
                    this.currentPage = 'jejaring-inventori';
                } else if (notif.targetPage === 'jejaring-permintaan') {
                    this.statusPermintaan = (notif.meta && notif.meta.status) ? notif.meta.status : 'semua';
                    this.currentPage = 'jejaring-permintaan';
                } else if (notif.targetPage) {
                    this.currentPage = notif.targetPage;
                }
            },

            openAllNearEdFromNotif() {
                this.notifOpen = false;
                this.searchObat = '';
                this.filterStokObat = 'exp_3';
                this.currentPage = 'admin-inventori';
            }
        };
    }
