import { titanWeek402, holidays404, hours404 } from "./titan-week402.js";
import { rolesFor402, flexFor402 } from "./titan-roles402.js";
import { raidArt357 } from "./raid-art357.js";
import { sharedDrafts402 } from "./titan-shared402.js";
import { mountAnalysis400 } from "./titan-analysis400.js";
import { applicants406 } from "./titan-applicants406.js";
import { insights409 } from "./titan-insights409.js";
import { bosses404 } from "./titan-bosses404.js";

const raids=[[40,"Onyxia’s Lair"],[20,"Hyjal Summit"],[10,"Barrow Deeps"]];
const roles=[["tank","Tank"],["healer","Healer"],["melee","Melee DPS"],["ranged","Ranged DPS"]];
const label=s=>s[0].toUpperCase()+s.slice(1);
const validName=/^\p{L}[\p{L}\p{M}'’-]{0,23}$/u;
const plain=/^[\p{L}\p{M}\p{N} .,'’!?():+&/-]*$/u;

// An empty array is an explicit "None yet". An unchecked list has no answer.
function encounterChecklist(h,size,title,saved){
  const bosses=bosses404[size].map(name=>({name,input:h("input",{
    type:"checkbox",checked:saved?.includes(name),value:name
  })}));
  const none=h("input",{type:"checkbox",checked:saved?.length===0});
  const count=h("small",{role:"status",class:"muted"});
  const chosen=()=>bosses.filter(b=>b.input.checked).map(b=>b.name);
  const all=h("button",{class:"btn small",type:"button",text:"Cleared all",onclick:()=>{
    for(const {input} of bosses)input.checked=true;
    none.checked=false;
    update();
  }});
  const panel=h("fieldset",{class:"wa-stack"},
    h("legend",{class:"group-label",text:"WoW Forever clears · Required"}),
    h("div",{class:"btn-row"},all,h("label",null,none," None yet")),
    size===10&&h("small",{class:"muted",text:"Cleared all includes the bonus boss, Umbrinoth."}),
    bosses.map(({name,input})=>h("label",null,input," ",name,name==="Umbrinoth"?" (bonus)":"")),count);
  function update(){
    const n=chosen().length;
    count.textContent=none.checked?"None yet":n?n+" of "+bosses.length+" cleared":"Select bosses or choose None yet.";
    none.setCustomValidity(panel.disabled||none.checked||n?"":"Select bosses cleared in "+title+" or choose None yet.");
  }
  none.addEventListener("change",()=>{
    if(none.checked)for(const {input} of bosses)input.checked=false;
    update();
  });
  for(const {input} of bosses)input.addEventListener("change",()=>{
    if(input.checked)none.checked=false;
    update();
  });
  function reset(){
    none.checked=false;
    for(const {input} of bosses)input.checked=false;
    update();
  }
  return {panel,reset,chosen,show:visible=>{
    panel.hidden=panel.disabled=!visible;
    if(visible)update();
    else reset();
  }};
}

function survey(h,data,request,publicPoll) {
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
  const role=dropdown("Main role",[]);
  const emblem=h("img",{class:"rp-emblem",height:24,width:24,alt:"",hidden:true});
  const flexGroup=h("fieldset",{class:"wa-sizes"});
  const flex=roles.map(([value,title])=>({value,title,input:check(a.flex?.includes(value))}));
  const review=h("p",{class:"tv-alert",hidden:true,
    text:"Your previous roles don’t match this build. Please review your main and flex roles before updating your reply."});
  function restrictFlex(){
    const available=flexFor402(cls.value,role.value);
    flexGroup.replaceChildren(h("legend",{text:"Flex roles · Include any off-specs you can play"}));
    for(const f of flex){
      if(available.includes(f.value))flexGroup.append(h("label",null,f.input," ",f.title));
      else f.input.checked=false;
    }
    flexGroup.hidden=!available.length;
  }
  function duties(initial=false){
    const allowed=rolesFor402(cls.value,spec.value);
    const requested=initial?a.role:role.value;
    const needsChoice=initial&&!!a.role&&!allowed.includes(a.role);
    if(initial&&a.role)review.hidden=!needsChoice&&a.flex.every(r=>flexFor402(cls.value,a.role).includes(r));
    const selected=allowed.includes(requested)?requested:allowed.length===1&&!needsChoice?allowed[0]:"";
    role.disabled=!allowed.length;
    role.replaceChildren(h("option",{value:"",text:role.disabled?"Choose a specialization first":"Choose…",disabled:true}),
      ...roles.filter(([key])=>allowed.includes(key)).map(([value,text])=>h("option",{value,text})));
    role.value=selected;
    restrictFlex();
  }
  function specs() {
    const list=data.specs[cls.value]||[];
    emblem.hidden=!list.length;
    if(list.length)emblem.src="/static/wow/class-"+cls.value+".png";
    spec.replaceChildren(h("option",{value:"",text:list.length?"Choose…":"Choose a class first"}),
      ...list.map(s=>h("option",{value:s.key,text:s.label,selected:a.cls===cls.value&&s.key===a.spec})));
  }
  cls.addEventListener("change",()=>{specs();duties();});
  spec.addEventListener("change",()=>duties());
  role.addEventListener("change",restrictFlex);
  specs();
  duties(true);
  const notes=box("notes",160,true),standby=check(a.standby);
  notes.placeholder="Optional · off-spec, lockouts or scheduling constraints";
  const cards=raids.map(([size,title])=>{
    const pick=dropdown("Join "+title,[["yes","Yes, I want to raid"],["no","No, thanks"],["other","Already in another team"]],
      data.mine?a.sizes.includes(size)?"yes":a.other.includes(size)?"other":"no":"");
    const lead=size===40?null:dropdown("Lead "+title,[["yes","Yes, I can lead"],["no","I’d rather play"]],
      data.mine&&a.sizes.includes(size)?a.lead.includes(size)?"yes":"no":"");
    const team=dropdown("Other team for "+title,[["olympus","An OLYMPUS guild"],["outside","Outside OLYMPUS"]],a.otherTeams?.[size]);
    const affiliation=field("Who runs that team?",team);
    const leadership=lead?field("Would you lead?",lead):null;
    const clears=publicPoll?encounterChecklist(h,size,title,a.clears?.[size]):null;
    const update=()=>{
      affiliation.hidden=team.disabled=pick.value!=="other";
      if(lead)leadership.hidden=lead.disabled=pick.value!=="yes";
      clears?.show(pick.value==="yes");
    };
    pick.addEventListener("change",update);
    update();
    const art=raidArt357(title);
    return {size,pick,lead,team,clears,node:h("div",{class:"tv-raid"},
      h("div",{class:"tv-band"},h("img",{src:art.backdrop,alt:""}),h("img",{src:art.icon,alt:"",width:38,height:38}),
        h("div",null,h("small",{text:size+" players"}),h("strong",{text:title}))),
      field("Would you join?",pick),affiliation,leadership,clears?.panel)};
  });
  if(publicPoll){
    const identity=()=>[first.value.trim(),last.value.trim()].join(" ").normalize().toLowerCase();
    let lastCharacter=identity();
    const resetClears=()=>{
      if(lastCharacter===identity())return;
      lastCharacter=identity();
      for(const c of cards)c.clears.reset();
    };
    character.addEventListener("change",resetClears);
    for(const input of [first,last])input.addEventListener("input",resetClears);
  }
  const week=titanWeek402(h,data,publicPoll);
  const message=h("p",{role:"alert",class:"tv-alert",tabindex:"-1"});
  const submit=h("button",{class:"btn",type:"submit",text:data.mine?"Update my reply":"Save my reply"});
  const remove=h("button",{class:"btn small",type:"button",text:"Withdraw reply",onclick:()=>{confirm.hidden=false;}});
  const confirm=h("div",{class:"btn-row",hidden:true},h("strong",{text:"Remove this reply from Titan Vanguard planning?"}),
    h("button",{class:"btn small",type:"button",text:"Withdraw now",onclick:()=>request("withdraw")}),
    h("button",{class:"btn small",type:"button",text:"Keep reply",onclick:()=>{confirm.hidden=true;}}));
  function send(e){
    e.preventDefault();
    const answer={first:first.value.trim(),last:last.value.trim(),guild:guild.value.trim(),
      linked:character.value!=="manual",cls:cls.value,spec:spec.value,role:role.value,
      flex:flex.filter(f=>f.input.checked).map(f=>f.value),notes:notes.value.trim(),standby:standby.checked,
      sizes:cards.filter(c=>c.pick.value==="yes").map(c=>c.size),other:cards.filter(c=>c.pick.value==="other").map(c=>c.size),
      otherTeams:Object.fromEntries(cards.filter(c=>c.pick.value==="other").map(c=>[c.size,c.team.value])),
      lead:cards.filter(c=>c.pick.value==="yes"&&c.lead?.value==="yes").map(c=>c.size)};
    function fail(text,el){message.textContent=text;el.focus();}
    if(!validName.test(answer.first)||!validName.test(answer.last))return fail("Use letters, apostrophes or hyphens in each name.",!validName.test(answer.first)?first:last);
    for(const [text,input] of [[answer.guild,guild],[answer.notes,notes]]){
      if((input===guild&&!text)||!plain.test(text)||/\d{12}/.test(text))return fail("Use plain text. Omit links, handles, codes and IDs.",input);
    }
    if(publicPoll){
      if(!e.currentTarget.reportValidity())return;
      answer.clears=Object.fromEntries(cards.filter(c=>c.pick.value==="yes").map(c=>[c.size,c.clears.chosen()]));
    }
    const schedule=week.read();
    if(schedule)return request("save",{answer:{...answer,...schedule}});
  }
  const raidSection=group(publicPoll?"2":"1","Your raids",
    publicPoll&&h("p",{text:"For each Yes, select every boss you’ve defeated on this character in WoW Forever, or choose None yet. These are self-reported clears. Changing characters resets them."}),
    h("div",{class:"tv-cards"},...cards.map(c=>c.node)));
  const characterSection=group(publicPoll?"1":"2","Your character",field("Character",character),
      a.linked&&!linked.includes(existing)&&h("p",{class:"tv-alert",text:"Your saved link is no longer available. Check the manual details or choose a current character."}),
      h("div",{class:"tv-fields"},field("First name",first),field("Last name",last),field("Guild",guild)),
      h("div",{class:"tv-fields"},field(h("span",{class:"tv-class"},emblem,"Class"),cls),field("Specialization",spec),field("Main role",role)),
      review,flexGroup,
      h("label",null,standby," I can fill in from standby"),
      field("Anything else the leader should know?",notes),
      h("p",{class:"muted small",text:"Use in-game details only. Leave out account IDs and private contact information. Manual characters stay unverified."}));
  return h("form",{class:"wa-stack tv-form",onsubmit:send,oninput:()=>{message.textContent="";confirm.hidden=true;}},
    publicPoll?[characterSection,raidSection]:[raidSection,characterSection],
    group("3",publicPoll?"Usual hours & holiday weeks":"Your usual week",
      publicPoll&&h("p",{text:"Answer your usual week and each holiday week that hasn’t ended in your time zone. You can leave individual days blank."}),
      week.panel,
      h("p",{class:"muted",text:(publicPoll?"":"Leave your usual week blank if you have no regular slot. ")+
        "This reply is separate from your general availability and does not reserve a seat."})),
    h("p",{class:"muted",text:"Only invited organizers can see individual replies. Your answer lasts one year. You can update or withdraw it here."}),
    message,h("div",{class:"btn-row"},submit,data.mine&&remove),confirm);
}

export async function mountTitan400(body,{h,api,live,account,publicPoll=false}){
  const action=publicPoll?"titan404":"titan400";
  const shell=h("section",{class:"frame week394 tv400"});
  const status=h("p",{role:"status",tabindex:"-1"});
  const actions=h("div",{class:"btn-row"}),view=h("div",{class:"wa-stack"});
  shell.append(status,actions,view);
  body.append(shell);
  let current,busy=false,page="mine";
  const button=(text,onclick)=>h("button",{class:"btn small",type:"button",text,onclick});
  function render(info) {
    const editor=survey(h,info,request,publicPoll);
    const plan=h("div");
    const active=()=>live()&&current===info;
    const directory=publicPoll&&info.organizer ? applicants406(h,info.responses,active,id=>show("analysis",id)) : null;
    let closeReport;
    let mounted=false;
    function show(next,reviewId){
      if(!live()||info!==current)return;
      closeReport?.();
      closeReport=null;
      page=info.organizer && (next==="plan" || (["applicants","analysis"].includes(next) && directory)) ? next : "mine";
      edit.setAttribute("aria-pressed",String(page==="mine"));
      results.setAttribute("aria-pressed",String(page==="plan"));
      applicants.setAttribute("aria-pressed",String(page==="applicants"));
      analysis.setAttribute("aria-pressed",String(page==="analysis"));
      if(page==="analysis"){
        const report=h("section",{class:"tv409","aria-label":"Titan Vanguard raid analysis"});
        view.replaceChildren(report);
        closeReport=insights409(report,{h,account,viewer:info.viewer,active,api,reviewId});
        return;
      }
      view.replaceChildren(page==="applicants"?directory.view():page==="plan"?plan:editor);
      if(page==="plan"&&!mounted){
        const store=sharedDrafts402({viewer:info.viewer,shared:info.shared,
          request:payload=>api("POST","/api/community/raid-planning",{action,...payload},{live:active,keepalive:payload.mode==="saveLineup"})});
        mountAnalysis400(plan,{h,viewer:info.viewer,people:info.responses,live:active,store,publicPoll,directory406:directory});
        const timer=setInterval(()=>{
          if(!active()||!shell.isConnected){clearInterval(timer);return;}
          if(page==="plan"&&!document.hidden)void store.refresh();
        },45000);
        mounted=true;
      }
    }
    const edit=button("My reply",()=>show("mine"));
    const count=" ("+(info.responses?.length||0)+")";
    const applicants=button("All applicants"+count,()=>show("applicants"));
    const analysis=button("Raid analysis",()=>show("analysis"));
    const results=button("Plan groups"+count,()=>show("plan"));
    actions.replaceChildren(edit,...(directory?[applicants,analysis]:[]),...(info.organizer?[results]:[]),button("Reload saved replies",()=>request("read")));
    show(page);
  }
  async function request(mode,extra={}){
    if(busy||!live())return;
    busy=true;
    actions.inert=view.inert=true;
    status.textContent=mode==="read"?"Checking access…":"Saving reply…";
    try {
      const payload=mode==="read"?{}:{revision:current.revision,viewer:current.viewer,...extra};
      const info=await api("POST","/api/community/raid-planning",{action,mode,...payload},{live});
      if(!live())return;
      if(!info?.ok||info.account!==account||!info.viewer||!Number.isSafeInteger(info.revision)||
        (mode!=="read"&&info.viewer!==current.viewer)||!Array.isArray(info.characters)||
        (info.organizer&&(!Array.isArray(info.responses)||!Array.isArray(info.shared?.lineups)||!info.shared.roster)))throw Error("Account changed");
      if(!shell.querySelector(".plaque"))shell.prepend(
        h("div",{class:"plaque"},h("h2",{text:"Division II · Titan Vanguard"}),h("a",{class:"btn small",href:"#/community/raid-availability",text:"Weekly availability"})),
        publicPoll?h("div",{class:"tv-intro"},h("strong",{text:"Raid availability poll"}),
          " Choose your raids and answer each required week. Only Fernmelder, Heuto and Torqky can review your answers. Saving a reply does not sign you up for a raid."):
          h("div",{class:"tv-intro"},h("strong",{text:"Private pilot"})," Choose your raids and usual hours. Organizers can compare times and draft groups. Fernmelder, Heuto and Torqky can see the replies and edit shared lineups from any device. Open Plan groups to resume. Drafts expire 35 days after the last edit."));
      current=info;
      render(info);
      status.textContent=info.mine?(mode==="save"?"Reply saved":"Last reply")+" · "+new Date(info.mine.updated*1000).toLocaleString():
        mode==="withdraw"?"Your reply has been withdrawn.":"No reply saved yet.";
      if(publicPoll&&info.mine)status.textContent+=" · Usual week "+(info.mine.hours.includes("1")?hours404(info.mine.hours):"0 h (confirm when updating)")+
        holidays404.map(w=>" · "+w.label+" "+hours404(info.mine.holidays?.[w.monday])).join("");
    } catch(e) {
      if(!live())return;
      if(mode==="save"&&e.status===400&&e.data?.error==="titan_input"){
        status.textContent=publicPoll?(e.data.message||"Check your character, raid clears, roles and each required week before saving again."):"Check your character, roles and weekly hours before saving again.";
        return;
      }
      current=null;
      view.replaceChildren();
      actions.replaceChildren(button("Check again",()=>request("read")));
      status.textContent=e.status===403?(publicPoll?"Sign in with your Olympus Discord account to answer the poll.":"This pilot is invitation only. Check your signed-in account."):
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
