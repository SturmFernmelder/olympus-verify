import {continueApplication417} from './raid-application417';
import {discordDate397} from './raid-server-time394';
/** Private invitations make a previous roster reusable without treating a
 * previous Yes as consent to a new date. Never contact a player or write a
 * signup from an organizer operation. The participant owns each expiring row. */
import type {Env} from './env';
import {now} from './db';
import {guildActorBatch219,guildStaffNow219,type GuildActor219} from './guild-command-authority219';
import {type CalendarEvent219,rsvpCalendar219} from './guild-calendar219';
import {qualifiesSql,randomToken} from './community-context';
import {eventParticipantNameSql226,eventParticipantSql226} from './guild-event-owner226';
import {plainDiscordLabel280,safeDiscordText219} from './guild-utilities219';
import {rsvpPreferenceSql219} from './guild-calendar-metadata219';
import {cutoffSql332} from './raid-signup-deadline332';
import {OpsInput343,type OpsForm343,type OpsView343} from './raid-ops-types343';
import {sign} from './site-core';

const prefix='raid-tools343:invite354:';
const home={label:'Refresh invitations',value:'view'},title='Raid invitations';
const choices=['tank','healer','melee','ranged','tentative','bench','absent'];
const held=()=>new OpsInput343('Check the event, your access, the player and any existing replies. Refresh invitations before continuing.');
const display=(s:string)=>safeDiscordText219(plainDiscordLabel280(s.replace(/[\[\]\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\d{15,}/g,'…').replace(/https?:\S+/gi,'…'),32),48)||'Player';
export const invitationForm354:OpsForm343={title:'Preview invitations',fields:[
  ['source','Discord ID or previous Olympus event ID',22,true],
  ['choice','Role or copy pool (yes, bench, tentative)',9,false]
]};
type Player=[id:string,name:string,preference:string,birth:string,generation:string|null];
const eligible=(env:Env)=>`${eventParticipantSql226(env,'u.discord_id')}
  AND EXISTS(SELECT 1 FROM characters c WHERE c.discord_id=u.discord_id AND c.status='member' AND c.verified_at IS NOT NULL)
  AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=u.discord_id AND j.state<>'complete')`;
const scope=`e.id=?1 AND e.revision=?2 AND e.starts_at=?3 AND e.starts_at>unixepoch() AND e.retain_until>unixepoch()
  AND e.status='scheduled' AND e.op_id NOT LIKE 'team316:%' AND ${cutoffSql332()}>unixepoch()
  AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)`;
// A website mention survives a same-start edit. Both entry points still
// bind the actual reply to the revision the member just reviewed. Older,
// private invitations retain their original strict revision semantics.
const available=`iv.updated_by=u.discord_id AND iv.key GLOB ?4||'*'
  AND (json_extract(iv.value,'$.revision')=?2 OR json_extract(iv.value,'$.delivery') IN ('sent','held'))
  AND json_extract(iv.value,'$.starts')=?3 AND json_extract(iv.value,'$.retain')>unixepoch()
  AND json_extract(iv.value,'$.birth')=u.account_incarnation
  AND json_extract(iv.value,'$.generation') IS (SELECT generation FROM privacy_subjects WHERE subject_id=u.discord_id)`;

// Bind the complete eligible set in the SELECT and recheck inside the INSERT.
// One source can have at most 100 accepted seats. Existing replies, including
// withdrawals, take precedence. Never infer the melee/ranged split for damage.
// Each roster import requires personal confirmation. Restrict the optional
// source to current responses on a raid owned by this same organizer.
const cohorts403=['accepted','yes','bench','tentative','pending','all'] as const;
function pool(env:Env,copy:boolean,cohort:number=0){
  const match=[
    "s.status='yes' AND s.decision='accepted'",
    "s.status='yes'",
    "s.decision='bench'",
    "s.status='tentative'",
    's.decision IS NULL',
    '1'
  ][cohort];
  if(!match)throw held();
  const prior=copy?`JOIN community_event_signups s ON s.discord_id=u.discord_id AND s.event_id=?6
    JOIN community_events p ON p.id=s.event_id AND p.created_by=?5 AND p.id<>?1 AND p.status='scheduled'
    AND p.retain_until>unixepoch() AND p.op_id NOT LIKE 'team316:%'
    AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=p.id)
    AND s.status IN ('yes','tentative') AND s.decision IS NOT 'declined' AND (${match})
    AND p.starts_at=s.rsvp_starts_at`:'';
  const preference=copy?`CASE WHEN s.raid_role IN ('tank','healer') THEN s.raid_role
    WHEN s.raid_role='damage' AND ${rsvpPreferenceSql219()} IN ('melee','ranged') THEN ${rsvpPreferenceSql219()} ELSE '' END`:'?7';
  return `(SELECT json_group_array(entry) FROM (SELECT json_array(u.discord_id,${eventParticipantNameSql226(env,'u')},
    ${preference},u.account_incarnation,ps.generation${copy?',s.revision,s.decision_revision,p.revision,p.starts_at,s.status,s.decision':''}) entry FROM site_users u ${prior}
    LEFT JOIN privacy_subjects ps ON ps.subject_id=u.discord_id
    WHERE ${copy?"?7=''":"u.discord_id=?6"} AND ${eligible(env)}
      AND NOT EXISTS(SELECT 1 FROM community_event_signups x WHERE x.event_id=?1 AND x.discord_id=u.discord_id)
      AND NOT EXISTS(SELECT 1 FROM site_settings iv WHERE ${available})
      AND (SELECT count(*) FROM site_settings lim WHERE lim.updated_by=u.discord_id AND lim.key GLOB '${prefix}*')<24
    ORDER BY ${copy?'s.updated_at,':''}u.discord_id LIMIT 101))`;
}

// The website uses the same participant proof, retention and reply format.
export const invitationRules354={prefix,eligible,scope,available,pool};
export async function invites354(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,fields:Record<string,string>):Promise<OpsView343>{
  const args=[e.id,e.revision,e.starts_at,prefix+e.id+':',a.id] as const;
  const marker="(SELECT value FROM site_settings WHERE key='raid-tools343:invite-revision354:'||?1)";
  const [read]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT e.created_by=?5 own,${marker} version,
    EXISTS(SELECT 1 FROM community_event_signups WHERE event_id=?1 AND discord_id=?5) answered,
    iv.key,iv.value FROM community_events e JOIN site_users u ON u.discord_id=?5
    LEFT JOIN site_settings iv ON ${available} WHERE ${scope} AND ${eligible(env)} LIMIT 2`).bind(...args)]);
  type Record={version:string|null;own:number;answered:number;key:string|null;value:string|null};
  const row=read?.results[0] as Record|undefined;
  if(!row){
    if(value!=='view')throw held();
    return {title,lines:['Use a verified character while signups are open for a guild raid.']};
  }
  const purpose='raid-invite354';
  const issue=async(command:string,data:unknown,until=Math.min(now()+180,a.deadline))=>{
    const stamp=JSON.stringify([...args,a.birth,a.version,a.generation,command,data,until]);
    return command+':'+until+':'+await sign(env.COOKIE_SECRET,purpose,stamp);
  };
  const consume=async(command:string,data:unknown)=>{
    const until=Number(value.slice(-54,-44));
    if(!Number.isInteger(until)||until<=now()||until>Math.min(now()+180,a.deadline)||value!==await issue(command,data,until))throw held();
    return until;
  };

  const lines:string[]=[],actions:NonNullable<OpsView343['actions']>=[];
  if(value==='view'||value.startsWith('reply:')){
    if(row.answered)lines.push('You already replied. Use the regular signup to change your answer.');
    else if(!row.key)lines.push('No private invitation for you on this date. Regular signup is still available.');
    else{
      if(read?.results.length!==1||!row.value||!/^[\w-]{22}$/.test(row.key.slice(args[3].length)))throw held();
      const {choice}=JSON.parse(row.value);
      if(choice!==''&&!choices.slice(0,4).includes(choice))throw held();
      const reply=/^reply:(\d):/.exec(value);
      if(reply){
        const pick=choices[Number(reply[1])];
        if(!pick)throw held();
        const until=await consume('reply:'+reply[1],row);
        if(e.guild_raid&&pick!=='absent')return continueApplication417(env,e.id,pick);
        if(!await rsvpCalendar219(env,a,e.id,e.revision,pick,{until,starts:e.starts_at,invitation:row.key.slice(args[3].length)}))throw held();
        return {title,lines:['Saved your '+pick+' RSVP. Seat decisions are separate.'],actions:[home]};
      }
      lines.push('The organizer invited you for '+discordDate397(e.starts_at)+'.'+(choice?' Suggested role · '+choice+'.':''),
        'Choose your own response. No seat or reminder is assigned. Complete your raid application before submitting.');
      for(const [index,pick] of choices.entries())actions.push({label:'Confirm my '+pick+' RSVP',value:await issue('reply:'+index,row)});
    }
    if(value!=='view')throw held();
  }
  const manager=!!row.own&&await guildStaffNow219(env,a);
  if(!manager){
    if(value!=='view')throw held();
    return {title,lines,actions};
  }
  const owned=scope+' AND e.created_by=?5 AND '+qualifiesSql('?5');
  if(value==='view'||value.startsWith('list:')||value.startsWith('drop:')){
    const list=/^list:([0-9]{1,3})$/.exec(value);
    const drop=/^drop:([\w-]{22}):/.exec(value);
    if(!drop&&!list&&value!=='view')throw held();
    const page=Number(list?.[1]??0);
    const [pending]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT iv.key,iv.value,
      ${eventParticipantNameSql226(env,'u')} name,COUNT(*) OVER() total
      FROM community_events e JOIN site_settings iv ON iv.key GLOB ?4||'*'
      JOIN site_users u ON u.discord_id=iv.updated_by WHERE ${owned} AND ${available} AND ${eligible(env)}
       AND NOT EXISTS(SELECT 1 FROM community_event_signups x WHERE x.event_id=?1 AND x.discord_id=u.discord_id)
       AND (?6 IS NULL OR iv.key=?4||?6) ORDER BY iv.key LIMIT 12 OFFSET ?7`).bind(...args,drop?.[1]??null,12*page)]);
    const rows=pending!.results as {key:string;value:string;name:string;total:number}[];
    if(drop){
      if(rows.length!==1||!rows[0])throw held();
      const {key,value:raw,name}=rows[0];
      const until=await consume('drop:'+drop[1],[key,raw,name]);
      const [revoked]=await guildActorBatch219(env,a,[env.DB.prepare(`DELETE FROM site_settings WHERE key=?6 AND value=?7
        AND unixepoch()<?8 AND EXISTS(SELECT 1 FROM community_events e WHERE ${owned} AND ?6 GLOB ?4||'*')
        AND NOT EXISTS(SELECT 1 FROM community_event_signups WHERE event_id=?1 AND discord_id=site_settings.updated_by)`)
        .bind(...args,key,raw,until),
        // A before-withdrawal approval cannot recreate the same offer. This
        // event-only marker contains no participant identity.
        env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at)
          SELECT 'raid-tools343:invite-revision354:'||?1,json_object('nonce',?2,'retain',unixepoch()+181),unixepoch()
            WHERE changes()=1
          ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at`).bind(e.id,randomToken())]);
      if(revoked?.meta.changes!==1)throw held();
      return {title,lines:['Invitation withdrawn. No reply or seat was changed.'],actions:[home]};
    }
    const total=rows[0]?.total??0;
    lines.push('Enter one Discord ID and optionally tank, healer, melee or ranged. For a raid ID, leave the role blank for accepted Yes seats or choose yes, bench, tentative, pending or all.',
      'Copy up to 100 eligible players in reply order. Skips declines, absences and old dates. Each person confirms separately. No messages.',
      total+' invited without a reply'+(total>12?' · page '+(page+1):''));
    for(const [i,r] of rows.entries()){
      const label=(i+1)+'. '+display(r.name);
      lines.push(label);
      actions.push({label:'Withdraw invitation '+label,value:await issue('drop:'+r.key.slice(-22),[r.key,r.value,r.name])});
    }
    if(page)actions.push({label:'Previous invitations',value:'list:'+(page-1)});
    if((page+1)*12<total)actions.push({label:'More invitations',value:'list:'+(page+1)});
    return {title,lines,actions,form:true};
  }
  const saved=/^send:([\w-]{17,22}):([0-5]):/.exec(value);
  const source=saved?.[1]??fields.source??'',copy=/^[\w-]{22}$/.test(source);
  const input=(fields.choice??'').toLowerCase();
  const cohort=copy?(saved?Number(saved[2]):cohorts403.findIndex(c=>c===(input||'accepted'))):0;
  const suggestion=copy?'':saved?choices[Number(saved[2])-1]??'':input;
  if(!saved&&value!=='form'||!copy&&!/^[1-9]\d{16,19}$/.test(source)||suggestion&&!choices.slice(0,4).includes(suggestion))throw held();
  const snap=pool(env,copy,cohort);
  const params=[...args,source,suggestion];
  const [result]=await guildActorBatch219(env,a,[env.DB.prepare('SELECT '+snap+' roster FROM community_events e WHERE '+owned).bind(...params)]);
  const raw=(result?.results[0] as {roster?:unknown}|undefined)?.roster;
  if(typeof raw!=='string')throw held();
  const rows:Player[]=JSON.parse(raw).map((entry:string)=>JSON.parse(entry));
  if(!rows.length||rows.length>100)throw new OpsInput343('No available invitees or more than 100 seats. Check eligibility, your event ID, current replies and invitations. Each player can have 24 invitations pending cleanup.');
  const command='send:'+source+':'+(copy?cohort:choices.indexOf(suggestion)+1);
  if(!saved){
    return {title:'Review invitations',lines:[(copy?'Copy · '+cohorts403[cohort]+' · ':'')+rows.length+' eligible players. Existing replies and invitations are skipped. No signup or seat will be copied.',
      ...rows.map(p=>plainDiscordLabel280(display(p[1]),22)+(p[2]?' · '+p[2]:''))],actions:[{label:'Add '+rows.length+' private invitations',value:await issue(command,[row.version,raw])},home]};
  }
  const until=await consume(command,[row.version,raw]);
  const [sent]=await guildActorBatch219(env,a,[env.DB.prepare(`WITH allowed AS MATERIALIZED (
    SELECT e.id,${cutoffSql332()} expires FROM community_events e WHERE ${owned} AND unixepoch()<?8 AND ${snap}=?9 AND ${marker} IS ?11)
    INSERT INTO site_settings(key,value,updated_by,updated_at)
    SELECT ?4||json_extract(j.value,'$[0]'),json_object('starts',?3,'revision',?2,'retain',allowed.expires,
      'choice',json_extract(j.value,'$[2]'),'birth',json_extract(j.value,'$[3]'),'generation',json_extract(j.value,'$[4]')),
      json_extract(j.value,'$[1]'),unixepoch()
    FROM allowed CROSS JOIN json_each(?10) j`).bind(...params,until,raw,JSON.stringify(rows.map(p=>[randomToken(),p[0],p[2],p[3],p[4]])),row.version)]);
  if(sent?.meta.changes!==rows.length)throw held();
  return {title,lines:[rows.length+' private invitations added to this raid. No message was sent. Each player must confirm their RSVP before the deadline.'],actions:[home]};
}
