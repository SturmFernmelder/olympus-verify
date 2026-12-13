import {operations343,tools343} from '../src/raid-ops343';
import {readCalendar219} from '../src/guild-calendar219';
import {raidHub222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {OpsInput343} from '../src/raid-ops-types343';
import {communityPackedExportPlan,communityScopedExportPlan} from '../src/community-data-registry';
import {clearSettingsAttribution348} from '../src/raid-feeds-data348';

const denied=async task=>{try{await task();return false;}catch(err){if(err instanceof OpsInput343)return true;throw err;}};
const action=(v,label)=>v.actions.find(x=>x.label===label).value;

export async function checkReference356(env,check,o,r,api,regularCookie){
 const db=env.DB,at=Math.floor(Date.now()/1000),start=at+7200;
 const id='link356'.padEnd(22,'a'),source='origin356'.padEnd(22,'b'),key='raid-tools343:locator356:'+id;
 const retiring='800000000000356003',hold='356b'.repeat(8);
 const copy=async (who,plan=communityPackedExportPlan)=>{
   const p=plan(env,who,['raid_teams']);
   return p.shape(await db.batch(p.statements)).raid_teams.records.find(x=>x.entry==='raidBookmarks')?.value??[];
 };
 const event=(eventId,title)=>db.prepare(`INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)
    VALUES(?1,?1,?2,'Organizer memo',?3,60,?3+3600,?4,?5,?5,?3+86400)`).bind(eventId,title,start,o.id,at);
 const original=()=>db.prepare(`SELECT s.status,s.decision,a.answers_json FROM community_event_signups s
    JOIN raid_signup_answers338 a ON a.event_id=s.event_id AND a.discord_id=s.discord_id WHERE s.event_id=? AND s.discord_id=?`).bind(id,r.id).first();
 try{
   await db.batch([event(id,'Forever practice'),event(source,'Different raid'),
     db.prepare(`INSERT INTO community_event_signups(event_id,discord_id,status,decision,rsvp_starts_at,updated_at)
       VALUES(?,?,'yes','accepted',?,?)`).bind(id,r.id,start,at),
     db.prepare("INSERT INTO raid_signup_answers338 VALUES(?,?,?,'[\"private reply\"]',1)").bind(id,r.id,start)]);
   const [date]=await readCalendar219(env,o,id),[from]=await readCalendar219(env,r,source);
   const run=(actor,event,value='view',fields={})=>operations343(env,actor,event,'reference',value,fields);
   const manage=value=>run(o,date,value),mine=value=>run(r,from,value),find=code=>run(r,from,'form',{code});
   const reply=await raidHub222(env,o,{type:3,guild_id:o.guild,data:{component_type:2,
     custom_id:['r222',o.id,o.deadline,'opsview',id,1,tools343.findIndex(t=>t.key==='reference')+1].join(':')}});
   assertGuildAnswer219(reply);
   const set=reply.components[0].components[0].options.find(x=>x.label==='Set shortcut').value;
   const first=(await manage(set)).copy,show=await manage();
   check('only organizers can issue or view a Forever shortcut and the confirmation is single-use',
     /^F-[A-F0-9]{12}$/.test(first)&&show.copy===first&&!(await run(r,date)).copy&&
     await denied(()=>run(r,date,set))&&await denied(()=>manage(set))&&await denied(()=>find('not-a-link')));
   const stale=action(await find(first),'Save to Watch');
   const code=(await manage(action(show,'Rotate shortcut'))).copy;
   check('rotation retires the previous locator and the pending save that used it',
     code!==first&&await denied(()=>find(first))&&await denied(()=>mine(stale))&&await denied(()=>mine('open:'+id)));
   const planner='/raid-planning',member=(await api(regularCookie,planner+'?view=signup&event='+source,null,'GET',env)).data;
   const site=(value,fields={})=>api(regularCookie,planner,{action:'operation343',event:source,revision:1,viewer:member.viewer,tool:'reference',value,fields},'POST',env);
   const found=await site('form',{code:code.toLowerCase()}),link=new URL(found.data.links[0].url);
   check('the signed-in planner resolves the code to the original guild date without exposing private information',
     found.status===200&&member.tools.some(t=>t.key==='reference')&&link.host===env.SITE_HOST&&link.searchParams.get('to')==='community/calendar/'+id&&
     !JSON.stringify(found.data).includes('private reply')&&!JSON.stringify(found.data).includes('Organizer memo')&&!link.href.includes(code));
   const save=action(found.data,'Save to Watch');
   const saved=await site(save),list=await mine('lists');
   check('a calendar bookmark is personal across website and Discord and cannot be copied or replayed',
     saved.status===200&&list.lines.some(l=>l.includes('Watch')&&l.includes('Forever practice'))&&
     !(await manage('lists')).lines.some(l=>l.includes('Forever practice'))&&await denied(()=>manage('open:'+id))&&
     (await site(save)).status!==200);
   const open=list.actions.find(x=>x.label.includes('Forever practice')).value;
   const expected=[{eventId:id,starts:start,list:'Watch',retain:start}];
   check('both privacy copies contain only the owner’s saved list, event and dates',
     JSON.stringify(await copy(r.id))===JSON.stringify(expected)&&JSON.stringify(await copy(r.id,communityScopedExportPlan))===JSON.stringify(expected)&&
     !(await copy(o.id)).length);
   await db.prepare("INSERT INTO privacy_serving_jobs(operation_id,subject_id,subject_generation,request_digest,original_session_version,original_session_expires,state,created_at,retain_until) VALUES(?,?,?,?,1,unixepoch()+600,'waiting_role',unixepoch(),unixepoch()+31622400)")
     .bind(hold,r.id,r.generation??'a'.repeat(32),'c'.repeat(64)).run();
   check('a privacy hold stops shortcut, list and date reads even with a previously admitted account',
     await denied(()=>find(code))&&await denied(()=>mine('lists'))&&await denied(()=>mine(open)));
   await db.prepare('DELETE FROM privacy_serving_jobs WHERE operation_id=?').bind(hold).run();
   const view=await mine(open),move=action(view,'Move to Plan'),other=action(view,'Move to Favorites');
   const race=await Promise.allSettled([mine(move),mine(other)]),after=await mine('lists'),kept=await original();
   check('racing list moves leave one bookmark and preserve the original response, accepted seat and answers',
     race.filter(x=>x.status==='fulfilled').length===1&&race.some(x=>x.reason instanceof OpsInput343)&&
     after.lines.length===2&&!after.lines[1].includes('Watch')&&kept.status==='yes'&&kept.decision==='accepted'&&kept.answers_json==='["private reply"]'&&
     !await db.prepare('SELECT 1 FROM community_event_signups WHERE event_id=?').bind(source).first());
   await manage(action(await manage(),'Revoke shortcut'));
   check('revocation stops new lookups while an existing personal bookmark still opens the original calendar',
     await denied(()=>find(code))&&!(await manage()).copy&&(await mine(open)).links[0].url===link.href);
   const newest=(await manage(action(await manage(),'Set shortcut'))).copy;
   const before=action(await mine(open),'Move to Watch');
   await db.prepare('UPDATE community_events SET revision=revision+1 WHERE id=?').bind(id).run();
   check('an event edit invalidates a locator and a pending list change',await denied(()=>find(newest))&&await denied(()=>mine(before)));
   await db.prepare("UPDATE community_events SET op_id='team316:'||id,title='Private team' WHERE id=?").bind(id).run();
   const unavailable=await mine(open);
   check('a hidden date stops disclosing event details or offering links but the reader can still remove a stale bookmark',
     !unavailable.links.length&&!JSON.stringify([unavailable,await mine('lists')]).includes('Private team')&&
     !!await mine(action(unavailable,'Remove from my lists'))&&(await mine('lists')).lines.length===1&&await denied(()=>mine(open))&&
     !(await copy(r.id)).length);
   // Isolate the scrub from the other workflows using the regular reader.
   await mine(action(await mine(),'Save to Plan'));
   const pattern='raid-tools343:bookmark356:*:'+source;
   await db.prepare('UPDATE site_settings SET updated_by=? WHERE key GLOB ? AND updated_by=?').bind(retiring,pattern,r.id).run();
   const beforeScrub=await copy(retiring);
   await clearSettingsAttribution348(env,retiring).run();
   check('terminal erasure clears the bookmark and its original account key',
     beforeScrub.length===1&&!(await copy(retiring)).length&&!await db.prepare('SELECT 1 FROM site_settings WHERE key GLOB ?').bind(pattern).first());
 }finally{
   await db.batch([db.prepare("DELETE FROM site_settings WHERE key=? OR key GLOB ? OR key GLOB ?").bind(key,'raid-tools343:bookmark356:*:'+id,'raid-tools343:bookmark356:*:'+source),
     db.prepare('DELETE FROM privacy_serving_jobs WHERE operation_id=?').bind(hold),
     db.prepare('DELETE FROM raid_signup_answers338 WHERE event_id=?').bind(id),
     db.prepare('DELETE FROM community_event_signups WHERE event_id IN (?,?)').bind(id,source),
     db.prepare('DELETE FROM community_events WHERE id IN (?,?)').bind(id,source)]);
 }
}
