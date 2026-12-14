// Every row stays in document order for browser Find and keyboard navigation.
export const fold = v=>String(v).normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f'’]/g,"").replace(/[^\p{L}\p{N}]+/gu," ").trim();
export function grid(s,h) {
  const rows=s.rows.map(cells=>({
    key:fold(cells.join(" ")),
    node:h("tr",null,cells.map((v,i)=>h(i?"td":"th",i?{"data-col":s.columns[i],text:String(v)}:{scope:"row",text:String(v)})))
  }));
  const large=rows.length>12;
  const find=h("input",{type:"search",placeholder:"Filter this table…","aria-label":"Filter "+s.title,autocomplete:"off",maxlength:90});
  const count=h("span",{role:"status",class:"small",text:rows.length+" rows"});
  const prose=fold([s.group,s.title,...s.columns,...s.steps].join(" "));
  function apply(text,fromGuide){
    let tokens=fold(text).split(" ").filter(Boolean);
    const allIn=r=>tokens.every(word=>r.key.includes(word));
    if(fromGuide&&!rows.some(allIn))tokens=tokens.filter(w=>!prose.includes(w));
    const split=fromGuide&&!rows.some(allIn);
    if(fromGuide)find.value=tokens.join(" ");
    let matches=0;
    for(const row of rows){
      const visible=split?tokens.some(w=>row.key.includes(w)):allIn(row);
      row.node.hidden=!visible;
      if(visible)matches++;
    }
    count.textContent=matches===rows.length?matches+" rows":matches+" of "+rows.length+" rows"+(split?" · terms in separate rows":"");
  }
  let refined=false;
  find.oninput=()=>{refined=true;apply(find.value,false);};
  const node=h("div",{class:"bkGrid"},large?h("div",{class:"bkNav"},find,count):null,
    h("table",{"aria-label":s.title},h("thead",null,h("tr",null,s.columns.map(text=>h("th",{scope:"col",text})))),
      h("tbody",null,rows.map(r=>r.node))));
  // A resolved label can be absent in the source (e.g. a prerequisites column).
  // Index it alongside the original numeric ID, also after a details retry.
  function indexLabels(){
    // Keep pure technical columns available on demand. Name and location
    // remain in the adjacent column and still work in both search boxes.
    const labelsByColumn={"Spell and ID":"Spell","Level and spell ID":"Level and spell","Recipe ID":"Recipe","Related IDs":"Related quests"};
    s.columns.forEach((key,i)=>{
      const hide=key==="NPC"||key==="ID"||key==="Game reference";
      const label=labelsByColumn[key];
      if(!hide&&!label)return;
      const head=node.querySelector("thead tr").cells[i];
      if(hide)head.classList.add("volTech");
      if(label)head.textContent=label;
      for(const row of rows){
        const cell=row.node.cells[i];
        if(hide)cell.classList.add("volTech");
        if(label&&i)cell.dataset.col=label;
      }
    });
    for(const row of rows){
      const labels=[...row.node.querySelectorAll(".volTerm[data-original]")].map(n=>n.textContent);
      if(labels.length)row.key+=" "+fold(labels.join(" "));
    }
  }
  return {node,indexLabels,filter(text,refresh=false){
    if(!large)return;
    if(refresh&&refined)return apply(find.value,false);
    refined=false;
    apply(text,true);
  }};
}
