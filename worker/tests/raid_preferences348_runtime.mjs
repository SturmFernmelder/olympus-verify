import {readCalendar219} from '../src/guild-calendar219';
import {captureGuildActor219} from '../src/guild-command-authority219';
import {DISCORD_BOT_OWNER_225} from '../src/discord-command-owner225';
import {raidHub222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {operations343} from '../src/raid-ops343';
import {brand348} from '../src/raid-brand348';
import {defaults348,forumIdle348,forumDefaultsSql348} from '../src/raid-preferences348';
import {clearSettingsAttribution348} from '../src/raid-feeds-data348';
import {mentionListSql} from '../src/community-event-reminders';
const held=async fn=>{try{await fn();return false;}catch{return true;}};
export async function checkPrefs348(env,check,o,r){
 const db=env.DB,id='preferences348'.padEnd(22,'p'),start=Math.floor(Date.now()/1000)+7200;
 const uid=DISCORD_BOT_OWNER_225,defaults='raid-defaults348:forever',preview='raid-tools343:defaults-preview';
 const cfg={...env,SITE_ADMINS:uid,DISCORD_BOT_TOKEN:'synthetic-brand348',ASSETS:{fetch: async url=>
    new Response(new Uint8Array([1,2,3]),{headers:{'Content-Type':url.endsWith('olympus-icon.png')?'image/png':'image/webp'}})}};
 const hadMember=!!await db.prepare("SELECT 1 FROM members WHERE discord_id=?").bind(uid).first();
 const existed=!!await db.prepare('SELECT 1 FROM site_users WHERE discord_id=?').bind(uid).first();
 await db.prepare("INSERT INTO community_events(id,op_id,title,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until) VALUES(?1,?1,'Prefs',?2,60,?2+3600,?3,unixepoch(),unixepoch(),?2+86400)").bind(id,start,o.id).run();
 const [e]=await readCalendar219(env,o,id);
 try{
   const prefs=(a,v='view',fields={})=>operations343(env,a,e,'prefs',v,fields);
   const f={zone:'America/Chicago',lang:'de',date:'iso',clock:'12'};
   check('ordinary organizers cannot change server defaults or bot appearance',
    await held(()=>operations343(env,o,e,'settings','view',{}))&&await held(()=>brand348(env,o,e,'view')));
   check('invalid zones and unusable clocks rejected',await held(()=>prefs(r,'form',{...f,clock:'13'}))&&await held(()=>prefs(r,'form',{...f,zone:'bad zone'})));
   const old=(await prefs(r)).actions[0].value;
   await prefs(r,'form',f);
   const mine=await prefs(r),another=await prefs(o);
   check('private preferences are isolated and stale reset refused',mine.lines[0].includes(f.zone)&&
       !another.lines[0].includes(f.zone)&&await held(()=>prefs(r,old)));
   const timer=await operations343(env,r,e,'timers','form',{when:'2027-03-15 12:15',zone:''});
   check('saved timezone drives timer calculation without overriding explicit times',timer.lines.some(l=>l.includes('17:15:00 UTC')));
   await prefs(r,mine.actions[0].value);
   check('reset restores server zone',(await prefs(r)).lines[0].includes('UTC'));
   await prefs(r,'form',f);
   await clearSettingsAttribution348(env,r.id).run();
   check('erasure clears private preferences without touching other users',!(await prefs(r)).lines[0].includes(f.zone));
   const at=Math.floor(Date.now()/1000);
   const a=await captureGuildActor219(cfg,{type:2,data:{name:'raid'},guild_id:o.guild,member:{user:{id:uid}}},at,at);
   const settings=(v,fields={})=>defaults348(cfg,a,e,v,fields);
   const review=await settings('form',{...f,mentions:'accepted'});
   check('server preferences require an explicit owner review',!(await db.prepare('SELECT 1 FROM site_settings WHERE key=?').bind(defaults).first()));
   const commit=review.actions[0].value;
   await settings(commit);
   check('shared defaults apply and replay is held',(await prefs(o)).lines[0].includes(f.zone)&&await held(()=>settings(commit)));
   await db.prepare("INSERT INTO community_event_signups(event_id,discord_id,status,decision,rsvp_starts_at,updated_at,remind_mention) VALUES(?1,?2,'yes','bench',?3,unixepoch(),1),(?1,?4,'yes','accepted',?3,unixepoch(),0)").bind(id,r.id,start,o.id).run();
   const mentions=async()=>JSON.parse(await db.prepare('SELECT '+mentionListSql(env)+' AS ids FROM (SELECT ? AS event_id) r').bind(id).first('ids'));
   check('accepted-only mode excludes bench and nonconsenting participants',(await mentions()).length===0);
   await db.prepare("UPDATE community_event_signups SET decision='accepted' WHERE event_id=? AND discord_id=?").bind(id,r.id).run();
   check('current accepted and consenting member remains eligible',(await mentions()).join()===r.id);
   const stale=async()=>{
     await db.prepare("UPDATE community_event_signups SET rsvp_starts_at=?-60 WHERE event_id=? AND discord_id=?").bind(start,id,r.id).run();
     const n=(await mentions()).length;
     await db.prepare("UPDATE community_event_signups SET rsvp_starts_at=? WHERE event_id=? AND discord_id=?").bind(start,id,r.id).run();
     return n===0;
   };
   check('rescheduled accepted seat does not mention a past reply',await stale());
   await settings((await settings('form',{mentions:'none'})).actions[0].value);
   check('owner can suppress all mentions',(await mentions()).length===0);
   const interval=async()=>forumIdle348(await db.prepare('SELECT '+forumDefaultsSql348+' AS cfg').first('cfg'));
   const idle=await settings('idle:4320');
   check('only the owner may preview a supported thread inactivity period',await held(()=>defaults348(env,o,e,'idle:60',{}))&&await held(()=>settings('idle:12'))&&await interval()===undefined);
   await settings(idle.actions[0].value);
   check('confirmed forum idle limit preserves the mention policy',await interval()===4320&&(await mentions()).length===0);
   const reset=await settings((await settings('view')).actions[0].value);
   await settings(reset.actions[0].value);
   check('reviewed server reset restores consent rules',await interval()===undefined&&(await mentions()).join()===r.id&&(await prefs(r)).lines[0].includes('UTC'));
   check('reset to consent still excludes prior-date answers',await stale());
   const brand=v=>brand348(cfg,a,e,v);
   for(const verb of ['avatar','banner','clearAvatar','clearBanner']){
     const control=(await brand(verb)).actions[0].value,result=await brand(control);
     check('scoped bot appearance '+verb+' confirms once and rejects replay',result.lines[0].includes('confirmed')&&await held(()=>brand(control)));
   }
   const again=async()=>brand((await brand('avatar')).actions[0].value);
   await again();
   const unchanged=await again();
   check('an unchanged avatar readback requires inspection and never reports a profile change',
     unchanged.lines[0].startsWith('No change confirmed')&&!(await brand('view')).actions.length&&await held(again));
   // Staff tools require a current guild character even for the bot owner.
   await db.batch([
     db.prepare("INSERT OR IGNORE INTO members(discord_id,banned) VALUES(?,0)").bind(uid),
     db.prepare("INSERT INTO characters(name_key,name,guid,discord_id,status,bound_at,verified_at) VALUES('menuprefs348','Menu fixture','Player-3485-CFFEABCD',?1,'member',?2,?2)").bind(uid,at)
   ]);
   const menu=await raidHub222(cfg,a,{type:3,guild_id:a.guild,data:{component_type:2,custom_id:['r222',a.id,a.deadline,'raidops',id,e.revision,1].join(':')}});
   assertGuildAnswer219(menu);
   check('full menu fits five Discord rows',menu.components.length<=5&&menu.components.every(c=>c.components.length<=5));
   const get=(m,label)=>m.components.flatMap(c=>c.components).find(b=>b.label===label);
   const next=get(menu,'More tools'),second=await raidHub222(cfg,a,{type:3,guild_id:a.guild,data:{component_type:2,custom_id:next.custom_id}});
   assertGuildAnswer219(second);
   check('all organizer tools are reachable through valid private menu pages',
     get(second,'Previous tools')&&get(second,'Forever bot appearance')&&get(second,'Raid card designer')&&get(second,'Roster explorer'));
   const mid=['r222',o.id,o.deadline,'raidops',id,e.revision,2].join(':');
   const regular=await raidHub222(env,o,{type:3,guild_id:o.guild,data:{component_type:2,custom_id:mid}});
   check('organizer menu excludes owner-only configuration',!get(regular,'Forever bot appearance')&&!get(regular,'Forever raid defaults')&&get(regular,'Roster explorer'));
 }finally{
   await db.prepare("DELETE FROM site_settings WHERE key IN (?,?) OR key GLOB 'raid-brand348:*' OR key GLOB 'raid-tools343:cleared348:*' OR key GLOB 'raid-tools343:prefs348:*'").bind(defaults,preview).run();
   await db.prepare('DELETE FROM community_event_signups WHERE event_id=?').bind(id).run();
   await db.prepare('DELETE FROM community_events WHERE id=?').bind(id).run();
   await db.prepare("DELETE FROM characters WHERE name_key='menuprefs348'").run();
   if(!hadMember)await db.prepare('DELETE FROM members WHERE discord_id=?').bind(uid).run();
   if(!existed)await db.batch([db.prepare('DELETE FROM site_users WHERE discord_id=?').bind(uid),db.prepare('DELETE FROM privacy_subjects WHERE subject_id=?').bind(uid)]);
 }
}
