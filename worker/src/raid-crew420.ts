/** .420 · private, per-date leadership and invitation controls.
 * The original Discord signature, caller, account and expiry travel with
 * every action. The website and bot use the same permission checks, version
 * fences, recipient previews and delivery receipts. No bot session storage.
 */
import type { Env } from './env';
import type { Interaction } from './discord';
import type { GuildActor219 } from './guild-command-authority219';
import type { HubAnswer222, HubRow222 } from './raid-hub222';
import { now } from './db';
import { OLYMPUS_FOREVER_ID } from './forever-discord';
import { readCalendar219, type CalendarEvent219 } from './guild-calendar219';
import { plainDiscordLabel280, safeDiscordText219 } from './guild-utilities219';
import { capturePrivateComponent280 } from './private-component280';
import { sign } from './site-core';
import { discordDate397, serverSlot397 } from './raid-server-time394';
import { palette357, raidIcon357, raidTheme357 } from './raid-theme357';
import { canManageTeam420, manageAssistants373 } from './raid-assistants373';
import { pastInvites420, pastInvitesEnabled420 } from './raid-past-invites420';
import { publicRaid417 } from './raid-forum342';
import { PlannerInput340 } from './raid-web-presets340';

type Context={env:Env;a:GuildActor219;e:CalendarEvent219};
type Person={id:string;name:string};
type Source={id:string;title:string;startsAt:string;attendees:number;signups:number};
type Candidate=Person & {attended:boolean};
type Pick={action:string;until:number;packed:string;raw:string;values:string[]};
type Part=HubRow222['components'][number];
const controls=/^r222:(\d{17,20}):(\d{10}):U([A-Za-z]):([\w-]{22}):([0-9a-z]{1,14}):([\w-]{22})$/;
export const isCrew420=(i:Interaction)=>i.type===3&&controls.test(i.data?.custom_id??'');
const row=(...components:Part[]):HubRow222=>({type:1,components});
const button=(label:string,custom_id:string,style=2)=>({type:2 as const,label,custom_id,style});
const clean=(s:string,max=72)=>plainDiscordLabel280(safeDiscordText219(s,300),max);
const expired=()=>new PlannerInput340('This choice changed or expired. Reopen the date in /raid hub and check Organizer tools.');
const choices=(p:Pick,size:number,limit:number)=>{
  if(!p.values.length||p.values.length>limit||new Set(p.values).size!==p.values.length)throw expired();
  let mask=0;
  for(const raw of p.values){
    if(!/^(?:0|[1-9]\d?)$/.test(raw)||Number(raw)>=size)throw expired();
    mask|=1<<Number(raw);
  }
  return mask;
};
const pageItems=<T>(all:T[],page:number,size:number)=>{
  if(!Number.isSafeInteger(page)||page<0||page>0&&page*size>=all.length)throw expired();
  return all.slice(page*size,(page+1)*size);
};
const selected=<T>(page:T[],mask:number,max:number)=>{
  const rows=page.filter((_,n)=>mask&(1<<n));
  if(!rows.length||rows.length>max||mask>=2**page.length)throw expired();
  return rows;
};

// Keep user IDs intact (never coerce a 64-bit snowflake to a JS number).
const snow=(v:string)=>{
  if(!/^[1-9]\d{16,19}$/.test(v))throw expired();
  return v;
};
const unpackSnow=(raw:string)=>snow([...raw].reduce((n,d)=>n*36n+BigInt(parseInt(d,36)),0n).toString());
const pack=(n:number,width:number)=>{
  const s=n.toString(36);
  if(!Number.isSafeInteger(n)||n<0||s.length>width)throw expired();
  return s.padStart(width,'0');
};

async function control({env,a,e}:Context,action:string,packed='0',scope:unknown=null,until=a.deadline){
  const prefix=['r222',a.id,until,'U'+action,e.id,packed].join(':');
  const proof=JSON.stringify([a.guild,a.birth,a.version,a.generation,a.verification,e.revision,prefix,scope]);
  const id=prefix+':'+(await sign(env.COOKIE_SECRET,'raid-crew420',proof)).slice(0,22);
  if(id.length>100||until<=now()||until>a.deadline)throw expired();
  return id;
}
async function verify(c:Context,p:Pick,scope:unknown=null){
  const id=await control(c,p.action,p.packed,scope,p.until);
  let diff=id.length^p.raw.length;
  for(let k=0;k<id.length;k++)diff|=id.charCodeAt(k)^p.raw.charCodeAt(k);
  if(diff)throw expired();
}
const back=({a,e}:Context)=>button('Organizer tools',['r222',a.id,a.deadline,'manage',e.id,e.revision,1].join(':'));
function screen(c:Context,title:string,body:string,components:HubRow222[]):HubAnswer222{
  const e=c.e;
  return {embeds:[{title,...raidTheme357(raidIcon357(e.title)),color:palette357.gold,
    description:'**'+clean(e.title,100)+'**\n'+discordDate397(e.starts_at,'f')+'\n\n'+body,
    footer:{text:'Private · Olympus Forever'}}],components};
}

export async function crewButtons420(env:Env,a:GuildActor219,e:CalendarEvent219){
  const buttons:Part[]=[];
  if(!e.guild_raid||a.guild!==OLYMPUS_FOREVER_ID||e.status!=='scheduled'||e.starts_at<=now())return buttons;
  if(await canManageTeam420(env,a,e))buttons.push(button('Leader & assistants',await control({env,a,e},'T'),1));
  if(pastInvitesEnabled420(env)&&!e.publication_closed&&publicRaid417(e.title)&&e.signup_cutoff>now())
    buttons.push(button('Invite past raiders',await control({env,a,e},'I'),1));
  return buttons;
}

type Team=NonNullable<Awaited<ReturnType<typeof manageAssistants373>>>;
const teamState=(t:Team)=>[t.version,t.creator,t.leader,t.assistants,t.anchor];
const carry=(t:Team,e:CalendarEvent219)=>t.anchor===e.id?
  'New appointments here apply to this date only. Only assistants marked ↻ carry over to the next repeat. Removing or replacing them ends that carryover.':
  'Only this date changes.';
async function team(c:Context,p:Pick){
  const {env,a,e}=c;
  const get=async(operation:string,target?:string,version?:number)=>{
    const result:Team|null=await manageAssistants373(env,a,e,{operation,target,version});
    if(!result)throw new PlannerInput340('Check your access and choose an eligible player. Only the organizer can change the raid leader.');
    return result;
  };
  const current=await get('list');
  const state=teamState(current);
  await verify(c,p,p.action==='T'?null:state);
  const returnToTeam=button('Back to leadership',await control(c,'T'));
  const display=async(t:Team,note='')=>{
    const scope=teamState(t),rows:HubRow222[]=[];
    const pick=async(act:string,placeholder:string)=>row({type:5,placeholder,min_values:1,max_values:1,
      custom_id:await control(c,act,'0',scope)});
    if(t.canSetLeader)rows.push(await pick('L','Choose a verified raid leader'));
    if(t.assistants.length<t.maxAssistants)rows.push(await pick('A','Add an assistant'));
    if(t.assistants.length)rows.push(row({type:3,min_values:1,max_values:1,placeholder:'Remove an assistant',
      custom_id:await control(c,'R','0',scope),options:t.assistants.map((r,n)=>({label:plainDiscordLabel280(r.name)||'Assistant',value:String(n)}))}));
    rows.push(row(...(t.canSetLeader&&t.leader?[button('Lead this raid myself',await control(c,'O','0',scope))]:[]),back(c)));
    return screen(c,'Leader & assistants',note+
      '**Organizer** · '+clean(t.creator.name)+'\n**Raid leader** · '+clean((t.leader??t.creator).name)+
      '\n**Assistants ('+t.assistants.length+'/'+t.maxAssistants+')** · '+(t.assistants.map(r=>clean(r.name)+(t.anchor===e.id&&!r.dateOnly?' ↻':'')).join(', ')||'None')+
      '\n\nThe organizer, leader and assistants can edit this date. The organizer and leader can manage assistants. '+carry(t,e),rows);
  };
  if(p.action==='T')return display(current);
  const lead=['O','L','l'].includes(p.action),remove=['R','r'].includes(p.action);
  if(lead&&!current.canSetLeader)throw expired();
  const confirm=['l','g','r'].includes(p.action);
  let target:string;
  if(confirm)target=p.packed==='0'&&lead?'':unpackSnow(p.packed);
  else if(remove)target=selected(current.assistants,choices(p,current.assistants.length,1),1)[0].id;
  else if(p.action==='O')target='';
  else if(p.values.length===1)target=snow(p.values[0]);
  else throw expired();
  if(confirm){
    const fresh=await get(lead?'setLeader':remove?'revoke':'grantDate',target,current.version);
    return display(fresh,'**Saved.**\n\n');
  }
  const person=remove?current.assistants.find(x=>x.id===target):
    (await get(lead?'reviewLeader':'review',target,current.version)).candidate;
  if(!person||person.id!==(target||current.creator.id))throw expired();
  const act=lead?'l':remove?'r':'g';
  const yes=await control(c,act,target?BigInt(target).toString(36):'0',state);
  const what=lead?'Make raid leader':remove?'Remove assistant':'Add assistant';
  return screen(c,what+'?',clean(person.name)+' · <@'+person.id+'>\n\n'+
    (lead?'The organizer keeps control. The leader assignment applies to this date only.'+
      (current.leader?' This replaces '+clean(current.leader.name)+' as leader.':'')+
      (current.assistants.some(x=>x.id===target)?' They will no longer be an assistant. '+carry(current,e):''):
      (remove?'This removes their assistant access. ':'They can edit or cancel this raid, manage its roster, read private answers and record attendance. ')+carry(current,e)),
    [row(button(what,yes,remove?4:3),returnToTeam)]);
}

// A Discord component ID is limited to 100 characters. Store two small
// selection masks (20 past dates and 25 people), their page numbers and
// the filter in 14 base-36 characters. Bind the ordered choices to the MAC.
// Rebuild the same preview on Send, rejecting changed people or receipts.
const datesPerPage=20, peoplePerPage=25;
async function invites(c:Context,p:Pick){
  const {env,a,e}=c;
  const call=async<T>(op:string,data:Record<string,unknown>={},expires?:number):Promise<T>=>{
    const response=await pastInvites420(env,a,{op,event:e.id,revision:e.revision,...data},expires);
    const answer=await response.json<T & {ok?:boolean;account?:string;revision?:number;message?:string}>();
    if(!response.ok||!answer.ok||answer.account!==a.id||answer.revision!==e.revision)
      throw new PlannerInput340(answer.message||'Review this date and your organizer access before choosing past raiders.');
    return answer;
  };
  const packed=p.packed,act=p.action;
  const start=async()=>button('Choose past raids',await control(c,'I'));
  const sourcePage=act==='I'?0:parseInt(packed.slice(0,2),36);
  if(act==='I'||act==='H')await verify(c,p);
  const {raids}=await call<{raids:Source[]}>('past420');
  const options=pageItems(raids,sourcePage,datesPerPage);
  const prefix=pack(sourcePage,2);
  const sourcesKey=options.map(r=>[r.id,r.title,r.startsAt]);
  if(act==='I'||act==='H'){
    const rows:HubRow222[]=[],nav:Part[]=[];
    if(options.length)rows.push(row({type:3,placeholder:'Choose up to 12 past raids',min_values:1,max_values:Math.min(options.length,12),
      options:options.map((r,i)=>({label:plainDiscordLabel280(r.title)||'Raid',value:String(i),
        description:plainDiscordLabel280(serverSlot397(Date.parse(r.startsAt)/1000)+' · '+r.attendees+' attended · '+r.signups+' other signups')})),
      custom_id:await control(c,'S',prefix,sourcesKey)}));
    if(sourcePage)nav.push(button('Earlier page',await control(c,'H',pack(sourcePage-1,2))));
    if((sourcePage+1)*datesPerPage<raids.length)nav.push(button('More dates',await control(c,'H',pack(sourcePage+1,2))));
    rows.push(row(...nav,back(c)));
    return screen(c,'Invite past raiders',options.length?
      'Choose dates to see recorded attendees. You can also include previous signups. Review the exact names before anyone is pinged.':
      'No eligible past raids are available for this account.',rows);
  }
  if(act==='S')await verify(c,p,sourcesKey);
  const sourceMask=act==='S'?choices(p,options.length,12):parseInt(packed.slice(2,6),36);
  const sources=selected(options,sourceMask,12),sourceIds=sources.map(r=>r.id);
  const showSignups=act!=='S'&&packed[6]==='1';
  const page=act==='S'?0:parseInt(packed.slice(7,9),36);
  const filters={sources:sourceIds,includeSignups:showSignups};
  const context=sources.map(r=>[r.id,r.startsAt,r.title]);
  const at=(n:number,include=showSignups)=>prefix+pack(sourceMask,4)+(include?'1':'0')+pack(n,2);
  const go=async(label:string,n:number,include=showSignups)=>button(label,await control(c,'P',at(n,include),context));
  if(act==='P')await verify(c,p,context);
  const {people}=await call<{people:Candidate[]}>('people420',filters);
  const shown=pageItems(people,page,peoplePerPage);
  const names=shown.map(r=>[r.id,r.name,r.attended]);
  const scope=[context,names];
  if(act==='P'||act==='S'){
    const rows:HubRow222[]=[],nav:Part[]=[];
    if(shown.length){
      rows.push(row({type:3,placeholder:'Choose players to preview',custom_id:await control(c,'C',at(page),scope),
        min_values:1,max_values:shown.length,options:shown.map((r,i)=>({
          label:plainDiscordLabel280(r.name)||'Player',value:String(i),description:r.attended?'Attended':'Previous signup'
        }))}));
      nav.push(button('Preview all '+shown.length+' shown',await control(c,'B',at(page),scope),1));
    }
    nav.push(await go(showSignups?'Attendees only':'Include previous signups',0,!showSignups));
    if(page)nav.push(await go('Previous',page-1));
    if((page+1)*peoplePerPage<people.length)nav.push(await go('Next',page+1));
    rows.push(row(...nav),row(await start(),back(c)));
    const total=people.length;
    const summary=sources.length===1?clean(sources[0].title)+' · <t:'+Date.parse(sources[0].startsAt)/1000+':d>':sources.length+' past dates';
    return screen(c,'Select players','From '+summary+'\n'+(showSignups?'Attendees and previous signups':'Recorded attendees')+
      ' · '+total+' eligible'+(total>peoplePerPage?' · Page '+(page+1)+' of '+Math.ceil(total/peoplePerPage):'')+
      '\n\n'+(total?'Choose names or preview everyone on this page.':'No new players match this filter.')+
      ' Anyone already invited or signed up for this date is excluded.',rows);
  }
  if(act!=='D')await verify(c,p,scope);
  const mask=act==='D'?parseInt(packed.slice(9,14),36):act==='B'?2**shown.length-1:choices(p,shown.length,peoplePerPage);
  const users=selected(shown,mask,peoplePerPage).map(r=>r.id);
  const preview={...filters,users};
  const until=act==='D'?p.until:Math.min(now()+120,a.deadline);
  const result=await call<{people:Candidate[];token:string;channel:string}>('preview420',preview,until);
  if(!result.token||result.people.length!==users.length||!result.people.every(r=>users.includes(r.id)))throw expired();
  const binding=[scope,result.token,result.channel,result.people.map(r=>[r.id,r.name,r.attended])];
  if(act==='D'){
    await verify(c,p,binding);
    // Only this signed, explicit confirmation can dispatch. An ambiguous
    // response must never cause another send on the user's behalf.
    const {sent,held,skipped}=await call<{sent:number;held:number;skipped:number}>('send420',{...preview,token:result.token});
    return screen(c,'Invitation results','**'+sent+' sent** · '+held+' held · '+skipped+' skipped\n'+
      (held?'Check Discord before taking further action. Uncertain deliveries stay on hold.\n':'')+
      'Players choose whether to RSVP. No seats were reserved.',
      [row(await go('Review remaining players',0),await start(),back(c))]);
  }
  const send=await control(c,'D',at(page)+pack(mask,5),binding,until);
  return screen(c,'Review invitations','**'+users.length+' selected** · '+clean(result.channel)+'\n'+
    result.people.map(r=>'• '+clean(r.name)+(r.attended?'':' · previous signup')).join('\n')+
    '\n\nOnly these players will be mentioned. They can accept or decline. No seats will be reserved.',
    [row(button('Send '+users.length+(users.length===1?' invitation':' invitations'),send,3),await go('Change selection',page),back(c))]);
}

export async function crew420(env:Env,a:GuildActor219,i:Interaction):Promise<HubAnswer222>{
  const raw=i.data?.custom_id??'',m=controls.exec(raw);
  if(!m||raw.length>100||a.guild!==OLYMPUS_FOREVER_ID||!capturePrivateComponent280(env,i,now(),'hub')(a.id)||
    +m[2]>a.deadline)throw expired();
  const action=m[3],kind=['L','A'].includes(action)?5:['R','S','C'].includes(action)?3:2;
  const values=i.data?.values??[];
  if(!'TLAORlgrIHSPCBD'.includes(action)||i.data?.component_type!==kind||!Array.isArray(values)||
    values.some(v=>typeof v!=='string')||(kind===2?values.length!==0:!values.length))throw expired();
  const p={action,until:+m[2],raw,packed:m[5],values};
  const [e]=await readCalendar219(env,a,m[4]);
  if(!e?.guild_raid||e.status!=='scheduled'||e.starts_at<=now())throw expired();
  const c={env,a,e};
  try{
    return await ('TLAORlgr'.includes(action)?team(c,p):invites(c,p));
  }catch(err){
    const text=err instanceof PlannerInput340?clean(err.message,270):
      'Olympus could not confirm the result. Check this raid and Discord before repeating any action.';
    return screen(c,'Review needed',text,[row(back(c))]);
  }
}
