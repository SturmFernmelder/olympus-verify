import worker from '../src/index.ts';
import {NATIVE_GUILD232,NATIVE_SCOPE232} from '../src/native-rank-reconciliation232.ts';
import {titanLogPrefix410,titanPrefix404,titanCopy404} from '../src/raid-weekly-data394.ts';
import {clearSettingsAttribution348} from '../src/raid-feeds-data348.ts';
import {provision} from './qualification_runtime_test.mjs';
import {countingD1,fullScans} from './d1_statement_budget.mjs';

export default {async fetch(request,{DB:db},ctx){
  const checks=[];
  const check=(name,ok,detail)=>{if(!ok)throw Error(name+' '+JSON.stringify(detail));checks.push(name);};
  try{
    const packets=await request.json(),fixture=await provision(db);
    const counter=countingD1(db), writer=fixture.DB;
    const env={...fixture,DB:counter.native,GUILD_ID:NATIVE_GUILD232,
      VERIFY_NATIVE_SCOPE:JSON.stringify({version:1,...NATIVE_SCOPE232}),VERIFY_MEMBERSHIP_ONLY:'true',
      COMMUNITY_FEATURES:'events,attendance',VERIFY_SECRET:'fixture-member-secret'};
    const now=packets.record.at,start=packets.record.pulls[0][0],respondent='820000000000000410';
    const birth='4'.repeat(32),key=titanPrefix404+birth+':-',guid='Player-9999-00000002';
    const poll={revision:2,since410:start-1,ref402:'a'.repeat(32),hours:'1'.repeat(168),sizes:[10,20,40],
      retain:now+365*86400,profile:{linked:true,first:'Winter',last:'Healer',guild:'OLYMPUS PRIME',cls:'Priest'}};
    const sql=(s,...params)=>writer.prepare(s).bind(...params);
    const vote=value=>sql('UPDATE site_settings SET value=? WHERE key=?',JSON.stringify(value),key);
    const rows=async()=>(await db.prepare('SELECT key,value,updated_at,updated_by FROM site_settings WHERE key GLOB ? ORDER BY key')
      .bind(titanLogPrefix410+'*').all()).results;
    const copy=async()=>JSON.parse((await db.prepare(titanCopy404).bind(respondent).raw())[0][1]);
    const send=async(body,options={})=>{
      const headers={Authorization:'Bearer '+(options.token??env.WATCHER_TOKEN),'Content-Type':'application/json'};
      counter.start();
      const res=await worker.fetch(new Request('https://verify.example'+(options.path||packets.path),
        {method:'POST',headers,body:JSON.stringify(body)}),{...env,...options.env},ctx);
      const log=counter.stop();
      return {status:res.status,data:res.headers.get('content-type')?.includes('application/json')?await res.json():null,log};
    };
    const fake=JSON.stringify(Array.from({length:999},(_,i)=>({id:String(830000000000000001n+BigInt(i)),
      name:'Other '+i,guid:'Player-9998-'+String(i+1).padStart(8,'0')})));
    await writer.batch([
      sql('INSERT INTO members(discord_id) VALUES(?)',respondent),
      sql('INSERT INTO site_users(discord_id,first_login,last_login,account_incarnation) VALUES(?,?,?,?)',respondent,start-100,now,birth),
      sql("INSERT INTO characters(name_key,name,discord_id,status,bound_at,verified_at,guid) VALUES('winter healer','Winter Healer',?,'member',?,?,?)",
        respondent,start-100,start-80,guid),
      sql('INSERT INTO site_settings(key,value,updated_at,updated_by) VALUES(?,?,?,?)',key,JSON.stringify(poll),now,respondent),
      sql("INSERT INTO members(discord_id) SELECT value->>'id' FROM json_each(?)",fake),
      sql(`INSERT INTO characters(name_key,name,discord_id,status,bound_at,verified_at,guid)
        SELECT lower(value->>'name'),value->>'name',value->>'id','member',?2,?2,value->>'guid' FROM json_each(?1)`,fake,start-100),
      sql(`INSERT INTO site_users(discord_id,first_login,last_login)
        SELECT value->>'id',?2,?2 FROM json_each(?1)`,fake,start-100),
      sql(`INSERT INTO site_settings(key,value,updated_at,updated_by)
        SELECT ?1||account_incarnation||':-',json_set(?2,'$.profile.first','Other','$.profile.last',substr(c.name,7)),?3,u.discord_id
        FROM site_users u JOIN characters c ON c.discord_id=u.discord_id WHERE u.discord_id<>?4`,
        titanPrefix404,JSON.stringify(poll),now,respondent),
      sql(`INSERT INTO site_settings(key,value,updated_at)
        SELECT 'unrelated:'||account_incarnation,'non-JSON setting',? FROM site_users`,now)
    ]);
    await db.prepare('ANALYZE').run();
    const before=await copy();
    check('no bearer cannot reach combat-log intake',(await send(packets.record,{token:'missing'})).status===401);
    for(const [name,body,options] of [
      ['missing version',packets.record,{path:packets.path.split('?')[0]}],
      ['duplicate version',packets.record,{path:packets.path+'&keyVersion=raid-log-v1'}],
      ['disabled attendance',packets.record,{env:{COMMUNITY_FEATURES:'events'}}],
      ['legacy verification',packets.record,{env:{VERIFY_MEMBERSHIP_ONLY:'false'}}],
      ['different signature context',packets.record,{env:{VERIFY_SECRET:'another-fixture'}}],
      ['mode swap',{...packets.preview,mode:'record'}],['unknown field',{...packets.record,name:'Player'}],
      ...['wrong','absent','old','future','duplicate','stale','invalid'].map(k=>[k,packets[k]])
    ]){
      const r=await send(body,options);
      check('refuse '+name,r.status>=400&&r.status<500,r.status);
    }
    const preview=await send(packets.preview);
    check('Python Watcher preview reaches the admitted route without a write',
      preview.status===200&&preview.data.mode==='preview'&&preview.data.ok===true&&preview.data.received===1&&
      preview.data.added===0&&!(await rows()).length,[preview.status,preview.data]);
    const skip=async(name,packet=packets.record)=>{
      const r=await send(packet);
      check(name,r.status===200&&r.data.added===0&&!(await rows()).length,[r.status,r.data]);
    };
    await skip('unmatched temporary player tags never attach',packets.unknown);
    for(const [label,change] of [
      ['the vote started after the pull',{since410:start+1}],['expired vote',{retain:now-1}],
      ['withdrawal',{hours:null}],['selected another character',{profile:{...poll.profile,first:'Other'}}]
    ]){
      await vote({...poll,...change}).run();
      await skip(label);
    }
    await vote(poll).run();
    const old=titanPrefix404+'b'.repeat(32)+':-';
    await sql('UPDATE site_settings SET key=? WHERE key=?',old,key).run();
    await skip('reply from an earlier account lifetime');
    await sql('UPDATE site_settings SET key=? WHERE key=?',key,old).run();
    for(const [label,table,field,held,normal] of [
      ['website exclusion','site_users','denied',1,0],['ban','members','banned',1,0],
      ['verification pending','characters','status','queued','member'],
      ['later ownership proof','characters','verified_at',start+1,start-80],
      ['recreated character','characters','guid','Player-9999-99999998',guid]
    ]){
      const update=v=>sql('UPDATE '+table+' SET '+field+'=? WHERE discord_id=?',v,respondent).run();
      await update(held);await skip(label);await update(normal);
    }
    await sql("UPDATE characters SET guid=? WHERE name_key='other 0'",guid).run();
    await skip('conflicting GUID is held');
    await sql("UPDATE characters SET guid='Player-9998-00000001' WHERE name_key='other 0'").run();
    const write=await send(packets.record),one=await rows(),entry=JSON.parse(one[0]?.value??'{}');
    check('Python-signed pull records exactly one private positive day for the verified applicant',
      write.status===200&&write.data.ok&&write.data.mode==='record'&&write.data.added===1&&write.data.received===1&&
      one.length===1&&one[0].updated_by===respondent&&entry.size===20&&entry.at===start&&entry.retain===start+31536000,
      [write.status,write.data,one.length]);
    check('no names, GUIDs, tags, pull counts, boss, notes or raw records in a stored value or receipt',
      /^[a-p]{24}$/.test(entry.seat)&&Object.keys(entry).sort().join()==='at,retain,seat,size'&&
      Object.keys(write.data).sort().join()==='added,mode,ok,received');
    const replay=await send(packets.record);
    check('a repeated upload changes neither the day nor its expiry',
      replay.status===200&&replay.data.added===0&&JSON.stringify(one)===JSON.stringify(await rows()));
    await vote({...poll,retain:now+86400}).run();
    const several=await send(packets.multiple),all=await rows();
    check('one day per size despite multiple pulls, newly added rows bounded by answer expiry',
      several.status===200&&several.data.added===2&&several.data.received===4&&all.length===3&&
      all.filter(r=>JSON.parse(r.value).size!==20).every(r=>JSON.parse(r.value).retain===now+86400),several.data);
    const packed=await copy();
    check('own-copy export omits seat tokens, exposes only the three summaries and preserves the vote',
      !before.logDays.length&&packed.logDays.length===3&&packed.logDays.every(d=>Object.keys(d).sort().join()==='at,retain,size')&&
      packed.hours===before.hours&&!JSON.stringify(packed).includes(guid));
    const plans=await fullScans(db,several.log,['characters','members','site_users','site_settings']);
    check('at roster scale '+several.log.length+' physical statements, '+plans.explained+' plans with no full member scans',
      several.log.length>0&&several.log.length<100&&plans.explained>=3&&plans.scans.length===0,plans);
    await clearSettingsAttribution348(fixture,respondent).run();
    check('account erasure also removes the automatic day summaries',!(await rows()).length);
    return Response.json({checks});
  }catch(e){return Response.json({checks,error:String(e)+' '+e.stack},{status:500});}
}};
