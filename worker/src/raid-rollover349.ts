import {discordDate397} from './raid-server-time394';
/** A private, read-only comparison of the generator, the actual calendar
 * and the signed per-occurrence forum receipts. A timer is not a receipt. */
import type {Env} from './env';
import {now} from './db';
import {guildActorBatch219,type GuildActor219} from './guild-command-authority219';
import type {CalendarEvent219} from './guild-calendar219';
import {cutoffSql332} from './raid-signup-deadline332';
import {cadenceLabel354} from './raid-cadence354';
import {nextSeries336,seriesView336,seriesProof349} from './raid-series336';
import {publicationTime343,seriesSeal349} from './raid-recurring343';
import {forumEnabled342,forumReceipt344,type ForumSnapshot344} from './raid-forum342';
import {OpsInput343,type OpsView343} from './raid-ops-types343';

const title='Series and signup status';
const stamp=(at:number)=>discordDate397(at,'f');
const held=()=>new OpsInput343('Choose your current guild raid and reopen Series and signup status.');
const action={label:'Refresh status',value:'view'};
type Row=ForumSnapshot344&{paired:number;collision:number};
export async function rollover349(env:Env,a:GuildActor219,e:CalendarEvent219,value:string):Promise<OpsView343>{
  if(value!=='view'&&value!=='past')throw held();
  const {s,raw,e:current}=await seriesView336(env,a,e.id).catch(()=>{throw held();});
  if(!current.own||current.revision!==e.revision)throw held();
  const past=value==='past',series=raw?.key.slice('raid-series336:'.length)??'',at=now();
  const next=s?nextSeries336(s,at):null;
  const [data,anchor]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT
    e.id,e.title,e.revision,e.starts_at,e.duration_min,e.status,e.publication_closed closed,e.retain_until retain,
    ${cutoffSql332()} cutoff,e.created_by actor,?3 birth,?4 version,?5 generation,f.value signup,
    CASE WHEN json_valid(f.value) THEN EXISTS(SELECT 1 FROM site_settings r
      WHERE r.key='raid-series336:'||json_extract(f.value,'$.series') AND r.value=?6
      AND json_extract(?6,'$.status')='active'
      AND json_extract(?6,'$.publication.seal')=json_extract(f.value,'$.seal')) ELSE 0 END activeRule,
    EXISTS(SELECT 1 FROM site_settings x WHERE x.key='raid-tools343:transfer:'||e.id AND
      CASE WHEN json_valid(x.value) THEN json_extract(x.value,'$.data') IS NOT '' ELSE 1 END) paired,
    EXISTS(SELECT 1 FROM community_events x WHERE x.id<>e.id AND x.status='scheduled'
      AND x.starts_at=e.starts_at AND x.title=e.title COLLATE NOCASE AND x.op_id NOT LIKE 'team316:%') collision
    FROM community_events e LEFT JOIN site_settings f ON f.key='raid-forum342:'||e.id
    WHERE e.created_by=?1 AND e.retain_until>unixepoch() AND e.op_id NOT LIKE 'team316:%'
     AND NOT EXISTS(SELECT 1 FROM raid_team_events316 WHERE event_id=e.id)
     AND (e.id=?2 OR (?7<>'' AND EXISTS(SELECT 1 FROM community_event_changes h WHERE h.event_id=e.id AND h.actor IS NULL
       AND CASE WHEN json_valid(h.fields) THEN json_extract(h.fields,'$[0]')='seriesMember336'
       AND json_extract(h.fields,'$[1]')=?7 END)))
     AND e.starts_at${past?'<=':'>'}unixepoch() ORDER BY e.starts_at ${past?'DESC':'ASC'},e.id LIMIT 9`)
    .bind(a.id,e.id,a.birth,a.version,a.generation,raw?.value??null,series),
    env.DB.prepare(`SELECT json_extract(h.fields,'$[1]') signature,json_extract(h.fields,'$[2]') profile,
      json_extract(h.fields,'$[2].cutoff') lead,
      EXISTS(SELECT 1 FROM community_events x WHERE x.starts_at=?5 AND x.status='scheduled'
       AND x.title=json_extract(h.fields,'$[2].title') COLLATE NOCASE AND x.op_id NOT LIKE 'team316:%') collision
      FROM site_settings r JOIN community_events e ON e.id=json_extract(?2,'$.anchor')
      JOIN community_event_changes h ON h.event_id=e.id
      WHERE r.key=?1 AND r.value=?2 AND e.created_by=?3 AND e.retain_until>unixepoch()
       AND h.actor IS NULL AND json_extract(h.fields,'$[0]')='seriesTemplate336'
       AND EXISTS(SELECT 1 FROM community_events u WHERE u.id=?4 AND u.created_by=?3 AND u.revision=?6)
      LIMIT 2`).bind(raw?.key??'',raw?.value??'{}',a.id,e.id,next?.at??0,e.revision)]);
  const lines:string[]=[];
  const rows=data!.results as Row[];
  if(s&&next){
    const parent=anchor!.results[0] as {signature:string;profile:string;lead:number;collision:number}|undefined;
    if(!parent||anchor!.results.length!==1)throw held();
    lines.push((s.weeks===1?'Weekly':cadenceLabel354(s.weeks))+' · '+s.zone+' · '+(s.status==='active'?'Active':'Held. Review My recurring series.'));
    lines.push('Next date to generate · '+stamp(next.at)+' · '+(s.due<=at&&s.check<=at?'due for a scheduler check':'check from '+stamp(Math.max(s.check,s.due))));
    const p=s.publication;
    if(parent.collision)lines.push('Generation held. Another Olympus raid already has this title and start. Review the series clock or the existing date.');
    else if(parent.signature!==await seriesProof349(env,series,a.id,a.birth,a.generation,parent.profile))
      lines.push('Template approval changed. Review the series with your organizer.');
    else if(!p)lines.push('Automatic posts off. To opt in for new dates, open Recurring signup posts.');
    else if(!forumEnabled342(env)||s.status!=='active'||p.seal!==await seriesSeal349(env,series,s,{actor:a.id,birth:a.birth,version:a.version,generation:a.generation,signature:parent.signature},p))
      lines.push('Posting approval held. Check access and reopen Recurring signup posts.');
    else{
      const due=publicationTime343(next.at,p);
      lines.push(due&&due>=Math.max(at,s.due,s.check)+300&&due<next.at-parent.lead*60&&due<=next.at-300?
        'Projected signup post · '+stamp(due)+' · check again after generation.':
        'No valid post time for the next date. Check the posting rule and signup cutoff.');
    }
  }else lines.push('Single date. Start a recurring series to generate future dates.');
  lines.push(past?'Recent dates and recorded results':'Upcoming dates and posting receipts');
  for(const row of rows.slice(0,8)){
    const q=await forumReceipt344(env,row,past);
    const status=row.status!=='scheduled'?'Cancelled':q.state==='queued'?'Queued for '+stamp(q.due):
      q.state==='posted'?'Posted · receipt verified':q.state==='none'?'No Olympus post':
      q.state==='window'?'Window closed · inspect original thread':q.state+' · review the original before reposting';
    lines.push(stamp(row.starts_at)+' · '+status+(row.paired?' · Raid-Helper link on file':'')+(row.collision?' · same title and time elsewhere':''));
  }
  if(!rows.length)lines.push('No dates in this view.');
  if(rows.length>8)lines.push('Showing the nearest eight dates.');
  lines.push('Check the original schedule before publishing. A Raid-Helper link does not confirm that its series stopped.');
  return {title,lines,actions:[action,...(past?[]:[{label:'Recent dates',value:'past'}])]};
}
