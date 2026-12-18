import {OLYMPUS_FOREVER_ID} from './forever-discord';
import type {CalendarEvent219} from './guild-calendar219';
import type {fetchTransfer391} from './raid-transfer-source391';
import {stale343,type reference343} from './raid-reference343';
import {safeDiscordText219} from './guild-utilities219';

type Transfer=Awaited<ReturnType<typeof fetchTransfer391>>;
type Entry=[string,string,string|null,string|null,string|null,number|null,string?,string?,string?,number?];
type Plan={origin:string;position:number;entered:number;plan:string;version:string};
type Review={ref:Awaited<ReturnType<typeof reference343>>;action:string;missing:string;reserved:number;releaseOnly:boolean;
 update:(subject:string,version:string,plan:string)=>Promise<string>};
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

// Only return opaque actor-bound actions. Every selection re-reads the
// authorized original, membership, visibility and local signup.
export async function privateHandoff391(e:CalendarEvent219,external:Transfer,page:number,roster:string,unmatched:number,r:Review){
 const earlier=JSON.parse(r.missing) as Entry[];
 const entries=(JSON.parse(roster) as Entry[]).concat(earlier).map(x=>{
   const row=describe(x,e),plan:Plan|null=x[6]?JSON.parse(x[6]):null;
   const decision=x[8],subject=x[7]??'';
   // Missing replies retain order and disposition, never old names.
   if(x[9]===2&&plan)return {...row,priority:4,subject,plan,key:plan.version+'p',name:'',
     manage:!decision,text:'Private reservation · identity unavailable'};
   if(x[9]&&plan)return {...row,priority:3,subject,plan,key:plan.version+'x',
     manage:!decision&&['reserved','standby'].includes(plan.plan),
     text:'#'+plan.position+' · Earlier '+label(plan.origin)+' · Missing from current list · '+(decision||plan.plan)};
   const key=plan&&subject?plan.version+String(row.priority)+String(row.role):'';
   const manage=!!key&&!decision&&x[2]!=='no'&&(
     plan?.plan==='reserved'||plan?.plan==='standby'||
     !r.releaseOnly&&external.ends===e.starts_at+60*e.duration_min&&row.priority===0&&x[0]!=='absent');
   let text=row.text;
   if(plan){
     const state=decision?'Olympus '+decision:x[2]==='no'?'Withdrawn':
       plan.plan==='reserved'?'Place held · '+plan.version.slice(0,8):plan.plan==='standby'?'Standby':plan.plan==='released'?'Hold released':'';
     text='#'+plan.position+' · '+text+(x[0]!==plan.origin?' · originally '+label(plan.origin):'')+(state?' · '+state:'');
   }
   return {...row,subject,plan,manage,key,text};
 }).sort((a,b)=>(a.plan?.position??501)-(b.plan?.position??501)||a.priority-b.priority||
   a.role-b.role||a.name.localeCompare(b.name)||a.text.localeCompare(b.text));
 const live=entries.length-earlier.length,pages=Math.max(1,Math.ceil(entries.length/10));
 if(!Number.isSafeInteger(page)||page<1||page>pages)stale343();
 const pending=entries.filter(x=>x.priority===0).length;
 const review=entries.filter(x=>x.priority===1).length;
 const links=[{label:'Original signup post',url:'https://discord.com/channels/'+OLYMPUS_FOREVER_ID+'/'+external.id+'/'+external.id}];
 if(r.action){
   const op=r.action[0]!,selected=entries.filter(x=>x.manage&&x.key===r.action.slice(11).split(':')[0]);
   if(selected.length!==1)stale343();
   const item=selected[0]!,p=item.plan!;
   await r.ref.assert(op,item.key);
   const actions=[{label:'Back to comparison',value:'page:'+(Math.floor(entries.indexOf(item)/10)+1)}];
   const lines=item.priority===4?[item.text]:[item.text,'First recorded signup · '+new Date(p.entered*1000).toISOString().slice(0,16).replace('T',' ')+' UTC'];
   const options=[
     {code:'h',plan:'reserved',label:'Reserve one place',enabled:item.role<4&&item.priority===0&&p.plan!=='reserved'},
     {code:'j',plan:'standby',label:'Keep on standby',enabled:item.priority===0&&item.role!==6&&p.plan!=='standby'},
     {code:'k',plan:'released',label:'Release planning hold',enabled:p.plan==='reserved'||p.plan==='standby'}
   ].filter(x=>x.enabled&&(x.code==='k'||!r.releaseOnly&&external.ends===e.starts_at+60*e.duration_min));
   if(op==='m'){
     lines.push(r.releaseOnly?'Signups are closed. You can release an existing hold until the raid starts.':
       'Reserve counts against capacity until you release it, the player says No or a seat decision replaces it. Standby frees any held place. Only the player can RSVP.');
     for(const x of options)actions.push({label:x.label+(item.priority===4?'': ' · #'+p.position),value:await r.ref.token(x.code,item.key)});
   }else{
     const next=options.find(x=>x.code===op);
     if(!next)stale343();
     const code=await r.update(item.subject,p.version,next.plan);
     lines.push('Saved · '+next.label+'. No signup or original post changed.');
     if(next.plan==='reserved')lines.push('Hold reference · '+code+' · Keep this reference if the raid time changes.');
   }
   return {lines,actions,links};
 }
 const lines=[
   'Private handoff · '+page+'/'+pages+' · '+safeDiscordText219(e.title,80),
   'Raid-Helper only · '+unmatched+' of '+external.usable+' unique supported responses have no Olympus reply.',
   'Eligible · '+pending+' awaiting personal confirmation · '+(live-pending)+' retained Olympus replies ('+review+' different or before a time change).',
   'Held · '+(external.usable-live)+' private or without confirmed local eligibility ('+(unmatched-pending)+' Raid-Helper only) · '+
     external.queued+' queued · '+external.duplicateRows+' duplicate rows · '+(external.skipped-external.duplicateRows-external.queued)+' unsupported or incomplete.',
   'Original order · '+r.reserved+' reserved places · '+earlier.length+' earlier replies unavailable for comparison. Only the player can confirm a preference.'
 ];
 if(r.releaseOnly)lines.push('Signups are closed. Only existing holds can be released.');
 if(external.ends!==null&&external.ends!==e.starts_at+60*e.duration_min)
   lines.push('The end times differ. Review both schedules before relying on availability.');
 lines.push(...entries.slice((page-1)*10,page*10).map(x=>x.text));
 const actions=[];
 if(page>1)actions.push({label:'Previous 10',value:'page:'+(page-1)});
 if(page<pages)actions.push({label:'Next 10',value:'page:'+(page+1)});
 actions.push({label:'Refresh comparison',value:'page:'+page});
 let hidden=0;
 for(const x of entries.slice((page-1)*10,page*10))if(x.manage)
   actions.push({label:x.priority===4?'Review private hold '+(++hidden):'Plan #'+x.plan!.position+' · '+(x.priority===3?'Earlier hold':x.name),value:await r.ref.token('m',x.key)});
 return {lines,actions,links};
}
