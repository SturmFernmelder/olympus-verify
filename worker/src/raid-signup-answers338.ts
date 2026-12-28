import {now} from './db';
import type {Env} from './env';
import type {CalendarEvent219} from './guild-calendar219';
import {guildActorBatch219,guildActorFence219,type GuildActor219} from './guild-command-authority219';
import {retainedRaidOrganizer331} from './guild-roster-decisions307';
import {eventParticipantNameSql226,eventParticipantSql226} from './guild-event-owner226';
import {cutoffSql332} from './raid-signup-deadline332';
import {qualifiesSql} from './community-context';
import {formSql338,readForm338,readAnswers338,type Form338,type Answer338} from './raid-signup-form-data338';
import {raidTeamInvitationSql316,raidTeamOccurrenceVisible316,raidTeamManagerSql316} from './raid-teams316';

const scope="e.op_id NOT LIKE 'team316:%' AND e.status='scheduled' AND e.retain_until>unixepoch()";
type PrivateFormEvent=Pick<CalendarEvent219,'id'|'revision'|'status'|'signup_form'|'signup_cutoff'>&{team:true};
export type AnswerEvent338=CalendarEvent219|PrivateFormEvent;
const privateEvent="e.op_id='team316:'||e.id AND e.status='scheduled' AND e.retain_until>unixepoch()";
function teamGate(predicate:string){
 return `(${privateEvent} AND EXISTS(SELECT 1 FROM raid_team_events316 x JOIN raid_teams316 t ON t.id=x.team_id
   WHERE x.event_id=e.id AND t.status<>'inactive' AND ${predicate}))`;
}
const invited=(actor:string)=>teamGate(raidTeamInvitationSql316('e.id','x.team_id',actor));
export async function privateFormEvent338(env:Env,a:GuildActor219,id:string){
 const data=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT e.id,e.revision,e.status,${cutoffSql332()} signup_cutoff,${formSql338('e.id')} signup_form
   FROM community_events e WHERE e.id=?1 AND ${teamGate(raidTeamOccurrenceVisible316('e.id','x.team_id','?2'))}`).bind(id,a.id)]);
 const e=data[0]?.results[0] as Omit<PrivateFormEvent,'team'>|undefined;
 return e?{...e,team:true as const}:null;
}
export function eventForm338(e:AnswerEvent338):Form338|null{
 return e.signup_form?readForm338(JSON.parse(e.signup_form),'team' in e?'team':'guild'):null;
}
export function answersForForm338(form:Form338,raw:string|null):Answer338[]{
 if(raw===null)return [];
 const rows=readAnswers338(raw);
 if(!rows||rows.some(r=>!form.questions.includes(r.question)))throw Error('The saved signup answers could not be confirmed.');
 return rows;
}
export async function ownAnswers338(env:Env,a:GuildActor219,e:AnswerEvent338){
 const data=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT s.revision signup_revision, COALESCE(d.revision,0) answer_revision,d.answers_json
   FROM community_events e JOIN community_event_signups s ON e.id=s.event_id
   LEFT JOIN raid_signup_answers338 d ON d.event_id=e.id AND d.discord_id=s.discord_id AND d.starts_at=e.starts_at
   WHERE e.id=?1 AND e.revision=?2 AND s.discord_id=?3 AND s.rsvp_starts_at=e.starts_at AND s.status IN('yes','tentative') AND ${'team' in e?invited('?3'):scope}`).bind(e.id,e.revision,a.id)]);
 return (data[0]?.results[0] as {signup_revision:number;answer_revision:number;answers_json:string|null}|undefined)??null;
}
export async function writeAnswers338(env:Env,a:GuildActor219,e:AnswerEvent338,until:number,sr:number,ar:number,answers:Answer338[]){
 const form=eventForm338(e);if(!form||!e.signup_form||!form.questions.length)return false;
 if(!('team' in e)&&e.guild_raid&&e.status==='scheduled'&&e.starts_at>now()&&(answers.length!==form.questions.length||answers.some((ans,n)=>ans.question!==form.questions[n])))return false;
 const json=JSON.stringify(answers.map(r=>[r.question,r.answer]));
 if(answers.length)answersForForm338(form,json);
 const condition=`e.id=?1 AND e.revision=?2 AND s.discord_id=?3 AND s.revision=?4 AND s.status IN('yes','tentative') AND s.rsvp_starts_at=e.starts_at
  AND COALESCE(d.revision,0)=?5 AND ?6>unixepoch() AND ${'team' in e?invited('?3'):scope} AND ${formSql338('e.id')}=?7 AND ${guildActorFence219(env,a,3)}`;
 const rows=` FROM community_events e JOIN community_event_signups s ON s.event_id=e.id LEFT JOIN raid_signup_answers338 d ON d.event_id=e.id AND d.discord_id=s.discord_id WHERE ${condition}`;
 const args=[e.id,e.revision,a.id,sr,ar,until,e.signup_form];
 if(!answers.length&&ar===0){
   const [unchanged]=await guildActorBatch219(env,a,[env.DB.prepare('SELECT 1 AS confirmed'+rows).bind(...args)]);
   return unchanged?.results.length===1;
 }
 const stmt=answers.length?env.DB.prepare(`INSERT INTO raid_signup_answers338(event_id,discord_id,starts_at,answers_json,revision)
  SELECT e.id,s.discord_id,e.starts_at,?8,1 ${rows} AND ${cutoffSql332()}>unixepoch() ON CONFLICT(event_id,discord_id) DO UPDATE SET
  answers_json=excluded.answers_json,revision=raid_signup_answers338.revision+1 WHERE raid_signup_answers338.revision=?5 AND raid_signup_answers338.starts_at=excluded.starts_at`).bind(...args,json):
  env.DB.prepare(`WITH authorized AS MATERIALIZED (SELECT 1 ${rows})
   DELETE FROM raid_signup_answers338 WHERE event_id=?1 AND discord_id=?3 AND revision=?5 AND EXISTS(SELECT 1 FROM authorized)`).bind(...args);
 // Fence stale open dialogs even if the previous answer row was cleared and recreated.
 const result=await guildActorBatch219(env,a,[stmt,env.DB.prepare('UPDATE community_event_signups SET revision=revision+1 WHERE event_id=?1 AND discord_id=?2 AND revision=?3 AND changes()=1').bind(e.id,a.id,sr)]);
 return result[0]?.meta.changes===1&&result[1]?.meta.changes===1;
}
export async function organizerAnswers338(env:Env,a:GuildActor219,e:AnswerEvent338,until:number,page:number){
 const privateGate=teamGate(raidTeamManagerSql316('x.team_id','?5'));
 let manager:{sql:string;values:readonly string[]}|null;
 if('team' in e){
   const admitted=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT 1 FROM community_events e WHERE e.id=?1 AND e.revision=?2 AND ?3>unixepoch()
     AND ${teamGate(raidTeamManagerSql316('x.team_id','?4'))}`).bind(e.id,e.revision,until,a.id)]);
   if(!admitted[0]?.results.length)return null;
   manager={sql:privateGate,values:[]};
 }else manager=await retainedRaidOrganizer331(env,a,e,6,true);
 if(!manager)return null;
 const result=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT COALESCE(s.character_name,${eventParticipantNameSql226(env,'u')}) name,d.answers_json
  FROM raid_signup_answers338 d JOIN community_events e ON e.id=d.event_id JOIN community_event_signups s ON s.event_id=e.id AND s.discord_id=d.discord_id
  JOIN site_users u ON u.discord_id=s.discord_id WHERE e.id=?1 AND e.revision=?2 AND ?3>unixepoch() AND s.status IN('yes','tentative')
  AND s.rsvp_starts_at=e.starts_at AND d.starts_at=e.starts_at AND ${'team' in e?invited('s.discord_id'):scope} AND (${manager.sql}) AND ${qualifiesSql('?5')}
  AND ${guildActorFence219(env,a,5)} AND ${eventParticipantSql226(env,'s.discord_id')}
  ORDER BY name,s.discord_id LIMIT 4 OFFSET ?4`).bind(e.id,e.revision,until,(page-1)*3,a.id,...manager.values)]);
 return result[0]!.results as {name:string;answers_json:string}[];
}
