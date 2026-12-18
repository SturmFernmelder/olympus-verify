// The key changes on account replacement or privacy generation change.
// updated_by owns the row for the existing settings eraser. No Discord IDs
// belong in the JSON, which is scanned for ambiguous references at erasure.
export const weeklyPrefix394='raid-tools343:weekly394:';
export const weeklySource394=`FROM site_settings w
  JOIN site_users u ON u.discord_id=w.updated_by
  LEFT JOIN privacy_subjects ps394 ON ps394.subject_id=u.discord_id
  WHERE w.key GLOB '${weeklyPrefix394}*'
    AND w.key='${weeklyPrefix394}'||u.account_incarnation||':'||coalesce(ps394.generation,'-')
    AND w.value->>'retain'>unixepoch() AND w.value->>'hours' IS NOT NULL`;
export const weeklyCopy394=`SELECT 'weeklyAvailability',json_object(
    'zone',w.value->>'zone','hours',replace(w.value->>'hours',' ',''),
    'sizes',json_extract(w.value,'$.sizes'),'updated',w.updated_at,'expiresAt',w.value->>'retain')
  ${weeklySource394} AND w.updated_by=?1`;
