/** Live, read-only missing-reply audience. Never persist a Discord membership
 * list or permit a caller to select a role outside this raid's follow-up set. */
import type {Env} from './env';
import {rest} from './discord';
import {OLYMPUS_FOREVER_ID as guild} from './forever-discord';
import {member,snow343} from './raid-resources343-provider';
import {OpsInput343} from './raid-ops-types343';

const held=()=>new OpsInput343('Discord could not confirm the complete role list. Reopen Missing replies to try again.');
const obj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);

export async function approvedLabels403(env:Env,allowed:string[]){
  const labels=new Map<string,string>();
  if(!allowed.length)return labels;
  const list=await rest<unknown>(env,'GET','/guilds/'+guild+'/roles',undefined,1).catch(()=>{throw held();});
  if(!Array.isArray(list)||list.length>250)throw held();
  for(const role of list){
    if(!obj(role)||!snow343(role.id)||typeof role.name!=='string'||labels.has(role.id))throw held();
    if(allowed.includes(role.id)&&role.id!==guild&&role.managed!==true)labels.set(role.id,role.name);
  }
  return labels;
}

// Only continue from a strictly increasing Discord cursor. Empty, missing,
// rate-limited or malformed continuations cannot turn into a partial report.
export async function members403(role:string,read:(after:string)=>Promise<unknown>){
  if(!snow343(role)||role===guild)throw held();
  let after='0';
  const ids:string[]=[];
  for(let i=0;i<7;i++){
    const page=await read(after);
    if(!Array.isArray(page)||page.length>1000)throw held();
    for(const item of page){
      if(!obj(item)||!obj(item.user)||!snow343(item.user.id)||BigInt(item.user.id)<=BigInt(after))throw held();
      after=item.user.id;
      if(item.user.bot===true)continue;
      const checked=member(item,after);
      if(checked.ok&&checked.roles.includes(role))ids.push(after);
    }
    if(page.length<1000)return ids;
  }
  throw held();
}

export async function roleMembers403(env:Env,role:string){
  return members403(role,after=>rest<unknown>(env,'GET','/guilds/'+guild+'/members?limit=1000&after='+after,undefined,1)).catch(()=>{throw held();});
}
