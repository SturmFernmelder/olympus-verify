/** Self-service, one item per confirmed RSVP. No third-party credential or
 * remote write. The raid's organizer can copy an accepted-roster snapshot. */
import type {Env} from './env';
import type {CalendarEvent219} from './guild-calendar219';
import {guildActorBatch219,guildActorFence219,currentGuildActor219,type GuildActor219} from './guild-command-authority219';
import {retainedRaidOrganizer331} from './guild-roster-decisions307';
import {eventParticipantSql226} from './guild-event-owner226';
import {OpsInput343,type OpsForm343,type OpsView343} from './raid-ops-types343';
import {itemLink354,personalSoftRow354,softHeader354} from './raid-items354';
import {communityFeatures,randomToken} from './community-context';
import {validateName} from './community-names';
import {OLYMPUS_FOREVER_ID,FOREVER_RAID_CHANNEL,validForeverInstall} from './forever-discord';
import {sign} from './site-core';
import {cutoffSql332} from './raid-signup-deadline332';
import {connections343,softResRow349} from './raid-loot343';
import {ownReserve343} from './raid-reserve-data343';
import {reserveKey343} from './raid-reserve-intent343';
import {now} from './db';

export const reserveForm343:OpsForm343={title:'Reserve one raid item',fields:[
  ['item','Item ID, WoW link or personal SoftRes CSV',4000,true],
  ['character','Verified character if absent from RSVP',40,false]
]};
const title='Item reserves';
const changed=()=>new OpsInput343('Your signup or reserve changed. Open the current raid and review your item.');
const marker="json_extract(h.fields,'$[0]')='reserve343'";
const current=`e.id=?1 AND e.revision=?2 AND e.starts_at=?3 AND e.op_id NOT LIKE 'team316:%'
  AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)
  AND e.status='scheduled' AND e.retain_until>unixepoch() AND e.ends_at>unixepoch()`;
const yes=`s.status='yes' AND s.rsvp_starts_at=e.starts_at AND d.class_name IS NOT NULL`;
const character=`c.discord_id=s.discord_id AND c.status='member' AND c.verified_at>0
  AND NOT EXISTS(SELECT 1 FROM characters other WHERE other.guid=c.guid AND other.discord_id<>s.discord_id)`;
type Row={player:string;sr:number;starts:number;label:string|null;key:string|null;write:string|null;cls:string;
  name:string;proofKey:string;guid:string|null;bound:number;verified:number;fields:string|null;decision:string|null};

// Never persist a character name, Discord ID or GUID in the event metadata.
// Re-prove the exact character from the actor's current keeper rows on export.
function valid(r:Row){
  if(!r.name)return false;
  const name=validateName(r.name);
  if(!name.ok||name.proofKey!==r.proofKey)return false;
  if(r.label===null)return r.key===null;
  const signup=validateName(r.label);
  return signup.ok&&signup.key===r.key&&r.key===name.key;
}
async function receipt(env:Env,e:CalendarEvent219,r:Row,item:number){
  const intent=await reserveKey343(env,e.id,r.player,r.key);
  const proof=await sign(env.COOKIE_SECRET,'raid-reserve343',JSON.stringify([e.id,r.player,intent,r.starts,r.cls,
    r.name,r.guid,r.bound,r.verified,item]));
  return JSON.stringify(['reserve343',intent,r.starts,r.cls,item,proof]);
}
async function matches(env:Env,e:CalendarEvent219,row:Row){
  const record=ownReserve343(row.fields);
  return record&&valid(row)&&row.fields===await receipt(env,e,row,record.itemId)?record.itemId:null;
}

async function candidates(env:Env,a:GuildActor219,e:CalendarEvent219,exporting:boolean){
  const manager=exporting?await retainedRaidOrganizer331(env,a,e,6):null;
  if(exporting&&!manager)throw new OpsInput343('Only this raid’s current organizers can export accepted reserves.');
  // Preserve a count of held accepted choices even if the class, character,
  // start or verification no longer matches. No held character is exported.
  const filter=manager?`s.status='yes' AND s.decision='accepted' AND h.id IS NOT NULL AND (${manager.sql})`:'s.discord_id=?5 AND c.name IS NOT NULL';
  const [data]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT s.discord_id player,s.revision sr,s.rsvp_starts_at starts,
     s.character_name label,s.character_key AS key,s.write_nonce AS "write",d.class_name cls,c.name,c.name_key proofKey,
     c.guid,c.bound_at bound,c.verified_at verified,h.fields,s.decision
   FROM community_events e JOIN community_event_signups s ON s.event_id=e.id
   LEFT JOIN raid_signup_details333 d ON d.event_id=s.event_id AND d.discord_id=s.discord_id
   LEFT JOIN characters c ON ${character} AND ${yes} AND ${eventParticipantSql226(env,'s.discord_id')}
   LEFT JOIN community_event_changes h ON h.event_id=e.id AND h.actor=s.discord_id AND ${marker}
   WHERE ${current} AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=s.discord_id AND j.state<>'complete')
     AND ?4>unixepoch() AND ${guildActorFence219(env,a,5)} AND ${filter}
   ORDER BY s.discord_id,c.name_key LIMIT 501`)
    .bind(e.id,e.revision,e.starts_at,a.deadline,a.id,...(manager?.values??[]))]);
  if(!data||data.results.length>500)throw new OpsInput343('Too many character matches to confirm this list. No partial export was made.');
  return data.results as Row[];
}

function resolve(rows:Row[],fields:Record<string,string>){
  if(!/^[1-9]\d{0,6}$/.test(fields.item??''))throw new OpsInput343('Enter a positive item ID of up to seven digits.');
  const name=validateName(fields.character?.trim()||rows[0]?.label);
  if(!name.ok)throw new OpsInput343('Enter the full verified name of your raid character.');
  const r=rows.find(x=>x.proofKey===name.proofKey&&valid(x)&&validateName(x.name).ok&&x.name.normalize('NFC').toLowerCase()===name.name.toLowerCase());
  if(!r)throw new OpsInput343('Match the verified guild character on your Yes signup and declare its class before reserving.');
  return r;
}
async function insert(env:Env,a:GuildActor219,e:CalendarEvent219,r:Row,item:string,review?:{once:string;until:number}){
  const proofKey=review?'raid-tools343:reserve-once354:'+review.once:'';
  const data=await receipt(env,e,r,Number(item));
  if(!ownReserve343(data))throw changed();
  const statement=env.DB.prepare(`INSERT INTO community_event_changes(event_id,actor,action,at,fields)
     SELECT e.id,s.discord_id,'updated',unixepoch(),?5 FROM community_events e
     JOIN community_event_signups s ON s.event_id=e.id AND s.discord_id=?4
     JOIN raid_signup_details333 d ON d.event_id=s.event_id AND d.discord_id=s.discord_id JOIN characters c ON ${character}
     WHERE ${current} AND ${yes} AND ${cutoffSql332()}>unixepoch() AND ${guildActorFence219(env,a,4)}
       AND s.revision=?6 AND s.write_nonce IS ?7 AND s.character_name IS ?8 AND s.character_key IS ?9 AND d.class_name=?10
       AND c.name_key=?11 AND c.name=?12 AND c.verified_at=?13 AND c.bound_at=?14 AND c.guid IS ?15
       AND NOT EXISTS(SELECT 1 FROM community_event_changes h WHERE h.event_id=e.id AND h.actor=s.discord_id AND ${marker})
       AND unixepoch()<?16 AND (?17='' OR NOT EXISTS(SELECT 1 FROM site_settings WHERE key=?17))`)
    .bind(e.id,e.revision,e.starts_at,a.id,data,r.sr,r.write,r.label,r.key,r.cls,r.proofKey,r.name,r.verified,r.bound,r.guid,review?.until??a.deadline,proofKey);
  const operations=[statement];
  // Block a replay even after the person clears the item. The short-lived
  // marker contains an independent random value and no participant data.
  if(review)operations.push(env.DB.prepare("INSERT INTO site_settings(key,value,updated_at) SELECT ?1,json_object('retain',?2),unixepoch() WHERE changes()=1")
    .bind(proofKey,review.until));
  const [write]=await guildActorBatch219(env,a,operations);
  if(write?.meta.changes!==1)throw changed();
}

// The CSV and private comparison must enforce the same current proof as Gargul.
export async function acceptedReserves350(env:Env,a:GuildActor219,e:CalendarEvent219){
  if(!validForeverInstall(env)||a.guild!==OLYMPUS_FOREVER_ID||env.FOREVER_RAID_CHANNEL_ID!==FOREVER_RAID_CHANNEL||
    !communityFeatures(env).has('events'))throw changed();
  const rows=await candidates(env,a,e,true),softreserves=[];
  const seen=new Set<string>(),names=new Set<string>();
  for(const r of rows){
    const id=await matches(env,e,r);
    if(!id)continue;
    const key=r.name.normalize('NFC').toLowerCase();
    if(seen.has(r.player)||names.has(key))throw new OpsInput343('Resolve duplicate character matches before exporting.');
    seen.add(r.player);names.add(key);
    softreserves.push({name:r.name,class:r.cls,items:[{id}],plusOnes:0,note:''});
  }
  if(!await currentGuildActor219(env,a))throw changed();
  return {softreserves,held:new Set(rows.map(r=>r.player)).size-seen.size};
}

// Gargul Classes/SoftRes.lua (662adb14): standard base64 of zlib JSON.
// hardreserves must be present even when empty. No other guild data leaves here.
async function gargul(env:Env,a:GuildActor219,e:CalendarEvent219,value:string):Promise<OpsView343>{
  const {softreserves,held}=await acceptedReserves350(env,a,e);
  const refresh={label:'Review item reserves',value:'view'};
  const warning=held?[held+' accepted reserve'+(held===1?' is':'s are')+' held and excluded. Review signup time, class, character and guild verification before importing.']:[];
  if(!softreserves.length)return {title,lines:[...warning,'No current reserves match accepted Yes signups.'],actions:[refresh]};
  const data=JSON.stringify({metadata:{id:'olympus-'+e.id,url:'https://discord.com/channels/'+a.guild+'/'+FOREVER_RAID_CHANNEL,
    discordUrl:'',raidStartsAt:e.starts_at,hidden:true},softreserves,hardreserves:[]});
  const packed=await new Response(new Response(data).body!.pipeThrough(new CompressionStream('deflate'))).arrayBuffer();
  const encoded=btoa(String.fromCharCode(...new Uint8Array(packed)));
  const page=3200,total=Math.ceil(encoded.length/page),part=value==='export'?1:Number(value.slice(1,3));
  const stamp=await sign(env.COOKIE_SECRET,'reserve-pages343',JSON.stringify([a.id,e.id,e.revision,encoded]));
  const token=(n:number)=>'p'+String(n).padStart(2,'0')+stamp;
  if(total>99||part<1||part>total||!Number.isSafeInteger(part)||value!=='export'&&value!==token(part)||!await currentGuildActor219(env,a))
    throw new OpsInput343('The export changed. Start a new export and discard the earlier parts.');
  return {title:'Gargul export · '+part+' of '+total,lines:[
    ...warning,softreserves.length+' accepted reserves. Keep this data with the raid organizer.',
    (total>1?'Join all parts in order without spaces or line breaks. ':'')+'Paste into /gl sr and check the names before importing.',
    'Check each item ID in your game version first. One unknown item can clear the list. Keep existing plus-ones when prompted.',
    'This export requests hidden reserves. Gargul may still announce the import or answer !sr. Check its settings before importing.'
  ],copy:encoded.slice((part-1)*page,part*page),actions:[...(part<total?[{label:'Copy next part',value:token(part+1)}]:[]),refresh]};
}

export async function reserve343(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,fields:Record<string,string>):Promise<OpsView343>{
  if(!validForeverInstall(env)||a.guild!==OLYMPUS_FOREVER_ID||env.FOREVER_RAID_CHANNEL_ID!==FOREVER_RAID_CHANNEL||
    !communityFeatures(env).has('events'))throw changed();
  if(value==='export'||value.startsWith('p'))return gargul(env,a,e,value);
  const rows=await candidates(env,a,e,false);
  const [data]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT h.id,h.fields FROM community_event_changes h
      JOIN community_events e ON e.id=h.event_id WHERE ${current} AND h.actor=?4 AND ${marker} LIMIT 2`)
    .bind(e.id,e.revision,e.starts_at,a.id)]);
  if(!data||data.results.length>1)throw changed();
  const old=data.results[0] as {id:number;fields:string}|undefined;
  const clear=old?'clear'+await sign(env.COOKIE_SECRET,'clear-reserve343',JSON.stringify([a.id,e.id,e.revision,old.id,old.fields])):null;
  const back=[{label:'Review item reserves',value:'view'}];
  const consent=/^take:([1-9]\d{0,6}):(\d{10}):([\w-]{22}):([\w-]{43})$/.exec(value);
  if(!old&&(value==='form'||consent)){
    const issue=async(r:Row,item:string,until:number,nonce:string)=>{
      const op=['take',item,until,nonce].join(':');
      return op+':'+await sign(env.COOKIE_SECRET,'reserve-import354',JSON.stringify([op,a.id,a.version,a.birth,a.generation,e.id,e.revision,e.starts_at,r]));
    };
    if(consent){
      const [,item,when,nonce]=consent,until=Number(when);
      if(until<=now()||until>a.deadline||until>now()+180)throw changed();
      let picked:Row|undefined;
      for(const r of rows)if(valid(r)&&value===await issue(r,item!,until,nonce!))picked=r;
      if(!picked)throw changed();
      await insert(env,a,e,picked,item!,{once:nonce!,until});
    }else if(/^[1-9]\d{0,6}$/.test(fields.item)){
      await insert(env,a,e,resolve(rows,fields),fields.item);
    }else{
      const link=fields.item.startsWith('|');
      const csv=link?null:personalSoftRow354(fields.item);
      const item=csv?.id??itemLink354(fields.item).id;
      const r=resolve(rows,{character:fields.character||csv?.name||'',item});
      if(e.signup_cutoff<=now()||csv&&(r.cls!==csv.cls||r.name.normalize('NFC').toLowerCase()!==csv.name.normalize('NFC').toLowerCase()))throw changed();
      return {title:'Review my item',lines:[r.name+' · '+r.cls+' · Item '+item,
        'Check the item ID in game before confirming. The organizer can export this reserve after acceptance. No signup or loot changes.'],
        actions:[{label:'Confirm my reserve',value:await issue(r,item,Math.min(now()+180,a.deadline),randomToken())},...back]};
    }
    return {title,lines:['Your item was saved. This does not assign loot. Export requires an accepted Yes signup.'],actions:back};
  }
  if(old&&value===clear){
    const [removed]=await guildActorBatch219(env,a,[env.DB.prepare(`DELETE FROM community_event_changes AS h
       WHERE h.id=?5 AND h.actor=?4 AND h.fields=?6 AND ${marker} AND ${guildActorFence219(env,a,4)}
       AND EXISTS(SELECT 1 FROM community_events e WHERE ${current} AND e.id=h.event_id)`)
      .bind(e.id,e.revision,e.starts_at,a.id,old.id,old.fields)]);
    if(removed?.meta.changes!==1)throw changed();
    return {title,lines:['Your item reserve was cleared. Your signup is unchanged.'],actions:back};
  }
  if(value==='mine'&&old){
    for(const r of rows){
      const id=await matches(env,e,r);
      if(id&&r.fields===old.fields&&/^\p{L}[\p{L}\p{M} '’\-]{0,39}$/u.test(r.name)&&/^[a-z]{1,24}$/.test(r.cls))
        return {title:'My SoftRes CSV',lines:[r.decision==='accepted'?'Accepted seat.':'Your seat is still pending.',
          'Only your current reserve. Check the item ID and date before using this file.'],actions:back,
          copy:softHeader354+'\r\n'+[id,r.name,r.cls,'',0].join(',')+'\r\n'};
    }
    throw changed();
  }
  if(value!=='view')throw changed();
  const actions:NonNullable<OpsView343['actions']>=[];
  const lines=['One item per character signup. Your verified name, class and item can be exported to Gargul by this raid’s organizers after acceptance.'];
  const form=!old&&rows.some(valid)&&e.signup_cutoff>now();
  if(old&&clear){
    let active='';
    for(const r of rows){
      const item=await matches(env,e,r);
      if(item&&r.fields===old.fields)active=r.name+' · Item '+item+' · '+(r.decision==='accepted'?'Accepted':'Awaiting an accepted seat');
    }
    lines.push(active||'This choice is no longer active. Clear it and check your signup before reserving again.');
    actions.push({label:'Clear my reserve',value:clear});
    if(active)actions.push({label:'Copy my SoftRes CSV',value:'mine'});
  }else if(!form)lines.push(e.signup_cutoff<=now()?'The deadline has passed.':'Choose Yes for this raid and declare a class for your verified guild character.');
  if(form)lines.push('An item ID saves immediately. Paste a game link or one personal CSV row headed '+softHeader354+' for a review first. Leave Note blank and Plus at zero.');
  if(await retainedRaidOrganizer331(env,a,e,6))actions.push({label:'Export accepted reserves for Gargul',value:'export'});
  return {title,lines,actions,form};
}

export const softResForm355:OpsForm343={title:'Import or compare SoftRes',fields:[
  ['action','MINE, COMPARE or LINK',7,true],
  ['data','CSV, Gargul text, public raid URL or CLEAR',4000,true],
  ['character','My character for a multi-row import',40,false]
]};
const bridgeHome={label:'Back to SoftRes',value:'view'};
const bridgeError=()=>new OpsInput343('Use MINE with your CSV or Gargul reserve, COMPARE with a CSV or Gargul roster or LINK with a public SoftRes raid URL. Remove notes, keys and private links.');

// A file never conveys organizer access or control of any character. Resolve
// one matching row, then use the existing actor-bound reserve confirmation.
// No third-party API token or other player's reservation is persisted.
export async function softRes355(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,fields:Record<string,string>):Promise<OpsView343>{
  if(!validForeverInstall(env)||a.guild!==OLYMPUS_FOREVER_ID||env.FOREVER_RAID_CHANNEL_ID!==FOREVER_RAID_CHANNEL||
    !communityFeatures(env).has('events')||e.status!=='scheduled')throw changed();
  if(value==='view'){
    const linked=await connections343(env,a,e,'view',{});
    const reserve=await reserve343(env,a,e,'view',{});
    const actions=(reserve.actions??[]).filter(x=>x.value!=='export');
    const lines=[reserve.lines[1]&&!reserve.form?reserve.lines[1]:'MINE imports one of your items after you review it.',
      'CSV header · '+softHeader354+'. Remove notes and plus-ones. For Gargul text or multiple CSV rows enter your full verified character name.',
      'No API credentials. No external requests. No automatic signup or loot award.'];
    if(linked.form){
      lines.push('Organizers can COMPARE a CSV or Gargul export or LINK a public SoftRes raid. Use CLEAR to detach. Only accepted, verified reserves export.');
      actions.push({label:'Export accepted SoftRes CSV',value:'csv'},{label:'Export to Gargul',value:'export'});
    }
    return {title:'SoftRes bridge',form:true,lines,actions,links:linked.links?.filter(l=>l.label==='Open SoftRes')};
  }
  if(value==='mine'||value==='export'||value.startsWith('p')||value.startsWith('take:')||value.startsWith('clear'))
    return reserve343(env,a,e,value,{});
  if(/^c[0-9]{10}/.test(value))return connections343(env,a,e,value,{});
  const op=fields.action?.toUpperCase(),text=fields.data?.replace(/^\uFEFF/,'');
  if(value==='csv'||value.startsWith('csv:')||value==='form'&&op==='COMPARE'){
    if(value==='form'&&(!text||fields.character||!(/^[A-Za-z0-9+/]+={0,2}$/.test(text))&&softResRow349(text.split(/\r?\n/,1)[0]!).join(',')!==softHeader354))throw bridgeError();
    const {clients350}=await import('./raid-clients350');
    return clients350(env,a,e,value,{file:text??''});
  }
  if(value!=='form'||!text||text.length>4000)throw bridgeError();
  if(op==='LINK'&&!fields.character){
    if(text!=='CLEAR'&&!/^https:\/\/softres\.it\/raid\/[a-zA-Z0-9]{5,16}$/.test(text))throw bridgeError();
    return connections343(env,a,e,'form',{soft:text,logs:''});
  }
  if(op!=='MINE')throw bridgeError();
  const source=text.includes(',')?text:await (await import('./raid-clients350')).personalGargul403(e,text,fields.character??'');
  const [header,...rows]=source.split(/\r?\n/);
  if(!header||!rows.length||rows.length>100||softResRow349(header).join(',')!==softHeader354)throw bridgeError();
  const name=fields.character?.normalize('NFC').toLowerCase();
  const choices=rows.filter(line=>{
    const row=personalSoftRow354(header+'\n'+line);
    return !name||row.name.normalize('NFC').toLowerCase()===name;
  });
  if(choices.length!==1)throw new OpsInput343('Choose one row for your own verified character. If several items match, keep only the item you want.');
  const reviewed=await reserve343(env,a,e,'form',{character:fields.character??'',item:header+'\n'+choices[0]});
  return {...reviewed,actions:[reviewed.actions![0]!,bridgeHome]};
}
