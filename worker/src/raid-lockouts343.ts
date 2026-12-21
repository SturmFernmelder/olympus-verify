import {discordDate397} from './raid-server-time394';
import type {Env} from './env';
import type {CalendarEvent219} from './guild-calendar219';
import {guildActorBatch219,guildStaffNow219,type GuildActor219} from './guild-command-authority219';
import {eventParticipantNameSql226,eventParticipantSql226} from './guild-event-owner226';
import {communityFeatures,randomToken} from './community-context';
import {communityKey} from './community-names';
import {safeDiscordText219} from './guild-utilities219';
import {destination} from './community-event-delivery';
import {OLYMPUS_FOREVER_ID,validForeverInstall} from './forever-discord';
import {sign} from './site-core';
import {now} from './db';
import {OpsInput343,type OpsForm343,type OpsView343} from './raid-ops-types343';

// Only these public instance keys and absolute UTC boundaries are persisted.
// The next reset is specified by the organizer, never inferred from a region.
const instances=new Map([
  ['MC','Molten Core'],['ONY',"Onyxia's Lair"],['BWL','Blackwing Lair'],['ZG',"Zul'Gurub"],
  ['AQ20',"Ruins of Ahn'Qiraj"],['AQ40',"Temple of Ahn'Qiraj"],['NAXX','Naxxramas'],
  ['KARA','Karazhan'],['GRUUL',"Gruul's Lair"],['MAG',"Magtheridon's Lair"],['SSC','Serpentshrine Cavern'],
  ['TK','Tempest Keep'],['HYJAL','Mount Hyjal'],['BD','Barrow Deeps'],['BT','Black Temple'],['ZA',"Zul'Aman"],['SWP','Sunwell Plateau'],
  ['UBRS','Upper Blackrock Spire']
]);
export const lockoutsForm343:OpsForm343={title:'Check or set a reset',fields:[
  ['instance','Instance code or MY ONY for a private check',30,true],['reset','UTC reset, Tue 15:00 or remaining 2d 4h',24,true]
]};
const prefix='raid-tools343:lock:',title='Instance lockouts';
const stale=()=>new OpsInput343('Open the current guild raid again to check its reset window.');
type Window={instance:string;reset:number;revision:number;starts:number;retain:number;nonce:string};
type Pair={label:string;other:string;at:number;name1:string|null;name2:string|null;
  key1:string|null;key2:string|null;guid1:string|null;guid2:string|null};
const eligible=(alias:'s'|'x',event:'e'|'f')=>`${alias}.status='yes' AND (${alias}.decision IS NULL OR ${alias}.decision='accepted')
    AND ${alias}.rsvp_starts_at=${event}.starts_at`;
const publicEvent=(alias:'e'|'f')=>`${alias}.op_id NOT LIKE 'team316:%' AND ${alias}.status='scheduled'
   AND ${alias}.retain_until>unixepoch() AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=${alias}.id)`;
const distinctClaim=(c:'c'|'d',s:'s'|'x')=>`LEFT JOIN characters ${c} ON ${c}.discord_id=${s}.discord_id
    AND ${c}.name_key=substr(${s}.character_key,1,instr(${s}.character_key||'-','-')-1) AND ${c}.status='member'
    AND ${c}.guid IS NOT NULL AND NOT EXISTS(SELECT 1 FROM characters dup WHERE dup.guid=${c}.guid AND dup.name_key<>${c}.name_key)`;

function instanceCode403(value:string){
  const text=value.trim().toUpperCase().replace(/^HYJAL SUMMIT$/,'HYJAL').replace(/^(?:THE )?BARROWS? DEEPS?$/,'BD').replace('’',"'");
  const instance=[...instances].find(([code,name])=>text===code||text===name.toUpperCase())?.[0];
  if(!instance)throw new OpsInput343('Choose a listed instance code, e.g. MC, BD or HYJAL.');
  return instance;
}

export function reset403(value:string,after:number){
  const weekly=/^(sun|mon|tue|wed|thu|fri|sat) ([01]\d|2[0-3]):([0-5]\d)$/i.exec(value);
  if(weekly){
    const day=['sun','mon','tue','wed','thu','fri','sat'].indexOf(weekly[1]!.toLowerCase());
    const today=Math.floor(after/86400)*86400;
    const time=today+((day-new Date(today*1000).getUTCDay()+7)%7)*86400+(+weekly[2]!)*3600+(+weekly[3]!)*60;
    return time<=after?time+7*86400:time;
  }
  const iso=value.replace(' ','T')+':00.000Z',reset=Date.parse(iso)/1000;
  return /^\d{4}-\d\d-\d\dT\d\d:\d\d:00\.000Z$/.test(iso)&&Number.isSafeInteger(reset)&&
    new Date(reset*1000).toISOString()===iso?reset:NaN;
}

function parse(input:Record<string,string>,e:CalendarEvent219){
  const instance=instanceCode403(input.instance??'');
  const reset=reset403(input.reset??'',Math.max(e.starts_at,now()));
  if(!Number.isSafeInteger(reset)||reset<=Math.max(now(),e.starts_at)||reset>e.starts_at+14*86400||reset>e.retain_until)
    throw new OpsInput343('Enter the next UTC reset after the raid starts, within 14 days and its retention window.');
  return {instance,reset};
}

export async function lockouts343(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,input:Record<string,string>):Promise<OpsView343>{
  if(!validForeverInstall(env)||destination(env)?.guild!==OLYMPUS_FOREVER_ID||a.guild!==OLYMPUS_FOREVER_ID||
     !communityFeatures(env).has('events')||!/^[A-Za-z0-9_-]{22}$/.test(e.id))throw stale();
  const key=prefix+e.id;
  const scope=`${publicEvent('e')} AND e.id=?1 AND e.revision=?2 AND e.starts_at=?3 AND e.retain_until=?4`;
  const args=[e.id,e.revision,e.starts_at,e.retain_until] as const;
  const [result]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT (e.created_by=?5) own,
    (SELECT value FROM site_settings WHERE key=?6) raw FROM community_events e WHERE ${scope}`).bind(...args,a.id,key)]);
  const row=result?.results[0] as {own:number;raw:string|null}|undefined;
  if(!row)throw stale();
  const manager=row.own===1&&await guildStaffNow219(env,a);
  const prior:Window|null=row.raw?JSON.parse(row.raw):null;
  const selected=prior&&prior.starts===e.starts_at&&prior.revision===e.revision&&instances.has(prior.instance)&&
    prior.retain===e.retain_until&&Number.isSafeInteger(prior.reset)&&prior.reset>prior.starts&&prior.reset<=prior.retain?prior:null;
  const authorize=(rule:string)=>sign(env.COOKIE_SECRET,'lockout-confirm343',JSON.stringify([a.id,a.birth,a.generation,a.version,...args,row.raw,rule]));
  const actions:NonNullable<OpsView343['actions']>=[];
  if(value==='form'&&/^MY /i.test(input.instance??'')){
    if(!selected||selected.instance!==instanceCode403(input.instance!.slice(3)))throw new OpsInput343('Use MY followed by the instance code shown for this date. The organizer must set its reset window first.');
    const remaining=/^(?:(\d{1,2})d\s*)?(?:(\d{1,2})h\s*)?(?:(\d{1,2})m)?$/i.exec(input.reset??'');
    const offset=remaining?Number(remaining[1]??0)*86400+Number(remaining[2]??0)*3600+Number(remaining[3]??0)*60:0;
    const expires=offset?now()+offset:reset403(input.reset??'',now());
    if(!Number.isSafeInteger(expires)||expires<=now()||expires>now()+14*86400)throw new OpsInput343('Enter the remaining time from Raid Info, such as 2d 4h 15m, or the exact UTC reset.');
    return {title:'My lockout check',form:true,actions:[{label:'Back to comparisons',value:'view'}],
      lines:[instances.get(selected.instance)+' · '+discordDate397(e.starts_at),'Reported reset · '+discordDate397(expires),
        expires>e.starts_at?'Possible conflict. Your reported save is active at pull time. Check the instance ID with the raid leader.':
        'Your reported save expires by pull time. Recheck Raid Info before entering.',
        'This check uses what you entered. Nothing was stored or changed.']};
  }
  if(value==='form'){
    if(!manager)throw stale();
    const {instance,reset}=parse(input,e),rule=instance+':'+reset;
    return {title,lines:['Compare '+instances.get(instance)+' signups from '+discordDate397(e.starts_at)+' until '+discordDate397(reset)+'.',
      'This warns about possible lockouts. It never changes signups, seats or in-game saves.'],
      actions:[{label:'Confirm reset window',value:'set:'+rule+':'+await authorize(rule)},{label:'Cancel',value:'view'}]};
  }
  if(value.startsWith('set:')){
    const [,instance,time,token,...extra]=value.split(':'),reset=Number(time);
    if(!manager||extra.length||token!==await authorize(instance+':'+time)||
        !(instances.has(instance)||instance==='off'&&time==='0')||instance!=='off'&&(!Number.isSafeInteger(reset)||
        reset<=Math.max(now(),e.starts_at)||reset>e.starts_at+14*86400||reset>e.retain_until))throw stale();
    const next:Window={instance,reset,nonce:randomToken(),revision:e.revision,starts:e.starts_at,retain:e.retain_until};
    const [written]=await guildActorBatch219(env,a,[env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at)
      SELECT ?6,?7,unixepoch() FROM community_events e WHERE ${scope} AND e.created_by=?5
      AND (SELECT value FROM site_settings WHERE key=?6) IS ?8
      ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=unixepoch(),updated_by=NULL WHERE site_settings.value=?8`)
      .bind(...args,a.id,key,JSON.stringify(next),row.raw)]);
    if(written?.meta.changes!==1)throw stale();
    return lockouts343(env,a,e,'view',{});
  }
  if(value!=='view'&&!/^page:[1-9]\d{0,3}$/.test(value))throw stale();
  const page=value==='view'?1:Number(value.slice(5));
  const lines=['Only current guild raid Yes signups are compared. Benched, declined and private-team bookings are excluded.',
    'These warnings reflect signups, not in-game saves. Check the raid ID in WoW before joining.'];
  if(manager)lines.push('Instance codes · '+[...instances.keys()].join(', '),'Set a UTC date as YYYY-MM-DD HH:mm or a weekly reset like Tue 15:00. Review the computed reset for this raid before saving.');
  if(selected)lines.push('In WoW open Raid Info. To check a save privately enter MY '+selected.instance+' and the time left, such as 2d 4h 15m.');
  if(!selected)lines.push(manager?'Set the instance and next reset in UTC.':'The organizer has not set a current reset window.');
  else{
    lines.push(instances.get(selected.instance)+' · '+discordDate397(e.starts_at)+' until '+discordDate397(selected.reset)+'.');
    if(manager)actions.push({label:'Clear this reset window',value:'set:off:0:'+await authorize('off:0')});
    if(selected.reset<=now())lines.push('This window has ended.');
    else{
      // Read both signup rows and the active proof in one fenced transaction.
      // Staff see only the label already on their own event, never other teams.
      const [pairs]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT ${eventParticipantNameSql226(env,'u')} label,
        f.title other,f.starts_at at,c.name name1,c.guid guid1,s.character_key key1,d.name name2,d.guid guid2,x.character_key key2
        FROM community_events e JOIN community_event_signups s ON s.event_id=e.id
        JOIN site_users u ON u.discord_id=s.discord_id JOIN community_event_signups x ON x.discord_id=s.discord_id AND x.event_id<>s.event_id
        JOIN community_events f ON f.id=x.event_id JOIN site_settings z ON z.key=?5||f.id
        ${distinctClaim('c','s')} ${distinctClaim('d','x')}
        WHERE ${scope} AND ${publicEvent('f')} AND (s.discord_id=?6 OR (?7=1 AND e.created_by=?6))
          AND ${eligible('s','e')} AND ${eligible('x','f')} AND ${eventParticipantSql226(env,'s.discord_id')}
          AND (SELECT value FROM site_settings WHERE key=?5||e.id)=?8 AND f.starts_at<?9
          AND CASE WHEN json_valid(z.value) THEN json_extract(z.value,'$.instance')=?10
            AND json_extract(z.value,'$.revision')=f.revision AND json_extract(z.value,'$.starts')=f.starts_at
            AND json_extract(z.value,'$.retain')=f.retain_until AND json_type(z.value,'$.reset')='integer'
            AND json_extract(z.value,'$.reset')>MAX(unixepoch(),e.starts_at,f.starts_at)
            AND json_extract(z.value,'$.reset')<=MIN(f.retain_until,f.starts_at+1209600) END
        ORDER BY f.starts_at,f.id,s.discord_id LIMIT 11 OFFSET ?11`)
        .bind(...args,prefix,a.id,manager?1:0,row.raw,selected.reset,selected.instance,(page-1)*10)]);
      const rows=pairs!.results as Pair[];
      lines.push(manager?'Organizer review · your raid roster':'Your signups only');
      let matches=0;
      for(const pair of rows.slice(0,10)){
        const one=pair.name1&&communityKey(pair.name1)===pair.key1&&pair.guid1;
        const two=pair.name2&&communityKey(pair.name2)===pair.key2&&pair.guid2;
        if(one&&two&&one!==two)continue;
        const label=manager?safeDiscordText219(pair.label,60):safeDiscordText219(pair.other,75)+' · '+discordDate397(pair.at);
        lines.push(label+' — '+(one&&two?'same verified character':'possible overlap on this account, confirm the characters'));
        matches++;
      }
      if(!matches)lines.push('No matching lockout warning on this page.');
      if(page>1)actions.push({label:'Previous comparisons',value:'page:'+(page-1)});
      if(rows.length>10)actions.push({label:'More comparisons',value:'page:'+(page+1)});
    }
  }
  if(manager&&!await guildStaffNow219(env,a))throw stale();
  return {title,lines,actions,form:manager||!!selected,jump:['bosses']};
}
