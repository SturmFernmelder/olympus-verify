/** Discord's local clock. Public timestamps and choices are UTC Unix seconds. */
type SearchRow = { zone:string; names:string[] };
let index:SearchRow[] | undefined;

// ICU can list a city under its older IANA name. Let both spellings and common
// regional terms find the same selectable zone. Never interpret abbreviations
// as offsets: members still choose the city before entering a time.
const aliases = [
  ['UTC','GMT','Etc/UTC','Etc/GMT','Coordinated Universal Time'],
  ['America/Chicago','US/Central','Central Time','CST','CDT','Dallas','Houston'],
  ['America/New_York','US/Eastern','Eastern Time','EST','EDT','Boston','Miami'],
  ['America/Denver','US/Mountain','Mountain Time','MST','MDT'],
  ['America/Phoenix','US/Arizona','Arizona'],
  ['America/Los_Angeles','US/Pacific','Pacific Time','PST','PDT','Seattle','San Francisco'],
  ['America/Anchorage','US/Alaska','Alaska Time'],
  ['Pacific/Honolulu','US/Hawaii','Hawaii Time'],
  ['America/Toronto','Canada/Eastern','Montreal'],
  ['America/Vancouver','Canada/Pacific'],
  ['America/Winnipeg','Canada/Central'],
  ['America/Edmonton','Canada/Mountain'],
  ['America/Godthab','America/Nuuk'],
  ['America/Coral_Harbour','America/Atikokan'],
  ['Africa/Asmera','Africa/Asmara'],
  ['Asia/Calcutta','Asia/Kolkata','India','Delhi','Mumbai'],
  ['Asia/Katmandu','Asia/Kathmandu','Nepal'],
  ['Asia/Saigon','Asia/Ho_Chi_Minh','Vietnam'],
  ['Asia/Rangoon','Asia/Yangon','Myanmar'],
  ['Atlantic/Faeroe','Atlantic/Faroe'],
  ['Europe/Kiev','Europe/Kyiv','Ukraine'],
  ['Europe/London','United Kingdom','UK','British Summer Time'],
  ['Pacific/Truk','Pacific/Chuuk'],
  ['Pacific/Ponape','Pacific/Pohnpei'],
  ['Pacific/Enderbury','Pacific/Kanton'],
];
function normalized(name:string):string {
  return name.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[\s_/]+/g,' ').trim();
}
function catalog():SearchRow[] {
  if (index) return index;
  // Workerd supplies the primary zone IDs, excluding UTC and fixed-offset Etc
  // zones. The sign of an IANA Etc/GMT offset is the reverse of its UTC offset.
  const primary = new Set<string>(Intl.supportedValuesOf('timeZone'));
  primary.delete('UTC');
  const otherNames = new Map<string,string[]>();
  for (const row of aliases) {
    const key = row.find(name => name==='UTC'||primary.has(name));
    if (key) otherNames.set(key,row);
  }
  for (let hours=-12;hours<=14;hours++) {
    if (!hours) continue;
    const key = 'Etc/GMT'+(hours<0?'+':'-')+Math.abs(hours);
    primary.add(key);
    otherNames.set(key,['UTC'+(hours<0?'':'+')+hours]);
  }
  index = ['UTC',...[...primary].sort()].map(zone => ({
    zone, names:[zone,...(otherNames.get(zone)??[])].map(normalized)
  }));
  return index;
}
export function zoneList380():string[] {
  return catalog().map(row => row.zone);
}
export function findZones380(query:string):string[] {
  if (typeof query!=='string'||query.length>100) return [];
  if (!query.trim()) return zoneList380();
  const q = normalized(query);
  if (!q) return [];
  // Also support exact IANA links such as America/Argentina/Buenos_Aires.
  let resolved:string|undefined;
  if (query.includes('/')) {
    try { resolved = clock(query.trim().replaceAll(' ','_')).resolvedOptions().timeZone; }
    catch { /* A partial city name is normal while searching. */ }
  }
  const exact:string[] = [], partial:string[] = [];
  for (const {zone,names} of catalog()) {
    if (zone===resolved||names.includes(q)) exact.push(zone);
    else if (names.some(name => name.includes(q))) partial.push(zone);
  }
  return [...exact,...partial];
}

function clock(zone:string):Intl.DateTimeFormat {
  if (typeof zone!=='string'||!/^[a-zA-Z][a-zA-Z0-9+_\/-]{0,63}$/.test(zone)) throw Error('invalid_zone');
  return new Intl.DateTimeFormat('en-US',{
    timeZone:zone, calendar:'gregory', numberingSystem:'latn', hourCycle:'h23',
    year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit'
  });
}
/** Project a Unix second onto the selected wall clock as if its fields were UTC.
 * No parsing of locale-specific strings or use of the host's local time zone. */
function displayed(format:Intl.DateTimeFormat,at:number):number {
  const p = Object.fromEntries(format.formatToParts(at*1000).map(part => [part.type,part.value]));
  const d = new Date(0);
  d.setUTCFullYear(+p.year,+p.month-1,+p.day);
  d.setUTCHours(+p.hour,+p.minute,+p.second);
  return d.getTime()/1000;
}
export function localLabel380(at:number,zone:string):string {
  if (!Number.isSafeInteger(at)) throw Error('invalid_time');
  return new Date(displayed(clock(zone),at)*1000).toISOString().slice(0,16).replace('T',' ');
}
function parseWall(input:string):number {
  const match = typeof input==='string' && input.length<=40 &&
    /^(\d{4}-\d{2}-\d{2})[ T](\d{1,2}):([0-5]\d)(?: ?([ap]m))?$/i.exec(input.trim());
  if (!match||match[1].startsWith('0000')) throw Error('invalid_local_time');
  const [,date,h,minute,period] = match;
  let hour = +h;
  if (period) {
    if (hour<1||hour>12) throw Error('invalid_local_time');
    hour = hour%12+(period.toLowerCase()==='pm'?12:0);
  } else if (h.length!==2||hour>23) throw Error('invalid_local_time');
  const iso = date+'T'+String(hour).padStart(2,'0')+':'+minute;
  const ms = Date.parse(iso+':00Z');
  if (!Number.isFinite(ms)||new Date(ms).toISOString().slice(0,16)!==iso) throw Error('invalid_local_time');
  return ms/1000;
}
export function localChoices380(input:string,zone:string):number[] {
  const wall = parseWall(input);
  const format = clock(zone);
  // Bracket the possible instants on both sides of any nearby transition.
  // Validate each distinct offset by round trip, even for a 30-minute change.
  // A gap has no solutions. A repeated hour has two, in chronological order.
  const side = 36*3600;
  const offsets = new Set([wall-side,wall,wall+side].map(at => displayed(format,at)-at));
  return [...offsets].map(offset => wall-offset).filter(at => displayed(format,at)===wall).sort((a,b) => a-b);
}
