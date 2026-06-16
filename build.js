const fs = require('fs');
const path = require('path');
const https = require('https');

const srcDir = __dirname;
const distDir = path.join(__dirname, 'dist');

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

    // 1. Setup App Logo
    const localLogoPath = path.join(srcDir, 'logo.png');
    const logoUrl = 'https://cdn-icons-png.flaticon.com/512/754/754877.png';
    const logo512Path = path.join(distDir, 'logo-512.png');
    const logo192Path = path.join(distDir, 'logo-192.png');

    try {
        if (fs.existsSync(localLogoPath)) {
            console.log('Found local logo.png, copying to PWA icons...');
            fs.copyFileSync(localLogoPath, logo512Path);
            fs.copyFileSync(localLogoPath, logo192Path);
            console.log('App icons saved successfully from local logo.png.');
        } else {
            console.log('Local logo.png not found. Downloading app icons from fallback URL...');
            await downloadFile(logoUrl, logo512Path);
            fs.copyFileSync(logo512Path, logo192Path);
            console.log('App icons downloaded and saved successfully.');
        }
    } catch (err) {
        console.error('Failed to set up PWA icons:', err.message);
    }

    // 2. Copy manifest.json and sw.js to dist
    const manifestSrc = path.join(srcDir, 'manifest.json');
    const manifestDest = path.join(distDir, 'manifest.json');
    if (fs.existsSync(manifestSrc)) {
        fs.copyFileSync(manifestSrc, manifestDest);
        console.log('Copied manifest.json to dist');
    }

    const swSrc = path.join(srcDir, 'sw.js');
    const swDest = path.join(distDir, 'sw.js');
    if (fs.existsSync(swSrc)) {
        fs.copyFileSync(swSrc, swDest);
        console.log('Copied sw.js to dist');
    }

    // Read Stylesheet.html and JavaScript.html
    const stylesheetPath = path.join(srcDir, 'Stylesheet.html');
    const javascriptPath = path.join(srcDir, 'JavaScript.html');

    let stylesheetContent = '';
    let javascriptContent = '';

    if (fs.existsSync(stylesheetPath)) {
        stylesheetContent = fs.readFileSync(stylesheetPath, 'utf8');
    } else {
        console.error('Warning: Stylesheet.html not found.');
    }

    if (fs.existsSync(javascriptPath)) {
        javascriptContent = fs.readFileSync(javascriptPath, 'utf8');
    } else {
        console.error('Warning: JavaScript.html not found.');
    }

    // Find all HTML files to compile (exclude Stylesheet.html and JavaScript.html)
    const files = fs.readdirSync(srcDir);
    files.forEach(file => {
        if (file.endsWith('.html') && file !== 'Stylesheet.html' && file !== 'JavaScript.html') {
            const filePath = path.join(srcDir, file);
            let content = fs.readFileSync(filePath, 'utf8');

            console.log(`Compiling: ${file}...`);

            // Replace Stylesheet include directive (supports both <?= and <?!=)
            content = content.replace(/<\?(!?)=\s*include\(['"]Stylesheet['"]\);?\s*\?>/g, stylesheetContent);

            // Replace JavaScript include directive (supports both <?= and <?!=)
            content = content.replace(/<\?(!?)=\s*include\(['"]JavaScript['"]\);?\s*\?>/g, javascriptContent);

            // Replace serverData injection if present (supports both <?= and <?!=)
            content = content.replace(/<\?(!?)=\s*serverData\s*\?>/g, '{}');

            // Output filename (lowercase, spaces to hyphens or simplifications)
            let outName = file.toLowerCase();
            if (outName === 'index.html') {
                outName = 'index.html';
            } else if (outName === 'index apotek.html') {
                outName = 'apotek.html';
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
