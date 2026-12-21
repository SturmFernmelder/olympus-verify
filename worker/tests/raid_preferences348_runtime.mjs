export const ownerFixture348='synthetic-brand348';
import {notificationTargets355} from '../src/raid-notify354';
import {effective348} from '../src/raid-preferences348';
import {override355,alertMinutes355} from '../src/raid-options355';
import {readCalendar219} from '../src/guild-calendar219';
import {captureGuildActor219} from '../src/guild-command-authority219';
import {DISCORD_BOT_OWNER_225} from '../src/discord-command-owner225';
import {raidHub222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {operations343} from '../src/raid-ops343';
import {policy354,notifications354,absence354,absenceTotals354} from '../src/raid-notify354';
import {brand348} from '../src/raid-brand348';
import {defaults348,forumIdle348,forumDefaultsSql348} from '../src/raid-preferences348';
import {clearSettingsAttribution348} from '../src/raid-feeds-data348';
import {mentionListSql} from '../src/community-event-reminders';
const held=async fn=>{try{await fn();return false;}catch{return true;}};
export async function checkPrefs348(env,check,o,r){
 const db=env.DB,id='preferences348'.padEnd(22,'p'),start=Math.floor(Date.now()/1000)+7200;
 const uid=DISCORD_BOT_OWNER_225,defaults='raid-defaults348:forever',preview='raid-tools343:defaults-preview';
 const cfg={...env,SITE_ADMINS:uid,DISCORD_BOT_TOKEN:ownerFixture348,ASSETS:{fetch: async url=>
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
   const translated=await raidHub222(env,r,{type:3,guild_id:r.guild,data:{component_type:2,custom_id:['r222',r.id,r.deadline,'event',id,e.revision,1].join(':')}});
   assertGuildAnswer219(translated);
   check('localized signup menu keeps canonical RSVP values',mine.lines.some(x=>x.includes('Heiler'))&&
     translated.components.some(row=>row.components.some(c=>c.options?.some(opt=>opt.label==='Heiler'&&opt.value==='healer'))));
   const timer=await operations343(env,r,e,'timers','form',{when:'2027-03-15 12:15',zone:''});
   check('saved timezone drives timer calculation without overriding explicit times',timer.lines.some(l=>l.includes('17:15:00 UTC')));
   await prefs(r,mine.actions[0].value);
   check('reset restores server zone',(await prefs(r)).lines[0].includes('UTC'));
   await prefs(r,'form',f);
   await clearSettingsAttribution348(env,r.id).run();
   check('erasure clears private preferences without touching other users',!(await prefs(r)).lines[0].includes(f.zone));
   const mine354=(v,actor=r)=>absence354(env,actor,e,v);
   await db.prepare("INSERT INTO community_event_signups(event_id,discord_id,status,rsvp_starts_at,updated_at,write_nonce) VALUES(?1,?2,'no',?3,unixepoch(),'absence354')").bind(id,r.id,start).run();
   const language=(await prefs(r)).actions.find(x=>x.label.endsWith('(de)')).value;
   await prefs(r,language);
   const localized=await mine354('view');
   check('signed language choice localizes absence choices and resists replay',
     localized.title==='Meine Abwesenheit'&&localized.actions[0].label==='Terminkonflikt'&&await held(()=>prefs(r,language)));
   await prefs(r,(await prefs(r)).actions[0].value);
   const absence=(await mine354('view')).actions[0].value;
   await mine354(absence);
   check('anonymous absence totals bind to an existing withdrawal and cannot cross actors',await absenceTotals354(env,o,e)==='Schedule conflict 1'&&await held(()=>mine354(absence,o))&&await held(()=>mine354(absence)));
   await db.prepare("UPDATE community_event_signups SET write_nonce='different354' WHERE event_id=? AND discord_id=?").bind(id,r.id).run();
   check('newer replies detach stale absence responses',!(await absenceTotals354(env,o,e)));
   await db.prepare("DELETE FROM community_event_signups WHERE event_id=? AND discord_id=?").bind(id,r.id).run();
   const at=Math.floor(Date.now()/1000);
   const a=await captureGuildActor219(cfg,{type:2,data:{name:'raid'},guild_id:o.guild,member:{user:{id:uid}}},at,at);
   const notify=(v,fields={},actor=a)=>notifications354(cfg,actor,e,v,fields);
   const opt={roles:o.id,alarms:'90,30',archive:'43'};
   check('only owner can inspect/edit role follow-up policy and unsafe intervals are refused',await held(()=>notify('view',{},o))&&await held(()=>notify('form',{...opt,archive:'10081'}))&&await held(()=>notify('form',{...opt,roles:a.guild})));
   const policyDraft=await notify('form',opt);
   check('follow-up policy stays off during preview',!(await policy354(cfg)).policy.roles.length);
   const apply=policyDraft.actions[0].value;
   await notify(apply);
   const firstPolicy=(await policy354(cfg)).policy;
   check('policy confirmation stores role, alarm and delay, no replay',firstPolicy.roles[0]===o.id&&firstPolicy.alarms.join()==='90,30'&&firstPolicy.archive===43&&await held(()=>notify(apply)));
   const audience=(await notify('audience:roles')).actions[0].value;
   await notify(audience);
   const roleRemoval=(await notify('omit:'+o.id)).actions[0].value;
   check('a role audience can be configured without replacing other defaults',
     (await policy354(cfg)).policy.trigger==='roles'&&(await policy354(cfg)).policy.alarms.join()==='90,30'&&await held(()=>notify(audience)));
   await notify((await notify('audience:reply')).actions[0].value);
   check('fresh policy supersedes a pending individual role removal',await held(()=>notify(roleRemoval)));
   const advanced=(v,fields={},actor=o)=>operations343(env,actor,e,'advanced',v,fields);
   const overrides={lang:'fr',roles:o.id,alarms:'90,20',trigger:'roles',specs:'2'};
   check('raid overrides require organizer access and owner-approved role IDs',
     await held(()=>advanced('view',{},r))&&await held(()=>advanced('form',{...overrides,roles:r.id}))&&
     await held(()=>advanced('form',{...overrides,specs:'4'})));
   const review355=(await advanced('form',overrides)).actions[0].value;
   const state355=()=>override355(env,e);
   check('date settings preview is private and does not apply changes',(await state355()).lang===undefined);
   await advanced(review355);
   const d=await state355(),reply={status:'yes',decision:'accepted',role:'healer'};
   check('the selected date combines language, spec limits and role-specific alert settings',
     (await effective348(env,r,e)).lang==='fr'&&(await effective348(env,r)).lang==='en'&&
     d.specs===2&&alertMinutes355(d,[10],reply,true).join()==='90,20'&&!alertMinutes355(d,[10],reply,false).length&&
     !alertMinutes355(d,[10],{...reply,status:'no'},true).length&&await held(()=>advanced(review355)));
   const privateMenu=await raidHub222(env,r,{type:3,guild_id:r.guild,data:{component_type:2,custom_id:['r222',r.id,r.deadline,'event',id,e.revision,1].join(':')}});
   assertGuildAnswer219(privateMenu);
   check('date-specific localized RSVP descriptions retain the original reply choices',
     privateMenu.components.some(row=>row.components.some(c=>c.placeholder==='Votre inscription'&&
       c.options.some(opt=>opt.label==='Soigneur'&&opt.value==='healer'&&opt.description.startsWith('La direction')))));
   const onlyTanks=await advanced('audience:tank');
   check('the one-field date edit retains settings and requires explicit confirmation',
     (await state355()).trigger==='roles'&&onlyTanks.lines.some(l=>l.includes('Alert trigger · tank')));
   await advanced(onlyTanks.actions[0].value);
   const narrowed=await state355();
   check('date audience edits preserve custom alerts, roles and spec limits',
      narrowed.trigger==='tank'&&narrowed.roles.join()===d.roles.join()&&narrowed.alarms.join()==='90,20'&&narrowed.specs===2);
   await advanced((await advanced('audience:roles')).actions[0].value);
   await advanced((await advanced('reset:lang')).actions[0].value);
   check('resetting language preserves the remaining overrides',!(await state355()).lang&&(await state355()).specs===2);
   const pending355=(await advanced('reset:all')).actions[0].value;
   await notify((await notify('roles')).actions[0].value);
   check('withdrawing shared role policy removes targets and invalidates the old date preview',
     !(await notificationTargets355(env,e)).length&&await held(()=>advanced(pending355)));
   await advanced((await advanced('reset:all')).actions[0].value);
   check('the whole date can return to inherited settings',Object.keys(await state355()).length===0);
   check('role reset preserves alarm selection',!(await policy354(cfg)).policy.roles.length&&(await policy354(cfg)).policy.archive===43);
   await notify((await notify('reset')).actions[0].value);
   check('notification reset restores default alarms',(await policy354(cfg)).policy.alarms.join()==='1440,60,15');
   const settings=(v,fields={})=>defaults348(cfg,a,e,v,fields);
   // Staff tools require a current guild character even for the bot owner.
   await db.batch([
     db.prepare("INSERT OR IGNORE INTO members(discord_id,banned) VALUES(?,0)").bind(uid),
     db.prepare("INSERT INTO characters(name_key,name,guid,discord_id,status,bound_at,verified_at) VALUES('menuprefs348','Menu fixture','Player-3485-CFFEABCD',?1,'member',?2,?2)").bind(uid,at)
   ]);
   const transfer=(v,fields={},actor=a)=>operations343(cfg,actor,e,'settingsfile',v,fields);
   const summary=await transfer('view'),document=JSON.parse(summary.copy);
   check('owner can review both policy groups and export only known defaults',summary.lines.some(x=>x.includes('New alert calendars'))&&
     Object.keys(document).sort().join(',')==='alarms,archive,clock,date,idle,lang,mentions,roles,version,zone'&&await held(()=>transfer('view',{},o)));
   const loadFile=extra=>transfer('form',{file:JSON.stringify({...document,...extra})});
   check('settings imports reject extra capability fields and invalid defaults',await held(()=>loadFile({roles:[]}))&&
     await held(()=>loadFile({version:2}))&&await held(()=>loadFile({idle:'3'}))&&await held(()=>loadFile({mentions:'everyone'})));
   const review=await loadFile({...f,mentions:'accepted',archive:'90',alarms:'45,10'});
   check('server preferences require an explicit owner review',!(await db.prepare('SELECT 1 FROM site_settings WHERE key=?').bind(defaults).first()));
   const commit=review.actions[0].value;
   await transfer(commit);
   const loaded=JSON.parse((await transfer('view')).copy);
   check('both defaults applied in one action, replay refused',loaded.archive==='90'&&loaded.alarms==='45,10'&&loaded.lang==='de'&&await held(()=>transfer(commit)));
   await transfer((await loadFile({...loaded,version:2,trigger:'tank'})).actions[0].value);
   const adaptive403=JSON.parse((await transfer('view')).copy);
   await transfer((await transfer('reset:trigger')).actions[0].value);
   const after403=JSON.parse((await transfer('view')).copy);
   check('adaptive audience round-trips via version 2 and an individual reset keeps the original nine settings',
     adaptive403.version===2&&adaptive403.trigger==='tank'&&JSON.stringify(after403)===JSON.stringify(loaded));
   const staleReset=(await transfer('reset')).actions[0].value;
   await notify((await notify('reset')).actions[0].value);
   check('any intervening notification update prevents resetting either group',await held(()=>transfer(staleReset))&&JSON.parse((await transfer('view')).copy).lang==='de');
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
   const resetShared=(await transfer('reset')).actions[0].value;
   await transfer(resetShared);
   const restored=JSON.parse((await transfer('view')).copy);
   check('owner reviewed reset restores both sets',restored.lang==='en'&&restored.idle==='channel'&&restored.alarms==='1440,60,15');
   await settings((await settings('idle:4320')).actions[0].value);
   const reset=await settings((await settings('view')).actions[0].value);
   await settings(reset.actions[0].value);
   check('reviewed server reset restores consent rules',await interval()===undefined&&(await mentions()).join()===r.id&&(await prefs(r)).lines[0].includes('UTC'));
   check('reset to consent still excludes prior-date answers',await stale());
   const brand=v=>brand348(cfg,a,e,v);
   for(const verb of ['avatar','banner','clearAvatar','clearBanner']){
     const control=(await brand(verb)).actions[0].value,result=await brand(control);
     check('scoped bot appearance '+verb+' confirms once and rejects replay',result.lines[0].includes('confirmed')&&await held(()=>brand(control)));
   }
   // Opaque black WebP frames prepared through the planner's canvas pipeline.
   const square='UklGRjoAAABXRUJQVlA4IC4AAACQAwCdASpAAEAAPm02mEkkIyKhIggAgA2JaQAAEDdTUAV4hbkAAP77nMAAAAAA';
   const wide='UklGRkYAAABXRUJQVlA4IDoAAADQBACdASqgAEAAPm02mUmkIyKhIMgAgA2JaQAABje6m+jahzjKAe6m+jahzjJ/oAD++5zAAAAAAAAA';
   const upload=(choice,webp)=>brand348(cfg,a,e,'form',{choice,webp,b:'',c:'',d:''});
   for(const [choice,frame,other,reset] of [['avatar',square,wide,'clearAvatar'],['banner',wide,square,'clearBanner']]){
     const before=await upload(choice,frame),confirm=before.copy;
     check('custom '+choice+' preview binds an exact image and rejects malformed or mis-sized uploads',confirm.startsWith(choice+':')&&
       await held(()=>upload(confirm,other))&&await held(()=>upload(confirm,frame.slice(0,-4)))&&
       await held(()=>upload(confirm,frame.slice(0,-4)+'AAAA'.replace(/A$/,'B')))&&
       await held(()=>upload(choice,'https://invalid.example/image'))&&!JSON.stringify(before).includes(frame));
     const result=await upload(confirm,frame);
     check('custom '+choice+' confirmed once in Forever and rechecked',result.lines[0].includes('confirmed')&&await held(()=>upload(confirm,frame)));
     await brand((await brand(reset)).actions[0].value);
   }
   const again=async()=>brand((await brand('avatar')).actions[0].value);
   await again();
   const unchanged=await again();
   check('an unchanged avatar readback requires inspection and never reports a profile change',
     unchanged.lines[0].startsWith('No change confirmed')&&!(await brand('view')).actions.length&&await held(again));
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
   await db.prepare("DELETE FROM site_settings WHERE key IN ('raid-notification354:forever','raid-tools343:notify-preview354','raid-tools343:shared-review354') OR key GLOB 'raid-tools343:absence354:*' OR key GLOB 'raid-tools343:advanced355:*' OR key GLOB 'raid-tools343:advreview355:*'").run();
   await db.prepare("DELETE FROM site_settings WHERE key IN (?,?) OR key GLOB 'raid-brand348:*' OR key GLOB 'raid-tools343:cleared348:*' OR key GLOB 'raid-tools343:prefs348:*'").bind(defaults,preview).run();
   await db.prepare('DELETE FROM community_event_signups WHERE event_id=?').bind(id).run();
   await db.prepare('DELETE FROM community_events WHERE id=?').bind(id).run();
   await db.prepare("DELETE FROM characters WHERE name_key='menuprefs348'").run();
   if(!hadMember)await db.prepare('DELETE FROM members WHERE discord_id=?').bind(uid).run();
   if(!existed)await db.batch([db.prepare('DELETE FROM site_users WHERE discord_id=?').bind(uid),db.prepare('DELETE FROM privacy_subjects WHERE subject_id=?').bind(uid)]);
 }
}
