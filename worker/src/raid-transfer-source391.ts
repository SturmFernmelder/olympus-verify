import {OLYMPUS_FOREVER_ID} from './forever-discord';
import {OpsInput343} from './raid-ops-types343';

export const transferId391=/^[1-9]\d{16,19}$/;
const choices=new Map([['Melee','melee'],['Ranged','ranged'],['Healer','healer'],['Tank','tank'],['Absence','absent'],['Bench','bench'],['Tentative','tentative']]);
export function heldTransfer391():never{
 throw new OpsInput343('Cannot confirm the original Forever forum event and matching start time. Check the event ID, access and time. Nothing was imported.');
}

// Both callers must check the pairing and Discord thread separately. This
// public GET carries no account, roster, OAuth, cookie or bot credentials.
export async function fetchTransfer391(id:string,starts:number){
 if(typeof id!=='string'||!transferId391.test(id)||!Number.isSafeInteger(starts)||starts<=0)heldTransfer391();
 try{
   const r=await fetch('https://raid-helper.xyz/api/v4/events/'+id,{redirect:'manual',signal:AbortSignal.timeout(5000),headers:{Accept:'application/json'}});
   if(r.status!==200||!r.body)heldTransfer391();
   const reader=r.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true,ignoreBOM:false});
   let text='',size=0;
   for(;;){
     const part=await reader.read();if(part.done)break;
     if((size+=part.value.byteLength)>524288){await reader.cancel();heldTransfer391();}
     text+=decoder.decode(part.value,{stream:true});
   }
   const d=JSON.parse(text+decoder.decode());
   if(d?.id!==id||d.serverId!==OLYMPUS_FOREVER_ID||d.channelId!==id||d.channelType!=='post'||d.startTime!==starts||
      typeof d.title!=='string'||!Array.isArray(d.signUps)||d.signUps.length>500)heldTransfer391();
   const ends:number|null=d.endTime??null;
   if(ends!==null&&(!Number.isSafeInteger(ends)||ends<=starts))heldTransfer391();
   const byId=new Map<string,string|null>(),duplicates=new Set<string>(),queue=new Set<string>();
   let duplicateRows=0;
   for(const s of d.signUps){
     if(typeof s?.userId!=='string'||!transferId391.test(s.userId))continue;
     if(byId.has(s.userId)){
       duplicateRows+=duplicates.has(s.userId)?1:2;
       duplicates.add(s.userId);
       queue.delete(s.userId);
     }else if(s.status==='queued'&&choices.has(s.className))queue.add(s.userId);
     byId.set(s.userId,byId.has(s.userId)||s.status!=='primary'?null:choices.get(s.className)??null);
   }
   // Provider array order is arbitrary. Incomplete or ambiguous positions
   // cannot replace a known place, even when the role itself was readable.
   const history=new Map<string,{position:number;entered:number;choice:string}>();
   const seen=new Set<number>(),conflicts=new Set<number>();
   for(const s of d.signUps){
     if(!Number.isSafeInteger(s?.position)||s.position<1||s.position>500)continue;
     if(seen.has(s.position))conflicts.add(s.position);
     seen.add(s.position);
     const choice=byId.get(s.userId);
     if(choice&&Number.isSafeInteger(s.entryTime)&&s.entryTime>0&&s.entryTime<=starts)
       history.set(s.userId,{position:s.position,entered:s.entryTime,choice});
   }
   for(const [id,h] of history)if(conflicts.has(h.position))history.delete(id);
   const usable=Array.from(byId.values()).filter(Boolean).length;
   const name=String(d.title).replace(/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/gu,' ')
     .replace(/[@\x60*_~|<>\\\[\]()]/g,c=>'\\'+c).slice(0,80).replace(/[\uD800-\uDBFF\\]$/,'');
   return {id,name,byId,history,usable,queued:queue.size,duplicateRows,skipped:d.signUps.length-usable,starts,ends};
 }catch{heldTransfer391();}
}
