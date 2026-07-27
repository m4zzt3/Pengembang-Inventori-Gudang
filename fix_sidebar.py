import re

with open("Index.html", "r") as f:
    content = f.read()

# Fix sidebar scrolling using absolute inset-0 trick
old_sidebar_scroll = '<div class="flex-1 min-h-0 overflow-y-auto py-4 pb-6 md:pb-4">'
new_sidebar_scroll = '<div class="flex-1 relative">\n            <div class="absolute inset-0 overflow-y-auto py-4 pb-6 md:pb-4">'

content = content.replace(old_sidebar_scroll, new_sidebar_scroll)

# Now we need to close the extra div for the scrollable area.
# The scrollable area ends right before: <div class="p-4 pt-4 pb-8 md:pb-4 border-t shrink-0"
old_footer = '<div class="p-4 pt-4 pb-8 md:pb-4 border-t shrink-0"'
new_footer = '        </div>\n        ' + old_footer

content = content.replace(old_footer, new_footer)

# Fix the page padding issue (remove p-6 from the wrapper)
old_page_wrapper = '<div class="flex-1 overflow-y-auto p-6">'
new_page_wrapper = '<div class="flex-1 overflow-y-auto relative">'

content = content.replace(old_page_wrapper, new_page_wrapper)

with open("Index.html", "w") as f:
    f.write(content)
