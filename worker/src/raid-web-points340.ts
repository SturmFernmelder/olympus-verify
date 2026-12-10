import type {Env} from './env';
import type {GuildActor219} from './guild-command-authority219';
import { currentPointReceipt339,pointOperations339,pointsOpen339,pointWallet339,writeRaidPoints339 } from './raid-points339';
import {type CalendarEvent219} from './guild-calendar219';
import {sign} from './site-core';
import {integer340,PlannerInput340,string340,type PlannerBody340} from './raid-web-presets340';

export async function webWallet340(env:Env,a:GuildActor219,page:number){
 const w=await pointWallet339(env,a,a.deadline,page===1?null:page),rows=w.rows.slice(0,10);
 return {balance:w.balance,rows:rows.map(({kind,amount,lot,receipt,at})=>({kind,amount,lot,receipt,at})),next:w.rows.length>10?rows.at(-1)!.id:null};
}
async function eligible340(env:Env,a:GuildActor219,e:CalendarEvent219,page:number){
 const state=await pointOperations339(env,a,e.id,e.revision,a.deadline,page,false);
 if(!state.organizer)throw new PlannerInput340('Open a raid you currently organize.');
 return Promise.all(state.recipients.map(async r=>({...r,ref:(await sign(env.COOKIE_SECRET, 'raid-recipient-web-v1',
    [a.id,a.birth,e.id,e.starts_at,e.revision,r.id].join('/'))).slice(0,22)})));
}
export async function webEventPoints340(env:Env,a:GuildActor219,e:CalendarEvent219,view:string,page:number){
 if(view==='points')return pointsOpen339(env,a,e.id,e.revision,e.starts_at,a.deadline);
 if(view==='recipients'){
   const rows=await eligible340(env,a,e,page);
   return {rows:rows.slice(0,10).map(({ref,name})=>({ref,name})),next:rows.length>10?page+1:null};
 }
 const {entries,organizer}=await pointOperations339(env,a,e.id,e.revision,a.deadline,page,true);
 if(!organizer)throw new PlannerInput340('Open a raid you currently organize.');
 const rows=entries.slice(0,10);
 return {rows:rows.map(({kind,amount,lot,name,receipt,at,can_reverse})=>({kind,amount,lot,name,receipt,at,canReverse:can_reverse===1})),next:entries.length>10?rows.at(-1)!.entry_id:null};
}
export async function writeWebPoints340(env:Env,a:GuildActor219,e:CalendarEvent219,b:PlannerBody340){
 if(b.action==='spend')return writeRaidPoints339(env,a,e.id,e.revision,a.deadline,'spend',a.id,integer340(b.lot,1,99),integer340(b.amount,1,10000));
 if(b.action==='reverse'){
   const entry=await currentPointReceipt339(env,a,e.id,e.revision,a.deadline,string340(b.receipt,22));
   return writeRaidPoints339(env,a,e.id,e.revision,a.deadline,'reverse',entry.subject,entry.lot,Math.abs(entry.amount),entry.receipt);
 }
 const rows=await eligible340(env,a,e,integer340(b.page,1,100)),person=rows.slice(0,10).find(r=>r.ref===b.ref);
 if(!person)throw new PlannerInput340('Open the current attendance awards and select the participant again.');
 return writeRaidPoints339(env,a,e.id,e.revision,a.deadline,'award',person.id,0,integer340(b.amount,1,10000));
}
