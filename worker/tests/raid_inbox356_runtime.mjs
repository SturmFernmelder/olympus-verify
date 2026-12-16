import {operations343,tools343} from '../src/raid-ops343';
import {readCalendar219} from '../src/guild-calendar219';
import {raidHub222,raidModal222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {communityPackedExportPlan,communityScopedExportPlan} from '../src/community-data-registry';
import {clearSettingsAttribution348} from '../src/raid-feeds-data348';
import {OpsInput343} from '../src/raid-ops-types343';

const held=async work=>{try{await work();return false;}catch(error){if(error instanceof OpsInput343)return true;throw error;}};
const pick=(v,label)=>v.actions.find(x=>x.label.startsWith(label)).value;
const has=(v,text)=>JSON.stringify(v).includes(text);

export async function checkInbox356(env,check,o,r,api,officerCookie,regularCookie){
  const db=env.DB,id='inbox356'.padEnd(22,'i'),start=Math.floor(Date.now()/1000)+7200;
  const pending='356f'.repeat(8),erase='800000000000356001';
  const text={welcome:'Meet at the entrance.',signed:'Bring two flasks.',unsigned:'Check your availability.'};
  const copy=async(actor,plan=communityPackedExportPlan)=>{
    const p=plan(env,actor,['raid_teams']);
    return p.shape(await db.batch(p.statements)).raid_teams.records.find(v=>v.entry==='raidInbox')?.value??[];
  };
  try{
    await db.prepare("INSERT INTO community_events(id,op_id,title,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until) VALUES(?1,?1,'Private notes',?2,60,?2+3600,?3,unixepoch(),unixepoch(),?2+86400)").bind(id,start,o.id).run();
    const [e]=await readCalendar219(env,o,id);
    const notes=(value='view',fields={},actor=o)=>operations343(env,actor,e,'notes',value,fields);
    const inbox=(value='view',actor=r)=>operations343(env,actor,e,'inbox',value,{});
    const menu=async(a,key)=>{
      const index=tools343.findIndex(t=>t.key===key)+1;
      const reply=await raidHub222(env,a,{type:3,guild_id:a.guild,data:{component_type:2,
        custom_id:['r222',a.id,a.deadline,'opsview',id,e.revision,index].join(':')}});
      assertGuildAnswer219(reply);
      return reply.components.flatMap(row=>row.components);
    };
    const signup=async cookie=>(await api(cookie,'/raid-planning?view=signup&event='+id,null,'GET',env)).data;
    const staff=await signup(officerCookie),member=await signup(regularCookie);
    const web=(tool,value,fields={},isStaff=false)=>api(isStaff?officerCookie:regularCookie,'/raid-planning',
      {action:'operation343',event:id,revision:e.revision,viewer:(isStaff?staff:member).viewer,tool,value,fields},'POST',env);
    const modalButton=(await menu(o,'notes')).find(b=>b.label==='Preview raid notes');
    const modal=raidModal222({type:3,guild_id:o.guild,data:{component_type:2,custom_id:modalButton.custom_id}},o);
    check('inbox and private note form use the same organizer boundary in Discord and on the website',
      modal.data.components.length===3&&staff.tools.some(t=>t.key==='notes')&&member.tools.some(t=>t.key==='inbox')&&
      !member.tools.some(t=>t.key==='notes')&&(await web('notes','form',text)).status!==200&&await held(()=>notes('view',{},r)));
    check('note previews refuse mentions, links, multiline instructions and numeric account IDs',
      await held(()=>notes('form',{...text,welcome:'@everyone'}))&&await held(()=>notes('form',{...text,signed:'example.org'}))&&
      await held(()=>notes('form',{...text,unsigned:'a\nb'}))&&await held(()=>notes('form',{...text,unsigned:r.id})));
    const preview=await web('notes','form',text,true),save=pick(preview.data,'Save notes');
    const initial=await inbox(),on=pick(initial,'Turn on'),opted=await inbox(on),read=pick(opted,'Read notes');
    check('opt in does not open a note or authorize another account, and a private draft is invisible',
      preview.status===200&&has(preview.data,text.welcome)&&!has(initial,'Read notes')&&!has(opted,text.signed)&&
      !has(await inbox(read),text.welcome)&&!has(await notes(),text.welcome)&&
      await held(()=>inbox(read,o))&&await held(()=>inbox(on))&&await held(()=>notes(save,{},r)));
    const later=pick(await notes('form',text),'Save notes');
    check('a replacement preview invalidates the old confirmation',await held(()=>notes(save)));
    await notes(later);
    const first=await web('inbox',read);
    check('an unsigned reader sees exactly the welcome and unsigned note on request without a roster change',
      first.status===200&&has(first.data,text.welcome)&&has(first.data,text.unsigned)&&!has(first.data,text.signed)&&
      !has(first.data,o.id)&&!has(first.data,r.id)&&!first.data.links&&await held(()=>notes(later))&&
      !await db.prepare('SELECT 1 FROM community_event_signups WHERE event_id=?').bind(id).first());
    await db.prepare("INSERT INTO community_event_signups(event_id,discord_id,status,rsvp_starts_at,updated_at) VALUES(?,?,'yes',?,unixepoch())").bind(id,r.id,start).run();
    const yes=await inbox(read);
    const reply=async(status,at=start)=>{
      await db.prepare('UPDATE community_event_signups SET status=?,rsvp_starts_at=? WHERE event_id=? AND discord_id=?').bind(status,at,id,r.id).run();
      return inbox(read);
    };
    const maybe=await reply('tentative'),old=await reply('yes',start-60),withdrawn=await reply('no');
    check('the same read follows the current RSVP and no other audience text escapes after withdrawal or a time change',
      [yes,maybe].every(v=>has(v,text.signed)&&!has(v,text.unsigned))&&
      [old,withdrawn].every(v=>has(v,text.welcome)&&!has(v,text.unsigned)&&!has(v,text.signed)));
    const owner=await inbox('view',o),site=await inbox(pick(owner,'Prefer signed-in'),o);
    const privateAgain=await inbox(pick(site,'Prefer private Discord'),o);
    check('a private creation shortcut switches between the signed-in planner and the Discord form independently of inbox consent',
      site.links?.length===1&&site.links[0].url==='https://'+env.SITE_HOST+'/?to=community%2Fraid-planner'&&
      !has(site,text.welcome)&&!has(site,'Read notes')&&has(privateAgain,'How to use the private form')&&
      (await menu(o,'inbox')).some(c=>c.type===2&&c.custom_id?.split(':')[3]==='create')&&
      !has(await inbox(),'Prefer signed-in')&&await held(()=>inbox('guide')));
    const reset=pick(await notes('reset:welcome'),'Save notes');
    const mine=await copy(o.id),theirs=await copy(r.id);
    check('both account copies include only owned inbox settings, texts and drafts and no proof or recipient copy',
      mine.some(x=>x.kind==='draft')&&mine.some(x=>x.welcome===text.welcome&&x.expiresAt===start)&&
      JSON.stringify(mine)===JSON.stringify(await copy(o.id,communityScopedExportPlan))&&
      !['nonce','generation','birth','mac',o.id,r.id].some(x=>has(mine,x))&&
      theirs.length===1&&theirs[0].kind==='preferences'&&!has(theirs,text.unsigned));
    await db.prepare("INSERT INTO privacy_serving_jobs(operation_id,subject_id,subject_generation,request_digest,original_session_version,original_session_expires,state,created_at,retain_until) VALUES(?,?,?, ?,1,unixepoch()+600,'waiting_role',unixepoch(),unixepoch()+31622400)")
      .bind(pending,o.id,o.generation??'a'.repeat(32),'b'.repeat(64)).run();
    check('an organizer privacy hold blocks both reader access and confirmation',await held(()=>inbox(read))&&await held(()=>notes(reset)));
    await db.prepare('DELETE FROM privacy_serving_jobs WHERE operation_id=?').bind(pending).run();
    await db.prepare("INSERT INTO privacy_serving_jobs(operation_id,subject_id,subject_generation,request_digest,original_session_version,original_session_expires,state,created_at,retain_until) VALUES(?,?,?,?,1,unixepoch()+600,'waiting_role',unixepoch(),unixepoch()+31622400)")
      .bind(pending,r.id,r.generation??'c'.repeat(32),'d'.repeat(64)).run();
    check('a reader privacy hold overrides the earlier opt-in and read control',await held(()=>inbox(read)));
    await db.prepare('DELETE FROM privacy_serving_jobs WHERE operation_id=?').bind(pending).run();
    await notes(reset);
    const after=await reply('yes');
    check('clearing just the welcome keeps the signed note in place',has(after,text.signed)&&!has(after,text.welcome));
    const off=pick(await inbox(),'Turn off');
    await inbox(off);
    check('withdrawn consent invalidates earlier read controls and cannot be re-enabled by replay',
      await held(()=>inbox(read))&&await held(()=>inbox(on))&&!has(await inbox(),'Read notes'));
    const confirm=pick(await notes('reset:all'),'Clear all');
    await db.prepare("UPDATE community_events SET op_id='team316:inbox356' WHERE id=?").bind(id).run();
    check('private team dates cannot be read or edited through guild notes',await held(()=>notes(confirm))&&await held(()=>inbox()));
    await db.prepare('UPDATE community_events SET op_id=id,revision=revision+1 WHERE id=?').bind(id).run();
    const [edited]=await readCalendar219(env,o,id);
    check('an event edit retires the old notes and pending review',await held(()=>notes(confirm))&&await held(()=>inbox())&&
      !has(await operations343(env,o,edited,'notes','view',{}),text.signed));
    await db.prepare("UPDATE community_events SET status='cancelled' WHERE id=?").bind(id).run();
    check('cancelled raids close both note and inbox access',await held(()=>operations343(env,r,edited,'inbox','view',{}))&&
      await held(()=>operations343(env,o,edited,'notes','view',{})));
    await db.prepare("UPDATE community_events SET status='scheduled',retain_until=unixepoch()-1 WHERE id=?").bind(id).run();
    check('expired retention overrides the previously loaded future date',await held(()=>operations343(env,r,edited,'inbox','view',{}))&&
      await held(()=>operations343(env,o,edited,'notes','view',{})));
    // Isolate these rows so the terminal attribution scrub cannot touch the
    // other planning scenarios sharing the two synthetic accounts.
    await db.prepare("UPDATE site_settings SET updated_by=? WHERE updated_by=? AND key GLOB 'raid-tools343:inbox356:*'").bind(erase,o.id).run();
    await clearSettingsAttribution348(env,erase).run();
    check('erasure removes the organizer notes and pending review without changing another account',
      !(await copy(erase)).length&&(await copy(r.id)).length===1&&
      !await db.prepare('SELECT 1 FROM site_settings WHERE instr(value,?)>0').bind(text.signed).first());
  }finally{
    await db.batch([
      db.prepare('DELETE FROM privacy_serving_jobs WHERE operation_id=?').bind(pending),
      db.prepare("DELETE FROM site_settings WHERE key GLOB 'raid-tools343:inbox356:*' AND updated_by IN (?,?,?)").bind(o.id,r.id,erase),
      db.prepare('DELETE FROM community_event_signups WHERE event_id=?').bind(id),
      db.prepare('DELETE FROM community_events WHERE id=?').bind(id)
    ]);
  }
}
