import {continueApplication417} from './raid-application417';
import {modeOf,transitionMode356} from './raid-transition356';
import type {Env} from './env';
import {now} from './db';
import {readableTransfers392} from './raid-legacy-view392';
import {legacyPrefix392,legacyPlaces392} from './raid-legacy392';
import {safeDiscordText219} from './guild-utilities219';
import {guildActorBatch219,type GuildActor219} from './guild-command-authority219';
import {qualifiesSql} from './community-context';
import {eventOwnerEnabled226,eventParticipantNameSql226,eventParticipantSql226} from './guild-event-owner226';
import {DISCORD_BOT_OWNER_225} from './discord-command-owner225';
import {privacySubjectKey} from './privacy-serving-authority';
import {directoryOptOutsSql} from './community-discord-directory';
import {rsvpPreferenceSql219} from './guild-calendar-metadata219';
import {retainedRaidOrganizer331} from './guild-roster-decisions307';
import {cutoffSql332} from './raid-signup-deadline332';
import {type CalendarEvent219,rsvpCalendar219} from './guild-calendar219';
import {reference343,stale343} from './raid-reference343';
import {OpsInput343,type OpsForm343,type OpsView343} from './raid-ops-types343';
import {isLinked389,links389} from './raid-linked-config389';
import {fetchTransfer391,heldTransfer391 as held,transferId391 as idPattern} from './raid-transfer-source391';
import {privateHandoff391} from './raid-handoff-list391';
import {localRelease392} from './raid-release392';

export const signupImportForm343:OpsForm343={title:'Preview Raid-Helper connection',fields:[['id','Event ID in the Forever signup forum',20,true]]};
const title='Raid-Helper · Private RSVP transfer';
async function source(env:Env,a:GuildActor219,e:CalendarEvent219,id:string){
 if(!idPattern.test(id)||!(await readableTransfers392(env,a.id,[id])).has(id))held();
 return fetchTransfer391(id,e.starts_at);
}

// Only the organizer sees this private comparison. The source is capped at
// 500 rows. One bound array and a keyed join avoid one D1 call per raider.
// Count locally eligible accounts only. Discord access and capacity are checked
// again on the individual's own confirmation, never inferred from these totals.
async function reconciliation344(env:Env,a:GuildActor219,e:CalendarEvent219,nonce:string,external:Awaited<ReturnType<typeof source>>,page:number|null,ref:Awaited<ReturnType<typeof reference343>>,action:string){
 const choices=Array.from(external.byId).filter(([,choice])=>choice!==null);
 // Unpaired dates retain aggregate-only comparisons. In the two original
 // handoffs the keyed privacy check and names share the same D1 read fence.
 const entries=page?await Promise.all(choices.map(async([id,choice])=>[id,choice,await privacySubjectKey(env,id)])):choices;
 // The creator branch of the organizer fence reserves ?5 for the signed actor.
 const manager=await retainedRaidOrganizer331(env,a,e,8);
 if(!manager)stale343();
 const missing=`stored.key GLOB '${legacyPrefix392}'||?1||':*'
    AND stored.value->>'nonce'=?7 AND stored.value->>'starts'=?3 AND stored.value->>'source'=?6
    AND stored.value->>'retain'>unixepoch() AND (NOT EXISTS(SELECT 1 FROM source344 p
    WHERE stored.key='${legacyPrefix392}'||?1||':'||p.subject_key) OR (
      stored.value->>'plan'='reserved' AND NOT EXISTS(SELECT 1 FROM eligible344 x
        WHERE stored.key='${legacyPrefix392}'||?1||':'||x.subject_key)))`;
 const eligible=`WITH
   ${page?`directory391 AS MATERIALIZED (${directoryOptOutsSql()}),`:''}
   source344 AS MATERIALIZED (
    SELECT json_extract(value,'$[0]') AS account,json_extract(value,'$[1]') AS choice,
      json_extract(value,'$[2]') AS subject_key FROM json_each(?4)
   ), eligible344 AS (
    SELECT p.account,p.choice,p.subject_key,s.status,s.raid_role,s.rsvp_starts_at
      ${page?`,substr(${eventParticipantNameSql226(env,'u')},1,64) AS label,${rsvpPreferenceSql219()} AS preference,
        coalesce(s.decision,CASE WHEN s.decision_revision>0 THEN 'reviewed' END) AS decision,h.value AS legacy`:''}
    FROM source344 p LEFT JOIN community_event_signups s ON s.event_id=?1 AND s.discord_id=p.account
      ${page?`JOIN site_users u ON u.discord_id=p.account
        LEFT JOIN site_settings h ON h.key='${legacyPrefix392}'||?1||':'||p.subject_key
          AND h.value->>'nonce'=?7 AND h.value->>'starts'=?3 AND h.value->>'source'=?6 AND h.value->>'retain'>unixepoch()`:''}
    WHERE ${eventParticipantSql226(env,'p.account')}
      AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=p.account AND j.state<>'complete')
      ${page?`AND (${eventOwnerEnabled226(env)?`p.account='${DISCORD_BOT_OWNER_225}' OR `:''}
          EXISTS(SELECT 1 FROM characters verified WHERE verified.discord_id=p.account
          AND verified.status='member' AND verified.verified_at IS NOT NULL))
        AND NOT EXISTS(SELECT 1 FROM privacy_denial_markers m WHERE m.subject_key=p.subject_key AND m.retain_until>unixepoch())
        AND NOT EXISTS(SELECT 1 FROM directory391 hidden,json_each(hidden.value) h WHERE h.key=p.account
          AND (h.value='discord-only-optout-v1' OR h.value=u.account_incarnation))
        AND COALESCE((SELECT CASE WHEN v.fields=json_array('raidVisibility382',1,'date')
          OR (v.fields=json_array('raidVisibility382',1,CAST(?3 AS INTEGER),s.write_nonce)
            AND NOT EXISTS(SELECT 1 FROM community_event_changes moved WHERE moved.event_id=?1
              AND moved.id>v.id AND moved.action='updated' AND instr(moved.fields,'"startsAt"')>0))
          THEN 1 ELSE 0 END FROM community_event_changes v
          WHERE v.event_id=?1 AND v.actor=p.account AND v.action='updated' AND json_extract(v.fields,'$[0]')='raidVisibility382'
          ORDER BY v.id DESC LIMIT 1),1)`:''}
   )
   `;
 // Releasing an existing hold is a roster decision, not a signup. Only
 // matched organizers may review holds until the start. Fresh reservations
 // and moves to standby still require an open window at the write itself.
 const releaseOnly=!!page&&e.signup_cutoff<=now();
 const allowed=`WHERE e.id=?1 AND e.revision=?2 AND e.starts_at=?3 AND e.status='scheduled'
    AND e.op_id NOT LIKE 'team316:%' AND e.retain_until>unixepoch() AND e.starts_at>unixepoch()
    AND ${cutoffSql332()}${releaseOnly?'<=':'>'}unixepoch()
    AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)
    AND ${qualifiesSql('?5')} AND (${manager.sql}) AND EXISTS(SELECT 1 FROM site_settings v
      WHERE v.key='raid-tools343:transfer:'||e.id AND v.updated_by IS NULL AND json_extract(v.value,'$.nonce')=?7
        AND json_extract(v.value,'$.data')=?6 AND json_extract(v.value,'$.starts')=e.starts_at
        AND json_extract(v.value,'$.retain')>unixepoch())
`;
 const args=[e.id,e.revision,e.starts_at,JSON.stringify(entries),a.id,external.id,nonce,...manager.values];
 const [result]=await guildActorBatch219(env,a,[env.DB.prepare(`${eligible}
   SELECT count(x.account) AS eligible,count(x.status) AS answered,
     count(*) FILTER(WHERE x.status='no') AS withdrawals,
     count(*) FILTER(WHERE x.rsvp_starts_at<>e.starts_at) AS moved,
     count(*) FILTER(WHERE x.rsvp_starts_at=e.starts_at AND (
       (x.status='no' AND x.choice IN ('tank','healer','melee','ranged')) OR
       (x.status='yes' AND (x.choice='absent' OR x.raid_role<>CASE
         WHEN x.choice IN ('melee','ranged') THEN 'damage' WHEN x.choice IN ('tank','healer') THEN x.choice END))
     )) AS different
     ${page?`,(SELECT CASE WHEN updated_by IS NULL THEN value ELSE '{}' END FROM site_settings
                 WHERE key='raid-transition356:forever') AS transition,
               (SELECT count(*) FROM source344 p WHERE NOT EXISTS(
                 SELECT 1 FROM community_event_signups s WHERE s.event_id=?1 AND s.discord_id=p.account)) AS unmatched,
               ${legacyPlaces392('e.id')} reserved,
               (SELECT json_group_array(json_array(stored.value->>'origin','',NULL,NULL,NULL,NULL,stored.value,
                 substr(stored.key,-43),s.decision,CASE WHEN EXISTS(
                   SELECT 1 FROM source344 p WHERE stored.key='${legacyPrefix392}'||?1||':'||p.subject_key) THEN 2 ELSE 1 END)) FROM site_settings stored LEFT JOIN community_event_signups s
                 ON s.event_id=?1 AND s.discord_id=stored.updated_by WHERE ${missing}) missing,
               json_group_array(json_array(x.choice,x.label,x.status,x.raid_role,x.preference,x.rsvp_starts_at,x.legacy,x.subject_key,x.decision))
               FILTER(WHERE x.account IS NOT NULL) AS roster`:''}
   FROM community_events e LEFT JOIN eligible344 x ON 1
   ${allowed} GROUP BY e.id`).bind(...args)]);
 const row=result?.results[0] as {eligible:number;answered:number;withdrawals:number;moved:number;different:number;roster?:string;unmatched?:number;reserved?:number;missing?:string;transition?:string|null}|undefined;
 if(!row)stale343();
 if(page){
   if(row.transition===undefined||modeOf(row.transition)==='local'||!row.roster||row.unmatched===undefined)stale343();
   const update=async(subject:string,version:string,plan:string)=>{
     if(releaseOnly&&plan!=='released')stale343();
     const changed=crypto.randomUUID().replaceAll('-','');
     const n=args.length,who='?'+(n+1),prior='?'+(n+2),next='?'+(n+3),mode='?'+(n+4),until='?'+(n+5);
     // Re-evaluate the same eligibility, visibility, actor, event, pairing,
     // capacity, and previous plan in the update. No synthetic signup.
     const [write]=await guildActorBatch219(env,a,[env.DB.prepare(`${eligible}
       UPDATE site_settings AS target SET value=json_set(value,'$.plan',${next},'$.version',?${n+6}),
         updated_by=CASE WHEN ${next}='reserved' THEN (SELECT account FROM eligible344 WHERE subject_key=${who}) END
       WHERE target.key='${legacyPrefix392}'||?1||':'||${who}
        AND target.value->>'version'=${prior} AND unixepoch()<${until}
        AND (SELECT CASE WHEN updated_by IS NULL THEN value ELSE '{}' END FROM site_settings
          WHERE key='raid-transition356:forever') IS ${mode}
        AND EXISTS(SELECT 1 FROM community_events e LEFT JOIN eligible344 x ON x.subject_key=${who}
          ${allowed} AND (x.legacy=target.value OR (${next}='released' AND EXISTS(
           SELECT 1 FROM site_settings stored WHERE stored.key=target.key AND ${missing} AND stored.value->>'plan' IN ('reserved','standby'))))
          AND (x.status IS NULL OR ${next}='released')
          AND (${next}<>'reserved' OR (x.choice IN ('tank','healer','melee','ranged') AND e.capacity IS NOT NULL
            AND (SELECT count(*) FROM community_event_signups n WHERE n.event_id=e.id AND n.decision='accepted')
              +${legacyPlaces392('e.id')}<e.capacity)))`)
       .bind(...args,subject,version,plan,row.transition,Number(action.slice(1,11)),changed)]);
     if(write.meta.changes!==1)throw new OpsInput343('The plan, access or available places changed. Refresh the comparison. No RSVP was written.');
     return changed.slice(0,8);
   };
   return privateHandoff391(e,external,page,row.roster,row.unmatched,{ref,action,update,releaseOnly,reserved:row.reserved??0,missing:row.missing??'[]'});
 }
 return [
   'Organizer comparison · '+(row.eligible-row.answered)+' awaiting personal confirmation · '+row.answered+' already answered in Olympus (including '+row.withdrawals+' No) · '+(external.usable-row.eligible)+' without confirmed local eligibility.',
   'Held source rows · '+external.duplicateRows+' with duplicate IDs · '+(external.skipped-external.duplicateRows)+' unsupported or incomplete.',
   'Existing answers · '+row.moved+' before a time change · '+row.different+' clear Yes/No or role differences. Tentative replies and damage specializations are not compared.',
   'Each member must still pass the live access and capacity checks. Keep the original signup available until you finish the review.'
 ];
}
export async function signupImport343(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,fields:Record<string,string>):Promise<OpsView343>{
 const mode=await transitionMode356(env);
 if(mode==='local')throw new OpsInput343('Olympus only. Use the original Olympus date to respond.');
 const page=/^page:([1-9]\d?)$/.exec(value);
 // Pages are fresh reads. Regenerate the actor-bound action tokens exactly
 // as on first open, rather than parsing a page number as their expiry.
 const localPage=/^holds:([1-9]\d?)$/.exec(value);
 const ref=await reference343(env,a,e,'transfer',page||localPage?'view':value);
 const active=e.status==='scheduled'&&e.starts_at>now()&&e.signup_cutoff>now();
 const connected=ref.valid?.data;
 const paired=ref.manager&&!!connected&&isLinked389(e.id)&&links389[e.id].signup===connected;
 const linked=isLinked389(e.id)&&!!links389[e.id].signup&&ref.hasStoredPair;
 const canReview=linked&&ref.manager&&e.status==='scheduled'&&e.starts_at>now();
 const localAction=/^[uv]/.test(value)&&value!=='view';
 if(localAction||localPage||canReview&&value==='view'&&!paired){
    if(!canReview)stale343();
    return localRelease392(env,a,e,ref,localAction?value:'',Number(localPage?.[1]??1));
 }
 if(value.startsWith('page')&&(!paired||!page||Number(page[1])>50))stale343();
 const locked=linked&&Math.max(links389[e.id]!.ends,e.starts_at+e.duration_min*60)>now();
 if(locked&&(value==='form'||value.startsWith('c')))stale343();
 const planning=/^[mhjk]/.test(value);
 const reviewClosed=paired&&!active&&e.status==='scheduled'&&e.starts_at>now()&&
    (value==='view'||!!page||/^[mk]/.test(value));
 if(planning&&(!paired||(!active&&!reviewClosed)||!ref.valid))stale343();
 const actions:NonNullable<OpsView343['actions']>=[];
 const lines=['Only a matching Discord account can confirm its own preference. Existing Olympus responses and seat decisions are preserved.'];
 if(value.startsWith('c')&&value.slice(11,12)===':'){
   await ref.commit('');return {title,lines:['Disconnected. Existing Olympus responses are unchanged.']};
 }
 const setup=value==='form'||value.startsWith('c');
 if(mode==='finish'){
   if(setup)throw new OpsInput343('New connections are closed. Existing personal confirmations are still available.');
   lines.push('Existing connections only. Do not disconnect until all replies have been reviewed.');
 }
 if(setup&&(!ref.manager||!active))stale343();
 if(ref.manager&&ref.hasStoredPair&&!locked){
    if(!connected)lines.push('The previous connection no longer matches this date. Check the original signup, then disconnect it if appropriate.');
    actions.push({label:'Disconnect this source',value:await ref.token('c','')});
 }
 const id=setup?value==='form'?fields.id!:value.slice(11).split(':')[0]!:connected;
 if(!id||(!active&&!reviewClosed)){
    if(value!=='view')stale343();
    lines.push(!active?'Transfers close with signups.':mode==='finish'?'No matching source. Use your Olympus signup.':ref.manager?'Enter the numeric Raid-Helper event ID to review the pairing.':'The organizer has not connected a matching Raid-Helper event.');
    return {title,lines,actions,form:!locked&&mode==='open'&&active&&ref.manager};
 }
 if(value.startsWith('c'))await ref.assert('c',id);
 let external:Awaited<ReturnType<typeof source>>;
 try{external=await source(env,a,e,id);}
 catch(err){
   if(value!=='view')throw err;
   if(canReview)return localRelease392(env,a,e,ref,'',1);
   return {title,lines:[...lines,'The source is unavailable. Check the original thread, access and start time. Transfers are held.'],
     ...(ref.manager?{form:!locked&&mode==='open',actions}:{})};
 }
 if(setup){
   if(value==='form')return {title,lines:[...lines,external.name+' → '+safeDiscordText219(e.title,80),new Date(e.starts_at*1000).toISOString(),
     external.usable+' unique supported responses · '+external.skipped+' held. Connecting enables private confirmation only.'],
     actions:[{label:'Connect this event for private confirmation',value:await ref.token('c',id)}]};
   await ref.commit(id);
   return {title,lines:['Connected for private confirmation. No signups were written.']};
 }
 const [existing]=await guildActorBatch219(env,a,[env.DB.prepare('SELECT 1 FROM community_event_signups WHERE event_id=? AND discord_id=?').bind(e.id,a.id)]);
 const mine=external.byId.get(a.id);
 if(value!=='view'&&!page&&!planning){
   if(!mine||!ref.valid||existing?.results.length)stale343();
   await ref.assert('r',mine);
   if(e.guild_raid&&mine!=='absent')return continueApplication417(env,e.id,mine);
   if(!await rsvpCalendar219(env,a,e.id,e.revision,mine,ref.valid.nonce))throw new OpsInput343('Your current response could not be added. Check signup capacity, deadline and your existing RSVP before trying again.');
   return {title,lines:['Saved your '+mine+' response. The organizer still controls seat assignments. The original signup is unchanged.']};
 }
 let links:OpsView343['links'];
 if(ref.manager&&ref.valid){
   const result=await reconciliation344(env,a,e,ref.valid.nonce,external,paired?Number(page?.[1]??1):null,ref,planning?value:'');
   if(Array.isArray(result))lines.push(external.name+' · '+external.usable+' unique supported responses · '+external.skipped+' held.',...result);
   else{
     lines.push(...result.lines);
     actions.unshift(...result.actions);
     links=result.links;
   }
 }
 if(reviewClosed||e.signup_cutoff<=now()||e.starts_at<=now())return {title,lines,actions,links};
 if(existing?.results.length)lines.push('You already responded in Olympus. Your current response takes priority.');
 else if(!mine)lines.push('No unique supported response for this Discord account. Use the normal Olympus signup.');
 else{
   lines.push('Your response is '+mine+'. Confirm to add it here. No seat, reminder or character is assigned.');
   actions.unshift({label:'Confirm my '+mine+' RSVP',value:await ref.token('r',mine)});
 }
 return {title,lines,actions,form:!locked&&mode==='open'&&ref.manager,...(links?{links}:{})};
}
