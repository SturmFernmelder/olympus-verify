/** A private copy includes scope and lifetime only, never the capability digest or proof. */
import type {Env} from './env';
import {weeklyPrefix394,titanPrefix400,titanPrefix404,titanEvidencePrefix409,titanLogPrefix410,titanArchivePrefix410,titanSourcePrefix411} from './raid-weekly-data394';
export const feedPrefix348='raid-tools343:feed348:';
export const raidFeedRows348=`SELECT 'raidFeeds',json_group_array(json_object(
 'scope',json_extract(value,'$.scope'),'mode',coalesce(json_extract(value,'$.mode'),'personal'),'status',json_extract(value,'$.state'),
 'changedAt',updated_at,'expiresAt',json_extract(value,'$.retain')))
 FROM site_settings WHERE updated_by=?1 AND key GLOB '${feedPrefix348}*' HAVING COUNT(*)>0`;

/** Replace the existing attribution scrub in place, without an extra statement
 * in the terminal privacy batch. The background sweeper clears anonymous rows. */
export function clearSettingsAttribution348(env:Env,id:string,subjectKey:string|null=null) {
  const privateRow=`(key GLOB '${feedPrefix348}*' OR key GLOB 'raid-tools343:prefs348:*' OR key GLOB 'raid-tools343:profile349:*' OR key GLOB 'raid-tools343:invite354:*' OR key GLOB 'raid-tools343:absence354:*' OR key GLOB 'raid-tools343:choice354:*' OR key GLOB 'raid-tools343:designer354:*' OR key GLOB 'raid-tools343:spec355:*'
    OR key GLOB 'raid-tools343:inbox356:*' OR key GLOB 'raid-tools343:bookmark356:*'
    OR key GLOB 'raid-tools343:boss357:*' OR key GLOB 'raid-tools343:legacy392:*'
    OR key GLOB '${titanEvidencePrefix409}*' OR key GLOB '${titanLogPrefix410}*' OR key GLOB '${titanArchivePrefix410}*' OR key GLOB '${titanSourcePrefix411}*'
    OR key GLOB 'raid-tools343:division394:*' OR key GLOB '${weeklyPrefix394}*' OR key GLOB '${titanPrefix400}*' OR key GLOB '${titanPrefix404}*')`;
  return env.DB.prepare(`UPDATE site_settings SET updated_by=NULL,
    key=CASE WHEN ${privateRow} THEN 'raid-tools343:cleared348:'||lower(hex(randomblob(16))) ELSE key END,
    value=CASE WHEN ${privateRow} THEN '{"retain":0}' ELSE value END
    WHERE updated_by=?1 OR (key GLOB 'raid-tools343:legacy392:*' AND substr(key,-44)=':'||?2)`).bind(id,subjectKey);
}
