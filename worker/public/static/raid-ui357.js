// UI shared by the signed-in event and calendar views. Only the compact-mode
// preference is saved. No names, filters, event IDs or class choices leave the view.
import {raidArt357,raidThemes357} from "./raid-art357.js";

// Same fixed artwork as talents/art.json. A signup is a declared build.
const treeIcons={
  "warrior-arms": "/static/wow/talents/icon-ability_rogue_eviscerate.jpg",
  "warrior-fury": "/static/wow/talents/icon-ability_warrior_innerrage.jpg",
  "warrior-protection": "/static/wow/talents/icon-inv_shield_06.jpg",
  "paladin-holy": "/static/wow/talents/icon-spell_holy_holybolt.jpg",
  "paladin-protection": "/static/wow/talents/icon-spell_holy_devotionaura.jpg",
  "paladin-retribution": "/static/wow/talents/icon-spell_holy_auraoflight.jpg",
  "hunter-beast-mastery": "/static/wow/talents/icon-ability_hunter_beasttaming.jpg",
  "hunter-marksmanship": "/static/wow/talents/icon-ability_marksmanship.jpg",
  "hunter-survival": "/static/wow/talents/icon-ability_hunter_swiftstrike.jpg",
  "rogue-assassination": "/static/wow/talents/icon-ability_rogue_eviscerate.jpg",
  "rogue-combat": "/static/wow/talents/icon-ability_backstab.jpg",
  "rogue-subtlety": "/static/wow/talents/icon-ability_stealth.jpg",
  "priest-discipline": "/static/wow/talents/icon-spell_holy_wordfortitude.jpg",
  "priest-holy": "/static/wow/talents/icon-spell_holy_guardianspirit.jpg",
  "priest-shadow": "/static/wow/talents/icon-spell_shadow_shadowwordpain.jpg",
  "shaman-elemental": "/static/wow/talents/icon-spell_nature_lightning.jpg",
  "shaman-enhancement": "/static/wow/talents/icon-spell_nature_lightningshield.jpg",
  "shaman-restoration": "/static/wow/talents/icon-spell_nature_magicimmunity.jpg",
  "mage-arcane": "/static/wow/talents/icon-spell_holy_magicalsentry.jpg",
  "mage-fire": "/static/wow/talents/icon-spell_fire_firebolt02.jpg",
  "mage-frost": "/static/wow/talents/icon-spell_frost_frostbolt02.jpg",
  "warlock-affliction": "/static/wow/talents/icon-spell_shadow_deathcoil.jpg",
  "warlock-demonology": "/static/wow/talents/icon-spell_shadow_metamorphosis.jpg",
  "warlock-destruction": "/static/wow/talents/icon-spell_shadow_rainoffire.jpg",
  "druid-balance": "/static/wow/talents/icon-spell_nature_starfall.jpg",
  "druid-feral-combat": "/static/wow/talents/icon-ability_racial_bearform.jpg",
  "druid-restoration": "/static/wow/talents/icon-spell_nature_healingtouch.jpg"
};
const classes=["warrior","paladin","hunter","rogue","priest","shaman","mage","warlock","druid"];
export { classes as raidClasses357, treeIcons as raidSpecIcons357 };
const label=s=>s.replace(/(^|-)([a-z])/g,(_,dash,c)=>(dash?" ":"")+c.toUpperCase());
const icon=(h,src,size=22)=>h("img",{src,alt:"",width:size,height:size,loading:"lazy",class:"rp-emblem"});
const classPath=c=>"/static/wow/class-"+c+".png";
const normalize=s=>s.normalize("NFKD").replace(/\p{M}/gu,"").trim().toLowerCase();
const pref="olympus.raid.compact";
export function density357(h,root) {
  const control=h("button",{type:"button",class:"rp-btn rp-density",text:"Compact view"});
  const apply=on=>{
    root.classList.toggle("rp-compact",on);
    control.setAttribute("aria-pressed",String(on));
  };
  let prior=false;
  try{prior=localStorage.getItem(pref)==="1";}catch{}
  apply(prior);
  control.addEventListener("click",()=>{
    const on=!root.classList.contains("rp-compact");
    apply(on);
    try{localStorage.setItem(pref,on?"1":"0");}catch{}
  });
  return control;
}

// Keyboard, touch and pointer support. Keep a single local native disclosure,
// including the labels for active filters when its options are collapsed.
function checks357(h,name,choices,changed){
  const selected=new Set(),heading=h("summary",{text:name}),
    find=h("input",{type:"search","aria-label":"Search "+name.toLowerCase(),placeholder:"Find "+name.toLowerCase()+"…",autocomplete:"off",maxlength:"64"}),
    list=h("div",{class:"rp-check-list"}),
    empty=h("p",{text:"Nothing matches. Try a shorter search.",hidden:true}),
    clear=h("button",{class:"rp-btn",type:"button",text:"Clear choices"}),
    close=h("button",{class:"btn small",type:"button",text:"Done"}),
    root=h("details",{class:"rp-checks"},heading,h("div",{class:"rp-menu"},find,list,empty,h("div",{class:"btn-row"},clear,close)));
  const controls=choices.map(({key,text,path,aliases})=>{
    const check=h("input",{type:"checkbox",value:key});
    check.addEventListener("change",()=>{if(check.checked)selected.add(key);else selected.delete(key);refresh();changed();});
    const option=h("label",null,check,path?icon(h,path):null,h("span",{text}));
    list.append(option);
    return {option,check,terms:normalize(text+" "+key+" "+(aliases||""))};
  });
  function refresh(){
    const query=normalize(find.value);
    for(const row of controls)row.option.hidden=!row.terms.includes(query);
    empty.hidden=controls.some(row=>!row.option.hidden);
    clear.disabled=!selected.size&&!query;
    const names=choices.filter(c=>selected.has(c.key)).map(c=>c.text);
    heading.textContent=names.length===1?name+" · "+names[0]:name+(names.length?" · "+names.length:"");
  }
  const reset=()=>{find.value="";selected.clear();for(const {check} of controls)check.checked=false;refresh();};
  const done=()=>{root.open=false;heading.focus();};
  clear.addEventListener("click",()=>{reset();changed();find.focus();});
  close.addEventListener("click",done);
  find.addEventListener("input",refresh);
  root.addEventListener("keydown",e=>{if(e.key==="Escape"&&root.open){e.preventDefault();e.stopPropagation();done();}});
  root.addEventListener("toggle",()=>{if(root.open)find.focus();else{find.value="";refresh();}});
  root.addEventListener("focusout",e=>{if(e.relatedTarget&&!root.contains(e.relatedTarget))root.open=false;});
  refresh();
  return {root,selected,reset};
}
export const instancePicker357=(h,fn)=>checks357(h,"Instances",[
  ...raidThemes357.map(a=>({key:a.key,text:a.label,path:a.icon,aliases:a.names.join(" ")})).sort((a,b)=>a.text.localeCompare(b.text)),
  {key:"raid",text:"Other events",path:"/static/wow/pos-raid_leader.png"}
],fn);
export function raidSkin357(h,box,art) {
  box.prepend(h("img",{class:"rp-scene",alt:"",src:art.backdrop,loading:"lazy","aria-hidden":"true"}));
  box.classList.add("rp-framed");
  box.setAttribute("data-instance",art.key);
  return icon(h,art.icon,40);
}

export function roleBars357(h,e) {
  if(!e.roleTargets||!e.counts.confirmedByRole)return null;
  const bars=[];
  for(const [key,name] of [["tank","Tank"],["healer","Healer"],["damage","Damage"]]){
    const target=e.roleTargets[key],count=e.counts.confirmedByRole[key]||0;
    if(!target)continue;
    bars.push(h("div",{class:"rp-slot rp-slot-"+key},
      icon(h,"/static/wow/role-"+(key==="damage"?"dps":key)+".png",20),
      h("span",{text:name}),h("strong",{text:count+" / "+target}),
      h("progress",{max:String(target),value:String(Math.min(target,count)),"aria-label":name+" confirmed "+count+" of "+target})));
  }
  return bars.length?h("div",{class:"rp-slots","aria-label":"Confirmed roles against targets"},bars):null;
}
export function eventArt357(h,box,e) {
  const art=raidArt357(e.title);
  const badge=raidSkin357(h,box,art);
  const meta=box.querySelector(".rp-meta");
  if(meta)meta.prepend(badge);
  const row=box.querySelector(".rp-role-strip"),bars=roleBars357(h,e);
  if(row&&bars){
    // Complete target bars carry every count already. Keep the plain totals for a partial plan.
    if(e.isRaid&&bars.children.length===3)row.replaceWith(bars);
    else row.after(bars);
  }
}

export function paintRoster357(h,box,controls,getRows,filter,refresh) {
  const bar=h("div",{class:"rp-roster-toolbar"});
  controls.before(bar);
  const picker=checks357(h,"Classes",classes.map(c=>({key:c,text:label(c),path:classPath(c)}))
    .concat({key:"unknown",text:"No visible class"}),()=>{filter(picker.selected);refresh();});
  const density=density357(h,box);
  const note=h("span",{class:"rp-build-note",text:"Classes and specs are self-reported."});
  bar.append(picker.root,density,note);
  controls.querySelector("button").addEventListener("click",()=>{picker.reset();filter(picker.selected);refresh();});
  const paint=()=>{
    let any=false;
    for(const [row,signup] of getRows()){
      const cls=signup.signupClass;
      if(!classes.includes(cls))continue;
      any=true;
      if(row.dataset.raiderClass)continue;
      row.dataset.raiderClass=cls;
      const spec=signup.signupSpec,token=cls+"-"+spec;
      const defined=Object.hasOwn(treeIcons,token);
      const build=h("div",{class:"rp-raider-class"},icon(h,classPath(cls),19),h("span",{text:label(cls)}),
        defined?icon(h,treeIcons[token],18):null,defined?h("span",{text:label(spec)}):null);
      row.cells[0].appendChild(build);
    }
    note.hidden=!any;
    picker.root.hidden=!any&&!picker.selected.size;
  };
  paint();
  return paint;
}
