import type {Env} from './env';
import {rest} from './discord';
import {OLYMPUS_FOREVER_ID} from './forever-discord';

export const formChoices338=['tank','healer','melee','ranged','tentative','bench','absent'] as const;
export type Form338={questions:string[];emoji:Record<string,string>};
export type Answer338={question:string;answer:string};
export type FormScope338='guild'|'team';
const teamChoices=['confirmed','tentative','late','substitute','unavailable'];
type Emoji={name:string;id?:string;animated?:boolean};

function shortText(value:unknown,max:number):value is string{
 return typeof value==='string'&&value===value.trim()&&value.length>0&&value.length<=max&&!/[\p{Cc}\p{Cs}\u202A-\u202E\u2066-\u2069\uFEFF]/u.test(value);
}
const custom=/^<(a?):([A-Za-z0-9_]{2,32}):([1-9]\d{16,19})>$/;
const pictograph=/^(?:\p{Regional_Indicator}{2}|[0-9#*]\uFE0F?\u20E3|\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?(?:\u200D\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?)*|\u{1F3F4}[\u{E0061}-\u{E007A}]{2,8}\u{E007F})$/u;
const hasChoice=(s:string,scope:FormScope338):boolean=>(scope==='team'?teamChoices:formChoices338 as readonly string[]).includes(s);
export function readForm338(raw:unknown,scope:FormScope338='guild'):Form338{
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).sort().join(',')!=='emoji,questions')throw Error('The stored signup form is unavailable.');
 const f=raw as Form338;
 if(!Array.isArray(f.questions)||f.questions.length>3||!f.questions.every(q=>shortText(q,45))||new Set(f.questions.map(q=>q.toLowerCase())).size!==f.questions.length||
    !f.emoji||typeof f.emoji!=='object'||Array.isArray(f.emoji))throw Error('Use up to three different questions, each 1–45 characters.');
 const entries=Object.entries(f.emoji);
 if(entries.length>7||entries.some(([key,val])=>!hasChoice(key,scope)||typeof val!=='string'||val.length>64||!custom.test(val)&&!pictograph.test(val)))
   throw Error('Assign one Unicode or Olympus Forever emoji to each listed RSVP choice.');
 return {questions:[...f.questions],emoji:Object.fromEntries(entries)};
}
export function parseForm338(q:string,em:string,scope:FormScope338='guild'):Form338{
 const questions=q.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
 const emoji:Record<string,string>={};
 for(const line of em.split(/\r?\n/).map(s=>s.trim()).filter(Boolean)){
   const m=/^([a-z]+)\s*=\s*(\S+)$/i.exec(line);
   if(!m||Object.hasOwn(emoji,m[1]!.toLowerCase()))throw Error('Use one distinct choice=emoji per line, such as healer=💚.');
   emoji[m[1]!.toLowerCase()]=m[2]!;
 }
 return readForm338({questions,emoji},scope);
}
export function readAnswers338(raw:string):Answer338[]|null{
 try{
   if(typeof raw!=='string'||raw.length>2048)return null;
   const v:unknown=JSON.parse(raw);
   if(!Array.isArray(v)||v.length<1||v.length>3||!v.every(p=>Array.isArray(p)&&p.length===2&&shortText(p[0],45)&&shortText(p[1],160)))return null;
   const pairs=v as [string,string][];
   if(new Set(pairs.map(p=>p[0].toLowerCase())).size!==pairs.length)return null;
   return pairs.map(([question,answer])=>({question,answer}));
 }catch{return null;}
}
export function formSql338(eventSql:string){
 return "(SELECT CASE COUNT(*) WHEN 0 THEN NULL WHEN 1 THEN json_extract(f.fields,'$[1]') ELSE 'invalid' END FROM community_event_changes f WHERE f.event_id="+eventSql+
   " AND f.actor IS NULL AND CASE WHEN json_valid(f.fields) THEN json_extract(f.fields,'$[0]') END='raidSignupForm338')";
}
export function formSnapshot338(env:Env,id:string,nonce:string,form:Form338,scope:FormScope338='guild'){
 return env.DB.prepare("INSERT INTO community_event_changes(event_id,action,actor,at,fields) SELECT e.id,'updated',NULL,unixepoch(),json_array('raidSignupForm338',json(?3)) FROM community_events e WHERE e.id=?1 AND e.nonce=?2 AND "+formSql338('e.id')+' IS NULL')
   .bind(id,nonce,JSON.stringify(readForm338(form,scope)));
}
export async function currentEmoji338(env:Env,form:Form338,requireAll=false):Promise<Record<string,Emoji>>{
 const checked=new Map<string,Promise<Emoji|null>>();
 async function resolve(value:string):Promise<Emoji|null>{
   const m=custom.exec(value);
   if(!m)return {name:value};
   try{
     const e=await rest<{id:string;name:string;animated?:boolean;available?:boolean;roles?:string[]}>(env,'GET','/guilds/'+OLYMPUS_FOREVER_ID+'/emojis/'+m[3],undefined,1);
     if(e.id===m[3]&&e.name===m[2]&&!!e.animated===!!m[1]&&e.available!==false&&Array.isArray(e.roles)&&e.roles.length===0)
       return {id:e.id,name:e.name,...(e.animated?{animated:true}:{})};
   }catch{/* A deleted or inaccessible emoji must not hide a usable RSVP menu. */}
   return null;
 }
 const result:Record<string,Emoji>={};
 for(const [key,value] of Object.entries(form.emoji)){
   let found=checked.get(value);if(!found){found=resolve(value);checked.set(value,found);}
   const icon=await found;if(icon)result[key]=icon;
   else if(requireAll)throw Error('A custom emoji is unavailable to all Forever members. Select an unrestricted server emoji or a Unicode emoji.');
 }
 return result;
}
