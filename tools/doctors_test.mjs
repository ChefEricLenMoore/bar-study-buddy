// 👩‍⚕️ My doctors: add, edit, take off, moving the old health card text over, people kept apart, computer and phone size.
// Use: node tools/doctors_test.mjs site '' gsb_state     (Paulina's: node tools/doctors_test.mjs . 'health/?who=paulina' hm_paulina_state)
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path';
import { execSync } from 'child_process'; let pw; const rq=createRequire(import.meta.url); try{pw=rq('playwright')}catch{pw=createRequire(execSync('npm root -g').toString().trim()+'/')('playwright')}
const [root, q, KEY, tag]=process.argv.slice(2);
const T={'.html':'text/html','.js':'text/javascript','.json':'application/json'};
const srv=http.createServer((r,a)=>{let p=decodeURIComponent(new URL(r.url,'http://x').pathname);if(p.endsWith('/'))p+='index.html';const f=path.join(root,p);if(!fs.existsSync(f)){a.writeHead(404);return a.end()}a.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream'});a.end(fs.readFileSync(f))});await new Promise(r=>srv.listen(0,'127.0.0.1',r));
const url=`http://127.0.0.1:${srv.address().port}/${q}`; let bad=0; const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
const b=await pw.chromium.launch();
for(const w of [1280,390]){ const c=await b.newContext({viewport:{width:w,height:900},serviceWorkers:'block',deviceScaleFactor:2}); await c.route(u=>!u.href.startsWith('http://127'),r=>r.abort());
 const seed={v:1,profile:{name:'Test',welcomed:true,at:'2026-05-05T00:00:00.000Z',card:{cond:'x',docs:'Dr. Ann Lee, (555) 010-0111\nDr. Raj Patel\n\n555-010-0199'}},gone:{}};
 await c.addInitScript(([k,s])=>{if(!localStorage.getItem('__t')){localStorage.setItem('__t','1');localStorage.setItem(k,JSON.stringify(s))}},[KEY,seed]);
 const p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));
 const go=async()=>{await p.goto(url);await p.waitForTimeout(1200);await p.addStyleTag({content:'.modal,[id$="Modal"],#instPage{display:none!important}'});await p.evaluate(()=>{document.body.style.overflow='';if(typeof showTab==='function')showTab('health');hmGo('doctors','team')});await p.waitForTimeout(400)};
 await go();
 const st=()=>p.evaluate(()=>({d:S.doctors,docs:(S.profile.card||{}).docs,at:S.profile.at}));
 let s=await st(); ok(s.d.length===3&&s.d[0].name==='Dr. Ann Lee'&&s.d[0].phone==='(555) 010-0111','old typed doctors moved over '+JSON.stringify(s.d.map(x=>[x.name,x.phone]))); ok(s.at==='2026-05-05T00:00:00.000Z','profile time stamp untouched');
 await p.click('#mdNew'); await p.click('#mdSave'); ok(/name first/.test(await p.textContent('#mdMsg')),'no name is refused');
 await p.fill('#mdName','Dr. <b>Kay</b> Ngo'); await p.fill('#mdEmail','bad'); await p.click('#mdSave'); ok(/look right/.test(await p.textContent('#mdMsg')),'bad email refused');
 await p.fill('#mdEmail',''); await p.fill('#mdKind','Kidney doctor'); if(tag)await p.screenshot({path:`/tmp/${tag}-${w}-form.png`}); await p.click('#mdSave'); s=await st(); ok(s.d.length===4,'saved with only a name and kind');
 await p.click('#hmTeam .item:last-child [data-mdedit]'); await p.fill('#mdName','Dr. Kay Ngo'); await p.fill('#mdPhone','(555) 010-0100 x12'); await p.fill('#mdEmail','kay@example.com'); await p.fill('#mdAddr','12 Main Street'); await p.fill('#mdNote','Parking is behind\nthe building'); await p.click('#mdSave');
 ok(await p.isVisible('#hmTeam a[href="mailto:kay@example.com"]')&&await p.getAttribute('#hmTeam .item:last-child a','href')==='tel:5550100100,12','email link'); 
 if(tag)await p.screenshot({path:`/tmp/${tag}-${w}-list.png`});
 await p.click('#mdNew'); await p.fill('#mdName','dr. kay ngo'); await p.click('#mdSave'); ok(/already/.test(await p.textContent('#mdMsg')),'same doctor twice refused'); await p.click('#mdCancel');
 const x=p.locator('#hmTeam .item').nth(1).locator('[data-del]'); await x.click(); await x.click(); s=await st(); ok(s.d.length===3&&!/Raj/.test(s.docs),'delete, card text follows');
 await go(); s=await st(); ok(s.d.length===3&&s.d.some(d=>d.note.includes('\n')),'kept after a reload, deleted one stays gone');
 await p.evaluate(()=>hmGo('health','me')); await p.waitForTimeout(200); ok(/Kay Ngo/.test(await p.textContent('#hcDocs')),'health card shows them'); await p.click('#hcSave'); s=await st(); ok(/Kay Ngo \(555\)/.test(s.docs)&&s.d.length===3,'saving the health card keeps them');
 ok(await p.evaluate(()=>document.querySelectorAll('#mdNames option').length)===3,'Doctor visits offers them');
 // a stale second device: same old text, older profile
 const m=await p.evaluate(sd=>{const a=JSON.parse(JSON.stringify(S));const keep=S;const o=fill(sd);const r=mergeState(a,o);const r2=mergeState(o,a);return [r.doctors.length,r2.doctors.length,r.profile.docsMoved,r2.profile.docsMoved]},seed); ok(m[0]===3&&m[1]===3&&m[2]&&m[3],'joining with a device not updated yet '+m);
 // another person
 await p.evaluate(()=>{hmGo('doctors','team')}); await p.click('#mdNew'); await p.fill('#mdName','Half typed'); 
 await p.evaluate(()=>{whoJoin();const q=touch({id:'p2',name:'Sam',dob:'',card:{docs:'Dr. Zed'}});S.people.push(q);save();WHO='p2';whoSplit();renderHealth();hmRender()}); s=await st(); ok(s.d.length===1&&s.d[0].name==='Dr. Zed'&&!await p.isVisible('#mdForm'),'another person has their own doctors; the open form closes');
 await p.evaluate(()=>{whoJoin();WHO='';whoSplit();renderHealth();hmRender()}); s=await st(); ok(s.d.length===3,'back: own doctors');
 const sw=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth); ok(sw<=0,'no sideways scroll '+sw); ok(!errs.length,'no page errors '+errs.join('|')); await c.close(); }
await b.close(); srv.close(); console.log(bad?'BAD '+bad:'ALL OK');
