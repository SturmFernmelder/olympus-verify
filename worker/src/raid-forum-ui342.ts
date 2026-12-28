import {discordDate397} from './raid-server-time394';
import type { Env } from './env';
import type { GuildActor219 } from './guild-command-authority219';
import type { CalendarEvent219 } from './guild-calendar219';
import type { HubAnswer222, HubRow222 } from './raid-hub222';
import { now } from './db';
import { forumOperation342 } from './raid-forum342';

function utcMinute(input:string) {
  const iso=input.replace(' ','T')+':00.000Z';
  const at=Date.parse(iso);
  if(!/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(input)||!Number.isFinite(at)||new Date(at).toISOString()!==iso)
    throw Error('Use a real UTC date and time in YYYY-MM-DD HH:mm format.');
  return at/1000;
}

// Opening the modal and submitting a time are previews only. The single-option
// select carries the server-issued confirmation bound to this exact posting.
export async function forumUi342(env:Env,a:GuildActor219,e:CalendarEvent219,action:string,until:number,value:string):Promise<HubAnswer222> {
  if(until<=now()||until>a.deadline)throw Error('Open this event again to refresh the private controls.');
  const input:Parameters<typeof forumOperation342>[4]={action:'forumPreview'};
  if(action==='forumwhen')input.due=utcMinute(value);
  if(action==='forumqueue'){
    const match=/^(\d{10}):([a-zA-Z0-9_-]{43})$/.exec(value);
    if(!match)throw Error('Choose the confirmation on the current preview.');
    input.action='forumSchedule';input.due=Number(match[1]);input.token=match[2]!;
  }
  if(action==='forumclear'){
    if(!/^[a-zA-Z0-9_-]{43}$/.test(value))throw Error('Open the current signup post before cancelling.');
    input.action='forumCancel';input.token=value;
  }
  if(input.due!==undefined&&(input.due<now()+300||input.due>e.starts_at-300||input.due>=e.signup_cutoff))
    throw Error('Choose at least five minutes from now, before signups close and at least five minutes before the raid.');
  const v=await forumOperation342(env,a,e.id,e.revision,input);
  const rows:HubRow222[]=[];
  const id=(cmd:string)=>['r222',a.id,until,cmd,e.id,e.revision,1].join(':');
  const buttons:HubRow222['components']=[{type:2,style:2,label:'Event details',custom_id:id('event')}];
  const confirm=(cmd:string,placeholder:string,label:string,choice:string)=>rows.push({type:1,components:[
    {type:3,custom_id:id(cmd),placeholder,min_values:1,max_values:1,options:[{label,value:choice}]}
  ]});
  const choosing=v.state==='none'&&input.action==='forumPreview'&&input.due!==undefined;
  const due=choosing?input.due:v.due;
  const status=v.refreshing?'Update pending. Olympus checks the original post every five minutes. Use /raid hub while it catches up. Your signup stays on the calendar.':{
    none:v.paired?'There is a Raid-Helper connection on file. Open Bring my Raid-Helper RSVP to check the source or disconnect a moved date.':choosing?'Preview only. Confirm below to schedule one new thread.':action==='forumclear'?'The scheduled post was cancelled. The raid is unchanged.':'No signup post scheduled.',
    queued:'Scheduled for this raid only. Check back here for the result.',
    stale:v.readOnly?'This posting needs staff review. Ask a guild officer to check #raid-signups before retrying.':'This schedule is no longer valid. Cancel it and review this raid again before scheduling.',
    claimed:'Posting is in progress. Check again before taking any action.',
    posted:'Posted to #raid-signups.',
    refused:'Publication was refused. Check the forum permissions with a moderator.',
    unknown:'Delivery is uncertain. Check #raid-signups with a moderator before making another post.'
  }[v.state];
  const latest=60*Math.floor(Math.min(e.starts_at-300,e.signup_cutoff-1)/60);
  if(!v.readOnly&&v.state==='none'&&!v.paired&&e.status==='scheduled'&&!e.publication_closed&&latest>=now()+300){
    if(choosing)confirm('forumqueue','Confirm one #raid-signups post','Schedule this post for '+new Date(due!*1000).toISOString().slice(0,16).replace('T',' ')+' UTC',due+':'+v.token);
    buttons.push({type:2,style:2,label:choosing?'Change time…':'Choose post time…',custom_id:id('forumtime')});
  }
  if(!v.readOnly&&(v.state==='queued'||v.state==='stale'))confirm('forumclear','Cancel only this signup post','Cancel the scheduled post and keep the raid',v.token);
  if(v.state==='posted'&&v.url)buttons.push({type:2,style:5,label:'Open signup post',url:v.url});
  buttons.push({type:2,style:2,label:'Refresh status',custom_id:id('forum')});
  rows.push({type:1,components:buttons});
  const time=due?'\nPost time '+discordDate397(due)+' · <t:'+due+':R>':'';
  const guidance=v.readOnly||v.paired||v.state!=='none'?'':e.status!=='scheduled'||e.publication_closed||latest<now()+300?
    '\nThis raid has no time available for a new signup post.':
    '\nOlympus checks every five minutes. Choose at least five minutes ahead, by '+discordDate397(latest)+'. Check for a Raid-Helper post to avoid duplicates.';
  return {content:'**Forever · #raid-signups**\n'+status+time+'\nRaid starts '+discordDate397(e.starts_at)+'.'+guidance,
    embeds:v.name&&v.content&&(v.state==='none'||v.state==='queued')?[{title:v.name,description:v.content}]:[],components:rows};
}
