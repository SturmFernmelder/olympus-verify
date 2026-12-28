import {advanceForum342,advanceForumRefresh375,forumApproval349} from '../src/raid-forum342';
import {sign} from '../src/site-core';
import {autoScope384} from '../src/event-scope384';
import {firstNoticeDue394} from '../src/event-announce384';
import {raidStaffPreview381} from '../src/guild-calendar-metadata219';
import {checkApprovals417} from './raid_approvals417_runtime.mjs';

// Miniflare handles the Discord fixture. D1, both account fences, scheduling,
// publication consent, signed role controls and duplicate suppression are real.
export async function checkScheduling417({env,check,api,officerCookie,regularCookie,o,r}){
  const db=env.DB,old=env.EVENT_DISCORD_DELIVERY,ids=[];
  const fixture=async mode=>(await fetch('https://discord.com/__fixture/raid-forum342',{
    method:'POST',body:JSON.stringify({mode})
  })).json();
  const submit=fields=>api(officerCookie,'/events',fields,'POST',env);
  const read=async id=>{
    const v=await db.prepare("SELECT value FROM site_settings WHERE key='raid-forum342:'||?").bind(id).first('value');
    return v&&JSON.parse(v);
  };
  try{
    env.EVENT_DISCORD_DELIVERY='on';
    const session=await api(officerCookie,'/raid-schedule?access=1',null,'GET',env);
    const form=(fields={})=>{
      const opId='sc417'+String(ids.length+1).padStart(17,'0');
      ids.push(opId);
      return {viewer:session.data.viewer,kind:'raid',opId,title:'Summit expedition',
        startsAt:new Date((Math.floor(Date.now()/1000)+86400+ids.length*60)*1000).toISOString(),
        durationMin:120,details:'Meet by the entrance.',capacity:20,...fields};
    };
    for(const missing of [{details:'  '},{capacity:null}]){
      const data=form(missing);
      check('incomplete public raid has no calendar or thread '+Object.keys(missing)[0],
        (await submit(data)).status===400&&!await read(data.opId)&&
        !await db.prepare('SELECT id FROM community_events WHERE id=?').bind(data.opId).first());
    }
    for(const privateOrSocial of [{kind:'event'},{title:'PILOT · rehearsal'},{title:'Summit test'},{postId:raidStaffPreview381}]){
      const data=form(privateOrSocial);
      check('only regular public raids enroll a signup thread '+JSON.stringify(privateOrSocial),
        (await submit(data)).status===200&&!await read(data.opId));
    }
    const initial=await fixture('theme'),data=form(),id=data.opId;
    const result=await submit(data);
    const row=await db.prepare(`SELECT e.*,e.created_by actor,e.retain_until retain,
      u.account_incarnation birth,u.session_version version,p.generation
      FROM community_events e JOIN site_users u ON u.discord_id=e.created_by
      LEFT JOIN privacy_subjects p ON p.subject_id=e.created_by
      WHERE e.id=? AND e.op_id=e.id AND ${autoScope384} AND ${firstNoticeDue394}`).bind(id).first();
    const timer=await read(id);
    check('one calendar date qualifies for the native event and notice, with an authenticated automatic thread',
      result.status===200&&row&&timer?.calendar417===true&&timer.state==='queued'&&
      await forumApproval349(env,row,timer)&&!await forumApproval349(env,row,{...timer,calendar417:undefined}));
    const sent=await advanceForum342(env),receipt=await read(id);
    check('a submitted website raid reaches the signup forum using one original calendar ID',
      sent==='posted'&&receipt?.state==='posted'&&receipt.threadId===receipt.messageId);
    check('retrying the same website confirmation preserves the delivered thread and does not queue another',
      (await submit(data)).status===200&&JSON.stringify(await read(id))===JSON.stringify(receipt));
    const after=await fixture();
    check('the signup card has working event-specific controls and cannot repeat the announcement ping',
      after.posts===initial.posts+1&&after.unexpected===initial.unexpected&&
      after.message.id===receipt.threadId&&JSON.stringify(after.message.components).includes(id)&&
      after.message.allowed_mentions?.parse?.length===0);
    await checkApprovals417({env,check,api,officerCookie,regularCookie,o,r,id,receipt});
    const delayed=form({title:'Calendar overflow'}),date=delayed.opId;
    const next=await submit(delayed),queued=await read(date);
    check('a second raid queues independently of earlier signups',next.status===200&&queued?.calendar417===true);
    // More than six dates queued at once would pass the manual timer window.
    queued.due-=3600;
    queued.proof=await sign(env.COOKIE_SECRET,'raid-forum342',JSON.stringify([
      date,row.actor,row.birth,row.generation,row.version,queued.revision,queued.starts,
      queued.due,queued.nonce,queued.token,'calendar417']));
    await db.prepare("UPDATE site_settings SET value=? WHERE key='raid-forum342:'||?").bind(JSON.stringify(queued),date).run();
    const edit=await api(officerCookie,'/events/update',{eventId:date,revision:1,durationMin:165},'POST',env);
    check('an edited unclaimed calendar timer can catch up while the raid is open',
      edit.status===200&&await advanceForumRefresh375(env)==='queued'&&(await read(date)).revision===2);
    const beforeCatchup=await fixture();
    check('only the edited signup is posted after a long queue, once',
      await advanceForum342(env)==='posted'&&(await read(date)).revision===2&&
      JSON.stringify((await fixture()).message).includes('165 minutes')&&
      await advanceForum342(env)==='idle'&&(await fixture()).posts===beforeCatchup.posts+1);
  }finally{
    await fixture('off');
    env.EVENT_DISCORD_DELIVERY=old;
    await db.batch(ids.flatMap(id=>[
      db.prepare("DELETE FROM site_settings WHERE key IN('raid-forum342:'||?1,'raid-alert370:'||?1)").bind(id),
      db.prepare('DELETE FROM community_events WHERE id=?').bind(id)
    ]));
  }
}
