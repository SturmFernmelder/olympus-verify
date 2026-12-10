/** Event-specific descriptions for the six existing officer-recorded attendance outcomes. */
export const outcomes339=['present','late','left_early','absent','excused','unknown'] as const;
export type Outcome339=typeof outcomes339[number];
const defaults=['Present','Late','Left early','Absent','Excused','Unknown'];
const label=/^[\p{L}\p{N}][\p{L}\p{M}\p{N} '’\-]{0,23}$/u;
export function readAttendanceLabels339(raw:unknown):string[]|null {
 if(typeof raw!=='string'||raw.length>256)return null;
 let data:unknown;try{data=JSON.parse(raw);}catch{return null;}
 if(!Array.isArray(data)||data.length!==3||data[0]!=='attendanceTags339'||!Number.isSafeInteger(data[1])||data[1]<1||data[1]>253402300799)return null;
 const options:unknown=data[2];
 if(!Array.isArray(options)||options.length!==outcomes339.length||options.some(s=>typeof s!=='string'||s!==s.trim()||s!==s.normalize('NFC')||s.length>24||!label.test(s)))return null;
 if(new Set(options.map(s=>s.toLowerCase())).size!==options.length)return null;
 return options as string[];
}
export function attendanceLabels339(raw:string|null|undefined):string[]{
 if(raw==null)return [...defaults];
 const rows=readAttendanceLabels339(raw);
 if(!rows)throw Error('The saved attendance labels could not be confirmed.');
 return rows;
}
export function parseAttendanceLabels339(input:string,starts:number,current?:string|null):string {
 const custom=input.trim()?attendanceLabels339(current):[...defaults],used=new Set<string>();
 for(const line of input.split(/\r?\n/).filter(s=>s.trim())){
  const match=/^\s*(present|late|left_early|absent|excused|unknown)\s*=\s*(.+?)\s*$/.exec(line);
  if(!match||used.has(match[1]!))throw Error('Use one outcome=label per line. Each outcome can appear once.');
  used.add(match[1]!);
  custom[outcomes339.indexOf(match[1] as Outcome339)]=match[2]!.normalize('NFC');
 }
 const raw=JSON.stringify(['attendanceTags339',starts,custom]);
 if(!readAttendanceLabels339(raw))throw Error('Use distinct labels of 1–24 letters, numbers, spaces, apostrophes or hyphens.');
 return raw;
}
export function attendanceLabel339(raw:string|null|undefined,state:unknown,reason:unknown):string {
 const kind=state==='present'&&(reason==='late'||reason==='left_early')?reason:state;
 const index=outcomes339.indexOf(kind as Outcome339);
 if(index<0)throw Error('The attendance state could not be confirmed.');
 return attendanceLabels339(raw)[index]!;
}
export function labelSql339(eventAlias:'e'|'p'):string {
 return `(SELECT c.fields FROM community_event_changes c WHERE c.event_id=${eventAlias}.id AND c.action='updated' AND c.actor IS NOT NULL
 AND CASE WHEN json_valid(c.fields) THEN json_extract(c.fields,'$[0]') END='attendanceTags339'
 AND CASE WHEN json_valid(c.fields) THEN json_extract(c.fields,'$[1]') END=${eventAlias}.starts_at ORDER BY c.id DESC LIMIT 1)`;
}
