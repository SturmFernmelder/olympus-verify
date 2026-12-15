import worker from '../src/index.ts';

// Exercise the real signature, guild/channel guards, Discord response format and
// interaction ledger together, using the baseline's disposable Workerd database.
export async function checkPrimeApplicationDispatch(env, check, ctx) {
  const guild = '236932545793490944', app = '800000000000001327';
  const lobby = '810000000000001327', review = '820000000000001327';
  const actor = '830000000000001327';
  const keys = await crypto.subtle.generateKey({name:'Ed25519'},true,['sign','verify']);
  const hex = bytes => Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2,'0')).join('');
  const cfg = {...env, GUILD_ID:guild, SITE_GUILD_ID:guild, DISCORD_APP_ID:app, ROLE_MODERATOR:'840000000000001327',
    DISCORD_PUBLIC_KEY:hex(await crypto.subtle.exportKey('raw',keys.publicKey))};
  await cfg.DB.batch([['prime-applications',lobby],['prime-application-review',review]].map(([name, channel]) =>
    cfg.DB.prepare("INSERT INTO intro_posts(guild_id,intro_key,parent_id,channel_id,message_id,hash,posted_at,updated_at) VALUES(?1,?2,?3,?4,?5,'pinned:00112233445566778899aabb',1,1)")
      .bind(guild,name,'850000000000001327',channel,'860000000000001327')));
  let serial = 0;
  const next = () => String(870000000000001327n + BigInt(++serial));
  async function click(id, channel, button, overrides={}) {
    const content = JSON.stringify({id,type:3,application_id:app,token:'synthetic-test-interaction-token',
      guild_id:guild,channel_id:channel,member:{user:{id:actor,username:'synthetic'},roles:[]},
      data:{custom_id:button,component_type:2},...overrides});
    const time = String(Math.floor(Date.now()/1000));
    const sig = hex(await crypto.subtle.sign('Ed25519',keys.privateKey,new TextEncoder().encode(time+content)));
    const request = new Request(cfg.PUBLIC_BASE_URL+'/interactions',{method:'POST',body:content,
      headers:{'Content-Type':'application/json','X-Signature-Ed25519':sig,'X-Signature-Timestamp':time}});
    return worker.fetch(request,cfg,ctx);
  }
  const id = next(), form = await (await click(id,lobby,'primeapp:apply')).json();
  check('real signed PRIME Apply opens a five-field private modal', form.type===9 && form.data.components.length===5 && form.data.custom_id.length<=100,form.type);
  check('modal has separate first and last names, level, class and role',form.data.components.map(row=>row.component.custom_id).join('|')==='first|last|level|class|role');
  const cached = await cfg.DB.prepare('SELECT response FROM seen_interactions WHERE id=?1').bind(id).first();
  check('private modal answers and stage tokens excluded from interaction ledger',!!cached?.response && !cached.response.includes(form.data.custom_id));
  const again = await (await click(id,lobby,'primeapp:apply')).json();
  check('duplicate interaction receives only private replay notice',again.type===4 && again.data.flags===64 && !again.data.components);
  const wrong = await (await click(next(),review,'primeapp:apply')).json();
  check('applicant cannot open form from other channels',wrong.type===4 && wrong.data.flags===64 && !wrong.data.components);
  const denied = await (await click(next(),review,'primeapp:queue')).json();
  check('ordinary member cannot open moderator queue',denied.type===4 && denied.data.flags===64 && !denied.data.components);
  const setup = await (await click(next(),lobby,'primeapp:setup')).json();
  check('ordinary member cannot run channel setup',setup.type===4 && setup.data.flags===64 && !setup.data.components);
  check('other guild refused at signed entrypoint',(await click(next(),lobby,'primeapp:apply',{guild_id:'880000000000001327'})).status===204);
}
