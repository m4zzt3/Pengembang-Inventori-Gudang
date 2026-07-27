import re

with open('Index.html', 'r', encoding='utf-8') as f:
    content = f.read()

# Pattern to find page containers
# They look like: <div x-show="currentPage === 'X'" class="..."> ... </div>
# Inside, there might be a <template> or just a <div>.
# If there is a <template>, the wrapper is inside the template.
# If there is no <template>, the wrapper is directly inside the x-show div.

pages = [
    'dashboard', 'public-inventori', 'jejaring-dashboard', 'jejaring-sbbk',
    'jejaring-permintaan', 'public-sbbk', 'jejaring-inventori', 'stok-opname',
    'admin-permintaan', 'admin-inventori', 'admin-stok-masuk', 'admin-stok-keluar',
    'admin-menus', 'admin-users', 'admin-jejaring', 'admin-laporan-jejaring',
    'admin-analisa-stok'
]

# We will just replace any `<div class="max-w-4xl...">`, `<div class="max-w-6xl...">`, `<div class="max-w-7xl...">`
# with `<div class="max-w-5xl mx-auto">` (except if it has other classes, we preserve them).
# And for pages that don't have a max-w wrapper, we'll wrap their first child.

# Let's do this more safely. We'll output the first element inside each page.
for page in pages:
    print(f"--- Page: {page} ---")
    # Find the x-show div
    m = re.search(r'<div x-show="currentPage === \'' + page + r'\'"[^>]*>', content)
    if m:
        start_idx = m.end()
        # Find next 200 chars
        snippet = content[start_idx:start_idx+300]
        print(snippet.strip().split('\n')[:5])
    else:
        print("Not found")

