import type {Env} from './env';
import {reactionPost348} from './raid-forum342';
import {matchesStarter348,signedRoster382} from './raid-forum-provider342';
import {resourceRead,snow343} from './raid-resources343-provider';

// Keep inconclusive Discord reads distinct from authority or database failures.
export class ReactionUnavailable348 extends Error {}
const unavailable=()=>new ReactionUnavailable348('reaction_read_unavailable');

// Never interpret an incomplete page as a withdrawal. Reactors exist only for
// the duration of a check. They are never used to construct the signup list.
export async function readReactions348(env:Env,id:string,revision:number,thread:string){
  const post=await reactionPost348(env,id,revision);
  if(!post||post.thread!==thread)throw unavailable();
  const channel='/channels/'+thread, message=channel+'/messages/'+thread;
  const [t,m]=await Promise.all([resourceRead(env,channel),resourceRead(env,message)]);
  if(t.status!==200||m.status!==200||!matchesStarter348(post.event,thread,t.value,m.value)||!await signedRoster382(env,post.event,m.value))throw unavailable();
  const reactions=(m.value as {reactions?:{emoji?:{name?:string;id?:string|null};count_details?:{normal?:number}}[]}).reactions;
  if(reactions!==undefined&&!Array.isArray(reactions))throw unavailable();
  const matches=reactions?.filter(r=>r?.emoji?.name==='✅'&&r.emoji.id==null);
  if(matches&&matches.length>1)throw unavailable();
  const total=matches?.[0]?.count_details?.normal;
  if(total!==undefined&&(!Number.isSafeInteger(total)||total<0))throw unavailable();
  let seen=0;
  const ids=new Set<string>();
  let last='';
  for(let page=0;page<6;page++){
    const r=await resourceRead(env,message+'/reactions/%E2%9C%85?type=0&limit=20'+(last?'&after='+last:''));
    if(r.status!==200||!Array.isArray(r.value)||r.value.length>20)throw unavailable();
    for(const u of r.value){
      if(!u||!snow343(u.id)||last&&BigInt(last)>=BigInt(u.id))throw unavailable();
      last=u.id;seen++;
      if(u.bot===undefined||u.bot===false)ids.add(u.id);
      else if(u.bot!==true)throw unavailable();
    }
    if(r.value.length<20){
      if(total!==undefined&&total!==seen)throw unavailable();
      return ids;
    }
  }
  throw unavailable();
}
