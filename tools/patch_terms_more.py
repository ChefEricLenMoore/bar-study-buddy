"""One-time patch (Eric 2026-12-17): fuller Health Monitor terms on the study page, same wording as Greg's 1.6.2 and
Eric's Health Monitor: not a medical device / no doctor relationship, reminders can be missed, the makers never get
what you enter, 9. who can use it, 10. the rest still applies. TERMS_V goes to 2026-12-17, so Paulina agrees once more.
Applied to src/template.html and index.html (demo is rebuilt by tools/make_demo.py). The Health Monitor page gets the
same text from Greg's template via tools/port_from_greg.py."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from terms_more_lib import patch
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for name in ('src/template.html', 'index.html'):
    patch(os.path.join(ROOT, name), 2, "const TERMS_V = '2026-12-16'", "const TERMS_V = '2026-12-17'")
# Also done by hand with this patch (sed, both files): the "Before you start" line now says
# "not medical advice, not a medical device and not for emergencies".
