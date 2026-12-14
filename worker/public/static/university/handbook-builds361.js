import {observed,checkedQuery} from "./handbook-builds361-data.js";
import {trees,training} from "./handbook-classes360-data.js";

// A selected leveling walkthrough can coexist with an unrelated talent panel.
export function panelEvidence(g) {
  if (!g.url.includes("activeVariantId")) return "initial";
  if (checkedQuery[g.id] && g.url.split("?")[1]===checkedQuery[g.id]) return "matched";
  if (g.id==="a384ffaae88b" && g.url.endsWith("?ws-ngf5-32=activeVariantId%2C8")) return "warriorRoute";
  if (g.id==="3d9d2b40f141" && g.url.endsWith("?ws-ngf5-40=activeVariantId%2C91e594bd-f37c-4078-95cd-2814e1ab831d")) return "hordeRoute";
  return "uncertain";
}

// Compare two complete point budgets, never add them together. The displayed
// row order is an independent suggestion rather than an observed spend history.
export function allocation(g) {
  const record=observed[g.id];
  if(!record)return;
  const [cls,branches]=record;
  if(cls!==g.character_class?.toLowerCase())return;
  const totals=branches.map(([,values])=>values.reduce((n,x)=>n+x[1],0));
  let spent=0;
  const rows=[],points=totals.reduce((a,b)=>a+b,0);
  if(!points||points>51)return;
  const splits=branches.map(([tree],i)=>tree+" "+totals[i]);
  const ordered=branches.map((_,i)=>i).sort((a,b)=>totals[b]-totals[a]);
  const largest=branches[ordered[0]][0];
  const talents=new Map();
  for(const index of ordered){
    const [tree,values]=branches[index];
    const source=trees[cls][tree];
    const ranks=new Map(values);
    if(!source||ranks.size!==values.length)return;
    let count=0;
    for(const [name,row,,cap,req,,passive,cost] of source){
      const n=ranks.get(name);
      if(!n)continue;
      const unlocked=source.reduce((sum,[k,r])=>r<row?sum+(ranks.get(k)||0):sum,0);
      if(!Number.isInteger(n)||n<1||n>cap||unlocked<5*(row-1)||req&&ranks.get(req)!==source.find(x=>x[0]===req)?.[3])return;
      const level=spent+10;
      rows.push([n===1?String(level):level+"–"+(level+n-1),tree,name+" "+n+"/"+cap,
        req?"Finish "+req:row>1?"Spend "+(5*(row-1))+" earlier points in "+tree:"First row",
        passive?"Passive · check affected spells":cost||"Active · check the spellbook"]);
      talents.set(tree+"/"+name,n);
      count+=n;
      spent+=n;
    }
    if(count!==totals[index])return;
  }
  const steps=[
    "The initial talent panel on the linked Mobalytics page showed "+splits.join(", ")+". That accounts for "+spent+" points, a level "+(spent+9)+" budget with one point per level from 10. The route below invests in "+largest+" first. This is one legal order in the Olympus calculator. It cannot establish which talent the player learned first.",
    "Pick this route or an Olympus preset for a single reset. Do not combine rows from the two. Compare required talents before spending. Stop if the current client shows a different cap or prerequisite."
  ];
  if(g.id==="be965bf9e998")steps.push("This is a level 30 Retribution checkpoint in a Protection guide. The 21 points go into Retribution. Keep a separate tanking plan and compare the Protection route before changing roles.");
  if(g.url.includes("/profile/"))steps.push("This table uses the visible player profile checked on 14 December 2026. The publisher appendix describes the earlier directory entry. Compare the budget against your level before using the table.");
  const panel=panelEvidence(g);
  if(panel==="matched")steps.push("On 14 December 2026 the selected talent tab matched this link. The three branch totals and each invested rank agree with the table. Separate gear and leveling tabs can change independently. Recheck the split above if you switch tabs before a reset.");
  if(panel==="warriorRoute")steps.push("The link selects the level 51–60 walkthrough. The talent panel stays on the level 1–30 option. Use the 21 points below for the early route only. For the last ten levels compare the separate level 60 plan before committing points.");
  if(panel==="hordeRoute")steps.push("The selected tab controls the Horde leveling route. The talent panel stays on the level 1–40 dungeon option. Treat this as a 31-point checkpoint. Check your level and intended role before choosing a path for the remaining 20 points.");
  if(panel==="uncertain")steps.push("The link opened the default talent panel. Its selected tab did not match the requested option. Verify the title and compare every invested rank before resetting. Keep your current build if you cannot identify the intended variant.");
  if(cls==="druid" && !talents.has("Balance/Improved Starfire"))steps.push("The local calculator and the publisher grid disagree on the limit for Improved Starfire. This order spends no points in that talent. If you change the plan, use the cap shown by your current game client.");
  const result=[{title:"Rebuild the visible "+totals.join("/")+" allocation",steps,
    columns:["Level","Tree","Talent","Before spending","What to check"],rows}];
  const preset=training[cls].plans.find(p=>p.level===spent+9&&p.context===(spent===51?"raid":"leveling")&&
    p.spec.replace(/-/g," ")===largest.toLowerCase());
  if(!preset)return result;
  const compare=new Map();
  for(const [tree,name,n] of preset.order)compare.set(tree+"/"+name,(compare.get(tree+"/"+name)||0)+n);
  if([...compare.values()].reduce((a,b)=>a+b,0)!==spent)return result;
  const changes=[...new Set([...talents.keys(),...compare.keys()])].filter(k=>talents.get(k)!==compare.get(k));
  if(!changes.length){
    steps.push("The Olympus "+preset.context+" preset has the same final ranks. Keep your existing allocation if the ranks already match.");
  }else{
    const moved=changes.reduce((n,k)=>n+Math.max(0,(talents.get(k)||0)-(compare.get(k)||0)),0);
    result.push({title:"Compare with the Olympus "+largest+" "+preset.context+" preset",
      steps:["The two budgets differ by "+moved+" point"+(moved===1?"":"s")+". Read from the visible build toward the Olympus preset. Only the changed talents appear here. Compare the first active ability you would lose with the ability you would gain before paying to reset.",
        "For a reset, follow the complete alternative order in the next chapter. Removing an early point in isolation can close a later row. A zero in one column means that path skips the talent."],
      columns:["Tree and talent","Visible build","Olympus preset","Change in ranks"],
      rows:changes.map(k=>{
        const diff=(compare.get(k)||0)-(talents.get(k)||0);
        return [k.replace("/"," · "),talents.get(k)||0,compare.get(k)||0,(diff>0?"+":"")+diff];
      })});
    let level=10;
    const learned=new Map();
    result.push({title:"Reset path · "+largest+" "+preset.context+" ("+preset.split.join("/")+")",
      steps:["Choose this sequence if you want the Olympus alternative in the comparison above. Start with an empty tree. A talent can appear twice when you return to finish a rank.",
        "Read the Add column for each visit. The last column is your rank after that visit. Other chapters may cover a different specialization or activity."],
      columns:["Level","Tree","Talent","Add","Rank afterward"],
      rows:preset.order.map(([tree,name,n,cap])=>{
        const key=tree+"/"+name,rank=(learned.get(key)||0)+n;
        learned.set(key,rank);
        const start=level;
        level+=n;
        return [n===1?String(start):start+"–"+(level-1),tree,name,n,rank+"/"+cap];
      })});
  }
  return result;
}
