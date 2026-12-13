// No exported production state. Generate Discord keys, synthetic accounts and native proofs locally.
import {currentRulesetProfile} from '../src/ruleset-profile.ts';
import worker from '../src/index.ts';
import {guideMessage, usesLegacyInviteQueue} from '../src/guide.ts';
import {raidAdmissionCatalogue316} from '../src/raid-schema316.ts';
import {createPrivacyWriteAdmissionDatabase} from '../src/privacy-write-admission.ts';
import {ADMISSION_PROTOCOL} from '../src/privacy-write-admission-catalogue.ts';
import {SHARED_MEMBER230_CONTRACT, SHARED_MEMBER230_GUILD, SHARED_MEMBER230_ROLE, SHARED_MEMBER230_SEAL_PREFIX} from '../src/shared-membership-cutover230.ts';
import {SHARED_MEMBER230_OLD_CUSTODY_CLEAR_SQL} from '../src/privacy-shared-member-cutover230.ts';
import {NATIVE_SCOPE232} from '../src/native-rank-reconciliation232.ts';
import {CANONICAL_RANKS233, CANONICAL_PROFILE233, NATIVE_NAMES233} from '../src/canonical-ranks233.ts';

const actor = '800000000000000301', banned = '800000000000000302', retiring = '800000000000000303';
const main = 'Synthetic Main', alt = 'Synthetic Alt';
const scope = {version:1, ...NATIVE_SCOPE232};
const bytes = value => new TextEncoder().encode(value);
const hex = data => Array.from(new Uint8Array(data), b => b.toString(16).padStart(2, '0')).join('');
const hash = async text => hex(await crypto.subtle.digest('SHA-256', bytes(text)));
const now = () => Math.floor(Date.now() / 1000);
const guid = index => 'Player-4613-1000000' + index;
async function setup(db, keys) {
  const layout = 'recorded-live-pre-seal-20261017';
  const epoch = 'b'.repeat(32), at = now();
  const catalogue = JSON.parse(raidAdmissionCatalogue316(layout));
  async function batch(statements) {while (statements.length) await db.batch(statements.splice(0, 40));}
  await batch([...catalogue.tables, ...catalogue.indexes, {sql:catalogue.slotSQL}].map(row => db.prepare(row.sql)));
  const closure = {version:1, contract:SHARED_MEMBER230_CONTRACT, operationId:'c'.repeat(32), priorEpoch:'a'.repeat(32),
    writeEpoch:epoch, sourceCommit:'d'.repeat(40), sourceTree:'e'.repeat(40), bundleSHA256:'f'.repeat(64),
    providerA:'11111111-2222-4333-8444-555555555555', writerCoverageSHA256:'1'.repeat(64),
    debtPredicateSHA256:await hash(SHARED_MEMBER230_OLD_CUSTODY_CLEAR_SQL), createdAt:at-3600, expiresAt:at-3300};
  const seal = JSON.stringify(closure);
  const names = ['Test Leader','Test Stewart','Test Council','Test Officer','Test Helper','Test Raider','Test Veteran','Test Backup',main,alt];
  await batch([
    db.prepare("INSERT INTO privacy_write_admission VALUES(1,?1,0,'','',0,0,?2,'serving')").bind(ADMISSION_PROTOCOL, epoch),
    db.prepare("INSERT INTO privacy_rejection_expiry_control VALUES(1,'original-guild-rejection-expiry-v1',0,0)"),
    db.prepare("INSERT INTO site_settings(key,value,updated_at)VALUES('auditTypedNames','115',?1)").bind(at),
    db.prepare("INSERT INTO site_settings(key,value,updated_at)VALUES(?1,?2,?3)").bind(SHARED_MEMBER230_SEAL_PREFIX + closure.operationId, seal, at),
    ...[actor,banned,retiring].map(id => db.prepare('INSERT INTO members(discord_id,banned) VALUES(?1,?2)').bind(id, id===banned ? 1 : 0)),
    db.prepare("INSERT INTO privacy_subjects(subject_id,generation,state,revision,created_at,updated_at)VALUES(?1,?2,'retiring',1,?3,?3)").bind(retiring,'7'.repeat(32),at),
    db.prepare("INSERT INTO roster_snapshots(id,exported_at,received_at,first_received_at,source,member_count,complete,trusted)VALUES(1,?1,?1,?1,?2,10,1,1)").bind(at,'addon-native-v1:'+JSON.stringify(scope)),
    ...names.map((name,i) => db.prepare("INSERT INTO roster_members(snapshot_id,name_key,name,guid,rank,rank_index,level)VALUES(1,?1,?2,?3,?4,?5,60)").bind(name.toLowerCase(), name, guid(i), NATIVE_NAMES233[i], i)),
    db.prepare("INSERT INTO characters(name_key,name,discord_id,status,bound_at,verified_at,member_since,source,guid)VALUES(?1,?2,?3,'member',?4,?5,?4,'councillor-browser',?6)").bind(main.toLowerCase(), main, actor, at-3600, at-3500, guid(8)),
  ]);
  await batch(catalogue.triggers.map(row => db.prepare(row.sql)));
  return {
    DB:db, PUBLIC_BASE_URL:'https://verify.example', SITE_HOST:'guild.example', GUILD_ID:SHARED_MEMBER230_GUILD,
    DISCORD_APP_ID:'800000000000000002', DISCORD_PUBLIC_KEY:hex(await crypto.subtle.exportKey('raw', keys.publicKey)),
    DISCORD_BOT_TOKEN:'synthetic-fixture-only', ROLE_GUILD_MEMBER:SHARED_MEMBER230_ROLE,
    WATCHER_TOKEN:'fixture-only-synthetic-watcher-354', VERIFY_SECRET:'fixture-only-synthetic-verify-354',
    VERIFY_MEMBERSHIP_ONLY:'true', VERIFY_NATIVE_SCOPE:JSON.stringify(scope), OFFICER_CHARACTERS:'Test Leader',
    ADMISSION_MODE:'auto', REQUEST_CODES:'on', BLOCKING_ROLE_IDS:'800000000000000011',
    PRIVACY_WRITE_ADMISSION_ENABLED:'true', PRIVACY_WRITE_ADMISSION_LAYOUT:layout, PRIVACY_WRITE_ADMISSION_EPOCH:epoch,
    PRIVACY_ERASURE_ENABLED:'true', PRIVACY_NATIVE_ERASURE_ENABLED:'true', PRIVACY_ERASURE_ATTEMPT_DISCIPLINE:'true',
    MEMBERSHIP_ROLE_SETTLEMENT_ENABLED:'true', SHARED_MEMBERSHIP230_MODE:'enabled',
    SHARED_MEMBERSHIP230_CLOSURE_JSON:seal, SHARED_MEMBERSHIP230_CLOSURE_SHA256:await hash(seal),
    CANONICAL_RANKS233:JSON.stringify({version:1, enabled:true, profile:CANONICAL_PROFILE233, guildId:SHARED_MEMBER230_GUILD,
      ranks:CANONICAL_RANKS233.map(row => ({...row, permissions:'0'}))}),
  };
}
async function signedWhisper(env, code, index=9) {
  const character = alt, observedAt = now();
  const scopeHash = (await hash('native-scope|1|'+scope.guild+'|'+scope.realm)).slice(0,16);
  const key = await crypto.subtle.importKey('raw', bytes(env.VERIFY_SECRET), {name:'HMAC',hash:'SHA-256'}, false, ['sign']);
  const text = ['membership',1,character.toLowerCase(),guid(index),code,1,observedAt,scopeHash].join('|');
  const mac = hex(await crypto.subtle.sign('HMAC', key, bytes(text))).slice(0,32);
  return {character, code, source:'whisper', guid:guid(index), nativeMembership:{version:1,member:true,observedAt,scopeHash,mac}};
}
export default {async fetch(_request, {DB:db}, ctx) {
  const passed = [];
  const check = (label, ok, detail='') => {if (!ok) throw Error(label + ' ' + detail); passed.push(label);};
  try {
    const keys = await crypto.subtle.generateKey({name:'Ed25519'}, true, ['sign','verify']);
    const env = await setup(db, keys);
    const guide = guideMessage(env, currentRulesetProfile(), true, await usesLegacyInviteQueue(env));
    const button = guide.components.flatMap(row => row.components).find(item => item.custom_id==='guide:another');
    check('native guide exposes Verify another character', button?.type===2 && button.label==='Verify another character');
    let serial = 880000000000000000n;
    const next = () => String(++serial);
    async function click(id, account=actor, valid=true, custom=button.custom_id) {
      const slash = custom==='/verify';
      const body = JSON.stringify({id, type:slash ? 2 : 3, application_id:env.DISCORD_APP_ID, token:'synthetic-interaction',
        guild_id:env.GUILD_ID, channel_id:'810000000000000354', member:{user:{id:account, username:'fixture'}, roles:[]},
        data:slash ? {name:'verify',type:1} : {custom_id:custom, component_type:2}});
      const time = String(now());
      const signature = hex(await crypto.subtle.sign('Ed25519', keys.privateKey, bytes(time+body)));
      const response = await worker.fetch(new Request(env.PUBLIC_BASE_URL+'/interactions', {method:'POST', body,
        headers:{'Content-Type':'application/json','X-Signature-Ed25519':valid?signature:'0'.repeat(128),'X-Signature-Timestamp':time}}),env,ctx);
      if (!response.ok) return {status:response.status};
      const payload = await response.json(), content = payload?.data?.content || '';
      const code = /Your code: \x60([A-Z0-9]+)\x60/.exec(content)?.[1];
      return {status:response.status, private:payload.type===4 && payload.data.flags===64, code, content};
    }
    const submit = (whisper, auth=true) => worker.fetch(new Request(env.PUBLIC_BASE_URL+'/ingest/verify?keyVersion=launch-membership-v1', {
      method:'POST', headers:{'Content-Type':'application/json',Authorization:'Bearer '+(auth ? env.WATCHER_TOKEN : 'invalid')},
      body:JSON.stringify(whisper)}),env,ctx);
    const links = async () => (await db.prepare('SELECT * FROM characters WHERE discord_id=?1 ORDER BY name_key').bind(actor).all()).results;
    const tickets = async () => (await db.prepare('SELECT discord_id,consumed_at,consumed_source,name FROM pending').all()).results;
    const [initial] = await links();
    check('original character is a verified Member', initial.guid===guid(8) && initial.status==='member' && !!initial.verified_at);
    check('unsigned component cannot issue a ticket', (await click(next(), actor, false)).status===401 && !(await tickets()).length);
    for (const [id, label] of [[banned,'banned'],[retiring,'privacy-retiring']]) {
      const held = await click(next(), id);
      check(label+' subject cannot receive a ticket', !held.code && (id===retiring ? held.status===503 : held.private && held.content.includes('cannot verify')) && !(await tickets()).length, held.status);
    }
    const original = next(), first = await click(original);
    check('linked account receives a private request ticket for another character', first.private && first.code?.length===7, first.status);
    const repeat = await click(next());
    check('new click before use returns same open ticket once', repeat.private && repeat.code===first.code && (await tickets()).length===1);
    const whisper = await signedWhisper(env, first.code);
    check('Watcher authentication is enforced', (await submit(whisper,false)).status===401);
    for (const [label,invalid] of [['forged MAC',{...whisper,nativeMembership:{...whisper.nativeMembership,mac:'0'.repeat(32)}}],
                                  ['different roster GUID',await signedWhisper(env, first.code, 7)]]) {
      await submit(invalid);
      const before = await tickets();
      check(label+' leaves original and ticket intact', before.length===1 && before[0].consumed_at===null &&
        JSON.stringify(await links())===JSON.stringify([initial]));
    }
    const response = await submit(whisper), result = await response.json();
    check('signed whisper accepted for same account', response.ok && result.result==='member' && result.discordId===actor && result.name===alt,
      String(response.status)+' '+(result.result||result.error));
    const linked = await links(), consumed = await tickets();
    check('original Member link unchanged', linked.length===2 && JSON.stringify(linked[1])===JSON.stringify(initial));
    check('second distinct GUID is a verified Member link', linked[0].name===alt && linked[0].guid===guid(9) && linked[0].status==='member' && !!linked[0].verified_at);
    check('exactly one request consumed for the alt', consumed.length===1 && consumed[0].discord_id===actor && consumed[0].name===alt &&
      !!consumed[0].consumed_at && consumed[0].consumed_source==='whisper');
    const again = await (await submit(whisper)).json();
    check('repeat whisper has no pending claim or duplicate', again.result==='no_pending' &&
      JSON.stringify(await links())===JSON.stringify(linked) && JSON.stringify(await tickets())===JSON.stringify(consumed));
    const replay = await click(original);
    check('replayed interaction cannot issue a second request', replay.private && JSON.stringify(await tickets())===JSON.stringify(consumed));
    const cached = (await db.prepare('SELECT response FROM seen_interactions').all()).results;
    check('ticket text excluded from all replay rows and duplicate replies', !replay.content.includes(first.code) &&
      cached.length>=2 && !JSON.stringify(cached).includes(first.code));
    // A queued retry can straddle deployment. Even a pre-fix cached payload is ineligible.
    const old = next(), legacy = JSON.stringify({status:200,body:JSON.stringify({type:4,data:{flags:64,content:'old-fixture-ticket'}})});
    const writer = createPrivacyWriteAdmissionDatabase(db,'writer',env.PRIVACY_WRITE_ADMISSION_LAYOUT,env.PRIVACY_WRITE_ADMISSION_EPOCH);
    await writer.prepare('INSERT INTO seen_interactions(id,seen_at,response) VALUES(?1,?2,?3)').bind(old,now(),legacy).run();
    const prior = await click(old);
    check('pre-upgrade cached reply cannot redisclose a code', prior.private && !prior.content.includes('old-fixture-ticket') &&
      JSON.stringify(await tickets())===JSON.stringify(consumed));
    const other = '800000000000000304';
    for (const command of ['/verify','guide:verify']) {
      const issue = next(), current = await click(issue,other,true,command), duplicate = await click(issue,other,true,command);
      check(command+' returns the code only on the first delivery of each interaction', current.private && !!current.code &&
        duplicate.private && !duplicate.content.includes(current.code));
    }
    const later = await click(next(),other);
    check('no additional ticket opened across verification entry points', !!later.code && (await tickets()).length===2);
    const outsider = await signedWhisper(env, later.code);
    const conflict = await (await submit(outsider)).json();
    check('a different Discord account cannot take the linked alt', conflict.result==='bound_elsewhere' &&
      JSON.stringify(await links())===JSON.stringify(linked), conflict.result);
    const privacy = '800000000000000305', heldId = next(), valid = await click(heldId,privacy);
    check('fresh synthetic subject can request a code', valid.private && !!valid.code);
    await writer.prepare("INSERT INTO privacy_subjects(subject_id,generation,state,revision,created_at,updated_at)VALUES(?1,?2,'retiring',1,?3,?3)").bind(privacy,'1'.repeat(32),now()).run();
    const held = await submit(await signedWhisper(env,valid.code));
    check('privacy transition after issuance prevents ticket consumption', held.status===409 &&
      (await held.json()).result==='privacy_held' && (await tickets()).find(row=>row.discord_id===privacy)?.consumed_at===null, held.status);
    return Response.json(passed);
  } catch (error) {
    return new Response(JSON.stringify({lastPassed:passed.at(-1), error:error.message}), {status:500});
  }
}};
