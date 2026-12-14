// Read-only, signed-in library. Search state is per signed-in page, never in requests or local storage.
import {fieldCatalog358 as walks, instanceBackground, renderFieldGuides358 as readWalkthrough} from "./field-guides358.js";
export {readWalkthrough};
const library = "/static/university/library/";
const home = "#/guides";
const hosts = new Set(["www.wowhead.com","maxroll.gg","www.icy-veins.com","www.method.gg","mobalytics.gg",
  "www.warcrafttavern.com","www.wow-professions.com","theforeverera.com","forever.warcraftdb.com","foreverdb.net","wowforever.wclbox.com","olympus.roachcouncil.com","wowforever.be","worldofwarcraft.blizzard.com"]);
const packs = ["guides","extras","languages","articles","database"];
const atlas = ["warcraft-1","warcraft-2","warcraft-3","warcraft-4"];
const scopes = [
  ["browse","Guides & courses",["guides","extras"]],
  ["local","Courses & walkthroughs",[]],["guides","Guide entries · 3,920",["guides"]],
  ["extras","Journal & references",["extras"]],["languages","Other languages",["languages"]],
  ["articles","News & tools",["articles"]],["database","Database pages",["database"]],
  ["all","All indexed pages",packs],["atlas","Warcraft DB · 82,470",atlas]
];
const cache = new Map(), perUser = new WeakMap();
const pageSize = 24;
const fold = value => String(value || "").normalize("NFKD").replace(/[\u0300-\u036f’']/g,"")
  .toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
const name = g => g.title || g.listing_title || g.index_label || (g.content_type + " " + (g.record_id || g.id));
const date = g => g.updated || g.published || g.byline_date || g.listing_date || "";
const links = g => g.sections || [];
const fmt = n => n.toLocaleString("en-US");
const join = parts => parts.filter(Boolean).join(" · ");
const compare = new Intl.Collator("en",{numeric:true,sensitivity:"base"}).compare;
const classes = "Druid Hunter Mage Paladin Priest Rogue Shaman Warlock Warrior".split(" ");
const split = text => text ? text.split(/\s+[|•]\s+/) : [];
const langs = {en:"English",de:"Deutsch",es:"Español",fr:"Français",ru:"Русский",ko:"한국어",pt:"Português",
  "pt-br":"Português (Brasil)",zh:"中文","zh-cn":"简体中文","zh-tw":"繁體中文",cn:"中文 (cn)",tw:"中文 (tw)"};
const kind = g => g.local ? g.category : g.category === "Guide candidate" ? "Olympus handbook" : g.category;
const ref = (file,id) => home+"/source/"+file+"/"+id;

function external(h, url, text = url) {
  try {
    const u = new URL(url);
    if (u.protocol === "https:" && hosts.has(u.host) && !u.username && !u.password) {
      return h("a",{href:url, target:"_blank", rel:"noopener noreferrer", text});
    }
  } catch { /* Never turn an unrecognized address into a link. */ }
  return h("span",{text:"Source address unavailable"});
}
function load(key) {
  if (!cache.has(key)) {
    const request = fetch(key==="world360"?"/static/university/handbook-world360.json":library+key+".json",{credentials:"same-origin",redirect:"error",cache:"no-store"})
      .then(response => {
        if (!response.ok) throw Error("Guide data unavailable");
        return response.json();
      }).then(data => {
        if (key === "manifest" && data.schema !== 1) throw Error("Guide index unavailable");
        if (packs.includes(key) || atlas.includes(key)) {
          if (!Array.isArray(data) || !data.length) throw Error("Empty guide data");
          for (const g of data) g.file = key;
        }
        return data;
      }).catch(error => {cache.delete(key); throw error;});
    cache.set(key,request);
  }
  return cache.get(key);
}

function localRows(courses) {
  const rows = [];
  const add = g => rows.push({...g,language:"en",source:"Olympus",local:true});
  for (const course of courses) {
    if (course.status === "planned") continue;
    const slug = course.kind+"/"+course.id;
    const category = {race:"Races",class:"Classes",profession:"Professions"}[course.kind];
    for (const spec of [null,...(course.specs || [])]) {
      const title = (spec ? spec.name+" " : "")+course.name;
      add({title,course:slug,category,character_class:course.kind === "class" ? course.name : "",
        specialization:spec?.name,content_type:"Course",href:home+"/"+slug+(spec?"/"+spec.id:""),
        summary:spec ? join(["Specialization course",...spec.roles]) : course.chapters.written+" written chapters",
        body:spec?.roles.join(" ")});
    }
  }
  for (const g of walks) {
    const cls = classes.find(c => g.course === "class/"+c.toLowerCase());
    const spec = cls && g.category === "Classes" ? g.title.split(" "+cls)[0] : "";
    add({title:g.title,category:g.category,course:g.course,body:g.body,walk:g,href:home+"/read/"+g.slug,
      character_class:cls,specialization:spec,content_type:"Walkthrough",summary:g.summary});
  }
  return rows.sort((a,b)=>Number(!!b.walk)-Number(!!a.walk));
}
function artCard(h,g) {
  const walk = g.walk;
  const cls = g.character_class;
  const course = g.course || (classes.includes(cls) ? "class/"+cls.toLowerCase() : null);
  const image = walk?.image || (cls && course ? "/static/wow/class-"+cls.toLowerCase()+".png" : "");
  const subtitle = g.local ? join([g.content_type,walk && walk.sections.length+" sections"]) :
    join([g.file==="guides"?"Read in Olympus":"",g.source, g.language?.toUpperCase(),date(g)]);
  const tags = g.local ? (walk ? walk.tags.slice(0,3).join(" · ") : g.summary) :
    join([g.specialization,g.content_type,links(g).length && links(g).length+" jumps"]);
  return h("article",{class:"libCard"+(course || walk ? " guideArt359" : ""),"data-course":course},
    walk ? instanceBackground(walk,h) : null,
    h("div",{class:"libMeta",text:subtitle}),
    h("h3",null,image?h("img",{src:image,alt:"",class:"uni-icon",loading:"lazy",width:28,height:28}):null,
      h("a",{href:g.href || ref(g.file,g.id),text:name(g)})),
    h("p",{class:"small",text:tags}),
    g.availability?h("p",{class:"libCaution small",text:g.availability}):null);
}
export function browseSections(h,section) {
  const rows = localRows([]), grouped = category => rows.filter(g=>g.category===category);
  const group = (category,title) => h("div",{class:"libShelf"},title?h("h3",{text:title}):null,
    h("div",{class:"uni-grid"},grouped(category).map(g=>artCard(h,g))));
  return [section("uni-dungeons","Dungeon guides",group("Dungeons")),
    section("uni-raids","Raid guides",group("Raids"),h("div",{class:"btn-row"},
      h("a",{href:"#/community/raid-planner",class:"btn",text:"Raid planner"}),
      h("a",{href:home+"/tools/attunements",class:"btn",text:"Attunements & pre-raid checklist"}))),
    section("uni-prep","Walkthroughs",group("Preparation"),group("Classes","Specializations"),group("Professions","Trade skills"))];
}

// Build folded strings once, on demand. Large sitemap pages are independent from normal guide searches.
const terms = new WeakMap(), titles = new WeakMap();
function foldedName(g) {
  if (!titles.has(g)) titles.set(g,fold(name(g)));
  return titles.get(g);
}
function searchText(g) {
  if (!terms.has(g)) terms.set(g,fold([name(g),g.index_label,g.url_label,g.check_content_type,g.author,g.listing_author,g.content_type,g.category,g.source,
    g.character_class,g.specialization,g.version_mentions,g.author_tested_content,g.level_ranges,g.point_splits,
    g.body,g.record_id, date(g),g.url, ...links(g).flat()].join(" ")));
  return terms.get(g);
}
const specValues = g => (g.specialization || "").split(/\s+[|/]\s+/).filter(Boolean)
  .map(s => s === "Feral Combat" ? "Feral" : s);
const fieldDefs = [
  ["category","Category",g=>[kind(g)]],["source","Publisher",g=>[g.source]],
  ["character_class","Class",g=>split(g.character_class)],["specialization","Specialization",specValues],
  ["topic","Topic",g=>split(g.content_type)],["language","Language",g=>[g.language]],
  ["section","Section",g=>[...new Set(links(g).map(([topic])=>topic))]],
  ["version","Game version",g=>(g.version_mentions?.match(/\b\d+\.\d+\.\d+(?:\.\d+)?\b|\bBeta\b/gi) || [])
    .flatMap(v=>v.split(".").length===4?[v,v.split(".").slice(0,3).join(".")]:[v])]
];
export function mountLibrary(root,browse,courses,h,user) {
  const local = localRows(courses);
  const initial = () => ({query:"",scope:"browse",sort:"relevance",page:1,filters:{},more:false});
  const state = perUser.get(user) || initial();
  perUser.set(user,state);
  const option = (value,text) => h("option",{value,text});
  const label = (text,node) => h("label",null,h("span",{text}),node);
  const select = (key,choices,value) => {
    const node = h("select",{"data-library":key},choices.map(([key,title])=>option(key,title)));
    node.value = value;
    return node;
  };
  const search = h("input",{type:"search","aria-label":"Search Forever guides",value:state.query,
    placeholder:"Class, boss, profession, author or patch…",maxlength:120,list:"guideNames359",autocomplete:"off"});
  const suggestions = h("datalist",{id:"guideNames359"});
  const scope = select("collection",scopes,state.scope);
  const sort = select("sort",[["relevance","Best match"],["az","Title A–Z"],["za","Title Z–A"],
    ["recent","Newest first"],["old","Oldest first"],["publisher","Publisher"],["sections","Most section links"]],state.sort);
  const more = h("details",{class:"libFacets",open:state.more});
  const summary = h("summary",{text:"Filter results"});
  const fields = new Map();
  const grid = h("div",{class:"libControls"});
  for (const [key,title] of fieldDefs) {
    const node = select(key,[["","All"]],"");
    fields.set(key,node);
    node.onchange = () => {
      if (node.value) state.filters[key] = node.value;
      else delete state.filters[key];
      state.page = 1;
      paint();
    };
    grid.append(label(title,node));
  }
  more.append(summary,grid);
  const count = h("p",{class:"libCount",role:"status",tabindex:"-1"});
  const results = h("div",{class:"libResults"});
  const pager = h("nav",{class:"libPages","aria-label":"Result pages"});
  const reset = h("button",{class:"btn",type:"button",text:"Reset",onclick:()=>{
    Object.assign(state,initial());
    search.value = ""; scope.value = state.scope; sort.value = state.sort;
    more.open = false; loadScope(); search.focus();
  }});
  const toolbar = h("div",{class:"card libBox"},h("div",{class:"libBar"},
    label("Search",search),suggestions,label("Collection",scope),label("Sort by",sort),reset),
    more,h("div",{class:"libDirectory"},
      h("button",{type:"button",class:"btn small",text:"Browse 3,920 guide entries",onclick:()=>{scope.value="guides"; scope.onchange();}}),
      h("a",{href:home+"/read/sources",text:"Source directory"}),
      h("a",{href:home+"/library",text:"Reviewed publishers"}),
      h("a",{href:"#/talents",text:"Talent calculator"})));
  root.append(toolbar,count,results,pager);
  let rows = local, serial = 0, timer, loading = false, problem = false;
  function suggest() {
    const q = fold(state.query);
    const names = new Set();
    for (const g of rows) {
      if (!q || foldedName(g).includes(q)) names.add(name(g));
      if (names.size>=12) break;
    }
    suggestions.replaceChildren(...[...names].map(title=>option(title,title)));
  }
  let ordered, orderKey;
  function paint() {
    clearTimeout(timer);
    const choices = Object.entries(state.filters);
    const query = fold(state.query), words = query.split(" ").filter(Boolean);
    summary.textContent = choices.length ? "Filters · "+choices.map(([k,v])=>k==="language"?langs[v]||v:v).join(" · ") : "Filter results";
    const active = query || choices.length || state.scope !== "browse" || state.sort !== "relevance";
    browse.hidden = !!active;
    results.replaceChildren(); pager.replaceChildren();
    count.replaceChildren();
    if (problem) count.append("Some references could not load. Showing Olympus guides only. ",
      h("button",{class:"btn",type:"button",text:"Retry",onclick:loadScope}));
    if (loading) count.append("Opening collection… ");
    if (!active) {
      if (!problem && !loading) count.textContent = "Read Olympus guides here. Search across 3,920 publisher records, including alternate editions, or browse courses and walkthroughs below.";
      return;
    }
    const sortKey = JSON.stringify([query,choices,state.sort]);
    if (!ordered || sortKey !== orderKey) {
      orderKey = sortKey;
      const filters = fieldDefs.filter(([key])=>state.filters[key]);
      ordered = rows.filter(g=>filters.every(([k,,values])=>values(g).includes(state.filters[k])) &&
        (!query || words.every(word=>searchText(g).includes(word))));
      const alphabetical = (a,b) => compare(name(a),name(b));
      const chronological = (a,b) => {
        const ad = date(a), bd = date(b);
        if (!ad || !bd) return Number(!ad)-Number(!bd);
        return (state.sort==="recent"?-1:1)*ad.localeCompare(bd);
      };
      if (state.sort === "relevance" && query) {
        const score = g => {
          const title = foldedName(g);
          return (title===query || String(g.record_id || "")===query ? 100 : title.includes(query) ? 40 :
            words.every(w=>title.includes(w)) ? 20 : 0) + (g.local?5:0) + (g.walk?1:0);
        };
        const scores = new Map(ordered.map(g=>[g,score(g)]));
        ordered.sort((a,b)=>scores.get(b)-scores.get(a));
      } else if (state.sort !== "relevance") {
        const order = {az:alphabetical,za:(a,b)=>alphabetical(b,a),recent:chronological,old:chronological,
          publisher:(a,b)=>compare(a.source,b.source),sections:(a,b)=>links(b).length-links(a).length}[state.sort];
        ordered.sort((a,b)=>order(a,b)||alphabetical(a,b));
      }
    }
    const matches = ordered;
    const pages = Math.ceil(matches.length/pageSize);
    if (!loading) state.page = Math.max(1,Math.min(state.page,pages));
    const offset = (state.page-1)*pageSize;
    const shown = matches.slice(offset,offset+pageSize);
    count.append(matches.length ? fmt(offset+1)+"–"+fmt(offset+shown.length)+" of "+fmt(matches.length)+" results" :
      (loading?"":"No matches. Try fewer filters or select a different collection."));
    results.append(...shown.map(g=>artCard(h,g)));
    if (pages<2) return;
    const go = p => {
      state.page = p; paint();
      count.focus({preventScroll:true}); count.scrollIntoView({block:"start"});
    };
    const button = (p,text) => h("button",{type:"button",class:"btn small",text,disabled:p<1||p>pages,onclick:()=>go(p)});
    const page = h("input",{type:"number",min:1,max:pages,value:state.page,"aria-label":"Page number"});
    const form = h("form",null,page," of "+fmt(pages),h("button",{class:"btn small",type:"submit",text:"Go"}));
    form.onsubmit = e=>{e.preventDefault(); if (Number.isInteger(page.valueAsNumber) && page.checkValidity()) go(page.valueAsNumber);};
    pager.append(button(state.page-1,"Previous"),form,button(state.page+1,"Next"));
  }
  async function loadScope() {
    const request = ++serial;
    const [, ,files] = scopes.find(([key])=>key===state.scope);
    const includeLocal = ["local","browse"].includes(state.scope);
    rows = includeLocal ? local : [];
    loading = true; problem = false; ordered = null;
    paint();
    for (const node of fields.values()) node.disabled = true;
    try {
      const groups = await Promise.all(files.map(load));
      if (request !== serial || !root.isConnected) return;
      rows = rows.concat(...groups);
    } catch {
      if (request !== serial || !root.isConnected) return;
      rows = local; problem = true; state.filters = {}; state.page = 1;
    }
    loading = false; ordered = null;
    for (const [key,,values] of fieldDefs) {
      const node = fields.get(key), set = new Set();
      for (const g of rows) for (const v of values(g)) if (v) set.add(v);
      node.replaceChildren(option("","All"),...[...set].sort(compare).map(v=>option(v,key==="language"?langs[v]||v:v)));
      node.value = state.filters[key] || "";
      node.disabled = !set.size;
      node.parentElement.hidden = !set.size;
    }
    suggest(); paint();
  }
  scope.onchange = () => {state.scope = scope.value; state.filters = {}; state.page = 1; loadScope();};
  sort.onchange = () => {state.sort = sort.value; state.page = 1; paint();};
  more.ontoggle = () => {state.more = more.open;};
  search.oninput = () => {
    state.query = search.value; state.page = 1; clearTimeout(timer);
    timer = setTimeout(()=>{if(root.isConnected){suggest();paint();}},130);
  };
  loadScope();
}

const labels = {title:"Title",listing_title:"Listing title",source:"Source",language:"Locale",character_class:"Class",
  specialization:"Specialization",content_type:"Topic",author:"Author",listing_author:"Listing author",version_mentions:"Version mentions",
  author_tested_content:"Author-tested content",published:"Published",updated:"Updated",listing_date:"Listing date",
  byline_date:"Byline date",level_ranges:"Level ranges",point_splits:"51-point splits",title_evidence:"Title source",
  availability:"Status",index_label:"Index label",former_title_or_heading:"Earlier heading",category:"Collection",
  url_label:"URL label",check_content_type:"Original topic",check_method:"Evidence",check_outcome:"Result",check_details:"Observed",
  record_id:"Game ID",url_kind:"Record type",body_evidence:"Page check",previous_category:"Earlier collection"};
const addresses = {url:"Source URL",view_url:"Destination",related_url:"Related page",english_url:"English path",
  label_source_url:"Label source",parent_list_url:"Parent list",sitemap_url:"Sitemap"};
function disclosure(h, title, render) {
  const d = h("details",{class:"libAppendix"},h("summary",{text:title}));
  d.ontoggle = async () => {
    if (!d.open || d.childElementCount>1) return;
    const message = h("p",{role:"status",text:"Opening records…"});
    d.append(message);
    try { message.replaceWith(await render()); }
    catch { message.replaceWith(h("button",{class:"btn",type:"button",text:"Retry loading records",
      onclick:e=>{e.currentTarget.remove(); d.ontoggle();}})); }
  };
  return d;
}
function recordList(h, data, item) {
  const list = h("ul",{class:"libRecords"});
  let pos = 0;
  const step = () => {
    for (const row of data.slice(pos,pos+50)) list.append(h("li",null,item(row)));
    pos += 50; next.hidden = pos>=data.length;
  };
  const next = h("button",{class:"btn",type:"button",text:"Show more",onclick:step});
  step();
  return h("div",null,list,next);
}
export function recordFields(g,h) {
  const pairs = [];
  for (const [key,label] of Object.entries(labels)) {
    if (g[key] && !(key==="previous_category" && g[key]===g.category)) pairs.push([label,g[key]]);
  }
  for (const [key,label] of Object.entries(addresses)) if (g[key]) pairs.push([label,external(h,g[key])]);
  for (const alias of g.aliases || []) pairs.push(["Alternate address",external(h,alias)]);
  return h("dl",{class:"libFacts"},pairs.map(([text,value])=>[h("dt",{text}),h("dd",null,value)]));
}
export async function readReference(main,parts,{h,frame,live}) {
  const [file,id] = parts;
  const back = () => h("a",{class:"btn",href:home,text:"Back to guides"});
  if (parts.length!==2 || ![...packs,...atlas].includes(file) || !/^[a-f0-9]{12}$/.test(id)) {
    main.append(frame("Unknown guide",null,back())); return;
  }
  const progress = h("p",{role:"status",text:"Opening the reference…"});
  main.append(progress);
  const [group,manifest] = await Promise.all([load(file),load("manifest")]);
  if (!live()) return;
  progress.remove();
  const found = group.find(g=>g.id===id);
  if (!found) {main.append(frame("Reference unavailable",null,back()));return;}
  const g = atlas.includes(file) ? {...found,sitemap_url:manifest.sitemaps[found.content_type]} : found;
  const details = async () => (await load("details-"+id[0]))[id];
  const related = classes.includes(g.character_class) ? "class/"+g.character_class.toLowerCase() : null;
  const matches = walks.filter(w=>(w.category==="Classes" && related && w.course===related &&
    (!g.specialization || specValues(g).some(s=>w.title.startsWith(s)))) ||
    ["Dungeons","Raids","Professions"].includes(w.category) && fold(name(g)).includes(fold(w.title.replace(" 1–300",""))));
  const appendix = [];
  if (g.game_count) appendix.push(disclosure(h,"Game records ("+fmt(g.game_count)+")",async ()=>
    recordList(h,(await details()).games,([type,key,label,url])=>{
      const text = join([label,type+" "+key]); return url?external(h,url,text):text;
    })));
  if (g.fact_count) appendix.push(disclosure(h,"Values by source row ("+fmt(g.fact_count)+")",async ()=>
    recordList(h,(await details()).facts,([row,cells,other])=>join(["Row "+row,cells,other]))));
  if (g.matches?.length) appendix.push(disclosure(h,"Possible name matches ("+g.matches.length+")",()=>
    recordList(h,g.matches,([label,type,id,url])=>external(h,url,join([label,type+" "+id])))));
  if (g.comparisons?.length) appendix.push(disclosure(h,"Talent tree comparisons",()=>
    recordList(h,g.comparisons,([tree,n,version,comparison,at])=>join([tree,String(n)+" displayed",version,comparison,at]))));
  const source = external(h,g.view_url || g.url,g.availability?.includes("410")?"Archived address":"Open on "+g.source);
  source.className="btn";
  const jump = links(g).map(([topic,fragment])=>h("li",null,external(h,g.url+"#"+fragment,
    join([topic,fragment.replace(/[-_]+/g," ")]))));
  const isBook=file==="guides";
  const reader=h("div",{class:"bkWrap"});
  const evidence=h("h2",{tabindex:-1,text:isBook?"Publisher reference":"Reference details"});
  main.append(h("div",{class:"libReader"},frame(name(g),null,
    h("nav",{class:"btn-row","aria-label":"Guide navigation"},back(),isBook?h("button",{class:"btn",type:"button",text:"View sources",onclick:()=>{evidence.focus({preventScroll:true});evidence.scrollIntoView({block:"start"});}}):source,
      related?h("a",{href:home+"/"+related,text:g.character_class+" course"}):null),
    isBook?reader:null,
    isBook?evidence:null,
    h("header",{class:"libIntro"+(related?" guideArt359":""),"data-course":related},
      h("strong",{text:join([g.source,isBook?"Original listing":kind(g),g.specialization,langs[g.language] || g.language])}),
      h("p",{text:g.availability || (g.title_evidence==="Index only" ? "Index entry. Check the original page for details." :
        isBook?"Several publishers and language editions can cover the same Olympus route. Original publication and testing details appear below.":"Open the publisher’s page for the full text. Check the edition and patch against your client.")}),isBook?source:null),
    matches.length?h("section",null,h("h2",{text:"Related Olympus walkthroughs"}),
      h("div",{class:"libDirectory"},matches.map(w=>h("a",{href:home+"/read/"+w.slug,text:w.title})))):null,
    jump.length?h("section",null,h("h2",{text:"Go to a section on "+g.source}),h("ul",{class:"libJumps"},jump)):null,
    isBook?null:evidence,recordFields(g,h),
    h("p",{class:"small muted",text:"A version mention does not establish the author’s test build. Use Olympus channels for guild raid assignments and loot rules."}),
    appendix.length?h("p",{class:"small",text:"Use the source to check the context of values and name matches before choosing gear or a build."}):null,
    appendix,back())));
  if (!isBook) return;
  const read = async () => {
    reader.replaceChildren(h("p",{role:"status",text:"Opening the Olympus handbook…"}));
    try {
      const [module,detail,world]=await Promise.all([import("./university/handbook360.js"),
        (g.game_count || g.fact_count)?details():null,load("world360")]);
      if(!live() || !reader.isConnected)return;
      reader.replaceChildren(module.renderBook(g,detail,world,h,external));
    } catch {
      if(live() && reader.isConnected)reader.replaceChildren(h("p",{role:"status",text:"The Olympus handbook could not load. The reference is still available."}),
        h("button",{class:"btn",type:"button",text:"Retry handbook",onclick:read}));
    }
  };
  await read();
}
