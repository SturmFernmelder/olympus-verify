import type {RaidTheme357} from './raid-theme357';
/** The same actions render on the officer page and in a private Discord reply.
 * A label is never authority. Each service re-reads state on confirmation. */
export interface OpsForm343 {
  title:string;
  fields:[string,string,number,boolean][];
}
export interface OpsView343 {
  application417?:string;
  title:string;
  lines:string[];
  discordStarts?:number;
  actions?:{label:string;value:string}[];
  form?:boolean;
  copy?:string;
  jump?:string[];
  card?:{title:string;color:number;lines:string[]} & Partial<RaidTheme357>;
  links?:{label:string;url:string}[];
}
export class OpsInput343 extends Error {}
