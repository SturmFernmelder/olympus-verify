import type {Env} from './env';
import type {GuildActor219} from './guild-command-authority219';
import {discordCommandOwner225} from './discord-command-owner225';
import {browserEventId340} from './raid-web-authority340';
import {createCalendar219} from './guild-calendar219';
import {forumEnabled342,forumOperation342,targetedForumSlot414} from './raid-forum342';
import {forumPreview342} from './raid-forum-provider342';
import {localLabel380} from './raid-zones380';
import {configureSeries336,nextSeries336,seriesView336} from './raid-series336';
import {secondsToIso} from './community-time';
export {isTargeted414} from './raid-targeted-marker414';

type Date414={title:string;starts:number;minutes:number;size:number;weekly:boolean;operation:string;details:string};
const zone='America/Chicago';

// The signed Titan confirmation covers one calendar date, one silent signup
// thread, and (when requested) weekly repeats. No poll responses enter the
// public event. The ordinary RSVP and organizer seat controls remain separate.
export async function scheduleTargeted414(env:Env,a:GuildActor219,d:Date414):Promise<{id:string;forum:string;weekly:boolean}>{
 if(!discordCommandOwner225(env,a.id,env.GUILD_ID)||!forumEnabled342(env))throw Error('Open the owner raid planner with signup posts enabled.');
 const id=await browserEventId340(env,a,d.operation);
 forumPreview342({id,revision:1,title:d.title,starts_at:d.starts,duration_min:d.minutes});
 const due=await targetedForumSlot414(env);
 if(due>d.starts-300&&!await env.DB.prepare('SELECT 1 FROM site_settings WHERE key=?1').bind('raid-forum342:'+id).first())
   throw Error('There is no free signup posting time before this raid.');
 const event=await createCalendar219(env,a,{title:d.title,details:d.details,starts:secondsToIso(d.starts),minutes:d.minutes,capacity:d.size},
   {webOperation:d.operation,source:{basic:true,targeted414:d.weekly?'weekly':'single'}});
 if(event.id!==id||event.publication_closed)throw Error('Review this raid before scheduling a signup post.');
 const preview=await forumOperation342(env,a,id,1,{action:'forumPreview',due},true);
 const forum=preview.state==='none'&&preview.token?
   (await forumOperation342(env,a,id,1,{action:'forumSchedule',due,token:preview.token},true)).state:preview.state;
 if(!d.weekly||!['queued','claimed','posted'].includes(forum))return {id,forum,weekly:false};
 // A replay can arrive after rollover, or after an organizer deliberately
 // stopped the series. Never reset the clock, enable it again or post twice.
 const {s}=await seriesView336(env,a,id);
 if(s)return {id,forum,weekly:s.status==='active'&&s.revision===1&&s.zone===zone&&s.weeks===1&&
   s.publication?.days===7&&s.publication.time==='12:00'};
 const wall=localLabel380(d.starts,zone).replace(' ','T');
 const next=nextSeries336({wall,zone,weeks:1},d.starts);
 await configureSeries336(env,a,id,1,0,{zone,wall:next.wall,weeks:1},true);
 return {id,forum,weekly:true};
}
