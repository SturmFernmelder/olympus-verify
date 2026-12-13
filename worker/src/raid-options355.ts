import type {Env} from './env';
import type {CalendarEvent219} from './guild-calendar219';
export const prefix355='raid-tools343:advanced355:';
export const roles355=['reply','yes','accepted','tank','healer','damage','roles','off'];
export type Date355={lang?:string;roles?:string[];alarms?:number[];trigger?:string;specs?:number};
export function dateOptions355(raw:string|null,e:Pick<CalendarEvent219,'starts_at'|'revision'>):Date355{
 const v=JSON.parse(raw??'null');
 return v&&v.starts===e.starts_at&&v.revision===e.revision&&v.retain>Math.floor(Date.now()/1000)?v.options:{};
}
export async function override355(env:Env,e:CalendarEvent219){
 const raw=await env.DB.prepare('SELECT value FROM site_settings WHERE key=?1 AND updated_by IS NULL').bind(prefix355+e.id).first<string>('value');
 return dateOptions355(raw,e);
}
export function alertMinutes355(p:Date355,def:number[],s:{status:string;decision:string|null;role:string|null},rolesMatch:boolean){
 if(!['yes','tentative'].includes(s.status))return [];
 const mode=p.trigger??'reply';
 if(mode==='off'||mode==='roles'&&!rolesMatch||mode==='yes'&&s.status!=='yes'||mode==='accepted'&&s.decision!=='accepted'||
   ['tank','healer','damage'].includes(mode)&&s.role!==mode)return [];
 return p.alarms??def;
}
