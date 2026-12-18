import type { Env } from './env';
import { refusal, type CommunityContext } from './community-context';
import { apiJson, securityHeaders } from './site-core';
import { currentGuildActor219, type GuildActor219 } from './guild-command-authority219';
import { captureWebRaidPlanner340, originalWebRaidPlanner340, webPlannerScope340 } from './raid-web-authority340';
import { privateReminders392 } from './raid-legacy-view392';
import { plannerPolls340 } from './raid-availability331';
import { personalConflicts340 } from './raid-conflicts330';
import { preparationCatalog340 } from './guild-utilities219';
import { plannerFile340,calendarKind341 } from './raid-exports331';

const path = '/api/community/raid-planner/tools';
const eventId = /^[a-zA-Z0-9_-]{22}$/;
type Download = {kind:'guild'|'guildatt'|'team'|'teamatt'; event:string};
const unavailable = () => apiJson({error:'planner_read_unavailable',message:'The current raid information could not be confirmed. Try again.'},503);
const invalid = () => apiJson({error:'invalid_raid_tool'},400);

function rosterRequest(params:URLSearchParams):Download|null {
  const scope=params.get('scope'), event=params.get('event'), format=params.get('format');
  if((scope!=='guild'&&scope!=='team') || !event || !eventId.test(event) ||
     (format!=='roster'&&format!=='attendance')) return null;
  return {kind:format==='roster'?scope:scope==='guild'?'guildatt':'teamatt',event};
}

function download(content:string,filename:string,mime:string) {
  return new Response(content,{headers:securityHeaders(new Headers({
    'Content-Type':mime+'; charset=utf-8', 'Content-Disposition':'attachment; filename="'+filename+'"'
  }))});
}

/** The site router supplies its ordinary website session. This endpoint only reads. */
export async function handleRaidPlannerTools340(request:Request, env:Env, ctx:CommunityContext):Promise<Response> {
  const url=new URL(request.url), params=url.searchParams;
  if(url.pathname!==path) return apiJson({error:'not_found'},404);
  if(request.method!=='GET') return apiJson({error:'method_not_allowed'},405,{Allow:'GET'});
  if(!ctx.features.has('events')) return apiJson({error:'feature_disabled'},503);
  if(!ctx.capabilities.confirmedGuildData || !ctx.subject) return refusal(env,request,'confirmedGuildData');
  const view=params.get('view');
  const fields=view==='roster'?['view','event','format','scope']:view==='calendar'&&params.has('alerts')?['view','alerts']:['view'];
  const calendarMode=params.get('alerts')??'calendar';
  if(!calendarKind341(calendarMode))return invalid();
  if(Array.from(params.keys()).some(k=>!fields.includes(k)) || fields.some(k=>params.getAll(k).length!==1) ||
     !view || !['polls','conflicts','preparation','calendar','roster','pending'].includes(view)) return invalid();
  const roster=view==='roster'?rosterRequest(params):null;
  if(view==='roster'&&!roster) return invalid();
  let actor:GuildActor219;
  try {
    actor=await captureWebRaidPlanner340(env,ctx);
  } catch {
    return apiJson({error:'planner_access_unconfirmed',message:'Access requires a current verified guild character and membership in Olympus Forever. Check your sign-in and try again.'},403);
  }
  try {
    let response:Response;
    if(roster) {
      const csv=await plannerFile340(env,actor,ctx,roster.kind,roster.event);
      response=download(csv,'olympus-'+params.get('scope')+'-'+params.get('format')+'-'+roster.event+'.csv','text/csv');
    } else if(view==='calendar') {
      response=download(await plannerFile340(env,actor,ctx,calendarMode,'-'),'olympus-my-raids.ics','text/calendar');
    } else if(view==='pending') {
      // No account, date or source selector. A session change in another tab
      // must not place its private result on the previous account's home page.
      const pending=await privateReminders392(env,actor);
      response=apiJson({account:actor.id,viewer:await webPlannerScope340(env,actor),pending});
    } else if(view==='polls') {
      response=apiJson(await plannerPolls340(env,actor));
    } else if(view==='conflicts') {
      response=apiJson(await personalConflicts340(env,actor));
    } else {
      response=apiJson({items:await preparationCatalog340(env,actor)});
    }
    if(!await currentGuildActor219(env,actor) || !originalWebRaidPlanner340(env,actor)) return refusal(env,request,'confirmedGuildData');
    return response;
  } catch (error) {
    const reason=error instanceof Error?error.message:'';
    if(reason==='Open the Forever raid announcement channel with your verified account.'||reason==='Your access changed. Reopen the planner.') {
      return apiJson({error:'poll_access_unconfirmed',message:'Olympus could not confirm that you can read the Forever raid announcement channel and its message history. Check your channel access and try again.'},403);
    }
    if(roster && ['Exporting this guild event requires its current organizer or a senior event manager.',
       'Current team organizer access is required.','Only a current manager of this team can export its roster.',
       'Choose a current guild event.'].includes(reason)) {
      return apiJson({error:'roster_export_held',message:'Open the current raid with an account authorized to manage its roster.'},403);
    }
    if(roster && reason==='Attendance export requires a started raid and enabled attendance.') {
      return apiJson({error:'attendance_unavailable',message:'Attendance can be downloaded after the raid starts when attendance tracking is enabled.'},409);
    }
    return unavailable();
  }
}
