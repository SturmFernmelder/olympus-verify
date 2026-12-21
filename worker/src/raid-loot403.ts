import type {Env} from './env';
import {siteHost} from './site-core';
import type {OpsView343} from './raid-ops-types343';

type Item=[number,string,string,string,number,number,number];
const qualities=['Poor','Common','Uncommon','Rare','Epic','Legendary','Artifact','Heirloom'];
const words=(s:string)=>s.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').replace(/[’']/g,'').replace(/[^\p{L}\d]+/gu,' ').trim();
const summary=([id,name,slot,kind,level,min,q]:Item)=>[id+' · '+name,qualities[q],slot,kind,level?'ilvl '+level:'',min?'requires '+min:''].filter(Boolean).join(' · ');

export function lookup403(rows:Item[],input:string):OpsView343|null{
  const query=words(input);
  const exact=/^[1-9]\d{0,6}$/.test(input);
  const tokens=query.split(' ');
  if(!query||tokens.length>10)return null;
  const hits:{score:number;item:Item}[]=[];
  for(const item of rows){
    if(exact){
      if(String(item[0])===query)hits.push({score:0,item});
      continue;
    }
    const name=words(item[1]);
    const text=[name,words(item[2]),words(item[3]),(qualities[item[6]]??'').toLowerCase(),item[4]].join(' ');
    if(tokens.every(q=>text.includes(q)))hits.push({score:name===query?0:name.startsWith(query)?1:name.includes(query)?2:3,item});
  }
  if(!hits.length)return null;
  hits.sort((a,b)=>a.score-b.score||b.item[4]-a.item[4]||a.item[0]-b.item[0]);
  const page=hits.slice(0,16).map(x=>x.item);
  return {title:'Forever item catalogue',form:true,
    lines:[hits.length+' matches'+(hits.length>16?' · Showing the first 16. Add a slot, type or quality to narrow the search.':''),
      ...page.map(summary)],
    actions:page.map(([id,name])=>({label:(name+' · '+id).slice(0,96),value:'item:'+id}))};
}

export async function findLoot403(env:Env,input:string) {
  // Internal static binding only. No search terms or roster data leave Olympus.
  if(!env.ASSETS)return null;
  const res=await env.ASSETS.fetch(new Request('https://'+siteHost(env)+'/static/university/raid-items403.json'));
  if(!res.ok||!res.headers.get('Content-Type')?.includes('application/json'))return null;
  const rows=await res.json<Item[]>();
  return lookup403(rows,input);
}
