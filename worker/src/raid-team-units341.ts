/** Seven named units share a single forty-player charter and its primary-seat ledger.
 * Contacts are descriptive: only existing charter managers can change metadata or schedule raids. */
import type {Env} from './env';
import {DB_NOW,FENCE_REFUSED,fenceSql} from './community-context';
import {teamWrite,teamRefusal,type RaidTeamContext} from './raid-team-authority330';
import {raidTeamManagerSql316,raidTeamMemberSql316,raidIncludesGroup316} from './raid-teams316';
import {canonicalZone316} from './raid-team-times316';
import {apiJson} from './site-core';

export const RAID_UNIT_PREFIX341='raid-unit341:';
export const RAID_UNITS341=Object.freeze([
  {key:'main',label:'Main',parentKey:null,groups:[1,2,3,4,5,6,7,8],capacity:40,mask:0},
  {key:'a',label:'A',parentKey:'main',groups:[1,2,3,4],capacity:20,mask:15},
  {key:'b',label:'B',parentKey:'main',groups:[5,6,7,8],capacity:20,mask:240},
  {key:'a1',label:'A1',parentKey:'a',groups:[1,2],capacity:10,mask:3},
  {key:'a2',label:'A2',parentKey:'a',groups:[3,4],capacity:10,mask:12},
  {key:'b1',label:'B1',parentKey:'b',groups:[5,6],capacity:10,mask:48},
  {key:'b2',label:'B2',parentKey:'b',groups:[7,8],capacity:10,mask:192},
] as const);
type UnitKey=typeof RAID_UNITS341[number]['key'];
type UnitState={version:1;revision:number;leaderSeatId:string|null;backupSeatId:string|null;schedule:string;timezone:string;preparation:string};
type UnitRow={unitKey:string;value:string};
type Member={id:unknown;state:unknown;groupNumber:unknown};
const unitKeys=JSON.stringify(RAID_UNITS341.map(u=>u.key));
const unitKeySql=(alias:string)=>`substr(${alias}.key,${RAID_UNIT_PREFIX341.length+38})`;
const unitMaskSql=(alias:string)=>`CASE ${unitKeySql(alias)} WHEN 'main' THEN 0 WHEN 'a' THEN 15 WHEN 'b' THEN 240 WHEN 'a1' THEN 3 WHEN 'a2' THEN 12 WHEN 'b1' THEN 48 WHEN 'b2' THEN 192 ELSE -1 END`;
const key=(team:string,unit:UnitKey)=>RAID_UNIT_PREFIX341+team+':'+unit;
const valid=(alias:string)=>`CASE WHEN json_valid(${alias}.value) THEN json_extract(${alias}.value,'$.version')=1 AND json_type(${alias}.value,'$.revision')='integer' AND json_extract(${alias}.value,'$.revision') BETWEEN 1 AND 2147483647 ELSE 0 END`;
const eligible=(team:string,seat:string,mask:string)=>`EXISTS(SELECT 1 FROM raid_team_seats316 unitSeat WHERE unitSeat.team_id=${team} AND unitSeat.id=${seat}
  AND unitSeat.state='primary' AND ${raidIncludesGroup316(mask,'unitSeat.group_number')} AND ${raidTeamMemberSql316('unitSeat.team_id','unitSeat.discord_id')})`;
class UnitInput extends Error {}
function text(value:unknown,label:string,max:number):string {
  if(typeof value!=='string')throw new UnitInput('Enter a valid '+label+'.');
  const out=value.trim().normalize('NFC');
  if(out.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(out)||/[\uD800-\uDFFF]/u.test(out))throw new UnitInput('Use up to '+max+' characters for '+label+'.');
  return out;
}
function revision(value:unknown,min:number,max=2147483646):number {
  if(typeof value!=='number'||!Number.isSafeInteger(value)||value<min||value>max)throw new UnitInput('Reload the current unit before saving.');
  return value;
}
function seat(value:unknown):string|null {
  if(value===null)return null;
  if(typeof value!=='string'||!/^[A-Za-z0-9_-]{22}$/.test(value))throw new UnitInput('Choose a current primary member for each contact.');
  return value;
}
function zone(value:unknown):string {
  const v=text(value,'time zone',64);if(!v)return '';
  try{return canonicalZone316(v);}catch{throw new UnitInput('Choose an IANA time zone, or leave it blank to use the charter time zone.');}
}
function state(value:unknown):UnitState {
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('raid_unit_metadata_unavailable');
  const v=value as Record<string,unknown>;
  if(v.version!==1||Object.keys(v).sort().join(',')!=='backupSeatId,leaderSeatId,preparation,revision,schedule,timezone,version')throw Error('raid_unit_metadata_unavailable');
  try{
    const out:UnitState={version:1,revision:revision(v.revision,1,2147483647),leaderSeatId:seat(v.leaderSeatId),backupSeatId:seat(v.backupSeatId),
      schedule:text(v.schedule,'schedule',240),timezone:zone(v.timezone),preparation:text(v.preparation,'preparation',500)};
    if(out.leaderSeatId!==null&&out.leaderSeatId===out.backupSeatId)throw Error('raid_unit_metadata_unavailable');
    return out;
  }catch{throw Error('raid_unit_metadata_unavailable');}
}
export function raidUnitReadStatement341(env:Env,team:string,actor:string):D1PreparedStatement {
  return env.DB.prepare(`SELECT ${unitKeySql('u')} AS unitKey,u.value FROM site_settings u
    WHERE u.key>=?1 AND u.key<?2 AND EXISTS(SELECT 1 FROM raid_teams316 t WHERE t.id=?3 AND t.capacity=40
      AND ${raidTeamMemberSql316('t.id','?4')}) ORDER BY u.key`).bind(RAID_UNIT_PREFIX341+team+':',RAID_UNIT_PREFIX341+team+';',team,actor);
}
export function raidUnitsDto341(capacity:unknown,canViewRoster:unknown,members:readonly Member[],rows:readonly UnitRow[]) {
  if(capacity!==40||!canViewRoster)return [];
  const saved=new Map<UnitKey,UnitState>();
  for(const row of rows){
    if(!RAID_UNITS341.some(u=>u.key===row.unitKey)||saved.has(row.unitKey as UnitKey))throw Error('raid_unit_metadata_unavailable');
    let value:unknown;try{value=JSON.parse(row.value);}catch{throw Error('raid_unit_metadata_unavailable');}
    saved.set(row.unitKey as UnitKey,state(value));
  }
  return RAID_UNITS341.map(({mask,...unit})=>{
    const current=saved.get(unit.key),allowed=(id:string|null)=>id!==null&&members.some(m=>m.id===id&&m.state==='primary'&&(mask===0||Number.isInteger(m.groupNumber)&&(mask&(1<<(Number(m.groupNumber)-1)))!==0));
    return {...unit,revision:current?.revision??0,leaderSeatId:allowed(current?.leaderSeatId??null)?current!.leaderSeatId:null,
      backupSeatId:allowed(current?.backupSeatId??null)?current!.backupSeatId:null,schedule:current?.schedule??'',
      timezone:current?.timezone??'',preparation:current?.preparation??''};
  });
}
export async function writeRaidUnit341(request:Request,env:Env,ctx:RaidTeamContext,team:string,b:Record<string,unknown>):Promise<Response> {
  try{
    const unit=RAID_UNITS341.find(u=>u.key===b.unitKey);
    if(!unit)throw new UnitInput('Choose one of this charter’s seven units.');
    const rev=revision(b.revision,0),teamRevision=revision(b.teamRevision,1);
    const leaderSeatId=seat(b.leaderSeatId),backupSeatId=seat(b.backupSeatId);
    if(leaderSeatId!==null&&leaderSeatId===backupSeatId)throw new UnitInput('Choose different members for lead and backup, or leave a contact unassigned.');
    const next:UnitState={version:1,revision:rev+1,leaderSeatId,backupSeatId,schedule:text(b.schedule,'schedule',240),
      timezone:zone(b.timezone),preparation:text(b.preparation,'preparation',500)};
    const s=ctx.subject!,guard=fenceSql('confirmedGuildData',1,2,3,s.privacyGeneration,s.accountIncarnation);
    const result=await teamWrite(env,ctx,[env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at,updated_by)
      SELECT ?4,?5,${DB_NOW},NULL FROM raid_teams316 t WHERE t.id=?6 AND t.capacity=40 AND t.revision=?7
      AND ${guard} AND ${raidTeamManagerSql316('t.id','?1')}
      AND (?8 IS NULL OR ${eligible('t.id','?8','?10')}) AND (?9 IS NULL OR ${eligible('t.id','?9','?10')})
      AND (?11=0 OR EXISTS(SELECT 1 FROM site_settings old WHERE old.key=?4 AND ${valid('old')} AND json_extract(old.value,'$.revision')=?11))
      ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at,updated_by=excluded.updated_by
      WHERE ${valid('site_settings')} AND json_extract(site_settings.value,'$.revision')=?11`)
      .bind(s.discordId,s.sessionVersion,s.expiresAt,key(team,unit.key),JSON.stringify(next),team,teamRevision,leaderSeatId,backupSeatId,unit.mask,rev)]);
    if(result!==FENCE_REFUSED)return apiJson({ok:true});
    const refusal=await teamRefusal(env,request,'confirmedGuildData',ctx);
    return refusal.status!==409?refusal:apiJson({error:'conflict',message:'The unit, charter, contacts or your management access changed. Reload the team before saving again.'},409);
  }catch(err){if(err instanceof UnitInput)return apiJson({error:'invalid',message:err.message},400);throw err;}
}
/** Immediately follows an admitted group/departure mutation. No stale request can clear a contact.
 * A contact that leaves its unit is cleared, so moving back later cannot resurrect the designation. */
export function raidUnitSeatCleanup341(env:Env,team:string,seatId:string):D1PreparedStatement {
  const current=(path:string)=>eligible('?1',`json_extract(u.value,'$.${path}')`,unitMaskSql('u'));
  return env.DB.prepare(`UPDATE site_settings AS u SET value=json_set(value,
      '$.leaderSeatId',CASE WHEN json_extract(value,'$.leaderSeatId')=?2 AND NOT ${current('leaderSeatId')} THEN NULL ELSE json_extract(value,'$.leaderSeatId') END,
      '$.backupSeatId',CASE WHEN json_extract(value,'$.backupSeatId')=?2 AND NOT ${current('backupSeatId')} THEN NULL ELSE json_extract(value,'$.backupSeatId') END,
      '$.revision',json_extract(value,'$.revision')+1),updated_at=${DB_NOW}
    WHERE changes()=1 AND key>=?3 AND key<?4 AND ${valid('u')} AND
      ((json_extract(value,'$.leaderSeatId')=?2 AND NOT ${current('leaderSeatId')}) OR
       (json_extract(value,'$.backupSeatId')=?2 AND NOT ${current('backupSeatId')}))`)
    .bind(team,seatId,RAID_UNIT_PREFIX341+team+':',RAID_UNIT_PREFIX341+team+';');
}
/** The registered eraser runs these before deleting the subject’s charters/seats.
 * The exact key candidates are bounded by that subject’s existing team relationships. */
export function raidUnitErase341(env:Env,subject:string):D1PreparedStatement[] {
  const ownSeats='SELECT id FROM raid_team_seats316 WHERE discord_id=?1';
  return [
    env.DB.prepare(`DELETE FROM site_settings WHERE key IN(SELECT ?2||t.id||':'||u.value FROM raid_teams316 t,json_each(?3) u WHERE t.leader_id=?1)`)
      .bind(subject,RAID_UNIT_PREFIX341,unitKeys),
    env.DB.prepare(`UPDATE site_settings AS u SET value=json_set(value,
      '$.leaderSeatId',CASE WHEN json_extract(value,'$.leaderSeatId') IN(${ownSeats}) THEN NULL ELSE json_extract(value,'$.leaderSeatId') END,
      '$.backupSeatId',CASE WHEN json_extract(value,'$.backupSeatId') IN(${ownSeats}) THEN NULL ELSE json_extract(value,'$.backupSeatId') END,
      '$.revision',json_extract(value,'$.revision')+1),updated_at=${DB_NOW}
      WHERE key IN(SELECT ?2||s.team_id||':'||units.value FROM raid_team_seats316 s,json_each(?3) units WHERE s.discord_id=?1)
      AND ${valid('u')} AND (json_extract(value,'$.leaderSeatId') IN(${ownSeats}) OR json_extract(value,'$.backupSeatId') IN(${ownSeats}))`)
      .bind(subject,RAID_UNIT_PREFIX341,unitKeys),
  ];
}
/** D1 permits five compound SELECT terms. Reuse the charter arm for one charter
 * and at most seven exact-key unit rows, instead of adding a sixth UNION arm.
 * Ten source-admitted owned charters bound the additional records to seventy. */
export function raidUnitOwnRowsSql341():string {
  const keys=JSON.stringify(['',...RAID_UNITS341.map(u=>u.key)]);
  return `SELECT CASE WHEN slot.value='' THEN 'charter:'||t.id ELSE 'unit:'||t.id||':'||slot.value END AS entry,
    CASE WHEN slot.value='' THEN json_object('team',t.name,'philosophy',t.philosophy,'timezone',t.timezone,'schedule',t.schedule,
      'loot',t.loot,'expectations',t.expectations,'needs',t.needs,'weeklyWindows',json(t.weekly_windows),'roleNeeds',json(t.role_needs),
      'capacity',t.capacity,'status',t.status,'revision',t.revision)
    ELSE json_object('team',t.name,'unit',slot.value,'schedule',json_extract(u.value,'$.schedule'),
      'timezone',json_extract(u.value,'$.timezone'),'preparation',json_extract(u.value,'$.preparation'),'revision',json_extract(u.value,'$.revision')) END AS value
    FROM raid_teams316 t JOIN json_each('${keys}') slot
    LEFT JOIN site_settings u ON u.key='${RAID_UNIT_PREFIX341}'||t.id||':'||slot.value
    WHERE t.leader_id=?1 AND (slot.value='' OR ${valid('u')})`;
}
/** Only this member’s own contact designations accompany their existing seat copy. */
export function raidUnitSeatCopySql341(seatAlias:string):string {
  return `(SELECT json_group_array(json_object('unit',${unitKeySql('u')},'contact',
      CASE WHEN json_extract(u.value,'$.leaderSeatId')=${seatAlias}.id THEN 'lead' ELSE 'backup' END))
    FROM site_settings u WHERE u.key>='${RAID_UNIT_PREFIX341}'||${seatAlias}.team_id||':' AND u.key<'${RAID_UNIT_PREFIX341}'||${seatAlias}.team_id||';'
      AND ${valid('u')} AND (json_extract(u.value,'$.leaderSeatId')=${seatAlias}.id OR json_extract(u.value,'$.backupSeatId')=${seatAlias}.id))`;
}
