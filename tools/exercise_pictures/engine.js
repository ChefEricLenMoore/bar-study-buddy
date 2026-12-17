// Exercise pictures (Eric 2026-12-17): a moving drawing of each move, taken from Eric's own Health Monitor
// (client/src/chairRoutine.jsx, the same figure and the same poses). Plain JS so it works in every copy.
// A pose sets joint angles in degrees and the drawing glides from one pose to the next, then loops.
//   side:  arm (0 down, 90 forward, 180 up), elbow bend, thigh = knee lift, shin (0 down, 90 out), foot (+ = heel up), lean, shrug
//   front: armL/armR (0 down, 90 out, 180 up, below 0 across the body), elbowL/elbowR, lean = side bend, turn (-1..1), tilt = head, knees = squeeze
//   stand: standing behind the chair holding it (side): rise = up on toes, legOut = side leg lift (front-ish), shift = weight shift
//   hands: close-up of one hand: open 0 = fist, 1 = spread; touch 0..4 = thumb to finger
const EXF_DEF = {arm: 20, elbow: 70, lean: 0, shrug: 0, thigh: 0, shin: 0, foot: 0, armL: 15, armR: 15, elbowL: 50, elbowR: 50, turn: 0, tilt: 0, knees: 0, rise: 0, legOut: 0, shift: 0, open: 1, touch: 0, up: 0, look: 0};
const EXF_SEG = {taichi: 1.8, stretch: 1.6, strength: 1.2, cardio: 0.7, breathe: 2.4, hands: 1.1, balance: 1.4};
const exfR = d => d * Math.PI / 180, exfEase = x => (1 - Math.cos(Math.PI * x)) / 2;
const exfL = (p, q, c = 'fig-limb') => `<line class="${c}" x1="${p[0].toFixed(1)}" y1="${p[1].toFixed(1)}" x2="${q[0].toFixed(1)}" y2="${q[1].toFixed(1)}"/>`;
const exfAdd = (p, a, l) => [p[0] + Math.sin(exfR(a)) * l, p[1] + Math.cos(exfR(a)) * l];
const exfC = (p, r, c) => `<circle class="${c}" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${r}"/>`;
function exfPose(poses, t){ const n = poses.length; if (n < 2) return {...EXF_DEF, ...poses[0]};
  const i = Math.floor(t) % n, f = exfEase(t - Math.floor(t)), a = {...EXF_DEF, ...poses[i]}, b = {...EXF_DEF, ...poses[(i + 1) % n]};
  const o = {}; for (const k in EXF_DEF) o[k] = a[k] + (b[k] - a[k]) * f; return o; }
function exfSide(p){ const hip = [85 + p.up * 30, 124 - p.up * 18], L = p.lean;
  const sh = [hip[0] + Math.sin(exfR(L)) * 50, hip[1] - Math.cos(exfR(L)) * 50 - p.shrug], head = [sh[0] + Math.sin(exfR(L)) * 15, sh[1] - Math.cos(exfR(L)) * 15 - 2];
  const el = exfAdd(sh, p.arm, 26), hand = exfAdd(el, p.arm + p.elbow, 24), lift = p.thigh + Math.max(0, p.foot) * 0.12;
  // Standing up (up 0..1): thigh turns from flat to straight down.
  const tAng = lift * (1 - p.up) + (-90) * p.up, knee = [hip[0] + Math.cos(exfR(tAng)) * 34, hip[1] - Math.sin(exfR(tAng)) * 34];
  const ank = exfAdd(knee, p.shin * (1 - p.up), 36 + p.up * 6), fa = exfR(p.foot - p.shin), toe = [ank[0] + Math.cos(fa) * 14, ank[1] + Math.sin(fa) * 14];
  return `${exfL([58, 130], [116, 130], 'fig-chair')}${exfL([60, 130], [60, 66], 'fig-chair')}${exfL([62, 130], [62, 184], 'fig-chair')}${exfL([113, 130], [113, 184], 'fig-chair')}${exfL([10, 186], [190, 186], 'fig-floor')}
    ${exfL(hip, sh, 'fig-body')}${exfC([head[0], head[1] - 8], 11, 'fig-head')}${exfL(hip, knee)}${exfL(knee, ank)}${exfL(ank, toe)}${exfL(sh, el)}${exfL(el, hand)}${exfC(hand, 3.5, 'fig-hand')}`; }
function exfFront(p){ const hc = [100, 126], sh = [hc[0] + Math.sin(exfR(p.lean)) * 52 + p.turn * 4, hc[1] - Math.cos(exfR(p.lean)) * 52];
  const half = 22 * (1 - 0.35 * Math.abs(p.turn)), ux = Math.cos(exfR(p.lean)), uy = Math.sin(exfR(p.lean));
  const shL = [sh[0] - ux * half, sh[1] - uy * half], shR = [sh[0] + ux * half, sh[1] + uy * half], neck = [sh[0] + Math.sin(exfR(p.lean)) * 6, sh[1] - Math.cos(exfR(p.lean)) * 6];
  const hd = [neck[0] + Math.sin(exfR(p.lean + p.tilt)) * 13 + p.turn * 4 + p.look * 7, neck[1] - Math.cos(exfR(p.lean + p.tilt)) * 13];
  const arm = (s, a, e, sd) => { const dir = g => [sd * Math.sin(exfR(g + sd * p.lean)), Math.cos(exfR(g + sd * p.lean))], d1 = dir(a), el = [s[0] + d1[0] * 26, s[1] + d1[1] * 26], d2 = dir(a > 90 ? a + e : a - e), h = [el[0] + d2[0] * 24, el[1] + d2[1] * 24];
    return exfL(s, el) + exfL(el, h) + exfC(h, 3.5, 'fig-hand'); };
  const leg = (x, sd) => { const kx = x + sd * (7 - p.knees * 7), k = [kx, 138], a = [x + sd * 7, 182]; return exfL([x, hc[1]], k) + exfL(k, a) + exfL(a, [a[0] + sd * 9, a[1]]); };
  return `<rect class="fig-chair-back" x="66" y="58" width="68" height="72" rx="6"/>${exfL([60, 132], [140, 132], 'fig-chair')}${exfL([64, 132], [64, 184], 'fig-chair')}${exfL([136, 132], [136, 184], 'fig-chair')}${exfL([10, 186], [190, 186], 'fig-floor')}
    ${p.knees ? `<ellipse class="fig-pillow" cx="100" cy="138" rx="${(6 - p.knees * 2).toFixed(1)}" ry="9"/>` : ''}${leg(92, -1)}${leg(108, 1)}${exfL([92, hc[1]], [108, hc[1]], 'fig-body')}${exfL(hc, sh, 'fig-body')}${exfL(shL, shR, 'fig-body')}
    ${exfC([hd[0], hd[1] - 6], 11, 'fig-head')}${arm(shL, p.armL, p.elbowL, -1)}${arm(shR, p.armR, p.elbowR, 1)}`; }
// Standing behind the chair, seen from the front: the chair back is in front of the person, hands on top of it.
function exfStand(p){ const lift = p.rise * 7, sx = p.shift * 6, hip = [100 + sx, 112 - lift], sh = [hip[0], hip[1] - 50], hd = [sh[0], sh[1] - 21];
  const shL = [sh[0] - 20, sh[1]], shR = [sh[0] + 20, sh[1]], gripL = [78, 104], gripR = [122, 104];
  const elL = [(shL[0] + gripL[0]) / 2 - 8, (shL[1] + gripL[1]) / 2], elR = [(shR[0] + gripR[0]) / 2 + 8, (shR[1] + gripR[1]) / 2];
  const footL = [92 - Math.max(0, -p.shift) * 2, 182 - (p.shift > 0.3 ? (p.shift - 0.3) * 6 : 0)], footR = [108, 182 - (p.shift < -0.3 ? (-p.shift - 0.3) * 6 : 0)];
  const legOut = p.legOut, kneeR = [108 + legOut * 14, 147 - legOut * 3], ankR = [108 + legOut * 30, footR[1] - legOut * 8 - lift];
  const kneeL = [94 + sx * 0.5, 147 - lift / 2], ankL = [footL[0], footL[1] - lift];
  return `${exfL([10, 186], [190, 186], 'fig-floor')}${exfL([92, hip[1]], kneeL)}${exfL(kneeL, ankL)}${exfL(ankL, [ankL[0] - 9, ankL[1] + lift])}
    ${exfL([108, hip[1]], kneeR)}${exfL(kneeR, ankR)}${exfL(ankR, [ankR[0] + 9, ankR[1] + (legOut ? 0 : lift)])}${exfL([92, hip[1]], [108, hip[1]], 'fig-body')}${exfL(hip, sh, 'fig-body')}${exfL(shL, shR, 'fig-body')}${exfC([hd[0], hd[1] - 4], 11, 'fig-head')}
    <rect class="fig-chair-back" x="70" y="104" width="60" height="44" rx="5"/>${exfL([70, 148], [70, 184], 'fig-chair')}${exfL([130, 148], [130, 184], 'fig-chair')}
    ${exfL(shL, elL)}${exfL(elL, gripL)}${exfL(shR, elR)}${exfL(elR, gripR)}${exfC(gripL, 3.5, 'fig-hand')}${exfC(gripR, 3.5, 'fig-hand')}`; }
// A close-up hand, palm toward you, thumb on the left. open 0 = soft fist, 1 = fingers spread. touch 1..4 = thumb meets that finger.
function exfHand(p){ const out = [`<path class="fig-palm" d="M70 182 L68 128 Q100 112 132 128 L130 182 Z"/>`];
  const bases = [[80, 124], [95, 119], [110, 120], [124, 126]], lens = [44, 50, 46, 36], spread = [-10, -3, 4, 11], tips = [];
  bases.forEach((b, i) => { const near = Math.max(0, 1 - Math.abs(p.touch - (i + 1))), c = Math.min(1, (1 - p.open) + near * 0.45), a = 180 + spread[i] * p.open;
    const L1 = lens[i] * 0.55, L2 = lens[i] * 0.45, j = exfAdd(b, a, L1 * (1 - 0.5 * c)), tip = exfAdd(j, a, L2 * (1 - 2 * c)); tips.push(tip);
    out.push(exfL(b, j, 'fig-finger') + exfL(j, tip, 'fig-finger')); });
  const tb = [74, 162]; let tip;
  if (p.touch >= 0.5) { const i = Math.min(3, Math.max(0, Math.round(p.touch) - 1)), f = Math.min(1, p.touch - Math.floor(p.touch) < 0.5 ? 1 : 1); tip = [tips[i][0] - 2, tips[i][1] + 4 * f]; }
  else tip = [tb[0] + (1 - p.open) * 30 - p.open * 16, tb[1] - 28 + (1 - p.open) * 14];
  const tj = [(tb[0] + tip[0]) / 2 - 8, (tb[1] + tip[1]) / 2 + 2];
  out.push(exfL(tb, tj, 'fig-finger') + exfL(tj, tip, 'fig-finger'));
  return out.join('') + exfL([100, 182], [100, 194], 'fig-body'); }
function exfDraw(m, t){ const p = exfPose(m.poses, t); return m.view === 'front' ? exfFront(p) : m.view === 'stand' ? exfStand(p) : m.view === 'hands' ? exfHand(p) : exfSide(p); }
// One shared animation loop for every drawing on screen. Drawings off screen, in a hidden tab or paused do not move.
const EXF = {on: new Set(), t0: performance.now(), raf: 0, paused: !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)};
const exfIO = 'IntersectionObserver' in window ? new IntersectionObserver(es => { es.forEach(e => { if (e.isIntersecting) EXF.on.add(e.target); else EXF.on.delete(e.target); }); exfRun(); }) : null;
function exfTick(now){ EXF.raf = 0; if (document.hidden || EXF.paused) return; let any = false;
  EXF.on.forEach(svg => { if (!svg.isConnected) { EXF.on.delete(svg); if (exfIO) exfIO.unobserve(svg); return; } const m = EXF_BY[svg.dataset.exfig]; if (!m) return; any = true;
    try { svg.innerHTML = exfDraw(m, (now - EXF.t0) / 1000 / (EXF_SEG[m.kind] || 1.5)); } catch { EXF.on.delete(svg); } });
  if (any) EXF.raf = requestAnimationFrame(exfTick); }
function exfRun(){ if (!EXF.raf && !EXF.paused && !document.hidden && EXF.on.size) EXF.raf = requestAnimationFrame(exfTick); }
document.addEventListener('visibilitychange', exfRun);
// HTML for one picture (still first frame; exfWire() makes the ones on screen move).
function exfSVG(id, size){ const m = EXF_BY[id]; if (!m) return ''; return `<figure class="exfig"><svg data-exfig="${id}" viewBox="0 0 200 195" role="img" aria-label="Drawing of ${m.label}" style="width:${size || 120}px">${exfDraw(m, 0)}</svg></figure>`; }
function exfWire(box){ (box || document).querySelectorAll('svg[data-exfig]').forEach(s => { if (exfIO) exfIO.observe(s); else EXF.on.add(s); }); exfRun(); }
function exfPause(v){ EXF.paused = v; if (!v) exfRun(); }

