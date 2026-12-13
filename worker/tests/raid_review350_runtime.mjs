import {readCalendar219} from '../src/guild-calendar219';
import {operations343} from '../src/raid-ops343';
import {raidHub222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';

export async function checkReview350(env,check,o,r,api,officerCookie,regularCookie){
  const db=env.DB,at=Math.floor(Date.now()/1000),start=at-3600;
  const key=i=>('review350'+i).padEnd(22,'x'),id=key(0),prefix='8000000003506000';
  const who="'"+prefix+"'||printf('%02d',x)";
  const n='WITH RECURSIVE n(x) AS (VALUES(1) UNION ALL SELECT x+1 FROM n WHERE x<20) ';
  const event=(i,time,owner=o.id,op=key(i))=>db.prepare(`INSERT INTO community_events
    (id,op_id,title,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until,capacity)
    VALUES(?1,?2,'=Hidden title',?3,120,?3+7200,?4,?5,?5,?3+86400,10)`).bind(key(i),op,time,owner,at);
  const overlap=(i,x)=>db.prepare(`INSERT INTO community_event_signups(event_id,discord_id,status,decision,rsvp_starts_at,updated_at)
    VALUES(?1,?2,'yes','accepted',?3,?4)`).bind(key(i),prefix+String(x).padStart(2,'0'),start+4800,at);
  const held=async fn=>{try{await fn();return false;}catch{return true;}};
  try{
    await db.batch([
      event(0,start),event(1,start+4800),event(2,start+4800,r.id),event(3,start+4800,o.id,'team316:review350'),
      db.prepare(n+`INSERT INTO site_users(discord_id,username,first_login,last_login,denied,in_server)
        SELECT ${who},CASE WHEN x=12 THEN '=HYPERLINK(1,2)' ELSE 'Review '||printf('%02d',x) END,?1,?1,x=14,x<>20 FROM n`).bind(at),
      db.prepare(n+`INSERT INTO members(discord_id,banned) SELECT ${who},x=19 FROM n`),
      db.prepare(n+`INSERT INTO characters(name_key,name,guid,discord_id,status,bound_at,verified_at)
        SELECT CASE x WHEN 10 THEN 'alice' WHEN 18 THEN 'daisy' ELSE 'review350'||x END,
          CASE x WHEN 10 THEN 'Alice-Gold' WHEN 18 THEN 'Daisy-Red' ELSE 'Hidden alt '||x END,
          'Player-3506-'||printf('%08x',x),${who},'member',?1,
          CASE WHEN x<>16 THEN ?1 END FROM n`).bind(at),
      db.prepare(`INSERT INTO privacy_subjects(subject_id,generation,state,revision,created_at,updated_at)
        VALUES(?1,?2,'retiring',1,?3,?3)`).bind(prefix+'15','f'.repeat(32),at),
      db.prepare(`INSERT INTO privacy_serving_jobs(operation_id,subject_id,subject_generation,request_digest,
        original_session_version,original_session_expires,state,created_at,retain_until)
        VALUES(?1,?2,?3,?4,1,?5+600,'waiting_role',?5,?5+31622400)`)
        .bind('350d'.repeat(8),prefix+'17','a'.repeat(32),'b'.repeat(64),at),
      db.prepare(n+`INSERT INTO community_event_signups(event_id,discord_id,status,decision,rsvp_starts_at,updated_at,
        character_name,character_key)
        SELECT ?1,${who},CASE WHEN x IN (3,4) THEN 'tentative' WHEN x=5 THEN 'no' ELSE 'yes' END,
          CASE WHEN x IN (5,7,10) THEN NULL WHEN x=4 THEN 'bench' WHEN x=6 THEN 'declined' ELSE 'accepted' END,
          ?2-(x=8),?2-60,CASE x WHEN 10 THEN 'Alice-Gold' WHEN 18 THEN 'Daisy-Gold' END,
          CASE x WHEN 10 THEN 'alice-gold' WHEN 18 THEN 'daisy-gold' END
          FROM n WHERE x<>9`).bind(id,start),
      db.prepare(n+`INSERT INTO community_event_attendance(event_id,discord_id,state,reason_code,recorded_at)
        SELECT ?1,${who},CASE x WHEN 2 THEN 'unknown' WHEN 12 THEN 'excused' WHEN 13 THEN 'absent' ELSE 'present' END,
          CASE x WHEN 1 THEN 'late' WHEN 9 THEN 'left_early' END,?2-(x=11)
          FROM n WHERE x NOT IN (3,4,6,7,8,10)`).bind(id,start),
      overlap(1,1),overlap(2,2),overlap(3,11)
    ]);
    const [e]=await readCalendar219(env,o,id);
    const run=(value='view',actor=o,event=e)=>operations343(env,actor,event,'review',value,{});
    const first=await run(),pick=(view,text)=>view.actions.find(x=>x.label.startsWith(text)).value;
    const names=v=>v.lines.filter(s=>s.startsWith('• ')).map(s=>s.split(' · ')[0].slice(2)).join(',');
    const filter=async label=>names(await run(pick(first,label)));
    const csv=first.copy.split('\r\n').slice(1).map(row=>row.split(',').slice(1).join(','));
    check('review covers the date once, including accepted tentative, attendance-only walk-ins and a moved reply',
      first.lines[0].includes('13 eligible records')&&csv.length===8&&
      csv.includes('accepted,5,1,1,0,1,1,1,1,0,1')&&csv.includes('tentative,1,0,0,0,0,0,0,1,0,0')&&
      csv.includes('missing,1,1,0,1,0,0,0,0,0,0')&&csv.includes('moved,1,0,0,0,0,0,0,1,0,0'));
    check('only current own guild date conflicts surface and attendance does not imply an RSVP or seat',
      await filter('Overlapping seats')==='Review 01'&&await filter('Present without seat')==='Review 05,Review 09'&&
      await filter('Missing RSVP')==='Review 09'&&await filter('Earlier date')==='Review 08'&&
      await filter('Needs attendance')==='Review 02,Review 03,Review 11'&&await filter('Waitlist')==='Review 04'&&
      await filter('Undecided')==='Alice-Gold,Review 07'&&await filter('No / withdrawn')==='Review 05');
    const all=await run(pick(first,'All eligible')),next=pick(all,'Next page'),last=await run(next);
    check('page and aggregate CSV omit retiring, pending erasure, denied, banned, unverified, orphan and departed members',
      !/8000000003506000|Hidden|Daisy|Player-3506|Review (1[4-9]|20)/.test(JSON.stringify([all,last]))&&
      !/HYPERLINK|Review|[=+@]/.test(first.copy)&&last.copy===all.copy&&all.copy===first.copy&&
      all.actions.length<=25&&all.actions.every(x=>x.value.length<=100)&&names(last).split(',').length===3);
    const exportKey=pick(all,'Export this page'),exported=await run(exportKey);
    const finalPage=await run(pick(last,'Export this page')),waiting=await run(pick(first,'Waitlist'));
    const waitingCsv=(await run(pick(waiting,'Export this page'))).copy;
    check('page export is explicit, limited to the visible filter and resets to totals on navigation',
      exported.copy.startsWith('Roster_label,')&&exported.copy.split('\r\n').length===11&&
      finalPage.copy.split('\r\n').length===4&&
      waitingCsv.split('\r\n').length===2&&waitingCsv.endsWith('Review 04,bench,tentative,unrecorded,0')&&
      (await run(pick(exported,'Next page'))).copy===first.copy&&
      (await run(pick(exported,'Back to date totals'))).copy===first.copy&&
      !/HYPERLINK|8000000003506000|Hidden|Daisy|Player-3506/.test(exported.copy+finalPage.copy));
    check('a page token cannot change mode, filter, actor or page',
      await held(()=>run(next.replace('list:','csv:')))&&await held(()=>run(exportKey.replace('csv:1:', 'csv:2:')))&&
      await held(()=>run(exportKey,r))&&await held(()=>run(exportKey.replace('csv:1:1:', 'csv:1:2:'))));
    const [future]=await readCalendar219(env,o,key(1));
    const upcoming=await run('view',o,future);
    check('an upcoming accepted seat is not missing attendance',
      upcoming.copy.includes(',accepted,1,0,0,0,0,0,0,0,1,1')&&names(await run(pick(upcoming,'Needs attendance'),o,future))==='');

    const post=async(cookie,value='view')=>{
      const get=await api(cookie,'/raid-planning?view=signup&event='+id,null,'GET',env);
      return api(cookie,'/raid-planning',{action:'operation343',event:id,revision:1,tool:'review',
        viewer:get.data.viewer,value,fields:{}},'POST',env);
    };
    const web=await post(officerCookie),other=await post(regularCookie);
    const webExport=await post(officerCookie,pick(web.data,'Export this page'));
    check('signed-in organizer reads date and page exports and a regular viewer gets no copy',
      web.status===200&&web.data.copy===first.copy&&other.status>=400&&!other.data?.copy&&
      webExport.status===200&&webExport.data.copy.startsWith('Roster_label,'));
    const press=async(custom_id,option)=>{
      const answer=await raidHub222(env,o,{type:3,guild_id:o.guild,
        data:{custom_id,component_type:option?3:2,...(option?{values:[option]}:{})}});
      assertGuildAnswer219(answer);return answer;
    };
    const item=(v,text)=>v.components.flatMap(row=>row.components).find(c=>c.label===text||c.placeholder===text);
    let menu=await press(['r222',o.id,o.deadline,'raidops',id,1,1].join(':'));
    if(!item(menu,first.title))menu=await press(item(menu,'More tools').custom_id);
    const display=await press(item(menu,first.title).custom_id),choices=item(display,'Choose an action');
    const prompt=await press(choices.custom_id,choices.options.find(x=>x.label.startsWith('Waitlist')).value);
    const actions=item(prompt,'Choose an action');
    const discordCsv=await press(actions.custom_id,actions.options.find(x=>x.label.startsWith('Export this page')).value);
    check('private Discord menu displays totals and the exact filtered page export',
      display.embeds[0].description.includes(first.copy)&&prompt.embeds[0].description.includes('Review 04')&&
      discordCsv.embeds[0].description.includes(waitingCsv));
    check('a member, forged page and cross-date replay cannot read the review',
      await held(()=>run('view',r))&&await held(()=>run(next.replace(':2:',':1:')))&&await held(()=>run(next,o,future)));
    await db.prepare('UPDATE site_users SET denied=1 WHERE discord_id=?').bind(prefix+'01').run();
    check('audience changes invalidate even other pages, with no stale name on refresh',
      await held(()=>run(next))&&await held(()=>run(exportKey))&&!names(await run()).includes('Review 01'));
    await db.batch(['＋Danger','\t=1','@everyone','Name\u202eunsafe','Name\nrow','Name000000000000001','Ñò Life']
      .map((name,i)=>db.prepare('UPDATE site_users SET username=? WHERE discord_id=?').bind(name,prefix+'0'+(i+2))));
    const changed=await run(),labels=await run(pick(changed,'All eligible'));
    const labels2=await run(pick(labels,'Next page'));
    const csvPages=(await run(pick(labels,'Export this page'))).copy+'\r\n'+(await run(pick(labels2,'Export this page'))).copy;
    check('page CSV withholds spreadsheet triggers, hidden controls and identifiers while keeping safe Unicode',
      !/Danger|=1|everyone|unsafe|Name|HYPERLINK/.test(csvPages)&&csvPages.includes('Ñò Life,moved,')&&
      csvPages.split('\r\n').every(row=>row.split(',').length===5));
    await db.prepare('UPDATE characters SET guid=(SELECT guid FROM characters WHERE discord_id=?) WHERE discord_id=?')
      .bind(prefix+'10',prefix+'20').run();
    const conflict=await run();
    check('another account holding the same character GUID excludes the ambiguous selection',
      !names(await run(pick(conflict,'Undecided'))).includes('Alice-Gold')&&conflict.lines[0].includes('11 eligible records'));
    const flags=env.COMMUNITY_FEATURES;
    try{
      env.COMMUNITY_FEATURES='events';
      check('attendance must stay enabled for the private reconciliation',await held(()=>run()));
    }finally{env.COMMUNITY_FEATURES=flags;}
    await db.prepare('UPDATE community_events SET created_by=? WHERE id=?').bind(r.id,id).run();
    check('organizer report is restricted to own raids and no RSVP, decision or attendance was edited',
      await held(()=>run())&&await db.prepare(`SELECT COUNT(*) n FROM community_event_signups
        WHERE event_id=? AND revision=1 AND decision_revision=0`).bind(id).first('n')===19&&
      await db.prepare('SELECT COUNT(*) n FROM community_event_attendance WHERE event_id=? AND revision=1').bind(id).first('n')===14);
  }finally{
    await db.batch([
      db.prepare('DELETE FROM privacy_serving_jobs WHERE subject_id=?').bind(prefix+'17'),
      db.prepare('DELETE FROM privacy_subjects WHERE subject_id=?').bind(prefix+'15'),
      db.prepare('DELETE FROM community_event_attendance WHERE event_id=?').bind(id),
      ...[0,1,2,3].map(i=>db.prepare('DELETE FROM community_event_signups WHERE event_id=?').bind(key(i))),
      ...[0,1,2,3].map(i=>db.prepare('DELETE FROM community_events WHERE id=?').bind(key(i))),
      ...['characters','members','site_users'].map(table=>db.prepare('DELETE FROM '+table+' WHERE discord_id LIKE ?').bind(prefix+'__'))
    ]);
  }
}
