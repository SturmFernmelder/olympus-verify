import type {Env} from './env';
import {now} from './db';
import {communityFeatures} from './community-context';
import {OLYMPUS_FOREVER_ID,validForeverInstall} from './forever-discord';
import {currentGuildActor219,type GuildActor219} from './guild-command-authority219';
import type {CalendarEvent219} from './guild-calendar219';
import {retainedRaidOrganizer331} from './guild-roster-decisions307';
import {OpsInput343,type OpsForm343,type OpsView343} from './raid-ops-types343';
import {board343,boardForm343} from './raid-board343';
import {resources343} from './raid-resources343';
import {recurring343,recurringForm343} from './raid-recurring343';
import {templates343,templatesForm343} from './raid-templates343';
import {lockouts343,lockoutsForm343} from './raid-lockouts343';
import {bosses357,bossesForm357} from './raid-bosses357';
import {signupImport343,signupImportForm343} from './raid-import343';
import {connections343,connectionsForm343,exchange343,exchangeForm343} from './raid-loot343';
import {reserve343,reserveForm343} from './raid-reserves343';

import {timers345,timersForm345} from './raid-timers345';
import {history345} from './raid-history345';
import {draw345,drawForm345} from './raid-draw345';
import {readiness344,ping403} from './raid-readiness344';
import {unsigned344,unsignedForm344} from './raid-unsigned344';

import {webhooks348} from './raid-webhooks348';
import {dkp348,dkpForm348} from './raid-points-dkp348';
import {feeds348} from './raid-feeds348';
import {prefs348,prefsForm348,defaults348,defaultsForm348} from './raid-preferences348';
import {discordCommandOwner225} from './discord-command-owner225';
import {extraRoster354} from './raid-roster354';
import {settingsFile354,settingsForm354} from './raid-settings354';
import {categories354,categoriesForm354,signupLabels354} from './raid-categories354';
import {quick354,quickForm354} from './raid-profiles349';
import {absence354,notifications354,policyForm354} from './raid-notify354';
import {myRole354} from './raid-resources343';
import {brand348,brandForm354} from './raid-brand348';
import {layout348,layoutForm348} from './raid-layout348';
import {explorer348} from './raid-explorer348';
import {native349} from './raid-native349';
import {archive349,archiveForm354} from './raid-archive349';
import {clients350,clientsForm350} from './raid-clients350';
import {review350} from './raid-review350';
import {profiles349,profilesForm349,profileFile350,profileFileForm350} from './raid-profiles349';
import {exchange349,exchangeForm349} from './raid-exchange349';
import {rollover349} from './raid-rollover349';
import {reminders355,remindersForm355} from './raid-reminders355';
import {mirror355,mirrorForm355} from './raid-board355';
import {advanced355,advancedForm355} from './raid-advanced355';
import {serverApi355} from './raid-feeds348';
import {serverHooks355} from './raid-webhooks348';
import {softRes355,softResForm355} from './raid-reserves343';
import {groups356,groupSettings356,groupForm356} from './raid-groups356';
import {reference356,referenceForm356} from './raid-reference356';
import {inbox356,notes356,notesForm356} from './raid-inbox356';
import {transition356,transitionMode356} from './raid-transition356';
import {access356,desks356,rooms356,roomsForm356} from './raid-desks356';

import {findTool403} from './raid-finder403';
type Tool={owner?:boolean;key:string;label:string;staff?:boolean;form?:OpsForm343;run:typeof board343};
// Append-only indices. Discord returns the tool index on actor-bound private controls.
export const tools343:Tool[]=[
 {key:'transfer',label:'Bring my Raid-Helper RSVP',run:signupImport343,form:signupImportForm343},
 {key:'lockouts',label:'Instance lockouts',run:lockouts343,form:lockoutsForm343},
 {key:'links',label:'SoftRes & Warcraft Logs',run:connections343,form:connectionsForm343},
 {key:'reserves',label:'Reserves & Gargul',run:reserve343,form:reserveForm343},
 {key:'posts',label:'Recurring signup posts',run:recurring343,staff:true,form:recurringForm343},
 {key:'board',label:'Upcoming raids board',run:board343,staff:true,form:boardForm343},
 {key:'rooms',label:'Temporary role & voice',run:resources343,staff:true},
 {key:'presets',label:'Advanced templates',run:templates343,staff:true,form:templatesForm343},
 {key:'compare',label:'Compare external roster',run:exchange343,staff:true,form:exchangeForm343},
 {key:'readiness',label:'Check raid readiness',run:readiness344,staff:true},
 {key:'unsigned',label:'Missing replies',run:unsigned344,staff:true,form:unsignedForm344},
 {key:'timers',label:'Raid timers',run:timers345,form:timersForm345},
 {key:'history',label:'Raid history & CSV',run:history345,staff:true},
 {key:'draw',label:'Dice & seat draw',run:draw345,form:drawForm345},
 {key:'dkp',label:'DKP adjustments',run:dkp348,form:dkpForm348,staff:true},
 {key:'feeds',label:'Calendar & API keys',run:feeds348},
 {key:'webhook',label:'Signed raid webhook',run:webhooks348,staff:true},
 {key:'prefs',label:'My raid preferences',run:prefs348,form:prefsForm348},
 {key:'settings',label:'Forever raid defaults',run:defaults348,form:defaultsForm348,staff:true,owner:true},
 {key:'brand',label:'Forever bot appearance',run:brand348,form:brandForm354,staff:true,owner:true},
 {key:'explorer',label:'Roster explorer',run:explorer348,staff:true},
 {key:'layout',label:'Raid card designer',run:layout348,form:layoutForm348,staff:true},
 {key:'native',label:'Discord Scheduled Event',run:native349,staff:true},
 {key:'archive',label:'Archive signup thread',run:archive349,form:archiveForm354,staff:true},
 {key:'profiles',label:'Creation profiles',run:profiles349,form:profilesForm349,staff:true},
 {key:'exchange',label:'Import or export my RSVP',run:exchange349,form:exchangeForm349},
 {key:'rollover',label:'Series and signup status',run:rollover349,staff:true},
 {key:'review',label:'RSVP & attendance review',run:review350,staff:true},
 {key:'profilefile',label:'Import or export a raid profile',run:profileFile350,form:profileFileForm350,staff:true},
 {key:'clients',label:'Check client files',run:clients350,form:clientsForm350,staff:true},
 ...extraRoster354,
 {key:'vocabulary',label:'Roster categories',run:categories354,form:categoriesForm354,staff:true},
 {key:'quick',label:'Quick raid creator',run:quick354,form:quickForm354,staff:true},
 {key:'myrole',label:'My temporary role',run:myRole354},
 {key:'notices',label:'Raid notification defaults',run:notifications354,form:policyForm354,staff:true,owner:true},
 {key:'absence',label:'My absence',run:absence354},
 {key:'labels',label:'Signup by category',run:signupLabels354},
 {key:'settingsfile',label:'Review & transfer defaults',run:settingsFile354,form:settingsForm354,staff:true,owner:true},
 {key:'mirror',label:'Live raid card',staff:true,run:mirror355,form:mirrorForm355},
 {key:'advanced',label:'Advanced raid settings',run:advanced355,form:advancedForm355,staff:true},
 {key:'serverapi',label:'Forever calendar API',run:serverApi355,staff:true},
 {key:'serverhooks',label:'Forever webhooks',run:serverHooks355,staff:true,owner:true},
 {key:'softres',label:'SoftRes bridge',run:softRes355,form:softResForm355},
 {key:'reminders',label:'Raid reminders',run:reminders355,form:remindersForm355,staff:true},
 {key:'access',label:'My raid access',run:access356},
 {key:'inbox',label:'My raid inbox',run:inbox356},
 {key:'notes',label:'Welcome & RSVP notes',run:notes356,form:notesForm356,staff:true},
 {key:'reference',label:'Raid links & my lists',run:reference356,form:referenceForm356},
 {key:'groups',label:'My raid permissions & prep',run:groups356},
 {key:'grouproles',label:'Forever permission groups',run:groupSettings356,form:groupForm356,staff:true,owner:true},
 {key:'desks',label:'Raid workspaces',run:desks356,staff:true},
 {key:'desksadmin',label:'Forever workspace rooms',run:rooms356,form:roomsForm356,staff:true,owner:true},
 {key:'transition',label:'Raid-Helper transition',run:transition356,staff:true,owner:true},
 {key:'bosses',label:'Boss progression',run:bosses357,form:bossesForm357},
 {key:'fill394',label:'Find raid fill-ins',run:async(env,a,e,value)=>(await import('./raid-fill394')).fill394(env,a,e,value),staff:true},
 {key:'ping403',label:'Raid service response times',run:ping403},
 {key:'find403',label:'Find a raid command',form:{title:'Find a raid command',fields:[['query','Command or task (e.g. /item)',80,true]]},
  run:async(env,a,e,v,f)=>findTool403(await available356(env,a,!!await retainedRaidOrganizer331(env,a,e,6),e),v,f.query)}
];
export const visible348=(env:Env,a:GuildActor219,t:Tool,staff:boolean)=>
  (!t.staff||staff)&&(!t.owner||discordCommandOwner225(env,a.id,env.GUILD_ID));
export async function available356(env:Env,a:GuildActor219,staff:boolean,event?:CalendarEvent219){
 // Keep ordinary planning available if an optional transfer setting is unreadable.
 const local=await transitionMode356(env).catch(()=>'local')==='local';
 const fill=staff&&event&&await (await import('./raid-fill394')).fillAvailable394(env,event);
 return tools343.filter(t=>visible348(env,a,t,staff)&&(!local||t.key!=='transfer')&&(fill||t.key!=='fill394'));
}
function invalid():never{throw new OpsInput343('Open Raid operations again and choose a current option.');}
export async function operations343(env:Env,a:GuildActor219,e:CalendarEvent219,key:unknown,value:unknown,input:unknown){
 if(!validForeverInstall(env)||a.guild!==OLYMPUS_FOREVER_ID||!communityFeatures(env).has('events')||
    e.retain_until<=now()||!await currentGuildActor219(env,a))invalid();
 const t=tools343.find(x=>x.key===key);
 if(!t||!visible348(env,a,t,true)||typeof value!=='string'||!value||value.length>100||!input||typeof input!=='object'||Array.isArray(input))invalid();
 if(t.staff&&!await retainedRaidOrganizer331(env,a,e,6))throw new OpsInput343('Only a current organizer can manage these controls.');
 const fields:Record<string,string>={};
 if(value==='form'){
   if(!t.form||Object.keys(input).length!==t.form.fields.length)invalid();
   for(const [id,label,n,required] of t.form.fields){
     const v=(input as Record<string,unknown>)[id];
     if(!Object.hasOwn(input,id)||typeof v!=='string'||v.length>n||required&&!v.trim())throw new OpsInput343('Check this field and its length — '+label);
     fields[id]=v.trim();
   }
 }else if(Object.keys(input).length)invalid();
 const v:OpsView343=await t.run(env,a,e,value,fields);
 if(!await currentGuildActor219(env,a))invalid();
 // A jump only opens another authorized tool. Resolve its index here rather
 // than accepting a client-selected URL or an action from a stored setting.
 const shortcuts=v.jump?.length?(await available356(env,a,t.staff===true||!!await retainedRaidOrganizer331(env,a,e,6),e))
   .filter(target=>v.jump!.includes(target.key)).sort((x,y)=>v.jump!.indexOf(x.key)-v.jump!.indexOf(y.key)).slice(0,5)
   .map(target=>({key:target.key,label:target.label,page:tools343.indexOf(target)+1})):undefined;
 return {...v,shortcuts,definition:v.form?t.form:undefined};
}
