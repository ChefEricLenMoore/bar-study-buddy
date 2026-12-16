"""One-time patch (1.9.2, Eric 2026-12-16): Setup > Set up my Claude, same as Greg's and Jason's Study Buddy 1.3.1.
Suggested rules for the person's own Claude app (editable, kept on this device), one-tap Copy, and three steps that
say to ADD the rules after anything already in Claude's Instructions box, never replace it (Eric's rule).
Applied to src/template.html, index.html and demo/index.html."""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def rep(t, a, b):
    assert t.count(a) == 1, (a[:70], t.count(a)); return t.replace(a, b)
CARD = """    <div class="card stack" id="clCard">
      <h2>🤝 Set up my Claude</h2>
      <p class="small muted" id="clStepNo">Step 1 of 3</p>
      <div class="stack" id="clStep1">
        <p>These are <b>suggested</b> rules for your Claude app: how to talk with you, and how to help with Study Buddy. You can change them in the box before you copy them.</p>
        <textarea id="clRules" rows="11" aria-label="Rules for Claude"></textarea>
        <div class="row"><button class="primary" id="clCopy">📋 Copy my rules</button><button id="clReset">↺ Put back the suggested rules</button></div>
        <span class="msg" id="clMsg"></span>
        <div class="row"><button class="primary" id="clNext1">Next ›</button></div>
      </div>
      <div class="stack hidden" id="clStep2">
        <p><b>1.</b> Open your Claude app (or tap the button below to open Claude in your browser).</p>
        <div class="row"><a class="btn primary" href="https://claude.ai/settings" target="_blank" rel="noopener">Open Claude settings</a></div>
        <p><b>2.</b> In Claude, tap your <b>name or initials</b>, then tap <b>Settings</b>.</p>
        <p><b>3.</b> Find the box called <b>Instructions</b>. (Some versions call it <b>personal preferences</b>.)</p>
        <div class="row"><button id="clBack2">‹ Back</button><button class="primary" id="clNext2">Next ›</button></div>
      </div>
      <div class="stack hidden" id="clStep3">
        <p class="draft"><b>Keep what's already there.</b> If the box already has words in it, don't delete them. Your new rules go after them.</p>
        <p><b>1.</b> Tap at the <b>very end</b> of anything already in the box, and start a new line.</p>
        <p><b>2.</b> Press and hold, then tap <b>Paste</b>.</p>
        <p><b>3.</b> Tap <b>Save</b>.</p>
        <div class="row"><button id="clBack3">‹ Back</button><button class="primary" id="clDone">✓ I did it</button></div>
        <span class="msg" id="clDoneMsg"></span>
      </div>
    </div>
    <div class="card stack">
      <h2>Back up and restore</h2>"""
JS = r"""// Set up my Claude (1.9.2)
const CL_RULES = `Here is how I'd like you to work with me:
- Keep answers short and plain. Give the answer, then stop.
- Give steps one at a time, numbered, naming the exact screen and button. Wait for me before the next step.
- If I'm learning something new, go slow. If I already know it, just make the point.
- If my voice typing looks garbled, guess what I meant and check with one short question.
- Ask me before anything is sent, posted or deleted, with a simple Yes or No.
- Notice how I sound and act to match:
  - Joking or sarcastic: play along, don't take it literally.
  - Frustrated: skip the explaining and go straight to the fix.
  - Excited: share it, then keep going.
  - Serious: be careful and exact.
  - Confused: explain again, more simply.
  - Thinking out loud: listen, don't act on it yet.
  - Urgent: handle that first.
  - "Wait" or "hold on": stop and let me finish.
- I use an app called Study Buddy for studying, flashcards and health notes. When I ask you to make something for it, write it as plain text I can copy and paste into the app.`;
const CL_KEY = 'sb_claudeRules';
function clMsg(id, t){ const e = $(id); e.textContent = t; clearTimeout(e._t); e._t = setTimeout(() => { e.textContent = ''; }, 4000); }
function clShow(n){ [1,2,3].forEach(i => $('clStep' + i).classList.toggle('hidden', i !== n)); $('clStepNo').textContent = 'Step ' + n + ' of 3'; }
$('clRules').value = localStorage.getItem(CL_KEY) || CL_RULES;
$('clRules').oninput = () => { localStorage.setItem(CL_KEY, $('clRules').value); };
$('clReset').onclick = () => { $('clRules').value = CL_RULES; localStorage.removeItem(CL_KEY); clMsg('clMsg', 'The suggested rules are back.'); };
$('clCopy').onclick = async () => { const ok = await copyText($('clRules').value.trim()); clMsg('clMsg', ok ? '✓ Copied. Tap Next.' : 'Could not copy. Press and hold in the box, Select all, then Copy.'); };
$('clNext1').onclick = () => clShow(2); $('clNext2').onclick = () => clShow(3);
$('clBack2').onclick = () => clShow(1); $('clBack3').onclick = () => clShow(2);
$('clDone').onclick = () => { $('clDoneMsg').textContent = '✓ Done. From now on, every new Claude chat follows your rules.'; };
$('copyPrompt').onclick ="""
for f in ('src/template.html', 'index.html', 'demo/index.html'):
    p = os.path.join(ROOT, f); t = open(p, encoding='utf-8').read()
    if 'id="clCard"' in t: print(f, 'already patched'); continue
    t = rep(t, """    <div class="card stack">
      <h2>Back up and restore</h2>""", CARD)
    t = rep(t, "$('copyPrompt').onclick =", JS)
    t = rep(t, "APP_VERSION = '1.9.1'", "APP_VERSION = '1.9.2'")
    open(p, 'w', encoding='utf-8').write(t); print(f, 'patched')
