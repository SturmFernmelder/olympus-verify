import type {Env} from './env';
import type {Interaction} from './discord';
import type {GuildActor219} from './guild-command-authority219';
import type {HubAnswer222,HubRow222} from './raid-hub222';
import {safeDiscordText219} from './guild-utilities219';
import {now} from './db';
import {communityFeatures} from './community-context';
import {OLYMPUS_FOREVER_ID} from './forever-discord';
import {pointWallet339,pointOperations339,currentPointReceipt339,writeRaidPoints339,raidPointContext339,pointsOpen339} from './raid-points339';

type Action='wallet'|'event'|'spend'|'pay'|'pick'|'award'|'credit'|'history'|'review'|'undo';
const row=(...components:HubRow222['components']):HubRow222=>({type:1,components});
function id(a:GuildActor219,action:Action,event='-',rev=0,ref='-',n=1,until=a.deadline){
 const control=['r222',a.id,until,'d9',action,event,rev.toString(36),ref,n.toString(36)].join(':');
 if(control.length>100)throw Error('Open the current points control.');
 return control;
}
const button=(label:string,custom_id:string)=>({type:2 as const,style:2,label,custom_id});
export const walletButton339=(a:GuildActor219)=>button('My raid points',id(a,'wallet'));
export const pointButton339=(a:GuildActor219,event:string,rev:number)=>button('Raid points',id(a,'event',event,rev));
export const isPoint339=(i:Interaction)=>i.data?.custom_id?.split(':')[3]==='d9';
function parse(a:GuildActor219,i:Interaction){
 const m=/^r222:([1-9]\d{16,19}):(\d{10}):d9:(wallet|event|spend|pay|pick|award|credit|history|review|undo):(-|[A-Za-z0-9_-]{22}):([0-9a-z]{1,7}):(-|[1-9]\d{16,19}|[A-Za-z0-9_-]{22}):([0-9a-z]{1,11})$/.exec(i.data?.custom_id??'');
 if(!m||a.guild!==OLYMPUS_FOREVER_ID||i.guild_id!==a.guild||m[1]!==a.id||Number(m[2])<=now()||Number(m[2])>a.deadline||
  (m[4]==='-')!==(m[3]==='wallet')||(m[4]==='-')!==(m[5]==='0'))throw Error('Open your current Forever raid points controls.');
 const n=parseInt(m[7]!,36);
 if(!Number.isSafeInteger(n)||n<1||!['wallet','history','review'].includes(m[3]!)&&n>100)throw Error('Open the current history page.');
 return {act:m[3] as Action,until:Number(m[2]),event:m[4]!,rev:parseInt(m[5]!,36),ref:m[6]!,n};
}
export function pointsModal339(i:Interaction,a:GuildActor219){
 const p=parse(a,i);
 if(i.type!==3||i.data?.component_type!==2||!['award','spend'].includes(p.act))return null;
 const award=p.act==='award';
 const field=(name:string,label:string,max:number)=>({type:1,components:[{type:4,custom_id:name,label,style:1,required:true,min_length:1,max_length:max}]});
 return {type:9,data:{title:award?'Award virtual raid points':'Spend my virtual raid points',
  custom_id:id(a,award?'credit':'pay',p.event,p.rev,p.ref,1,p.until),
  components:[field('points','Points (1–10000)',5),...(award?[]:[field('lot','Loot lot number (1–99)',2)])]}};
}
function numberFields(i:Interaction,award:boolean){
 const rs=i.data?.components,n=award?1:2;
 if(i.type!==5||rs?.length!==n)throw Error('Complete the current points form.');
 return rs.map((r,k)=>{const f=r.components?.[0],span=k===0?10000:99;
   if(r.type!==1||r.components?.length!==1||f?.type!==4||f.custom_id!==(k===0?'points':'lot')||typeof f.value!=='string'||
      !/^[1-9]\d{0,4}$/.test(f.value)||Number(f.value)>span)throw Error('Choose a whole number in the displayed range.');
   return Number(f.value);});
}
function selection(i:Interaction){
 if(i.type!==3||i.data?.component_type!==3||i.data.values?.length!==1)throw Error('Choose a current raid points entry.');
 return i.data.values[0]!;
}
export async function pointsHub339(env:Env,a:GuildActor219,i:Interaction):Promise<HubAnswer222>{
 const p=parse(a,i),home=button('Raid hub',['r222',a.id,p.until,'hub','-',0,1].join(':'));
 if(p.act==='wallet'){
   const v=await pointWallet339(env,a,p.until,p.n===1?null:p.n),shown=v.rows.slice(0,10);
   const nav=[home];if(v.rows.length>10)nav.push(button('Older entries',id(a,'wallet','-',0,'-',shown.at(-1)!.id,p.until)));
   if(p.n!==1)nav.push(walletButton339(a));
   return {content:['**'+v.balance+' virtual raid points**',...shown.map(e=>'<t:'+e.at+':d> · '+e.kind+' '+(e.amount>0?'+':'')+e.amount+(e.lot?' · lot '+e.lot:'')+' · receipt '+e.receipt+(e.reversed_receipt?' · reverses '+e.reversed_receipt:''))].join('\n'),components:[row(...nav)]};
 }
 const next=(act:Action,ref='-',page=1)=>id(a,act,p.event,p.rev,ref,page,p.until);
 const back=button('Raid points',next('event'));
 const {e,manager}=await raidPointContext339(env,a,p.event,p.rev,p.until);
 const open=e.status==='scheduled'&&e.starts_at<=now()&&e.retain_until>now();
 if(p.act==='credit'||p.act==='pay'){
   const award=p.act==='credit',f=numberFields(i,award);
   const result=await writeRaidPoints339(env,a,p.event,p.rev,p.until,award?'award':'spend',award?p.ref:a.id,award?0:f[1]!,f[0]!);
   return {content:result.applied?`Recorded ${f[0]} virtual points ${award?'awarded':'spent'}. Receipt: ${result.receipt}.`:
     'No new entry was recorded. Check the current balance and ledger for a previous award or lot, then confirm the seat and attendance.',components:[row(back,walletButton339(a))]};
 }
 if(p.act==='review'||p.act==='undo'){
   const receipt=p.act==='review'?selection(i):p.ref,entry=await currentPointReceipt339(env,a,p.event,p.rev,p.until,receipt);
   if(p.act==='review')return {content:'Reverse '+entry.kind+' of '+Math.abs(entry.amount)+' points'+(entry.lot?' for lot '+entry.lot:'')+'? Original receipt: '+receipt,
      components:[row(button('Confirm reversal',next('undo',receipt)),back)]};
   if(i.type!==3||i.data?.component_type!==2)throw Error('Use the displayed confirmation.');
   const result=await writeRaidPoints339(env,a,p.event,p.rev,p.until,'reverse',entry.subject,entry.lot,Math.abs(entry.amount),receipt);
   return {content:result.applied?'Reversal recorded. Receipt: '+result.receipt:'No change. An earlier reversal or a spent balance can prevent a second entry.',components:[row(back)]};
 }
 if(p.act==='pick'||p.act==='history'){
   const v=await pointOperations339(env,a,p.event,p.rev,p.until,p.n,p.act==='history');
   if(!v.organizer)throw Error('Open a Forever raid that you currently organize.');
   const choose=p.act==='pick'&&i.data?.component_type===3?selection(i):undefined;
   if(choose){
     const selected=v.recipients.slice(0,10).find(r=>r.id===choose);
     if(!selected)throw Error('The participant or attendance changed. Open the current roster.');
     return {content:'Attendance award for '+safeDiscordText219(selected.name,60)+'. Each participant can receive one award for this occurrence.',
       components:[row(button('Enter award amount…',next('award',selected.id)),back)]};
   }
   const history=p.act==='history',rows=history?v.entries:v.recipients;
   const opts=history?v.entries.slice(0,10).filter(r=>r.can_reverse===1).map(r=>({label:safeDiscordText219(r.name,40)+' · '+r.kind+' '+r.amount,value:r.receipt})):
     v.recipients.slice(0,10).map(r=>({label:safeDiscordText219(r.name,60),value:r.id}));
   const nav=[back];
   if(p.n>1)nav.push(button(history?'Latest entries':'Previous page',next(p.act,'-',history?1:p.n-1)));
   if(rows.length>10&&(history||p.n<100))nav.push(button('Next page',next(p.act,'-',history?v.entries[9]!.entry_id:p.n+1)));
   return {content:history?['**Raid points ledger**',...v.entries.slice(0,10).map(r=>safeDiscordText219(r.name,50)+' · '+r.kind+' '+r.amount+' · '+r.receipt+(r.reversed_receipt?' · reverses '+r.reversed_receipt:''))].join('\n'):
        (opts.length?'Choose an accepted participant with recorded attendance.':'No accepted participants have recorded attendance on this page.'),
     components:[...(opts.length?[row({type:3,custom_id:next(history?'review':'pick','-',p.n),placeholder:history?'Review a reversal':'Choose a participant',min_values:1,max_values:1,options:opts})]:[]),row(...nav)]};
 }
 if(p.act!=='event'||i.type!==3||i.data?.component_type!==2)throw Error('Open the current points controls.');
 const actions=[walletButton339(a)];
 const state=open?await pointsOpen339(env,a,p.event,p.rev,e.starts_at,p.until):{active:false,accepted:false};
 const attendanceEnabled=communityFeatures(env).has('attendance');
 if(open){if(state.active&&state.accepted)actions.push(button('Spend my points…',next('spend')));if(manager){if(attendanceEnabled)actions.push(button('Award attendance points',next('pick')));actions.push(button('Review raid ledger',next('history')));}}
 return {content:open&&!state.active&&!attendanceEnabled?'Attendance awards are paused while attendance is disabled.':open&&!state.active?'This raid has no active attendance award. An organizer can enable spending by awarding the first participant with recorded attendance.':open&&!state.accepted?'This raid uses virtual points. Spending requires an accepted seat for this occurrence.':open?'Use this raid’s virtual points for numbered loot lots. Submit a lot once. Organizers can award attendees and append a correcting reversal.':
   'Point entries open when this raid starts and remain available while its record is active. Your existing balance is in My raid points.',
   components:[row(...actions),row(home)]};
}
