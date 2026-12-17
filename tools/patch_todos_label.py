"""One-time patch (2026-12-17, Eric): the button reads "📷 Add to-do's from photos" in every copy (Health › My projects)."""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for f in ('src/health/template.html', 'health/index.html', 'demo/health/index.html'):
    p = os.path.join(ROOT, f)
    if not os.path.exists(p): continue
    s = open(p, encoding='utf-8', newline='').read(); n = s.count('Add to-dos from photos')
    if n: open(p, 'w', encoding='utf-8', newline='').write(s.replace('Add to-dos from photos', "Add to-do's from photos")); print(f, n)
