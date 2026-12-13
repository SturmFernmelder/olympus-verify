'use strict';
// Owner direction, 12 December 2026: exercise the actual SPA and signed Worker
// routes with the existing Native SQLite page fixture. Only Discord is synthetic.
// The Workerd companion independently checks the same permission boundary on D1.
const fsRaider=require('node:fs'),pathRaider=require('node:path'),{Module:ModuleRaider}=require('node:module');
const fixtureRaider=fsRaider.readFileSync(pathRaider.join(__dirname,'frontend_check.cjs'),'utf8');
const cutsRaider=[...fixtureRaider.matchAll(/\(async \(\) => \{\r?\n  await siteUser\(MEMBER/g)];
if(cutsRaider.length!==1)throw Error('raider_frontend_fixture_boundary');
const runRaider=String.raw`
(async()=>{
 const reviewer='207680002987130880',guild='236932545793490944';
 const configured={GUILD_ID:guild,SITE_GUILD_ID:guild,SITE_RAIDER_REVIEWERS:reviewer};
 await siteUser(reviewer,{username:'synthetic-reviewer'});await siteUser(MEMBER);await siteUser(OTHER);
 await fixtureRun("INSERT INTO site_applications(discord_id,position,character,fallback,answers,status,created_at,updated_at,admin_note) VALUES(?1,'raider','Synthetic Raider',0,?2,'submitted',?3,?3,'private staff sentinel')",MEMBER,JSON.stringify({applicationTrack:'raider',targetOffice:null,characterLevel:60,experience:'Synthetic raid experience',why:'A synthetic application',voice:'speak',references:[{kind:'discord',key:'private-reference-sentinel'}]}),now);
 const providerCalls=[];
 stubs['./discord'].rest=async(_env,method,route)=>{
   providerCalls.push({method,route});
   if(method==='GET'&&route==='/guilds/'+guild+'/members/'+reviewer)return {user:{id:reviewer,bot:false},roles:[],pending:false,communication_disabled_until:null};
   throw Error('unexpected synthetic provider call');
 };
 const page=await openPage(reviewer,configured);
 check('reviewer boot and Guilds navigation expose only the dedicated review entry',page.boot.user.isAdmin===false&&page.boot.user.canReviewRaiderApplications===true&&!!page.document.querySelector('a[href="#/raider-applications"]')&&!page.document.querySelector('a[href="#/admin"]'));
 const requests=[];page.before((pathname,init)=>{requests.push({pathname,method:init.method||'GET'});return false;});
 await page.go('#/admin/applications');
 check('admin refusal offers the scoped review link without requesting admin data',page.app.textContent.includes('Site administrators only')&&!!page.app.querySelector('a[href="#/raider-applications"]')&&!requests.some(r=>r.pathname.startsWith('/api/admin/')));
 await page.go('#/raider-applications');
 await waitFor(()=>!!page.app.querySelector('a[href="#/raider-applications/'+MEMBER+'"]'),'Raider queue');
 check('dedicated queue links to the Raider detail and explains its trial scope',!!page.app.querySelector('a[href="#/raider-applications/'+MEMBER+'"]')&&page.app.textContent.includes('an authorized officer applies Trial or Raider ranks separately')&&page.app.textContent.includes('Applications with other role choices remain with site administrators.'));
 await page.go('#/raider-applications/'+MEMBER);
 await waitFor(()=>!!byText(page.app,'button','Accept for trial'),'Raider detail');
 check('detail displays permitted recruitment answers and explicit decision controls',page.app.textContent.includes('Synthetic raid experience')&&!page.app.textContent.includes('private staff sentinel')&&!page.app.textContent.includes('private-reference-sentinel')&&!!byText(page.app,'button','Accept for trial')&&!!byText(page.app,'button','Decline'));
 check('opening the queue and detail never sends a decision',requests.length>0&&requests.every(r=>r.method==='GET')&&one('SELECT status FROM site_applications WHERE discord_id=?',MEMBER).status==='submitted');
 const detached=byText(page.app,'button','Accept for trial');
 await page.go('#/roles');detached.click();await settle();
 check('a detached decision control cannot act after navigation',requests.every(r=>r.method==='GET')&&one('SELECT status FROM site_applications WHERE discord_id=?',MEMBER).status==='submitted');
 await page.go('#/raider-applications/'+MEMBER);
 await waitFor(()=>!!byText(page.app,'button','Accept for trial'),'reopened Raider detail');
 byText(page.app,'button','Accept for trial').click();
 await waitFor(()=>!byText(page.app,'button','Accept for trial'),'explicit decision settlement');
 check('one explicit trial decision is recorded once and removes the controls',requests.filter(r=>r.method==='PUT'&&r.pathname==='/api/raider-applications').length===1&&one('SELECT status FROM site_applications WHERE discord_id=?',MEMBER).status==='accepted'&&!byText(page.app,'button','Decline')&&page.app.textContent.includes('Accepted'));
 check('the review page makes only member-read provider requests',providerCalls.length>0&&providerCalls.every(r=>r.method==='GET'&&r.route==='/guilds/'+guild+'/members/'+reviewer));
 const ordinary=await openPage(OTHER,configured);
 check('a different signed-in user has no reviewer navigation entry',ordinary.boot.user.isAdmin===false&&ordinary.boot.user.canReviewRaiderApplications===false&&!ordinary.document.querySelector('a[href="#/raider-applications"]'));
 await ordinary.go('#/admin/applications');
 check('a different user remains on the admin refusal without a reviewer shortcut',ordinary.app.textContent.includes('Site administrators only')&&!ordinary.app.querySelector('a[href="#/raider-applications"]'));
 await ordinary.go('#/raider-applications/'+MEMBER);
 await waitFor(()=>!ordinary.app.textContent.includes('Loading applications'),'ordinary review refusal');
 check('direct navigation by another user never shows applicant data or decision buttons',!ordinary.app.textContent.includes('Synthetic raid experience')&&!byText(ordinary.app,'button','Accept for trial')&&!byText(ordinary.app,'button','Decline'));
 const forged=await openPage(OTHER,configured,{bootTransform:boot=>{boot.user.canReviewRaiderApplications=true;}});
 await forged.go('#/raider-applications/'+MEMBER);
 await waitFor(()=>!forged.app.textContent.includes('Loading applications'),'forged hint refusal');
 check('changing the navigation hint cannot authorize a review',!!forged.document.querySelector('a[href="#/raider-applications"]')&&!forged.app.textContent.includes('Synthetic raid experience')&&!byText(forged.app,'button','Accept for trial'));
 console.log('\n'+ok+'/'+n+' Raider application frontend checks passed');process.exit(ok===n?0:1);
})().catch(error=>{console.error(error);process.exit(1)});
`;
const moduleRaider=new ModuleRaider(__filename,module);moduleRaider.filename=__filename;moduleRaider.paths=module.paths;
moduleRaider._compile(fixtureRaider.slice(0,cutsRaider[0].index)+'\n'+runRaider,__filename);
