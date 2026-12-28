import {applicationFixture417} from './raid_applications417_runtime.mjs';
import {raidHub222,raidModal222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {OLYMPUS_FOREVER_ID} from '../src/forever-discord';
import {readCalendar219,rsvpCalendar219} from '../src/guild-calendar219';
import {forumOperation342} from '../src/raid-forum342';
import {operations343,tools343} from '../src/raid-ops343';
import {findTool403,equivalents403} from '../src/raid-finder403';
import {findLoot403} from '../src/raid-loot403';
import {checkHandoff391} from './raid_handoff391_runtime.mjs';

export async function checkImport343(env,check,api,officerCookie,regularCookie,o,r){
 const db=env.DB,id='transfer343'.padEnd(22,'t'),source='800000000000034315',at=Math.floor(Date.now()/1000),start=at+86400;
 const fixture=async mode=>{await fetch('https://discord.com/__fixture/import343',{method:'POST',body:JSON.stringify(mode?{mode,startTime:start,userId:r.id}:null)});};
 const run=async(a,i)=>{const out=await raidHub222(env,a,{...i,guild_id:OLYMPUS_FOREVER_ID});assertGuildAnswer219(out);return out;};
 const press=(a,custom_id,value)=>run(a,{type:3,data:{custom_id,component_type:value?3:2,...(value?{values:[value]}:{})}});
 const item=(answer,label)=>answer.components.flatMap(row=>row.components).find(c=>c.label===label||c.placeholder===label);
 const menu=async a=>press(a,item(await press(a,['r222',a.id,a.deadline,'event',id,1,1].join(':')),'Raid operations').custom_id);
 const count=async()=>db.prepare('SELECT count(*) n FROM community_event_signups WHERE event_id=?').bind(id).first('n');
 const refused=async task=>{try{await task();return false;}catch{return true;}};
 await db.prepare("INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until) VALUES(?1,?1,'Imported raid','Held notes',?2,60,?2+3600,?3,?4,?4,?2+86400)").bind(id,start,o.id,at).run();
 try{
   await checkHandoff391(env,check,api,officerCookie,regularCookie,o,r);
   await fixture('ok');
   const e=(await readCalendar219(env,o,id))[0],call=(a,key,value='view',f={})=>operations343(env,a,e,key,value,f);
   const om=await menu(o),rm=await menu(r);
   const aliases=Object.entries(equivalents403).flatMap(([key,names])=>names.map(name=>[key,name]));
   check('all comparison actions have a distinct search alias with the primary destination first',
     new Set(aliases.map(x=>x[1])).size===51&&aliases.every(([key,name])=>findTool403(tools343,'form','/'+name).jump[0]===key));
   const find=(actor,query)=>call(actor,'find403','form',{query});
   const loot=await findLoot403({...env,ASSETS:{fetch:async()=>Response.json([[223,'Star Bow','Ranged','Bow',70,60,4],[225,'Blue Bow','Ranged','Bow',52,49,3]])}},'epic bow');
   check('legacy command discovery leads to permitted operations and item search resolves quality and type',
     (await find(o,'/item')).shortcuts.some(t=>t.key==='itemlookup')&&
     (await find(o,'/softres')).shortcuts[0].key==='softres'&&
     !(await find(r,'/apikey refresh')).shortcuts?.some(t=>t.key==='serverapi')&&
     loot.actions.length===1&&loot.actions[0].value==='item:223');
   const times=await call(r,'ping403');
   check('raid response time reports both services without offering staff tools to raiders',
     times.lines[0].includes('Calendar database')&&times.lines[1].includes('Discord REST')&&!times.shortcuts?.length);
   check('raid operations use the current member or organizer menu',item(om,'Recurring signup posts')&&!item(rm,'Recurring signup posts')&&!!item(rm,'Instance lockouts'));
   const control=item(om,'Bring my Raid-Helper RSVP'),view=await press(o,control.custom_id);
   const modal=raidModal222({type:3,data:{custom_id:item(view,'Preview Raid-Helper connection').custom_id}},o);
   const preview=await run(o,{type:5,data:{custom_id:modal.data.custom_id,components:[{type:1,components:[{type:4,custom_id:'id',value:source}]}]}});
   const save=item(preview,'Choose an action');
   if(!save)throw Error('No preview options '+preview.embeds[0].description);
   const token=save.options[0].value;
   check('organizer previews only aggregate counts on the allowed forum and private preferences stay private',
     !JSON.stringify(preview).includes('Name never')&&await count()===0&&await refused(()=>call(r,'transfer',token)));
   for(const mode of ['denied','wrong','moved','failed']){
     await fixture(mode);
     check('no source consent on '+mode,await refused(()=>call(o,'transfer',token)));
   }
   await fixture('ok');
   const before=await forumOperation342(env,o,id,1,{action:'forumPreview',due:at+1800});
   await press(o,save.custom_id,token);
   check('an active vendor pairing holds both an earlier forum approval and a new manual request',
     (await forumOperation342(env,o,id,1,{action:'forumPreview'})).paired&&
     await refused(()=>forumOperation342(env,o,id,1,{action:'forumSchedule',due:at+1800,token:before.token}))&&
     await refused(()=>forumOperation342(env,o,id,1,{action:'forumPreview',due:at+1800})));
   check('pairing is once-only and writes no response',await count()===0&&await refused(()=>call(o,'transfer',token)));
   await fixture('failed');
   const unavailable=await call(o,'transfer');
   check('source downtime preserves disconnect and repair controls without enabling imports',
    unavailable.form&&unavailable.actions?.length===1&&unavailable.actions[0].label==='Disconnect this source'&&!(await call(r,'transfer')).actions);
   const compare=async()=> (await call(o,'transfer')).lines.join('\n');
   const admins=env.SITE_ADMINS,organizers=env.COMMUNITY_ORGANIZERS;
   try{
     env.SITE_ADMINS='';
     env.COMMUNITY_ORGANIZERS=[o.id,r.id].join(',');
     await fixture('ok');
     check('a listed organizer without administrator access can compare only their own paired raid',
       (await compare()).includes('Organizer comparison · 1 awaiting personal confirmation')&&
       !(await call(r,'transfer')).lines.join(' ').includes('Organizer comparison')&&await count()===0);
   }finally{
     env.SITE_ADMINS=admins;
     env.COMMUNITY_ORGANIZERS=organizers;
   }
   await fixture('duplicate');
   check('duplicate provider IDs never select a response',!(await call(r,'transfer')).actions?.length);
   const noValid=await compare();
   check('duplicate-only input reconciles two held rows and no pending account',
      noValid.includes('2 with duplicate IDs')&&noValid.includes('0 awaiting personal confirmation'));
   await fixture('mixed');
   const recap=(await press(o,control.custom_id)).embeds[0].description;
   check('private Discord organizer count distinguishes ambiguous rows and unavailable local standing without revealing identities',
     recap.includes('2 unique supported responses')&&recap.includes('1 awaiting personal confirmation')&&
     recap.includes('1 without confirmed local eligibility')&&recap.includes('3 with duplicate IDs')&&recap.includes('3 unsupported or incomplete')&&
     !recap.includes(r.id)&&!recap.includes('8123456789')&&!recap.includes('Name never')&&await count()===0);
   await fixture('full');
   const full=await compare();
   check('the full bounded source is counted without bulk confirmation or provider identities',
     full.includes('500 unique supported responses')&&full.includes('499 without confirmed local eligibility')&&!full.includes('8123456789')&&await count()===0);
   await fixture('ok');
   const get=async cookie=>(await api(cookie,'/raid-planning?view=signup&event='+id,null,'GET',env)).data;
   const member=await get(regularCookie),owner=await get(officerCookie);
   const has=(who,key)=>who.tools.some(t=>t.key===key);
   check('web tool catalog is role-specific',['transfer','links','reserves','lockouts'].every(k=>has(member,k)&&has(owner,k))&&
     ['posts','board','rooms','presets','compare'].every(k=>!has(member,k)&&has(owner,k)));
   const post=(value)=>api(regularCookie,'/raid-planning',{viewer:member.viewer,action:'operation343',event:id,revision:1,tool:'transfer',value,fields:{}},'POST',env);
   const privateView=(await post('view')).data,choice=privateView.actions[0].value;
   const organizerView=(await api(officerCookie,'/raid-planning',{viewer:owner.viewer,action:'operation343',event:id,revision:1,
     tool:'transfer',value:'view',fields:{}},'POST',env)).data;
   check('the web comparison stays organizer-only and personal confirmation is still opt-in',
     organizerView.lines.join(' ').includes('1 awaiting personal confirmation')&&
     !privateView.lines.join(' ').includes('Organizer comparison')&&!privateView.lines.join(' ').includes('supported responses')&&await count()===0);
   await fixture('changed');
   check('fresh upstream read invalidates a changed preference', (await post(choice)).status!==200&&await count()===0);
   await fixture('ok');
   await db.prepare("INSERT INTO site_settings(key,value,updated_at) VALUES('raid-transition356:forever',?,unixepoch())")
     .bind(JSON.stringify({mode:'finish',nonce:'a'.repeat(22)})).run();
   check('closing to new transfers blocks the pairing form and preserves existing private confirmation',
     !(await call(o,'transfer')).form&&await refused(()=>call(o,'transfer','form',{id:source}))&&
     (await call(r,'transfer')).actions[0].value.startsWith('r'));
   const stage=await post(choice);
   check('an approved transfer still asks for the player’s own complete application',stage.status===200&&['ranged','melee'].includes(stage.data.application417)&&await count()===0);
   const approve417=()=>api(regularCookie,'/events/rsvp',{eventId:id,eventRevision:1,revision:0,status:'yes',...applicationFixture417(stage.data.application417)},'PUT',env);
   const both=await Promise.all([approve417(),approve417()]);
   const row=await db.prepare('SELECT * FROM community_event_signups WHERE event_id=? AND discord_id=?').bind(id,r.id).first();
   check('racing confirmations create one unassigned personal RSVP with the supplied character and no reminder',
     both.filter(x=>x.status===200).length===1&&row?.revision===1&&row.status==='yes'&&row.raid_role==='damage'&&!row.decision&&!row.remind_mention&&row.character_name==='Demo Hero');
   const current=await compare();
   await fixture('changed');
   check('confirmation moves the private counts and a changed provider role never overwrites the RSVP',
      current.includes('0 awaiting personal confirmation')&&current.includes('1 already answered')&&current.includes('0 clear Yes/No or role differences')&&
      (await compare()).includes('1 clear Yes/No or role differences')&&
      (await db.prepare('SELECT raid_role FROM community_event_signups WHERE event_id=?').bind(id).first('raid_role'))==='damage');
   await fixture('ok');
   await rsvpCalendar219(env,r,id,1,'absent');
   check('a later withdrawal wins even with a valid earlier import confirmation',(await post(choice)).status!==200&&
      (await db.prepare('SELECT status FROM community_event_signups WHERE event_id=?').bind(id).first('status'))==='no');
   check('a withdrawal is an existing answer and never a request to import again',
     (await compare()).includes('0 awaiting personal confirmation · 1 already answered in Olympus (including 1 No)'));
   try{
     await db.prepare('UPDATE site_users SET denied=1 WHERE discord_id=?').bind(r.id).run();
     const held=await compare();
     check('unavailable local standing discloses neither withdrawal nor conflict',
       held.includes('0 already answered in Olympus (including 0 No)')&&held.includes('1 without confirmed local eligibility')&&
       held.includes('0 clear Yes/No or role differences'));
   }finally{await db.prepare('UPDATE site_users SET denied=0 WHERE discord_id=?').bind(r.id).run();}
   const pre=await call(o,'links','form',{soft:'https://softres.it/raid/a1b2c3',logs:'https://www.warcraftlogs.com/reports/aBcDefGH12345678'});
   const commit=pre.actions[0].value;
   check('link preview, untrusted URLs, credentials and member edits stay private',
     !(await call(r,'links')).links.length&&await refused(()=>call(r,'links',commit))&&
     await refused(()=>call(o,'links','form',{soft:'https://softres.it/raid/a1b2c3?key=x',logs:''})));
   await call(o,'links',commit);
   check('only approved canonical URLs round trip and stale confirmation fails',(await call(r,'links')).links.length===2&&await refused(()=>call(o,'links',commit)));
   const fields={format:'SOFTRES',rows:'ItemId,Name,Class,Note,Plus\n19364,Sample Mage,mage,MS,0',more:'',end:''};
   const quoted={...fields,rows:'"ItemId","Name","Class","Note","Plus"\r\n"19364","Sample Mage","Mage","my ""main"", only","0"'};
   const match=await call(o,'compare','form',quoted);
   check('quoted CSV supports commas and escaped quotes while rejecting missing fields without leaking notes',
     match.lines[0].includes('1 distinct items')&&!JSON.stringify(match).includes('main')&&
     await refused(()=>call(o,'compare','form',{...quoted,rows:quoted.rows.slice(0,-1)}))&&
     await refused(()=>call(o,'compare','form',{...quoted,rows:quoted.rows+',extra'})));
   check('CSV and Logs are comparison only, require organizer and reject ambiguous formatting',
    (await call(o,'compare','form',fields)).lines[0].includes('1 distinct items')&&await refused(()=>call(r,'compare','form',fields))&&
    (await call(o,'compare','form',{...fields,format:'LOGS',rows:'Sample Mage'})).lines[0].includes('0 unique matches')&&await count()===1);
   const oldDisconnect=(await call(o,'transfer')).actions.find(x=>x.label==='Disconnect this source').value;
   await db.prepare('UPDATE community_events SET starts_at=starts_at+900,ends_at=ends_at+900,revision=revision+1 WHERE id=?').bind(id).run();
   const moved=(await readCalendar219(env,o,id))[0],afterMove=(a,v='view')=>operations343(env,a,moved,'transfer',v,{});
   const release=(await afterMove(o)).actions.find(x=>x.label==='Disconnect this source').value;
   check('a moved pairing blocks publication and import but allows only a new organizer disconnect',
     (await forumOperation342(env,o,id,2,{action:'forumPreview'})).paired&&!(await afterMove(r)).actions?.length&&
     await refused(()=>afterMove(r,release))&&await refused(()=>afterMove(o,oldDisconnect))&&await refused(()=>afterMove(r,choice)));
   await afterMove(o,release);
   check('disconnect releases only that date and preserves the existing response',
     !(await forumOperation342(env,o,id,2,{action:'forumPreview'})).paired&&await refused(()=>afterMove(o,release))&&await count()===1);
 }finally{
   await fixture(null);
   await db.batch([db.prepare("DELETE FROM site_settings WHERE key IN('raid-transition356:forever','raid-tools343:loot:'||?1,'raid-tools343:transfer:'||?1)").bind(id),
     db.prepare('DELETE FROM community_events WHERE id=?').bind(id)]);
 }
}
