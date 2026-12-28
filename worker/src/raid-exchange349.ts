import {continueApplication417} from './raid-application417';
import {discordDate397} from './raid-server-time394';
/** The client works offline. Its file can propose a first RSVP only. The
 * signed-in member reviews it on the current event and authorizes the insert. */
import type {Env} from './env';
import {now} from './db';
import {sign,verify} from './site-core';
import {guildActorBatch219,type GuildActor219} from './guild-command-authority219';
import {RSVP_CHOICES_219,rsvpPreferenceSql219,type RsvpChoice219} from './guild-calendar-metadata219';
import {rsvpCalendar219,type CalendarEvent219} from './guild-calendar219';
import {cutoffSql332} from './raid-signup-deadline332';
import {OpsInput343,type OpsForm343,type OpsView343} from './raid-ops-types343';

const title='Import or export my RSVP',format='olympus-rsvp-v1';
const choices:ReadonlyArray<string>=RSVP_CHOICES_219;
const changed=()=>new OpsInput343('Check your current signup and date. Export a new file from this account if signups are open and you have no reply.');
const invalid=()=>new OpsInput343('Choose this raid’s own Olympus RSVP file. Change only the choice to '+choices.join(', ')+'.');
const stamp=(t:number)=>new Date(t*1000).toISOString().replace('.000Z','Z');
export const exchangeForm349:OpsForm343={title:'Preview my RSVP file',fields:[['file','Olympus RSVP JSON',500,true]]};
interface Row {cutoff:number; status:string|null;role:string|null; earlier:number; preference:RsvpChoice219|null}
function exported(row:Row){
  if(!row.status)return '';
  if(row.preference)return row.preference;
  if(row.status==='no')return 'absent';
  if(row.status==='tentative')return 'tentative';
  return row.role==='healer'||row.role==='tank'?row.role:'yes';
}
export async function exchange349(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,f:Record<string,string>):Promise<OpsView343>{
  const [result]=await guildActorBatch219(env,a,[env.DB.prepare(`
   SELECT ${cutoffSql332()} cutoff,s.status,s.raid_role role,s.rsvp_starts_at<>e.starts_at earlier,
    ${rsvpPreferenceSql219()} preference FROM community_events e
    LEFT JOIN community_event_signups s ON s.event_id=e.id AND s.discord_id=?1
    WHERE e.id=?2 AND e.revision=?3 AND e.starts_at=?4 AND e.status='scheduled'
     AND e.retain_until>unixepoch() AND e.op_id NOT LIKE 'team316:%'
     AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)
     AND EXISTS(SELECT 1 FROM characters WHERE discord_id=?1 AND verified_at IS NOT NULL AND status='member')
  `).bind(a.id,e.id,e.revision,e.starts_at)]);
  const row=result?.results[0] as Row|undefined;
  if(!row)throw changed();
  const open=!row.status&&row.cutoff>now()&&e.starts_at>now();
  const context=JSON.stringify([a.guild,a.id,a.birth,a.version,a.generation,e.id,e.starts_at,e.revision,row.cutoff]);
  const startUtc=stamp(e.starts_at);
  const packet={format,startUtc,revision:e.revision,reference:await sign(env.COOKIE_SECRET,'portable-rsvp349',context),
    choice:exported(row)};
  if(value==='view'){
    if(row.earlier)return {title,lines:['The raid moved. Reconfirm your reply on the current date before exporting.']};
    if(row.status)return {title,lines:['Your current reply · '+packet.choice+'. This export is for your records. Change your response through the raid’s signup controls.'],copy:JSON.stringify(packet)};
    if(!open)return {title,lines:['The signup window is closed. Contact your organizer about this date.']};
    return {title,form:true,copy:JSON.stringify(packet),lines:[
      'Download or copy the file for this date. Have your client fill in choice with '+choices.join(', ')+'.',
      'Bring it back here for review. This records your first reply only. No character, seat or reminder will be assigned.',
      'For a Raid-Helper transfer, use Bring my Raid-Helper RSVP instead.']};
  }
  if(!open)throw changed();
  const back={label:'Back to my file',value:'view'};
  const seal=(choice:string,until:number)=>JSON.stringify([context,choice,until]);
  if(value==='form'){
    let file:unknown;
    try{file=JSON.parse(f.file!);}catch{throw invalid();}
    if(!file||typeof file!=='object'||Array.isArray(file))throw invalid();
    const obj=file as Record<string,unknown>;
    if(Object.keys(obj).length!==5||obj.format!==format||obj.revision!==packet.revision||
       obj.startUtc!==startUtc||obj.reference!==packet.reference||typeof obj.choice!=='string'||!choices.includes(obj.choice))throw invalid();
    const choice=obj.choice,until=Math.min(a.deadline,row.cutoff,now()+120);
    const token=await sign(env.COOKIE_SECRET,'confirm-portable-rsvp349',seal(choice,until));
    return {title,lines:['Your proposed response · '+choice+' · '+discordDate397(e.starts_at),
      'Complete a raid application for a positive reply. Your organizer decides seats.'],
      actions:[{label:'Confirm my '+choice+' reply',value:[choice,until,token].join(':')},back]};
  }
  const match=/^([a-z]+):(\d{10}):([\w-]{43})$/.exec(value);
  if(!match||!choices.includes(match[1]!))throw changed();
  const choice=match[1]!,until=Number(match[2]);
  if(until<=now()||until>row.cutoff||!await verify(env.COOKIE_SECRET,'confirm-portable-rsvp349',seal(choice,until),match[3]!))throw changed();
  if(e.guild_raid&&choice!=='absent')return continueApplication417(env,e.id,choice);
  if(!await rsvpCalendar219(env,a,e.id,e.revision,choice,{starts:e.starts_at,until}))throw changed();
  return {title,lines:['Your '+choice+' reply was saved. See the raid roster for seat decisions.'],actions:[back]};
}
