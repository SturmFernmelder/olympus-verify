import type {Env} from './env';
import type {GuildActor219} from './guild-command-authority219';
import {qualifiesSql} from './community-context';
import {b64u} from './site-core';
import {deadlineRows332,signupLead332} from './raid-signup-deadline332';
import {parseTargets333} from './raid-signup-details333';
import {OLYMPUS_FOREVER_ID,validForeverInstall} from './forever-discord';

export type ProfileSource349={
  profile:string; saved:string; draftKey:string; draft:string; number:number;
  anchor:string; revision:number; lead:number; composition:string; shared?:'farm'|'pickup'|'progression'|'blank';
};

/** Profile scheduling goes through the ordinary calendar transaction. The two
 * private rows and original raid must still match when SQLite admits the insert.
 * One organizer, slot and instant have one identity across both clients, even
 * if the confirmation reply was lost or the signing key was rotated. */
export async function profileInsert349(env:Env,a:GuildActor219,s:ProfileSource349,start:number,capacity:number|null){
  const slot=s.shared;
  const base=s.draftKey.slice(0,-1);
  const source=slot==='blank'?s.profile===s.draftKey&&s.saved===s.draft&&s.number===14:
    slot?['progression','farm','pickup'].indexOf(slot)===s.number-11&&s.number>=11&&s.profile==='raid-signup-template330:'+a.guild+':'+slot:
    s.number>=1&&s.number<=10&&s.profile===base+s.number;
  if(!validForeverInstall(env)||a.guild!==OLYMPUS_FOREVER_ID||!Number.isInteger(s.number)||!source||
    !/^raid-tools343:profile349:[a-zA-Z0-9_-]{43}:0$/.test(s.draftKey))
    throw Error('Open a current creation profile in Forever.');
  const bytes=new TextEncoder().encode(JSON.stringify(['raid-profile349',a.guild,a.id,a.birth,s.number,start]));
  const id=b64u(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).slice(0,22);
  const lead=signupLead332(String(s.lead)),composition=s.composition;
  const seats=composition?parseTargets333(composition,capacity).reduce((n,t)=>n+t.seats,0):0;
  const sourceFence=slot&&slot!=='blank'?
    'EXISTS(SELECT 1 FROM site_settings WHERE key=?14 AND value=?15)':
    "EXISTS(SELECT 1 FROM site_settings WHERE key=?14 AND updated_by=?9 AND value=?15 AND json_extract(value,'$.retain')>unixepoch())";
  const sql=` AND ${qualifiesSql('?9')} AND ?5-?20*60>unixepoch()
    AND EXISTS(SELECT 1 FROM characters WHERE discord_id=?9 AND status='member' AND verified_at IS NOT NULL)
    AND NOT EXISTS(SELECT 1 FROM raid_team_events316 WHERE event_id=?18)
    AND ${sourceFence}
    AND EXISTS(SELECT 1 FROM site_settings WHERE key=?16 AND updated_by=?9 AND value=?17 AND json_extract(value,'$.retain')>unixepoch()
      AND json_extract(value,'$.starts')=?5)
    AND EXISTS(SELECT 1 FROM community_events WHERE id=?18 AND revision=?19 AND created_by=?9
      AND op_id NOT LIKE 'team316:%' AND status='scheduled' AND retain_until>unixepoch())
    AND NOT EXISTS(SELECT 1 FROM community_events WHERE starts_at=?5 AND title=?3 COLLATE NOCASE
      AND status='scheduled' AND op_id NOT LIKE 'team316:%')`;
  return {id,sql,args:[s.profile,s.saved,s.draftKey,s.draft,s.anchor,s.revision,lead],
    async hash(base:string,policy:unknown,form:unknown){
      // The legacy calendar hash covers only its original fields. A replay
      // with a different snapshot must not look like a successful schedule.
      const data=new TextEncoder().encode(JSON.stringify([base,lead,composition,policy,form]));
      return b64u(new Uint8Array(await crypto.subtle.digest('SHA-256',data)));
    },
    rows(nonce:string){
      const rows=lead?deadlineRows332(env,id,nonce,lead):[];
      if(seats)rows.push(env.DB.prepare(`INSERT INTO community_event_changes(event_id,action,actor,at,fields)
        SELECT id,'updated',NULL,unixepoch(),json_array('compositionTargets333',?3,CAST(?4 AS INTEGER))
          FROM community_events WHERE id=?1 AND nonce=?2`).bind(id,nonce,composition,seats));
      return rows;
    }};
}
