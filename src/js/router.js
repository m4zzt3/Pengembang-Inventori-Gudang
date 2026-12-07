    // =========================================================
    // Client-Side SPA Router (History API: /dashboard, /inventori, /admin/*, /jejaring/*)
    // =========================================================
    const PAGE_ROUTES = {
        'login': { path: '/login', title: 'Masuk' },
        'dashboard': { path: '/dashboard', title: 'Dashboard' },
        'public-inventori': { path: '/inventori', title: 'Katalog Gudang' },
        'public-sbbk': { path: '/sbbk', title: 'SBBK Publik' },

        'jejaring-dashboard': { path: '/jejaring/dashboard', title: 'Dashboard Jejaring', role: 'jejaring' },
        'jejaring-inventori': { path: '/jejaring/inventori', title: 'Inventori Jejaring', role: 'jejaring' },
        'jejaring-sbbk': { path: '/jejaring/sbbk', title: 'Stok Masuk Jejaring', role: 'jejaring' },
        'jejaring-permintaan': { path: '/jejaring/permintaan', title: 'Permintaan Jejaring', role: 'jejaring' },
        'stok-opname': { path: '/jejaring/stok-opname', title: 'Stok Opname Jejaring', role: 'jejaring' },

        'admin-permintaan': { path: '/admin/permintaan', title: 'Daftar Permintaan', role: 'admin' },
        'admin-inventori': { path: '/admin/inventori', title: 'Inventori Obat', role: 'admin' },
        'admin-stok-masuk': { path: '/admin/stok-masuk', title: 'Stok Masuk', role: 'admin' },
        'admin-stok-keluar': { path: '/admin/stok-keluar', title: 'Stok Keluar', role: 'admin' },
        'admin-obat-ed': { path: '/admin/obat-ed', title: 'Catatan Obat ED', role: 'admin' },
        'admin-analisa-stok': { path: '/admin/analisa-stok', title: 'Analisa Stok', role: 'admin' },
        'admin-laporan-penerimaan': { path: '/admin/laporan-penerimaan', title: 'Laporan Penerimaan', role: 'admin' },
        'admin-menus': { path: '/admin/menus', title: 'Pengaturan Menu', role: 'admin' },
        'admin-pengaturan-cetak': { path: '/admin/pengaturan-cetak', title: 'Pengaturan Cetak', role: 'admin' },
        'admin-users': { path: '/admin/users', title: 'Manajemen User', role: 'admin' },
        'admin-jejaring': { path: '/admin/jejaring', title: 'Manajemen Jejaring', role: 'admin' },
        'admin-laporan-jejaring': { path: '/admin/laporan-jejaring', title: 'Laporan Stok Jejaring', role: 'admin' },
        'admin-pemantauan-opname': { path: '/admin/pemantauan-opname', title: 'Pantau Opname Jejaring', role: 'admin' }
    };

    const PATH_TO_PAGE = Object.entries(PAGE_ROUTES).reduce((acc, [page, cfg]) => {
        acc[cfg.path] = page;
        return acc;
    }, {});

    function normalizePathname(rawPath) {
        if (!rawPath || rawPath === '/' || rawPath === '/index.html') return '/';
        const cleaned = rawPath.replace(/\/+$/, '');
        return cleaned || '/';
    }

    function getPathForPage(page) {
        if (!page) return '/dashboard';
        if (page.startsWith('custom-')) {
            return '/menu/' + encodeURIComponent(page.slice('custom-'.length));
        }
        return (PAGE_ROUTES[page] && PAGE_ROUTES[page].path) || '/dashboard';
    }

    function getPageFromPathname(rawPath) {
        const clean = normalizePathname(rawPath);
        if (clean === '/') return null;
        if (PATH_TO_PAGE[clean]) return PATH_TO_PAGE[clean];
        if (clean.startsWith('/menu/')) {
            const id = decodeURIComponent(clean.slice('/menu/'.length));
            if (id) return 'custom-' + id;
        }
        return null;
    }

    function getTitleForPage(page, activeCustomMenu) {
        const base = 'Gudang Farmasi PKM Sekar';
        if (page && page.startsWith('custom-') && activeCustomMenu && activeCustomMenu.nama) {
            return `${activeCustomMenu.nama} — ${base}`;
        }
        const cfg = PAGE_ROUTES[page];
        return cfg ? `${cfg.title} — ${base}` : base;
    }
