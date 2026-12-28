import {cutoffSql332} from '../src/raid-signup-deadline332';
import {checkAttendanceLabels339} from './raid_attendance_labels339_runtime.mjs';
import {checkPoints339} from './raid_points339_runtime.mjs';
import {checkWebPlanning340} from './raid_web_planning340_runtime.mjs';
import {checkSchedule370} from './raid_schedule370_runtime.mjs';
import {checkLocalTime380} from './raid_local_time380_runtime.mjs';
import {checkWeeklyAvailability394} from './weekly_availability394_runtime.mjs';
import {checkInvites395} from './raid_invites395_runtime.mjs';
import {checkDivision394} from './raid_division394_runtime.mjs';
import {checkDiscordAssistants373} from './raid_discord_assistants373_runtime.mjs';
import {checkSignupPause341} from './raid_signup_pause341_runtime.mjs';
import {checkForum342} from './raid_forum342_runtime.mjs';
import {checkVisibility382} from './raid_visibility382_runtime.mjs';
import {raidAnnouncementRefresh375} from './raid_announcement_refresh375_runtime.mjs';
import {checkApplications417,applicationFixture417,finishApplication417} from './raid_applications417_runtime.mjs';
import {checkScheduling417} from './raid_scheduling417_runtime.mjs';
import {checkMoves416} from './raid_move416_runtime.mjs';
import {checkReview350} from './raid_review350_runtime.mjs';
import {checkClients350} from './raid_clients350_runtime.mjs';
import {checkReserves343} from './raid_reserves343_runtime.mjs';
import {checkImport343} from './raid_import343_runtime.mjs';
import {checkPending392} from './raid_pending392_runtime.mjs';
import {checkLockouts343} from './raid_lockouts343_runtime.mjs';
import {checkBosses357} from './raid_bosses357_runtime.mjs';
import {checkTemplates343} from './raid_templates343_runtime.mjs';
import {checkReadiness344} from './raid_readiness344_runtime.mjs';
import {checkRoster354} from './raid_roster354_runtime.mjs';
import {checkDesks356} from './raid_desks356_runtime.mjs';
import {checkGroups356} from './raid_groups356_runtime.mjs';
import {checkInbox356} from './raid_inbox356_runtime.mjs';
import {checkReference356} from './raid_reference356_runtime.mjs';
import {checkRaidSearch357} from './raid_search357_runtime.mjs';
import {checkDkp348} from './raid_points_dkp348_runtime.mjs';
import {checkArchive349} from './raid_archive349_runtime.mjs';
import {checkNative349} from './raid_native349_runtime.mjs';
import {checkDesign354} from './raid_design354_runtime.mjs';
import {checkProfiles349} from './raid_profiles349_runtime.mjs';
import {checkExchange349} from './raid_exchange349_runtime.mjs';
import {checkRollover349} from './raid_rollover349_runtime.mjs';
import {checkFeeds348} from './raid_feeds348_runtime.mjs';
import {checkWebhooks348} from './raid_webhooks348_runtime.mjs';
import {checkPrefs348} from './raid_preferences348_runtime.mjs';
import {checkExplorer348} from './raid_explorer348_runtime.mjs';
import {checkLayout348} from './raid_layout348_runtime.mjs';
import {checkTimers345} from './raid_timers345_runtime.mjs';
import {checkHistory345} from './raid_history345_runtime.mjs';
import {checkDraw345} from './raid_draw345_runtime.mjs';
import {checkUnsigned344} from './raid_unsigned344_runtime.mjs';
import {checkBoard343} from './raid_board343_runtime.mjs';
import {checkRaidResources343} from './raid_resources343_runtime.mjs';
import {checkRecurring343} from './raid_recurring343_runtime.mjs';
import {checkRaidDivisions341} from './raid_divisions341_runtime.mjs';
import {checkQuestions338} from './raid_signup_questions338_runtime.mjs';
import {checkSeries336} from './raid_series336_runtime.mjs';
import {checkSignupDetails333} from './raid_signup_details333_runtime.mjs';
import {checkTeamLabels339} from './raid_team_labels339_runtime.mjs';
import {checkTeamSeats335} from './raid_team_seats335_runtime.mjs';
import {checkTeamQuestions338} from './raid_team_questions338_runtime.mjs';
import {captureGuildActor219} from '../src/guild-command-authority219';
import {raidHub222,raidModal222} from '../src/raid-hub222';
import {checkRaidCards357} from './raid_display357_runtime.mjs';
import {checkRosterDetail357} from './raid_roster357_runtime.mjs';
import {checkPrivateTools341} from './raid_private_utilities341_runtime.mjs';
import {handleRaidComponent} from '../src/community-event-buttons';
import {assertGuildAnswer219,executeGuildCommand219} from '../src/guild-commands219';
import {ASMONGOLD_ID,OLYMPUS_FOREVER_ID,FOREVER_RAID_CHANNEL,VERIFY_APP_ID} from '../src/forever-discord';
import {CANONICAL_PROFILE233,CANONICAL_RANKS233} from '../src/canonical-ranks233';

async function verifiedRaidActors(base,officer,regular){
 const env={...base,GUILD_ID:ASMONGOLD_ID,SITE_GUILD_ID:ASMONGOLD_ID,INTROS_GUILD_ID:ASMONGOLD_ID,SITE_ADMINS:officer,
   FOREVER_RAID_CHANNEL_ID:FOREVER_RAID_CHANNEL,DISCORD_APP_ID:VERIFY_APP_ID,DISCORD_BOT_TOKEN:'synthetic-signup-deadline',
   CANONICAL_RANKS233:JSON.stringify({version:1,enabled:true,profile:CANONICAL_PROFILE233,guildId:ASMONGOLD_ID,ranks:CANONICAL_RANKS233.map(r=>({...r,permissions:'0'}))})};
 const db=env.DB,at=Math.floor(Date.now()/1000);
 const old=await db.prepare('SELECT guid,verified_at FROM characters WHERE discord_id IN(?,?)').bind(officer,regular).all();
 await db.prepare('UPDATE characters SET verified_at=? WHERE discord_id IN(?,?)').bind(at,officer,regular).run();
 async function actor(){
   const issued=Math.floor(Date.now()/1000);
   const capture=id=>captureGuildActor219(env,{type:2,data:{name:'raid'},guild_id:OLYMPUS_FOREVER_ID,member:{user:{id}}},issued,issued);
   const [o,r]=await Promise.all([capture(officer),capture(regular)]);
   return {o,r};
 }
 const restore=()=>db.batch(old.results.map(c=>db.prepare('UPDATE characters SET verified_at=? WHERE guid=?').bind(c.verified_at,c.guid)));
 return {env,db,at,actor,restore};
}
export async function checkCardInteractions401(base,check,api,officerCookie,regularCookie,officer,regular){
 const {env,actor,restore}=await verifiedRaidActors(base,officer,regular);
 try{
   let {o,r}=await actor();
   await checkScheduling417({env,check,api,officerCookie,regularCookie,o,r});
   ({o,r}=await actor());
   await checkApplications417({env,check,api,officerCookie,regularCookie,o,r});
   ({o,r}=await actor());
   await checkMoves416({env,check,api,officerCookie,regularCookie,o,r});
   ({o,r}=await actor());
   await raidAnnouncementRefresh375({env,ok:check,api,officerCookie,regularCookie,o,r});
   ({o,r}=await actor());
   await checkVisibility382(env,check,api,officerCookie,regularCookie,o,r);
 }finally{await restore();}
}
export async function checkWebsiteRaidActions340(base,check,api,officerCookie,regularCookie,officer,regular,team,teamForm,feedFetch){
 const {env,restore,actor}=await verifiedRaidActors(base,officer,regular);
 let {o,r}=await actor();
 try{
   await checkInvites395({env,check,api,regularCookie,officerCookie,o,r});
   ({o,r}=await actor());
   const home=await raidHub222(env,o,{type:2,guild_id:OLYMPUS_FOREVER_ID,data:{name:'raid',options:[{type:1,name:'hub'}]}});
   assertGuildAnswer219(home);
   await checkPrivateTools341(env,check,o,r,home);
   await checkRaidCards357(env,check,o,r,api,regularCookie);
   await checkRosterDetail357(env,check,o,r,api,regularCookie,officerCookie);
   await checkWebPlanning340(env,check,api,officerCookie,regularCookie,o,r);
   await checkSchedule370(env,check,api,officerCookie,regularCookie,r);
   ({o,r}=await actor());
   await checkLocalTime380(env,check,o,r,api,regularCookie);
   await checkWeeklyAvailability394({env,check,api,officerCookie,regularCookie,o,r});
   await checkDivision394({env,check,api,regularCookie,officerCookie,o,r});
   ({o,r}=await actor());
   await checkDiscordAssistants373(env,check,o,r);
   await checkForum342(env,check,api,officerCookie,regularCookie,o,r);
   ({o,r}=await actor());
   await checkReserves343(env,check,o,r);
   await checkImport343(env,check,api,officerCookie,regularCookie,o,r);
   await checkPending392(env,check,api,officerCookie,regularCookie,o,r);
   await checkLockouts343(env,check,o,r);
   await checkBosses357(env,check,o,r,api,officerCookie,regularCookie);
   await checkUnsigned344(env,check,o,r);
   await checkTimers345(env,check,o,r);
   ({o,r}=await actor());
   await checkPrefs348(env,check,o,r);
   await checkExplorer348(env,check,o,r);
   await checkLayout348(env,check,o,r);
   await checkHistory345(env,check,o,r);
   // The draw starts its own interaction. Do not charge the unrelated
   // history/lockout scenarios against its actual three-minute lifetime.
   ({o,r}=await actor());
   await checkDraw345(env,check,o,r);
   await checkFeeds348(env,check,o,r,feedFetch);
   // A fresh interaction starts the second set of independent scenarios.
   // Keep the original production clock and the three-minute control lifetime.
   ({o,r}=await actor());
   await checkArchive349(env,check,o,r,api,officerCookie,regularCookie);
   await checkNative349(env,check,o,r,api,officerCookie,regularCookie);
   await checkProfiles349(env,check,o,r,api,officerCookie,regularCookie);
   ({o,r}=await actor());
   await checkDesign354(env,check,o,r,api,officerCookie,regularCookie);
   await checkClients350(env,check,o,r,api,officerCookie,regularCookie);
   await checkReview350(env,check,o,r,api,officerCookie,regularCookie);
   await checkExchange349(env,check,o,r,api,officerCookie,regularCookie);
   await checkRollover349(env,check,o,r,api,officerCookie,regularCookie);
   ({o,r}=await actor());
   await checkDkp348(env,check,o,r,api,officerCookie,regularCookie);
   await checkRoster354(env,check,o,r,api,officerCookie,regularCookie);
   await checkWebhooks348(env,check,o,r);
   ({o,r}=await actor());
   await checkDesks356(env,check,o,r,api,officerCookie,regularCookie);
   await checkGroups356(env,check,o,r);
   await checkInbox356(env,check,o,r,api,officerCookie,regularCookie);
   await checkReference356(env,check,o,r,api,regularCookie);
   await checkRaidSearch357(env,check,o,r);
   ({o,r}=await actor());
   await checkTemplates343(env,check,o,r);
   await checkBoard343(env,check,o,r);
   await checkRaidResources343(env,check,o,r);
   await checkReadiness344(env,check,o,r,api,officerCookie,regularCookie);
   await checkRecurring343(env,check,o,r,api,officerCookie);
   await checkSignupPause341(env,check,api,officerCookie,regularCookie,o,r);
   await checkTeamSeats335(env,check,api,officerCookie,regularCookie,o,r,team,teamForm,true);
   await checkRaidDivisions341(env,check,api,officerCookie,regularCookie,o,r,team,teamForm);
 }finally{await restore();}
}
export async function checkSignupDeadline332(base,check,api,officerCookie,regularCookie,officer,regular,team,teamForm){
 const {env,db,at,actor:openActions,restore}=await verifiedRaidActors(base,officer,regular);
 const {o,r}=await openActions();
 const id='signupDeadline332'.padEnd(22,'z');
 const native=async(a,type,data)=>{const res=await raidHub222(env,a,{type,guild_id:OLYMPUS_FOREVER_ID,data});assertGuildAnswer219(res);return res;};
 const components=p=>p.components.flatMap(r=>r.components);
 const ctl=(a,action,id,rev)=>['r222',a.id,a.deadline,action,id,rev,1].join(':');
 const click=(a,custom_id,choice)=>native(a,3,{custom_id,component_type:choice?3:2,...(choice?{values:[choice]}:{})});
 const change=async(a,custom_id,minutes)=>{
   const form=raidModal222({type:3,guild_id:OLYMPUS_FOREVER_ID,data:{custom_id,component_type:2}},a);
   if(form.type!==9||form.data.components.length!==1)throw Error('Deadline modal missing');
   return native(a,5,{custom_id:form.data.custom_id,components:[{type:1,components:[{type:4,custom_id:'minutes',value:minutes}]}]});
 };
 const upcoming=await db.prepare("SELECT id FROM community_events WHERE status='scheduled' AND op_id NOT LIKE 'team316:%' AND starts_at>?").bind(at).all();
 for(const e of upcoming.results)await db.prepare("UPDATE community_events SET status='cancelled' WHERE id=?").bind(e.id).run();
 const fullHub={type:2,guild_id:OLYMPUS_FOREVER_ID,data:{name:'raid',options:[{type:1,name:'hub'}]}};
 const empty=await raidHub222(env,o,fullHub);assertGuildAnswer219(empty);
 await checkPrivateTools341(env,check,o,r,empty);
 const list=await executeGuildCommand219(env,o,{...fullHub,data:{name:'event',options:[{type:1,name:'list'}]}});assertGuildAnswer219(list);
 const original=await captureGuildActor219(base,{guild_id:base.GUILD_ID,member:{user:{id:officer}}},at,at);
 const source=await raidHub222(base,original,{...fullHub,guild_id:base.GUILD_ID});assertGuildAnswer219(source);
 const forum='https://discord.com/channels/1578862258392408185/1578862259348832438';
 const hasForum=view=>components(view).some(b=>b.type===2&&b.style===5&&b.url===forum&&!b.custom_id);
 check('empty Forever raid hub and list distinguish Olympus events and open the existing native forum alongside polls and exports; the source guild gets no forum link',
   empty.embeds[0].description.includes('No upcoming Olympus events')&&list.content.includes('No upcoming Olympus events')&&hasForum(empty)&&hasForum(list)&&
   components(empty).some(b=>b.label==='Availability polls')&&components(empty).some(b=>b.label==='My calendar (.ics)')&&!JSON.stringify(source).includes(forum));
 for(const e of upcoming.results)await db.prepare("UPDATE community_events SET status='scheduled' WHERE id=?").bind(e.id).run();
 await db.prepare(`INSERT INTO community_events(id,op_id,title,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)
 VALUES(?1,?1,'Deadline fixture',?2,60,?2+3600,?3,?4,?4,?2+86400)`).bind(id,at+3600,officer,at).run();
 const web=(body)=>api(regularCookie,'/events/rsvp',{eventId:id,...body},'PUT');
 const before=await web({revision:0,eventRevision:1,status:'yes',...applicationFixture417()});
 const card=await click(o,ctl(o,'event',id,1));
 const tools=await click(o,components(card).find(b=>b.label==='Organizer tools').custom_id);
 const menu=components(tools).find(b=>b.label==='Signup deadline…');
 const memberCard=await click(r,ctl(r,'event',id,1));
 check('guild deadline is organizer-only in the native card and older guild raids default to signup until start',
    !!menu&&!components(memberCard).some(b=>['Organizer tools','Signup deadline…'].includes(b.label))&&
    before.status===200&&before.data.event.signupClosesAt===before.data.event.startsAt);
 await change(r,menu.custom_id.replace(o.id,r.id),'120');
 const nativeUpdated=await change(o,menu.custom_id,'120');
 const late=await web({revision:1,status:'tentative'}),blocked=await click(r,ctl(r,'rsvp',id,2),'healer');
 const row=await db.prepare('SELECT status,revision FROM community_event_signups WHERE event_id=? AND discord_id=?').bind(id,regular).first();
 check('native manager sets the exact cutoff, D1 holds late website and Discord signups and preserves the prior answer/revision',
   nativeUpdated.content.includes('updated')&&late.status===409&&late.data.error==='signup_deadline_passed'&&blocked.content.includes('Signups have closed')&&row.status==='yes'&&row.revision===1
   &&components(blocked).find(c=>c.placeholder==='Your signup preference').options.every(x=>x.value==='absent'));
 const publicReply=await handleRaidComponent(env,{type:3,guild_id:OLYMPUS_FOREVER_ID,channel_id:FOREVER_RAID_CHANNEL,member:{user:{id:regular}},
   data:{component_type:2,custom_id:'raid:rsvp:'+id+':2:yes'}});
 const eventCommand=(sub,choice)=>({type:2,guild_id:OLYMPUS_FOREVER_ID,member:{user:{id:regular}},data:{name:'event',options:[{name:sub,type:1,
   options:[{name:'id',type:3,value:id},...(choice?[{name:'choice',type:3,value:choice}]:[])]}]}});
 const slash=await executeGuildCommand219(env,r,eventCommand('rsvp','healer')),roster=await executeGuildCommand219(env,r,eventCommand('roster'));
 check('posted notice and /event RSVP enforce the same cutoff and slash roster offers only withdrawal',
   (await publicReply.json()).data.content.includes('deadline has passed')&&slash.content.includes('Signups have closed')&&
   components(roster).filter(b=>b.custom_id?.startsWith('raid219:rsvp:')).map(b=>b.label).join(',')==='Absent');
 const edge=await db.prepare(`WITH e(id,starts_at) AS (VALUES(?1,?2+120*60)) SELECT ?2-1<${cutoffSql332()} AS before,
   ?2<${cutoffSql332()} AS atCutoff, ?2+1<${cutoffSql332()} AS after FROM e`).bind(id,at).first();
 check('cutoff uses whole seconds and excludes the exact cutoff second',edge.before===1&&edge.atCutoff===0&&edge.after===0);
 await db.prepare("UPDATE community_event_signups SET decision='bench',decision_revision=1 WHERE event_id=? AND discord_id=?").bind(id,regular).run();
 const assignments=await click(o,components(nativeUpdated).find(c=>c.label==='Assignments & waitlist').custom_id);
 const waiting=await click(o,components(assignments).find(c=>c.label==='Only officer waitlist').custom_id);
 const pick=components(waiting).find(c=>c.placeholder==='Choose a waitlisted signup');
 const decisionView=await click(o,pick.custom_id,pick.options[0].value);
 const decisionMenu=components(decisionView).find(c=>c.placeholder==='Set this signup’s officer decision');
 await click(o,decisionMenu.custom_id,decisionMenu.options.find(v=>v.label==='Offer seat for confirmation').value);
 const waitRow=await db.prepare('SELECT decision,status FROM community_event_signups WHERE event_id=? AND discord_id=?').bind(id,regular).first();
 check('officer can offer an existing waitlisted signup a seat after the member deadline, pending confirmation',pick.options.length===1&&pick.options[0].value===regular&&waitRow.decision==='accepted'&&waitRow.status==='tentative');
 const withdraw=await web({revision:1,status:'no'}),declined=await db.prepare('SELECT status,decision FROM community_event_signups WHERE event_id=? AND discord_id=?').bind(id,regular).first();
 check('withdrawals still succeed on the website and atomically free the assigned seat after the cutoff',withdraw.status===200&&declined.status==='no'&&declined.decision===null);
 let expired=false;try{await change(o,menu.custom_id,'0');}catch{expired=true;}
 const reset=await change(o,components(nativeUpdated).find(b=>b.label==='Signup deadline…').custom_id,'0'),again=await finishApplication417(env,r,await click(r,ctl(r,'rsvp',id,3),'tank'),'tank');
 check('stale organizer buttons cannot reopen signups, and a new native control can clear the deadline',expired&&reset.content.includes('updated')&&again.content.includes('was saved'));
 await checkSignupDetails333(env,check,o,r,id,3,(capacity,revision)=>api(officerCookie,'/events/update',{eventId:id,revision,capacity},'POST',env),{api,regularCookie,officerCookie});
 const mk=await api(regularCookie,team,{...teamForm,opId:'D'.repeat(22),occurrences:1});
 const occurrence=mk.data.eventIds[0],historic=(await api(officerCookie,team+'?eventId='+occurrence)).data.events[0];
 const invitation=await api(officerCookie,team,{action:'rsvp',eventId:occurrence,revision:1,rsvpRevision:0,answer:'confirmed'});
 const teamCtl=(a,which,rev)=>['r222',a.id,a.deadline,'t330',which,occurrence,rev,1].join(':');
 const managerCard=await click(r,teamCtl(r,'event',1)),teamDeadline=components(managerCard).find(b=>b.label==='Signup deadline…');
 const denied=await api(officerCookie,team,{action:'deadline',eventId:occurrence,revision:1,minutes:5000});
 const teamSaved=await change(r,teamDeadline.custom_id,'5000'),closed=(await api(officerCookie,team+'?eventId='+occurrence)).data.events[0];
 const lateTeam=await api(officerCookie,team,{action:'rsvp',eventId:occurrence,revision:2,rsvpRevision:1,answer:'late'});
 const invitedCard=await click(o,teamCtl(o,'event',2)),select=components(invitedCard).find(b=>b.placeholder==='Your team raid RSVP');
 const teamWithdraw=await click(o,select.custom_id,select.options[0].value);
 const teamAfter=(await api(officerCookie,team+'?eventId='+occurrence)).data.events[0];
 check('only the team manager can set the private occurrence cutoff, late team RSVP is held and Discord still withdraws with one action',
   !!teamDeadline&&invitation.status===200&&denied.status===409&&teamSaved.content.includes('updated')&&closed.signupClosesAt===historic.startsAt-5000*60
   &&lateTeam.status===409&&lateTeam.data.error==='signup_deadline_passed'&&select.options.length===1&&select.options[0].value==='unavailable:1'
   &&teamWithdraw.content.includes('saved')&&teamAfter.answer==='unavailable');
 await db.batch([db.prepare('DELETE FROM community_event_signups WHERE event_id IN(?,?)').bind(id,occurrence),
   db.prepare('DELETE FROM community_event_changes WHERE event_id IN(?,?)').bind(id,occurrence),db.prepare('DELETE FROM community_events WHERE id IN(?,?)').bind(id,occurrence)]);
 await checkTeamSeats335(env,check,api,officerCookie,regularCookie,o,r,team,teamForm);
 await checkTeamLabels339(env,check,api,regularCookie,officerCookie,r,o,team,teamForm);
 await checkTeamQuestions338(env,check,o,r,team,teamForm.localStart);
 await checkSeries336(env,check,o,r);
 await checkQuestions338(env,check,o,r);
 await checkAttendanceLabels339(env,check,o,r);
 await checkPoints339(env,check,o,r);
 await restore();
}
