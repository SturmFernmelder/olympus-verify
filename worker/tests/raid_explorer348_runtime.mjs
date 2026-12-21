import {readCalendar219} from '../src/guild-calendar219';
import {operations343} from '../src/raid-ops343';
import {raidHub222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';

export async function checkExplorer348(env,check,o,r){
  const db=env.DB,at=Math.floor(Date.now()/1000),start=at+9800,id='explore348'.padEnd(22,'x');
  const person="'8000000003485000'||printf('%02d',x)";
  const n='WITH RECURSIVE n(x) AS (VALUES(1) UNION ALL SELECT x+1 FROM n WHERE x<20) ';
  const held=async f=>{try{await f();return false;}catch{return true;}};
  try{
    await db.batch([
      db.prepare(`INSERT INTO community_events(id,op_id,title,starts_at,duration_min,ends_at,created_by,created_at,updated_at,
        retain_until,capacity,role_targets) VALUES(?1,?1,'Explorer test',?2,30,?2+1800,?3,?4,?4,?2+86400,10,?5)`)
        .bind(id,start,o.id,at,JSON.stringify({tank:1,healer:2,damage:7})),
      db.prepare(n+`INSERT INTO site_users(discord_id,username,first_login,last_login,denied,in_server)
        SELECT ${person},'Explorer '||printf('%02d',x),?1,?1,x=14,x<>20 FROM n`).bind(at),
      db.prepare(n+`INSERT INTO members(discord_id,banned) SELECT ${person},x=19 FROM n`),
      db.prepare(n+`INSERT INTO characters(name_key,name,guid,discord_id,status,bound_at,verified_at)
        SELECT 'explore348'||x,'Hidden alt '||x,'Player-3485-'||printf('%08x',x),${person},'member',?1,
        CASE WHEN x<>16 THEN ?1 END FROM n`).bind(at),
      db.prepare(`INSERT INTO privacy_subjects(subject_id,generation,state,revision,created_at,updated_at)
        VALUES('800000000348500015',?1,'retiring',1,?2,?2)`).bind('e'.repeat(32),at),
      db.prepare(`INSERT INTO privacy_serving_jobs(operation_id,subject_id,subject_generation,request_digest,
        original_session_version,original_session_expires,state,created_at,retain_until)
        VALUES(?1,'800000000348500017',?2,?3,1,?4+600,'waiting_role',?4,?4+31622400)`)
        .bind('348d'.repeat(8),'a'.repeat(32),'b'.repeat(64),at),
      db.prepare(n+`INSERT INTO community_event_signups(event_id,discord_id,status,decision,rsvp_starts_at,updated_at,
        raid_role,write_nonce,character_name,character_key)
        SELECT ?1,${person},CASE WHEN x IN (2,3) THEN 'tentative' WHEN x=4 THEN 'no' ELSE 'yes' END,
        CASE x WHEN 1 THEN 'accepted' WHEN 2 THEN 'bench' WHEN 5 THEN 'accepted' WHEN 6 THEN 'declined' END,
        ?2-(x=5),?3+x-30,CASE x WHEN 1 THEN 'healer' WHEN 2 THEN 'tank' END,'pick'||x,
        CASE WHEN x=18 THEN 'Unlinked' END,CASE WHEN x=18 THEN 'unlinked' END FROM n`).bind(id,start,at),
      db.prepare(`INSERT INTO raid_signup_details333(event_id,discord_id,class_name,spec,note,revision)
        VALUES(?1,'800000000348500001','priest','holy','Private officer note',1)`).bind(id),
      db.prepare(`INSERT INTO community_event_changes(event_id,action,actor,at,fields)
        VALUES(?1,'updated',NULL,?2,json_array('compositionTargets333','priest/holy=2',2)),
        (?1,'updated','800000000348500003',?2,json_array('rsvp219','bench','pick3')),
        (?1,'updated','800000000348500002',?2,json_array('rsvp219','bench','old'))`).bind(id,at)
    ]);
    const [e]=await readCalendar219(env,o,id);
    const run=(v='view',a=o)=>operations343(env,a,e,'explorer',v,{});
    const choose=(view,text)=>view.actions.find(x=>x.label.startsWith(text)).value;
    const names=v=>v.lines.filter(s=>s.startsWith('• ')).map(line=>line.split(' · ')[0].slice(2));
    const first=await run(),next=choose(first,'Next page'),second=await run(next);
    const joined=[...names(first),...names(second)],projected=JSON.stringify([first,second]);
    check('explorer shows only current qualified replies and no account IDs, private notes, unchosen alts or stale character names',
      joined.length===13&&joined.every((x,i)=>x==='Explorer '+String(i+1).padStart(2,'0'))&&
      !/8000000003485000|Private officer|Hidden alt|Unlinked/.test(projected)&&first.actions.length<=25&&
      first.actions.every(x=>x.value.length<=100)&&first.lines.join().includes('1 accepted · 9 open of 10')&&
      first.lines.join().includes('healer 1/2')&&first.lines.join().includes('priest/holy +1'));
    const formats=await run(choose(first,'Sort & export'));
    const reserveFirst=await run(choose(formats,'Sort · Reserve requests first'));
    const csv=await run(choose(formats,'Export CSV')),json=await run(choose(formats,'Export JSON'));
    const last=await run(choose(json,'Next export page'));
    const out=[...JSON.parse(json.copy),...JSON.parse(last.copy)];
    check('advanced sorts and signed filtered exports cover all pages and withhold login names, private notes and hidden alts',
      names(reserveFirst)[0]==='Explorer 03'&&out.length===13&&out[0].spec==='holy'&&out[2].reserve&&
      csv.copy.includes('"priest","holy"')&&!/Explorer |8000000003485000|Private officer|Hidden alt|Unlinked/.test([csv.copy,json.copy,last.copy].join())&&
      await held(()=>run(choose(formats,'Export CSV').replace('csv:','json:'))));
    const filtered=async text=>names(await run(choose(first,text))).join(',');
    check('reserve requests match the original write and remain separate from waitlist decisions, withdrawals and older dates',
      await filtered('Waitlisted')==='Explorer 02'&&await filtered('Reserve requests')==='Explorer 03'&&
      await filtered('Withdrawn')==='Explorer 04'&&await filtered('Earlier date')==='Explorer 05'&&
      await filtered('Declined')==='Explorer 06'&&await filtered('Role · healer')==='Explorer 01'&&
      await filtered('Role · damage')===''&&(await filtered('Sort · Newest reply')).startsWith('Explorer 13,Explorer 12'));
    const click=async(custom_id,option)=>{
      const reply=await raidHub222(env,o,{type:3,guild_id:o.guild,data:{custom_id,component_type:option?3:2,...(option?{values:[option]}:{})}});
      assertGuildAnswer219(reply);return reply;
    };
    const item=(v,text)=>v.components.flatMap(row=>row.components).find(c=>c.label===text||c.placeholder===text);
    let menu=await click(['r222',o.id,o.deadline,'raidops',id,1,1].join(':'));
    if(!item(menu,'Roster explorer'))menu=await click(item(menu,'More tools').custom_id);
    const view=await click(item(menu,'Roster explorer').custom_id),picker=item(view,'Choose an action');
    const fromDiscord=await click(picker.custom_id,picker.options.find(x=>x.label==='Next page').value);
    check('Discord organizer can reach the explorer on its tools page and page through the same private view',
      fromDiscord.embeds[0].description===second.lines.join('\n'));
    check('explorer blocks a member, tampered page, and replay by another actor',
      await held(()=>run('view',r))&&await held(()=>run(next,r))&&await held(()=>run(next.replace('show:0:','show:1:'))));
    await db.prepare("UPDATE site_users SET denied=1 WHERE discord_id='800000000348500003'").run();
    check('a changed audience invalidates old private pages and excludes the newly held raider',
      await held(()=>run(next))&&!names(await run()).includes('Explorer 03'));
    await db.prepare("UPDATE community_events SET op_id='team316:explore' WHERE id=?").bind(id).run();
    check('the report excludes private team dates and never changes a signup or decision',
      await held(()=>run())&&(await db.prepare('SELECT COUNT(*) n FROM community_event_signups WHERE event_id=? AND revision=1 AND decision_revision=0').bind(id).first('n'))===20);
  }finally{
    await db.batch([
      db.prepare("DELETE FROM privacy_serving_jobs WHERE subject_id='800000000348500017'"),
      db.prepare("DELETE FROM privacy_subjects WHERE subject_id='800000000348500015'"),
      db.prepare('DELETE FROM community_event_changes WHERE event_id=?').bind(id),
      db.prepare('DELETE FROM community_event_signups WHERE event_id=?').bind(id),
      db.prepare('DELETE FROM community_events WHERE id=?').bind(id),
      db.prepare("DELETE FROM characters WHERE discord_id LIKE '8000000003485000__'"),
      db.prepare("DELETE FROM members WHERE discord_id LIKE '8000000003485000__'"),
      db.prepare("DELETE FROM site_users WHERE discord_id LIKE '8000000003485000__'")
    ]);
  }
}
