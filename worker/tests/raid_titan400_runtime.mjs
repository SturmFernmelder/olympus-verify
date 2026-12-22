// The isolated raidPlanner Worker signs all three local OAuth sessions. Only
// HTTP to Discord is mocked. The real D1 stores the votes and attendance.
import { DISCORD_BOT_OWNER_225 as owner } from '../src/discord-command-owner225';
import { ASMONGOLD_ID, FOREVER_RAID_CHANNEL, VERIFY_APP_ID } from '../src/forever-discord';
import { CANONICAL_PROFILE233, CANONICAL_RANKS233 } from '../src/canonical-ranks233';
import { communityPackedExportPlan, communityScopedExportPlan } from '../src/community-data-registry';
import { clearSettingsAttribution348 } from '../src/raid-feeds-data348';
import { titanAnswer404 } from '../src/raid-titan400';
import { raidDay } from '../src/raid-logs410';

import { bosses404 } from '../public/static/titan-bosses404.js';
import { checkLineups402 } from './titan_shared402_runtime.mjs';
import { checkTargeted414 } from './raid_targeted414_runtime.mjs';
import { checkTitanInvite414 } from './raid_titan_invite414_runtime.mjs';

export async function checkTitan400({fixture,check,api,ownerCookie,officerCookie,memberCookie,officer}) {
  const env={...fixture,GUILD_ID:ASMONGOLD_ID,SITE_GUILD_ID:ASMONGOLD_ID,INTROS_GUILD_ID:ASMONGOLD_ID,
    DISCORD_APP_ID:VERIFY_APP_ID,DISCORD_BOT_TOKEN:'synthetic-schedule370-officer',
    FOREVER_RAID_CHANNEL_ID:FOREVER_RAID_CHANNEL,SITE_ADMINS:owner+','+officer,
    CANONICAL_RANKS233:JSON.stringify({version:1,enabled:true,profile:CANONICAL_PROFILE233,guildId:ASMONGOLD_ID,
      ranks:CANONICAL_RANKS233.map(r=>({...r,permissions:'0'}))})};
  const db=env.DB, sql=(q,...params)=>db.prepare(q).bind(...params);
  const poll=(body={mode:'read'},cookie=ownerCookie,cfg=env,headers)=>api(cookie,'/raid-planning',
    {action:'titan400',...body},'POST',cfg,headers);
  const weekly=async cookie=>(await poll({action:'weekly394',mode:'read'},cookie)).data;
  const overview=cookie=>api(cookie,'/attendance/overview',undefined,'GET',env);
  const read=async (cfg=env)=>{
    const res=await poll(undefined,ownerCookie,cfg);
    if(res.status!==200 || !res.data?.ok)throw Error('titan400 read '+res.status+' '+res.data?.error);
    return res.data;
  };
  const copy=async (build=communityPackedExportPlan,id=owner,pilot=true)=>{
    const plan=build(env,id,['raid_teams']);
    const {records}=plan.shape(await db.batch(plan.statements)).raid_teams;
    return records.find(({entry,value})=>pilot?entry==='titanVanguard':
      entry!=='titanVanguard'&&value?.profile?.notes==='Holiday poll only.')?.value;
  };
  const answer={first:'Fern',last:'Melder',guild:'OLYMPUS PRIME',linked:true,cls:'paladin',spec:'holy',role:'healer',
    flex:['tank','melee'],sizes:[40,20],other:[10],otherTeams:{10:'olympus'},lead:[20],standby:true,notes:'Test availability only.',
    zone:'Asia/Kathmandu',hours:'00110011'.repeat(21)};
  const identity='titan400-owner',event='titan400attendance0001';
  const attendance=()=>sql('SELECT state FROM community_event_attendance WHERE event_id=?',event).first();
  const verify=on=>sql('UPDATE characters SET verified_at=CASE WHEN ?1 THEN unixepoch() ELSE NULL END WHERE name_key=?2',on?1:0,identity).run();
  try {
    await db.batch([
      sql('INSERT OR IGNORE INTO members(discord_id) VALUES(?)',owner),
      sql("INSERT INTO characters(name_key,name,guid,discord_id,status,bound_at,verified_at) VALUES(?,'Fern Melder','Player-87-00000400',?,'member',unixepoch(),unixepoch())",identity,owner),
    ]);
    await checkTargeted414(env,check,ownerCookie);
    const preview=await overview(ownerCookie),unrelated=await overview(officerCookie);
    check('the signed-in owner receives practice separately from all real attendance, another admin receives none',
      preview.status===200 && preview.data.practice?.repeatNoShows===2 && preview.data.practice.displayName==='Fernmelder' &&
      !('ref' in preview.data.practice) && !preview.data.entries.some(e=>e.displayName==='Fernmelder') &&
      unrelated.status===200 && !unrelated.data.practice, [preview.status,unrelated.status]);
    const general=await weekly(ownerCookie), regular=await weekly(memberCookie);
    const first=await read();
    check('only invited accounts see the Titan pilot link and opening the poll cannot create an answer',
      general.titanPilot===true && regular.titanPilot===false && first.mine===null && first.revision===0 &&
      first.account===owner && first.organizer && first.responses.length===0 && first.characters.join()==='Fern Melder' &&
      first.zones.some(z=>z==='Asia/Katmandu'||z===answer.zone) && first.specs.paladin.some(s=>s.key===answer.spec) && !await copy(),
      [general.titanPilot,regular.titanPilot,first.organizer,first.characters.length,first.responses?.length]);
    const save={mode:'save',answer,viewer:first.viewer,revision:first.revision};
    for (const other of [memberCookie,officerCookie]) {
      const res=await poll(undefined,other);
      check('a non-invited '+(other===memberCookie?'member':'administrator')+' cannot see or submit the private poll',
        res.status===403 && !res.data?.characters && !res.data?.responses && (await poll(save,other)).status===403);
    }
    check('the pilot rejects unsigned requests, a different account, a foreign origin and an obsolete page',
      [401,403].includes((await poll(undefined,'')).status) &&
      (await poll({...save,viewer:regular.viewer})).status===403 &&
      (await poll(save,ownerCookie,env,{Origin:'https://elsewhere.invalid'})).status===403 &&
      (await poll(save,ownerCookie,env,{'X-Olympus':'1'})).status===409);
    for (const [label,bad] of [['missing last name',{last:''}],['wrong guild',{guild:'Other Guild'}],
      ['wrong specialization',{spec:'arms'}],['overlapping sizes',{other:[20]}],['unavailable leadership',{lead:[10]}],
      ['mismatched main role',{role:'ranged'}],['specialization conflict',{spec:'protection',role:'healer'}],
      ['impossible flex role',{flex:['ranged']}],['missing team answer',{otherTeams:{}}],
      ['team for a different size',{otherTeams:{20:'outside'}}],['invented team category',{otherTeams:{10:'allied'}}],
      ['extra team entry',{otherTeams:{10:'olympus',40:'outside'}}],['invalid team format',{otherTeams:['outside']}],
      ['duplicate role',{flex:['healer']}],['short week',{hours:answer.hours.slice(1)}],['invalid zone',{zone:'Bad/Zone'}],
      ['account field',{account:officer}]]) {
      check('invalid Titan response refused · '+label,(await poll({...save,answer:{...answer,...bad}})).status===400);
    }
    check('typed names cannot claim another linked character',
      (await poll({...save,answer:{...answer,last:'Elsewhere'}})).status===409 && !(await read()).mine);
    await db.batch([
      sql(`INSERT INTO community_events(id,op_id,title,capacity,starts_at,duration_min,ends_at,status,created_by,created_at,updated_at,retain_until)
        VALUES(?1,?1,'Titan synthetic raid',20,unixepoch()-3600,15,unixepoch()-2700,'scheduled',?2,unixepoch()-7200,unixepoch()-7200,unixepoch()+86400)`,event,owner),
      sql(`INSERT INTO community_event_attendance(event_id,discord_id,state,source,recorded_by,recorded_at)
        VALUES(?1,?2,'present','officer',?2,unixepoch()-3000)`,event,owner),
    ]);
    const submitted=await poll(save), current=await read(), row=current.responses?.[0];
    check('all 168 hours, build, flex, attendance by size and a verified character survive the pilot round trip',
      submitted.status===200 && current.revision>0 && current.revision===submitted.data.revision &&
      Object.keys(answer).every(k=>JSON.stringify(current.mine?.[k])===JSON.stringify(answer[k])) &&
      current.responses.length===1 && row.linked && row.verified && row.name==='Fern Melder' && row.hours===answer.hours &&
      row.attendance?.[20]?.attended===1 && row.attendance[20].responses===0 && row.attendance[20].noShows===0 &&
      row.attendance[20].lastAttended>0 && row.attendance[20].lastNoShow===null && row.attendance[10].attended===0 &&
      row.otherTeams[10]==='olympus' && row.sharedId?.length===24 && row.sharedId!==row.id &&
      row.history.join()==='20' && row.id.length===24 && !JSON.stringify(row).includes(owner) &&
      !('revision' in row) && !('key' in row),submitted.status);
    await checkLineups402({poll,check,sql,current,memberCookie,officerCookie,verify,owner});
    await checkTitan404({poll,check,db,sql,current,memberCookie,officerCookie,answer,copy,env});
    const noHistory=await read({...env,COMMUNITY_FEATURES:'events'});
    check('withheld history is distinct from zero and leaves lineup identity intact',
      noHistory.responses[0].attendance===null && noHistory.responses[0].id===row.id &&
      noHistory.responses[0].sharedId===row.sharedId && noHistory.shared.roster===current.shared.roster);
    const separate=await weekly(ownerCookie);
    check('the general weekly poll contains no Titan answers and the attendance switch hides returning badges',
      !separate.mine && !JSON.stringify(separate).includes(answer.notes) && !noHistory.responses[0].history.length);
    const packed=await copy(), scoped=await copy(communityScopedExportPlan);
    check('privacy copies include only the account’s own Titan character, profile and hours',
      packed?.profile?.first===answer.first && packed.profile.lead.join()==='20' && packed.profile.otherTeams[10]==='olympus' && packed.hours===answer.hours &&
      JSON.stringify(packed)===JSON.stringify(scoped) && !('revision' in packed) && !await copy(communityScopedExportPlan,officer));
    await verify(false);
    const stale=await read(), edit={...save,revision:current.revision};
    check('loss of the exact verified link removes its badge, selection and save authority immediately',
      !stale.characters.length && stale.responses[0].id!==row.id && stale.responses[0].linked===true &&
      stale.responses[0].verified===false && (await poll(edit)).status===409);
    await verify(true);
    const manual=await poll({...edit,answer:{...answer,linked:false,guild:'Another Guild',first:'Ñò',last:'Life',sizes:[],other:[40,20,10],
      otherTeams:{40:'outside',20:'olympus',10:'outside'},lead:[],cls:'druid',spec:'feral-combat',role:'tank',flex:['healer','melee','ranged']}});
    const after=await read();
    check('a manually entered character may decline all three sizes and never inherits the linked badge',
      manual.status===200 && after.responses[0].id!==row.id && after.mine?.first==='Ñò' && !after.mine.sizes.length && after.responses[0].verified===false &&
      after.responses[0].linked===false && !after.responses[0].history.length && after.responses[0].attendance[20].attended===1 &&
      after.mine.otherTeams[40]==='outside' && after.responses[0].otherTeams[20]==='olympus' && after.responses[0].otherTeams[10]==='outside' &&
      after.revision!==current.revision && (await poll(edit)).status===409);
    // A pre-.402 reply has no affiliation or enforced role mapping. Do not
    // manufacture an answer, mutate it on read or revoke withdrawal rights.
    await sql("UPDATE site_settings SET value=json_remove(value,'$.profile.otherTeams') WHERE key GLOB 'raid-tools343:titan400:*' AND updated_by=?",owner).run();
    const legacy=await read();
    check('legacy replies remain readable without assuming any guild affiliation',
      legacy.revision===after.revision && !legacy.mine.otherTeams && legacy.mine.other.length===3 &&
      Object.keys(legacy.responses[0].otherTeams).length===0 && legacy.responses[0].sharedId===after.responses[0].sharedId);
    const withdraw=revision=>poll({mode:'withdraw',viewer:first.viewer,revision});
    check('a stale withdrawal cannot erase a newer answer',(await withdraw(current.revision)).status===409);
    const withdrawn=await withdraw(after.revision), empty=await read();
    check('withdrawal clears the pilot and both exports without reviving old drafts or touching attendance',
      withdrawn.status===200 && empty.mine===null && empty.responses.length===0 && !await copy() &&
      !await copy(communityScopedExportPlan) && (await poll(save)).status===409 && (await attendance()).state==='present');
    const restored=await poll({...save,revision:empty.revision});
    if(restored.status!==200 || !await copy())throw Error('titan400 restore test fixture failed');
    const logKey='raid-tools343:titanEvidence409:fixture-birth:-',logSeat='abcdefghijklmnopabcdefgh';
    await sql("INSERT INTO site_settings(key,value,updated_at,updated_by) VALUES(?,json_object('seat',?,'20',1,'retain',unixepoch()+60),unixepoch(),?)",
      logKey,logSeat,owner).run();
    await clearSettingsAttribution348(env,owner).run();
    check('erasure removes the summary key and participation data even from de-attributed settings',
      !await sql("SELECT 1 FROM site_settings WHERE key=? OR instr(value,?)>0",logKey,logSeat).first());
    check('erasure removes the private Titan document and all public and private copies',
      !(await read()).responses.length && !await copy() && !await copy(communityScopedExportPlan) &&
      !await sql("SELECT 1 FROM site_settings WHERE value LIKE '%'||?||'%'",answer.notes).first());
    await checkTitanInvite414({env,check,api,ownerCookie,memberCookie,officerCookie,answer});
  } finally {
    await db.batch([
      sql('DELETE FROM community_event_attendance WHERE event_id=?',event),
      sql('DELETE FROM community_events WHERE id=?',event),
      sql('DELETE FROM characters WHERE name_key=?',identity),
    ]);
  }
}

// Keep these boundaries covered even when the real Worker clock has passed
// both holidays. The request handler never accepts a clock from the client.
function checkWeekBoundaries408(check,profile,christmas,newYear,off) {
  for(const [zone,midnight] of [
    ['America/Chicago','2026-12-28T06:00:00Z'],['Pacific/Kiritimati','2026-12-27T10:00:00Z'],
    ['Asia/Kathmandu','2026-12-27T18:15:00Z'],['Pacific/Honolulu','2026-12-28T10:00:00Z']
  ]){
    const second=Date.parse(midnight)/1000,after=second+7*86400;
    const parse=(at,holidays)=>titanAnswer404({...profile,zone,holidays},at);
    const both={[christmas]:off,[newYear]:off},last={[newYear]:off};
    check(zone+' requires both upcoming weeks and keeps Christmas through local Sunday',
      !parse(second-8*86400,last)&&!parse(second-8*86400,{[christmas]:off})&&
      !parse(second-1,last)&&!parse(second-1,{})&&!!parse(second-1,both));
    check(zone+' accepts only New Year’s week from local Monday and requires it through Sunday',
      !!parse(second,last)&&!parse(second,{[christmas]:off})&&!parse(after-1,{}));
    check(zone+' allows both elapsed weeks to be omitted and still validates any supplied grids',
      !!parse(after,{})&&!!parse(after,both)&&!parse(after,{[christmas]:'1'}));
  }
}

// Keep a real pilot answer in place while testing the public poll. A role or
// a signed-in website account alone must not unlock either planning roster.
async function checkTitan404({poll,check,db,sql,current,memberCookie,officerCookie,answer,copy,env}) {
  const send=(body={mode:'read'},cookie,cfg)=>poll({action:'titan404',...body},cookie,cfg);
  const read=async cookie=>{
    const res=await send(undefined,cookie);
    if(res.status!==200||!res.data?.ok)throw Error('titan404 read '+res.status+' '+res.data?.error);
    return res.data;
  };
  const first=await read(),member=await read(memberCookie),officer=await read(officerCookie);
  const privateOnly=data=>data.organizer===false&&!data.responses&&!data.shared;
  const packed=(kind,id=member.account)=>copy(kind,id,false);
  const all='1'.repeat(168),off='0'.repeat(168);
  const christmas='2026-12-21',newYear='2026-12-28';
  const clears={40:[],20:['Old Gloomlurker','The Wild King']};
  const profile={...answer,clears,linked:false,first:'Winter',last:'Healer',guild:'Example Guild',
    zone:'America/Chicago',hours:all,notes:'Holiday poll only.'};
  const unavailable={[christmas]:off,[newYear]:off};
  const save={mode:'save',viewer:member.viewer,revision:0,answer:{...profile,holidays:unavailable}};
  const pilot=()=>poll().then(r=>r.data);
  checkWeekBoundaries408(check,profile,christmas,newYear,off);
  check('the member poll starts empty, separate from the invited pilot and its viewer',
    first.organizer&&first.viewer!==current.viewer&&!first.mine&&first.revision===0&&first.responses.length===0&&
    first.shared.lineups.length===0&&privateOnly(member)&&privateOnly(officer)&&
    [401,403].includes((await send(undefined,'')).status)&&
    (await send({...save,viewer:current.viewer})).status===403&&
    (await send(save,officerCookie)).status===403);
  for(const [label,holidays] of [
    ['missing',undefined],['null',null],['array',[]],['unknown week',{...unavailable,'2027-01-04':all}],
    ['short',{...unavailable,[christmas]:all.slice(1)}],['long',{...unavailable,[newYear]:all+'0'}],
    ['nonbinary',{[christmas]:all,[newYear]:'2'+all.slice(1)}],['nontext',{...unavailable,[newYear]:false}],
  ]){
    const result=await send({...save,answer:{...profile,holidays}},memberCookie);
    check('holiday grids reject '+label,result.status===400,result.status);
  }
  const rejectIncomplete=async revision=>{
    const reject=async (label,fields)=>{
      const res=await send({...save,revision,answer:{...save.answer,...fields}},memberCookie);
      check((revision?'update':'new reply')+' rejects '+label,
        res.status===400&&res.data.error==='titan_input'&&/usual hours/.test(res.data.message)&&/holiday week/.test(res.data.message),res.status);
    };
    await reject('an unconfirmed blank usual week',{hours:off});
    await reject('a blank grid with confirmation declined',{hours:off,noRegularHours:false});
    await reject('a confirmation contradicting selected hours',{noRegularHours:true});
    await reject('a nonboolean confirmation',{hours:off,noRegularHours:'true'});
    await reject('a null confirmation',{noRegularHours:null});
    await reject('a client clock',{at:Date.UTC(2027,0,4,6)/1000});
    // Test real submissions during the poll, leaving a small margin for a
    // request crossing midnight. Fixed-clock cases above cover the exact edge.
    if(Date.now()+60000<Date.UTC(2026,11,28,6))await reject('missing Christmas week',{holidays:{[newYear]:off}});
    if(Date.now()+60000<Date.UTC(2027,0,4,6))await reject('missing New Year’s week',{holidays:{[christmas]:off}});
  };
  await rejectIncomplete(0);
  for(const [why,bad] of [
    ['missing',undefined],['null',null],['list',[]],['unanswered',{}],
    ['incomplete',{20:[]}],['extra',{...clears,10:[]}],['not an array',{40:false,20:[]}],
    ['duplicated',{40:['Onyxia','Onyxia'],20:[]}],['wrong raid',{40:[],20:['Onyxia']}],
    ['unknown',{40:[],20:['Other boss']}]
  ]){
    const rejected=await send({...save,answer:{...save.answer,clears:bad}},memberCookie);
    check('boss clears reject '+why,rejected.status===400,rejected.status);
  }
  const allClears={...save.answer,hours:off,noRegularHours:true,other:[],otherTeams:{},sizes:[40,20,10],clears:bosses404};
  const initial=await send({...save,answer:allClears},memberCookie);
  check('all 23 Forever encounters can be saved together, including the optional boss',
    initial.status===200&&[40,20,10].every((size,i)=>
      initial.data.mine.clears[size].length===[1,13,9][i])&&initial.data.mine.clears[10].includes('Umbrinoth'));

  check('explicit unavailability survives all three grids without persisting the confirmation or allowing a stale revision',
    privateOnly(initial.data)&&initial.data.mine?.hours===off&&initial.data.mine.holidays[christmas]===off&&
    initial.data.mine.holidays[newYear]===off&&!('noRegularHours' in initial.data.mine)&&
    !JSON.stringify(await packed()).includes('noRegularHours')&&(await send(save,memberCookie)).status===409);
  // Recreate the saved shape from before .408. Only this synthetic D1
  // fixture may omit active weeks. Neither reads nor rejected edits fill them.
  const legacy=hours=>sql(`UPDATE site_settings SET value=json_set(value,'$.profile.holidays',json('{}'),'$.hours',?)
    WHERE key GLOB 'raid-tools343:titan404:*' AND updated_by=?`,hours.match(/.{12}/g).join(' '),member.account).run();
  await legacy(all);
  await rejectIncomplete(initial.data.revision);
  const saved=await read(memberCookie);
  check('an incomplete legacy reply survives reads and refused edits with the same revision',
    saved.revision===initial.data.revision&&saved.mine.hours===all&&!Object.keys(saved.mine.holidays).length);
  const slots=pid=>({targets:{tank:2,healer:4,melee:7,ranged:7},
    slots:Array.from({length:20},(_,i)=>i===0?[pid,'healer']:null),replacements:[]});
  const draft=(view,person,at)=>({mode:'saveLineup',viewer:view.viewer,key:'20/'+at+'/1',
    revision:null,roster:view.shared.roster,draft:slots(person.sharedId)});
  // 05:00 UTC is still Sunday night in Chicago. The second half of a
  // 05:30 UTC run falls in the next local holiday week.
  const sunday=Date.UTC(2026,11,28,5)/1000,empty=await read();
  const unanswered=draft(empty,empty.responses[0],sunday);
  check('a regular weekly Yes cannot stand in for an unanswered holiday hour',
    (await send(unanswered)).status===400);
  const holidays={[christmas]:off.slice(1)+'1',[newYear]:'0'+all.slice(1)};
  const edit={...save,revision:initial.data.revision,answer:{...profile,holidays,noRegularHours:false}};
  const edited=await send(edit,memberCookie),mine=await read(memberCookie),view=await read();
  const person=view.responses[0],matches=v=>v?.[christmas]===holidays[christmas]&&v[newYear]===holidays[newYear];
  check('both dated grids round trip to the respondent and invited planner without leaking private roster data',
    edited.status===200&&privateOnly(mine)&&matches(mine.mine.holidays)&&view.responses.length===1&&
    JSON.stringify(person.clears)===JSON.stringify(clears)&&JSON.stringify(mine.mine.clears)===JSON.stringify(clears)&&
    matches(person.holidays)&&person.name==='Winter Healer'&&!person.verified&&person.linked===false&&!view.mine&&
    [10,20,40].every(n=>person.attendance?.[n]?.attended===0&&person.attendance[n].noShows===0&&
      person.attendance[n].responses===0&&person.attendance[n].lastAttended===null&&person.attendance[n].lastNoShow===null)&&
    !JSON.stringify(person).includes(member.account)&&view.shared.roster!==empty.shared.roster&&
    (await send(unanswered)).status===409);
  const proposed=draft(view,person,sunday);
  for(const [cookie,viewer] of [[memberCookie,member.viewer],[officerCookie,officer.viewer]]){
    check('non-invited members and administrators cannot load or update shared holiday seats',
      (await send({mode:'listLineups',viewer},cookie)).status===403&&
      (await send({...proposed,viewer},cookie)).status===403);
  }
  check('the full raid must fit both local weeks and no private pilot seat may be reused',
    (await send(draft(view,person,sunday+1800))).status===400&&
    (await send(draft(view,current.responses[0],sunday))).status===400);
  // After this holiday passes, keep exercising a real creation in the
  // rolling D1 write window. The negative holiday validations above always run.
  const now=Math.floor(Date.now()/1000);
  const start=sunday>=now-6*86400&&sunday<=now+69*86400?sunday:Math.ceil(now/3600)*3600+3*86400;
  const plan=draft(view,person,start);
  try{
    const made=await send(plan),shared=await send({mode:'listLineups',viewer:view.viewer}),prior=await pilot();
    check('a collaborative draft is readable by the organizer only and independent of pilot revisions and seats',
      made.status===200&&shared.data.lineups[0]?.draft.slots[0][0]===person.sharedId&&
      privateOnly(await read(memberCookie))&&privateOnly(await read(officerCookie))&&
      prior.revision===current.revision&&prior.shared.roster===current.shared.roster&&
      prior.responses.length===1&&prior.shared.lineups.length===0&&prior.mine.notes===answer.notes,
      made.status);
    const exported=await packed(),scoped=await packed(communityScopedExportPlan);
    check('both privacy exports preserve only the respondent’s own holiday masks',
      JSON.stringify(exported?.profile?.clears??exported?.clears)===JSON.stringify(clears)&&
      matches(exported?.profile?.holidays??exported?.holidays)&&JSON.stringify(scoped)===JSON.stringify(exported)&&
      !('revision' in exported)&&!('ref402' in exported)&&!await packed(undefined,first.account));
    const analysis={mode:'analysis',viewer:view.viewer},inspect=async cfg=>(await send(analysis,undefined,cfg)).data;
    const seed={mode:'importLogSummary',viewer:view.viewer,rows:[[person.sharedId,1,2,1,10]]};
    const proof=()=>sql("SELECT value FROM site_settings WHERE key GLOB 'raid-tools343:titanEvidence409:*' AND updated_by=?",member.account).first();
    const snapshot=async()=>JSON.stringify((await db.prepare(`SELECT * FROM site_settings
      WHERE key GLOB 'raid-tools343:titan404:*' OR key GLOB 'raid-tools343:titanDraft404:*' ORDER BY key`).all()).results);
    const before=await snapshot();
    for(const [cookie,viewer] of [[memberCookie,member.viewer],[officerCookie,officer.viewer]]){
      const result=await send({...analysis,viewer},cookie);
      check('analysis and log import reject non-invited accounts including another site administrator',
        result.status===403&&!result.data.responses&&!result.data.blocked&&(await send({...seed,viewer},cookie)).status===403);
    }
    check('analysis binds to the public poll viewer and accepts no draft, clock or write fields',
      (await send({...analysis,viewer:current.viewer})).status===403&&
      (await send({...analysis,draft:plan.draft})).status===400&&(await send({...analysis,now})).status===400&&
      (await send({...analysis,action:'titan400'})).status===400);
    check('only the owner can import current participant references and bounded log counts',
      (await send({...seed,viewer:member.viewer})).status===403&&
      (await send({...seed,rows:[[person.sharedId,1,2,1,11]]})).status===400&&
      (await send({...seed,rows:[...seed.rows,...seed.rows]})).status===400&&
      (await send({...seed,rows:[...seed.rows,[current.responses[0].sharedId,0,1,1,5]]})).status===409&&
      !await proof());
    const seeded=await send(seed),summary=(await packed())?.logParticipation;
    check('the historical supplement is insert-only, with no seat token in either respondent privacy copy',
      seeded.status===200&&seeded.data.imported===1&&(await send(seed)).status===409&&
      summary?.[10]===1&&summary[20]===2&&summary[40]===1&&summary.pulls===10&&summary.retain>now&&!('seat' in summary)&&
      JSON.stringify((await packed(communityScopedExportPlan))?.logParticipation)===JSON.stringify(summary),seeded.status);
    const extend={mode:'extendLogSummary',viewer:view.viewer};
    await sql(`UPDATE site_settings SET value=json_set(value,'$.retain',updated_at+35*86400)
      WHERE key GLOB 'raid-tools343:titanEvidence409:*' AND updated_by=?`,member.account).run();
    const deniedExtension=await send({...extend,viewer:officer.viewer},officerCookie);
    const extension=await send(extend);
    const extended=(await packed()).logParticipation;
    check('only the owner can extend a live .409 supplement once, capped at the lifetime of this reply',
      deniedExtension.status===403&&extension.status===200&&extension.data.extended===1&&
      extended.retain===summary.retain&&(await send(extend)).status===409,JSON.stringify(extension.data));
    const currentLinks=(await sql("SELECT name_key FROM characters WHERE discord_id=? AND status='member'",member.account).all()).results;
    try{
      await sql("UPDATE characters SET status='queued' WHERE discord_id=? AND status='member'",member.account).run();
      const unlinked=await inspect(),app=unlinked.responses?.[0];
      check('the invited officer sees reviewed logs for an unlinked applicant without assuming event history',
        currentLinks.length>0&&unlinked.canReadHistory===true&&app?.attendance===null&&app.evidence?.[20]===2&&
        app.history.length===0&&!JSON.stringify(unlinked).includes(member.account));
    }finally{
      for(const link of currentLinks)await sql("UPDATE characters SET status='member' WHERE name_key=?",link.name_key).run();
    }
    const noHistory=await inspect({...env,COMMUNITY_FEATURES:'events'});
    check('withheld history hides imported participation without denying authorized availability analysis',
      noHistory.ok&&noHistory.canReadHistory===false&&noHistory.responses.length===1&&noHistory.responses[0].attendance===null&&noHistory.responses[0].evidence===null);
    const source=await sql("SELECT key FROM site_settings WHERE key GLOB 'raid-tools343:titan404:*' AND updated_by=?",member.account).first();
    const suffix=source.key.slice('raid-tools343:titan404:'.length);
    const seat=JSON.parse((await proof()).value).seat;
    const sourcePrefix='raid-tools343:titanSource411:'+suffix+':';
    const report=(source,size,at)=>sql('INSERT INTO site_settings(key,value,updated_at,updated_by) VALUES(?,?,?,?)',
      sourcePrefix+source+':'+size+':'+raidDay(at),JSON.stringify({source,size,at,seat,retain:now+10000}),now,member.account);
    const imported=async()=>(await sql('SELECT COUNT(*) n FROM site_settings WHERE key GLOB ?',sourcePrefix+'*').first()).n;
    await checkApplicantHistory406({check,read,db,sql,memberCookie,officerCookie,respondent:member.account,
      person,prior:shared.data,packed,inspect,report});
    const hidden=await inspect({...env,COMMUNITY_FEATURES:'events'});
    check('disabling attendance also hides provider summaries and synchronization status',
      hidden.sourceStatus411===null&&hidden.responses[0].sources411===null&&hidden.responses[0].evidence===null);
    const dayKey='raid-tools343:titanLog410:'+suffix+':20:'+raidDay(now-10);
    const previousKey='raid-tools343:titanArchive410:'+suffix+':40:'+now;
    for(const [key,value] of [[dayKey,{seat,at:now-10,size:20}],[previousKey,{at:now-86400,size:40}]]){
      await sql("INSERT INTO site_settings(key,value,updated_at,updated_by) VALUES(?,?,?,?)",
        key,JSON.stringify({...value,retain:now+10000}),now,member.account).run();
    }
    await report('wcl',20,now-10).run();
    const days=(await inspect()).responses[0].evidence,copy410=await packed(),providerCount=await imported();
    check('the local and WCL records add just one new Hyjal night, and exports retain provenance without seat IDs',
      days.unique[20]===3&&providerCount>=3&&copy410.sources.length===providerCount&&
      copy410.sources.every(d=>!('seat' in d))&&
      JSON.stringify((await packed(communityScopedExportPlan)).sources)===JSON.stringify(copy410.sources));
    check('import and analysis refreshes preserve every submission and lineup byte for byte',before===await snapshot());
    check('separate automatic raid days and archived public positives have human-readable respondent exports',
      days?.[20]===3&&days.recent===now-10&&days.archived?.[40]===1&&
      copy410.logDays?.length===1&&copy410.previousRaids?.length===1&&!JSON.stringify(copy410).includes(seat));
    const remove=revision=>send({mode:'withdraw',viewer:member.viewer,revision},memberCookie);
    await legacy(off);
    check('analysis follows changed answers and a rejected withdrawal cannot remove log participation',
      (await inspect()).responses[0].hours===off&&(await remove(initial.data.revision)).status===409&&!!await proof()&&
      await imported()===providerCount);
    check('an unanswered legacy reply can be withdrawn, revoking planning and export access without changing the pilot',
      (await remove(mine.revision)).status===200&&!await proof()&&await imported()===0&&
      !await sql("SELECT 1 FROM site_settings WHERE key IN (?,?)",dayKey,previousKey).first()&&!(await inspect()).responses.length&&
      (await read(memberCookie)).mine===null&&!(await read()).responses.length&&
      (await send({...plan,revision:made.data.revision})).status===409&&!(await packed())&&
      !(await packed(communityScopedExportPlan))&&(await pilot()).revision===current.revision);
  }finally{
    await sql('DELETE FROM site_settings WHERE key=?','raid-tools343:titanDraft404:'+plan.key).run();
  }
}

// Exercise the applicant read while a genuine shared draft references the
// applicant. Only the synthetic calendar fixtures below are ever changed.
async function checkApplicantHistory406({check,read,db,sql,memberCookie,officerCookie,respondent,person,prior,packed,inspect,report}) {
  const now=Math.floor(Date.now()/1000),at=n=>now-3600*n;
  const key=n=>'titan406'+String(n).padStart(14,'0');
  const date=(n,size,{op=key(n),status='scheduled',start=at(n),retain=now+86400}={})=>
    sql(`INSERT INTO community_events(id,op_id,title,capacity,starts_at,duration_min,ends_at,status,created_by,created_at,updated_at,retain_until)
      VALUES(?1,?2,'Private 406 fixture',?3,?4,15,?4+900,?5,?6,?4-60,?4-60,?7)`,key(n),op,size,start,status,owner,retain);
  const reply=(n,status='yes',start=at(n))=>
    sql(`INSERT INTO community_event_signups(event_id,discord_id,status,decision,rsvp_starts_at,updated_at)
      VALUES(?1,?2,?3,CASE WHEN ?3='yes' THEN 'accepted' END,?4,?4-5)`,key(n),respondent,status,start);
  const mark=(n,state='present',source='officer')=>
    sql(`INSERT INTO community_event_attendance(event_id,discord_id,state,recorded_at,source,recorded_by,write_nonce)
      VALUES(?1,?2,?3,?4,?5,?6,'mark406')`,key(n),respondent,state,at(n)+1000,source,owner);
  const receipt=n=>sql(`INSERT INTO community_event_changes(event_id,actor,action,at,fields)
    SELECT e.id,a.discord_id,'updated',a.recorded_at,json_array('raidNoShow398',a.revision,e.starts_at,a.write_nonce)
    FROM community_events e JOIN community_event_attendance a ON a.event_id=e.id
    WHERE e.id=? AND a.discord_id=?`,key(n),respondent);
  try{
    await db.batch([
      date(1,10),mark(1), // Walk-in, even though this size is not requested.
      date(2,40),reply(2),mark(2),date(3,40,{op:'series336:'+key(3)}),mark(3),
      date(4,20),reply(4),mark(4,'absent'),receipt(4),
      date(5,20),reply(5),mark(5,'absent'),receipt(5),
      date(6,20),reply(6),mark(6,'absent'), // No receipt.
      date(7,20),reply(7,'tentative'),mark(7,'present','observed'),
      date(8,20),reply(8,'no'),date(9,20),reply(9,'yes',at(9)-60),mark(9,'absent'),receipt(9),
      date(10,20,{status:'cancelled'}),reply(10),mark(10),
      date(11,20,{op:'community370:'+key(11)}),reply(11),mark(11),
      date(12,20,{retain:now-1}),reply(12),mark(12),
      date(13,20,{start:now-60}),reply(13,'yes',now-60),mark(13),
      date(14,20,{op:'team316:'+key(14)}),reply(14),mark(14),
      date(15,20,{op:'community370:'+key(15),start:at(-3)}),
      date(16,20,{op:'team316:'+key(16),start:at(-4)}),
      date(17,20,{status:'cancelled',start:at(-5)}),
      date(18,10,{start:at(-6)}),
      date(19,20,{start:at(-7)}),
      sql("UPDATE community_events SET title='Practice test only' WHERE id=?",key(19)),
    ]);
    const summary=await read(),app=summary.responses[0],stats=app.attendance;
    const analysis=await inspect(),visible=analysis.responses?.[0],occupied=analysis.blocked;
    check('analysis returns public occupied intervals without private teams, tests, cancellations or names',
      analysis.ok&&analysis.account===owner&&analysis.canImport&&analysis.organizer&&analysis.viewer===summary.viewer&&
      Math.abs(analysis.now-now)<120&&occupied.every(v=>Object.keys(v).sort().join()==='end,start')&&
      [3,6].every(n=>occupied.some(v=>v.start===at(-n)&&v.end===at(-n)+900))&&
      ![4,5,7].some(n=>occupied.some(v=>v.start===at(-n)))&&!('shared' in analysis)&&!('mine' in analysis));
    check('the restricted analysis binds imported evidence to the applicant and keeps live history independent',
      visible?.sharedId===person.sharedId&&visible.organizer===false&&visible.evidence?.[10]===1&&
      visible.evidence[20]===2&&visible.evidence[40]===1&&visible.evidence.pulls===10&&!('seat' in visible.evidence)&&
      JSON.stringify(visible.attendance)===JSON.stringify(stats)&&!JSON.stringify(analysis).includes(respondent)&&
      !JSON.stringify(analysis).includes('Private 406 fixture')&&!('evidence' in app));
    check('visible completed raids count responses and officer attendance independently, once per date',
      stats?.[40].attended===2&&stats[40].responses===1&&stats[40].lastAttended===at(2)&&
      stats[10].attended===1&&stats[10].responses===0&&app.history.join()==='40'&&
      stats[20].responses===5&&stats[20].attended===0&&stats[20].lastAttended===null);
    check('only current explicit no-show receipts for accepted seats count, with the latest raid start in seconds',
      stats[20].noShows===2&&stats[20].lastNoShow===at(4)&&stats[40].noShows===0&&stats[10].noShows===0);
    await report('sheet',20,at(1)).run();
    const planned=(await inspect()).responses[0];
    check('a checkmark in Comms’ sheet signals planning only, never attendance, a cleared absence or a returning badge',
      planned.sources411.sheet.join()==='20'&&!planned.sources411.reports.length&&
      JSON.stringify(planned.evidence)===JSON.stringify(visible.evidence)&&
      JSON.stringify(planned.attendance)===JSON.stringify(visible.attendance)&&planned.history.join()===visible.history.join());
    const serialized=JSON.stringify(app);
    check('the applicant aggregate discloses no event identifiers, names, player IDs, or receipt details',
      ![key(4),respondent,owner,'Private 406 fixture','mark406','raidNoShow398'].some(x=>serialized.includes(x)));
    for(const cookie of [memberCookie,officerCookie]){
      const other=await read(cookie);
      check('a respondent or unrelated admin cannot see applicant history on the member poll',
        !other.organizer&&!other.responses&&!other.shared&&!JSON.stringify(other).includes('lastNoShow'));
    }
    await db.batch([
      sql('UPDATE community_event_attendance SET revision=revision+1 WHERE event_id=?',key(4)),
      sql("UPDATE community_event_signups SET decision='bench' WHERE event_id=?",key(5)),
      sql("UPDATE community_event_attendance SET state='excused' WHERE event_id=?",key(2)),
    ]);
    const after=await read(),updated=after.responses[0];
    const refreshed=(await inspect()).responses[0];
    check('the next analysis reflects attendance corrections without altering separate log evidence',
      refreshed.attendance[40].attended===1&&refreshed.attendance[20].noShows===0&&refreshed.evidence[40]===1);
    check('corrected attendance, superseded receipts and changed seat decisions apply on the next read',
      updated.attendance[40].attended===1&&updated.attendance[40].lastAttended===at(3)&&
      updated.attendance[20].noShows===0&&updated.attendance[20].lastNoShow===null);
    await report('wcl',10,at(1)).run();
    const overlap=(await inspect()).responses[0];
    check('WCL and the officer’s walk-in mark for the same raid count as a single additional night',
      overlap.sources411.reports.join()==='10'&&overlap.evidence[10]===2&&overlap.evidence.unique[10]===2&&
      overlap.attendance[10].attended===1&&!JSON.stringify(overlap).includes('dates411'));
    // The signed .409 supplement includes Dec 20. The second pull is after
    // Chicago midnight but belongs to that same night. Exercise the overlap
    // only while these specific historical reports can still be retained.
    const december=Date.UTC(2026,11,21,2)/1000,afterMidnight=december+5*3600;
    if(now>afterMidnight&&now<december+31536000){
      await db.batch([report('reviewed',20,december),report('wcl',20,afterMidnight),
        date(20,20,{start:december}),mark(20)]);
      const reviewed=(await inspect()).responses[0];
      check('official, reviewed, WCL and historical evidence agree on one Chicago night without duplicating it',
        reviewed.sources411.reports.join()==='10,20'&&reviewed.evidence[20]===2&&reviewed.evidence.unique[20]===2&&
        reviewed.attendance[20].attended===1&&reviewed.attendance[20].lastAttended===december);
    }
    check('history changes never rewrite the submission, shared seats, roster stamp, or account export',
      app.id===person.id&&updated.sharedId===person.sharedId&&updated.updated===person.updated&&
      after.shared.roster===prior.roster&&JSON.stringify(after.shared.lineups)===JSON.stringify(prior.lineups)&&
      !JSON.stringify(await packed()).includes('lastNoShow'));
  }finally{
    await db.batch([
      db.prepare("DELETE FROM community_event_changes WHERE event_id GLOB 'titan406*'"),
      db.prepare("DELETE FROM community_event_attendance WHERE event_id GLOB 'titan406*'"),
      db.prepare("DELETE FROM community_event_signups WHERE event_id GLOB 'titan406*'"),
      db.prepare("DELETE FROM community_events WHERE id GLOB 'titan406*'"),
    ]);
  }
}
