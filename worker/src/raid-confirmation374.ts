import {discordDate397} from './raid-server-time394';
/** Only the private, signed-in reader gets a seat button. A copied control
 * cannot outlive its account, privacy generation, event revision or offer. */
import type {Env} from './env';
import type {CalendarEvent219} from './guild-calendar219';
import type {GuildActor219} from './guild-command-authority219';
import type {Interaction} from './discord';
import {now} from './db';
import {OLYMPUS_FOREVER_ID} from './forever-discord';
import {sign,verify} from './site-core';
import {myOffer374} from './raid-offers374';

const purpose='raid-confirm-seat374';
const stamp=(a:GuildActor219,body:string)=>JSON.stringify([a.guild,a.id,a.birth,a.version,a.generation,body]);
export const isConfirm374=(i:Interaction)=>i.data?.custom_id?.startsWith('r222:c:')===true;
export async function parseConfirmation374(env:Env,a:GuildActor219,i:Interaction){
 const m=/^(r222:c:([A-Za-z0-9_-]{22}):([0-9a-z]{1,6}):([0-9a-z]{1,11}):([0-9a-z]{1,7})):([A-Za-z0-9_-]{42}[AEIMQUYcgkosw048])$/.exec(i.data?.custom_id??'');
 if(!m||i.type!==3||i.data?.component_type!==2||a.guild!==OLYMPUS_FOREVER_ID||i.guild_id!==a.guild||
    !await verify(env.COOKIE_SECRET,purpose,stamp(a,m[1]!),m[6]!))throw Error('Open your own seat offer in /raid hub.');
 const until=parseInt(m[5]!,36),revision=parseInt(m[3]!,36),offer=parseInt(m[4]!,36);
 if(until<=now()||until>a.deadline||revision<1||!Number.isSafeInteger(offer)||offer<1)
   throw Error('This seat button has expired. Open /raid hub to check your offer.');
 return {id:m[2]!,revision,until,offer,action:'seat',page:1,target:undefined};
}
export async function offerControl374(env:Env,a:GuildActor219,e:CalendarEvent219){
 if(a.guild!==OLYMPUS_FOREVER_ID||e.status!=='scheduled'||e.starts_at<=now()||e.my_earlier||
    e.my_answer!=='tentative'||e.my_decision!=='accepted')return null;
 const offer=await myOffer374(env,a,e.id);
 if(!offer)return null;
 if(offer.expired||offer.deadline<=now())return {text:'Your confirmation window has closed. Check the standby list with the organizer.',control:null};
 const body=['r222','c',e.id,e.revision.toString(36),offer.revision.toString(36),Math.min(a.deadline,offer.deadline).toString(36)].join(':');
 const custom_id=body+':'+await sign(env.COOKIE_SECRET,purpose,stamp(a,body));
 return {text:'**Seat offered** · '+(offer.needsApplication?'Complete your missing raid details, then confirm by ':'Confirm by ')+discordDate397(offer.deadline,'f')+' (<t:'+offer.deadline+':R>) or move to standby. Choose Absent to withdraw.',
   control:{type:2 as const,style:3,label:offer.needsApplication?'Complete and confirm':'Confirm my seat',custom_id}};
}
