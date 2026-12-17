"""One-time patch (2026-12-17, Eric): every box rolls up and down (remembered; the way it is left is how it opens next
time), and in the Health Monitor each box and its side menu item can have its own colour, with ↺ Back to default on every
colour. Imports Greg's tools/patch_fold.py and tools/patch_box_colours.py (clone at /home/user/gregs-study-buddy).
Run after patch_standard_start/more and patch_version_1_11, then python3 -I src/health/build.py and tools/make_demo.py."""
import importlib.util
def load(n):
    sp = importlib.util.spec_from_file_location(n, '/home/user/gregs-study-buddy/tools/' + n + '.py'); m = importlib.util.module_from_spec(sp); sp.loader.exec_module(m); return m
F, B = load('patch_fold'), load('patch_box_colours')
for p in ('src/template.html', 'index.html'):
    t = open(p, encoding='utf-8', newline='').read(); t = F.patch(t, 'psb_', hooks=False); open(p, 'w', encoding='utf-8', newline='').write(t)
p = 'src/health/template.html'; t = open(p, encoding='utf-8').read(); t = B.patch(F.patch(t, 'hm_')); open(p, 'w', encoding='utf-8').write(t)
print('patched')
