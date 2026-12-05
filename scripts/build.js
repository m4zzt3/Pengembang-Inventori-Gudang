const fs = require('fs');
const path = require('path');
const https = require('https');

const rootDir = path.resolve(__dirname, '..');
const srcDir = path.join(rootDir, 'src');
const publicDir = path.join(rootDir, 'public');
const distDir = path.join(rootDir, 'dist');

// Ensure dist directory exists
if (!fs.existsSync(distDir)) {
    fs.mkdirSync(distDir, { recursive: true });
}

// Helper to download a file
function downloadFile(url, dest) {
    return new Promise((resolve, reject) => {
        const file = fs.createWriteStream(dest);
        https.get(url, (response) => {
            if (response.statusCode !== 200) {
                reject(new Error(`Failed to download: status ${response.statusCode}`));
                return;
            }
            response.pipe(file);
            file.on('finish', () => {
                file.close();
                resolve();
            });
        }).on('error', (err) => {
            fs.unlink(dest, () => {});
            reject(err);
        });
    });
}

async function main() {
    console.log('Starting build process...');

    // 1. Setup App Logo & Favicon
    const localLogo192 = path.join(publicDir, 'logo-192.png');
    const localLogo512 = path.join(publicDir, 'logo-512.png');
    const localFavicon = path.join(publicDir, 'favicon.png');
    const localLogo = path.join(publicDir, 'logo.png');
    const logoUrl = 'https://cdn-icons-png.flaticon.com/512/754/754877.png';

    const logo512Path = path.join(distDir, 'logo-512.png');
    const logo192Path = path.join(distDir, 'logo-192.png');
    const faviconPath = path.join(distDir, 'favicon.png');

    try {
        // Handle logo-192.png
        if (fs.existsSync(localLogo192)) {
            console.log('Copying local logo-192.png to dist...');
            fs.copyFileSync(localLogo192, logo192Path);
        } else if (fs.existsSync(localLogo)) {
            console.log('Copying local logo.png to logo-192.png...');
            fs.copyFileSync(localLogo, logo192Path);
        }

        // Handle logo-512.png
        if (fs.existsSync(localLogo512)) {
            console.log('Copying local logo-512.png to dist...');
            fs.copyFileSync(localLogo512, logo512Path);
        } else if (fs.existsSync(localLogo)) {
            console.log('Copying local logo.png to logo-512.png...');
            fs.copyFileSync(localLogo, logo512Path);
        }

        // Handle favicon.png
        if (fs.existsSync(localFavicon)) {
            console.log('Copying local favicon.png to dist...');
            fs.copyFileSync(localFavicon, faviconPath);
        } else if (fs.existsSync(localLogo)) {
            console.log('Copying local logo.png to favicon.png...');
            fs.copyFileSync(localLogo, faviconPath);
        }

        // If files are missing, run fallback download
        if (!fs.existsSync(logo192Path) || !fs.existsSync(logo512Path)) {
            console.log('PWA icons missing. Downloading from fallback URL...');
            await downloadFile(logoUrl, logo512Path);
            fs.copyFileSync(logo512Path, logo192Path);
        }
        if (!fs.existsSync(faviconPath)) {
            fs.copyFileSync(logo192Path, faviconPath);
        }

        console.log('PWA icons and favicon setup completed successfully.');
    } catch (err) {
        console.error('Failed to set up PWA icons and favicon:', err.message);
    }

    // 2. Copy manifest.json and sw.js to dist
    const manifestSrc = path.join(publicDir, 'manifest.json');
    const manifestDest = path.join(distDir, 'manifest.json');
    if (fs.existsSync(manifestSrc)) {
        fs.copyFileSync(manifestSrc, manifestDest);
        console.log('Copied manifest.json to dist');
    }

    const swSrc = path.join(publicDir, 'sw.js');
    const swDest = path.join(distDir, 'sw.js');
    if (fs.existsSync(swSrc)) {
        fs.copyFileSync(swSrc, swDest);
        console.log('Copied sw.js to dist');
    }

    // Helper: resolve <?= include('...') ?> and <?!= include('...') ?> recursively
    function resolveIncludePath(target) {
        const hasExt = path.extname(target) !== '';
        const candidates = [
            path.join(srcDir, hasExt ? target : `${target}.html`),
            path.join(srcDir, target),
            path.join(rootDir, hasExt ? target : `${target}.html`),
            path.join(rootDir, target)
        ];
        for (const candidate of candidates) {
            if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
                return candidate;
            }
        }
        throw new Error(`Included file not found: "${target}"`);
    }

    function resolveIncludes(content, stack = []) {
        return content.replace(/<\?(!?)=\s*include\(['"]([^'"]+)['"]\);?\s*\?>/g, (_match, _raw, target) => {
            const resolvedPath = resolveIncludePath(target);
            if (stack.includes(resolvedPath)) {
                throw new Error(`Circular include detected: ${[...stack, resolvedPath].join(' -> ')}`);
            }
            const includedContent = fs.readFileSync(resolvedPath, 'utf8');
            return resolveIncludes(includedContent, [...stack, resolvedPath]);
        });
    }

    // Remove stale compiled HTML files from dist before writing fresh outputs
    fs.readdirSync(distDir).forEach(existing => {
        if (existing.endsWith('.html')) {
            fs.unlinkSync(path.join(distDir, existing));
        }
    });

    // Find all HTML entry files in src/ to compile (exclude Stylesheet.html and JavaScript.html)
    const files = fs.readdirSync(srcDir);
    files.forEach(file => {
        if (file.endsWith('.html') && file !== 'Stylesheet.html' && file !== 'JavaScript.html') {
            const filePath = path.join(srcDir, file);
            let content = fs.readFileSync(filePath, 'utf8');

            console.log(`Compiling: ${file}...`);

            // Resolve all include directives recursively (Stylesheet, JavaScript, src/* partials)
            content = resolveIncludes(content, [filePath]);

            // Replace serverData injection if present (supports both <?= and <?!=)
            content = content.replace(/<\?(!?)=\s*serverData\s*\?>/g, () => '{}');

            // Output filename (lowercase, spaces to hyphens)
            let outName = file.toLowerCase();
            if (outName === 'index.html') {
                outName = 'index.html';
            } else {
                outName = outName.replace(/\s+/g, '-');
            }

            const outPath = path.join(distDir, outName);
            fs.writeFileSync(outPath, content, 'utf8');
            console.log(`Saved compiled file to: dist/${outName}`);
        }
    });

    console.log('Build completed successfully!');
}

main().catch(err => {
    console.error('Build crashed:', err);
    process.exit(1);
});
