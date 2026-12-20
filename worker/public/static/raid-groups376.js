// Membership is the Worker's complete confirmed-seat projection, independent
// of signup pagination and local filters. A draft lives only in this view.
const classes = new Set(["warrior","paladin","hunter","rogue","priest","shaman","mage","warlock","druid"]);
const roles = {tank:"Tank",healer:"Healer",damage:"Damage"};
const art = (h,key,alt,size=20) => h("img",{class:"rp-emblem",src:"/static/wow/"+key+".png",alt,title:alt,width:size,height:size});
const roleArt = (h,key) => art(h,"role-"+(key==="damage"?"dps":key),roles[key],17);
const nameOf = row => row.character || row.displayName || "Unnamed raider";

// Derive the lineup from the same complete, confirmed projection as the
// editable parties. Never promote a pending offer or an older RSVP into it.
function roleLineup381(h,seats,groups) {
  const columns=[];
  for(const [key,label] of Object.entries({...roles,none:"Role undecided"})){
    const players=seats.map((s,i)=>({s,n:groups[i]})).filter(({s})=>
      (Object.hasOwn(roles,s.raidRole)?s.raidRole:"none")===key);
    if(key==="none"&&!players.length)continue;
    players.sort((a,b)=>(a.n??Infinity)-(b.n??Infinity)||nameOf(a.s).localeCompare(nameOf(b.s)));
    const list=players.map(({s,n})=>{
      const cls=classes.has(s.signupClass)?s.signupClass:null;
      const name=nameOf(s),detail=s.displayName&&s.displayName!==name?name+" · "+s.displayName:name;
      return h("li",{"data-raider-class":cls},
        cls?art(h,"class-"+cls,cls[0].toUpperCase()+cls.slice(1),20):art(h,"pos-member","Raider",20),
        h("span",{title:detail,text:name}),
        h("b",{text:n?"G"+n:"—",title:n?"Group "+n:"Group undecided","aria-label":n?"Group "+n:"Group undecided"}));
    });
    columns.push(h("section",null,h("h4",null,key!=="none"?roleArt(h,key):null,label,h("span",{text:String(players.length)})),
      list.length?h("ul",null,list):h("p",{text:"No confirmed seats"})));
  }
  return h("div",{class:"rg-lineup381"},columns);
}

export function renderRaidGroups376(h,host,event,seats,submit) {
  const limit=event.capacity??40;
  const refs=new Map();
  for(const {ref} of seats)if(ref)refs.set(ref,(refs.get(ref)||0)+1);
  const organizer=event.canEditGroups===true && event.status==="scheduled" && Date.parse(event.startsAt)>Date.now() &&
    Number.isSafeInteger(event.revision)&&Number.isSafeInteger(event.signupGeneration);
  const canMove=s=>organizer&&typeof s.ref==="string"&&refs.get(s.ref)===1;
  const editable=seats.some(canMove);
  const number=n=>"Group "+n;
  const groups=Array.from({length:Math.ceil(limit/5)},(_,i)=>({n:i+1,max:Math.min(5,limit-5*i)}));
  const draft=seats.map(s=>s.groupNumber??null);
  let saving=false, version=0;
  const summary=h("p",{class:"rg-total"}), unplaced=h("div",{class:"rg-unplaced"});
  const grid=h("div",{class:"rg-grid"}), notice=h("p",{class:"rg-notice",role:"status"});
  const lineup=h("div",{class:"rg-confirmed381","aria-label":"Confirmed by role"});
  const reset=h("button",{class:"rp-btn",type:"button",text:"Discard changes",onclick:()=>{
    seats.forEach((s,i)=>{draft[i]=s.groupNumber??null;});
    draw();
    host.focus({preventScroll:true});
  }});
  function commit(changes){
    if(saving||!changes.length||!host.isConnected||Date.parse(event.startsAt)<=Date.now())return false;
    saving=true;
    save.disabled=true;
    reset.disabled=true;
    host.querySelectorAll("select").forEach(c=>{c.disabled=true;});
    notice.textContent="Saving groups…";
    submit(changes);
    return true;
  }
  const save=h("button",{class:"btn small",type:"button",text:"Save groups",onclick:()=>{
    if(save.disabled||!editable)return;
    commit(seats.flatMap((s,i)=>!canMove(s)||draft[i]===(s.groupNumber??null)?[]:[{ref:s.ref,groupNumber:draft[i]}]));
  }});
  const tools=h("div",{class:"rg-tools"},summary,editable&&seats.length?h("div",{class:"btn-row"},reset,save):null);
  host.replaceChildren(tools,
    h("p",{class:"rg-help",text:editable?"Choose a group beside each name, then save. To swap two raiders, move both before saving.":
      "Only confirmed raiders appear here. Raid leaders arrange groups of up to five."}),
    ...(organizer&&seats.some(s=>!canMove(s))?[h("p",{class:"rg-help",text:"Names without a group selector are read-only until Olympus can confirm the signup reference."})]:[]),
    notice,lineup,unplaced,grid);
  function slot(i) {
    const s=seats[i], cls=classes.has(s.signupClass)?s.signupClass:null, role=Object.hasOwn(roles,s.raidRole)?s.raidRole:null;
    const name=nameOf(s), handle=s.displayName&&s.displayName!==name?s.displayName:"";
    const portrait=cls?art(h,"class-"+cls,cls[0].toUpperCase()+cls.slice(1),23):
      role?roleArt(h,role):art(h,"pos-member","Raider");
    const control=canMove(s)?h("select",{"aria-label":"Group for "+name+(handle?" ("+handle+")":""),title:"Move "+name, "data-seat":i},
      h("option",{value:"",text:"—",selected:draft[i]===null,"aria-label":"Unassigned",title:"Unassigned"}),
      groups.map(({n})=>h("option",{value:String(n),text:"G"+n,selected:draft[i]===n,"aria-label":number(n)}))):null;
    if(control)control.addEventListener("change",()=>{
      draft[i]=control.value?Number(control.value):null;
      draw();
      host.querySelector('[data-seat="'+i+'"]')?.focus();
    });
    return h("li",{class:"rg-player"+(draft[i]!==(s.groupNumber??null)?" rg-moved":""),"data-raider-class":cls},
      portrait,h("span",{class:"rg-name",text:name,title:handle?name+" · "+handle:name}),
      cls&&role?roleArt(h,role):null,control);
  }
  function draw(){
    version++;
    const rows=groups.map(()=>[]),loose=[];
    draft.forEach((n,i)=>{(n&&rows[n-1]||loose).push(i);});
    const over=groups.filter(({n,max})=>rows[n-1].length>max);
    const changed=draft.filter((n,i)=>n!==(seats[i].groupNumber??null)).length;
    summary.textContent=(seats.length-loose.length)+" grouped · "+seats.length+" confirmed · "+
      (event.capacity==null?"40 group positions":limit+" roster seats");
    if(seats.length)lineup.replaceChildren(roleLineup381(h,seats,draft));
    notice.textContent=over.length?"Move someone out of "+over.map(g=>number(g.n)).join(", ")+" before saving.":
      changed?changed+" unsaved "+(changed===1?"move":"moves")+". Only group assignments will change.":"";
    reset.disabled=!changed;
    save.disabled=!changed||!!over.length;
    unplaced.hidden=!loose.length;
    unplaced.replaceChildren(h("h4",{text:"Awaiting a group · "+loose.length}),h("ul",null,loose.map(slot)));
    grid.replaceChildren(...groups.map(({n,max})=>{
      const members=rows[n-1], open=Math.max(0,max-members.length);
      const tally=Object.keys(roles).flatMap(k=>{
        const count=members.filter(i=>seats[i].raidRole===k).length;
        return count?[h("span",null,roleArt(h,k)," "+count)]:[];
      });
      return h("section",{class:"rg-party"+(members.length>max?" rg-over":""),"aria-label":number(n)},
        h("h4",null,number(n),h("span",{text:members.length+" / "+max})),
        h("ul",null,members.map(slot),Array.from({length:open},()=>h("li",{class:"rg-empty",text:"Empty slot"}))),
        tally.length?h("div",{class:"rg-roles"},tally):null);
    }));
  }
  draw();
  if(!editable)return;
  // Keep all signup references on the live board. The builder supplies a group
  // number per original row and receives a one-use action scoped to this review.
  return function reviewGroups(numbers){
    if(saving||!host.isConnected||Date.parse(event.startsAt)<=Date.now())
      return {error:"Refresh the roster to check the current raid."};
    if(draft.some((n,i)=>n!==(seats[i].groupNumber??null)))
      return {error:"Save or discard the unsaved changes on the group board first."};
    if(!Array.isArray(numbers)||numbers.length!==seats.length||
       seats.some((s,i)=>s.status!=="yes"||s.decision!=="accepted"||s.offer||s.changedSinceRsvp||
         !Number.isInteger(numbers[i])||numbers[i]<1||numbers[i]>groups.length||
         (numbers[i]!==draft[i]&&!canMove(s)))||
       groups.some(({n,max})=>numbers.filter(x=>x===n).length>max))
      return {error:"Check the confirmed roster, editable seats and group sizes before applying this draft."};
    const ticket=version,changes=[],moves=[];
    seats.forEach((s,i)=>{
      if(draft[i]===numbers[i])return;
      changes.push({ref:s.ref,groupNumber:numbers[i]});
      moves.push({name:nameOf(s),from:draft[i],to:numbers[i]});
    });
    if(!changes.length)return {error:"This draft already matches the current group assignments."};
    return {moves,confirm:()=>version===ticket&&commit(changes)};
  };
}
