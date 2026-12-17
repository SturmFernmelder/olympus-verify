/** A null name contributes only to the public signup count for that role.
 * Never render a private attendee's class, seat status or assigned group. */
export type PublicSeat382 = {
  name:string|null; role:string|null; cls:string|null; party:number|null;
  globalName?:string|null; username?:string|null;
  state:'available'|'confirmed'|'offered'|'tentative'|'waitlist';
};
export type RosterField382 = {name:string; value:string; inline:boolean};
// Discord can attach an integer scan version to the embed itself after a
// write. Never ignore this key inside a field, footer, author or thumbnail.
export function raidEmbedKeys383(embed:Record<string,unknown>,allowed:readonly string[]):boolean {
  return Object.keys(embed).every(key=>allowed.includes(key)||
    ((key==='id'||key==='content_scan_version')&&Number.isSafeInteger(embed[key])&&(embed[key] as number)>=0));
}
type Icons = Readonly<Record<string,string>>;
const classes = new Map<string,[string,string]>([
  ['druid',['🐾','Druid']], ['hunter',['🐺','Hunt']], ['mage',['❄️','Mage']],
  ['paladin',['🔨','Pal']], ['priest',['✨','Priest']], ['rogue',['🥷','Rogue']],
  ['shaman',['⚡','Sham']], ['warlock',['🟣','Lock']], ['warrior',['🪓','War']]
]);
const custom = /^<a?:[a-zA-Z0-9_]{2,32}:[1-9]\d{16,19}>$/;
const roles = ['tank','healer','melee','ranged','damage'];
const columns = ['🛡️ Tank','💚 Healer','🗡️ Melee','🏹 Ranged','⚔️ Flexible / Damage','◌ Other / Undecided'];
const marks = new Map<PublicSeat382['state'],string>([
  ['confirmed','✓'], ['offered','◇'], ['available','○'], ['tentative','?'], ['waitlist','◷']
]);
const legend = '✓ Confirmed  ·  ◇ Offered  ·  ○ Available  ·  ? Tentative  ·  ◷ Waitlist';
const oldOptIn = '/raid hub → choose this date → Show me on card';
const visibility = '/raid hub → choose this date → Hide me from card';
const perColumn = 16;
const maxRows = 24*perColumn;
const limit = (n:number)=>Number.isFinite(n)?Math.max(0,Math.min(6000,Math.floor(n))):0;
const size = (fields:RosterField382[])=>fields.reduce((n,f)=>n+f.name.length+f.value.length,0);

function publicName(name:unknown):string {
  // Game names can be multilingual. Remove Discord syntax, control marks
  // and spoofed separators. Treat identifiers and links as private input.
  if(typeof name!=='string'||name.length>128||/[@<>/:#]|\d{17}|\.[\p{L}\p{N}]{2,}/u.test(name))return '';
  const clean=name.replace(/[^\p{L}\p{M}\p{N}’' -]/gu,' ').replace(/ +/g,' ').trim();
  return /^[\p{L}\p{N}]/u.test(clean)?clean:'';
}
function cardName(row:PublicSeat382):string {
  // A null name is a deliberate privacy boundary. Try only this same
  // account's Discord display names, never a signup note or inferred alt.
  if(row.name==null)return '';
  for(const value of [row.name,row.globalName,row.username]){
    if(typeof value!=='string'||value.length>128)continue;
    const safe=publicName(value.replace(/<[\p{L}\p{M}][\p{L}\p{M}\p{N}’' -]{0,40}>/gu,' '));
    if(safe)return safe;
  }
  // Discord handles can contain periods and underscores. Replace these
  // separators only on validated handles, never on URLs or nickname text.
  if(row.username&&/^[a-z0-9_.]{2,32}$/.test(row.username))
    return publicName(row.username.replace(/[._]/g,' '));
  return '';
}
function clipped(name:string,width:number){
  if(name.length<=width)return name;
  return name.slice(0,width-1).replace(/[\uD800-\uDBFF]$/,'').trimEnd()+'…';
}
function overview(total:number,hidden:number,shown:number,legacy=false):RosterField382 {
  const remaining=total-hidden-shown;
  const extra=[hidden?hidden+' private':'',remaining?remaining+' more in View roster':''].filter(Boolean).join(' · ');
  const value=total?[shown?legend:'',extra,legacy?(hidden?oldOptIn:''):visibility].filter(Boolean).join('\n'):
    'Choose a signup option below. Seat offers are separate.';
  return {name:'Signups · '+total,value,inline:false};
}

function columnFields(lines:string[][],privateCounts:number[]){
  const result:RosterField382[]=[];
  for(const [role,list] of lines.entries()){
    const hidden=privateCounts[role],count=list.length+hidden;
    if(hidden)list.push(hidden+' private');
    for(let i=0;i<list.length;){
      const name=columns[role]+' · '+(i?'continued':count);
      let value='';
      for(let n=0;n<perColumn&&i<list.length;n++){
        if(n&&value.length+1+list[i].length>1024)break;
        value+=(n?'\n':'')+list[i++];
      }
      result.push({name,value,inline:true});
    }
  }
  return result;
}

type Person={role:number;name:string;mark:string;party:string;icon:string;custom:string;label:string};
export function rosterFields382(rows:PublicSeat382[],budget:number,icons:Icons={}):RosterField382[] {
  const cap=limit(budget);
  if(!cap)return [];
  const groups=columns.map(():Person[]=>[]);
  const privateCounts=columns.map(()=>0);
  let hidden=0;
  for(const row of rows){
    // Bench and tentative are RSVP preferences, never a damage assignment.
    const index=roles.indexOf(row.role==='flexible'||row.role==='flex'?'damage':row.role??'');
    const role=index<0?columns.length-1:index;
    const name=cardName(row);
    const mark=name&&marks.get(row.state);
    if(!mark){hidden++;privateCounts[role]++;continue;}
    if(groups[role].length>=maxRows)continue;
    const cls=row.cls?.toLowerCase()??'';
    const [icon,label]=classes.get(cls)??['',''];
    const preferred=icon&&Object.hasOwn(icons,cls)?icons[cls]:'';
    const party=row.state==='confirmed'&&row.party!==null&&Number.isInteger(row.party)&&row.party>=1&&row.party<=20?
      ' · G'+row.party:'';
    groups[role].push({role,name,mark,party,icon,label,custom:typeof preferred==='string'&&custom.test(preferred)?preferred:icon});
  }
  // Round robin preserves source order within roles while keeping a packed
  // column from hiding every other role when the card has to overflow.
  const people:Person[]=[];
  for(let i=0;people.length<maxRows&&groups.some(g=>g.length>i);i++){
    for(const group of groups)if(group[i]&&people.length<maxRows)people.push(group[i]);
  }
  function fit(count:number,width:number,customIcons:boolean){
    const lines=columns.map(():string[]=>[]);
    for(const p of people.slice(0,count)){
      const icon=customIcons?p.custom:p.icon;
      lines[p.role].push(p.mark+' '+(icon?icon+' ':'')+clipped(p.name,width)+(icon?' · '+p.label:'')+p.party);
    }
    const fields=[overview(rows.length,hidden,count),...columnFields(lines,privateCounts)];
    return fields.length<=25&&size(fields)<=cap?fields:null;
  }
  // Prefer names over optional emoji. Try compact rows before withholding
  // any names, then account for every omitted signup in the overview.
  for(const [width,rich] of [[64,true],[64,false],[32,false],[20,false]] as const){
    const all=fit(people.length,width,rich);
    if(all)return all;
  }
  let low=0,high=people.length,best=fit(0,20,false)??[];
  while(low+1<high){
    const mid=(low+high)>>1;
    const fields=fit(mid,20,false);
    if(fields){best=fields;low=mid;}else high=mid;
  }
  return best;
}

const classByIcon=new Map(classes.values());
const classNames=new Set(classByIcon.values());
const knownMarks=new Set(marks.values());
function validLine(line:string){
  const m=/^(\S+) (.+?)(?: · G([1-9]|1\d|20))?$/u.exec(line);
  if(!m||!knownMarks.has(m[1])||m[3]&&m[1]!=='✓')return false;
  const prefix=m[2].split(' ',1)[0],parts=m[2].split(' · ');
  const cls=classByIcon.get(prefix),hasIcon=!!cls||custom.test(prefix);
  if(parts.length!==(hasIcon?2:1)||hasIcon&&!(cls?cls===parts[1]:classNames.has(parts[1])))return false;
  const label=hasIcon?parts[0].slice(prefix.length+1):parts[0];
  const name=label.endsWith('…')?label.slice(0,-1):label;
  return !!name&&label.length<=64&&name===publicName(name);
}

/** Normalize Discord's derived field IDs and omitted false only. This validates
 * syntax and counts. The caller must verify the prior signed digest as well,
 * because an edited name can still be grammatically valid. */
export function readRosterFields382(raw:unknown,budget=6000):RosterField382[]|null {
  if(!Array.isArray(raw)||!raw.length||raw.length>25)return null;
  const lines=columns.map(():string[]=>[]);
  const privateCounts=columns.map(()=>0);
  let shown=0;
  for(const [i,f] of raw.entries()){
    if(!f||typeof f!=='object'||Array.isArray(f)||Object.keys(f).some(k=>!['name','value','inline','id'].includes(k))||
      f.id!==undefined&&(!Number.isSafeInteger(f.id)||f.id<0)||
      typeof f.name!=='string'||!f.name.length||f.name.length>256||
      typeof f.value!=='string'||!f.value.length||f.value.length>1024||
      !(i?f.inline===true:f.inline===false||f.inline===undefined))return null;
    if(!i)continue;
    const role=columns.findIndex(c=>f.name.startsWith(c+' · '));
    const group=f.value.split('\n');
    if(role<0||group.length>perColumn||privateCounts[role])return null;
    const count=/^([1-9]\d{0,9}) private$/.exec(group[group.length-1]);
    if(count){privateCounts[role]=Number(count[1]);group.pop();}
    if(!group.every(validLine))return null;
    lines[role].push(...group);
    shown+=group.length;
  }
  const total=Number(/^Signups · (\d{1,10})$/.exec(raw[0].name)?.[1]);
  const hidden=privateCounts.reduce((n,v)=>n+v,0);
  if(!Number.isSafeInteger(total)||total>0xffffffff||hidden+shown>total)return null;
  const fields=[overview(total,hidden,shown),...columnFields(lines,privateCounts)];
  // Reconstruct only the two exact formats. The caller still verifies the
  // previously signed digest before touching a pre-.384 Discord message.
  if(fields[0].value!==raw[0].value)fields[0]=overview(total,hidden,shown,true);
  if(fields.length!==raw.length||size(fields)>limit(budget)||
    fields.some((f,i)=>f.name!==raw[i].name||f.value!==raw[i].value))return null;
  return fields;
}
