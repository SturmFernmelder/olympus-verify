import {OpsInput343,type OpsView343} from './raid-ops-types343';

// Keep the command names people already know. Destinations are looked up in
// the viewer's actual menu on every read. Search never executes an operation.
export const equivalents403:Record<string,string[]>={
  invites:['add','copy signups'],advanced:['advanced set','advanced show','advanced reset'],
  serverapi:['apikey refresh','apikey show'],feeds:['calendarkey show','usersettings apikey refresh','usersettings apikey show'],
  quick:['createv2'],vocabulary:['custom classes','custom names','custom role','custom specs','custom title'],
  profilefile:['custom export','custom import'],datecleanup:['delete','recover event'],dkp:['dkp reset'],
  mirror:['embed create','embed edit','mirror'],layout:['embed show'],board:['eventcreator create','eventcreator edit'],
  explorer:['sort','export'],itemlookup:['item'],ping403:['ping'],myrole:['reactionrole buttons','reactionrole dropdown','reactionrole reactions','recover reactions','settings remove_reactions set'],
  rooms:['reactionrole reset'],reminders:['reminders'],seatcleanup:['remove'],draw:['rollgenerator'],
  prefs:['settings language set'],lockouts:['settings lockouts'],
  notices:['settings notification_roles set','settings notification_roles reset','settings notification_settings set','settings notification_settings reset'],
  softres:['softres'],timers:['timer create','timer delete','timer overview'],unsigned:['unsigned list']
};
const extras:Record<string,string[]>={
  clients:['export','softres'],profiles:['createv2','custom title'],presets:['custom export','custom import'],
  settings:['settings language set'],dkp:['dkp add','dkp remove','dkp show'],history:['export'],
  reminders:['settings notification_settings set'],layout:['embed create','embed edit'],labels:['custom role'],
  rooms:['reactionrole buttons','reactionrole reactions'],feeds:['settings notification_settings set'],
  settingsfile:['advanced show','advanced reset','advanced set']
};
export const hints403=(key:string)=>[...(equivalents403[key]??[]),...(extras[key]??[])];
const normalize=(s:string)=>s.toLowerCase().trim().replace(/^\/?(?:raid\s+)?/,'').replace(/[_\s-]+/g,' ');
type Entry={key:string;label:string};
export function findTool403(tools:Entry[],value:string,query?:string):OpsView343{
  const title='Find a raid command';
  if(value==='view')return {title,form:true,lines:[
    'Enter a familiar command or task, for example /copy signups, /timer overview, /reactionrole or /item.',
    'Choose a result to open the tool privately. Your original signups stay in place.'
  ]};
  const term=normalize(query??'');
  if(value!=='form'||!term||term.length>80)throw new OpsInput343('Enter a command or part of a tool name.');
  const matches=tools.flatMap(t=>{
    if(t.key==='find403')return [];
    const names=[...hints403(t.key).map(s=>'/'+s),t.label];
    const rank=(v:string)=>normalize(v)===term?0:normalize(v).startsWith(term+' ')?1:normalize(v).includes(term)?2:3;
    const best=names.sort((a,b)=>rank(a)-rank(b))[0]!;
    return rank(best)<3?[{...t,best,order:equivalents403[t.key]?.some(s=>normalize(s)===term)?-1:rank(best)}]:[];
  }).sort((a,b)=>a.order-b.order).slice(0,5);
  return {title,form:true,lines:matches.length?matches.map(t=>t.best===t.label?t.label:t.best+' → '+t.label):
    ['No matching tool for this date and your current permissions. Try a shorter phrase.'],jump:matches.map(t=>t.key)};
}
