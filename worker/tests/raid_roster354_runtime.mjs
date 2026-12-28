import {applicationFixture417} from './raid_applications417_runtime.mjs';
import {operations343,tools343} from '../src/raid-ops343';
import {readCalendar219} from '../src/guild-calendar219';
import {raidHub222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {clearSettingsAttribution348} from '../src/raid-feeds-data348';

const refused=async f=>{try{await f();return false;}catch{return true;}};
export async function checkRoster354(env,check,o,r,api,officerCookie,regularCookie){
  const db=env.DB,at=Math.floor(Date.now()/1000),id='roster354'.padEnd(22,'A'),start=at+7200;
  const past='before354'.padEnd(22,'B'),earlier=at-7200,other='other354'.padEnd(22,'C');
  const prefix='raid-tools343:invite354:'+id+':',wallet='raid-tools343:dkp:'+past+':'+earlier+':';
  const event=(key,title,begins)=>db.prepare(`INSERT INTO community_events(id,op_id,title,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)
    VALUES(?1,?1,?2,?3,60,?3+3600,?4,?5,?5,?3+172800)`).bind(key,title,begins,o.id,at-8000);
  const signup=(key,who,when)=>db.prepare(`INSERT INTO community_event_signups(event_id,discord_id,status,raid_role,decision,rsvp_starts_at,updated_at)
     VALUES(?1,?2,'yes','tank','accepted',?3,?4)`).bind(key,who,when,at-8000);
  const appointments=()=>db.prepare('SELECT count(*) n FROM site_settings WHERE key GLOB ?').bind(prefix+'*').first('n');
  const click=async(a,key)=>{
    const reply=await raidHub222(env,a,{type:3,guild_id:a.guild,data:{
      custom_id:['r222',a.id,a.deadline,'opsview',id,1,tools343.findIndex(t=>t.key===key)+1].join(':'),component_type:2}});
    assertGuildAnswer219(reply);
    return reply;
  };
  await db.batch([event(id,'Roster354 upcoming',start),event(past,'Roster354 history',earlier),event(other,'Roster354 spare',start+60),
    signup(past,r.id,earlier),signup(other,o.id,start+60),
    db.prepare(`INSERT INTO community_event_attendance(event_id,discord_id,state,recorded_at,reason_code)
      VALUES(?1,?2,'present',?3,'late'),(?1,?4,'excused',?3,NULL)`).bind(past,r.id,at-6000,o.id),
    db.prepare(`INSERT INTO community_event_changes(event_id,action,actor,at,fields)
      VALUES(?1,'updated',?2,?3,json_array('attendanceTags339',?4,json_array('On time','Tardy','Left','Absent','Excused','Unknown')))`)
      .bind(past,o.id,at-8000,earlier)]);
  try{
    const [e]=await readCalendar219(env,o,id),[old]=await readCalendar219(env,o,past);
    const tool=(who,key,value='view',fields={})=>operations343(env,who,e,key,value,fields);
    const first=v=>v.actions[0].value;
    const lookup=await tool(r,'itemlookup','form',{file:'',query:'|cffa335ee|Hitem:123456:0:0|h[Example]|h|r'});
    check('item reference is a fixed numeric lookup only',lookup.links[0].url.endsWith('/forever/item=123456')&&
      await refused(()=>tool(r,'itemlookup','form',{file:'',query:'https://example.invalid/123'}))&&await refused(()=>tool(r,'itemlookup','overlap')));
    const find=(query,file)=>tool(r,'itemlookup','form',{query,file});
    const hits=await find('fe\u0301e','ItemId,ItemName,Name,Class,Note,Plus\n42,"Cloche, Fée",Other,mage,secret,0\n42,"Cloche, Fée",Someone,mage,,0');
    const ref=await tool(r,'itemlookup',hits.actions[0].value);
    check('loot names normalize accents and keep private CSV fields out of grouped counts and numeric references',
      !JSON.stringify(hits).includes('secret')&&!JSON.stringify(hits).includes('Someone')&&hits.lines.some(l=>l.includes('2 rows'))&&
      ref.links[0].url.endsWith('item=42')&&(await find('thorn','|Hitem:42:0|h[Thorn]|h')).actions.length===1&&
      await refused(()=>find('thorn','ItemId,ItemName\n42,Thorn\n42,Different'))&&await refused(()=>find('thorn','ItemId,ItemName\n42,=SUM(A)')));
    const path='/raid-planning',load=async cookie=>(await api(cookie,path+'?view=signup&event='+id,null,'GET',env)).data;
    const owner=await load(officerCookie),member=await load(regularCookie);
    const site=(cookie,viewer,key,value='view',fields={})=>api(cookie,path,{action:'operation343',event:id,viewer,revision:1,tool:key,value,fields},'POST',env);
    check('website shares participant and organizer tools without exposing seat cleanup to participants',
      owner.tools.some(x=>x.key==='seatcleanup')&&member.tools.some(x=>x.key==='invites')&&!member.tools.some(x=>x.key==='datecleanup')&&
      (await site(regularCookie,member.viewer,'seatcleanup')).status!==200);
    const report=exclude=>tool(o,'stats','form',{title:'Roster354',days:'2',tag:'Tardy',exclude,page:'1'});
    check('attendance filters by retained dates, label and exclusions and treats excused separately',
      (await report('')).lines.some(x=>x.includes('0 / 1 / 0 / 0 / 0 / 0 · 100%'))&&
      (await report('late')).lines.some(x=>x.includes('0 / 0 / 0 / 0 / 1 / 0 · no rate'))&&
      (await report('late,excused')).lines.some(x=>x.includes('no results'))&&await refused(()=>report('anything')));
    const recent=()=>tool(o,'unsigned','recent:0');
    const pendingReplies=(await recent()).lines[0];
    const ask=(source,choice='')=>tool(o,'invites','form',{source,choice});
    const direct=first(await ask(r.id,'healer'));
    check('invitation is private, requires review and cannot be forged, repeated or delegated',
      direct.length<100&&!await appointments()&&await refused(()=>tool(r,'invites',direct))&&
      await refused(()=>tool(o,'invites',direct.replace(':2:',':1:'))));
    await tool(o,'invites',direct);
    const onboard=await click(r,'invites'),mine=await tool(r,'invites'),staff=await tool(o,'invites');
    check('participant has a choice, organizer sees pending count, nobody has an RSVP or seat',
      onboard.embeds[0].description.includes('Suggested role · healer')&&staff.lines.some(x=>x.includes('1 invited'))&&
      !await db.prepare('SELECT 1 FROM community_event_signups WHERE event_id=?').bind(id).first()&&await refused(()=>tool(o,'invites',direct)));
    const drop=staff.actions.find(x=>x.label.startsWith('Withdraw')).value;
    await tool(o,'invites',drop);
    check('withdrawal of the invitation invalidates a previously issued confirmation',!await appointments()&&await refused(()=>tool(r,'invites',first(mine)))&&await refused(()=>tool(o,'invites',direct)));
    const prev=first(await ask(past));
    await db.prepare("UPDATE community_event_signups SET decision='bench' WHERE event_id=?").bind(past).run();
    check('source seat change holds a pending copy approval',await refused(()=>tool(o,'invites',prev))&&!await appointments());
    const standbyCopy=first(await ask(past,'bench')),allCopy=first(await ask(past,'all'));
    check('standby and all-active pools allow a private preview while tentative does not match',
      standbyCopy!==allCopy&&await refused(()=>ask(past,'tentative'))&&await refused(()=>ask(past,'unknown'))&&!await appointments());
    await db.prepare("UPDATE community_event_signups SET decision='accepted' WHERE event_id=?").bind(past).run();
    check('revised source invalidates even an all-active copy without changing the target',
      await refused(()=>tool(o,'invites',standbyCopy))&&await refused(()=>tool(o,'invites',allCopy))&&!await appointments());
    const copy=first(await ask(past));
    const race=await Promise.allSettled([tool(o,'invites',copy),tool(o,'invites',copy)]);
    const inbox=await site(regularCookie,member.viewer,'invites');
    check('racing roster copies store one private invitation without carrying the seat',
      race.filter(x=>x.status==='fulfilled').length===1&&await appointments()===1&&inbox.status===200&&inbox.data.lines[0].includes('Suggested role · tank'));
    const reply=first(inbox.data);
    const startSignup=await site(regularCookie,member.viewer,'invites',reply);
    check('a positive invite opens the application without adding a reply',startSignup.data.application417==='tank'&&!await db.prepare('SELECT 1 FROM community_event_signups WHERE event_id=?').bind(id).first());
    const outcome=await api(regularCookie,'/events/rsvp',{eventId:id,eventRevision:1,revision:0,status:'yes',...applicationFixture417('tank')},'PUT',env);
    check('rolling missing replies drops one respondent after confirmation and refuses non-organizers',
      Number(pendingReplies.match(/(\d+) missing/)[1])===1+Number((await recent()).lines[0].match(/(\d+) missing/)[1])&&
      await refused(()=>tool(r,'unsigned','recent:0')));
    const seat=()=>db.prepare('SELECT decision,status,raid_role FROM community_event_signups WHERE event_id=? AND discord_id=?').bind(id,r.id).first();
    check('website member confirms once, preserving all existing decisions and replies',
      outcome.status===200&&(await seat()).decision===null&&(await seat()).raid_role==='tank'&&
      (await site(regularCookie,member.viewer,'invites',reply)).status!==200&&await refused(()=>ask(past)));
    const select=()=>tool(o,'seatcleanup','form',{mode:'decline',rows:'1'});
    const oldConsent=first(await select());
    const seatPick=(await tool(o,'seatcleanup')).actions.find(x=>x.value.startsWith('review:3:')).value;
    check('a signed single-seat shortcut opens a review without deciding the signup',
      first(await tool(o,'seatcleanup',seatPick)).startsWith('apply:3:')&&(await seat()).decision===null);
    await db.prepare("UPDATE community_event_signups SET revision=revision+1 WHERE event_id=?").bind(id).run();
    check('a changed signup invalidates the whole seat preview',await refused(()=>tool(o,'seatcleanup',oldConsent))&&await refused(()=>tool(o,'seatcleanup',seatPick))&&(await seat()).decision===null);
    const decision=first(await select());
    await tool(o,'seatcleanup',decision);
    check('decline releases the seat without deleting a player reply and stale replay fails',
      (await seat()).decision==='declined'&&(await seat()).status==='yes'&&await refused(()=>tool(o,'seatcleanup',decision)));
    const tool2=(value='view',fields={})=>tool(o,'datecleanup',value,fields);
    const review=async mode=>{
      const list=await tool2();
      const row=list.lines.find(x=>x.includes('Roster354 spare')).split('.')[0];
      const pick=list.actions.find(x=>x.label.includes('Roster354 spare')).value;
      const selected=first(await tool2(pick));
      check('single date '+mode+' preview preserves the current date selection',selected.split(':').slice(0,4).join(':')===
        first(await tool2('form',{mode,rows:row})).split(':').slice(0,4).join(':'));
      return selected;
    };
    const cancel=await review('cancel');
    const status=()=>db.prepare('SELECT status FROM community_events WHERE id=?').bind(other).first('status');
    await db.prepare("INSERT INTO site_settings(key,value,updated_at) VALUES(?, '{}',unixepoch())").bind('raid-tools343:transfer:'+other).run();
    check('pairing a date blocks outstanding cancellation consent',await refused(()=>tool2(cancel))&&await status()==='scheduled');
    await db.prepare('DELETE FROM site_settings WHERE key=?').bind('raid-tools343:transfer:'+other).run();
    await tool2(await review('cancel'));
    check('cancelled future date stays recoverable with its original record and approval cannot replay',await status()==='cancelled'&&await refused(()=>tool2(cancel)));
    const recover=await review('restore'),replacement='replace354'.padEnd(22,'D');
    await event(replacement,'ROSTER354 SPARE',start+60).run();
    // A published or differently owned replacement never enters the list
    // itself, so a changed page alone cannot provide the safety check.
    await db.prepare('UPDATE community_events SET created_by=? WHERE id=?').bind(r.id,replacement).run();
    check('a same-time replacement blocks recovery at approval and on refresh, including a title with changed case',
      await refused(()=>tool2(recover))&&await status()==='cancelled'&&!(await tool2()).lines.some(l=>l.includes('Roster354 spare')));
    await db.prepare('DELETE FROM community_events WHERE id=?').bind(replacement).run();
    await tool2(await review('restore'));
    check('private date recovery preserves the original signup without posting',await status()==='scheduled'&&
      (await db.prepare('SELECT decision FROM community_event_signups WHERE event_id=?').bind(other).first('decision'))==='accepted');
    const balance=()=>db.prepare('SELECT sum(amount) n FROM raid_points339 WHERE subject=?').bind(r.id).first('n');
    await db.prepare(`INSERT INTO raid_points339(receipt,subject,recorded_by,event_id,starts_at,kind,lot,amount,at)
      VALUES(?1,?2,?3,?4,?5,'award',0,7,?6)`).bind('points354'.padEnd(22,'X'),r.id,o.id,other,earlier,at).run();
    const dkp=(value,who=o)=>operations343(env,who,old,'dkp',value,{});
    const reset=first(await dkp('reset:0'));
    check('guild standings require administrator approval and resets are private previews',
      (await dkp('wallets:0')).lines.some(l=>l.includes('7 points'))&&await refused(()=>dkp('wallets:0',r))&&await balance()===7);
    await dkp(reset);
    check('season reset posts a ledger correction, once, without deleting the previous wallet',await balance()===0&&await refused(()=>dkp(reset)));
    const revert=(await dkp('ledger:0')).actions.find(x=>x.value.startsWith('undo:'));
    const signedRevert=first(await dkp(revert.value));
    const limited={...env,SITE_ADMINS:''};
    const tryUndo=value=>operations343(limited,o,old,'dkp',value,{});
    check('a guild season receipt and its signed reversal require a current admin even on the original event',
      revert.value.startsWith('undo:DKP54')&&await refused(()=>tryUndo(revert.value))&&await refused(()=>tryUndo(signedRevert))&&await balance()===0);
    await dkp(signedRevert);
    check('guild season reset can be reversed by its own receipt',await balance()===7);
    const clock=await tool(o,'timers','form',{when:'+1h',zone:''});
    await tool(o,'timers',clock.actions[0].value);
    const alarms=(await tool(r,'timers','alarms')).copy;
    check('calendar alarms are personal exports and contain no player or organizer ID',
      alarms.includes('BEGIN:VALARM')&&alarms.includes('TRIGGER:PT0S')&&!alarms.includes(r.id)&&!alarms.includes(o.id));
    const numbered="WITH RECURSIVE n(x) AS (VALUES(1) UNION ALL SELECT x+1 FROM n WHERE x<99) ";
    const subject="'8000000003540000'||printf('%02d',x)",name="'Participant '||printf('%02d',x)||' Wonderland'";
    await db.batch([
      db.prepare(numbered+"INSERT INTO site_users(discord_id,username,first_login,last_login) SELECT "+subject+","+name+",?1,?1 FROM n").bind(at),
      db.prepare(numbered+"INSERT INTO members(discord_id) SELECT "+subject+" FROM n"),
      db.prepare(numbered+"INSERT INTO characters(name_key,name,guid,discord_id,status,bound_at,verified_at) SELECT lower("+name+"),"+name+",'Player-354-'||printf('%08x',x),"+subject+",'member',?1,?1 FROM n").bind(at),
      db.prepare(numbered+"INSERT INTO community_event_signups(event_id,discord_id,status,rsvp_starts_at,updated_at,decision,raid_role) SELECT ?1,"+subject+",'yes',?2,?2,'accepted','healer' FROM n").bind(other,start+60)
    ]);
    const oneWallet=first(await dkp('season403'));
    await db.prepare(numbered+"INSERT INTO raid_points339(receipt,subject,recorded_by,event_id,starts_at,kind,lot,amount,at) SELECT '403r'||"+subject+","+subject+",?1,?2,?3,'award',0,4,?4 FROM n WHERE x<=21")
      .bind(o.id,other,earlier,at).run();
    const step=first(await dkp('season403'));
    check('season-wide review is admin only and a changed wallet set invalidates the original preview',
      step.startsWith('season403:page:1:')&&await refused(()=>dkp(oneWallet))&&await refused(()=>dkp('season403',r))&&
      await refused(()=>dkp(step.replace(':page:',':save:')))&&await balance()===7);
    const finish=first(await dkp(step));
    const result403=await dkp(finish);
    check('season reset posts reviewed wallets together across pages and preserves a receipt per page',
      result403.lines[0].includes('22 wallets')&&result403.lines.length===3&&await balance()===0&&await refused(()=>dkp(finish)));
    for(const group of result403.lines.slice(1))await dkp(first(await dkp('undo:'+group)));
    check('season reset can be wholly reversed with the original ledger',await balance()===7);
    const big=await ask(other);
    await tool(o,'invites',first(big));
    const pending=await click(o,'invites');
    check('a complete 100-seat source fits one preview and private participant pages include no IDs',
      big.lines.join('\n').length<4096&&await appointments()===101&&pending.embeds[0].description.includes('100 invited')&&
      !pending.embeds[0].description.includes('8000000003540000'));
    const [second]=await readCalendar219(env,o,other);
    const service=(key,value='view',fields={})=>operations343(env,o,second,key,value,fields);
    const approval=first(await service('draw','form',{dice:'draw 100'}));
    const full=await service('draw',approval);
    const last=await service('draw','result:6');
    check('a single draw can rank 100 eligible participants with paged results and no reroll',
      full.lines.filter(x=>x.includes('pool position')).length===16&&last.lines.some(x=>x.startsWith('100. '))&&
      await refused(()=>service('draw',approval)));
    const batch=first(await service('seatcleanup','form',{mode:'bench',rows:'1,2,11'}));
    await service('seatcleanup',batch);
    check('batch transfer to the bench applies exactly the reviewed set',
      await db.prepare("SELECT count(*) n FROM community_event_signups WHERE event_id=? AND decision='bench'").bind(other).first('n')===3&&
      await refused(()=>service('seatcleanup',batch)));
    await clearSettingsAttribution348(env,r.id).run();
    check('the privacy scrub severs a participant invitation and removes its content',await appointments()===100);
  } finally {
    await db.batch([
      db.prepare('DELETE FROM raid_points339 WHERE event_id=? OR event_id IN (SELECT substr(key,-22) FROM site_settings WHERE key GLOB ?)').bind(other,wallet+'*'),
      db.prepare('DELETE FROM site_settings WHERE key GLOB ? OR key GLOB ? OR key=? OR key=?').bind(wallet+'*',prefix+'*','raid-tools343:timers:'+id,'raid-tools343:transfer:'+other),
      ...['community_event_changes','community_event_signups','community_event_attendance'].map(t=>db.prepare('DELETE FROM '+t+' WHERE event_id IN (?,?,?)').bind(id,other,past)),
      db.prepare('DELETE FROM site_settings WHERE key=? OR key=?').bind('raid-tools343:invite-revision354:'+id,'raid-tools343:draw:'+other+':'+(start+60)),
      db.prepare("DELETE FROM characters WHERE discord_id GLOB '8000000003540000??'"),
      db.prepare("DELETE FROM members WHERE discord_id GLOB '8000000003540000??'"),
      db.prepare("DELETE FROM site_users WHERE discord_id GLOB '8000000003540000??'"),
      db.prepare('DELETE FROM community_events WHERE id IN (?,?,?,?)').bind(id,other,past,'replace354'.padEnd(22,'D'))
    ]);
  }
}
