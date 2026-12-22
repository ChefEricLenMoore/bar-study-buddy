// Not having this meal today: tick, say it, undo, the reminder itself, the meals-only switch, people kept apart.
// Use: node tools/meal_skip_test.mjs site '' gsb_state     (Paulina's: node tools/meal_skip_test.mjs . 'health/?who=paulina' hm_paulina_state)
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path';
import { execSync } from 'child_process'; let pw; const rq=createRequire(import.meta.url); try{pw=rq('playwright')}catch{pw=createRequire(execSync('npm root -g').toString().trim()+'/')('playwright')}
const [root, q, KEY, tag]=process.argv.slice(2);
const T={'.html':'text/html','.js':'text/javascript','.json':'application/json'};
const srv=http.createServer((r,a)=>{let p=decodeURIComponent(new URL(r.url,'http://x').pathname);if(p.endsWith('/'))p+='index.html';const f=path.join(root,p);if(!fs.existsSync(f)){a.writeHead(404);return a.end()}a.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream'});a.end(fs.readFileSync(f))});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));
const url=`http://127.0.0.1:${srv.address().port}/${q}`; let bad=0; const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
const b=await pw.chromium.launch();
for(const w of [1280,390]){ const c=await b.newContext({viewport:{width:w,height:900},serviceWorkers:'block'}); await c.route(u=>!u.href.startsWith('http://127'),r=>r.abort());
 await c.addInitScript(([k,s])=>{if(!localStorage.getItem('__t')){localStorage.setItem('__t','1');localStorage.setItem(k,JSON.stringify(s))}},[KEY,{v:1,profile:{name:'Test',welcomed:true},gone:{}}]);
 const p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.clock.install({time:new Date('2026-12-22T14:30:00')}); // inside lunch's reminder time
 const go=async()=>{await p.goto(url);await p.clock.runFor(1500);await p.addStyleTag({content:'.modal,[id$="Modal"],#instPage{display:none!important}'});await p.evaluate(()=>{document.body.style.overflow='';if(typeof showTab==='function')showTab('health');hmGo('today','meals')});await p.clock.runFor(500)};
 await go();
 const skips=()=>p.evaluate(()=>S.mealSkips.map(x=>x.slot).join()), kinds=t=>p.evaluate(t=>sayParse(t).map(i=>i.kind==='skip'?'skip:'+i.slots:i.kind).join('|'),t);
 const alerts=()=>p.evaluate(()=>{const out=[],a=SP.alert,g=spGet();SP.alert=(k,t)=>out.push(t);const old=window.spGet;const src=spTick.toString().replace('const c = spGet();','const c = {on:true,log:true};');(0,eval)('('+src.replace('function spTick','function')+')')();SP.alert=a;return out.join(' ')});
 ok(/No lunch logged/.test(await alerts()),'lunch is asked about at 2:30');
 await p.evaluate(()=>{const e=document.querySelector('[data-skip=lunch]');e.checked=true;e.onchange()}); ok(await skips()==='lunch','ticking switches lunch off');
 ok(!/lunch/.test(await alerts()),'no lunch reminder now'); ok(await p.evaluate(()=>S.meals.length)===0,'no meal is saved');
 await go(); ok(await p.evaluate(()=>document.querySelector('[data-skip=lunch]').checked),'still ticked after a reload');
 await p.evaluate(()=>{const e=document.querySelector('[data-skip=lunch]');e.checked=false;e.onchange()}); ok(await skips()===''&&/No lunch/.test(await alerts()),'unticking brings it back');
 await p.evaluate(()=>{$('mealRemOn').checked=false;$('mealRemOn').onchange()}); ok(!/lunch/.test(await alerts()),'meal reminders off');
 await p.clock.setFixedTime(new Date('2026-12-22T12:30:00')); await p.evaluate(()=>{S.bp.push({id:'x',when:'2026-12-01T09:00',sys:120,dia:80})}); ok(/No blood pressure/.test(await alerts()),'blood pressure reminder is not touched'); 
 await p.evaluate(()=>{$('mealRemOn').checked=true;$('mealRemOn').onchange()});
 for(const [t,x] of [["I'm not having lunch today",'skip:lunch'],['I\u2019m not having lunch today.','skip:lunch'],['no breakfast or lunch today','skip:breakfast,lunch'],['no lunch today and blood pressure 128 over 82','skip:lunch|bp'],['I skipped breakfast and had lunch turkey sandwich','skip:breakfast|meal'],['I skipped lunch yesterday',''],['dinner soup with no dinner roll','meal'],['lunch turkey sandwich','meal']]){const g=await kinds(t);ok(g===x,`"${t}" -> ${g}`)}
 await p.evaluate(()=>{$('sayText').value="I'm not having dinner today";saySave()}); ok(await skips()==='dinner'&&await p.evaluate(()=>S.meals.length)===0,'saying it works'); await p.evaluate(()=>$('sayUndo').onclick()); ok(await skips()==='','undo');
 await p.evaluate(()=>{mealSkipSet('lunch',true)}); await p.evaluate(()=>{whoJoin();S.people.push(touch({id:'p2',name:'Sam',dob:'',card:{}}));save();WHO='p2';whoSplit();renderHealth()}); ok(await skips()==='','another person has their own'); await p.evaluate(()=>{whoJoin();WHO='';whoSplit();renderHealth()}); ok(await skips()==='lunch','back: still off');
 await p.evaluate(()=>{S.mealSkips.push({id:'z',who:'p2',date:today(),slot:'dinner'})}); ok(!await p.evaluate(()=>mealSkipped('dinner')),"someone else's skip does not count for me");
 await p.clock.setFixedTime(new Date('2026-12-23T14:30:00')); await p.evaluate(()=>renderMealSkips()); ok(!await p.evaluate(()=>document.querySelector('[data-skip=lunch]').checked)&&/No lunch/.test(await alerts()),'the next day starts fresh');
 if(tag){await p.evaluate(()=>hmGo('today','meals'));await p.locator('#mealSkip').scrollIntoViewIfNeeded({timeout:3000}).catch(()=>console.log('box not shown'));await p.screenshot({path:`/tmp/${tag}-${w}.png`})}
 const sw=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth); ok(sw<=0,'no sideways scroll '+sw); ok(!errs.length,'no page errors '+errs.join('|')); await c.close(); }
await b.close(); srv.close(); console.log(bad?'BAD '+bad:'ALL OK');
