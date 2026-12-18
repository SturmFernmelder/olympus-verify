import {OLYMPUS_FOREVER_ID} from './forever-discord';
import type {CalendarEvent219} from './guild-calendar219';
import type {fetchTransfer391} from './raid-transfer-source391';
import {stale343} from './raid-reference343';
import {safeDiscordText219} from './guild-utilities219';

type Transfer=Awaited<ReturnType<typeof fetchTransfer391>>;
type Entry=[string,string,string|null,string|null,string|null,number|null];
const order=['tank','healer','melee','ranged','tentative','bench','absent'];
const labels=new Map([...order,'yes','damage'].map(k=>[k,k[0].toUpperCase()+k.slice(1)]));
const label=(key:string)=>labels.get(key)??'Unknown';

// Never copy a provider's display name, account ID, note or mention. Names
// here are the local labels of accounts admitted by the current private read.
function localName(raw:string){
 const clean=String(raw??'').normalize('NFKC').replace(/\d{17,}/g,' ')
   .replace(/[^\p{L}\p{M}\p{N} '\-]/gu,' ').replace(/\s+/g,' ').trim();
 return safeDiscordText219(clean,60).replace(/[\uD800-\uDBFF]$/,'')||'Member';
}
function describe([choice,raw,status,role,preference,starts]:Entry,e:CalendarEvent219){
 const name=localName(raw),prefix=label(choice)+' · '+name+' · ';
 const base={name,role:order.indexOf(choice)};
 if(status===null)return {...base,priority:0,text:prefix+'Awaiting confirmation'};
 const reply=status==='no'?'absent':status==='tentative'?(preference==='bench'?'bench':'tentative'):
   role==='damage'&&(preference==='melee'||preference==='ranged')?preference:role??'yes';
 const moved=starts!==e.starts_at;
 const different=reply==='damage'? !['melee','ranged'].includes(choice):
   reply==='yes'? !['melee','ranged','tank','healer'].includes(choice):reply!==choice;
 const note=moved?' (previous time)':different?' (different)':'';
 return {...base,priority:moved||different?1:2,text:prefix+'Keep Olympus: '+(reply==='absent'?'No':label(reply))+note};
}

/** The pages only compare. Each navigation requests a new read. There is
 * never a page token containing participants or authority to import them. */
export function privateHandoff391(e:CalendarEvent219,external:Transfer,page:number,roster:string,unmatched:number){
 const entries=(JSON.parse(roster) as Entry[]).map(x=>describe(x,e)).sort((a,b)=>
   a.priority-b.priority||a.role-b.role||a.name.localeCompare(b.name)||a.text.localeCompare(b.text));
 const pages=Math.max(1,Math.ceil(entries.length/10));
 if(!Number.isSafeInteger(page)||page<1||page>pages)stale343();
 const pending=entries.filter(x=>x.priority===0).length;
 const review=entries.filter(x=>x.priority===1).length;
 const lines=[
   'Private handoff · '+page+'/'+pages+' · '+safeDiscordText219(e.title,80),
   'Raid-Helper only · '+unmatched+' of '+external.usable+' unique supported responses have no Olympus reply.',
   'Eligible · '+pending+' awaiting personal confirmation · '+(entries.length-pending)+' retained Olympus replies ('+review+' different or before a time change).',
   'Held · '+(external.usable-entries.length)+' private or without confirmed local eligibility ('+(unmatched-pending)+' Raid-Helper only) · '+
     external.queued+' queued · '+external.duplicateRows+' duplicate rows · '+(external.skipped-external.duplicateRows-external.queued)+' unsupported or incomplete.',
   'Check the original post for held replies. A role here is a preference. Only the player can confirm it.'
 ];
 if(external.ends!==null&&external.ends!==e.starts_at+60*e.duration_min)
   lines.push('The end times differ. Review both schedules before relying on availability.');
 lines.push(...entries.slice((page-1)*10,page*10).map(x=>x.text));
 const actions=[];
 if(page>1)actions.push({label:'Previous 10',value:'page:'+(page-1)});
 if(page<pages)actions.push({label:'Next 10',value:'page:'+(page+1)});
 actions.push({label:'Refresh comparison',value:'page:'+page});
 const links=[{label:'Original signup post',url:'https://discord.com/channels/'+OLYMPUS_FOREVER_ID+'/'+external.id+'/'+external.id}];
 return {lines,actions,links};
}
