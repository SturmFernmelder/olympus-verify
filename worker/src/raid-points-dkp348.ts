/** .348. Private corrections for a started guild raid. Ledger groups use
 * the existing participant and recorder erasure paths. The expiring index
 * holds only a signed occurrence-to-group reference, never a participant,
 * balance, free-form reason, alias or copy of the roster. */
import type {Env} from './env';
import type {CalendarEvent219} from './guild-calendar219';
import {now} from './db';
import {communityFeatures,qualifiesSql,randomToken} from './community-context';
import {destination} from './community-event-delivery';
import {OLYMPUS_FOREVER_ID,validForeverInstall} from './forever-discord';
import {guildActorBatch219,guildCalendarRolesNow219,type GuildActor219} from './guild-command-authority219';
import {retainedRaidOrganizer331} from './guild-roster-decisions307';
import {eventParticipantNameSql226,eventParticipantSql226} from './guild-event-owner226';
import {plainDiscordLabel280,safeDiscordText219} from './guild-utilities219';
import {isSiteAdmin,sign,verify} from './site-core';
import {adjustmentLabel348,group348,operations348,reasons348} from './raid-points-label348';
import {OpsInput343,type OpsForm343,type OpsView343} from './raid-ops-types343';

export const dkpForm348:OpsForm343={title:'Preview DKP adjustment',fields:[
  ['operation','Set, multiply, split, add or subtract',8,true],
  ['amount','Amount, multiplier (e.g. 1.25) or total pot',6,true],
  ['rows','Row numbers (e.g. 1,3,5) or all',120,true],
  ['reason','Correction, bonus, decay, share or season',10,true]
]};
const title='DKP adjustments',home={label:'Back to DKP adjustments',value:'view'};
const changed=()=>new OpsInput343('The approval, raid, recipients or balances changed. Reopen DKP adjustments and review the current amounts.');
const bad=()=>new OpsInput343('Choose set, multiply, split, add or subtract. Enter eligible row numbers or all and one of the listed reasons.');
const bounds=()=>new OpsInput343('Keep each change within 10,000 points and balances nonnegative. For a split, include at least one point per person.');
const id=/^[A-Za-z0-9_-]{22}$/;
type Row=[subject:string,birth:string,generation:string|null,display:string,balance:number,last:number,prior:number,receipt:string|null,seat:number,stamp:number];
type Adjustment={operation:number;reason:number;units:number;mask:bigint};
type Change={row:Row;index:number;delta:number};

function fromForm(fields:Record<string,string>,size:number):Adjustment{
  const operation=operations348.findIndex(v=>v===fields.operation.toLowerCase());
  const reason=reasons348.findIndex(v=>v===fields.reason.toLowerCase());
  if(operation<0||reason<0)throw bad();
  const parts=fields.amount.split('.');
  if(operation===1?!/^(0|[1-9]|10)(?:\.\d{1,2})?$/.test(fields.amount):!/^(0|[1-9]\d{0,5})$/.test(fields.amount))throw bounds();
  const units=operation===1?Number(parts[0])*100+Number((parts[1]??'').padEnd(2,'0')):Number(fields.amount);
  if(units>(operation===2?400000:operation===1?1000:10000)||operation>=3&&!units)throw bounds();
  let mask=0n;
  if(fields.rows.toLowerCase()==='all')mask=(1n<<BigInt(size))-1n;
  else for(const part of fields.rows.split(',').map(s=>s.trim())){
    if(!/^[1-9]\d?$/.test(part)||Number(part)>size)throw bad();
    const bit=1n<<BigInt(Number(part)-1);
    if(mask&bit)throw bad();
    mask|=bit;
  }
  return {operation,reason,units,mask};
}
function changes(rows:Row[],spec:Adjustment|null):Change[]{
  if(spec&&(spec.mask===0n||spec.mask>>BigInt(rows.length)))throw changed();
  const chosen=rows.map((row,index)=>({row,index})).filter(({index})=>!spec||!!(spec.mask&(1n<<BigInt(index))));
  const n=chosen.length;
  if(spec?.operation===2&&spec.units<n)throw bounds();
  return chosen.map(({row,index},position)=>{
    const base=row[4];
    if(!Number.isSafeInteger(base)||base<0||base>Number.MAX_SAFE_INTEGER/1000)throw bounds();
    let delta:number;
    if(!spec)delta=-row[6];
    else switch(operations348[spec.operation]){
      case 'set':delta=spec.units-base;break;
      case 'multiply':delta=Math.floor(base*spec.units/100)-base;break;
      case 'split':delta=Math.floor(spec.units/n)+Number(position<spec.units%n);break;
      case 'add':delta=spec.units;break;
      case 'subtract':delta=-spec.units;break;
      default:throw bad();
    }
    if(!Number.isSafeInteger(delta)||Math.abs(delta)>10000||base+delta<0)throw bounds();
    return {row,index,delta};
  });
}

// D1 compares this complete ordered snapshot again inside the INSERT. Include
// each wallet's latest row so a spend plus a refund still invalidates consent.
function snapshot(env:Env,undo:boolean){
  const who=undo?'p.subject':'s.discord_id';
  const name=`COALESCE(NULLIF(TRIM(s.character_name),''),`+eventParticipantNameSql226(env,'u')+')';
  const origin=undo?`raid_points339 p LEFT JOIN community_event_signups s ON s.event_id=e.id
    AND s.discord_id=p.subject AND s.rsvp_starts_at=e.starts_at`:
    `community_event_signups s JOIN community_event_attendance t ON t.event_id=s.event_id AND t.discord_id=s.discord_id`;
  const filter=undo?`p.event_id=?6 AND p.starts_at=e.starts_at AND p.kind IN('award','spend')
    AND NOT EXISTS(SELECT 1 FROM raid_points339 undone WHERE undone.reversed_receipt=p.receipt)`:
    `s.event_id=e.id AND s.rsvp_starts_at=e.starts_at AND s.status='yes' AND s.decision='accepted'
     AND t.state='present' AND t.source='officer' AND t.recorded_at>=e.starts_at`;
  return `(SELECT json_group_array(json_array(subject,birth,generation,label,balance,last,prior,receipt,seat,stamp)) FROM (
    SELECT `+who+` AS subject,u.account_incarnation birth,v.generation,`+name+` AS label,
      COALESCE((SELECT SUM(w.amount) FROM raid_points339 w WHERE w.subject=`+who+`),0) AS balance,
      COALESCE((SELECT MAX(w.id) FROM raid_points339 w WHERE w.subject=`+who+`),0) AS last,
      `+(undo?'p.amount prior,p.receipt receipt,p.lot seat,p.at stamp':'0 prior,NULL receipt,s.decision_revision seat,t.recorded_at stamp')+`
    FROM `+origin+` JOIN site_users u ON u.discord_id=`+who+` LEFT JOIN privacy_subjects v ON v.subject_id=u.discord_id
    WHERE `+filter+` AND `+eventParticipantSql226(env,who)+`
      AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=u.discord_id AND j.state<>'complete')
    ORDER BY u.discord_id LIMIT 41))`;
}
// A season reset is separate from the event-only attendee controls. Only a
// current site admin with organizer standing can see other eligible wallets.
// Rank the aggregate on the server and re-read that exact page inside the
// ledger transaction. No balance is ever deleted or changed by more than 10k.
function seasonPool354(env:Env,offset:string,all=false){
  return `(SELECT json_group_array(json_array(subject,birth,generation,label,balance,last,0,NULL,place,total)) FROM (
    SELECT u.discord_id AS subject,u.account_incarnation birth,v.generation,${eventParticipantNameSql226(env,'u')} AS label,
      SUM(w.amount) AS balance,MAX(w.id) AS last,rank() OVER(ORDER BY SUM(w.amount) DESC) place,count(*) OVER() total
    FROM raid_points339 w JOIN site_users u ON w.subject=u.discord_id LEFT JOIN privacy_subjects v ON v.subject_id=u.discord_id
    WHERE ${eventParticipantSql226(env,'u.discord_id')}
      AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=u.discord_id AND j.state<>'complete')
    GROUP BY u.discord_id ${all?'HAVING SUM(w.amount)>0':''} ORDER BY balance DESC,u.discord_id LIMIT ${all?1001:20} OFFSET `+offset+'))';
}
// A reversal shows a full receipt beside each row. Even 40 of the longest
// balances and names must fit in a single 4,096-unit Discord description.
const label=(row:Row)=>plainDiscordLabel280(safeDiscordText219(row[3].replace(/[\[\]\u202a-\u202e\u2066-\u2069]/g,' ')),row[7]?22:36).trim()||'Member';
const prefix=(e:CalendarEvent219)=>'raid-tools343:dkp:'+e.id+':'+e.starts_at+':';
const proof=(env:Env,key:string,retain:number)=>sign(env.COOKIE_SECRET,'dkp-index348',JSON.stringify([key,retain]));
const scope=`e.id=?1 AND e.revision=?2 AND e.starts_at=?3 AND e.retain_until=?4 AND e.retain_until>unixepoch()
  AND e.status='scheduled' AND e.starts_at<=unixepoch() AND e.op_id NOT LIKE 'team316:%'
  AND NOT EXISTS(SELECT 1 FROM raid_team_events316 rt WHERE rt.event_id=e.id)`;

async function authorized(env:Env,a:GuildActor219,e:CalendarEvent219){
  const manager=await retainedRaidOrganizer331(env,a,e,7);
  const roles=await guildCalendarRolesNow219(env,a.id,a.guild);
  if(!manager||!roles.officer||!roles.council&&!isSiteAdmin(env,a.id))
    throw new OpsInput343('A current High Council member or site administrator with organizer access must approve DKP adjustments.');
  return manager;
}

export async function dkp348(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,fields:Record<string,string>):Promise<OpsView343>{
  const features=communityFeatures(env);
  if(!validForeverInstall(env)||a.guild!==OLYMPUS_FOREVER_ID||destination(env)?.guild!==a.guild||
      !features.has('events')||!id.test(e.id))throw changed();
  const reversal=/^undo:([\w-]{22})(?::(\d{10}):([A-Za-z0-9_-]{43}))?$/.exec(value);
  const commit=/^apply:([0-4])([0-4]):(0|[1-9]\d{0,5}):([1-9a-f][0-9a-f]{0,9}):(\d{10}):([A-Za-z0-9_-]{43})$/.exec(value);
  const history=/^ledger:(0|[1-9]\d{0,6})$/.exec(value);
  const all=/^season403(?::(page|save):(\d{1,2}):(\d{10}):([\w-]{43}))?$/.exec(value);
  if(all&&!isSiteAdmin(env,a.id))throw changed();
  const season=/^(wallets|reset):(\d{1,5})(?::(\d{10}):([A-Za-z0-9_-]{43}))?$/.exec(value);
  if(season&&(!isSiteAdmin(env,a.id)||season[1]==='wallets'&&season[3]))throw changed();
  if(!all&&!season&&!reversal&&!commit&&!history&&value!=='view'&&value!=='form'&&value!=='standings')throw changed();
  const manager=await authorized(env,a,e);
  if(e.status!=='scheduled'||e.starts_at>now()||e.retain_until<=now()){
    if(value!=='view')throw changed();
    return {title,lines:['Open a scheduled guild raid after its start and before its record expires.']};
  }
  const target=reversal?.[1]??null;
  const admin=isSiteAdmin(env,a.id);
  if(target&&(!group348.test(target)||target.startsWith('DKP54')&&!admin))throw changed();
  const args=[e.id,e.revision,e.starts_at,e.retain_until,a.id,target,...manager.values];
  const where=scope+' AND '+qualifiesSql('?5')+' AND ('+manager.sql+')';
  const ledger={label:'Review adjustment ledger',value:'ledger:0'};
  if(history){
    const start=Number(history[1]),n=args.length;
    const [records]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT k.key,k.value,k.updated_at,
      (SELECT count(*) FROM raid_points339 p WHERE p.event_id=substr(k.key,-22) AND p.starts_at=e.starts_at AND p.kind='reverse') undone
      FROM community_events e JOIN site_settings k ON k.key GLOB ?`+(n+1)+`
      WHERE `+where+` AND ?6 IS NULL ${admin?'':"AND substr(k.key,-22,5)<>'DKP54'"} AND EXISTS(SELECT 1 FROM raid_points339 p WHERE p.event_id=substr(k.key,-22) AND p.starts_at=e.starts_at)
      ORDER BY k.updated_at DESC,k.key DESC LIMIT 9 OFFSET ?`+(n+2)).bind(...args,prefix(e)+'*',start)]);
    const lines=['Each batch is scoped to this raid. Choose an open entry to inspect individual changes and preview an undo.'];
    const actions=[home];
    const entries=records!.results as unknown as {key:string;value:string;updated_at:number;undone:number}[];
    for(const row of entries.slice(0,8)){
      const group=row.key.slice(-22);
      if(!group348.test(group)||row.value!==await indexValue(env,row.key,e))throw changed();
      const description=adjustmentLabel348(group)+' · '+group;
      lines.push('<t:'+row.updated_at+':f> · '+description+(row.undone?' · reversed':''));
      if(!row.undone)actions.push({label:'Review '+description,value:'undo:'+group});
    }
    if(!entries.length)lines.push('No adjustments on this page.');
    if(start)actions.push(ledger);
    if(entries.length>8)actions.push({label:'Older entries',value:'ledger:'+(start+8)});
    return {title,lines,actions};
  }
  if(!target&&!features.has('attendance')){
    if(value!=='view')throw changed();
    return {title,lines:['New adjustments require attendance recording to be enabled.'],actions:[ledger]};
  }
  const page=Number(season?.[2]??0);
  const pool=all?seasonPool354(env,'0',true):season?seasonPool354(env,'?'+args.push(page*20)):snapshot(env,!!target);
  const key=prefix(e)+(target??'');
  const index=target?await indexValue(env,key,e):null;
  if(target)args.push(key,index);
  const eligible=where+(target?` AND EXISTS(SELECT 1 FROM site_settings WHERE key=?`+(args.length-1)+' AND value=?'+args.length+`)
    AND NOT EXISTS(SELECT 1 FROM raid_points339 p WHERE p.event_id=?6 AND p.kind='reverse')
    AND (SELECT count(*) FROM raid_points339 p WHERE p.event_id=?6 AND p.starts_at=e.starts_at)=json_array_length(`+pool+')':' AND ?6 IS NULL');
  const [record]=await guildActorBatch219(env,a,[env.DB.prepare('SELECT '+pool+' AS seats FROM community_events e WHERE '+eligible).bind(...args)]);
  const raw=(record?.results[0] as {seats:unknown}|undefined)?.seats;
  if(typeof raw!=='string')throw changed();
  const rows:Row[]=JSON.parse(raw);
  if(all){
    // Review every page of the *same* positive-wallet snapshot. No interim
    // mutations, no advancing by offset after balances have moved.
    if(!rows.length||rows.length>1000||rows.some(r=>!Number.isSafeInteger(r[4])||r[4]<=0||r[4]>10000))
      throw new OpsInput343('Use individual pages first. A single season reset needs 1–1,000 positive wallets of at most 10,000 points each.');
    const part=Number(all[2]??0),pages=Math.ceil(rows.length/20),until=Number(all[3]??Math.min(a.deadline,now()+180));
    if(part>=pages||until<=now()||until>a.deadline||until>now()+180)throw changed();
    const evidence=(step:string)=>JSON.stringify([a.guild,a.birth,a.version,a.generation,...args,step,until,raw]);
    if(all[1]&&!await verify(env.COOKIE_SECRET,'dkp-season403',evidence(all[1]+':'+part),all[4]))throw changed();
    if(all[1]!=='save'){
      const last=part===pages-1,step=last?'save:'+part:'page:'+(part+1);
      return {title:'Review complete season reset',lines:[
        'Page '+(part+1)+' of '+pages+' · '+rows.length+' wallets · '+rows.reduce((sum,r)=>sum+r[4],0)+' points total.',
        'Final confirmation resets every listed balance to zero together. Each page gets its own reversible receipt in the ledger.',
        ...rows.slice(part*20,part*20+20).map((r,i)=>(part*20+i+1)+'. '+label(r)+' · '+r[4]+' → 0')
      ],actions:[{label:last?'Confirm reset of all '+rows.length+' wallets':'Review next 20',value:'season403:'+step+':'+until+':'+await sign(env.COOKIE_SECRET,'dkp-season403',evidence(step))},{...home,label:'Cancel'}]};
    }
    if(part!==pages-1)throw changed();
    const groups=Array.from({length:pages},()=> 'DKP54'+randomToken().slice(0,17));
    const writes=rows.map((r,i)=>['DKP'+randomToken().slice(0,19),r[0],groups[Math.floor(i/20)],-r[4]]);
    const indexes=await Promise.all(groups.map(async(g,i)=>{
      const k=prefix(e)+g;
      return [k,await indexValue(env,k,e),g,writes[i*20][0]];
    }));
    const fresh=await authorized(env,a,e);
    if(fresh.sql!==manager.sql||JSON.stringify(fresh.values)!==JSON.stringify(manager.values))throw changed();
    const n=args.length,refs=JSON.stringify(indexes);
    const [posted,indexed]=await guildActorBatch219(env,a,[
      env.DB.prepare(`WITH allowed AS MATERIALIZED (
        SELECT starts_at FROM community_events e WHERE ${eligible} AND unixepoch()<?${n+1} AND ${pool}=?${n+2}
        AND NOT EXISTS(SELECT 1 FROM json_each(?${n+3}) g
          WHERE EXISTS(SELECT 1 FROM community_events WHERE id=json_extract(g.value,'$[2]'))
          OR EXISTS(SELECT 1 FROM raid_points339 WHERE event_id=json_extract(g.value,'$[2]'))))
        INSERT INTO raid_points339(receipt,subject,recorded_by,event_id,starts_at,kind,lot,amount,reversed_receipt,at)
        SELECT json_extract(j.value,'$[0]'),json_extract(j.value,'$[1]'),?5,json_extract(j.value,'$[2]'),allowed.starts_at,
          'spend',1,json_extract(j.value,'$[3]'),NULL,unixepoch() FROM allowed CROSS JOIN json_each(?${n+4}) j`)
        .bind(...args,until,raw,refs,JSON.stringify(writes)),
      env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at)
        SELECT json_extract(g.value,'$[0]'),json_extract(g.value,'$[1]'),unixepoch() FROM json_each(?1) g
        WHERE EXISTS(SELECT 1 FROM raid_points339 WHERE event_id=json_extract(g.value,'$[2]') AND receipt=json_extract(g.value,'$[3]'))`).bind(refs)
    ]);
    if(posted?.meta.changes!==rows.length||indexed?.meta.changes!==pages)throw changed();
    return {title,lines:[rows.length+' wallets reset. Review or reverse each batch in the ledger.',...groups],actions:[ledger,home]};
  }
  if(season?.[1]==='wallets'){
    const actions=[home];
    const total=rows[0]?.[9]??0;
    if(!page&&rows[0]?.[4]>0)actions.push({label:'Review all positive balances',value:'season403'});
    if(page)actions.push({label:'Highest balances',value:'wallets:0'});
    if((page+1)*20<total)actions.push({label:'More wallets',value:'wallets:'+(page+1)});
    if(rows.some(r=>r[4]>0))actions.push({label:'Preview season reset for this page',value:'reset:'+page});
    return {title:'Private guild standings',lines:[
      total+' eligible guild wallets · page '+(page+1)+'. Equal balances share a place.',
      'Review each page before resetting it. Resetting moves these wallets down the standings. Reopen page one to continue.',
      ...rows.map(r=>r[8]+'. '+label(r)+' · '+r[4]+' points')],actions};
  }
  if(value==='view'){
    const guild=isSiteAdmin(env,a.id)?[{label:'Guild standings & season reset',value:'wallets:0'}]:[];
    if(!rows.length||rows.length>40)return {title,actions:[ledger,...guild],lines:[
      'Choose a raid with 1–40 eligible accepted Yes seats marked present by an officer for this start.']};
    return {title,actions:[{label:'Points standings',value:'standings'},ledger,...guild],form:true,lines:[
      'Private balances for accepted Yes seats marked present by an officer. Enter the row numbers or all.',
      'Add or subtract 1–10,000 each. Set a balance of 0–10,000 (0 resets it), multiply by 0–10 (two decimal places, rounded down), or split up to 400,000. First selected rows receive any extra points in roster order.',
      'Reasons include correction, bonus, decay, share and season. Each change is capped at 10,000. A separate confirmation is required.',
      ...rows.map((r,i)=>(i+1)+'. '+label(r)+' · '+r[4])]};
  }
  if(!rows.length||rows.length>40)throw changed();
  if(value==='standings'){
    // Display only this event's existing adjustment pool. The edit form
    // always uses roster row numbers, never leaderboard positions.
    const ranked=rows.map((row,index)=>({row,index})).sort((x,y)=>y.row[4]-x.row[4]);
    let place=0;
    const lines=ranked.map(({row,index},i)=>{
      if(!i||row[4]!==ranked[i-1].row[4])place=i+1;
      return place+'. '+label(row)+' · '+row[4]+' points · roster row '+(index+1);
    });
    return {title:'Points standings',actions:[home],lines:[
      'Private current balances for eligible attendees of this raid. Equal balances share a place.',...lines]};
  }
  const spec=season?{operation:0,reason:4,units:0,mask:(1n<<BigInt(rows.length))-1n}:target?null:commit?{operation:Number(commit[1]),reason:Number(commit[2]),units:Number(commit[3]),mask:BigInt('0x'+commit[4])}:fromForm(fields,rows.length);
  const until=Number(season?.[3]??commit?.[5]??reversal?.[2]??Math.min(a.deadline,now()+180));
  if(until<=now()||until>a.deadline||until>now()+180)throw changed();
  const command=season?'reset:'+page:spec?'apply:'+spec.operation+spec.reason+':'+spec.units+':'+spec.mask.toString(16):'undo:'+target;
  const evidence=JSON.stringify([a.guild,a.id,a.birth,a.version,a.generation,e.id,e.revision,e.starts_at,e.retain_until,command,until,raw]);
  const approval=season?.[4]??commit?.[6]??reversal?.[3];
  if(approval&&!await verify(env.COOKIE_SECRET,'dkp-approve348',evidence,approval))throw changed();
  if(season&&rows.some(r=>!Number.isSafeInteger(r[4])||r[4]<0))throw bounds();
  const preview=season?rows.map((row,index)=>({row,index,delta:-Math.min(row[4],10000)})):changes(rows,spec),edits=preview.filter(c=>c.delta!==0);
  if(!edits.length)throw new OpsInput343('All selected balances would stay the same. No entries were recorded.');
  const summary=season?'Guild season reset · page '+(page+1)+' · up to 10,000 points each':spec?operations348[spec.operation]+' '+(spec.operation===1?spec.units/100:spec.units)+' · '+reasons348[spec.reason]:
    'Reverse '+adjustmentLabel348(target!)+' · '+target;
  if(!approval){
    const confirm=command+':'+until+':'+await sign(env.COOKIE_SECRET,'dkp-approve348',evidence);
    return {title:'Review DKP changes',actions:[{label:spec?'Confirm adjustment':'Confirm reversal',value:confirm},{...home,label:'Cancel'}],lines:[
      summary+' · '+edits.length+' balances will change. Confirm before <t:'+until+':T>.',
      'Each row shows the current balance, resulting balance and difference. No points have changed.',
      ...preview.map(({row,index,delta})=>(index+1)+'. '+label(row)+' · '+row[4]+' → '+(row[4]+delta)+' ('+(delta>0?'+':'')+delta+')'+(row[7]?' · '+row[7]:''))]};
  }

  // The index seal covers the complete key including the reserved group
  // prefix. An event organizer cannot relabel a season batch or undo it.
  const group=target??(season?'DKP54':'DKP'+spec!.operation+spec!.reason)+randomToken().slice(0,17);
  const writes=edits.map(({row,delta})=>['DKP'+randomToken().slice(0,19),row[0],delta,target?row[8]:Number(delta<0),row[7]]);
  const mapping=prefix(e)+group;
  const newIndex=await indexValue(env,mapping,e);
  const fresh=await authorized(env,a,e);
  if(fresh.sql!==manager.sql||JSON.stringify(fresh.values)!==JSON.stringify(manager.values))throw changed();
  const param=(v:string|number)=>{args.push(v);return '?'+args.length;};
  const batch=param(group),time=param(until),snapshotParam=param(raw),payload=param(JSON.stringify(writes));
  // One materialized authorization row admits the entire JSON batch or none.
  // D1 rolls back both statements on any uniqueness, admission or FK failure.
  const unused=target?'':` AND NOT EXISTS(SELECT 1 FROM raid_points339 p WHERE p.event_id=`+batch+')';
  const statement=env.DB.prepare(`WITH allowed AS MATERIALIZED (
    SELECT starts_at FROM community_events e WHERE `+eligible+unused+` AND unixepoch()<`+time+`
      AND NOT EXISTS(SELECT 1 FROM community_events real WHERE real.id=`+batch+`)
      AND `+pool+'='+snapshotParam+`)
    INSERT INTO raid_points339(receipt,subject,recorded_by,event_id,starts_at,kind,lot,amount,reversed_receipt,at)
      SELECT json_extract(j.value,'$[0]'),json_extract(j.value,'$[1]'),?5,`+batch+`,allowed.starts_at,
        CASE WHEN ?6 IS NOT NULL THEN 'reverse' WHEN json_extract(j.value,'$[2]')>0 THEN 'award' ELSE 'spend' END,
        json_extract(j.value,'$[3]'),json_extract(j.value,'$[2]'),json_extract(j.value,'$[4]'),unixepoch()
      FROM allowed CROSS JOIN json_each(`+payload+') j').bind(...args);
  const statements=[statement];
  if(!target)statements.push(env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at)
    SELECT ?1,?2,unixepoch() WHERE EXISTS(SELECT 1 FROM raid_points339 WHERE event_id=?3 AND receipt=?4)`)
    .bind(mapping,newIndex,group,writes[0][0]));
  const [posted,indexed]=await guildActorBatch219(env,a,statements);
  if(posted?.meta.changes!==writes.length||!target&&indexed?.meta.changes!==1)throw changed();
  return {title,lines:[summary+' · '+writes.length+' changes recorded.','Batch '+group,'Each participant can review their own receipt in My raid points.'],actions:[ledger,home]};
}

async function indexValue(env:Env,key:string,e:CalendarEvent219){
  return JSON.stringify({retain:e.retain_until,seal:await proof(env,key,e.retain_until)});
}
