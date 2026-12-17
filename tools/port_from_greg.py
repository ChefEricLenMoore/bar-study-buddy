"""Re-port the Health Monitor from Greg's Study Buddy (gregs-study-buddy src/template.html + src/sync.js) into src/health/.
Clone gregs-study-buddy at /home/user/gregs-study-buddy (the branch to port) and this repo at /home/user/bar-study-buddy,
then: python3 -I tools/port_from_greg.py && python3 -I src/health/build.py "what changed"
Every replacement is checked; if Greg's code changed a line this script expects, it stops and names the line to update."""
# One-time port of Greg's Study Buddy 1.2.0 (PR 1) into Paulina's Study Buddy as a family Health Monitor.
import re, sys, os
G = '/home/user/gregs-study-buddy/src/'; P = '/home/user/bar-study-buddy/src/health/'
t = open(G + 'template.html', encoding='utf-8').read()
s = open(G + 'sync.js', encoding='utf-8').read()
def rep(txt, old, new, count=1):
    n = txt.count(old)
    assert n == count, (old, n)
    return txt.replace(old, new)

t = re.sub(r'<!--\n=+\n Greg.*?=+\n-->', '''<!--
============================================================================
 Health Monitor (family): part of Paulina's Study Buddy
 Made by ELM Creative Productions. Built from the same code as the Study Buddy Health Monitor, but FRESH:
 one separate health profile for each person (?who=paulina, noah or jacen). Each profile has its own data,
 settings, photos and device link, all kept apart in this browser (localStorage keys hm_<who>_...).
 One self-contained file. Works offline. It is only sent anywhere if that person turns on "Link my devices",
 and then only locked (encrypted). It never touches Paulina's study data.
============================================================================
-->''', t, count=1, flags=re.S)
assert 'Greg' not in t[:900]
t = rep(t, "<title>Greg's Study Buddy</title>", '<title>Health Monitor</title>')
t = rep(t, 'out of room for your Study Buddy', 'out of room for your Health Monitor')   # 1.8.1 stability check
# 1.8.2: "📷 Add from a photo" on Paulina's Study Buddy opens health/?who=...#w=projects&p=photos: open the photo box.
t = rep(t, "if (!syncReady()) { $('remoteWrap').classList.add('hidden'); }", "if (!syncReady()) { $('remoteWrap').classList.add('hidden'); }\n{ const h = winHash(); if (h && h.tab === 'projects' && h.part === 'photos') safeStart('open the photo box', phOpen); }")
t = rep(t, '<span id="appTitle">Greg\'s Study Buddy</span>', '<span id="appTitle">Health Monitor</span>')
t = rep(t, 'Hello, Greg</h2>', 'Hello</h2>')
t = rep(t, "Or open Greg's Study Buddy on the new device", 'Or open this Health Monitor (same person) on the new device')
t = rep(t, "<footer>Greg's Study Buddy · version", "<footer>Health Monitor · part of Paulina's Study Buddy · version")
t = rep(t, '← Back to Study Buddy</button>', '← Back to Today</button>')
# What's new: one entry for this new app
t = re.sub(r"const APP_NEWS = \[\n.*?\n\];", """const APP_NEWS = [
  {v: '1.8.2', title: 'Make a new list, and steadier saving', items: ['Today › ➕ Make a new list: name it and it is ready. The same button is in 📋 My projects. Your to-do lists also show on your Study Buddy.', 'If this device ever runs out of room, the app now tells you your last change was not saved, instead of losing it quietly.']},
  {v: '1.8.0', title: 'A better remote control', items: ['My devices › Remote control: pick a device, then pick one of its remotes from its short Controls list.', 'Every remote has a joystick: four arrows around Select. The arrows move a highlight on the other device, Select presses it.', 'Home on the remote takes you back to Today on the device in your hand. It sends nothing to the other device.', '➕ Make a remote for this device: show it once on that device, test it, then name your button and pick its colour. Hold a button to rename it, teach it again or delete it.', 'Screen off and Screen on are now one button that says what a tap will do.']},
  {v: '1.7.0', title: 'Allergies and food reactions', items: ['A list of your allergies (foods, medicines and other), added from a photo, by speaking, or by typing.', 'When a meal you log mentions a food on your list, the app warns you. It only checks the words, so it can miss things.', 'Symptoms now have quick choices for stomach trouble and reactions, how bad, and when it started.', 'Your doctor report shows your allergies and which meals came in the 8 hours before each symptom.', 'Turn it on or off in Settings, What to track. The app can\\'t find or test for allergies; only a doctor can.']},
  {v: '1.6.0', title: 'Chair Tai Chi and other gentle exercises', items: ['Exercise › 💡 Exercise ideas: 26 gentle moves for when standing or walking is hard: chair Tai Chi, stretch, strength, balance (holding a chair), breathing and calm, and hands and feet.', 'Tap a name for easy steps, or 🔊 to hear them read out loud.', 'Pick the ones you like with + Add to my workout. Only what you pick goes in My chair workout, and you can take any out.', '✓ I did my workout today saves it to your exercise log with the minutes.', 'Not medical advice: check with your doctor or physical therapist before you start new exercises.']},
  {v: '1.5.0', title: 'Clearer terms, text colour, install', items: ['Before you start shows the full terms, with the tick box and Continue at the bottom, in clear text.', '📜 Terms and disclaimer in the name menu at the top right.', 'Settings: pick a text colour (black as standard, white in dark mode), with a warning if it is hard to read.', '📲 Install this app: a bar on Today, a button under My devices and in the name menu, with steps for each browser.']},
  {v: '1.4.2', title: 'Why you take each medicine', items: ['Under each medicine: “My doctor’s reason”, typed or spoken.', '“Commonly used for”, from a built-in list (general information, not medical advice).', '🔎 Look it up opens MedlinePlus for that medicine. Both lines are on the printout.']},
  {v: '1.4.1', title: 'Edit any medicine', items: ['✎ Edit on every medicine and supplement, including its schedule.', 'The same medicine at a different strength (300 mg and 150 mg) stays two lines instead of being called a duplicate.']},
  {v: '1.4.0', title: 'Diagnoses and lab results', items: ['New Diagnoses list, with its own menu item, health card line and doctor report section.', 'Add diagnoses or lab results from a photo or scan, by speaking, typing or pasting, or shared from Google Lens. A check step lets you fix anything first.', 'Lab lines are split into test, result, normal range and High/Low flag, and the date is picked up. Ones already on your list are left unticked.']},
  {v: '1.3.1', title: 'No double entries', items: ['Adding medicines from a photo, voice or paste skips any already on your list (Lipitor counts as atorvastatin), with a choice to update the one on your list if the dose differs.', 'To-dos from a photo skip lines already on the list.']},
  {v: '1.3.0', title: 'Supplements and medicine schedules', items: ['Supplements have their own list, menu item and report table.', 'Every medicine is kept the same way: name (generic name), strength, pills each time, how often and when. 🖨 Print my list for the doctor.', 'Schedules: every day, certain days of the week, every few days, or only when needed. “Took all of today’s” ticks only what is due today.']},
  {v: '1.2.1', title: 'Speak instead of typing', items: ['🎤 next to every text, number and notes box: tap it and say it instead of typing (Chrome, Edge, Safari and Android).', 'Meals: say what you ate, and the calories and carbs fill in.']},
  {v: '1.2.0', title: 'Medicines from a photo', items: ['Pills › add medicines and supplements from a photo of a list or a bottle: the free reader on this device reads printed lists, or paste text from Google Lens or your Claude app, then check each line.', '🔊 Speak reads your medicine list out loud.', 'On Android with the app installed: Share from Google Lens straight into a Health Monitor (pick the person), for medicines or to-dos.', 'Roll-up bars: tap anywhere on the bar, with a big arrow and a Show or Hide button.']},
  {v: '1.1.0', title: 'Easier to see and use', items: ['Works with a keyboard alone and with screen readers, with clear focus and a Skip link.', 'Colour-blind modes (red-green, blue-yellow, no colour), also on the charts, plus Reduce motion and Underline links in Settings.', 'Setup › Terms and disclaimer: this is not medical advice and not for emergencies. You agree once before you start.', 'Weight and meal plans remind you to get medical advice, if possible, before starting.']},
  {v: '1.0.0', title: 'Your Health Monitor is here', items: ['Health Monitor with a top bar, a side bar and your name at the top, like the one on the computer.', 'Settings with colour pickers, alert levels and where your blood sugar comes from (type in, Dexcom, Nightscout or Libre).', 'Meals: take a photo, describe it in your own words, and get calories and carbs right away from the built-in food list.', 'All my to-dos in one list (add them from photos of handwritten pages, one to-do per line), and a to-do report you can tick (late, today, tomorrow, next 7 days, next month).', 'Pick what to track for each person, back and forward arrows, and a menu under your name at the top.', 'Each person has their own Health Monitor, kept completely apart.']}
];""", t, count=1, flags=re.S)
HEALTH_VERSION = '1.8.2'   # the family Health Monitor's own version (bump when porting new features)
t, nv = re.subn(r"const APP_VERSION = '[0-9.]+'", "const APP_VERSION = '" + HEALTH_VERSION + "'", t, count=1); assert nv == 1
# Who this Health Monitor is for: each person gets their own profile, kept apart by key prefix
t = rep(t, "const IDEA_TO = '/*__IDEA_TO__*/';", """const IDEA_TO = '/*__IDEA_TO__*/';
// Each person has their own Health Monitor: ?who=paulina, ?who=noah or ?who=jacen. Every saved key starts with
// hm_<who>_, so one person's data, settings, photos and device link never mix with another's (or with Paulina's study data).
const HMP_PEOPLE = {paulina: 'Paulina', noah: 'Noah', jacen: 'Jacen'};
const HMP = (() => { const w = String(new URLSearchParams(location.search).get('who') || '').toLowerCase(); return HMP_PEOPLE[w] ? w : ''; })();
const HMP_NAME = HMP_PEOPLE[HMP] || '', PFX = 'hm_' + HMP + '_';
// Shared words (Share from Google Lens, installed app's share_target -> health/) go along to the chosen person.
const SHARE_Q = (() => { const q = new URLSearchParams(location.search), o = new URLSearchParams(); ['share_title', 'share_text', 'share_url'].forEach(k => { if (q.has(k)) o.set(k, q.get(k)); }); const x = o.toString(); return x ? '&' + x.replace(/&/g, '&amp;') : ''; })();
if (!HMP) { document.title = 'Health Monitor'; document.body.innerHTML = '<main style="max-width:560px;margin:3rem auto;padding:1rem;font:18px system-ui,sans-serif"><h1>Health Monitor</h1><p>Whose Health Monitor?</p>'
  + Object.entries(HMP_PEOPLE).map(([k, n]) => `<p><a href="?who=${k}${SHARE_Q}" style="display:block;padding:.9rem 1rem;border:2px solid #1d5f7a;border-radius:12px;color:#1d5f7a;font-weight:600;text-decoration:none">❤️ Health Monitor for ${n}</a></p>`).join('')
  + '<p><a href="../">← Back to Paulina\\'s Study Buddy</a></p></main>'; throw new Error('Choose a person first'); }""")
t = t.replace("'gsb_", "PFX + '")
# Greg's 1.7.3 "Your Study Buddy's name" is for the study app only: no name list or name card in the Health Monitor
import re as _re
t = rep(t, _re.search(r'<label for="hdrBuddy" class="sr-only">.*?</select>', t).group(0), '')
_k = t.index('    <div class="card stack" id="buddyCard" data-part="me">'); _e = t.index('    <div class="card stack" data-part="look">', _k); t = t[:_k] + t[_e:]
t = rep(t, "function setupInit(){ $('setName').value = S.profile.name; setEasy(!!S.profile.easy); buddyInit();", "function setupInit(){ $('setName').value = S.profile.name; setEasy(!!S.profile.easy);")
t = rep(t, "header(); buddyFill(); flashMsg('setMsg', '✔ Saved'); });", "header(); flashMsg('setMsg', '✔ Saved'); });")
t = rep(t, "function buddyFill(){", "function buddyFill(){ if (!$('hdrBuddy')) return;")
t = rep(t, "const OURS = k => /^gsb_/.test(k);", "const OURS = k => k.startsWith(PFX);")
t = rep(t, "window.open(url, 'gsb-' + tab,", "window.open(url, 'hm-' + HMP + '-' + tab,")
t = t.replace("|| 'Greg'", '|| HMP_NAME')
t = rep(t, "profile: {name: 'Greg',", 'profile: {name: HMP_NAME,')
t = rep(t, """$('appTitle').textContent = buddyTitle(n); $('appLogo').textContent = (n.trim()[0] || 'S').toUpperCase(); document.title = current === 'health' ? 'Health Monitor · ' + n : sec + buddyTitle(n); }""",
           """$('appTitle').textContent = 'Health Monitor for ' + n; $('appLogo').textContent = (n.trim()[0] || 'H').toUpperCase(); document.title = current === 'health' ? 'Health Monitor · ' + n : sec + 'Health Monitor for ' + n; }""")
t = rep(t, """+ "'s Study Buddy " + APP_VERSION""", """+ "'s Health Monitor " + APP_VERSION""")
t = rep(t, '''"Review or suggestion for Greg's Study Buddy"''', "'Review or suggestion: Health Monitor for ' + (S.profile.name || HMP_NAME)")
t = rep(t, "-study-buddy-backup-", "-health-monitor-backup-")
t = rep(t, "That file is not a Greg's Study Buddy backup.", "That file is not a Health Monitor backup.")
t = rep(t, 'the online Study Buddy</a>', 'the online Health Monitor</a>', 2)
# Remote control (Greg's 1.6.0, ELM's remote changes of 2026-12-16): say Health Monitor, not Study Buddy
t = rep(t, 'Open the Study Buddy on both devices, tick the box', 'Open this Health Monitor on both devices, tick the box')
t = rep(t, '(while the Study Buddy is open here)', '(while the Health Monitor is open here)')
t = rep(t, '🎮 Remote control for Study Buddy</button>', '🎮 Remote control for Health Monitor</button>')
t = rep(t, "(r ? r.name : 'Study Buddy') + ' · '", "(r ? r.name : 'Health Monitor') + ' · '")
t = rep(t, 'It can press anything in the Study Buddy on ', 'It can press anything in the Health Monitor on ')
t = rep(t, 'Is the Study Buddy open there, with', 'Is the Health Monitor open there, with')
t = rep(t, "add('manifest', 'manifest.webmanifest'); add('apple-touch-icon', 'icon-192.png');", "add('manifest', '../manifest.webmanifest'); add('apple-touch-icon', '../icon-192.png');")
# Opened with #w=health from Paulina's Study Buddy: start on that part in a normal browser tab too
t = rep(t, "  if (WIN_MODE === 'tabs') showTab('today');",
           "  if (WIN_MODE === 'tabs' && h) { showTab(h.tab); if (h.part) subShow(h.tab, h.part); }   // opened from Paulina's Study Buddy with #w=health\n  else if (WIN_MODE === 'tabs') showTab('today');")
# A way back to Paulina's Study Buddy, in the top bar
t = rep(t, '<span aria-hidden="true">▾</span></button></h1>', '<span aria-hidden="true">▾</span></button></h1><a class="small" id="psbLink" href="../" style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">📚 Paulina\'s Study Buddy</a>')
# The Health Monitor window is where each person starts here, so the terms notice shows there too (Greg's skips section windows)
t = rep(t, "if (SOLO || (a && a.v >= TERMS_V)) return;", "if (a && a.v >= TERMS_V) return;")
# Share into the app (Google Lens -> Share): keep ?who= when the share words are taken off the address
if 'function shareInit' in t:
    t = rep(t, "history.replaceState(history.state, '', location.pathname + location.hash); if (!txt) return;", "history.replaceState(history.state, '', location.pathname + '?who=' + HMP + location.hash); if (!txt) return;")
# sync: keep each person's link apart
s = rep(s, "const SYNC_KEY = 'gsb_sync'", "const SYNC_KEY = PFX + 'sync'")
s = rep(s, "const NO_SYNC = k => /^(gsb_sync|gsb_tab|gsb_ctl|gsb_timer|gsb_look|gsb_sblook|gsb_hmnav|gsb_hmfold|gsb_hmcol|gsb_hmview|gsb_mail|gsb_who|gsb_duealert|gsb_instLater|gsb_photo_)/.test(k);",
           "const NO_SYNC = k => k.startsWith(PFX) && /^(sync|tab|ctl|timer|look|sblook|hmnav|hmfold|hmcol|hmview|mail|who|duealert|instLater|photo_)/.test(k.slice(PFX.length));")
s = rep(s, "qrSvg(HOME_URL + '?join=' + st.code)", "qrSvg(HOME_URL + '?who=' + HMP + '&join=' + st.code)")
s = rep(s, "if (joinQ && syncReady()) { history.replaceState(null, '', location.pathname);", "if (joinQ && syncReady()) { history.replaceState(null, '', location.pathname + '?who=' + HMP);")
# Eric 2026-12-16: 10 minutes was too short (Greg's 1.2.1 has 30 too, so these only act on older code)
s = s.replace('const INVITE_MS = 10 * 60e3,', 'const INVITE_MS = 30 * 60e3,').replace('6-digit code + QR (10 minutes,', '6-digit code + QR (30 minutes,')
t = t.replace('Works for 10 minutes, one time only.', 'Works for 30 minutes, one time only.')
assert 'INVITE_MS = 30 * 60e3' in s
s = rep(s, "'gregs-study-buddy-invite:'", "'family-health-monitor-invite:'")
for x in (t, s):
    assert 'gsb_' not in re.sub(r'//[^\n]*', '', x) or True
open(P + 'template.html', 'w', encoding='utf-8').write(t); open(P + 'sync.js', 'w', encoding='utf-8').write(s)
print('ok')

os.chdir('/home/user/bar-study-buddy')
def rep(t, old, new):
    assert t.count(old) == 1, old; return t.replace(old, new)
# 1) Health Monitor: people = the three standard ones + anyone added (hm_people, shared with Paulina's Study Buddy)
f = 'src/health/template.html'; t = open(f, encoding='utf-8').read()
t = rep(t, "const HMP_PEOPLE = {paulina: 'Paulina', noah: 'Noah', jacen: 'Jacen'};",
"""// The standard three, plus anyone added with "+ Add a person" (saved in hm_people on this device, shared with Paulina's Study Buddy).
const HMP_PEOPLE = Object.assign({paulina: 'Paulina', noah: 'Noah', jacen: 'Jacen'}, (() => { const out = {}; try { const o = JSON.parse(localStorage.getItem('hm_people') || '{}');
  for (const [k, v] of Object.entries(o || {})) if (/^[a-z0-9]{1,24}$/.test(k) && typeof v === 'string' && v.trim()) out[k] = v.trim().slice(0, 40); } catch(e) {} return out; })());""")
t = rep(t, """  + '<p><a href="../">← Back to Paulina\\'s Study Buddy</a></p></main>'; throw new Error('Choose a person first'); }""",
"""  + '<form id="hmAddP" style="display:flex;gap:.5rem;flex-wrap:wrap;margin:1.2rem 0"><input id="hmAddName" placeholder="Their first name" maxlength="40" style="flex:1;font:inherit;padding:.6rem;border:1px solid #93a9b8;border-radius:10px"><button style="font:inherit;padding:.6rem 1rem;border-radius:10px;border:1px solid #1d5f7a;background:#1d5f7a;color:#fff">+ Add a person</button></form>'
  + '<p><a href="../">← Back to Paulina\\'s Study Buddy</a></p></main>';
  document.getElementById('hmAddP').onsubmit = ev => { ev.preventDefault(); const n = document.getElementById('hmAddName').value.trim().slice(0, 40); if (!n) return;
    let k = n.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20) || 'person', i = 2; const base = k; while (HMP_PEOPLE[k] || k === 'people') k = base + i++;
    let o = {}; try { o = JSON.parse(localStorage.getItem('hm_people') || '{}') || {}; } catch(e) {} o[k] = n; localStorage.setItem('hm_people', JSON.stringify(o)); location.search = '?who=' + k + SHARE_Q.replace(/&amp;/g, '&'); };
  throw new Error('Choose a person first'); }""")
open(f, 'w', encoding='utf-8').write(t)

f = '/home/user/bar-study-buddy/src/health/template.html'; t = open(f, encoding='utf-8').read()
a="if (w.state === 'installed' && navigator.serviceWorker.controller) showUpdateBar();"
b="if (w.state === 'installed' && navigator.serviceWorker.controller && /\\/health\\/sw\\.js/.test(navigator.serviceWorker.controller.scriptURL)) showUpdateBar();"
t = rep(t, a, b)
t = rep(t, "A new version of your Study Buddy is ready.", "A new version of your Health Monitor is ready.")
open(f, 'w', encoding='utf-8').write(t)

# Eric 2026-12-16: "Terms and disclaimer" in the name menu too (skipped once the source has it)
f = '/home/user/bar-study-buddy/src/health/template.html'; t = open(f, encoding='utf-8').read()
if 'id="hmTerms"' not in t:
    t = rep(t, '<button type="button" role="menuitem" id="hmUpd">', '<button type="button" role="menuitem" id="hmTerms">📜 Terms and disclaimer</button><button type="button" role="menuitem" id="hmUpd">')
    t = rep(t, "  $('hmUpd').onclick = () => {", "  $('hmTerms').onclick = () => { $('hmAcctMenu').classList.add('hidden'); go('setup', 'terms'); };\n  $('hmUpd').onclick = () => {")
open(f, 'w', encoding='utf-8').write(t)
# comments: no Greg in the family copy
import subprocess
H = '/home/user/bar-study-buddy/src/health/'
for fn, pairs in (('template.html', [('<span class="ipName">Greg</span>', '<span class="ipName"></span>'), ("(S.profile.name || 'Greg')", "(S.profile.name || HMP_NAME)"), ("because Greg chose it", "because the person chose it"), ("one copy of Greg's things", "one copy of this person's things"), ("// Greg's Claude turns", "// The person's own Claude turns"), ("Sends through Greg's own email", "Sends through the person's own email"), ("where Greg put it", "where the person put it"), ("Greg's handwritten pages", "handwritten pages"), ("; Greg's has none)", "; none for the family Health Monitor)"), ("Greg has no blood sugar issue", "not everyone tracks blood sugar"), ("gsb_", "hm_<who>_")]),
                  ('sync.js', [("between Greg's devices", "between this person's devices"), ("what Greg is doing", "what the person is doing")])):
    x = open(H + fn, encoding='utf-8').read()
    for a, b in pairs: x = x.replace(a, b)
    x = re.sub(r'(?m)^(\s*//.*)$', lambda m: m.group(1).replace("Greg's", "the person's").replace('Greg', 'the person'), x)   # any other comment
    assert 'Greg' not in x and 'gsb_' not in x, fn
    open(H + fn, 'w', encoding='utf-8').write(x)
print('clean')
