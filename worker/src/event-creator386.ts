/** Calendar attribution is separate from eligibility for a seat or staff
 * controls. The Discord-only scheduler is a site account, never a guess
 * from a character or the leader of the team (17 December 2026). */
import {directoryOptOutsSql} from './community-discord-directory';
import {privacySubjectWritableSql} from './privacy-serving-authority';

export function creatorVisible386(alias:string){
  const id=alias+'.created_by';
  return `(EXISTS(SELECT 1 FROM site_users creator386 WHERE creator386.discord_id=${id}
      AND creator386.in_server=1 AND creator386.denied=0
      AND NOT EXISTS(SELECT 1 FROM (${directoryOptOutsSql()}) hidden386,json_each(hidden386.value) pref386
        WHERE pref386.key=creator386.discord_id AND pref386.value IN ('discord-only-optout-v1',creator386.account_incarnation)))
    AND NOT EXISTS(SELECT 1 FROM members banned386 WHERE banned386.discord_id=${id} AND banned386.banned=1)
    AND ${privacySubjectWritableSql(id)}
    AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs pending386
      WHERE pending386.subject_id=${id} AND pending386.state<>'complete'))`;
}
