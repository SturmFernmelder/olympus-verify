import {operations343,tools343} from '../src/raid-ops343';
import {raidHub222,raidModal222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {readCalendar219} from '../src/guild-calendar219';
import {communityPackedExportPlan,communityScopedExportPlan} from '../src/community-data-registry';
import {clearSettingsAttribution348} from '../src/raid-feeds-data348';
import {OpsInput343} from '../src/raid-ops-types343';

const has=(view,text)=>JSON.stringify(view).includes(text);
const held=async fn=>{try{await fn();return false;}catch(err){if(err instanceof OpsInput343)return true;throw err;}};
const choose=(view,label)=>view.actions.find(action=>action.label.startsWith(label)).value;
const item=(v,label)=>v.components.flatMap(row=>row.components).find(c=>c.label===label||c.placeholder===label);

export async function checkBosses357(env,check,o,r,api,officerCookie,regularCookie){
 const db=env.DB,id='encounters357'.padEnd(22,'x'),future='planned357'.padEnd(22,'y'),erase='800000000000357032';
 const start=Math.floor(Date.now()/1000)-600,board='raid-tools343:boss357:board:'+id;
 const create=(event,t)=>db.prepare("INSERT INTO community_events(id,op_id,title,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until) VALUES(?1,?1,'Encounter test',?2,60,?2+3600,?3,unixepoch()-7200,unixepoch()-7200,?2+90000)").bind(event,t,o.id);
 const copy=async(actor,plan=communityPackedExportPlan)=>{
   const p=plan(env,actor,['raid_teams']);
   const rows=p.shape(await db.batch(p.statements)).raid_teams.records;
   return rows.find(row=>row.entry==='raidBosses')?.value??[];
 };
 const execute=async(a,i)=>{
   const response=await raidHub222(env,a,{...i,guild_id:a.guild});
   assertGuildAnswer219(response);return response;
 };
 const press=(a,c,v)=>execute(a,{type:3,data:{custom_id:c,component_type:v?3:2,...(v?{values:[v]}:{})}});
 const open=a=>press(a,['r222',a.id,a.deadline,'opsview',id,1,tools343.findIndex(t=>t.key==='bosses')+1].join(':'));
 try{
   await db.batch([create(id,start),create(future,start+8400)]);
   const [e]=await readCalendar219(env,o,id),[next]=await readCalendar219(env,o,future);
   const call=(actor,value='view',fields={},date=e)=>operations343(env,actor,date,'bosses',value,fields);
   const form=(names,mode='',date=e)=>call(o,'form',{names,mode},date);
   const web=async cookie=>(await api(cookie,'/raid-planning?view=signup&event='+id,null,'GET',env)).data;
   const manager=await web(officerCookie),reader=await web(regularCookie);
   const post=(value,fields={},edit=false)=>api(edit?officerCookie:regularCookie,'/raid-planning',
     {action:'operation343',event:id,revision:1,viewer:(edit?manager:reader).viewer,tool:'bosses',value,fields},'POST',env);

   const view=await open(o),member=await open(r),btn=item(view,'Preview boss list');
   const modal=raidModal222({type:3,guild_id:o.guild,data:{component_type:2,custom_id:btn.custom_id}},o);
   const locks=await operations343(env,r,e,'lockouts','view',{});
   check('bosses use one member-visible operation and the actual manager gets a Discord list form',
     manager.tools.some(t=>t.key==='bosses')&&reader.tools.some(t=>t.key==='bosses')&&
     !item(member,'Preview boss list')&&modal.data.components.length===2&&
     modal.data.components.every(row=>row.components[0].label.length<=45)&&item(member,'Instance lockouts')&&
     locks.shortcuts.some(s=>s.key==='bosses')&&(await post('form',{names:'Blocked',mode:''})).status!==200);
   check('boss names reject mentions, links, identifiers, duplicate names, oversized lists and invalid mode',
     await held(()=>form('@everyone'))&&await held(()=>form('bait.example.net'))&&await held(()=>form('Boss '+r.id))&&
     await held(()=>form('Ásh\nA\u0301sh'))&&await held(()=>form(Array.from({length:21},(_,i)=>'Boss '+i).join('\n')))&&
     await held(()=>form('Test','reset')));
   const characters={names:'North Watch\nMist Caller',mode:''};
   const draft=await execute(o,{type:5,data:{custom_id:modal.data.custom_id,
     components:modal.data.components.map(row=>({type:1,components:[{type:4,custom_id:row.components[0].custom_id,value:characters[row.components[0].custom_id]}]}))}});
   const commit=item(draft,'Choose an action'),save=commit.options[0].value;
   check('the preview is organizer-only with no published list and no authority for a different account',
     has(draft,'North Watch')&&!has(await call(r),'North Watch')&&!await db.prepare('SELECT value FROM site_settings WHERE key=?').bind(board).first()&&
     await held(()=>call(r,save)));
   await press(o,commit.custom_id,save);
   const saved=(await post('view')).data;
   check('a confirmed Discord list appears on the member website without leaking a draft, account or authority',
     has(saved,'0 / 2 defeated')&&has(saved,'Mist Caller')&&!has(saved,o.id)&&!has(saved,'nonce')&&!saved.definition&&!saved.actions.length&&
     await held(()=>call(o,save)));
   const first=choose(await call(o),'Update 1');
   const active=choose(await call(o,first),'Set In progress'),down=choose(await call(o,first),'Set Defeated');
   const pending=choose(await form('Optional boss'),'Save boss list');
   await call(o,active);
   check('a result invalidates outstanding list previews and mark buttons on the exact board',
     has(await call(r),'North Watch · In progress')&&await held(()=>call(o,first))&&await held(()=>call(o,down))&&
     await held(()=>call(o,pending))&&await held(()=>call(o,active)));
   const edit=choose((await post('view',{},true)).data,'Update 1');
   const confirm=choose((await post(edit,{},true)).data,'Set Defeated');
   const recorded=await post(confirm,{},true);
   check('the website records one boss kill and Discord shows the same result, with a private correction path',
     recorded.status===200&&has(await open(r),'1 / 2 defeated')&&await held(()=>call(r,confirm))&&
     (await post(confirm,{},true)).status!==200);
   const replace=await form('North Watch\nRidge Watch','replace');
   check('list replacement warns about removed bosses and preserves unchanged results before save',
     has(replace,'Removed on save · Mist Caller')&&has(replace,'1 / 2 defeated')&&has(await call(r),'Mist Caller'));
   await call(o,choose(replace,'Save boss list'));
   const pick=choose(await call(o),'Update 1'),correction=choose(await call(o,pick),'Set Planned');
   await call(o,correction);
   check('a corrected result is reflected immediately with no roster changes',
     has(await call(r),'0 / 2 defeated')&&!has(await call(r),'Mist Caller')&&
     !await db.prepare('SELECT 1 FROM community_event_signups WHERE event_id=?').bind(id).first());
   const reset=choose(await call(o,choose(await call(o),'Review clearing')),'Confirm clear');
   await call(o,reset);
   check('clearing the board preserves replay protection',has(await call(r),'No encounters')&&await held(()=>call(o,reset))&&await held(()=>call(o,save)));
   await call(o,choose(await form('Planned boss','',next),'Save boss list'),{},next);
   const plan=await call(o,'view',{},next);
   check('a future board allows planning but has no kill controls and cannot affect a different date',
     has(plan,'Planned boss')&&!has(plan,'Update 1')&&!has(await call(r),'Planned boss'));
   const full=Array.from({length:20},(_,i)=>('Encounter '+i+' ').padEnd(44,'Ω')).join('\n');
   await call(o,choose(await form(full),'Save boss list'));
   check('a full board stays within the Discord option limit',item(await open(o),'Choose an action').options.length===21);
   const change=choose(await call(o),'Update 2'),mark=choose(await call(o,change),'Set Skipped');
   await form('New draft','replace');
   const own=await copy(o.id),all=await copy(o.id,communityScopedExportPlan);
   check('both privacy paths include the creator’s boards and pending edit, excluding capability material',
     own.length===3&&has(own,'New draft')&&has(own,'Encounter 19')&&has(all,'Encounter 19')&&!has(own,'nonce')&&!has(own,'mac')&&!(await copy(r.id)).length);
   await db.prepare(`INSERT INTO site_settings(key,value,updated_by,updated_at)
     WITH RECURSIVE n(x) AS (VALUES(1) UNION ALL SELECT x+1 FROM n WHERE x<16)
     SELECT 'raid-tools343:boss357:board:copy'||x,value,updated_by,updated_at FROM n,site_settings WHERE key=?`).bind(board).run();
   const copied=await copy(o.id);
   check('a multipage account copy preserves all encounter names within the packed projection limit',
     copied.length===19&&copied.filter(c=>Array.isArray(c.bosses)&&c.bosses.length===20).length===17);
   await db.prepare("DELETE FROM site_settings WHERE key GLOB 'raid-tools343:boss357:board:copy*' AND updated_by=?").bind(o.id).run();
   await db.prepare('UPDATE community_events SET revision=revision+1 WHERE id=?').bind(id).run();
   const [changed]=await readCalendar219(env,o,id);
   check('event edits retire previous board results and approvals',
      await held(()=>call(o,mark))&&!has(await call(r,'view',{},changed),'Encounter 19'));
   await db.prepare("UPDATE community_events SET status='cancelled' WHERE id=?").bind(id).run();
   check('cancelled dates hold the tool',await held(()=>call(o,'view',{},changed)));
   await db.prepare("UPDATE community_events SET op_id='team316:private' WHERE id=?").bind(future).run();
   check('private team dates cannot use the guild board',await held(()=>call(r,'view',{},next)));
   await db.prepare("UPDATE site_settings SET updated_by=? WHERE key GLOB 'raid-tools343:boss357:*' AND updated_by=?").bind(erase,o.id).run();
   await clearSettingsAttribution348(env,erase).run();
   check('erasure forgets all stored encounter labels and pending drafts',
     !(await copy(erase)).length&&!await db.prepare("SELECT 1 FROM site_settings WHERE key GLOB 'raid-tools343:boss357:*'").first());
 }finally{
   await db.batch([db.prepare("DELETE FROM site_settings WHERE key GLOB 'raid-tools343:boss357:*' AND updated_by IN (?,?)").bind(o.id,erase),
     db.prepare('DELETE FROM community_events WHERE id IN (?,?)').bind(id,future)]);
 }
}
