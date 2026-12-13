import type {Env} from './env';
import {rest} from './discord';
import {OLYMPUS_FOREVER_ID} from './forever-discord';
import {parseSeatLimits335} from './raid-seat-policy335';
import {readForm338,type Form338} from './raid-signup-form-data338';
import {OpsInput343} from './raid-ops-types343';
import type {ProfileSetup349} from './raid-profiles349';

const format='olympus-raid-profile-v1';
const invalid=()=>new OpsInput343('Use an Olympus v1 raid profile with only setup fields. Check the format, seat limits, questions and icons.');
const iconError=()=>new OpsInput343('Use Unicode icons or unique, unrestricted Forever emoji names. Check that custom icons are available.');
const alias=/^<(a?):([A-Za-z0-9_]{2,32}):>$/;
const custom=/^<(a?):([A-Za-z0-9_]{2,32}):[1-9]\d{16,19}>$/;
type Icon={name:string;id:string;animated?:boolean;available?:boolean;roles?:string[]};

function exact(raw:unknown,keys:string[]):raw is Record<string,unknown>{
  return !!raw&&typeof raw==='object'&&!Array.isArray(raw)&&Object.keys(raw).length===keys.length&&keys.every(k=>Object.hasOwn(raw,k));
}

// A portable icon carries a name and animation flag. Only the server can
// supply its ID. Resolve the whole set in one read and refuse ambiguous names.
async function icons(env:Env,form:Form338,exporting:boolean):Promise<Form338>{
  const entries=Object.entries(form.emoji);
  const named=entries.filter(([,v])=>(exporting?custom:alias).test(v));
  if(!named.length)return form;
  let list:Icon[];
  try{list=await rest<Icon[]>(env,'GET','/guilds/'+OLYMPUS_FOREVER_ID+'/emojis',undefined,1);}
  catch{throw iconError();}
  if(!Array.isArray(list)||list.length>4096)throw iconError();
  const emoji={...form.emoji};
  for(const [choice,v] of named){
    const [,animated,name]=(exporting?custom:alias).exec(v)!;
    const matches=list.filter(i=>i&&i.name===name&&!!i.animated===!!animated);
    const icon=matches[0];
    if(matches.length!==1||!icon||typeof icon.id!=='string'||!/^\d{17,20}$/.test(icon.id)||icon.available===false||
      !Array.isArray(icon.roles)||icon.roles.length||/\d{10}/.test(name!))throw iconError();
    const live='<'+animated+':'+name+':'+icon.id+'>';
    if(exporting&&live!==v)throw iconError();
    emoji[choice]=exporting?'<'+animated+':'+name+':>':live;
  }
  return {questions:form.questions,emoji};
}

// Keep the file small enough for a private Discord reply and modal. A
// whitelist here prevents a future stored setting becoming public by accident.
export async function exportSetup350(env:Env,s:ProfileSetup349){
  const {title,details,minutes,capacity,lead,roleTargets,composition,signupForm,seatPolicy:p}=s;
  const limits=p?.limits.map(v=>(v.kind==='role'?'role/':'')+v.key+'='+v.max).join('\n')||'capacity only';
  const raw=JSON.stringify({format,title,details,minutes,capacity,lead,roleTargets,composition,
    signupForm:signupForm&&await icons(env,signupForm,true),seatPolicy:p&&{slot:p.slot,version:p.version,limits}});
  if(raw.length>3900)throw new OpsInput343('Shorten the raid notes or seat limits and save another profile before exporting.');
  return raw;
}

export async function importSetup350(env:Env,text:string,validate:(s:ProfileSetup349)=>ProfileSetup349){
  try{
    const f:unknown=JSON.parse(text);
    // Whitespace between fields is fine. Reject duplicate keys and ambiguous
    // spellings before showing an organizer a different setup from their file.
    if(!exact(f,['format','title','details','minutes','capacity','lead','roleTargets','composition','signupForm','seatPolicy'])||
      f.format!==format||JSON.stringify(f)!==text.replace(/"(?:\\.|[^"\\])*"|\s+/g,s=>s.startsWith('"')?s:''))throw invalid();
    if(f.roleTargets!==null&&(!exact(f.roleTargets,['tank','healer','damage'])||
      !Object.values(f.roleTargets).every(Number.isSafeInteger)))throw invalid();
    const p=f.seatPolicy;
    if(p!==null&&(!exact(p,['slot','version','limits'])||typeof p.limits!=='string'))throw invalid();
    const form=f.signupForm;
    let original:Form338|null=null,signupForm:Form338|null=null;
    if(form!==null){
      if(!exact(form,['questions','emoji'])||!form.emoji||typeof form.emoji!=='object'||Array.isArray(form.emoji))throw invalid();
      const emoji:Record<string,string>={};
      for(const [k,v] of Object.entries(form.emoji)){
        if(typeof v!=='string'||custom.test(v)||k==='__proto__')throw invalid();
        emoji[k]=alias.test(v)?'🛡':v;
      }
      signupForm=readForm338({questions:form.questions,emoji});
      original={questions:signupForm.questions,emoji:form.emoji as Record<string,string>};
    }
    const setup=validate({title:f.title,details:f.details,minutes:f.minutes,capacity:f.capacity,lead:f.lead,
      roleTargets:f.roleTargets,composition:f.composition,signupForm,
      seatPolicy:p&&{slot:p.slot,version:p.version,limits:parseSeatLimits335(p.limits as string)}} as ProfileSetup349);
    if(original)setup.signupForm=readForm338(await icons(env,original,false));
    return setup;
  }catch(error){
    if(error instanceof OpsInput343)throw error;
    throw invalid();
  }
}
