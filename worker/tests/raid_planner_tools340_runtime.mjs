import worker from '../src/index.ts';
import guide from '../public/static/guides218.json';

// The two cookies come from the real site OAuth callbacks in the enclosing D1 fixture.
export async function checkWebPlannerTools340(base,check,fixture) {
 const {ctx,organizerCookie,attendeeCookie,organizer,attendee,source,teamEvent,overlapId,overlapWith,nativeTeamFile}=fixture;
 const env={...base,ASSETS:{fetch(request){
   if(new URL(request.url).pathname!=='/static/guides218.json')throw Error('unexpected asset');
   return Response.json(guide);
 }}};
 const path='https://guild.example/api/community/raid-planner/tools?';
 const request=(cookie,query)=>worker.fetch(new Request(path+query,{headers:cookie?{Cookie:cookie}:{}}),env,ctx);
 const data=async(cookie,query)=>{
   const r=await request(cookie,query);
   if(!r.ok)throw Error('Planner '+query.split('&')[0]+' read returned '+r.status+' '+await r.text());
   return r.json();
 };
 const room=async(action)=>{await(await fetch('https://discord.com/__fixture/availability',{headers:{Authorization:'Bot local-poll-fixture',action}})).json();};
 check('site planner requires the original browser session and rejects duplicate or unrelated queries',
    (await request(null,'view=calendar')).status===401&&(await request(organizerCookie,'view=conflicts&view=polls')).status===400&&
    (await request(organizerCookie,'view=roster&scope=team&event='+teamEvent+'&format=roster&discord_id='+organizer)).status===400);
 const items=(await data(organizerCookie,'view=preparation')).items;
 check('site planner searches the complete packaged guide with bounded names, effects and grades',
   items.length===guide.tools.consumables.length&&items.length>0&&items.every((x,i)=>x.name===guide.tools.consumables[i].name&&
   x.effect===guide.tools.consumables[i].effect&&Object.keys(x).sort().join(',')==='effect,grade,name'));
 const previousVersion=await env.DB.prepare('SELECT session_version FROM site_users WHERE discord_id=?').bind(organizer).first('session_version');
 try {
   const changedEnv={...env,ASSETS:{async fetch(request){
     await env.DB.prepare('UPDATE site_users SET session_version=session_version+1 WHERE discord_id=?').bind(organizer).run();
     return env.ASSETS.fetch(request);
   }}};
   const changed=await worker.fetch(new Request(path+'view=preparation',{headers:{Cookie:organizerCookie}}),changedEnv,ctx);
   check('a site session invalidated during the guide read cannot disclose even the staged response',!changed.ok&&!(await changed.text()).includes('"items"'));
 } finally { await env.DB.prepare('UPDATE site_users SET session_version=? WHERE discord_id=?').bind(previousVersion,organizer).run(); }
 const file=await request(organizerCookie,'view=calendar'),ics=await file.text(),uids=ics.match(/^UID:.+$/gm)??[];
 check('one private website ICS contains all of the member’s eligible pages and no account or contact details',
   file.status===200&&file.headers.get('Content-Type').includes('text/calendar')&&file.headers.get('Content-Disposition').includes('.ics"')&&
   file.headers.get('Cache-Control').includes('no-store')&&ics.split('BEGIN:VCALENDAR').length===2&&
   uids.length>=12&&new Set(uids).size===uids.length&&ics.includes('UID:'+teamEvent+'@')&&
   !['OUTSIDE-WEEK','DECLINED-PRIVATE','RESCHEDULED-PRIVATE','@example.test',organizer,attendee].some(x=>ics.includes(x)),{status:file.status});
 const other=await (await request(attendeeCookie,'view=calendar')).text();
 const alerts=await (await request(organizerCookie,'view=calendar&alerts=both')).text();
 check('optional reminders stay in the private calendar and reject invalid or ambiguous choices',
   !ics.includes('VALARM')&&[15,60,1440].every(m=>alerts.split('TRIGGER:-PT'+m+'M\r\n').length===uids.length+1)&&
   alerts.replace(/BEGIN:VALARM\r\n[^]*?END:VALARM\r\n/g,'')===ics&&
   (await request(organizerCookie,'view=calendar&alerts=hour&alerts=day')).status===400&&
   (await request(organizerCookie,'view=calendar&alerts=team')).status===400);
 check('a different signed-in member’s calendar excludes a private raid outside their assigned subgroup',!other.includes('UID:'+teamEvent+'@'));
 const roster=(scope,event,format='roster')=>new URLSearchParams({view:'roster',scope,event,format}).toString();
 const csv=await request(organizerCookie,roster('guild',source)),content=await csv.text();
 check('a website organizer receives all 30 named guild rows in a single safe CSV download',
    csv.status===200&&csv.headers.get('Content-Type').includes('text/csv')&&csv.headers.get('Content-Disposition').includes('.csv"')&&
    (content.match(/Fixture Long Character Name Number \d{2}/g)??[]).length===30&&content.includes('"Mira, ""Iron"""')&&
    !['HYPERLINK',organizer,attendee,'@example.test'].some(v=>content.includes(v)),{status:csv.status});
 const attendance=await request(organizerCookie,roster('guild',source,'attendance'));
 check('a started guild raid exports recorded attendance only with current organizer access',
   attendance.status===200&&(await attendance.text()).includes('"present"')&&(await request(attendeeCookie,roster('guild',source))).status===403);
 const privateFile=await request(attendeeCookie,roster('team',teamEvent));
 check('the actual charter manager exports the private team roster, while an unrelated guild organizer is held',
   privateFile.status===200&&(await privateFile.text()).startsWith('"Name","Role","Group","RSVP"')&&
   (await request(organizerCookie,roster('team',teamEvent))).status===403&&
   (await request(attendeeCookie,roster('team',teamEvent,'attendance'))).status===409,{status:privateFile.status});
 const occurrence=await env.DB.prepare('SELECT e.starts_at,e.ends_at,x.team_id FROM community_events e JOIN raid_team_events316 x ON x.event_id=e.id WHERE e.id=?').bind(teamEvent).first();
 const began=Math.floor(Date.now()/1000)-7200,person='800000000331000001',seat='waitlisted-planner-fixture';
 await env.DB.batch([
   env.DB.prepare('UPDATE community_events SET starts_at=?1,ends_at=?1+duration_min*60 WHERE id=?2').bind(began,teamEvent),
   env.DB.prepare("INSERT INTO raid_team_seats316(id,team_id,discord_id,account_birth,character_guid,role,state,group_number,charter_revision) SELECT ?1,?2,u.discord_id,u.account_incarnation,c.guid,'healer','primary',1,1 FROM site_users u JOIN characters c ON c.discord_id=u.discord_id WHERE u.discord_id=?3").bind(seat,occurrence.team_id,person),
   env.DB.prepare("INSERT INTO raid_team_invites316(event_id,seat_id,character_guid,group_number,answer,answer_nonce) SELECT ?1,id,character_guid,1,'confirmed','planner-yes' FROM raid_team_seats316 WHERE id=?2").bind(teamEvent,seat),
   env.DB.prepare("INSERT INTO community_event_signups(event_id,discord_id,status,rsvp_starts_at,write_nonce,updated_at,decision) VALUES(?1,?2,'yes',?3,'planner-yes',?3,'bench')").bind(teamEvent,person,began)
 ]);
 try {
   for(const format of ['roster','attendance']){
     const file=await request(attendeeCookie,roster('team',teamEvent,format));
     const text=await file.text(),native=await nativeTeamFile(format);
     check('website and Discord '+format+' CSV distinguish a waitlisted respondent from an unanswered invite',
       file.status===200&&[text,native].every(s=>s.includes('"waitlisted"')&&s.includes('"unanswered"')));
   }
 } finally {
   await env.DB.batch([env.DB.prepare('DELETE FROM community_event_signups WHERE event_id=? AND discord_id=?').bind(teamEvent,person),
     env.DB.prepare('DELETE FROM raid_team_seats316 WHERE id=?').bind(seat),
     env.DB.prepare('UPDATE community_events SET starts_at=?,ends_at=? WHERE id=?').bind(occurrence.starts_at,occurrence.ends_at,teamEvent)]);
 }
 const prior=await env.DB.prepare('SELECT starts_at,ends_at,title FROM community_events WHERE id=?').bind(overlapId).first();
 const start=await env.DB.prepare('SELECT starts_at FROM community_events WHERE id=?').bind(overlapWith).first('starts_at');
 await env.DB.batch([env.DB.prepare("UPDATE community_events SET starts_at=?1,ends_at=?1+3600,title='Shared schedule conflict' WHERE id=?2").bind(start+120,overlapId),
   env.DB.prepare('UPDATE community_event_signups SET rsvp_starts_at=?1 WHERE event_id=?2').bind(start+120,overlapId)]);
 try {
   const mine=await data(organizerCookie,'view=conflicts'),theirs=await data(attendeeCookie,'view=conflicts');
   check('only the original member can read the overlap between their two confirmed upcoming raids',mine.total>0&&mine.conflicts.some(c=>c.second==='Shared schedule conflict')&&
     !JSON.stringify(theirs).includes('Shared schedule conflict')&&!JSON.stringify(mine).includes(organizer));
 } finally {
   await env.DB.batch([env.DB.prepare('UPDATE community_events SET starts_at=?,ends_at=?,title=? WHERE id=?').bind(prior.starts_at,prior.ends_at,prior.title,overlapId),
     env.DB.prepare('UPDATE community_event_signups SET rsvp_starts_at=?1 WHERE event_id=?2').bind(prior.starts_at,overlapId)]);
 }
 try {
   await room('open');
   const polls=await data(organizerCookie,'view=polls'),visible=polls.polls.filter(p=>p.options?.length);
   check('the site projects actual poll choices and counts without voter or message IDs',
     visible.length>0&&visible.some(p=>p.options.some(x=>x.votes>0))&&visible.every(p=>p.options.every(x=>Object.keys(x).sort().join(',')==='startsAt,votes'))&&
     !JSON.stringify(polls).includes(organizer)&&!JSON.stringify(polls).includes('fixture'));
   await room('noresults');
   const unknown=(await data(organizerCookie,'view=polls')).polls;
   check('missing native tallies remain unknown instead of zero',unknown.some(p=>p.options?.length&&p.options.every(x=>x.votes===null)));
   await room('ended');
   check('an expired poll without final tallies does not invite further voting',(await data(organizerCookie,'view=polls')).polls.some(p=>p.status==='closed'&&p.options.every(x=>x.votes===null)));
   await room('spoof');
   check('a different author cannot supply the displayed poll results',(await data(organizerCookie,'view=polls')).polls.every(p=>!p.options));
   await room('normal'); await room('roleGrant');
   check('a member role can restore room history after the everyone denial',(await request(organizerCookie,'view=polls')).status===200);
   for(const policy of ['private','revoked','userDeny','unavailable']){
     await room(policy);
     const response=await request(organizerCookie,'view=polls'),text=await response.text();
     check('poll results stay private when the channel read is '+policy,response.status===403&&!text.includes('startsAt')&&!text.includes('votes'));
   }
 } finally {await room('normal');await room('open');}
}
