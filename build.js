const fs = require('fs');
const path = require('path');

const srcDir = __dirname;
const distDir = path.join(__dirname, 'dist');

// Ensure dist directory exists
if (!fs.existsSync(distDir)) {
    fs.mkdirSync(distDir, { recursive: true });
}

console.log('Starting build process...');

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

        // 1. Replace Stylesheet include directive (supports both <?= and <?!=)
        content = content.replace(/<\?(!?)=\s*include\(['"]Stylesheet['"]\);?\s*\?>/g, stylesheetContent);

        // 2. Replace JavaScript include directive (supports both <?= and <?!=)
        content = content.replace(/<\?(!?)=\s*include\(['"]JavaScript['"]\);?\s*\?>/g, javascriptContent);

        // 3. Replace serverData injection if present (supports both <?= and <?!=)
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
