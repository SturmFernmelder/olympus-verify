import type {Env} from './env';
import {DB_NOW,FENCE_REFUSED} from './community-context';
import {APPLICATION_SPECS_219} from './application-specs219';
import {teamRead,type RaidTeamContext} from './raid-team-authority330';
import {raidTeamManagerSql316,raidTeamInvitationSql316} from './raid-teams316';
import {checkedSeatPolicy335,parseSeatLimits335,seatFits335,seatPolicySql335} from './raid-seat-policy335';
export class TeamSeatInput335 extends Error {}

/** Retained occurrences own the team's reusable templates. No global user
 * profile or account identifier is copied into a slot. */
export function previousTeamPolicy335(team:string,slot:string){
  return `(SELECT json_extract(h.fields,'$[1]') FROM raid_team_events316 x JOIN community_events e ON e.id=x.event_id
    JOIN community_event_changes h ON h.event_id=x.event_id WHERE x.team_id=${team} AND e.op_id='team316:'||e.id AND e.retain_until>${DB_NOW}
    AND CASE WHEN json_valid(h.fields) THEN json_extract(h.fields,'$[0]')='seatPolicy335' AND json_extract(h.fields,'$[1].slot')=${slot} END
    ORDER BY json_extract(h.fields,'$[1].version') DESC,e.created_at DESC,e.id LIMIT 1)`;
}
export async function teamSchedulePolicy335(env:Env,ctx:RaidTeamContext,team:string,slot:unknown,rules:unknown){
  if(typeof slot!=='string'||!['progression','farm','pickup'].includes(slot)||typeof rules!=='string'||!rules.trim()||rules.length>900)
    throw new TeamSeatInput335('Choose progression, farm or pickup and enter limits or reuse.');
  const data=await teamRead(env,ctx,'confirmedGuildData',[env.DB.prepare(`SELECT ${previousTeamPolicy335('t.id','?3')} policy
    FROM raid_teams316 t WHERE t.id=?1 AND t.status<>'inactive' AND ${raidTeamManagerSql316('t.id','?2')}`).bind(team,ctx.subject!.discordId,slot)]);
  const row=data!==FENCE_REFUSED?data[0]?.results[0] as {policy:string|null}|undefined:undefined;
  if(!row)return null;
  const previous=typeof row.policy==='string'?checkedSeatPolicy335(JSON.parse(row.policy)):null;
  if(rules.trim().toLowerCase()==='reuse'&&!previous)throw new TeamSeatInput335('This team has no retained template in that slot. Enter the limits to start one.');
  let limits;
  try{limits=rules.trim().toLowerCase()==='reuse'?previous!.limits:parseSeatLimits335(rules);}
  catch{throw new TeamSeatInput335('Enter a recognized cap per line, such as role/healer=2, priest=3 or priest/holy=1.');}
  const version=previous&&JSON.stringify(previous.limits)===JSON.stringify(limits)?previous.version:(previous?.version??0)+1;
  return {policy:checkedSeatPolicy335({slot,version,limits}),expected:previous?.version??0};
}
export function teamClass335(cls:unknown,spec:unknown){
  if(cls===undefined&&spec===undefined)return null;
  if(typeof cls!=='string'||!Object.hasOwn(APPLICATION_SPECS_219,cls)||spec!==undefined&&
      (typeof spec!=='string'||!APPLICATION_SPECS_219[cls]!.some(s=>s.key===spec)))throw new TeamSeatInput335('Choose a recognized class and a specialization for that class.');
  return {cls,spec:typeof spec==='string'?spec:null};
}
const marker335="CASE WHEN json_valid(h.fields) THEN json_extract(h.fields,'$[0]') END='teamSeat335'";
export const teamBenchMarker335="CASE WHEN json_valid(h.fields) THEN json_extract(h.fields,'$[0]') END='teamWait335'";
function recordedSeat335(s:string,kind:string,starts:string){
  return `EXISTS(SELECT 1 FROM community_event_changes h WHERE h.event_id=${s}.event_id AND h.actor=${s}.discord_id AND ${marker335}
    AND json_extract(h.fields,'$[1]')=${s}.decision_revision AND json_extract(h.fields,'$[2]')=${starts} AND json_extract(h.fields,'$[3]')='${kind}')`;
}
export function clearTeamSeatMarkers335(env:Env,event:string,actor:string,nonce:string){
  return env.DB.prepare(`DELETE FROM community_event_changes AS h WHERE h.event_id=?1 AND h.actor=?2 AND ${marker335}
    AND EXISTS(SELECT 1 FROM community_event_signups s WHERE s.event_id=?1 AND s.discord_id=?2 AND s.write_nonce=?3
      AND (s.decision IS NULL OR s.decision_revision<>json_extract(h.fields,'$[1]')))`).bind(event,actor,nonce);
}
/** Preserve committed seats through a temporary subgroup or verification
 * hold. A withdrawal, departure, or start-time change uses the normal ledger. */
export function teamSeatWrites335(env:Env,team:string,event:string,actor:string,nonce:string,answer:string,choice:ReturnType<typeof teamClass335>,flex:unknown){
  if(answer==='unavailable')return [env.DB.prepare(`UPDATE community_event_signups SET raid_role=NULL WHERE event_id=?1 AND discord_id=?2 AND write_nonce=?3 AND status='no'
    AND EXISTS(SELECT 1 FROM community_events e WHERE e.id=?1 AND e.op_id='team316:'||e.id AND ${seatPolicySql335('e.id')} IS NOT NULL)`)
    .bind(event,actor,nonce),clearTeamSeatMarkers335(env,event,actor,nonce)];
  if(flex!==undefined&&!['tank','healer','damage'].some(r=>r===flex))throw new TeamSeatInput335('Choose tank, healer or damage for a flexible team seat.');
  const out:D1PreparedStatement[]=[];
  const policy=seatPolicySql335('e.id');
  const occurrence=`e.id=?1 AND e.op_id='team316:'||e.id AND e.status='scheduled' AND e.starts_at>${DB_NOW} AND ${raidTeamInvitationSql316('e.id','?5','?2')}
    AND s.event_id=e.id AND s.discord_id=?2 AND s.write_nonce=?3 AND s.rsvp_starts_at=e.starts_at AND ${policy} IS NOT NULL`;
  if(choice)out.push(env.DB.prepare(`INSERT INTO raid_signup_details333(event_id,discord_id,class_name,spec,revision)
    SELECT s.event_id,s.discord_id,?4,?6,1 FROM community_event_signups s JOIN community_events e ON e.id=s.event_id WHERE ${occurrence}
    ON CONFLICT(event_id,discord_id) DO UPDATE SET class_name=excluded.class_name,spec=excluded.spec,revision=revision+1
    WHERE raid_signup_details333.class_name IS NOT excluded.class_name OR raid_signup_details333.spec IS NOT excluded.spec`).bind(event,actor,nonce,choice.cls,team,choice.spec));
  const others=`SELECT o.raid_role role,d.class_name cls,d.spec FROM community_event_signups o
    LEFT JOIN raid_signup_details333 d ON d.event_id=o.event_id AND d.discord_id=o.discord_id
    WHERE o.event_id=c.event AND o.discord_id<>c.member AND o.rsvp_starts_at=c.starts AND o.decision='accepted' AND o.status IN('yes','tentative')`;
  const role="CASE t.role WHEN 'healer' THEN 'healer' WHEN 'tank' THEN 'tank' WHEN 'melee' THEN 'damage' WHEN 'ranged' THEN 'damage' WHEN 'flex' THEN COALESCE(?6,s.raid_role) END";
  const fixed=recordedSeat335('s','manager','e.starts_at'),automatic=recordedSeat335('s','automatic','e.starts_at');
  const ownerWait=`EXISTS(SELECT 1 FROM community_event_changes h WHERE h.event_id=s.event_id AND h.actor=s.discord_id AND ${teamBenchMarker335} AND json_extract(h.fields,'$[1]')=e.starts_at)`;
  out.push(env.DB.prepare(`WITH candidates AS MATERIALIZED (
    SELECT e.id event,s.discord_id member,e.capacity,e.starts_at starts,d.class_name cls,d.spec,${policy} policy,
      ${role} role,s.decision previous,${fixed} fixed,${ownerWait} wait,
      (${automatic} AND s.decision='accepted' AND ${role} IS s.raid_role AND ${choice?'changes()=0':'1'}) keep
    FROM community_event_signups s JOIN community_events e ON e.id=s.event_id
      JOIN raid_team_seats316 t ON t.team_id=?5 AND t.discord_id=s.discord_id
      LEFT JOIN raid_signup_details333 d ON d.event_id=e.id AND d.discord_id=s.discord_id
    WHERE ${occurrence}),
    verdict AS MATERIALIZED (SELECT CASE WHEN ?4 IN ('confirmed','late') THEN CASE WHEN wait THEN 'bench' WHEN fixed THEN previous WHEN keep OR ${seatFits335(others)} THEN 'accepted' ELSE 'bench' END END val,role,fixed FROM candidates c)
    UPDATE community_event_signups SET (status,raid_role,decision,decision_revision,decided_by,decided_at)=
      (SELECT CASE WHEN val='accepted' THEN 'yes' ELSE 'tentative' END,role,val,
        CASE WHEN fixed AND val IS NOT NULL THEN decision_revision ELSE decision_revision+1 END,
        CASE WHEN fixed AND val IS NOT NULL THEN decided_by END,CASE WHEN fixed AND val IS NOT NULL THEN decided_at WHEN val IS NOT NULL THEN ${DB_NOW} END FROM verdict)
    WHERE event_id=?1 AND discord_id=?2 AND EXISTS(SELECT 1 FROM verdict)`).bind(event,actor,nonce,answer,team,flex??null));
  out.push(env.DB.prepare(`INSERT INTO community_event_changes(event_id,actor,action,at,fields)
    SELECT s.event_id,s.discord_id,'updated',${DB_NOW},json_array('teamSeat335',s.decision_revision,s.rsvp_starts_at,'automatic')
    FROM community_event_signups s WHERE s.event_id=?1 AND s.discord_id=?2 AND s.write_nonce=?3 AND changes()=1
      AND s.decision IN('accepted','bench') AND NOT ${recordedSeat335('s','manager','s.rsvp_starts_at')}`).bind(event,actor,nonce),
    clearTeamSeatMarkers335(env,event,actor,nonce));
  return out;
}
