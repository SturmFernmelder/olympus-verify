import type {Env} from './env';
import type {CalendarEvent219} from './guild-calendar219';
import {guildActorBatch219,guildStaffNow219,type GuildActor219} from './guild-command-authority219';
import {communityFeatures} from './community-context';
import {isSiteAdmin} from './site-core';
import {eventParticipantNameSql226,eventParticipantSql226} from './guild-event-owner226';
import {plainDiscordLabel280,safeDiscordText219,guideLookup219} from './guild-utilities219';
import {OpsInput343,type OpsForm343,type OpsView343} from './raid-ops-types343';
import {outcomes339} from './raid-attendance-label-data339';
import {retainedRaidOrganizer331} from './guild-roster-decisions307';
import {findLoot403} from './raid-loot403';
import {searchLoot354} from './raid-items354';
import {acceptedReserves350} from './raid-reserves343';
import {invitationForm354,invites354} from './raid-invites354';
import {cleanup354,cleanupForm354,releaseForm354} from './raid-cleanup354';

const statsForm:OpsForm343={title:'Filter attendance',fields:[
  ['title','Raid title contains',40,false],['days','Past 1 to 30 days',2,false],
  ['exclude','Skip outcome keys, separated by commas',60,false],
  ['tag','Include dates using this attendance label',24,false],['page','Page number',3,false]
]};
const itemForm:OpsForm343={title:'Find an item',fields:[['query','Item name, item ID or WoW link',256,true],['file','Optional item CSV or list of WoW links',4000,false]]};
const bad=()=>new OpsInput343('Use a guild raid with current access and valid search fields.');
const meeting=`e.id=?1 AND e.revision=?2 AND e.retain_until>unixepoch() AND e.op_id NOT LIKE 'team316:%'
  AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)`;
const plain=(s:string)=>safeDiscordText219(plainDiscordLabel280(s.replace(/[\[\]\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\d{15,}/g,'…').replace(/https?:\S+/gi,'…'),32),64);

// Count outcomes once per eligible account and date. Excluded outcomes stay
// out of every total. Missing attendance cannot turn into an absence.
async function stats(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,fields:Record<string,string>):Promise<OpsView343>{
  if(!communityFeatures(env).has('attendance')||!['view','form'].includes(value)||!await guildStaffNow219(env,a))throw bad();
  const period=fields.days||'30',page=fields.page||'1';
  const exclude=fields.exclude?fields.exclude.toLowerCase().split(',').map(s=>s.trim()):[];
  if(!/^(?:[1-9]|[12]\d|30)$/.test(period)||!/^[1-9]\d{0,2}$/.test(page)||exclude.some(x=>!outcomes339.some(t=>t===x)))throw bad();
  const limit=15,admin=isSiteAdmin(env,a.id);
  const [read]=await guildActorBatch219(env,a,[env.DB.prepare(`WITH dates AS MATERIALIZED(
    SELECT h.id,h.starts_at FROM community_events e JOIN community_events h ON h.status='scheduled'
      AND h.ends_at BETWEEN unixepoch()-86400*?4 AND unixepoch() AND h.retain_until>unixepoch()
      AND h.op_id NOT LIKE 'team316:%' AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=h.id)
      AND instr(lower(h.title),lower(?5))>0 AND (h.created_by=?3 OR ?6=1)
    WHERE ${meeting} AND (?7='' OR EXISTS(SELECT 1 FROM community_event_changes c
      WHERE c.event_id=h.id AND c.actor IS NOT NULL AND json_extract(c.fields,'$[0]')='attendanceTags339'
        AND json_extract(c.fields,'$[1]')=h.starts_at AND EXISTS(
          SELECT 1 FROM json_each(c.fields,'$[2]') WHERE lower(value)=lower(?7))))
  ), observations AS (
    SELECT s.discord_id,d.id FROM dates d JOIN community_event_signups s ON s.event_id=d.id
      WHERE s.rsvp_starts_at=d.starts_at AND s.status='yes' AND s.decision='accepted'
    UNION SELECT x.discord_id,d.id FROM dates d JOIN community_event_attendance x ON x.event_id=d.id AND x.recorded_at>=d.starts_at
  ), facts AS (
    SELECT u.discord_id,${eventParticipantNameSql226(env,'u')} name,COALESCE(x.reason_code,x.state,'unknown') outcome
    FROM observations p JOIN dates d ON p.id=d.id JOIN site_users u ON u.discord_id=p.discord_id
    LEFT JOIN community_event_attendance x ON x.event_id=d.id AND x.discord_id=u.discord_id AND x.recorded_at>=d.starts_at
    WHERE ${eventParticipantSql226(env,'u.discord_id')}
     AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=u.discord_id AND j.state<>'complete')
  ), totals AS (
    SELECT discord_id,name,count(*) FILTER(WHERE outcome='present') present,count(*) FILTER(WHERE outcome='late') late,
      count(*) FILTER(WHERE outcome='left_early') early,count(*) FILTER(WHERE outcome='absent') absent,
      count(*) FILTER(WHERE outcome='excused') excused,count(*) FILTER(WHERE outcome='unknown') missing
    FROM facts WHERE outcome NOT IN (SELECT value FROM json_each(?8)) GROUP BY discord_id
  )
  SELECT name,present,late,early,absent,excused,missing,COUNT(*) OVER() n
  FROM totals ORDER BY present+late+early DESC,name,discord_id LIMIT ${limit} OFFSET ?9`)
    .bind(e.id,e.revision,a.id,Number(period),fields.title??'',Number(admin),fields.tag??'',JSON.stringify(exclude),(Number(page)-1)*limit)]);
  const rows=read!.results as {name:string;present:number;late:number;early:number;absent:number;excused:number;missing:number;n:number}[];
  const lines=[(admin?'All eligible guild raids':'Guild raids you created')+' ended within '+period+' days · page '+page+
    (rows.length?' of '+Math.ceil(rows[0].n/limit):' · no results'),
    'On time / late / left early / absent / excused / unknown. Rate counts attendance against recorded attendance plus absences.',
    'To exclude outcomes use present, late, left_early, absent, excused or unknown. The label filter matches a date’s custom attendance labels.'];
  for(const r of rows){
    const attended=r.present+r.late+r.early,total=attended+r.absent;
    lines.push((plain(r.name)||'Raider')+' · '+[r.present,r.late,r.early,r.absent,r.excused,r.missing].join(' / ')+' · '+
      (total?Math.round(100*attended/total)+'%':'no rate'));
  }
  return {title:'Attendance by player',lines,form:true};
}

async function item(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,fields:Record<string,string>):Promise<OpsView343>{
  const [proof]=await guildActorBatch219(env,a,[env.DB.prepare('SELECT 1 FROM community_events e WHERE '+meeting).bind(e.id,e.revision)]);
  if(!proof?.results.length)throw bad();
  const title='Item & reserve lookup';
  const manager=await retainedRaidOrganizer331(env,a,e,6);
  if(value==='view')return {title,form:true,lines:['Paste an item ID or WoW item link to open its Forever reference. Search Forever by name, slot, item level, type or quality. Try Epic Bow.',
    'To search your own items by name paste one WoW link per line, ItemId,ItemName CSV or ItemId,ItemName,Name,Class,Note,Plus CSV. Omit private notes. Only this request reads the file.',
    ...(manager?['Organizers can check accepted reserves on an item or find overlapping claims. No external lookup is sent automatically.']:[])],
    actions:manager?[{label:'Review contested items',value:'overlap'}]:[]};
  if(value==='form'&&fields.file)return searchLoot354(fields.query,fields.file);
  const input=/^item:([1-9]\d{0,6})$/.exec(value)?.[1]??fields.query??'',query=/^[1-9]\d{0,6}$/.test(input)?input:
    /^(?:\|c[0-9a-fA-F]{8})?\|Hitem:([1-9]\d{0,6})(?::[\d:-]*)?\|h\[[^|\r\n]*\]\|h(?:\|r)?$/.exec(input)?.[1];
  if(value==='form'&&!query){
    if(input.length<2||input.length>60||/[|:]/.test(input)||/^\d+$/.test(input))throw bad();
    const catalogue=await findLoot403(env,input).catch(()=>null);
    if(catalogue)return catalogue;
    const guide=await guideLookup219(env,a,'preparation-item',{query:input});
    return {title,form:true,lines:[guide.description??'Preparation search',...(guide.fields??[]).map(f=>f.name+' · '+f.value.slice(0,400))]};
  }
  if(!query&&(!manager||value!=='overlap'))throw bad();
  const exact=query?await findLoot403(env,query).catch(()=>null):null;
  const lines=[query?(exact?.lines[1]??'Item '+query+' · Check the recipient and exact item in game.'):'Items with multiple current accepted reserves'];
  if(manager){
    const {softreserves,held}=await acceptedReserves350(env,a,e);
    const groups=new Map<number,string[]>();
    for(const r of softreserves){
      const id=r.items[0]!.id;
      if(query&&id!==Number(query))continue;
      if(!groups.has(id))groups.set(id,[]);
      groups.get(id)!.push(plain(r.name));
    }
    const claims=[...groups].filter(([,names])=>query||names.length>1).sort(([x],[y])=>x-y);
    lines.push(claims.length+' items · '+held+' held reserves excluded.');
    for(const [id,names] of claims){
      const line='Item '+id+' · '+names.length+' · '+names.join(', ');
      if(lines.join('\n').length+line.length>3700){
        lines.push('List shortened. Use Check client files → SoftRes CSV for all accepted reserves.');break;
      }
      lines.push(line);
    }
    lines.push('Use Reserves & Gargul for your game export. No award or external change has been made.');
  }
  return {title,lines,form:true,links:query?[{label:'Open Forever item '+query,url:'https://www.wowhead.com/forever/item='+query}]:[]};
}

export const extraRoster354=[
  {key:'invites',label:'Invite & copy signups',run:invites354,form:invitationForm354},
  {key:'seatcleanup',label:'Release seats',run:cleanup354(false),form:releaseForm354,staff:true},
  {key:'datecleanup',label:'Date cleanup & recovery',run:cleanup354(true),form:cleanupForm354,staff:true},
  {key:'stats',label:'Attendance by player',run:stats,form:statsForm,staff:true},
  {key:'itemlookup',label:'Item & reserve lookup',run:item,form:itemForm}
];
