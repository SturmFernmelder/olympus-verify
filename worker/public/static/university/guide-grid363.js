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
  find.oninput=()=>apply(find.value,false);
  const node=h("div",{class:"bkGrid"},large?h("div",{class:"bkNav"},find,count):null,
    h("table",{"aria-label":s.title},h("thead",null,h("tr",null,s.columns.map(text=>h("th",{scope:"col",text})))),
      h("tbody",null,rows.map(r=>r.node))));
  return {node,filter:text=>{if(large)apply(text,true);}};
}
