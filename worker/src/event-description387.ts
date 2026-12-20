import {serverSlot397} from './raid-server-time394';
/** 17 December 2026: Discord's native listing credits the bot. Show the
 * calendar author separately, with only the event's public description.
 * Never pass an application, participant record or a signup note here. */
type Listing = {
  id:string; community:boolean; details:string; capacity:number|null;
  duration:number; creator:string; handle?:string; starts?:number;
};

// Scheduled events have no allowed_mentions control. Screen each line before
// adding our own Discord formatting. The trusted links below are the only URLs.
const fold=(s:string)=>s.normalize('NFKC').replace(/\p{Cf}/gu,'');
function safeLine(line:string,byline=false){
  const text=line.replace(/[\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069\u2028\u2029]/gu,' ')
    .replace(/[*\x60|~\\]/g,'').trim();
  const sensitive=/\b(?:password|passcode|bearer|credentials?|api[ _-]?key|secret|access[ _-]?token|verification code)\b|\btoken\s*[:=]|!verify\b|#\s+\d{4,}/iu;
  if(sensitive.test(fold(text)))return '';
  const unsafe=/[@<>]|#\d{4,}|\d{10}|[\w-]{28,}[\d_-]|[\p{L}\d-]+\.[\p{L}]{2,}|\b(?:https?|ftp|tel|discord|javascript|data|mailto):|:\/\//iu;
  if(byline)return unsafe.test(fold(text))?'':text;
  return text.replace(/\S+/gu,word=>unsafe.test(fold(word))?'…':word);
}

// Existing announcement bylines may include an inline-code username.
// Keep the literal quoting on dotted handles so Discord won't link them.
function author(s:string){
  if(s.length>100||/[\r\n]/.test(s))return '';
  const m=/^(?:(.+) \()?\x60([a-z0-9_.]{2,32})\x60(\)?)$/.exec(s);
  if(!m||!!m[1]!==!!m[3])return safeLine(s,true);
  const name=m[1]?safeLine(m[1],true):'';
  if(!safeLine(m[2].replace(/\./g,' '),true))return name;
  const code='\x60'+m[2]+'\x60';
  return name?name+' ('+code+')':code;
}

function activity(s:string,community:boolean){
  if(/^\p{Extended_Pictographic}/u.test(s))return s;
  const icon=/\btransmog(?:rification)?\b/i.test(s)?'🎭':
    /\b(?:pvp|duels?|battlegrounds?)\b/i.test(s)?'⚔️':
    /\b(?:simon says|mini[- ]?games?|trivia)\b/i.test(s)?'🎮':
    /\b(?:anacronos|dragons?|kill|boss)\b/i.test(s)?'🐉':
    /\b(?:hyjal|mountain)\b/i.test(s)?'🏔️':
    /\b(?:barrow|deeps)\b/i.test(s)?'🕯️':
    community?'✨':'⚔️';
  return icon+' '+s;
}

// The public calendar, native listing and announcements describe the same
// occurrence. Do not turn "10/20", "2–6" or "50%" into different instructions.
export const eventTitle388=(title:string)=>safeLine(title)||'Olympus gathering';
export function activityLines388(details:string,community:boolean,budget=700):string{
  const lines=details.split(/\r\n?|\n/).map(s=>safeLine(s).replace(/^[-•]\s+/, ''));
  const decorated=lines.map(line=>line?activity(line,community):'').join('\n').trim();
  // Drop decoration first. A long checklist must keep all of its instructions.
  return decorated.length<=budget?decorated:lines.join('\n').trim();
}

function render(p:Listing,footer:(calendar:string)=>string,budget=999){
  if(!/^[\w-]{22}$/.test(p.id)||p.details.length>500||!Number.isInteger(p.duration)||p.duration<15||p.duration>720||
     p.capacity!==null&&(!Number.isInteger(p.capacity)||p.capacity<1||p.capacity>100))throw Error('invalid_native_event');
  const hours=Math.floor(p.duration/60),minutes=p.duration%60;
  const time=[hours?hours+'h':'',minutes?minutes+'m':''].filter(Boolean).join(' ');
  const kind=p.community?'🎉 **Guild event**':'⚔️ **Raid**';
  const places=p.capacity?'  ·  👥 '+p.capacity+(p.capacity===1?' place':' places'):'';
  const name=author(p.creator)||(p.handle&&/^[a-z0-9_.]{2,32}$/.test(p.handle)?author('\x60'+p.handle+'\x60'):'');
  const heading=(name?'👤 **Created by** '+name+'\n':'')+kind+places+'  ·  ⏱️ '+time;
  const url='https://olympus.roachcouncil.com/#/community/calendar/'+p.id;
  const end=footer(url);
  // Discord localizes the native date above this copy. Keep the original
  // details and the exact custody footer even at its 1,000-character limit.
  const slot=p.starts===undefined?'':serverSlot397(p.starts,p.starts+60*p.duration);
  const room=budget-heading.length-end.length-4;
  const details=activityLines388(p.details,p.community,room-slot.length-2);
  const clock=details.length+slot.length+2<=room?slot:'';
  return [heading,clock,details,end].filter(Boolean).join('\n\n');
}

const interested='Interested in Discord does not reserve a seat.';
export function describe387(p:Listing & {mark:string}):string{
  if(!/^(?:[er]384_)?[\w-]{12}$/.test(p.mark))throw Error('invalid_native_mark');
  const action=p.community?'RSVP on Olympus.':'Sign up in /raid hub or on Olympus.';
  return render(p,url=>'📝 '+action+'\n'+interested+'\n'+url+'\nOlympus '+p.mark);
}

// An organizer editing a separately owned listing keeps its signup route.
// Never attach an Olympus ownership mark to another publisher's event.
export function externalDescription387(p:Listing & {signupUrl?:string},budget=999):string{
  if(p.signupUrl!==undefined&&!/^https:\/\/raid-helper\.(?:xyz|dev)\/(?:event|raid)\/[1-9]\d{16,19}\/?$/.test(p.signupUrl))
    throw Error('invalid_signup_url');
  const action=p.signupUrl?'Sign up on Raid-Helper.\n'+p.signupUrl+'\n📅 Olympus calendar':'Sign up on Olympus.';
  return render(p,url=>'📝 '+action+'\n'+url+'\n'+interested,budget);
}
