/** Request-local loot search. The display name is an untrusted hint. Only
 * the decimal item ID ever goes into a link or a reserve. No external reads. */
import {softResRow349} from './raid-loot343';
import {OpsInput343,type OpsView343} from './raid-ops-types343';

const bad=()=>new OpsInput343('Paste item links, one per line, or a CSV headed ItemId,ItemName. For your own SoftRes import use one row, without notes or plus-ones.');
const valid=/^[1-9]\d{0,6}$/;
export const softHeader354='ItemId,Name,Class,Note,Plus';
const word=(s:string)=>s.trim().normalize('NFC').toLowerCase();
const item=(id:string,label:string)=>{
  const name=label.normalize('NFC').trim();
  if(!valid.test(id)||!/^[\p{L}\d][\p{L}\p{M}\d ,.()'’+&-]{0,85}$/u.test(name)||/\d{15}/.test(name))throw bad();
  return {id,name};
};
export function itemLink354(line:string){
  const m=/^(?:\|c[0-9a-fA-F]{8})?\|Hitem:([1-9]\d{0,6})(?::[\d:-]*)?\|h\[([^|\r\n]*)\]\|h(?:\|r)?$/.exec(line);
  if(!m)throw bad();
  return item(m[1]!,m[2]!);
}
export function personalSoftRow354(text:string){
  const [head,line,...extra]=text.split(/\r?\n/);
  if(!line||extra.length||softResRow349(head!).join(',')!==softHeader354)throw bad();
  const [id,name,cls,note,plus]=softResRow349(line);
  if(!valid.test(id!)||!/^\p{L}[\p{L}\p{M} '’\-]{0,39}$/u.test(name!)||!/^[A-Za-z -]{1,24}$/.test(cls!)||note||plus&&plus!=='0')throw bad();
  return {id:id!,name:name!,cls:word(cls!).replace(/[ -]/g,'')};
}
export function searchLoot354(input:string,file:string):OpsView343{
  const rows=file.replace(/^\ufeff/,'').split(/\r?\n/);
  const query=word(input);
  if(!query||query.length>86||rows.length>201)throw bad();
  const header=rows[0]!.replace(/"/g,'').toLowerCase();
  const named=header==='itemid,itemname'||header==='itemid,item';
  // A named reserve CSV may include the five standard SoftRes columns
  // following ItemName. No player data is returned, matched or stored.
  const expanded=header==='itemid,itemname,name,class,note,plus';
  if(named||expanded)rows.shift();
  const found=new Map<string,{name:string;count:number}>();
  for(const line of rows){
    let candidate;
    if(named){
      const [id,name]=softResRow349(line+',,,');
      candidate=item(id!,name!);
    }else if(expanded){
      const id=/^"?([1-9]\d{0,6})"?,/.exec(line);
      if(!id)throw bad();
      candidate=item(id[1]!,softResRow349(line.slice(id[0].length))[0]!);
    }else candidate=itemLink354(line);
    const existing=found.get(candidate.id);
    if(existing&&word(existing.name)!==word(candidate.name))
      throw new OpsInput343('The same item ID has conflicting names. Resolve the source file before continuing.');
    found.set(candidate.id,{name:candidate.name,count:(existing?.count??0)+1});
  }
  if(!found.size||rows.length>200)throw bad();
  const hits=[...found].filter(([id,r])=>id===query||word(r.name).includes(query));
  const actions=hits.slice(0,20).map(([id,r])=>({label:id+' · '+r.name.slice(0,70),value:'item:'+id}));
  return {title:'Search imported items',form:true,actions,lines:[
    hits.length+' of '+found.size+' item IDs match. Choose one to check its Forever reference.'+(hits.length>20?' Narrow the search to see more.':''),
    'Names come from this file only. Counts are file rows, not verified claims. No reserve changed.',
    ...hits.slice(0,20).map(([id,r])=>id+' · '+r.name+' · '+r.count+' rows')
  ]};
}
