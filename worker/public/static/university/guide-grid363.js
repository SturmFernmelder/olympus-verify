// Page and filter long tables without dropping rows outside the first page.
export const fold = v=>String(v).normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f'’]/g,"").replace(/[^\p{L}\p{N}]+/gu," ").trim();
export function grid(s,h) {
  const rows=s.rows.map(r=>({key:fold(r.join(" ")),cells:r}));
  const prose=fold([s.group,s.title,...s.steps].join(" "));
  const step=12, large=rows.length>step;
  const body=h("tbody");
  const find=h("input",{type:"search",placeholder:"Filter this table…","aria-label":"Filter "+s.title,autocomplete:"off",maxlength:90});
  const prev=h("button",{type:"button",class:"btn small",text:"Previous rows"});
  const next=h("button",{type:"button",class:"btn small",text:"Next rows"});
  const count=h("span",{role:"status",class:"small"});
  let offset=0, subset=rows, split=false;
  function show() {
    count.textContent=subset.length?(offset+1)+"–"+Math.min(subset.length,offset+step)+" of "+subset.length+(split?" · terms in separate rows":""):"No matching rows";
    prev.disabled=offset===0;
    next.disabled=offset+step>=subset.length;
    body.replaceChildren(...subset.slice(offset,offset+step).map(({cells})=>h("tr",null,cells.map((v,i)=>
      h(i?"td":"th",i?{"data-col":s.columns[i],text:String(v)}:{scope:"row",text:String(v)})))));
  }
  prev.onclick=()=>{offset=Math.max(0,offset-step);show();};
  next.onclick=()=>{if(offset+step<subset.length)offset+=step;show();};
  function matchRows(words) {
    split=false;
    subset=rows.filter(r=>words.every(w=>r.key.includes(w)));
    offset=0;
  }
  find.oninput=()=>{
    matchRows(fold(find.value).split(" "));
    show();
  };
  show();
  const node=h("div",{class:"bkGrid"},large?h("div",{class:"bkNav"},find,prev,count,next):null,
    h("table",{"aria-label":s.title},h("thead",null,h("tr",null,s.columns.map(text=>h("th",{scope:"col",text})))),body));
  // A chapter hit can span its heading, description and different table
  // rows. Prefer a single row, then remove terms supplied by the chapter.
  function filter(text) {
    if(!large)return;
    const words=fold(text).split(" ").filter(Boolean);
    matchRows(words);
    find.value=words.length?text:"";
    if(!subset.length) {
      const remaining=words.filter(w=>!prose.includes(w));
      matchRows(remaining);
      find.value=remaining.join(" ");
      if(!subset.length) {
        subset=rows.filter(r=>remaining.some(w=>r.key.includes(w)));
        split=true;
      }
    }
    show();
  }
  return {node,filter};
}
