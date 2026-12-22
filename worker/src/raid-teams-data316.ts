import {raidFeedRows348} from './raid-feeds-data348';
import {weeklyCopy394,titanCopy400,titanCopy404} from './raid-weekly-data394';
import {links389} from './raid-linked-config389';
import {validPointsSql339} from './raid-points-copy339';
import type {Env} from './env';
import {registerCommunityData, RAID_COPY_PAGES354, RAID_COPY_ROWS354, type ExportPlan} from './community-data-registry';
import {registerServingPrivacyFamilies} from './privacy-business-catalog';

// Each row belongs to the person requesting the copy. Do not add other applicants,
// their notes, server identifiers, or the account-birth/write nonces to this projection.
// Keep the roster rows in a separate compound so both export paths stay within
// D1's SELECT term ceiling without splitting the account snapshot.
const rosterRows = `
  SELECT 'profile' AS entry,json_object('characterGuid',character_guid,'role',role,'class',class_name,'spec',spec,
    'availability',availability,'notes',notes,'listed',listed,'updatedAt',updated_at) AS value
    FROM raid_raider_profiles316 WHERE discord_id=?1
  UNION ALL SELECT 'charter:'||id,json_object('team',name,'philosophy',philosophy,'timezone',timezone,'schedule',schedule,
    'loot',loot,'expectations',expectations,'needs',needs,'weeklyWindows',json(weekly_windows),'roleNeeds',json(role_needs),'capacity',capacity,'status',status,'revision',revision)
    FROM raid_teams316 WHERE leader_id=?1
  UNION ALL SELECT 'seat:'||s.id,json_object('team',t.name,'characterGuid',s.character_guid,'role',s.role,
    'state',s.state,'note',s.note,'officer',s.is_officer,'group',s.group_number,'charterRevision',s.charter_revision,
    'createdAt',s.created_at,'updatedAt',s.updated_at)
    FROM raid_team_seats316 s JOIN raid_teams316 t ON t.id=s.team_id WHERE s.discord_id=?1
  UNION ALL SELECT 'invite:'||i.event_id||':'||s.id,json_object('eventId',i.event_id,'characterGuid',i.character_guid,
    'group',i.group_number,'answer',i.answer)
    FROM raid_team_seats316 s JOIN raid_team_invites316 i ON i.seat_id=s.id WHERE s.discord_id=?1
  UNION ALL SELECT 'raidCreationProfile:'||row_number() OVER (ORDER BY key),json_object(
    'draft',key GLOB '*:0','number',json_extract(value,'$.number'),'name',json_extract(value,'$.name'),
    'settings',json_extract(value,'$.setup'),'startsAt',json_extract(value,'$.starts'),'expiresAt',json_extract(value,'$.retain'))
    FROM site_settings WHERE updated_by=?1 AND key GLOB 'raid-tools343:profile349:*'`;
// Keep each packed value under the registry's 20,000-character limit. A page
// of 128 longest absence records is under 12 KiB. The extra row is a sentinel
// so an oversized history fails closed instead of returning a partial export.
const pageSize354 = 128;
function ownHistory354(name:'raidAbsences'|'raidRolePreferences', kind:'absence354'|'choice354', field:'category'|'choice') {
  return `SELECT '${name}:'||printf('%03d',page),json_group_array(json_object(
      'eventId',json_extract(value,'$.eventId'),'starts',json_extract(value,'$.starts'),'${field}',json_extract(value,'$.${field}')))
    FROM (SELECT value,(row_number() OVER (ORDER BY key)-1)/${pageSize354} AS page
      FROM site_settings WHERE updated_by=?1 AND key GLOB 'raid-tools343:${kind}:*'
      ORDER BY key LIMIT ${pageSize354*RAID_COPY_PAGES354+1}) GROUP BY page`;
}
type Entry354 = {entry:string;value:unknown};
function shapeRaidRows354(rows:readonly Entry354[]) {
  const records:Entry354[] = [], histories = new Map<string,unknown[]>();
  for (const row of rows) {
    const match=/^(raidAbsences|raidRolePreferences|raidAltSpecs|raidInbox|raidBosses):(\d{3})$/.exec(row.entry);
    if (!match) { records.push(row); continue; }
    const name=match[1]!, page=Number(match[2]);
    let items=histories.get(name);
    if (!items) { items=[]; histories.set(name,items); records.push({entry:name,value:items}); }
    const pageSize=name==='raidBosses'?8:name==='raidInbox'?16:name==='raidAltSpecs'?64:pageSize354;
    if (page>=RAID_COPY_PAGES354 || items.length!==page*pageSize || !Array.isArray(row.value) ||
        !row.value.length || row.value.length>pageSize) throw Error('privacy_copy_unconfirmed');
    items.push(...row.value);
  }
  return {records};
}
// .392: updated_by exists only while a place is reserved. Always use the
// exact keyed subject, even for a reservation. Neither the stored key nor
// provider references, action tokens or unrelated JSON belong in the copy.
const protectedDates392=JSON.stringify(Object.keys(links389).filter(id=>links389[id].signup));
const replies392="('tank','healer','melee','ranged','bench','tentative','absent')";
const legacyCopy392=`SELECT 'raidHelperSignups',json_group_array(json_object(
    'eventId',d.value,'startsAt',h.value->>'starts','originalReply',h.value->>'origin',
    'latestReply',h.value->>'latest','position',h.value->>'position','enteredAt',h.value->>'entered',
    'plan',h.value->>'plan','observedAt',h.updated_at,'expiresAt',h.value->>'retain'))
  FROM json_each('${protectedDates392}') d JOIN site_settings h
    ON h.key='raid-tools343:legacy392:'||d.value||':'||?2
  WHERE (h.updated_by IS NULL OR h.updated_by=?1) AND h.value->>'origin' IN ${replies392}
    AND (h.value->>'latest' IS NULL OR h.value->>'latest' IN ${replies392})
    AND h.value->>'plan' IN ('protected','reserved','standby','released')
    AND json_type(h.value,'$.position')='integer' AND h.value->>'position' BETWEEN 1 AND 500
    AND json_type(h.value,'$.entered')='integer' AND h.value->>'entered' BETWEEN 1 AND 253402300799
    AND json_type(h.value,'$.starts')='integer' AND h.value->>'starts' BETWEEN 1 AND 253402300799
    AND json_type(h.value,'$.retain')='integer' AND h.value->>'retain' BETWEEN unixepoch()+1 AND 253402300799
    AND typeof(h.updated_at)='integer' AND h.updated_at BETWEEN 1 AND 253402300799 HAVING count(*)>0`;
// D1 permits five terms per compound SELECT. Nest the inbox, bookmarks, boss
// board and additional specs so both privacy paths still take one snapshot.
const ownRows = `
  SELECT entry,value FROM (${rosterRows})
  UNION ALL SELECT 'raidPoints',CASE WHEN MIN(COALESCE(${validPointsSql339},0))<>1 THEN json_extract('privacy_copy_unconfirmed','$') ELSE json_object('balance',COALESCE(SUM(CASE WHEN subject=?1 THEN amount ELSE 0 END),0),'entries',COUNT(*),
    'historyCollection','community.raidPoints','preview',json((SELECT json_group_array(json(value)) FROM (
     SELECT json_object('receipt',receipt,'eventId',event_id,'startsAt',starts_at,'kind',kind,'lot',lot,'amount',amount,'reverses',reversed_receipt,'at',at,
       'relationship',CASE WHEN subject=?1 AND recorded_by=?1 AND kind<>'spend' THEN 'holderAndOrganizer' WHEN subject=?1 THEN 'holder' ELSE 'organizer' END) value
     FROM raid_points339 WHERE subject=?1 OR recorded_by=?1 ORDER BY id DESC LIMIT 25)))) END
    FROM raid_points339 WHERE subject=?1 OR recorded_by=?1 HAVING COUNT(*)>0
  UNION ALL SELECT entry,value FROM (
    SELECT 'raidInvitations' AS entry,json_group_array(json_object('event',substr(key,25,22),
     'suggestedReply',json_extract(value,'$.choice'),'proposedGroup',json_extract(value,'$.team414'),'expiresAt',json_extract(value,'$.retain'))) AS value
    FROM site_settings WHERE updated_by=?1 AND key GLOB 'raid-tools343:invite354:*' HAVING COUNT(*)>0
  UNION ALL ${ownHistory354('raidRolePreferences','choice354','choice')}
  UNION ALL ${ownHistory354('raidAbsences','absence354','category')}
  UNION ALL SELECT entry,value FROM (
    SELECT 'raidBookmarks' AS entry,json_group_array(json_object(
    'eventId',json_extract(value,'$.eventId'),'starts',json_extract(value,'$.starts'),
    'list',json_extract(value,'$.list'),'retain',json_extract(value,'$.retain'))) AS value
    FROM site_settings WHERE updated_by=?1 AND key GLOB 'raid-tools343:bookmark356:*'
      AND json_extract(value,'$.list') IS NOT NULL HAVING COUNT(*)>0
  UNION ALL SELECT 'raidInbox:'||printf('%03d',page),json_group_array(json_object(
    'eventId',json_extract(value,'$.eventId'),'starts',json_extract(value,'$.starts'),'revision',json_extract(value,'$.revision'),
    'kind',json_extract(value,'$.kind'),'welcome',json_extract(value,'$.welcome'),'signed',json_extract(value,'$.signed'),
    'unsigned',json_extract(value,'$.unsigned'),'enabledUntil',json_extract(value,'$.enabledUntil'),
    'creation',json_extract(value,'$.creation'),'creationUntil',json_extract(value,'$.creationUntil'),'expiresAt',json_extract(value,'$.retain')))
    FROM (SELECT value,(row_number() OVER (ORDER BY key)-1)/16 AS page
      FROM site_settings WHERE updated_by=?1 AND key GLOB 'raid-tools343:inbox356:*'
      ORDER BY key LIMIT ${16*RAID_COPY_PAGES354+1}) GROUP BY page
  UNION ALL SELECT 'raidBosses:'||printf('%03d',page),json_group_array(json_object(
    'eventId',json_extract(value,'$.eventId'),'starts',json_extract(value,'$.starts'),'revision',json_extract(value,'$.revision'),
    'kind',json_extract(value,'$.kind'),'bosses',json_extract(value,'$.bosses'),'expiresAt',json_extract(value,'$.retain')))
    FROM (SELECT value,(row_number() OVER (ORDER BY key)-1)/8 AS page
      FROM site_settings WHERE updated_by=?1 AND key GLOB 'raid-tools343:boss357:*'
      ORDER BY key LIMIT ${8*RAID_COPY_PAGES354+1}) GROUP BY page
  UNION ALL SELECT 'raidAltSpecs:'||printf('%03d',page),json_group_array(json_object(
    'eventId',json_extract(value,'$.eventId'),'starts',json_extract(value,'$.starts'),'class',json_extract(value,'$.cls'),
    'primary',json_extract(value,'$.spec'),'additional',json_extract(value,'$.extras')))
    FROM (SELECT value,(row_number() OVER (ORDER BY key)-1)/64 AS page
     FROM site_settings WHERE updated_by=?1 AND key GLOB 'raid-tools343:spec355:*'
     ORDER BY key LIMIT ${64*RAID_COPY_PAGES354+1}) GROUP BY page
  UNION ALL ${legacyCopy392})
  UNION ALL SELECT 'raidDesigns',json_group_array(json_object('categories',json_extract(value,'$.document'),
     'draft',json_extract(value,'$.draft'),'sharedWith',json_extract(value,'$.display'),'layouts',json_extract(value,'$.gallery'),'expiresAt',json_extract(value,'$.retain')))
    FROM site_settings WHERE updated_by=?1 AND key GLOB 'raid-tools343:designer354:*' HAVING COUNT(*)>0)
  UNION ALL ${raidFeedRows348}
  UNION ALL SELECT entry,value FROM (
    SELECT 'raidPreferences' AS entry,json_group_array(json_object('zone',json_extract(value,'$.zone'),
     'date',json_extract(value,'$.date'),'language',json_extract(value,'$.lang'),'clock',json_extract(value,'$.clock'),'expiresAt',json_extract(value,'$.retain'))) AS value
    FROM site_settings WHERE updated_by=?1 AND key GLOB 'raid-tools343:prefs348:*' HAVING COUNT(*)>0
    UNION ALL SELECT 'raidDivision',json_object('name',value->>'name','createdSteps',json_array_length(value,'$.ids'),'updated',updated_at)
      FROM site_settings WHERE updated_by=?1 AND key GLOB 'raid-tools343:division394:*'
    UNION ALL ${weeklyCopy394}
    UNION ALL ${titanCopy400}
    UNION ALL ${titanCopy404})`;
function copy(env: Env, subject: string, markerKey?:string): ExportPlan {
  if(markerKey!==undefined&&!/^[\w-]{43}$/.test(markerKey))throw Error('privacy_copy_unconfirmed');
  return {
    statements:[env.DB.prepare(`SELECT entry,value FROM (${ownRows}) ORDER BY entry`).bind(subject,markerKey??null)],
    shape:results=>shapeRaidRows354(results[0]!.results.map(raw=>{const r=raw as {entry:string;value:string};return {entry:r.entry,value:JSON.parse(r.value)};})),
    packed:{selectSql:ownRows,maxRows:RAID_COPY_ROWS354,shape:shapeRaidRows354},
  };
}
registerCommunityData('raid_teams', (env,id)=>[
  // Keep the ordinary event cleanup responsible for shared signup and attendance rows.
  // The permanent team event marker keeps the envelope private after its charter goes.
  env.DB.prepare(`UPDATE community_events SET status='cancelled',revision=revision+1,retain_until=min(retain_until,unixepoch())
    WHERE id IN(SELECT e.event_id FROM raid_teams316 t JOIN raid_team_events316 e ON e.team_id=t.id WHERE t.leader_id=?1)`).bind(id),
  env.DB.prepare('DELETE FROM raid_points339 WHERE subject=?1').bind(id),
  env.DB.prepare('UPDATE raid_points339 SET recorded_by=NULL WHERE recorded_by=?1').bind(id),
  env.DB.prepare('DELETE FROM raid_teams316 WHERE leader_id=?1').bind(id),
  env.DB.prepare('DELETE FROM raid_team_seats316 WHERE discord_id=?1').bind(id),
  env.DB.prepare('DELETE FROM raid_raider_profiles316 WHERE discord_id=?1').bind(id),
],copy);
registerServingPrivacyFamilies('raid_teams',[
  {table:'raid_points339',columns:'id,receipt,subject,recorded_by,event_id,starts_at,kind,lot,amount,reversed_receipt,at'},
  {table:'raid_teams316',columns:'id,leader_id,leader_birth,leader_guid,name,philosophy,schedule,timezone,loot,expectations,needs,weekly_windows,role_needs,status,capacity,revision,created_at,updated_at'},
  {table:'raid_team_seats316',columns:'id,team_id,discord_id,account_birth,character_guid,role,state,note,is_officer,group_number,charter_revision,revision,created_at,updated_at'},
  {table:'raid_raider_profiles316',columns:'discord_id,account_birth,character_guid,role,class_name,spec,availability,notes,listed,revision,updated_at'},
  {table:'raid_team_events316',columns:'event_id,team_id,series_id,occurrence,request_hash,title,timezone,group_mask,assembly_minutes,preparation,charter_revision,loot,expectations'},
  {table:'raid_team_invites316',columns:'event_id,seat_id,character_guid,group_number,answer,answer_nonce'},
]);
