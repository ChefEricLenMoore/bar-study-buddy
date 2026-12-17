"""Eric 2026-12-17: make the Health Monitor terms as complete as possible (no outside-adviser direction)."""
import sys
S1 = ("food or exercise.</p>", "food or exercise. It is not a medical device and has not been checked or approved by any health authority, such as the FDA in the US or the MHRA in the UK. Using it does not make the makers of the app your doctor or health care provider. If you use a glucose sensor, meter or blood pressure cuff, keep using its own app and alarms the way its maker tells you.</p>")
S2 = ("(112 in most other countries).</p>", "(112 in most other countries). Reminders for medicines, meals or appointments can also be late or missed, so do not rely on the app alone for anything important.</p>")
S3a = ("who uses your devices.</p>", "who uses your devices. The makers of the app do not get, see or sell what you enter, except anything you choose to send us yourself.</p>")
S3b = ("your computer and your devices.</p>", "your computer and your devices. The makers of the app do not get, see or sell what you enter, except anything you choose to send us yourself.</p>")
END = ("law of the place where you live.</p>", "law of the place where you live.</p>\n<h3>9. Who can use it</h3><p>The app is for adults (18 or older) keeping track of their own health, or for someone helping them with their permission. Anyone younger should use it only with a parent or guardian.</p>\n<h3>10. The rest of these terms</h3><p>If any part of these terms cannot be used, the rest still applies. These terms are the whole agreement between you and us about the app.</p>")
def patch(path, n, old_v, new_v):
    t = open(path, encoding='utf-8').read()
    for a, b in (S1, S2, END):
        assert t.count(a) == n, (path, a, t.count(a)); t = t.replace(a, b)
    a, b = S3a if t.count(S3a[0]) == n else S3b
    assert t.count(a) == n, (path, a); t = t.replace(a, b)
    assert t.count(old_v) == 1, (path, old_v, t.count(old_v)); t = t.replace(old_v, new_v)
    open(path, 'w', encoding='utf-8', newline='').write(t); print('patched', path)
if __name__ == '__main__':
    patch(sys.argv[1], int(sys.argv[2]), sys.argv[3], sys.argv[4])
