import type {Env} from './env';
import type {CalendarEvent219} from './guild-calendar219';
import {type GuildActor219,guildActorBatch219,guildStaffNow219} from './guild-command-authority219';
import {now} from './db';
import {communityFeatures,randomToken} from './community-context';
import {sign} from './site-core';
import {OLYMPUS_FOREVER_ID,validForeverInstall} from './forever-discord';
import {type RaidTemplateSlot340,readRaidTemplate340,commitRaidTemplate340} from './raid-extra330';
import {parseSeatLimits335} from './raid-seat-policy335';
import {currentEmoji338,parseForm338} from './raid-signup-form-data338';
import {presetSlots340} from './raid-web-presets340';
import {OpsInput343,type OpsForm343,type OpsView343} from './raid-ops-types343';

import {fromJSON403,jsonTemplate403} from './raid-templates403';
type Slot=RaidTemplateSlot340;
type Saved=Awaited<ReturnType<typeof readRaidTemplate340>>;
type Settings=NonNullable<Saved['settings']>;
type Draft={slot:Slot;document:string;revision:number;retain:number;nonce:string};
const title='Guild signup templates';
const stale=()=>new OpsInput343('The preview expired or the shared preset changed. Import again to compare the current values.');
const help='OLY1 followed by minutes, capacity (0 for no cap), tanks, healers and damage. Choose manual or auto on line two. Add limit, ask or icon lines as needed.';
const sample=(size:number)=>[
  'OLY1 180 '+(size===40?'40 2 8 30':size===20?'20 2 4 14':'10 2 2 6'),
  'auto','limit role/healer='+(size===40?8:size===20?4:2),'ask Can you stay for the full raid?','icon healer=💚'
].join('\n');
export const templatesForm343:OpsForm343={
  title:'Preview a guild template',
  fields:[['slot','Slot (progression, farm or pickup)',11,true],
    ['template','OLY1 or JSON · first 500 characters',500,true],
    ['more','More complete lines (optional)',500,false],
    ['extra','More complete lines (optional)',500,false],
    ['last','Final lines (optional)',500,false]]
};
const isSlot=(v:string):v is Slot=>presetSlots340.some(slot=>slot===v);
const unsafe=(q:string)=>/[@<>`\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069]|https?:|discord\.gg|www\.|\d{10}|[a-zA-Z0-9_\-]{28}|\b(?:token|password|passphrase|secret|credential|api key)\b/iu.test(q);
const limits=(s:Settings)=>s.seatPolicy?.limits.map(l=>(l.kind==='role'?'role/':'')+l.key+'='+l.max)??[];
const icons=(s:Settings)=>Object.entries(s.signupForm?.emoji??{}).map(([k,v])=>k+'='+v);

// Portable fields are deliberately enumerated. No participant, event details,
// answer, authority, destination, original revision or delivery rule is copied.
function exportTemplate(s:Settings):string {
  const t=s.roleTargets,questions=s.signupForm?.questions??[];
  if(questions.some(unsafe))throw new OpsInput343('Remove links, mentions and sensitive text from the shared questions before exporting.');
  const lines=[['OLY1',s.minutes,s.capacity??0,t?.tank??0,t?.healer??0,t?.damage??0].join(' '),s.seatPolicy?'auto':'manual',
    ...limits(s).map(v=>'limit '+v),...questions.map(q=>'ask '+q),...icons(s).map(v=>'icon '+v)];
  return lines.join('\n');
}

function parseDocument(text:string,slot:Slot,version:number):Settings{
  const lines=fromJSON403(text).split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  const header=/^OLY1 (\d{1,3}) (\d{1,3}) (\d{1,3}) (\d{1,3}) (\d{1,3})$/.exec(lines.shift()??'');
  const policy=lines.shift();
  if(!header||!['manual','auto'].includes(policy??''))throw new OpsInput343(help);
  const minutes=Number(header[1]),cap=Number(header[2]),tank=Number(header[3]),healer=Number(header[4]),damage=Number(header[5]);
  if(minutes<15||minutes>720||Math.max(cap,tank,healer,damage)>100||cap&&tank+healer+damage>cap)
    throw new OpsInput343('Use 15–720 minutes and 0–100 places. Keep the role targets within the total capacity.');
  const rules:string[]=[],questions:string[]=[],emoji:string[]=[];
  for(const line of lines){
    if(policy==='auto'&&/^limit [a-z/\-]+=\d{1,3}$/.test(line))rules.push(line.slice(6));
    else if(/^ask \S/.test(line)&&!unsafe(line.slice(4)))questions.push(line.slice(4));
    else if(/^icon [a-z]+=\S+$/.test(line))emoji.push(line.slice(5));
    else throw new OpsInput343('Use limit priest/holy=2 with auto, ask followed by a public question, or icon healer=💚. Omit private details and links.');
  }
  try{
    const signupForm=parseForm338(questions.join('\n'),emoji.join('\n'));
    const seatPolicy=policy==='auto'?{slot,version,limits:parseSeatLimits335(rules.join(',')||'capacity only')}:undefined;
    return {minutes,capacity:cap||null,roleTargets:tank||healer||damage?{tank,healer,damage}:null,
      ...(questions.length||emoji.length?{signupForm}:{}),...(seatPolicy?{seatPolicy}:{})};
  }catch{
    throw new OpsInput343('Check the 25 unique seat limits, up to three distinct 45-character questions and one supported icon per RSVP choice.');
  }
}
async function iconsReady(env:Env,s:Settings){
  if(s.signupForm)try{await currentEmoji338(env,s.signupForm,true);}
  catch{throw new OpsInput343('Use Unicode or an available, unrestricted Olympus Forever emoji.');}
}

function differences(before:Settings|null,after:Settings){
  const describe=(s:Settings)=>{
    const t=s.roleTargets;
    return [s.minutes+' minutes',s.capacity?s.capacity+' seats':'no cap',
      t?t.tank+' tanks, '+t.healer+' healers, '+t.damage+' damage':'no targets',s.seatPolicy?'automatic seats':'manual seats'].join(' · ');
  };
  const lines=['Before · '+(before?describe(before):'empty slot'),'After · '+describe(after)];
  const changes=(name:string,oldList:string[],newList:string[])=>{
    const removed=oldList.filter(x=>!newList.includes(x)),added=newList.filter(x=>!oldList.includes(x));
    if(removed.length)lines.push('Remove '+name+' · '+removed.join(' · '));
    if(added.length)lines.push('Add '+name+' · '+added.join(' · '));
  };
  changes('limits',before?limits(before):[],limits(after));
  const was=before?.signupForm?.questions??[],next=after.signupForm?.questions??[];
  if(JSON.stringify(was)!==JSON.stringify(next))
    lines.push('Replace '+was.length+' questions with '+next.length+(next.length?' · '+next.join(' · '):''));
  const keys=(s:Settings)=>Object.keys(s.signupForm?.emoji??{});
  const removed=before?keys(before).filter(k=>!keys(after).includes(k)):[];
  if(removed.length)lines.push('Remove icons · '+removed.join(', '));
  if(icons(after).length)lines.push('New icon set · '+icons(after).join(' · '));
  return lines;
}

// One validated preview per organizer. It expires even if the dialog is closed.
// Its opaque key and confirmation cover the current account generation and
// session without persisting a member identifier or the confirmation token.
export async function templates343(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,fields:Record<string,string>):Promise<OpsView343>{
  if(a.guild!==OLYMPUS_FOREVER_ID||!validForeverInstall(env)||!communityFeatures(env).has('events')||!await guildStaffNow219(env,a))
    throw new OpsInput343('Open a shared guild template as an Olympus Forever organizer.');
  const back={label:'Back to guild templates',value:'view'};
  const enter='Paste or edit the text in the preview form. Split long templates between complete lines. Use public questions only. Omit names and credentials.';
  if(value==='view'){
    const lines=[help,enter,'Or paste an Olympus template JSON export, using complete lines. You can edit it before the preview.','Automatic seats enforce the cap and any role, class or specialization limits. These settings affect new guild raids only.'];
    const actions:NonNullable<OpsView343['actions']>=[];
    for(const slot of presetSlots340){
      const {settings,revision}=await readRaidTemplate340(env,a,slot);
      lines.push(slot+' · '+(settings?'revision '+revision+' · '+settings.minutes+' min · '+(settings.capacity??'no cap'):'empty'));
      if(settings)actions.push({label:'Export '+slot+' · revision '+revision,value:'export'+slot},
        {label:'Export JSON · '+slot,value:'json::'+slot});
    }
    for(const n of [40,20,10])actions.push({label:'Preview '+n+'-player example',value:'sample'+n});
    return {title,lines,actions,form:true};
  }
  if(/^sample(40|20|10)$/.test(value)){
    return {title:'Editable example · '+value.slice(6)+' players',lines:[help,enter,'These numbers are suggestions. Nothing has been saved.'],
      copy:sample(Number(value.slice(6))),actions:[back],form:true};
  }
  const slotName=value.slice(6);
  const json=value.startsWith('json::');
  if((value.startsWith('export')||json)&&isSlot(slotName)){
    const {settings,revision}=await readRaidTemplate340(env,a,slotName);
    if(!settings)throw stale();
    return {title:'Export · '+slotName+' v'+revision,lines:[help,enter,'No signups, answers or publishing settings are included.'],
      copy:json?jsonTemplate403(exportTemplate(settings)):exportTemplate(settings),actions:[back],form:true};
  }
  const scope=await sign(env.COOKIE_SECRET,'raid-template-preview343',JSON.stringify([a.guild,a.id,a.birth,a.generation,a.version]));
  const key='raid-tools343:preset:'+scope;
  const approve=(raw:string,saved:Saved)=>sign(env.COOKIE_SECRET,'raid-template-apply343',
    JSON.stringify([scope,e.id,e.revision,saved.raw,raw]));
  if(value==='form'){
    const slot=(fields.slot??'').trim().toLowerCase();
    if(!isSlot(slot))throw new OpsInput343('Choose progression, farm or pickup as the destination.');
    const sections=[fields.template,fields.more,fields.extra,fields.last].filter(Boolean);
    if(!fields.template||sections.some(part=>part!.length>500))throw new OpsInput343('Split long templates into complete lines of up to 500 characters per field.');
    const saved=await readRaidTemplate340(env,a,slot);
    const next=parseDocument(sections.join('\n'),slot,saved.revision+1);
    await iconsReady(env,next);
    const draft:Draft={slot,document:exportTemplate(next),revision:saved.revision,nonce:randomToken(),retain:now()+600};
    if(saved.settings&&!saved.settings.signupForm?.questions.some(unsafe)&&exportTemplate(saved.settings)===draft.document)
      return {title,lines:['The '+slot+' preset already matches. No edits were saved.'],actions:[back],form:true};
    const raw=JSON.stringify(draft);
    await guildActorBatch219(env,a,[env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at)
      VALUES(?1,?2,unixepoch()) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=unixepoch(),updated_by=NULL`).bind(key,raw)]);
    return {title:'Preview · '+slot+' v'+saved.revision+' → v'+(saved.revision+1),
      lines:[...differences(saved.settings,next),'Confirm within ten minutes to replace this shared preset. Existing raids, answers and series stay unchanged.'],
      actions:[{label:'Save shared '+slot+' template',value:'save'+await approve(raw,saved)},back],form:true};
  }
  if(!/^save[\w-]{43}$/.test(value))throw stale();
  const [record]=await guildActorBatch219(env,a,[env.DB.prepare('SELECT value FROM site_settings WHERE key=?').bind(key)]);
  const raw=(record?.results[0] as {value?:unknown}|undefined)?.value;
  if(typeof raw!=='string')throw stale();
  const draft=JSON.parse(raw) as Draft;
  if(!isSlot(draft.slot)||!Number.isSafeInteger(draft.retain)||draft.retain<=now())throw stale();
  const saved=await readRaidTemplate340(env,a,draft.slot);
  if(saved.revision!==draft.revision||value!=='save'+await approve(raw,saved))throw stale();
  const next=parseDocument(draft.document,draft.slot,saved.revision+1);
  await iconsReady(env,next);
  if(draft.retain<=now())throw stale();
  // The existing preset CAS rechecks organizer authority and current bytes.
  // A lost reply cannot apply this document twice to the same revision.
  await commitRaidTemplate340(env,a,draft.slot,saved,next);
  return {title,lines:['Saved '+draft.slot+' revision '+(saved.revision+1)+'. Existing raids and series are unchanged.'],
    actions:[{label:'Export the saved preset',value:'export'+draft.slot},back]};
}
