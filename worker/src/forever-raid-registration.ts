import type {Env} from './env';
import {DiscordError, rest} from './discord';
import {discordCommandOwner225} from './discord-command-owner225';
import {GUILD_COMMANDS_228} from './guild-command-definitions228';
import {validForeverInstall} from './forever-discord';

const source='236932545793490944', destination='1578862258392408185', app='1550176895671341076';
const raidRoom='1578863624179548270';
const names=['raid','event'] as const;
type RaidName=typeof names[number];
type Row=Record<string,unknown>;
type Registry={unrelated:string, entries:Map<RaidName,Row>};
const definitions=new Map(GUILD_COMMANDS_228.filter(c=>c.name==='raid'||c.name==='event').map(c=>[c.name,c]));
const endpoint=(guild:string)=>'/applications/'+app+'/guilds/'+guild+'/commands';
function object(value:unknown):value is Row {return !!value && typeof value==='object' && !Array.isArray(value);}
function canonical(value:unknown):unknown {
  if(Array.isArray(value))return value.map(canonical);
  if(!object(value))return value;
  return Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])]));
}
function definition(row:Row):string {
  const normalize=(node:unknown,root:boolean):unknown=>{
    if(Array.isArray(node))return node.map(v=>normalize(v,false));
    if(!object(node))return node;
    const fields:Row={};
    for(const [key,value] of Object.entries(node)){
      if(root && ['id','guild_id','application_id','version'].includes(key))continue;
      if(root && (key==='dm_permission'||key==='default_permission') && value===true)continue;
      if(root && ['default_member_permissions','contexts','integration_types'].includes(key) && value===null)continue;
      if(root && key==='nsfw' && value===false)continue;
      if(!root && (key==='autocomplete'||key==='required') && value===false)continue;
      if(key==='options' && Array.isArray(value) && !value.length)continue;
      if((key==='name_localizations'||key==='description_localizations') && (value===null||(object(value)&&!Object.keys(value).length)))continue;
      fields[key]=normalize(value,false);
    }
    if(root)fields.type??=1;
    return fields;
  };
  return JSON.stringify(canonical(normalize(row,true)));
}
function inventory(value:unknown,guild:string):Registry {
  if(!Array.isArray(value)||value.length>200)throw new Error('invalid inventory');
  const keys=new Set<string>(), ids=new Set<string>(), entries=new Map<RaidName,Row>(), unrelated:string[]=[];
  for(const row of value){
    if(!object(row)||row.guild_id!==guild||row.application_id!==app||typeof row.id!=='string'||!/^\d{17,20}$/.test(row.id)
      ||typeof row.name!=='string'||!Number.isInteger(row.type)||!row.type||Number(row.type)<1||Number(row.type)>4)throw new Error('ambiguous command');
    const key=row.type+'/'+row.name;
    if(ids.has(row.id)||keys.has(key))throw new Error('duplicate command');
    ids.add(row.id);keys.add(key);
    const expected=definitions.get(row.name);
    if(row.type===1 && expected){
      if(definition(row)!==definition(expected))throw new Error('conflicting raid command');
      entries.set(row.name as RaidName,row);
    }else unrelated.push(JSON.stringify(canonical(row)));
  }
  return {entries,unrelated:JSON.stringify(unrelated.sort())};
}
/** Signed owner setup button, resumable after partial registration. A lost reply
 * is settled by readback. Unknown attempts cannot be replayed by another click. */
export async function registerForeverRaidCommands(env:Env,actorId:string,guildId:string):Promise<{ok:boolean,message:string}> {
  const permitted=()=>{if(!discordCommandOwner225(env,actorId,guildId)||!validForeverInstall(env)||env.FOREVER_RAID_CHANNEL_ID!==raidRoom)throw new Error('invalid installation');};
  if(!discordCommandOwner225(env,actorId,guildId))return {ok:false,message:'Only the configured bot owner can move these commands from Asmongold.'};
  const read=async(guild:string)=>inventory(await rest(env,'GET',endpoint(guild)+'?with_localizations=true',undefined,1),guild);
  let mutated=false;
  try {
    permitted();
    const [bot,room]=await Promise.all([rest<Row>(env,'GET','/guilds/'+destination+'/members/'+app,undefined,1),
      rest<Row>(env,'GET','/channels/'+raidRoom,undefined,1)]);
    if(!object(bot)||!object(bot.user)||bot.user.id!==app||bot.user.bot!==true||bot.pending===true)throw new Error('bot absent');
    if(!object(room)||room.id!==raidRoom||room.guild_id!==destination||(room.type!==0&&room.type!==5))throw new Error('raid venue absent');
    const [from,to]=await Promise.all([read(source),read(destination)]);
    const current=async(guild:string)=>{
      const state=await read(guild);
      if(state.unrelated!==(guild===source?from:to).unrelated)throw new Error('inventory changed');
      return state.entries;
    };
    const ensureDestination=async()=>{
      const actual=await current(destination);
      if(!names.every(name=>actual.has(name)))throw new Error('destination incomplete');
    };
    const step=async(guild:string,name:RaidName,original?:string)=>{
      const create=guild===destination;
      const key='forever:raid-registration:v1:'+guild+':'+name+':'+(original??'create');
      const nonce=crypto.randomUUID();
      const claim=await env.DB.prepare('INSERT INTO site_settings(key,value,updated_at) VALUES(?,?,unixepoch()) ON CONFLICT(key) DO NOTHING RETURNING key').bind(key,nonce).first();
      const release=async()=>{await env.DB.prepare('DELETE FROM site_settings WHERE key=? AND value=?').bind(key,nonce).run();};
      let sent=false;
      try {
        if(!create)await ensureDestination();
        const existing=(await current(guild)).get(name);
        if(create?!!existing:!existing){if(claim)await release();return;}
        if(!claim||(!create&&existing!.id!==original))throw new Error('unresolved claim or replaced command');
        try {
          permitted();
          sent=true;
          if(create)await rest(env,'POST',endpoint(guild),definitions.get(name),1,undefined,undefined,false,permitted);
          else await rest(env,'DELETE',endpoint(guild)+'/'+original,undefined,1,undefined,undefined,false,permitted);
        }catch(error){
          if(error instanceof DiscordError && [400,401,403,429].includes(error.status)){
            sent=false;
            throw error;
          }
          // A lost reply may have followed an accepted write.
        }
        mutated=true;
        const observed=(await current(guild)).get(name);
        if(create?!observed:!!observed)throw new Error('write unconfirmed');
        await release();
      }catch(error){if(claim&&!sent)await release();throw error;}
    };
    for(const name of names)if(!to.entries.has(name))await step(destination,name);
    await ensureDestination();
    for(const name of names){
      const original=from.entries.get(name);
      if(original)await step(source,name,String(original.id));
    }
    await ensureDestination();
    if((await current(source)).size)throw new Error('source not retired');
    return {ok:true,message:'Verified /raid and /event in Olympus Forever and verified their removal from Asmongold. Other commands were preserved.'};
  }catch{
    return {ok:false,message:mutated?'Raid command setup paused after a change. Check both registries and run setup again to confirm the remaining steps.':'Raid command setup paused. Check the bot installation, the two command definitions and the current registry before trying again.'};
  }
}
