// The isolated raidPlanner Worker signs all three local OAuth sessions. Only
// HTTP to Discord is mocked. The real D1 stores the votes and attendance.
import { DISCORD_BOT_OWNER_225 as owner } from '../src/discord-command-owner225';
import { ASMONGOLD_ID, FOREVER_RAID_CHANNEL, VERIFY_APP_ID } from '../src/forever-discord';
import { CANONICAL_PROFILE233, CANONICAL_RANKS233 } from '../src/canonical-ranks233';
import { communityPackedExportPlan, communityScopedExportPlan } from '../src/community-data-registry';
import { clearSettingsAttribution348 } from '../src/raid-feeds-data348';

import { checkLineups402 } from './titan_shared402_runtime.mjs';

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
  const copy=async (build=communityPackedExportPlan,id=owner)=>{
    const plan=build(env,id,['raid_teams']);
    const {records}=plan.shape(await db.batch(plan.statements)).raid_teams;
    return records.find(record=>record.entry==='titanVanguard')?.value;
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
      current.responses.length===1 && row.verified && row.name==='Fern Melder' && row.hours===answer.hours &&
      row.otherTeams[10]==='olympus' && row.sharedId?.length===24 && row.sharedId!==row.id &&
      row.history.join()==='20' && row.id.length===24 && !JSON.stringify(row).includes(owner) &&
      !('revision' in row) && !('key' in row),submitted.status);
    await checkLineups402({poll,check,sql,current,memberCookie,officerCookie,verify,owner});
    const noHistory=await read({...env,COMMUNITY_FEATURES:'events'});
    check('lineup identity survives an ordinary read without attendance access',noHistory.responses[0].id===row.id);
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
      !stale.characters.length && stale.responses[0].id!==row.id && stale.responses[0].verified===false && (await poll(edit)).status===409);
    await verify(true);
    const manual=await poll({...edit,answer:{...answer,linked:false,guild:'Another Guild',first:'Ñò',last:'Life',sizes:[],other:[40,20,10],
      otherTeams:{40:'outside',20:'olympus',10:'outside'},lead:[],cls:'druid',spec:'feral-combat',role:'tank',flex:['healer','melee','ranged']}});
    const after=await read();
    check('a manually entered character may decline all three sizes and never inherits the linked badge',
      manual.status===200 && after.responses[0].id!==row.id && after.mine?.first==='Ñò' && !after.mine.sizes.length && after.responses[0].verified===false &&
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
    await clearSettingsAttribution348(env,owner).run();
    check('erasure removes the private Titan document and all public and private copies',
      !(await read()).responses.length && !await copy() && !await copy(communityScopedExportPlan) &&
      !await sql("SELECT 1 FROM site_settings WHERE value LIKE '%'||?||'%'",answer.notes).first());
  } finally {
    await db.batch([
      sql('DELETE FROM community_event_attendance WHERE event_id=?',event),
      sql('DELETE FROM community_events WHERE id=?',event),
      sql('DELETE FROM characters WHERE name_key=?',identity),
    ]);
  }
}
