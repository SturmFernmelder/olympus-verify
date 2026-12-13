import {raidArt357,raidThemes357} from '../public/static/raid-art357.js';

// Discord cannot read a member's gated website files. Use the matching public
// artwork at its immutable revision. Neither raid titles nor identifiers ever
// enter a URL. An old approval binds its image even if the catalogue changes.
const artOrigin='https://raw.githubusercontent.com/SturmFernmelder/olympus-verify/c1e3eb1c5fb86d85ec8476b736607d106062f5f7/worker/public';
const defaultIcon='/static/wow/pos-raid_leader.png';
const iconPath=/^\/static\/wow\/(?:talents\/icon-[a-z0-9_]+\.jpg|pos-raid_leader\.png)$/;
const approved=new Set([defaultIcon,...raidThemes357.map(art=>art.icon).filter(icon=>iconPath.test(icon))]);
const crest='https://olympus.roachcouncil.com/static/olympus-icon.png';
const byline='Olympus Forever  •  Raids';
export const palette357={gold:0xd9a84c,open:0x45c8b7,full:0xa8a3ff,closed:0x95a9c0,cancelled:0xed9187} as const;
export function raidIcon357(title=''){
  const path=raidArt357(title).icon;
  return approved.has(path)?path:defaultIcon;
}
export interface RaidTheme357 {
  author:{name:string;icon_url:string};
  thumbnail:{url:string};
}
export function raidTheme357(icon:string):RaidTheme357{
  if(!approved.has(icon))throw Error('Unknown raid icon.');
  return {author:{name:byline,icon_url:crest},thumbnail:{url:artOrigin+icon}};
}

const cleanProxy=(value:unknown)=>value===undefined||typeof value==='string'&&
  /^https:\/\/(?:[a-z0-9-]+\.)*(?:discordapp\.net|discordapp\.com)\//.test(value);
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
// Normalize only Discord's derived proxy and image metadata before comparing
// the signed payload. User-controlled links, alternate art or extra fields
// cannot be ignored. Missing art is valid only for a matching unthemed hash.
export function readTheme357(author:unknown,thumbnail:unknown,provider=false):RaidTheme357|null{
  if(!object(author)||!object(thumbnail)||author.name!==byline||author.icon_url!==crest||
    typeof thumbnail.url!=='string'||!thumbnail.url.startsWith(artOrigin))return null;
  const icon=thumbnail.url.slice(artOrigin.length);
  if(!approved.has(icon)||!cleanProxy(author.proxy_icon_url)||!cleanProxy(thumbnail.proxy_url)||
    Object.keys(author).some(k=>k!=='name'&&k!=='icon_url'&&!(provider&&k==='proxy_icon_url'))||
    Object.keys(thumbnail).some(k=>k!=='url'&&!(provider&&['proxy_url','height','width','content_type','flags','placeholder','placeholder_version'].includes(k)))||
    thumbnail.flags!==undefined&&thumbnail.flags!==0||
    thumbnail.content_type!==undefined&&!['image/jpeg','image/png'].includes(String(thumbnail.content_type)))return null;
  return raidTheme357(icon);
}
const roleIcons=new Map([['tank','🛡️'],['healer','💚'],['damage','⚔️'],['melee','🗡️'],['ranged','🏹']]);
export function roleLabel357(name:string):string{
  const icon=roleIcons.get(name.toLowerCase());
  return icon?icon+' '+name:name;
}
export function roleOption357(role:string){
  const name=roleIcons.get(role);
  return name?{emoji:{name}}:{};
}
