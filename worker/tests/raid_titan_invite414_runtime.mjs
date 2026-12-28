import {covers414} from '../public/static/weekly-time394.js';
import {localChoices380} from '../src/raid-zones380';
import {applicationFixture417} from './raid_applications417_runtime.mjs';

// Real signed website sessions and D1. Only the Discord transport is mocked
// by raid_invites395_provider.cjs, with a separate record of .414 requests.
export async function checkTitanInvite414({env:base,check,api,ownerCookie,memberCookie,officerCookie,answer}){
  const env={...base,DISCORD_BOT_TOKEN:'i414'};
  const db=env.DB,sql=(q,...values)=>db.prepare(q).bind(...values);
  const post=(body,cookie=ownerCookie,cfg=env)=>api(cookie,'/raid-planning',body,'POST',cfg);
  const requireOk=async promise=>{
    const {status,data}=await promise;
    if(status!==200||!data?.ok)throw Error('titan414 response '+status+' '+data?.error);
    return data;
  };
  const read=cookie=>requireOk(post({action:'titan404',mode:'read'},cookie));
  const inbox=cookie=>requireOk(post({action:'invite395',op:'inbox'},cookie));
  const messages=async()=> (await fetch('https://discord.com/__fixture/titan414')).json();
  const member=await read(memberCookie),owner=await read(ownerCookie);
  const hours='1'.repeat(168);
  const save=(cookie,{viewer,revision},first,last)=>requireOk(post({action:'titan404',mode:'save',viewer,revision,
    answer:{...answer,first,last,zone:'America/Chicago',hours,holidays:{'2026-12-21':hours,'2026-12-28':hours},
      flex:[],clears:{20:[],40:[]},notes:'Private poll entry.'}},cookie));
  const day=new Date(Date.now()+5*86400000).toISOString().slice(0,10);
  const [start]=localChoices380(day+'T19:00','America/Chicago');
  const late=Date.parse('2026-12-28T05:00:00Z')/1000;
  const availability={zone:'America/Chicago',hours,holidays:{'2026-12-21':hours,'2026-12-28':'0'.repeat(168)}};
  check('grouped invitations honor holiday weeks and local midnight even when usual hours are open',
    covers414(availability,late,60)&&!covers414(availability,late,120)&&!covers414({...availability,holidays:{}},late,60));
  const date=(raid,starts,minutes,size)=>({title:'Titan Vanguard · '+raid,starts,minutes,size,weekly:false,operation:crypto.randomUUID()});
  const dates=[date('Onyxia’s Lair',start,60,40),date('Hyjal Summit',start+3600,180,20)];
  const events=async()=> (await sql(`SELECT id,title,starts_at,capacity,details FROM community_events
    WHERE created_by=? AND starts_at IN (?,?) AND title IN (?,?) ORDER BY starts_at`,
    owner.account,start,start+3600,dates[0].title,dates[1].title).all()).results;
  const memberKey='titan414-member';
  try{
    await sql(`INSERT INTO characters(name_key,name,guid,discord_id,status,bound_at,verified_at)
      VALUES(?,'Winter Beacon','Player-87-00000414',?,'member',unixepoch(),unixepoch())`,memberKey,member.account).run();
    await save(memberCookie,member,'Winter','Beacon');
    const view=await save(ownerCookie,owner,answer.first,answer.last);
    const player=(name,picks)=>{
      const p=view.responses.find(v=>v.name===name);
      if(!p?.verified)throw Error('missing verified Titan fixture');
      return {name,sharedId:p.sharedId,updated:p.updated,picks};
    };
    const players=[player('Winter Beacon',[[0,'healer',3],[1,'healer',2]]),player(answer.first+' '+answer.last,[[0,'healer',1]])];
    const plan={dates,players};
    const publish=(op,extra={},cookie,cfg)=>post({action:'titan414',op,plan,...extra},cookie,cfg);
    const preview=(candidate=plan)=>requireOk(publish('preview',{plan:candidate}));
    const confirm=({token,viewer},index)=>({token,viewer,index});
    const forbidden=await publish('preview',{},officerCookie);
    check('Titan publishing is restricted to the owner, including when another administrator can schedule raids',
      forbidden.status===403&&!forbidden.data.players&&!forbidden.data.token&&
      (await publish('preview',{},memberCookie)).status===403);
    const first=await preview();
    check('the owner reviews both dates and distinct delivery modes without scheduling or contacting anyone',
      first.token&&first.viewer&&first.dates.map(d=>d.state).join()==='new,new'&&
      first.players.map(p=>p.state).join()==='ready,self'&&!(await events()).length&&!(await messages()).length);
    const changed={...plan,dates:[dates[0],{...dates[1],starts:start+7200}]};
    const duplicate={...dates[0],starts:start+3600,operation:crypto.randomUUID()};
    check('a second run in the same lockout, overlapping picks and a fifth hour are rejected before scheduling',
      (await publish('preview',{plan:{players,dates:[dates[0],duplicate]}})).status===400&&
      (await publish('preview',{plan:{players,dates:[dates[0],{...dates[1],starts:start+1800}]}})).status===400&&
      (await publish('preview',{plan:{players,dates:[dates[0],{...dates[1],minutes:240}]}})).status===400);
    check('approval cannot cross accounts, sign a changed plan or invite before the raids exist',
      (await publish('schedule',confirm(first,0),officerCookie)).status===403&&
      (await publish('schedule',{...confirm(first,0),plan:changed})).status!==200&&
      (await publish('invite',confirm(first,0))).status!==200&&!(await events()).length&&!(await messages()).length);
    for(const delta of [{updated:players[0].updated-1},{sharedId:players[1].sharedId.replace(/^./,c=>c==='f'?'e':'f')},
      {picks:[[0,'tank',3],[1,'healer',2]]}]){
      const stale=await preview({dates,players:[{...players[0],...delta},players[1]]});
      check('a stale or unsupported '+Object.keys(delta)[0]+' holds only the affected applicant',
        stale.players[0].state==='held'&&stale.players[1].state==='self');
    }
    await requireOk(publish('schedule',confirm(first,0)));
    const conflict={players,dates:[{...dates[0],operation:crypto.randomUUID()},dates[1]]};
    const other=await preview(conflict);
    check('another operation cannot claim a scheduled Titan date or create a duplicate',
      other.dates[0].state==='conflict'&&(await publish('schedule',{...confirm(other,0),plan:conflict})).status===409&&(await events()).length===1);
    await requireOk(publish('schedule',confirm(first,1)));
    const scheduled=await preview(),raids=await events();
    const replies=async()=> (await sql(`SELECT event_id,discord_id,status,raid_role,decision FROM community_event_signups
      WHERE event_id IN (?,?) ORDER BY event_id`,raids[0].id,raids[1].id).all()).results;
    check('scheduling leaves a private plan out of public event details and creates no RSVPs',
      scheduled.dates.map(d=>d.state).join()==='scheduled,scheduled'&&raids.length===2&&
      raids.every((e,i)=>e.title===dates[i].title&&e.starts_at===dates[i].starts&&e.capacity===dates[i].size&&
        !e.details.includes('Private poll')&&!players.some(p=>e.details.includes(p.name)))&&
      !(await replies()).length&&!(await messages()).length);
    const eligibility=on=>sql('UPDATE characters SET verified_at=CASE WHEN ? THEN unixepoch() END WHERE name_key=?',
      on?1:0,memberKey).run();
    await eligibility(false);
    const held=await preview(),stopped=await publish('invite',confirm(scheduled,0));
    check('loss of the applicant’s verified character after approval blocks the original delivery',
      held.players[0].state==='held'&&(stopped.status===409||stopped.data.state==='held')&&
      !(await messages()).length&&!(await replies()).length);
    await eligibility(true);
    check('the original approval to schedule cannot be reused for delivery after both raids exist',
      (await publish('invite',confirm(first,0))).status===409&&!(await messages()).length);
    check('regaining eligibility does not authorize a player excluded from the reviewed invitation list',
      (await publish('invite',confirm(held,0))).status===409&&!(await messages()).length&&
      !(await inbox(memberCookie)).invitations.length&&!(await replies()).length);
    const fresh=await preview();
    await requireOk(publish('invite',confirm(fresh,1)));
    const mine=await inbox(ownerCookie);
    check('the owner receives just their own private invitation without a Discord mention or a signup',
      mine.invitations.length===1&&mine.invitations[0].id===raids[0].id&&mine.invitations[0].group===1&&
      !(await inbox(memberCookie)).invitations.length&&!(await messages()).length&&!(await replies()).length);
    await requireOk(publish('invite',confirm(fresh,0)));
    const sent=await messages(),msg=sent[0],invited=await inbox(memberCookie),pending=invited.invitations;
    check('one reviewed player receives two pending invitations with the correct private groups and roles',
      pending.length===2&&pending.every((item,i)=>item.id===raids[i].id&&item.suggestedRole==='healer'&&
        item.group===players[0].picks[i][2])&&!(await replies()).length);
    check('one Discord mention covers the two dates without publishing the roster, roles or notes',
      sent.length===1&&msg.enforce_nonce===true&&msg.content.includes('<@'+member.account+'>')&&
      JSON.stringify(msg.allowed_mentions)===JSON.stringify({parse:[],users:[member.account]})&&
      ![...players.map(p=>p.name),'Private poll','@everyone','@here','<@&','healer'].some(s=>JSON.stringify(msg).includes(s)));
    const again=await preview();
    await publish('invite',confirm(fresh,0));
    await publish('invite',confirm(fresh,1));
    check('replaying either invitation cannot duplicate a pending row, repeat a mention or answer on someone’s behalf',
      again.players.every(p=>p.state==='sent')&&(await messages()).length===1&&
      JSON.stringify((await inbox(memberCookie)).invitations)===JSON.stringify(pending)&&
      JSON.stringify((await inbox(ownerCookie)).invitations)===JSON.stringify(mine.invitations)&&!(await replies()).length);
    const reply=(i,choice,cookie=memberCookie,viewer=invited.viewer)=>post({action:'invite395',op:'reply',viewer,
      event:pending[i].id,key:pending[i].key,choice,...(choice==='absent'?{}:applicationFixture417(choice,{signupRevision:0}))},cookie);
    check('even the owner cannot respond to a recipient’s invitation',
      (await reply(0,'healer',ownerCookie,mine.viewer)).status===409&&!(await replies()).length);
    await requireOk(reply(0,'healer'));
    await requireOk(reply(1,'absent'));
    const answered=await replies();
    check('only personal confirmation and decline create responses, with no seat decision or additional mention',
      answered.length===2&&answered.every(r=>r.discord_id===member.account&&r.decision===null)&&
      answered.some(r=>r.event_id===raids[0].id&&r.status==='yes'&&r.raid_role==='healer')&&
      answered.some(r=>r.event_id===raids[1].id&&r.status==='no')&&!(await inbox(memberCookie)).invitations.length&&
      (await reply(0,'absent')).status===409&&(await messages()).length===1);
  }finally{
    for(const {id} of await events())await db.batch([
      sql("DELETE FROM site_settings WHERE key=? OR key GLOB ?",'raid-forum342:'+id,'raid-tools343:invite354:'+id+':*'),
      sql('DELETE FROM community_event_signups WHERE event_id=?',id),
      sql('DELETE FROM community_event_changes WHERE event_id=?',id),
      sql('DELETE FROM community_events WHERE id=?',id)
    ]);
    await db.batch([
      sql("DELETE FROM site_settings WHERE key GLOB 'raid-tools343:titan404:*' AND updated_by IN (?,?)",member.account,owner.account),
      sql("DELETE FROM privacy_provider_messages WHERE message_id='800000000000041401'"),
      sql('DELETE FROM characters WHERE name_key=?',memberKey)
    ]);
  }
}
