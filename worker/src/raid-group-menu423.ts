// Private group planning for the regular calendar (30 Dec 2026). Every picker
// is bound to the displayed roster. A stale slot number can never name a new
// raider, and only the final review button may change the website's groups.
import type { Env } from './env';
import type { Interaction } from './discord';
import type { GuildActor219 } from './guild-command-authority219';
import type { HubAnswer222, HubRow222 } from './raid-hub222';
import { now } from './db';
import { destination as raidDestination } from './community-event-delivery';
import { siteMemberLink } from './site-return';
import { OLYMPUS_FOREVER_ID } from './forever-discord';
import { capturePrivateComponent280 } from './private-component280';
import { plainDiscordLabel280, safeDiscordText219 } from './guild-utilities219';
import { sign } from './site-core';
import { palette357, raidIcon357, raidTheme357 } from './raid-theme357';
import { discordDate397 } from './raid-server-time394';
import { readGroupPlan423, saveGroupPlan423, type GroupPlan423, type GroupSeat423 } from './raid-group-store423';

type Part = HubRow222['components'][number];
type Context = { env:Env; a:GuildActor219; id:string; until:number; plan:GroupPlan423 };
type Option = { label:string; value:string; description?:string };
const pageSize = 20;
const pattern = /^r222:(\d{17,20}):(\d{10}):G([OLPBDSMW]):([\w-]{22}):(\d{1,4}):(\d{1,4}):([\w-]{22})$/;
export const isGroupMenu423=(i:Interaction)=>i.type===3 && pattern.test(i.data?.custom_id??'');
const row=(...components:Part[]):HubRow222=>({type:1,components});
const btn=(label:string,custom_id:string,style=2)=>({type:2 as const,style,label,custom_id});
const menu=(placeholder:string,custom_id:string,options:Option[])=>row({
  type:3,placeholder,custom_id,options,min_values:1,max_values:1,
});
const clean=(s:string,max=64)=>plainDiscordLabel280(safeDiscordText219(s,300),max);
const place=(n:number|null)=>n?'Group '+n:'Unassigned';
const role=(s:GroupSeat423)=>({healer:'Healer',tank:'Tank',melee:'Melee',ranged:'Ranged',damage:'Damage'} as Record<string,string>)[s.role]||'Raider';
const label=(s:GroupSeat423)=>clean(s.name)||'Raider';
const access='Group management is unavailable. Open the current raid in /raid hub and check your organizer access.';
const stale='The roster or your access changed. Reopen Roster & groups and review the current lineup.';
const unavailable=(content=stale):HubAnswer222=>({content,components:[]});

async function signed(env:Env,a:GuildActor219,id:string,until:number,action:string,x:number,y:number,scope:unknown) {
  const prefix=['r222',a.id,until,'G'+action,id,x,y].join(':');
  const proof=JSON.stringify([a.guild,a.birth,a.version,a.generation,a.verification,prefix,scope]);
  const cid=prefix+':'+(await sign(env.COOKIE_SECRET,'raid-groups423',proof)).slice(0,22);
  if(cid.length>100||until>a.deadline||until<=now())throw Error(stale);
  return cid;
}
export async function groupButton423(env:Env,a:GuildActor219,e:{id:string;revision:number}) {
  return btn('Manage groups',await signed(env,a,e.id,a.deadline,'O',0,0,e.revision),1);
}
const control=(c:Context,action:string,x=0,y=0)=>
  signed(c.env,c.a,c.id,c.until,action,x,y,action==='O'?c.plan.revision:c.plan);
const back=(c:Context)=>btn('Back to raid',['r222',c.a.id,c.until,'event',c.id,c.plan.revision,1].join(':'));
const groups=async(c:Context,page=0)=>btn('Back to groups',await control(c,'L',page));
const pageOf=(index:number)=>Math.floor(index/pageSize);
const groupCount=(p:GroupPlan423)=>Math.ceil(p.capacity/5);
const limit=(p:GroupPlan423,n:number)=>Math.min(5,p.capacity-(n-1)*5);
const taken=(p:GroupPlan423,n:number)=>p.seats.filter(s=>s.groupNumber===n).length;
const options=(p:GroupPlan423,indices:number[])=>indices.map(j=>{
  const s=p.seats[j];
  return {label:plainDiscordLabel280(s.name,86)||'Raider',value:String(j),
    description:place(s.groupNumber)+' · '+role(s)+' · #'+(j+1)};
});
function panel(c:Context,title:string,text:string,components:HubRow222[]):HubAnswer222 {
  const p=c.plan;
  return {embeds:[{title,...raidTheme357(raidIcon357(p.title)),color:palette357.gold,
    url:siteMemberLink(raidDestination(c.env)!.host,'community/calendar/'+c.id+'/roster'),
    description:'**'+clean(p.title,95)+'**\n'+discordDate397(p.startsAt,'f')+'\n\n'+text,
    footer:{text:'Private · Shared with the Olympus website'}}],components};
}

async function roster(c:Context,page:number,note=''):Promise<HubAnswer222>{
  const p=c.plan,start=page*pageSize,shown=p.seats.slice(start,start+pageSize);
  if(page&&!shown.length)return unavailable();
  const rows:HubRow222[]=[],nav:Part[]=[];
  const waiting=p.seats.filter(s=>!s.groupNumber).length;
  const summary=p.seats.length+' confirmed · '+waiting+' unassigned · '+groupCount(p)+' groups';
  const blocks:string[]=[];
  for(let k=1;k<=groupCount(p)+1;k++){
    const group=k>groupCount(p)?null:k;
    const names=shown.flatMap((s,j)=>s.groupNumber===group?['#'+(start+j+1)+' '+label(s)+' ('+role(s)+')']:[]);
    if(!names.length)continue;
    blocks.push('**'+place(group)+(group?' · '+taken(p,group)+'/'+limit(p,group):'')+'**\n'+names.join('  •  '));
  }
  if(shown.length){
    rows.push(menu('Choose a confirmed raider',await control(c,'P',page),options(p,shown.map((_,i)=>start+i))));
    if(page)nav.push(btn('Previous',await control(c,'L',page-1)));
    if(start+pageSize<p.seats.length)nav.push(btn('Next',await control(c,'L',page+1)));
  }
  nav.push(btn('Refresh',await control(c,'O')),back(c));
  rows.push(row(...nav));
  const tip=shown.length?'Choose a raider to move, swap or unassign. You’ll review before saving.':
    'No confirmed raiders yet. Open **Assignments & waitlist** on the raid, offer a seat and wait for the player to confirm. Then refresh here.';
  return panel(c,'Manage groups',[
    note,summary+(p.seats.length>pageSize?' · Page '+(page+1)+'/'+Math.ceil(p.seats.length/pageSize):''),
    ...blocks,tip,
  ].filter(Boolean).join('\n\n'),rows);
}

function destinations(p:GroupPlan423,s:GroupSeat423) {
  const list:Option[]=[];
  for(let n=1;n<=groupCount(p);n++){
    const used=taken(p,n),max=limit(p,n);
    if(n!==s.groupNumber&&used<max)list.push({label:place(n)+' · '+used+'/'+max,value:String(n)});
  }
  if(s.groupNumber)list.push({label:'Unassign · keep confirmed seat',value:'0'});
  return list;
}
function alternatives(p:GroupPlan423,s:GroupSeat423){
  return p.seats.map((_,i)=>i).filter(i=>p.seats[i].groupNumber!==s.groupNumber);
}
async function destination(c:Context,index:number,page:number):Promise<HubAnswer222>{
  const p=c.plan,s=p.seats[index];
  if(!s)return unavailable();
  const choices=destinations(p,s),others=alternatives(p,s);
  const slice=others.slice(page*pageSize,(page+1)*pageSize);
  if(page&&!slice.length)return unavailable();
  const rows:HubRow222[]=[],nav:Part[]=[];
  if(choices.length)rows.push(menu('Choose a destination',await control(c,'D',index),choices));
  if(slice.length)rows.push(menu('Choose a swap partner',await control(c,'S',index,page),options(p,slice)));
  if(page)nav.push(btn('Previous raiders',await control(c,'B',index,page-1)));
  if(others.length>(page+1)*pageSize)nav.push(btn('More raiders',await control(c,'B',index,page+1)));
  rows.push(row(...nav,await groups(c,pageOf(index)),back(c)));
  const hint=choices.length?'Choose an open place'+(s.groupNumber?' or clear this assignment':'')+'.':
    'All groups are full.';
  return panel(c,'Move or swap','**#'+(index+1)+' '+label(s)+'** · '+role(s)+' · '+place(s.groupNumber)+'\n\n'+hint+
    (slice.length?' Swap with another raider to exchange assignments, even in full groups.':'')+
    '\n\nEveryone keeps their confirmed seat.',rows);
}

async function review(c:Context,index:number,target:number,swap:boolean,save:boolean):Promise<HubAnswer222>{
  const p=c.plan,s=p.seats[index],other=swap?p.seats[target]:null;
  if(!s||(swap?(!other||s.groupNumber===other.groupNumber):
    !destinations(p,s).some(o=>o.value===String(target))))return unavailable();
  const to=other?other.groupNumber:target||null;
  const describe=(who:GroupSeat423,n:number|null)=>
    '**#'+(p.seats.indexOf(who)+1)+' '+label(who)+'** · '+role(who)+'\n'+place(who.groupNumber)+' → '+place(n);
  const changes=describe(s,to)+(other?'\n\n'+describe(other,s.groupNumber):'');
  if(!save){
    const title=other?'Review swap':to?'Review move':'Review removal from group';
    const commit=other?'Save swap':to?'Save move':'Remove from group';
    return panel(c,title,changes+'\n\nOnly group assignments change. Everyone stays confirmed. No one will be pinged.',
      [row(btn(commit,await control(c,other?'W':'M',index,target),3),await groups(c,pageOf(index)),back(c))]);
  }
  const entries=[{ref:s.ref,groupNumber:to}];
  if(other)entries.push({ref:other.ref,groupNumber:s.groupNumber});
  const saved=await saveGroupPlan423(c.env,c.a,c.id,p.revision,p.generation,entries,c.until);
  if(!saved)return unavailable();
  const fresh=await readGroupPlan423(c.env,c.a,c.id,c.until).catch(()=>null);
  if(!fresh)return unavailable('Groups saved. Reopen the raid to view the latest lineup.');
  return roster({...c,plan:fresh},0,other?'**Swap saved.**':'**Group assignment saved.**');
}

export async function groupMenu423(env:Env,a:GuildActor219,i:Interaction):Promise<HubAnswer222>{
  const raw=i.data?.custom_id??'',m=pattern.exec(raw);
  if(!m||raw.length>100||a.guild!==OLYMPUS_FOREVER_ID||!capturePrivateComponent280(env,i,now(),'hub')(a.id)||
     +m[2]>a.deadline)return unavailable(access);
  const [,user,expiry,action,id,first,second]=m;
  const select=['P','D','S'].includes(action),values=i.data?.values??[];
  if(user!==a.id||i.data?.component_type!==(select?3:2)||!Array.isArray(values)||
    (select?values.length!==1||typeof values[0]!=='string'||!/^(0|[1-9]\d{0,3})$/.test(values[0]):values.length!==0))return unavailable();
  const x=Number(first),y=Number(second),until=Number(expiry),choice=Number(values[0]);
  try {
    const plan=await readGroupPlan423(env,a,id,until);
    if(!plan)return unavailable(access);
    const c={env,a,id,until,plan};
    const expected=await control(c,action,x,y);
    let diff=expected.length^raw.length;
    for(let k=0;k<expected.length;k++)diff|=expected.charCodeAt(k)^raw.charCodeAt(k);
    if(diff)return unavailable();
    switch(action){
      case 'O':return await roster(c,0);
      case 'L':return await roster(c,x);
      case 'P':return pageOf(choice)===x?await destination(c,choice,0):unavailable();
      case 'B':return await destination(c,x,y);
      case 'D':return await review(c,x,choice,false,false);
      case 'S':
        if(!plan.seats[x]||!alternatives(plan,plan.seats[x]).slice(y*pageSize,(y+1)*pageSize).includes(choice))return unavailable();
        return await review(c,x,choice,true,false);
      case 'M':case 'W':return await review(c,x,y,action==='W',true);
      default:return unavailable();
    }
  } catch {
    return unavailable('Olympus could not confirm the current groups. Reopen Roster & groups and check the lineup before trying again.');
  }
}
