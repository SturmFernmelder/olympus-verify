import { myWeek } from "./weekly-availability394.js";
import { raidArt357 } from "./raid-art357.js";
import { mountAnalysis400 } from "./titan-analysis400.js";

const raids=[[40,"Onyxia’s Lair"],[20,"Hyjal Summit"],[10,"Barrow Deeps"]];
const roles=[["tank","Tank"],["healer","Healer"],["melee","Melee DPS"],["ranged","Ranged DPS"]];
const label=s=>s[0].toUpperCase()+s.slice(1);
const validName=/^\p{L}[\p{L}\p{M}'’-]{0,23}$/u;
const plain=/^[\p{L}\p{M}\p{N} .,'’!?():+&/-]*$/u;

function survey(h,data,request) {
  const a=data.mine||{};
  const field=(text,input)=>h("label",{class:"wa-control"},text,input);
  const dropdown=(title,items,value="",empty="Choose…")=>h("select",{"aria-label":title,required:true},
    h("option",{value:"",text:empty}),items.map(([v,text])=>h("option",{value:v,text,selected:value===v})));
  const box=(key,max,optional=false)=>h("input",{type:"text",value:a[key]||"",maxlength:max,required:!optional,autocomplete:"off"});
  const check=(checked=false)=>h("input",{type:"checkbox",checked});
  const group=(n,text,...content)=>h("section",{class:"tv-section wa-stack"},
    h("h3",null,h("span",{text:n}),text),...content);
  const first=box("first",24),last=box("last",24),guild=box("guild",48);
  const existing=a.first+" "+a.last;
  const linked=data.characters.filter(v=>v.split(" ").length===2&&v.split(" ").every(s=>validName.test(s)));
  const character=dropdown("Character",[...linked.map(v=>[v,v+" · Verified"]),["manual","Enter another character"]],
    a.linked&&linked.includes(existing)?existing:data.mine?"manual":linked.length===1?linked[0]:"manual");
  const manual=[a.first||"",a.last||"",a.guild||""];
  function updateCharacter(){
    const isLinked=character.value&&character.value!=="manual";
    const values=isLinked?[...character.value.split(" "),"OLYMPUS PRIME"]:manual;
    [first,last,guild].forEach((el,i)=>{el.value=values[i];el.readOnly=!!isLinked;});
  }
  [first,last,guild].forEach((el,i)=>el.addEventListener("input",()=>{if(!el.readOnly)manual[i]=el.value;}));
  character.addEventListener("change",updateCharacter);
  updateCharacter();
  const cls=dropdown("Class",Object.keys(data.specs).map(c=>[c,label(c)]),a.cls);
  const spec=dropdown("Specialization",[]);
  const role=dropdown("Main role",roles,a.role);
  const specIcon=h("img",{class:"rp-emblem",height:28,width:28,alt:"",hidden:true});
  function specs() {
    const list=data.specs[cls.value]||[];
    spec.replaceChildren(h("option",{value:"",text:list.length?"Choose…":"Choose a class first"}),
      ...list.map(s=>h("option",{value:s.key,text:s.label,selected:a.cls===cls.value&&s.key===a.spec})));
    specIcon.hidden=!list.length;
    if(list.length)specIcon.src="/static/wow/class-"+cls.value+".png";
  }
  cls.addEventListener("change",specs);
  specs();
  const flex=roles.map(([value,title])=>({value,title,input:check(a.flex?.includes(value))}));
  function restrictFlex(){
    for(const f of flex){
      f.input.disabled=f.value===role.value;
      if(f.input.disabled)f.input.checked=false;
    }
  }
  role.addEventListener("change",restrictFlex);
  restrictFlex();
  const notes=box("notes",160,true),standby=check(a.standby);
  notes.placeholder="Optional · off-spec, lockouts or scheduling constraints";
  const cards=raids.map(([size,title])=>{
    const pick=dropdown("Join "+title,[["yes","Yes, I want to raid"],["no","No, thanks"],["other","Already in another team"]],
      data.mine?a.sizes.includes(size)?"yes":a.other.includes(size)?"other":"no":"");
    const lead=size===40?null:dropdown("Lead "+title,[["yes","Yes, I can lead"],["no","I’d rather play"]],
      data.mine&&a.sizes.includes(size)?a.lead.includes(size)?"yes":"no":"");
    const update=()=>{if(lead){lead.disabled=pick.value!=="yes";if(lead.disabled)lead.value="";}};
    pick.addEventListener("change",update);
    update();
    const art=raidArt357(title);
    return {size,pick,lead,node:h("div",{class:"tv-raid"},
      h("div",{class:"tv-band"},h("img",{src:art.backdrop,alt:""}),h("img",{src:art.icon,alt:"",width:38,height:38}),
        h("div",null,h("small",{text:size+" players"}),h("strong",{text:title}))),
      field("Would you join?",pick),lead?field("Would you lead?",lead):h("small",{class:"muted",text:"Leadership interest is collected for 20- and 10-player groups."}))};
  });
  const device=Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC";
  const zones=[...new Set([device,...data.zones,a.zone].filter(Boolean))];
  const week=myWeek(h,data,zones,device,null,false);
  const message=h("p",{role:"alert",class:"tv-alert",tabindex:"-1"});
  const submit=h("button",{class:"btn",type:"submit",text:data.mine?"Update my reply":"Save my reply"});
  const remove=h("button",{class:"btn small",type:"button",text:"Withdraw reply",onclick:()=>{confirm.hidden=false;}});
  const confirm=h("div",{class:"btn-row",hidden:true},h("strong",{text:"Remove this reply from Titan Vanguard planning?"}),
    h("button",{class:"btn small",type:"button",text:"Withdraw now",onclick:()=>request("withdraw")}),
    h("button",{class:"btn small",type:"button",text:"Keep reply",onclick:()=>{confirm.hidden=true;}}));
  function send(e){
    e.preventDefault();
    const answer={...week.read(),first:first.value.trim(),last:last.value.trim(),guild:guild.value.trim(),
      linked:character.value!=="manual",cls:cls.value,spec:spec.value,role:role.value,
      flex:flex.filter(f=>f.input.checked).map(f=>f.value),notes:notes.value.trim(),standby:standby.checked,
      sizes:cards.filter(c=>c.pick.value==="yes").map(c=>c.size),other:cards.filter(c=>c.pick.value==="other").map(c=>c.size),
      lead:cards.filter(c=>c.lead?.value==="yes").map(c=>c.size)};
    function fail(text,el){message.textContent=text;el.focus();}
    if(!validName.test(answer.first)||!validName.test(answer.last))return fail("Use letters, apostrophes or hyphens in each name.",!validName.test(answer.first)?first:last);
    for(const [text,input] of [[answer.guild,guild],[answer.notes,notes]]){
      if((input===guild&&!text)||!plain.test(text)||/\d{12}/.test(text))return fail("Use plain text. Omit links, handles, codes and IDs.",input);
    }
    return request("save",{answer});
  }
  return h("form",{class:"wa-stack tv-form",onsubmit:send,oninput:()=>{message.textContent="";confirm.hidden=true;}},
    group("1","Your raids",h("div",{class:"tv-cards"},...cards.map(c=>c.node))),
    group("2","Your character",field("Character",character),
      a.linked&&!linked.includes(existing)&&h("p",{class:"tv-alert",text:"Your saved link is no longer available. Check the manual details or choose a current character."}),
      h("div",{class:"tv-fields"},field("First name",first),field("Last name",last),field("Guild",guild)),
      h("div",{class:"tv-fields"},field("Class",cls),field("Specialization",spec),field("Main role",role)),
      h("fieldset",{class:"wa-sizes"},h("legend",{text:"Flex roles · Choose any others you can play"}),specIcon,
        ...flex.map(f=>h("label",null,f.input," ",f.title))),
      h("label",null,standby," I can fill in from standby"),
      field("Anything else the leader should know?",notes),
      h("p",{class:"muted small",text:"Use in-game details only. Leave out account IDs and private contact information. Manual characters stay unverified."})),
    group("3","Your usual week",week.panel,
      h("p",{class:"muted",text:"Leave all hours blank if you have no regular slot. This reply is separate from your general availability and does not reserve a seat."})),
    h("p",{class:"muted",text:"Only invited organizers can see individual replies. Your answer lasts one year. You can update or withdraw it here."}),
    message,h("div",{class:"btn-row"},submit,data.mine&&remove),confirm);
}

export async function mountTitan400(body,{h,api,live,account}){
  const shell=h("section",{class:"frame week394 tv400"});
  const status=h("p",{role:"status",tabindex:"-1"});
  const actions=h("div",{class:"btn-row"}),view=h("div",{class:"wa-stack"});
  shell.append(status,actions,view);
  body.append(shell);
  let current,busy=false,analysis=false;
  const button=(text,onclick)=>h("button",{class:"btn small",type:"button",text,onclick});
  function render(info) {
    const editor=survey(h,info,request);
    const plan=h("div");
    let mounted=false;
    function show(next){
      if(!live()||info!==current)return;
      analysis=next&&info.organizer;
      edit.setAttribute("aria-pressed",String(!analysis));
      results.setAttribute("aria-pressed",String(analysis));
      view.replaceChildren(analysis?plan:editor);
      if(analysis&&!mounted){
        mountAnalysis400(plan,{h,viewer:info.viewer,people:info.responses,live:()=>live()&&current===info});
        mounted=true;
      }
    }
    const edit=button("My reply",()=>show(false));
    const results=button("Plan groups ("+(info.responses?.length||0)+")",()=>show(true));
    actions.replaceChildren(edit,...(info.organizer?[results]:[]),button("Reload saved replies",()=>request("read")));
    show(analysis);
  }
  async function request(mode,extra={}){
    if(busy||!live())return;
    busy=true;
    actions.inert=view.inert=true;
    status.textContent=mode==="read"?"Checking access…":"Saving reply…";
    try {
      const payload=mode==="read"?{}:{revision:current.revision,viewer:current.viewer,...extra};
      const info=await api("POST","/api/community/raid-planning",{action:"titan400",mode,...payload},{live});
      if(!live())return;
      if(!info?.ok||info.account!==account||!info.viewer||!Number.isSafeInteger(info.revision)||
        (mode!=="read"&&info.viewer!==current.viewer)||!Array.isArray(info.characters)||
        (info.organizer&&!Array.isArray(info.responses)))throw Error("Account changed");
      if(!shell.querySelector(".plaque"))shell.prepend(
        h("div",{class:"plaque"},h("h2",{text:"Division II · Titan Vanguard"}),h("a",{class:"btn small",href:"#/community/raid-availability",text:"Weekly availability"})),
        h("div",{class:"tv-intro"},h("strong",{text:"Private pilot"})," Choose your raids and usual hours. Organizers can compare times and draft groups. Lineups save automatically in this browser for 35 days after each edit. Open Plan groups with the same account to resume."));
      current=info;
      render(info);
      status.textContent=info.mine?(mode==="save"?"Saved":"Last reply")+" · "+new Date(info.mine.updated*1000).toLocaleString():
        mode==="withdraw"?"Your reply has been withdrawn.":"No reply saved yet.";
    } catch(e) {
      if(!live())return;
      current=null;
      view.replaceChildren();
      actions.replaceChildren(button("Check again",()=>request("read")));
      status.textContent=e.status===403?"This pilot is invitation only. Check your signed-in account.":
        e.status===409?"Your reply or character link changed. Reload saved replies before editing.":
        mode==="read"?"Couldn’t open the poll. Check again in a moment.":"Your change couldn’t be confirmed. Check your saved reply before trying again.";
    } finally {
      busy=false;
      actions.inert=view.inert=false;
      if(mode!=="read"&&live())status.focus();
    }
  }
  await request("read");
}
