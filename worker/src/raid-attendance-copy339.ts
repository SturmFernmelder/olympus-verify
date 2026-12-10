import {labelSql339,outcomes339,readAttendanceLabels339,type Outcome339} from './raid-attendance-label-data339';

export type OwnAttendanceLabels339={startsAt:number;outcomes:Record<Outcome339,string>};

/** Only call for the authenticated author's event-change row. */
export function ownAttendanceLabels339(raw:string):OwnAttendanceLabels339|null {
  const labels=readAttendanceLabels339(raw);
  if(!labels)return null;
  return {startsAt:JSON.parse(raw)[1],outcomes:Object.fromEntries(outcomes339.map((key,i)=>[key,labels[i]!])) as Record<Outcome339,string>};
}

/** A record from before a reschedule cannot acquire the new occurrence's labels.
 * A missing or expired occurrence still exports canonical attendance under its usual rules. */
export const ownRecordedConfig339=`CASE WHEN e.starts_at<=a.recorded_at AND e.starts_at<=unixepoch() AND e.retain_until>unixepoch()
  THEN ${labelSql339('e')} END`;
