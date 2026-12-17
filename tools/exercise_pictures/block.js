// Exercise ideas (Eric 2026-12-16, more 2026-12-17): seated and low-mobility moves in kinds (chair Tai Chi, chair yoga,
// stretch, strength, seated cardio, balance, breathing, hands and feet). Every built-in move has a small moving picture
// on the right (tap = big, tap again = small). Chair Tai Chi is the workout everyone starts with (Eric: the free standard).
// People can make their own workouts (pick moves, order them, name them), add moves from the free online library
// (Free Exercise DB, public domain text) or write their own moves, and find videos for any move or workout.
// Saved per person in S.profile (syncs): workouts [{id, name, ids}], exOwn {id: move}. routine = the first workout (older copies read it).
const EX_KINDS = [['taichi', '☯', 'Chair Tai Chi'], ['yoga', '🪷', 'Chair yoga'], ['stretch', '🧘', 'Stretch'], ['strength', '💪', 'Strength'], ['cardio', '🎵', 'Seated cardio'], ['balance', '🤸', 'Balance (hold the chair)'], ['breathe', '🌬', 'Breathing and calm'], ['hands', '✋', 'Hands and feet']];
const EX_MORE_KINDS = [['own', '✍', 'My own moves'], ['online', '🔎', 'Free exercise library']];
const EX_LIB = [
  {id: 'tc-open', k: 'taichi', n: 'Opening: float the arms up', m: 2, s: ['Sit tall near the front of the chair, feet flat on the floor, hip-width apart.', 'Let your arms hang loosely by your sides, palms facing back.', 'Breathe in and slowly float both arms forward and up to shoulder height. Keep your wrists and elbows soft.', 'Breathe out and let your palms sink slowly back down to your lap.', 'Do it 6 times, as slowly as feels comfortable.']},
  {id: 'tc-ball', k: 'taichi', n: 'Hold the ball and turn', m: 3, s: ['Hold your hands in front of your chest as if hugging a beach ball: right hand on top, left hand underneath.', 'Slowly turn your shoulders a little to the right, carrying the ball with you. Your hips stay facing forward.', 'Come back to the middle and switch hands: left on top, right underneath.', 'Turn slowly to the left.', 'Do 6 each side.']},
  {id: 'tc-clouds', k: 'taichi', n: 'Cloud hands', m: 3, s: ['Raise your right hand to the height of your face, palm turned toward you. Your left hand rests low near your belly, palm down.', 'Turn your upper body slowly to the right. Let your eyes follow the top hand, like watching a cloud drift by.', 'As you turn back, let the hands swap places: left hand floats up, right hand drifts down.', 'Turn slowly to the left, following the left hand.', 'Do 6 each side.']},
  {id: 'tc-mane', k: 'taichi', n: 'Part the horse\'s mane (seated)', m: 3, s: ['Start with the "hold the ball" hands, right hand on top.', 'Turn a little to the left. Let the left hand sweep up and out to the left at shoulder height, palm up, while the right hand presses down beside your right hip.', 'Bring the hands back together into a ball, left hand on top now.', 'Turn a little to the right and sweep the right hand up and out.', 'Do 6 each side.']},
  {id: 'tc-push', k: 'taichi', n: 'Push the waves', m: 2, s: ['Bring both hands up in front of your chest, palms facing forward, elbows bent and low.', 'Breathe out and push both hands slowly forward, as if pushing a gentle wave away. Do not lock your elbows.', 'Breathe in and draw the hands slowly back toward your chest, as if the wave is coming back.', 'Do it 8 times.']},
  {id: 'tc-crane', k: 'taichi', n: 'White crane opens its wings', m: 2, s: ['Sit tall. Cross your wrists loosely in front of your chest.', 'Breathe in and slowly open your arms: one hand floats up beside your head, the other floats down beside your hip.', 'Breathe out and bring the wrists back together in front of your chest.', 'Next time, switch which hand goes up.', 'Do 6 each side.']},
  {id: 'tc-close', k: 'taichi', n: 'Closing: gather and rest', m: 1, s: ['Open your arms wide out to the sides, palms up, as you breathe in.', 'Breathe out and bring your hands in toward your belly, palms facing you.', 'Rest your hands on your belly, one on top of the other.', 'Take 3 slow, easy breaths before you get up.']},
  {id: 'y-mountain', k: 'yoga', n: 'Seated mountain: sit tall and breathe', m: 1, s: ['Sit near the front of the chair with your feet flat and hip-width apart.', 'Rest your hands on your thighs. Let your shoulders drop away from your ears.', 'Imagine a string gently lifting the top of your head toward the ceiling.', 'Take 5 slow breaths, sitting tall and still.']},
  {id: 'y-catcow', k: 'yoga', n: 'Seated cat and cow', m: 2, s: ['Sit tall with your hands resting on your knees.', 'Breathe in: gently lift your chest and look up a little, letting your back curve in (cow).', 'Breathe out: round your back, drop your chin toward your chest and let your shoulders come forward (cat).', 'Move slowly with your breath. Do 6 rounds.']},
  {id: 'y-sun', k: 'yoga', n: 'Chair sun salute', m: 3, s: ['Sit tall with your hands resting on your thighs.', 'Breathe in and sweep both arms out and up over your head, as far as is comfortable.', 'Breathe out and fold forward a little from the hips, letting your hands slide down your shins.', 'Breathe in and roll slowly back up to sitting, one bone at a time. Rest your hands on your thighs.', 'Do it 4 times, slowly.']},
  {id: 'y-fold', k: 'yoga', n: 'Seated forward fold', m: 2, s: ['Sit near the front of the chair with your feet a little wider than your hips.', 'Breathe in and sit tall.', 'Breathe out and slowly fold forward from the hips, letting your hands slide down toward your ankles. Only go as far as feels easy.', 'Let your head hang heavy for 3 slow breaths, then roll slowly back up.', 'Skip this one if leaning forward makes you dizzy.']},
  {id: 'y-warrior', k: 'yoga', n: 'Seated warrior arms', m: 2, s: ['Sit tall and turn your head to look over your right hand.', 'Breathe in and stretch both arms out to the sides at shoulder height, palms down.', 'Hold for 3 slow breaths, reaching gently through your fingertips.', 'Lower your arms, then do it again looking over your left hand.', 'Do 3 each side.']},
  {id: 'y-eagle', k: 'yoga', n: 'Eagle arms (shoulder hug)', m: 1, s: ['Sit tall and give yourself a big hug: right arm over left, hands on the backs of your shoulders.', 'Breathe slowly and feel the stretch across the back of your shoulders.', 'Lift your elbows a little if that feels good.', 'After 3 breaths, let go and hug the other way, left arm on top.']},
  {id: 'y-figure4', k: 'yoga', n: 'Seated hip stretch (figure 4)', m: 2, s: ['Sit near the front of the chair, both feet flat.', 'Lift your right ankle and rest it on your left knee, if you can. If not, just cross your ankles.', 'Sit tall and lean forward a little until you feel a gentle stretch in the right hip.', 'Hold for 3 slow breaths, then switch sides.']},
  {id: 'st-neck', k: 'stretch', n: 'Gentle neck turns', m: 1, s: ['Sit tall and look straight ahead.', 'Slowly turn your head to look over your right shoulder, only as far as is comfortable. Hold for 3 slow breaths.', 'Come back to the middle, then turn to the left and hold.', 'Do 3 each side. Never roll your head all the way back.']},
  {id: 'st-shoulders', k: 'stretch', n: 'Shoulder rolls', m: 1, s: ['Let your arms hang by your sides or rest on your lap.', 'Lift both shoulders up toward your ears, roll them back, then let them drop down.', 'Do 10 slow rolls backward, then 5 forward.']},
  {id: 'st-side', k: 'stretch', n: 'Side reach', m: 2, s: ['Sit tall with both feet flat on the floor.', 'Reach your right arm up and over your head toward the left, leaning gently. Hold the chair seat with your left hand if you need to.', 'Hold for 3 slow breaths, then come back up.', 'Switch sides. Do 3 each side.']},
  {id: 'st-twist', k: 'stretch', n: 'Seated twist', m: 2, s: ['Sit tall and put both hands on your knees.', 'Slowly turn your shoulders and head to the right. Keep your hips facing forward.', 'Hold for 3 breaths, then come back to the middle.', 'Turn to the left. Do 4 each side.']},
  {id: 'st-leg', k: 'stretch', n: 'Back-of-leg stretch', m: 2, s: ['Sit near the front of the chair.', 'Slide your right foot forward with the heel on the floor and toes pointing up. Keep the left foot flat.', 'With a straight back, lean forward a little from the hips until you feel a gentle stretch behind the right leg.', 'Hold for 15 seconds. Switch legs. Do 2 each side.']},
  {id: 'sg-march', k: 'strength', n: 'Seated march', m: 2, s: ['Sit tall, holding the sides of the chair if you like.', 'Lift your right knee a few inches, then put the foot down.', 'Lift your left knee, then put it down.', 'Keep marching at an easy pace for 1 minute. Swing your arms too if that feels good.']},
  {id: 'sg-knee', k: 'strength', n: 'Knee straightening', m: 2, s: ['Sit tall with both feet flat.', 'Slowly straighten your right knee until the leg is out in front of you. Hold for 3 seconds.', 'Lower the foot slowly back to the floor.', 'Do 8 with the right leg, then 8 with the left.']},
  {id: 'sg-squeeze', k: 'strength', n: 'Pillow squeeze', m: 2, s: ['Put a pillow or folded towel between your knees.', 'Squeeze your knees together gently and hold for 5 seconds. Keep breathing.', 'Relax.', 'Do it 10 times.']},
  {id: 'sg-arms', k: 'strength', n: 'Arm raises', m: 2, s: ['Hold a small water bottle or a can in each hand, or nothing at all.', 'Start with your hands by your shoulders, elbows bent.', 'Breathe out and push both hands up toward the ceiling, as far as is comfortable.', 'Lower slowly. Do 8 times.']},
  {id: 'sg-sitstand', k: 'strength', n: 'Sit to stand (only if you can stand safely)', m: 2, s: ['Use a sturdy chair with arms that will not slide. Sit near the front, feet flat and a little behind your knees.', 'Lean forward a little and push down through your feet and the chair arms to stand up.', 'Stand tall for a moment, then reach back for the arms and sit down slowly.', 'Do 5 times. Rest between each one if you need to.']},
  {id: 'c-march', k: 'cardio', n: 'Seated running', m: 2, s: ['Sit tall near the front of the chair and hold the sides if you need to.', 'Lift your knees one after the other a little faster than a march, as if jogging in place.', 'Pump your arms gently with your elbows bent.', 'Keep going for 30 seconds, rest, then do 30 seconds more.']},
  {id: 'c-punch', k: 'cardio', n: 'Punches across the body', m: 2, s: ['Make loose fists and hold them in front of your chest.', 'Punch your right arm slowly across your body toward the left, turning your upper body a little.', 'Bring it back and punch with the left arm toward the right.', 'Keep a soft bend in the elbow; do not lock it. Do 10 each arm.']},
  {id: 'c-circles', k: 'cardio', n: 'Arm circles', m: 1, s: ['Raise your arms out to the sides, about shoulder height (lower if that is more comfortable).', 'Make small, slow circles forward 10 times.', 'Then make circles backward 10 times.', 'Rest your arms whenever you need to.']},
  {id: 'c-jacks', k: 'cardio', n: 'Seated jumping jacks', m: 2, s: ['Sit tall with your feet together and your hands by your sides.', 'Sweep both arms out and up over your head while you tap your feet out to the sides.', 'Bring your arms back down and your feet back together.', 'Go at an easy pace for 30 seconds. Rest and do it again.']},
  {id: 'c-kicks', k: 'cardio', n: 'Seated kicks', m: 2, s: ['Sit tall and hold the sides of the chair.', 'Kick your right foot out in front of you, then put it down.', 'Kick with the left foot.', 'Keep a steady, easy rhythm for 30 seconds. Rest and do it again.']},
  {id: 'bl-heels', k: 'balance', n: 'Heel raises', m: 2, s: ['Stand behind a sturdy chair and hold the back of it with both hands.', 'Slowly rise up onto your toes.', 'Hold for 2 seconds, then lower your heels slowly.', 'Do 10 times. Keep holding the chair the whole time.']},
  {id: 'bl-side', k: 'balance', n: 'Side leg lift', m: 2, s: ['Stand behind a sturdy chair, holding the back of it.', 'Keep your body straight and lift your right leg a little out to the side.', 'Lower it slowly.', 'Do 8 each side.']},
  {id: 'bl-shift', k: 'balance', n: 'Weight shifts', m: 1, s: ['Stand behind a sturdy chair, holding the back of it, feet hip-width apart.', 'Slowly shift your weight onto your right foot, letting the left foot get lighter.', 'Shift back to the middle, then over to the left foot.', 'Do 10 slow shifts.']},
  {id: 'br-slow', k: 'breathe', n: 'Slow breathing: in 4, out 6', m: 2, s: ['Sit back comfortably and let your shoulders drop.', 'Breathe in through your nose while you count to 4.', 'Breathe out slowly through your mouth while you count to 6.', 'Do 6 breaths.']},
  {id: 'br-belly', k: 'breathe', n: 'Belly breathing', m: 2, s: ['Put one hand on your chest and one on your belly.', 'Breathe in slowly and let your belly push your hand out. The hand on your chest stays fairly still.', 'Breathe out and feel your belly sink back in.', 'Do 6 slow breaths.']},
  {id: 'hf-ankles', k: 'hands', n: 'Ankle pumps and circles', m: 1, s: ['Lift one foot a little off the floor, or keep the heel down.', 'Point the toes up toward you, then down away from you. Do 10.', 'Draw 5 slow circles with the foot each way.', 'Switch feet.']},
  {id: 'hf-taps', k: 'hands', n: 'Heel and toe taps', m: 1, s: ['Sit with both feet flat.', 'Lift both heels, keeping your toes down, then put them down.', 'Lift both sets of toes, keeping your heels down, then put them down.', 'Keep going for 20 taps.']},
  {id: 'hf-fists', k: 'hands', n: 'Open and close the hands', m: 1, s: ['Hold your hands out in front of you.', 'Make a gentle fist, then spread your fingers wide.', 'Do 10 times.']},
  {id: 'hf-fingers', k: 'hands', n: 'Finger-to-thumb touches', m: 1, s: ['Touch your thumb to each fingertip in turn: first finger, middle, ring, little.', 'Then go back the other way.', 'Do 5 times with each hand.']}];
// Which drawing goes with which move: [view, poses]. Poses for moves Eric's own Health Monitor already had are copied from it.
const EXF_REST = {armL: 15, armR: 15, elbowL: 50, elbowR: 50}, EXF_KNEES = {armL: 8, armR: 8, elbowL: 30, elbowR: 30};
const EXF_MOVES = {
  'tc-open': ['side', [{arm: 20, elbow: 60}, {arm: 90, elbow: 10}]],
  'tc-ball': ['front', [{turn: -0.5, armL: 45, armR: 45, elbowL: 127, elbowR: 127}, {turn: 0.5, armL: 45, armR: 45, elbowL: 127, elbowR: 127}]],
  'tc-clouds': ['front', [{turn: -0.6, armL: 100, elbowL: 125, armR: -20, elbowR: 60}, {turn: 0.6, armL: -20, elbowL: 60, armR: 100, elbowR: 125}]],
  'tc-mane': ['front', [{turn: -0.3, armL: 90, elbowL: 20, armR: 20, elbowR: 30}, {turn: 0.3, armR: 90, elbowR: 20, armL: 20, elbowL: 30}]],
  'tc-push': ['side', [{arm: 20, elbow: 130}, {arm: 88, elbow: 8, lean: 4}]],
  'tc-crane': ['front', [{armL: -30, armR: -30, elbowL: 90, elbowR: 90}, {armL: 150, elbowL: 30, armR: 20, elbowR: 20}, {armL: -30, armR: -30, elbowL: 90, elbowR: 90}, {armR: 150, elbowR: 30, armL: 20, elbowL: 20}]],
  'tc-close': ['front', [{armL: 85, armR: 85, elbowL: 10, elbowR: 10}, {armL: 25, armR: 25, elbowL: 110, elbowR: 110}]],
  'y-mountain': ['side', [{arm: 30, elbow: 40}, {arm: 30, elbow: 40, lean: -3, shrug: -2}]],
  'y-catcow': ['side', [{arm: 45, elbow: 15, lean: -8}, {arm: 50, elbow: 15, lean: 16, shrug: 4}]],
  'y-sun': ['side', [{arm: 30, elbow: 40}, {arm: 175, elbow: 5, lean: -4}, {arm: 10, elbow: 10, lean: 35}, {arm: 30, elbow: 40}]],
  'y-fold': ['side', [{arm: 30, elbow: 40}, {arm: 8, elbow: 5, lean: 42}, {arm: 8, elbow: 5, lean: 42}]],
  'y-warrior': ['front', [{...EXF_REST}, {armL: 90, armR: 90, elbowL: 0, elbowR: 0, look: 1}, {armL: 90, armR: 90, elbowL: 0, elbowR: 0, look: 1}, {...EXF_REST}, {armL: 90, armR: 90, elbowL: 0, elbowR: 0, look: -1}, {armL: 90, armR: 90, elbowL: 0, elbowR: 0, look: -1}]],
  'y-eagle': ['front', [{...EXF_REST}, {armL: -55, armR: -55, elbowL: 95, elbowR: 95}, {armL: -35, armR: -35, elbowL: 110, elbowR: 110}]],
  'y-figure4': ['side', [{arm: 30, elbow: 40}, {thigh: 22, shin: 55, arm: 40, elbow: 30}, {thigh: 22, shin: 55, arm: 40, elbow: 30, lean: 14}]],
  'st-neck': ['front', [{...EXF_REST, look: -1}, {...EXF_REST, look: -1}, {...EXF_REST}, {...EXF_REST, look: 1}, {...EXF_REST, look: 1}, {...EXF_REST}]],
  'st-shoulders': ['side', [{arm: 0, elbow: 10, shrug: 0}, {arm: 0, elbow: 10, shrug: 7}, {arm: -8, elbow: 10, shrug: 3}]],
  'st-side': ['front', [{lean: 0, armL: 15, armR: 15, elbowL: 40, elbowR: 40}, {lean: -18, armR: 160, elbowR: 25, armL: 10, elbowL: 40}, {lean: 0, armL: 15, armR: 15, elbowL: 40, elbowR: 40}, {lean: 18, armL: 160, elbowL: 25, armR: 10, elbowR: 40}]],
  'st-twist': ['front', [{...EXF_KNEES, turn: -0.7}, {...EXF_KNEES}, {...EXF_KNEES, turn: 0.7}, {...EXF_KNEES}]],
  'st-leg': ['side', [{shin: 70, foot: -25, arm: 20, elbow: 60}, {shin: 70, foot: -25, lean: 18, arm: 45, elbow: 40}]],
  'sg-march': ['side', [{thigh: 0, shin: 0, arm: 10, elbow: 80}, {thigh: 25, shin: 0, arm: 45, elbow: 80}]],
  'sg-knee': ['side', [{shin: 0}, {shin: 80}, {shin: 80}]],
  'sg-squeeze': ['front', [{...EXF_REST, knees: 0.15}, {...EXF_REST, knees: 1}, {...EXF_REST, knees: 1}]],
  'sg-arms': ['front', [{armL: 20, armR: 20, elbowL: 150, elbowR: 150}, {armL: 172, armR: 172, elbowL: 5, elbowR: 5}]],
  'sg-sitstand': ['side', [{arm: 10, elbow: 30}, {arm: 10, elbow: 30, lean: 28}, {up: 1, arm: 5, elbow: 10}, {up: 1, arm: 5, elbow: 10}, {arm: 10, elbow: 30, lean: 28}]],
  'c-march': ['side', [{thigh: 22, arm: 60, elbow: 80}, {thigh: 0, arm: -15, elbow: 80}]],
  'c-punch': ['front', [{armL: 30, elbowL: 120, armR: -75, elbowR: 5, turn: -0.3}, {armL: -75, elbowL: 5, armR: 30, elbowR: 120, turn: 0.3}]],
  'c-circles': ['front', [{armL: 80, armR: 80, elbowL: 10, elbowR: 10}, {armL: 95, armR: 95, elbowL: 20, elbowR: 20}, {armL: 85, armR: 85, elbowL: 0, elbowR: 0}]],
  'c-jacks': ['front', [{armL: 10, armR: 10, elbowL: 10, elbowR: 10}, {armL: 160, armR: 160, elbowL: 10, elbowR: 10}]],
  'c-kicks': ['side', [{shin: 0}, {shin: 75}]],
  'bl-heels': ['stand', [{rise: 0}, {rise: 1}, {rise: 1}]],
  'bl-side': ['stand', [{legOut: 0}, {legOut: 1}, {legOut: 1}]],
  'bl-shift': ['stand', [{shift: -1}, {shift: 1}]],
  'br-slow': ['side', [{arm: 20, elbow: 70}, {arm: 22, elbow: 70, lean: -2, shrug: 2}]],
  'br-belly': ['side', [{arm: 15, elbow: 100}, {arm: 15, elbow: 100, lean: -3, shrug: 1}]],
  'hf-ankles': ['side', [{shin: 40, foot: -20}, {shin: 40, foot: 20}]],
  'hf-taps': ['side', [{foot: 0}, {foot: 30}, {foot: 0}, {foot: -22}]],
  'hf-fists': ['hands', [{open: 1}, {open: 0}, {open: 0}]],
  'hf-fingers': ['hands', [{touch: 1, open: 0.8}, {touch: 2, open: 0.8}, {touch: 3, open: 0.8}, {touch: 4, open: 0.8}]]};
const EXF_BY = {}; EX_LIB.forEach(e => { const d = EXF_MOVES[e.id]; if (d) EXF_BY[e.id] = {view: d[0], poses: d[1], kind: e.k, label: e.n.replace(/[<>&"]/g, '')}; });
let exBigFrom = null;
// A move by id: built in, or one of this person's own (written by them or added from the free library).
function exMove(id){ const b = EX_LIB.find(e => e.id === id); if (b) return b; const o = (S.profile.exOwn || {})[id]; return o && typeof o === 'object' ? {id, k: o.k === 'library' ? 'library' : 'own', n: String(o.n || 'My move'), m: Math.max(1, Math.min(60, +o.m || 2)), s: Array.isArray(o.s) ? o.s.map(String) : [], c: o.c || '', q: o.q || '', l: o.l || ''} : null; }
function exSay(e){ return e.n + '. ' + e.s.join(' '); }
function exSteps(e){ return e.s.length ? `<ol class="small">${e.s.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : '<p class="small muted">No written steps.</p>'; }
const exVidUrl = q => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q);
const exVid = e => `<a class="btn" href="${esc(exVidUrl(e.n + ' ' + (e.k === 'library' ? 'exercise' : 'seated chair exercise')))}" target="_blank" rel="noopener noreferrer" aria-label="Find videos of ${esc(e.n)} (opens YouTube)">🎬 Videos</a>`;
// The small picture on the right of a row (built-in moves). Tap = big picture; tap the big one again = small.
const exThumb = e => EXF_BY[e.id] ? `<button type="button" class="exthumb" data-exbig="${e.id}" aria-label="Show a bigger picture of ${esc(e.n)}">${exfSVG(e.id, 76)}<span>🔍 Bigger</span></button>` : '';
function exBig(id, from){ const e = exMove(id); if (!e || !EXF_BY[id]) return; exBigFrom = from || null;
  $('exBigIn').innerHTML = `<p style="margin:0 0 .4rem"><b>${esc(e.n)}</b></p><button type="button" class="exthumb exthumb-big" data-exsmall aria-label="Make the picture small again">${exfSVG(id, 420)}<span>Tap the picture to make it small again</span></button>${exSteps(e)}
    <div class="row"><button type="button" data-exsay="${e.id}">🔊 Read it</button><button type="button" data-expause>${EXF.paused ? '▶ Play' : '⏸ Pause'}</button>${exVid(e)}<button type="button" class="primary" data-exsmall>Close</button></div>`;
  $('exBig').classList.remove('hidden'); exfWire($('exBigIn')); $('exBigIn').querySelector('button.primary').focus(); }
function exSmall(){ $('exBig').classList.add('hidden'); $('exBigIn').innerHTML = ''; if (exBigFrom && exBigFrom.isConnected) exBigFrom.focus(); exBigFrom = null; }
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !$('exBig').classList.contains('hidden')) exSmall(); });
// The free online library (Free Exercise DB, public domain text; its photos are not used because their rights are unclear).
// Loaded only when someone opens it, kept in memory, every try gives up after 20 seconds.
const EXDB_URLS = ['https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@v1.1.0/dist/exercises.json', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/v1.1.0/dist/exercises.json'];
let EXDB = null, exdbWait = null, exdbErr = '', exdbQ = {t: '', c: '', q: '', easy: true, n: 25};
function exdbLoad(){ if (EXDB) return Promise.resolve(EXDB); if (exdbWait) return exdbWait;
  const get = u => { const c = 'AbortController' in window ? new AbortController() : null, t = setTimeout(() => c && c.abort(), 20000);
    return fetch(u, c ? {signal: c.signal} : {}).then(r => { if (!r.ok) throw new Error('answered ' + r.status); return r.json(); }).finally(() => clearTimeout(t)); };
  exdbErr = ''; exdbWait = get(EXDB_URLS[0]).catch(() => get(EXDB_URLS[1])).then(d => { if (!Array.isArray(d)) throw new Error('not a list');
    EXDB = d.filter(x => x && x.id && x.name).map(x => ({id: 'lib:' + String(x.id).slice(0, 80), n: String(x.name).slice(0, 80), s: (Array.isArray(x.instructions) ? x.instructions : []).map(String).slice(0, 24), c: String(x.category || ''), q: String(x.equipment || 'none'), l: String(x.level || '')}));
    return EXDB; }).catch(err => { exdbErr = navigator.onLine === false ? 'No internet right now. The library needs the internet the first time you open it.' : 'The free library did not answer (' + (err.name === 'AbortError' ? 'it took too long' : err.message) + '). Try again in a little while.'; throw err; })
    .finally(() => { exdbWait = null; });
  return exdbWait; }
function exdbList(){ const {t, c, q, easy} = exdbQ, words = t.toLowerCase().split(/\s+/).filter(Boolean);
  return (EXDB || []).filter(x => (!c || x.c === c) && (!q || x.q === q) && (!easy || x.l === 'beginner') && words.every(w => x.n.toLowerCase().includes(w))); }
// Programs (Eric 2026-12-17): Chair Tai Chi is the free standard everyone gets. Its box holds the Tai Chi moves and, as
// drop-downs inside it, the other kinds (Stretch, Strength, Seated cardio, Balance, Breathing and calm, Hands and feet).
// Chair yoga is a program of its own. Workouts people build are their own boxes next to them, and can mix any kinds:
// every move carries its kind as a tag.
const EX_PROGRAMS = [{id: 'p-taichi', kind: 'taichi', icon: '☯', name: 'Chair Tai Chi', more: ['stretch', 'strength', 'cardio', 'balance', 'breathe', 'hands']}, {id: 'p-yoga', kind: 'yoga', icon: '🪷', name: 'Chair yoga', more: []}];
// My workouts: the ones the person built (or their older "My chair workout"), each its own box.
function exWs(){ const p = S.profile; if (Array.isArray(p.workouts)) return p.workouts.filter(w => w && w.id && Array.isArray(w.ids));
  return Array.isArray(p.routine) && p.routine.length ? [{id: 'w-mine', name: 'My chair workout', ids: p.routine.slice()}] : []; }
function exIds(w){ return w ? w.ids.filter(id => exMove(id)) : []; }
function exRoutine(){ return exIds(exWs()[0]); }
function exSaveWs(ws){ const p = S.profile; p.workouts = ws.map(w => ({id: w.id, name: String(w.name).slice(0, 60), ids: w.ids.slice(0, 60)}));
  const used = new Set(p.workouts.flatMap(w => w.ids)); if (p.exOwn) Object.keys(p.exOwn).forEach(k => { if (p.exOwn[k].k === 'library' && !used.has(k)) delete p.exOwn[k]; });
  p.routine = exIds(p.workouts[0]); touch(p); save(); renderHealth(); }
function exSetIds(wid, ids){ exSaveWs(exWs().map(w => ({...w, ids: w.id === wid ? ids : w.ids.slice()}))); }
const exMin = ids => ids.reduce((s, id) => s + exMove(id).m, 0);
const exKindOf = k => EX_KINDS.concat(EX_MORE_KINDS).find(x => x[0] === k) || ['', '🔎', k === 'library' ? 'Free library' : ''];
const exTag = e => { const [, ic, l] = exKindOf(e.k); return `<span class="extag">${ic} ${esc(e.k === 'own' ? 'My own' : l)}</span>`; };
// What is open stays open when the screen redraws. Chair Tai Chi starts open.
const exOpen = new Set(['p:p-taichi']); let exFly = '', exNaming = '';
const exIsOpen = k => exOpen.has(k) ? ' open' : '';
const exDoneToday = id => { const td = today(); return S.exercise.some(x => x.chair && x.wid === id && dstr(new Date(x.when)) === td); };
// "+ Add to my workout": no workout yet = start one with this move; one workout = straight in; more = a fly-out to pick.
function exAddBtn(e){ const ws = exWs(), inWs = ws.filter(w => w.ids.includes(e.id)), id = esc(e.id);
  if (!ws.length) return `<button type="button" class="primary" data-exstart="${id}" aria-label="Start my own workout with ${esc(e.n)}">+ Add to my workout</button>`;
  if (ws.length === 1) return inWs.length ? `<button type="button" data-exout="${id}" data-exw="${esc(ws[0].id)}">✓ In "${esc(ws[0].name)}" · take out</button>` : `<button type="button" class="primary" data-exto="${esc(ws[0].id)}" data-exid="${id}" aria-label="Add ${esc(e.n)} to ${esc(ws[0].name)}">+ Add to my workout</button>`;
  return `<button type="button" class="primary" data-exfly="${id}" aria-expanded="${exFly === e.id}" aria-label="Add ${esc(e.n)} to a workout">+ Add to a workout ▾</button>${inWs.length ? `<span class="small muted">✓ In ${inWs.map(w => '"' + esc(w.name) + '"').join(', ')}</span>` : ''}`; }
function exFlyOut(e){ if (exFly !== e.id) return ''; const ws = exWs();
  return `<div class="exfly" role="group" aria-label="Pick a workout for ${esc(e.n)}">${ws.map(w => w.ids.includes(e.id) ? `<button type="button" data-exout="${esc(e.id)}" data-exw="${esc(w.id)}">✓ ${esc(w.name)} · take out</button>` : `<button type="button" data-exto="${esc(w.id)}" data-exid="${esc(e.id)}">+ ${esc(w.name)}</button>`).join('')}</div>`; }
// One move as a row: name (tap for the steps), its kind as a tag, buttons, and its small picture on the right.
function exRow(e, tools, tag){ return `<div class="exrow"><div class="exmain"><details><summary><b>${esc(e.n)}</b> <span class="small muted">${e.k === 'library' ? esc([e.c, e.q, e.l].filter(Boolean).join(' · ')) || 'free library' : 'about ' + e.m + ' min'}</span>${tag ? ' ' + exTag(e) : ''}</summary>${exSteps(e)}</details>
  <span class="row"><button type="button" data-exsay="${esc(e.id)}" aria-label="Read the steps for ${esc(e.n)} out loud">🔊 Read it</button>${tools}${EXF_BY[e.id] ? '' : exVid(e)}</span>${exFlyOut(e)}</div>${exThumb(e)}</div>`; }
const exList = (ids, tag) => ids.map(id => { const e = exMove(id); return exRow(e, exAddBtn(e), tag); }).join('');
function exProgramBox(p){ const key = 'p:' + p.id, main = EX_LIB.filter(e => e.k === p.kind).map(e => e.id), done = exDoneToday(p.id);
  return `<details class="exbox" data-exbox="${key}"${exIsOpen(key)}><summary><span class="exbox-h"><b>${p.icon} ${esc(p.name)}</b><span class="small muted">${main.length} moves · about ${exMin(main)} min${p.more.length ? ' · and ' + p.more.length + ' more kinds inside' : ''}${done ? ' · ✓ done today' : ''}</span></span></summary>
    ${exList(main, false)}
    <div class="row"><button type="button" class="ok" data-exdone="${p.id}" ${done ? 'disabled' : ''}>${done ? '✓ Done today. Great job!' : '✓ I did ' + esc(p.name) + ' today'}</button><a class="btn" href="${esc(exVidUrl(p.name + ' for beginners'))}" target="_blank" rel="noopener noreferrer">🎬 Videos</a></div>
    ${p.more.map(k => { const [, ic, l] = exKindOf(k), sk = 'k:' + k, list = EX_LIB.filter(e => e.k === k);
      return `<details class="exsub" data-exbox="${sk}"${exIsOpen(sk)}><summary><b>${ic} ${esc(l)}</b> <span class="small muted">${list.length} moves</span></summary>${exOpen.has(sk) ? (k === 'balance' ? '<p class="small plannote" role="note">These are done standing. Always hold the back of a sturdy chair that will not slide, and skip them if standing is not safe for you.</p>' : '') + exList(list.map(e => e.id), false) : ''}</details>`; }).join('')}</details>`; }
function exWorkoutBox(w){ const ids = exIds(w), key = 'w:' + w.id, wid = esc(w.id), done = exDoneToday(w.id) || (w.id === 'w-mine' && S.exercise.some(x => x.chair && !x.wid && dstr(new Date(x.when)) === today()));
  return `<details class="exbox" data-exbox="${esc(key)}"${exIsOpen(key)}><summary><span class="exbox-h"><b>🏃 ${esc(w.name)}</b><span class="small muted">${ids.length} move${ids.length === 1 ? '' : 's'} · about ${exMin(ids)} min${done ? ' · ✓ done today' : ''}</span></span></summary>
    ${ids.length ? `<ol class="exmine">${ids.map((id, j) => { const e = exMove(id);
      return `<li>${exRow(e, `<button type="button" data-exup="${j}" data-exw="${wid}" ${j ? '' : 'disabled'} aria-label="Move ${esc(e.n)} up">↑</button><button type="button" data-exdown="${j}" data-exw="${wid}" ${j < ids.length - 1 ? '' : 'disabled'} aria-label="Move ${esc(e.n)} down">↓</button><button type="button" class="danger" data-exout="${esc(e.id)}" data-exw="${wid}" aria-label="Take ${esc(e.n)} out of ${esc(w.name)}">✕ Take out</button>`, true)}</li>`; }).join('')}</ol>`
      : `<p class="empty">Nothing in "${esc(w.name)}" yet. Open Chair Tai Chi, Chair yoga or any kind inside them and tap <b>+ Add</b> on the moves you like. You can mix kinds.</p>`}
    <div class="row"><button type="button" class="ok" data-exdone="${wid}" ${!ids.length || done ? 'disabled' : ''}>${done ? '✓ Done today. Great job!' : '✓ I did it today'}</button></div>
    ${exNaming === w.id ? exNameForm(w.name) : `<div class="row"><button type="button" data-exwren="${wid}">✏️ Rename</button><button type="button" class="danger" data-exwdel="${wid}">🗑 Delete</button><a class="btn" href="${esc(exVidUrl(w.name + ' chair workout'))}" target="_blank" rel="noopener noreferrer">🎬 Videos</a></div>`}</details>`; }
const exNameForm = v => `<div class="row exname"><input type="text" id="exWName" maxlength="60" value="${esc(v)}" placeholder="Name it, e.g. Morning stretch" aria-label="Workout name" style="flex:1;min-width:9rem"><button type="button" class="primary" data-exwsave>Save</button><button type="button" data-exwcancel>Cancel</button></div>`;
function renderExLibrary(){ const opts = (key, label) => { const vals = [...new Set((EXDB || []).map(x => x[key]))].filter(Boolean).sort(); return `<option value="">${label}</option>` + vals.map(v => `<option${exdbQ[key] === v ? ' selected' : ''}>${esc(v)}</option>`).join(''); };
  if (!EXDB) { if (!exdbWait && !exdbErr) exdbLoad().then(renderExercises, renderExercises);
    return `<p class="small muted" role="status">${exdbWait ? 'Loading the free exercise library…' : esc(exdbErr)}</p>${exdbErr && !exdbWait ? '<button type="button" id="exdbRetry">Try again</button>' : ''}`; }
  const all = exdbList(), shown = all.slice(0, exdbQ.n);
  return `<p class="small plannote" role="note">From the free, public <a href="https://github.com/yuhonas/free-exercise-db" target="_blank" rel="noopener noreferrer">Free Exercise DB</a> (${EXDB.length} exercises, written words only). Many are gym exercises: only add ones that are safe for you, and ask your doctor or physical therapist if you're not sure. They have no pictures: tap 🎬 Videos to see one done.</p>
    <div class="row exdbq"><input type="search" id="exdbT" placeholder="Search, e.g. stretch, band, shoulder" value="${esc(exdbQ.t)}" aria-label="Search the free exercise library"><select id="exdbC" aria-label="Kind">${opts('c', 'Any kind')}</select><select id="exdbQ" aria-label="Equipment">${opts('q', 'Any equipment')}</select>
    <label class="small"><input type="checkbox" id="exdbE" ${exdbQ.easy ? 'checked' : ''}> Beginner only</label></div>
    <p class="small muted" role="status">${all.length ? `Showing ${shown.length} of ${all.length}.` : 'Nothing matches. Try fewer words or Any kind.'}</p>
    ${shown.map(x => exRow(x, exAddBtn(x), false)).join('')}${all.length > shown.length ? '<button type="button" id="exdbMore">Show 25 more</button>' : ''}`; }
function renderExOwn(){ const own = Object.keys(S.profile.exOwn || {}).map(exMove).filter(e => e && e.k === 'own');
  return `<p class="small muted">Write down any move you like, for example one your physical therapist gave you. Then add it to any workout.</p>
    <div class="stack exownform"><input type="text" id="exOwnN" maxlength="80" placeholder="Name of the move, e.g. Wall push-ups" aria-label="Name of the move">
    <textarea id="exOwnS" rows="3" maxlength="1500" placeholder="The steps, one per line (you can leave this empty)" aria-label="The steps, one per line"></textarea>
    <div class="row"><label class="small">About <input type="number" id="exOwnM" min="1" max="60" value="2" style="width:4.5rem" inputmode="numeric"> min</label><button type="button" class="primary" id="exOwnAdd">Save my move</button></div></div>
    ${own.length ? own.map(e => exRow(e, exAddBtn(e) + `<button type="button" class="danger" data-exownx="${esc(e.id)}" aria-label="Delete ${esc(e.n)}">🗑 Delete</button>`, false)).join('') : '<p class="empty">No moves of your own yet.</p>'}`; }
// The list is the person's to control (Eric 2026-12-17): show or hide any box, put them in their own order. The free
// programs are never deleted, only hidden, and "Bring back the defaults" shows them all again. Saved in S.profile.exLayout.
let exArrange = false;
function exOrder(){ const L = S.profile.exLayout || {}, all = EX_PROGRAMS.map(p => p.id).concat(exWs().map(w => w.id)), order = (Array.isArray(L.order) ? L.order : []).filter(id => all.includes(id));
  return {order: order.concat(all.filter(id => !order.includes(id))), hidden: (Array.isArray(L.hidden) ? L.hidden : []).filter(id => all.includes(id))}; }
function exSaveLayout(L){ S.profile.exLayout = {order: L.order.slice(0, 100), hidden: L.hidden.slice(0, 100)}; touch(S.profile); save(); renderExercises(); }
function exArrangePanel(L){ const ws = exWs(), nameOf = id => { const p = EX_PROGRAMS.find(x => x.id === id); return p ? p.icon + ' ' + p.name : '🏃 ' + (ws.find(w => w.id === id) || {}).name; };
  return `<div class="exarrange"><p class="small" style="margin:0 0 .3rem"><b>My list</b>: tick what to show, use ↑ ↓ to change the order.</p>${L.order.map((id, i) => `<div class="row exarr-row"><label style="flex:1"><input type="checkbox" data-exshow="${esc(id)}" ${L.hidden.includes(id) ? '' : 'checked'}> ${esc(nameOf(id))}</label><button type="button" data-exlup="${i}" ${i ? '' : 'disabled'} aria-label="Move ${esc(nameOf(id))} up">↑</button><button type="button" data-exldown="${i}" ${i < L.order.length - 1 ? '' : 'disabled'} aria-label="Move ${esc(nameOf(id))} down">↓</button></div>`).join('')}
    <div class="row"><button type="button" data-exldefault>Bring back the defaults</button><button type="button" class="primary" data-exarrange>Done</button></div></div>`; }
function renderExercises(){ const ws = exWs(), L = exOrder(), box = id => { const p = EX_PROGRAMS.find(x => x.id === id); return p ? exProgramBox(p) : exWorkoutBox(ws.find(w => w.id === id)); };
  const shown = L.order.filter(id => !L.hidden.includes(id));
  $('exWs').innerHTML = `<div class="exboxes-bar">${exArrange ? exArrangePanel(L) : `<button type="button" data-exarrange>⚙ Arrange my list</button>${L.hidden.length ? `<span class="small muted">${L.hidden.length} hidden</span>` : ''}`}</div>` + shown.map(box).join('') +
    `<div class="exbox exbox-new">${exNaming === 'new' ? '<p class="small" style="margin:0 0 .3rem"><b>Name your new workout</b></p>' + exNameForm('') : `<button type="button" data-exwnew><b>＋ Build my own workout</b><br><span class="small muted">Name it, then add moves of any kind, in your order</span></button>`}</div>`;
  $('exKinds').innerHTML = EX_MORE_KINDS.map(([k, ic, l]) => { const key = 'k:' + k, open = exOpen.has(key), n = k === 'online' ? 'Hundreds more, needs the internet' : 'Write your own';
    return `<details class="exbox" data-exbox="${key}"${open ? ' open' : ''}><summary><span class="exbox-h"><b>${ic} ${esc(l)}</b><span class="small muted">${n}</span></span></summary>${open ? (k === 'online' ? renderExLibrary() : renderExOwn()) : ''}</details>`; }).join('');
  exfWire($('exWrap')); }
function exSaveName(){ const nm = ($('exWName').value || '').trim(); if (!nm) { $('exWName').focus(); flashMsg('chairMsg', 'Type a name first.', true); return; }
  const ws = exWs().map(x => ({...x, ids: x.ids.slice()})); if (exNaming === 'new' && ws.length >= 30) { flashMsg('chairMsg', 'You have 30 workouts, the most there is room for. Delete one you no longer use first.', true); return; }
  if (exNaming === 'new') { const id = 'w-' + uid(); ws.push({id, name: nm, ids: exNamingFirst ? [exNamingFirst] : []}); exOpen.add('w:' + id); exNaming = ''; exNamingFirst = ''; exSaveWs(ws); flashMsg('chairMsg', '✔ Made "' + nm + '". Now tap + Add on the moves you like.'); }
  else { const w = ws.find(x => x.id === exNaming); if (w) w.name = nm; exNaming = ''; exSaveWs(ws); flashMsg('chairMsg', '✔ Renamed'); } }
let exNamingFirst = '';
// Opening or closing a box is remembered (and a closed box draws nothing inside, so the screen stays light).
document.addEventListener('toggle', ev => { const d = ev.target; if (!d.dataset || !d.dataset.exbox) return; const k = d.dataset.exbox;
  if (d.open === exOpen.has(k)) return; d.open ? exOpen.add(k) : exOpen.delete(k); if (k.startsWith('k:')) renderExercises(); }, true);
document.addEventListener('click', ev => { if (ev.target.id === 'exBig') { exSmall(); return; }
  const b = ev.target.closest('[data-exsay],[data-exto],[data-exout],[data-exup],[data-exdown],[data-exbig],[data-exsmall],[data-expause],[data-exfly],[data-exwnew],[data-exwren],[data-exwdel],[data-exwsave],[data-exwcancel],[data-exdone],[data-exstart],[data-exarrange],[data-exlup],[data-exldown],[data-exldefault],[data-exownx],#exdbMore,#exdbRetry,#exOwnAdd'); if (!b) return;
  const d = b.dataset, ws = exWs(), W = id => ws.find(w => w.id === id);
  if (d.exbig) { exBig(d.exbig, b); return; }
  if (d.exsmall !== undefined) { exSmall(); return; }
  if (d.expause !== undefined) { exfPause(!EXF.paused); b.textContent = EXF.paused ? '▶ Play' : '⏸ Pause'; return; }
  if (d.exsay) { const e = exMove(d.exsay) || (EXDB || []).find(x => x.id === d.exsay); if (e && !speak(exSay(e))) flashMsg('chairMsg', 'This browser cannot read out loud.', true); return; }
  if (d.exarrange !== undefined) { exArrange = !exArrange; renderExercises(); const f = $('exWs').querySelector(exArrange ? '.exarrange input' : '[data-exarrange]'); if (f) f.focus(); return; }
  if (d.exldefault !== undefined) { exSaveLayout({order: [], hidden: []}); flashMsg('chairMsg', '✔ Everything is showing again, in the first order'); return; }
  if (d.exlup !== undefined || d.exldown !== undefined) { const L = exOrder(), i = +(d.exlup ?? d.exldown), j = d.exlup !== undefined ? i - 1 : i + 1; if (j < 0 || j >= L.order.length) return; [L.order[i], L.order[j]] = [L.order[j], L.order[i]]; exSaveLayout(L); const f = $('exWs').querySelector(`[data-exl${d.exlup !== undefined ? 'up' : 'down'}="${j}"]`); if (f && !f.disabled) f.focus(); return; }
  if (d.exfly) { exFly = exFly === d.exfly ? '' : d.exfly; renderExercises(); return; }
  if (d.exwnew !== undefined) { exNaming = 'new'; renderExercises(); $('exWName').focus(); return; }
  if (d.exwren) { exNaming = d.exwren; renderExercises(); $('exWName').focus(); return; }
  if (d.exwsave !== undefined) { exSaveName(); return; }
  if (d.exwcancel !== undefined) { exNaming = ''; exNamingFirst = ''; renderExercises(); return; }
  if (d.exwdel) { if (!b.dataset.arm) { b.dataset.arm = 1; b.textContent = 'Delete? Tap again'; setTimeout(() => { if (b.isConnected) { delete b.dataset.arm; b.textContent = '🗑 Delete'; } }, 3000); return; }
    exSaveWs(ws.filter(w => w.id !== d.exwdel)); flashMsg('chairMsg', 'Workout deleted'); return; }
  if (d.exdone) { const pr = EX_PROGRAMS.find(x => x.id === d.exdone), w = pr ? {id: pr.id, name: pr.name, ids: EX_LIB.filter(e => e.k === pr.kind).map(e => e.id)} : W(d.exdone), ids = exIds(w); if (!w || !ids.length) return;
    S.exercise.push(touch({id: uid(), when: now(), what: w.name.slice(0, 50) + ' (' + ids.length + ' exercise' + (ids.length === 1 ? '' : 's') + ')', min: exMin(ids), how: 'Easy', chair: true, wid: w.id})); save(); renderHealth(); flashMsg('chairMsg', '✔ Saved to your exercise log. Nice work!'); return; }
  if (d.exstart) { exNaming = 'new'; exNamingFirst = d.exstart; if (d.exstart.startsWith('lib:')) exKeepLib(d.exstart); renderExercises(); $('exWName').focus(); $('exWName').scrollIntoView({block: 'center'}); return; }
  if (b.id === 'exdbMore') { exdbQ.n += 25; renderExercises(); return; }
  if (b.id === 'exdbRetry') { exdbErr = ''; renderExercises(); return; }
  if (b.id === 'exOwnAdd') { const n = $('exOwnN').value.trim(); if (!n) { $('exOwnN').focus(); flashMsg('chairMsg', 'Type a name for your move first.', true); return; }
    if (Object.keys(S.profile.exOwn || {}).length >= 200) { flashMsg('chairMsg', 'There is room for 200 moves of your own. Delete one you no longer use first.', true); return; }
    const id = 'own-' + uid(); S.profile.exOwn = S.profile.exOwn || {}; S.profile.exOwn[id] = {k: 'own', n: n.slice(0, 80), m: Math.max(1, Math.min(60, +$('exOwnM').value || 2)), s: $('exOwnS').value.split(/\n+/).map(x => x.trim()).filter(Boolean).slice(0, 20)};
    touch(S.profile); save(); renderHealth(); flashMsg('chairMsg', '✔ Saved "' + n + '". Tap + Add to put it in a workout.'); return; }
  if (d.exownx) { const id = d.exownx; if (!b.dataset.arm) { b.dataset.arm = 1; b.textContent = 'Delete? Tap again'; setTimeout(() => { if (b.isConnected) { delete b.dataset.arm; b.textContent = '🗑 Delete'; } }, 3000); return; }
    delete S.profile.exOwn[id]; exSaveWs(ws.map(x => ({...x, ids: x.ids.filter(i => i !== id)}))); flashMsg('chairMsg', 'Deleted'); return; }
  if (d.exto) { const w = W(d.exto), id = d.exid; if (!w || w.ids.includes(id)) return;
    if (w.ids.length >= 60) { flashMsg('chairMsg', '"' + w.name + '" already has 60 moves, the most one workout can hold. Build another workout for more.', true); return; }
    if (id.startsWith('lib:') && !exKeepLib(id)) return;
    exFly = ''; exSetIds(w.id, [...w.ids, id]); flashMsg('chairMsg', '✔ Added to "' + w.name + '"'); return; }
  const w = W(d.exw); if (!w) return;
  if (d.exout) { exFly = ''; exSetIds(w.id, w.ids.filter(x => x !== d.exout)); flashMsg('chairMsg', 'Taken out of "' + w.name + '"'); return; }
  const ids = exIds(w), i = +(d.exup ?? d.exdown), j = d.exup !== undefined ? i - 1 : i + 1; if (j < 0 || j >= ids.length) return; [ids[i], ids[j]] = [ids[j], ids[i]]; exSetIds(w.id, ids); });
// A move from the free library is copied into the person's own list when it goes into a workout.
function exKeepLib(id){ const x = (EXDB || []).find(y => y.id === id); if (!x) return false; S.profile.exOwn = S.profile.exOwn || {}; S.profile.exOwn[id] = {k: 'library', n: x.n, m: 2, s: x.s, c: x.c, q: x.q, l: x.l}; return true; }
document.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.id === 'exWName') { ev.preventDefault(); exSaveName(); } });
document.addEventListener('change', ev => { const t = ev.target; if (!t.dataset || t.dataset.exshow === undefined) return; const L = exOrder(), id = t.dataset.exshow;
  L.hidden = t.checked ? L.hidden.filter(x => x !== id) : L.hidden.concat(id); exSaveLayout(L); const f = $('exWs').querySelector(`[data-exshow="${CSS.escape(id)}"]`); if (f) f.focus(); });
document.addEventListener('input', ev => { const t = ev.target; if (!/^exdb[TCQE]$/.test(t.id)) return;
  if (t.id === 'exdbT') exdbQ.t = t.value; if (t.id === 'exdbC') exdbQ.c = t.value; if (t.id === 'exdbQ') exdbQ.q = t.value; if (t.id === 'exdbE') exdbQ.easy = t.checked; exdbQ.n = 25;
  clearTimeout(exdbQ.tm); exdbQ.tm = setTimeout(() => { const pos = t.id === 'exdbT' ? t.selectionStart : null; renderExercises(); const n = $(t.id); if (n) { n.focus(); if (pos != null) n.setSelectionRange(pos, pos); } }, t.id === 'exdbT' ? 300 : 0); });
