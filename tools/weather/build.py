"""🌤 Builds the weather screen (Eric 2026-12-22): one page of its own, the same in every Study Buddy and Health Monitor.

    python3 -I tools/weather/build.py FOLDER --key gsb_weather --from gsb_speech --back ../ --app "Study Buddy"

FOLDER gets index.html, manifest.webmanifest and two icons. Nothing else is needed: the page holds all its code.
  --key   the browser's name for this page's choices (start it with the app's own prefix, so its backup and Erase everything include it)
  --from  where that app keeps Speech and alerts: the town saved there is used until another one is picked (comma between several)
  --back  the way back to the app        --app  what that app is called on the link
"""
import argparse, json, os, shutil

HERE = os.path.dirname(os.path.abspath(__file__))
def rd(*p): return open(os.path.join(HERE, *p), encoding='utf-8').read()

def build(out, key, src, back, app):
    page = rd('page.html')
    parts = {'/*__CSS__*/': rd('weather.css'), '/*__SPEECH__*/': rd('..', 'speech', 'speech.js'), '/*__FORECAST__*/': rd('forecast.js'), '/*__JS__*/': rd('weather.js'),
             '/*__KEY__*/': key, '/*__FROM__*/': ', '.join(json.dumps(x) for x in src), '/*__BACK__*/': back, '/*__APP__*/': app}
    for mark, text in parts.items():
        assert page.count(mark) == 1, mark
        assert '</script' not in text.lower(), mark
        page = page.replace(mark, text.rstrip('\n'))
    os.makedirs(out, exist_ok=True)
    with open(os.path.join(out, 'index.html'), 'w', encoding='utf-8', newline='\n') as f: f.write(page)
    icons = [{'src': f'icon-{n}.png', 'sizes': f'{n}x{n}', 'type': 'image/png', 'purpose': 'any maskable'} for n in (192, 512)]
    with open(os.path.join(out, 'manifest.webmanifest'), 'w', encoding='utf-8', newline='\n') as f:
        json.dump({'id': './', 'name': 'Weather', 'short_name': 'Weather', 'description': 'Say a word and hear the weather.', 'start_url': './index.html?icon=1', 'scope': './', 'display': 'standalone',
                   'background_color': '#e9eff2', 'theme_color': '#1f5f7a', 'icons': icons}, f, indent=2); f.write('\n')
    for n in (192, 512): shutil.copyfile(os.path.join(HERE, f'icon-{n}.png'), os.path.join(out, f'icon-{n}.png'))

if __name__ == '__main__':
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('folder'); a.add_argument('--key', required=True); a.add_argument('--from', dest='src', default=''); a.add_argument('--back', default='../'); a.add_argument('--app', default='Study Buddy')
    o = a.parse_args(); build(o.folder, o.key, [x for x in o.src.split(',') if x], o.back, o.app); print('weather screen in', o.folder)
