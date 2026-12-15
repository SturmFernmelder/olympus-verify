// Run with Node 24 from worker/. The real app.js hash router and generated
// volumes run inside a loopback-only page with a synthetic member and isolated
// browser profile. No cookies, extensions or existing sessions are used.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {browserRun, readBrowserScenario} from './raid_browser_process.mjs';

async function scenario() {
  const width = innerWidth;
  const route = location.pathname.slice(0, location.pathname.lastIndexOf('/'));
  const post = (kind,value) => fetch(route+'/'+kind,{method:'POST',body:JSON.stringify(value)});
  const checks = [], errors = [];
  const base = '#/guides/', holy = 'class/paladin/holy';
  const all = selector => [...document.querySelectorAll('main '+selector)].filter(n=>n.getClientRects().length);
  const one = selector => all(selector)[0];
  const text = node => node?.textContent.trim();
  // Check every original guide character independently of the readable
  // substitutions. A displayed label never replaces the stored source.
  function sourceText(node) {
    if(node.hasAttribute("data-original"))return node.dataset.original;
    if(!node.childElementCount)return node.textContent;
    return Array.from(node.childNodes,n=>n.nodeType===3?n.data:sourceText(n)).join("");
  }
  const shelf = () => one('.volBar input[type=search][aria-label="Search Forever guides"]');
  const cards = () => all('.volCard a');
  const chapters = () => [...document.querySelectorAll('main .volBook .volChapter')];
  const visible = () => chapters().filter(c=>!c.hidden&&c.getClientRects().length);
  const written = () => visible().filter(c=>!c.querySelector('[data-chapter]'));
  const inside = () => one('.volBook input[aria-label="Search within this guide"]');
  const jump = () => one('.volMenu select[aria-label="Jump to section"]');
  const tooltip = () => [...document.querySelectorAll('[role=tooltip]')].find(n=>n.getClientRects().length);
  const tick = () => new Promise(resolve=>requestAnimationFrame(resolve));
  async function checkLanding(label){
    // A focused heading can still be thousands of pixels off screen after
    // the browser expands a long table just above the destination.
    await document.fonts.ready;
    for(let frame=0;frame<6;frame++)await tick();
    const rect=document.activeElement.getBoundingClientRect();
    const bottom=one('.volMenu').getBoundingClientRect().bottom;
    check(label+' ('+Math.round(rect.top)+'px, toolbar ends '+Math.round(bottom)+'px)',
      rect.top>=bottom-1&&rect.bottom<=innerHeight+1);
  }
  const progress = name => post('progress',{count:checks.length,name});
  function check(name,pass) {
    if (!pass) throw Error(name+' at '+location.hash+' ('+width+'px)');
    checks.push(name);
  }
  async function until(test,label,timeout=10000) {
    const start = performance.now();
    while (!test()) {
      if (errors.length) throw Error(errors.join(', '));
      if (performance.now()-start>timeout) throw Error(label+' at '+location.hash+'\n'+document.querySelector('main')?.innerText.slice(0,380));
      await tick();
    }
  }
  async function read(name) {
    const response = await fetch('/static/university/volumes/'+name+'.json');
    if(!response.ok) throw Error(name+' fixture returned '+response.status);
    return response.json();
  }
  function layout(label) {
    const clipped = all(':is(.volTabs button,.volBar input,.volCard a,.volPicture,.volBook h2,.volChapter h3,.volMenu input,.volMenu select,.volMenu button,.volPage p,h1)').filter(n=>{
      const box=n.getBoundingClientRect();
      return box.left < -1 || box.right > width+1 || (n.clientWidth && !n.matches('input,select') && n.scrollWidth>n.clientWidth+2);
    });
    if(clipped.length) throw Error(label+' overflow at '+width+'px: '+clipped.slice(0,3).map(n=>text(n).slice(0,80)).join(', '));
    if(document.documentElement.scrollWidth>width+1) throw Error(label+' spills outside '+width+'px at '+location.hash);
  }
  function type(n,value) {
    n.focus();
    n.value=value;
    n.dispatchEvent(new InputEvent('input',{bubbles:true}));
    if(document.activeElement!==n||n.value!==value)throw Error('Search lost focus or text at '+location.hash);
  }
  function change(n,value) {
    n.value=value;
    n.dispatchEvent(new Event('change',{bubbles:true}));
  }
  function button(selector,label) {
    const b=all(selector+' button').find(n=>text(n)===label);
    if(!b || b.disabled) throw Error('Missing active '+label+' control at '+location.hash);
    return b;
  }
  const unique = href=>cards().length===1 && cards()[0].hash===href;
  const sameLinks = entries=>{
    const actual=cards().map(a=>a.hash).sort();
    return actual.length===entries.length && entries.map(t=>base+t.slug).sort().every((href,i)=>href===actual[i]);
  };
  function singleLibrary() {
    check('Only Olympus guide navigation at '+location.hash,
      !all(':is(.libResults,.libFacts,.bkBook,[data-library],a[href^="#/guides/source/"],a[href="#/guides/library"],a[href="#/guides/read/sources"])').length);
  }
  addEventListener('error',e=>errors.push(e.message));
  addEventListener('unhandledrejection',e=>errors.push(String(e.reason)));
  await post('ready',{width:Number(route.split('/')[2])});
  try {
    await until(()=>shelf()&&cards().length,'guide shelf',15000);
    await document.fonts.ready;
    const catalog=await read('catalog');
    const topics=new Map(catalog.map(t=>[t.slug,t]));
    const readable = (slug,hash=base+slug)=>location.hash===hash && text(one('h1'))===topics.get(slug).title && jump() && inside();
    const ready = (slug,hash)=>readable(slug,hash)&&document.querySelector('main .volChapter .volTerm');
    const control = async action=>{
      const r=await fetch(route+'/'+action,{signal:AbortSignal.timeout(10000)});
      if(!r.ok)throw Error('Fixture '+action+' returned '+r.status);
      return r.json();
    };
    check('Catalog contains all 88 unique routes, including Holy Paladin',topics.size===catalog.length&&topics.size===88&&topics.has(holy));
    check('All topics are linked exactly once',sameLinks(catalog));
    check('Guide count includes nested specializations',text(one('.volTop [role=status]'))===catalog.length+' guides');
    if(width>800){
      const mage=one('.volCard[data-course="class/mage"] .uni-icon');
      mage.scrollIntoView({block:'center'});
      await until(()=>mage.complete&&mage.naturalWidth>0,'Mage card icon retry');
      const requests=await control('counts');
      check('Reader, rules, guide code and stylesheet recover from two failures each',
        ['guide-reader369.js','validate.js','university.js','university.css'].every(key=>requests[key]===3));
      check('The class card displays the recovered Mage texture without a request burst',
        new URL(mage.src).pathname==='/static/wow/class-mage.png'&&requests.mage>=2&&requests.mage<=3);
      scrollTo(0,0);
    }

    // Hit Fire first, while its atlas is still cold. Hold the successful
    // response until the reader has narrowed both the chapter and its table.
    const fire='class/mage/fire';
    location.hash=base+fire;
    await until(()=>readable(fire)&&visible().length,'Readable Fire Mage during details outage');
    check('Fire Mage loads readable text before its game data',!ready(fire));
    type(inside(),'Fireball');
    const grid=one('.bkGrid table[aria-label="Find a spell rank, cost or prerequisite"]')?.closest('.bkGrid');
    const refine=grid?.querySelector('.bkNav input');
    check('Spell data remains filterable during an outage',refine);
    type(refine,'Fireball #10151');
    const selected=()=>grid.querySelectorAll('tbody tr:not([hidden])');
    check('Only the last Fireball rank matches',selected().length===1&&text(selected()[0]).includes('10151'));
    await control('resume-fire');
    const rank=()=>grid.querySelector('tbody tr:not([hidden]) .volTerm[data-record="10151"]');
    await until(()=>ready(fire)&&rank()&&!one('.volRetry'),'Automatic Fire Mage recovery');
    check('Recovery preserves both searches, the filtered row and keyboard focus',
      inside().value==='Fireball'&&refine.value==='Fireball #10151'&&selected().length===1&&document.activeElement===refine);
    const term=rank();
    term.scrollIntoView({block:'center'});
    term.focus();
    await until(()=>getComputedStyle(term,'::before').backgroundImage.includes('/guide-icons366/7.webp'),'Inline sprite retry');
    await until(()=>tooltip()?.querySelector('.volTipTop[data-record="10151"] .volGameIcon img')?.naturalWidth>0,'Recovered Fireball tooltip');
    const restored=await control('counts');
    check('Two detail failures recover in one request and many terms share a bounded sprite retry',
      restored['class-mage-fire']===3&&restored.sprite>=3&&restored.sprite<=5);
    term.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));

    check('A filtered guide omits unrelated illustration strips',!one('.volPicture'));
    button('.volFind','Clear').click();
    type(refine,'');
    const featured=one('.volPicture');
    featured.scrollIntoView({block:'center'});featured.focus();
    await until(()=>tooltip()?.querySelector('.volTipTop .volGameIcon img')?.naturalWidth>0,'Illustrated reference card');
    check('An illustrated reference opens the corresponding item or spell on focus',
      tooltip().querySelector('.volTipTop').dataset.record===featured.dataset.record);
    featured.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    check('Escape dismisses the illustrated reference',!tooltip());
    location.hash=base+'class/mage/frost';
    await until(()=>ready('class/mage/frost'),'Bad gateway and malformed JSON recover automatically');
    check('Transient gateway and invalid payload are both retried',(await control('counts'))['class-mage-frost']===3);

    // Deliver a late successful response while a different route is
    // explicitly denied. Neither a stale bind nor reconnect may overwrite it.
    location.hash=base+'dungeon/wailing-caverns';
    await until(()=>readable('dungeon/wailing-caverns'),'Readable guide before navigating away');
    const previous=one('.volBook');
    await control('in-flight');
    for(const [slug,status] of [['dungeon/the-deadmines',403],['dungeon/the-stockade',401]]){
      location.hash=base+slug;
      await until(()=>readable(slug)&&one('.volRetry'),'Readable guide after '+status);
      await control('resume-late');
      for(let i=0;i<4;i++)dispatchEvent(new Event('online'));
      await new Promise(resolve=>setTimeout(resolve,1100));
      const attempts=await control('counts');
      check(status+' stays terminal without a manual bypass or reconnect loop',
        readable(slug)&&!ready(slug)&&!one('.volRetry button:enabled')&&attempts[slug.replaceAll('/','-')]===1);
      check('No late update of either guide after navigation to '+slug,
        !previous.isConnected&&!previous.querySelector('.volTerm')&&!tooltip()&&attempts['dungeon-wailing-caverns']===2);
    }
    await progress('Automatic recovery, sprite retries, filter state, navigation and denied access');
    location.hash='#/guides';
    await until(()=>shelf()&&cards().length===topics.size,'Return to the full guide shelf');
    const specLink=cards().find(a=>a.hash===base+holy);
    specLink.scrollIntoView({block:'center'});
    const rect=specLink.getBoundingClientRect();
    check('The specialization is reachable above its class card',document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)?.closest('a')===specLink);
    scrollTo(0,0);
    singleLibrary();
    layout('All guides');
    for(const [kind,label] of Object.entries({class:'Classes',race:'Races',profession:'Professions',dungeon:'Dungeons',raid:'Raids'})) {
      const tab=button('.volTabs',label);
      tab.focus();
      check(label+' keyboard tab',document.activeElement===tab);
      tab.click();
      const entries=catalog.filter(t=>t.kind===kind);
      check(label+' shows exactly its own guides',entries.length && tab.getAttribute('aria-pressed')==='true' && sameLinks(entries));
      if(kind==='dungeon'||kind==='raid') {
        check(label+' has local illustrated cards',all('.volCard img.guideBackdrop359').length===entries.length);
      }
      layout(label);
    }
    const sort=one('select[aria-label="Sort guides"]');
    change(sort,'asc');
    const ascending=cards().map(a=>a.hash);
    change(sort,'desc');
    check('Reverse shelf order',ascending.length>1&&ascending.reverse().every((hash,i)=>cards()[i].hash===hash));
    button('.volBar','Clear').click();
    check('Reset restores categories, order and search focus',sameLinks(catalog)&&sort.value==='match'&&document.activeElement===shelf());
    type(shelf(),'no-such-guide-zzzxq');
    check('Empty search result hides cards',!cards().length);
    type(shelf(),'Bandalar');
    check('Boss lookup finds the parent raid',cards().some(a=>a.hash===base+'raid/hyjal-summit'));
    for(const term of ['Holy Paladin','hpal']) {
      type(shelf(),term);
      check(term+' has one canonical link',unique(base+holy));
    }
    cards()[0].click();
    await until(()=>ready(holy),'Holy Paladin reader');
    layout('Holy Paladin');
    singleLibrary();
    await progress('Guide shelf, sort, categories and aliases');
    const book=await read(holy.replaceAll('/','-'));
    const groups=[...new Set(book.sections.map(s=>s.group))];
    const pick=jump();
    const options=[...pick.options].filter(o=>!o.disabled);
    check('Every section group has a jump target',book.slug===holy&&groups.length>1&&groups.every(g=>options.some(o=>o.text.includes(g))));
    change(pick,'Combat');
    check('First jump focuses Combat',text(document.activeElement)==='Combat');
    await checkLanding('First jump settles below the sticky toolbar');
    const target=options.at(-1);
    change(pick,target.value);
    check('Section jump moves focus to its heading',document.activeElement.matches('h2')&&target.text.includes(text(document.activeElement)));
    await checkLanding('End of guide jump stays in the viewport');
    button('.volMenu','Back to top').click();
    check('Back to top returns focus to the title',document.activeElement===one('h1'));
    check('All chapters remain visible after jumping',written().length===book.sections.length);
    for(const [scope,action] of [['p','focus'],['tbody','hover'],['tbody','touch']]){
      const term=all('.volPage '+scope+' .volTerm').find(n=>text(n)==='Flash of Light');
      check('Flash of Light has an interactive reference in '+scope,term&&term.tabIndex>=0);
      term.scrollIntoView({block:'center'});
      await tick();
      const tap=()=>{
        term.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'touch'}));
        term.click();
      };
      if(action==='touch')tap();
      else if(action==='focus')term.focus();
      else term.dispatchEvent(new PointerEvent('pointerover',{bubbles:true,pointerType:'mouse'}));
      await until(()=>tooltip()&&text(tooltip()).includes('Flash of Light'),'Flash of Light '+action+' tooltip');
      check(action+' reference is described by its spell details',term.getAttribute('aria-describedby')===tooltip().id&&tooltip().querySelector('p'));
      const box=tooltip().getBoundingClientRect();
      check(action+' tooltip fits the viewport',box.left>=-1&&box.right<=width+1&&box.top>=-1&&box.bottom<=innerHeight+1);
      if(action==='touch')tap();
      else document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
      await until(()=>!tooltip(),'dismiss '+action+' tooltip');
      check('Dismiss '+action+' details and preserve keyboard focus',!term.hasAttribute('aria-describedby')&&(action!=='focus'||document.activeElement===term));
    }
    // Only the test reads the atlas inventory. The site already has the
    // slot in the guide, so opening a tooltip needs just its own image.
    const iconRoot='/static/wow/guide-icons366/';
    const inventory=await fetch(iconRoot+'index.json');
    if(!inventory.ok)throw Error('Guide icon inventory returned '+inventory.status);
    const {icons,side,tile}=await inventory.json();
    const terms=all('.volPage .volTerm');
    for(const [name,record,icon] of [
      ['Flash of Light',19750,135907],['Hide of the Wild',18510,133753],
      ['In Dreams',5944,132049],['Holy Shock',1311606,135972]
    ]){
      const term=terms.find(n=>text(n)===name);
      check(name+' is interactive',term&&term.tabIndex===0);
      term.scrollIntoView({block:'center'});
      await tick();
      term.dispatchEvent(new PointerEvent('pointerover',{bubbles:true,pointerType:'mouse'}));
      await until(()=>tooltip()&&text(tooltip()).includes(name),name+' hover');
      const heading=[...tooltip().querySelectorAll('.volTipTop')].find(h=>
        text(h.querySelector('strong'))===name&&h.dataset.record===String(record));
      const inline=getComputedStyle(term,'::before');
      check(name+' has a visible inline client icon and no visible database suffix',
        inline.backgroundImage.includes(iconRoot+Math.floor(icons[icon]/256)+'.webp')&&
        parseFloat(inline.width)>12&&inline.backgroundSize==='1600% 1600%'&&
        !tooltip().innerText.includes('#'+record));
      const frame=heading?.querySelector('.volGameIcon'), img=frame?.querySelector('img');
      const slot=icons[icon], file=Math.floor(slot/(side*side));
      check(name+' #'+record+' uses its client texture '+icon,
        img&&Number.isSafeInteger(slot)&&slot>=0&&new URL(img.src).origin===location.origin&&new URL(img.src).pathname===iconRoot+file+'.webp');
      await img.decode();
      const image=img.getBoundingClientRect(), bounds=frame.getBoundingClientRect(), box=tooltip().getBoundingClientRect();
      const style=getComputedStyle(frame), w=frame.clientWidth, h=frame.clientHeight;
      const col=slot%side, row=Math.floor(slot/side)%side;
      // An unscaled or displaced sheet can show part of a neighbouring icon
      // even when the file and FileDataID are correct. Check rendered pixels.
      check(name+' decodes a full sheet and displays exactly the selected tile',
        img.naturalWidth===side*tile&&img.naturalHeight===side*tile&&w>0&&h===w&&
        style.overflowX==='hidden'&&style.overflowY==='hidden'&&
        Math.abs(image.width-w*side)<1&&Math.abs(image.height-h*side)<1&&
        Math.abs(image.left+col*w-bounds.left-frame.clientLeft)<1&&
        Math.abs(image.top+row*h-bounds.top-frame.clientTop)<1);
      check(name+' icon stays inside the visible tooltip',
        bounds.left>=Math.max(0,box.left)-1&&bounds.top>=Math.max(0,box.top)-1&&
        bounds.right<=Math.min(width,box.right)+1&&bounds.bottom<=Math.min(innerHeight,box.bottom)+1);
      if(record===18510){
        const content=tooltip().innerText;
        const toggle=one('.volIds input');
        check('Secondary source IDs are opt-in',!/\bID \d+|#\d+/.test(content));
        toggle.click();
        term.dispatchEvent(new PointerEvent('pointerover',{bubbles:true,pointerType:'mouse'}));
        check('Inspection view shows the original item and crafting spell IDs',
          tooltip().innerText.includes('#18510')&&tooltip().innerText.includes('#22927'));
        toggle.click();
        term.dispatchEvent(new PointerEvent('pointerover',{bubbles:true,pointerType:'mouse'}));
        check('Hide of the Wild has quality, slot, base stats and green equip effects',
          heading.dataset.quality==='4'&&content.includes('Back')&&content.includes('+8 Stamina')&&
          content.includes('48 Armor')&&tooltip().querySelector('.volEffect'));
      }
      term.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
      await until(()=>!tooltip(),'dismiss '+name);
    }
    type(inside(),'nomatchingchapterzzzxq');
    check('No match hides every chapter',!visible().length&&chapters().every(c=>c.hidden));
    button('.volFind','Clear').click();
    check('Clear restores the continuous guide',written().length===book.sections.length&&jump()&&document.activeElement===inside());
    // Draw distinctive phrases and cells from the generated volume. A hit
    // must reveal its actual paragraph or row, not merely its menu label.
    const norm=s=>String(s).normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f'’]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
    const hay=book.sections.map(s=>norm([s.title,s.group,...s.steps,...(s.rows||[]).flat()].join(' ')));
    const uniqueSection=q=>hay.filter(h=>norm(q).split(' ').every(w=>h.includes(w))).length===1;
    const later=book.sections.filter(s=>s.group!==book.sections[0].group).reverse();
    const snippet=later.flatMap(s=>s.steps).map(p=>p.match(/\b[A-Za-z]+(?: [A-Za-z]+){5}\b/)?.[0]).find(q=>q&&q.length<=90&&uniqueSection(q));
    check('A later section has a distinctive instruction',!!snippet);
    type(inside(),snippet);
    check('Search isolates the matching instruction in another group',visible().length===1&&all('.volPage p').some(p=>text(p).includes(snippet)));
    inside().dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
    check('Enter focuses the matching chapter heading',document.activeElement===visible()[0].querySelector('h3'));
    let hit;
    for (const s of later) {
      if(!s.rows||s.rows.length<=12)continue;
      for(const r of s.rows.slice(12).reverse()) {
        const q=r.join(' ').match(/#\d{4,}/)?.[0];
        if(q&&uniqueSection(q)&&s.rows.filter(row=>row.join(' ').includes(q)).length===1){hit={s,r,q};break;}
      }
      if(hit)break;
    }
    check('A row after the first twelve has a unique game ID',hit);
    button('.volFind','Clear').click();
    const match=()=>visible().find(c=>text(c.querySelector('h3'))===hit.s.title&&c.textContent.includes(hit.q));
    const rows=()=>[...match().querySelectorAll('tbody tr')].filter(r=>r.getClientRects().length);
    check('Late table row is readable before filtering',match()&&rows().length===hit.s.rows.length);
    const ids=one('.volIds input');
    check('IDs are opt in and searchable',ids&&!ids.checked&&!match().innerText.includes(hit.q));
    ids.click();
    check('Native browser find reaches the late table row',window.find(hit.q,false,false,true)&&match().querySelector('tbody').contains(getSelection().anchorNode));
    getSelection().removeAllRanges();
    ids.click();
    type(inside(),hit.q);
    check('Guide search reveals the late table row',match()&&rows().some(tr=>tr.textContent.includes(hit.q)));
    layout('Filtered grid');
    button('.volFind','Clear').click();
    const tableFilter=match().querySelector('.bkNav input');
    check('Clearing restores the entire table',rows().length===hit.s.rows.length&&!tableFilter.value);
    type(tableFilter,hit.q);
    check('Local filter leaves just the requested row',rows().length===1&&text(rows()[0]).includes(hit.q));
    type(tableFilter,'');
    check('Clearing the local filter restores all rows',rows().length===hit.s.rows.length);
    await progress('Continuous reader, reference tooltips, native find and chapter and table searches');
    for (const [old,destination] of [['library',''],['read/holy-paladin',holy],['read/sources',''],['source/guides/0eaac87cc350',holy]]) {
      location.hash=base+old;
      await until(()=>destination?ready(destination):location.hash==='#/guides'&&shelf(),old+' redirect');
      singleLibrary();
      check('Canonical route from '+old,location.hash===(destination?base+destination:'#/guides'));
    }
    for(const [slug,term,expected] of [
      ['profession/blacksmithing','Bronze Warhammer','Bronze Warhammer × 4'],
      ['raid/hyjal-summit','Soul Vigor','30%'],
      ['raid/hyjal-summit','#1250316','20.7 s'],
      ['profession/tailoring','#22815','#22813'],
      ['class/rogue/assassination','Dirty Deeds','Subtlety']
    ]) {
      location.hash=base+slug;
      await until(()=>ready(slug),slug+' walkthrough');
      type(inside(),term);
      const found=visible().some(c=>{
        // content-visibility can omit an offscreen chapter from innerText.
        // Exclude filtered rows explicitly while reading its unmodified text.
        const body=[...c.querySelectorAll('h3,p,tbody tr:not([hidden])')].map(text).join(' ');
        return body.includes(term)&&body.includes(expected);
      });
      check('Find merged '+slug+' evidence for '+term,found);
      layout(slug+' search result');
    }
    const warrior=base+'class/warrior';
    for(const [suffix,label] of [['101/warrior-101-macros','Essential macros'],['301','301 Advanced']]) {
      location.hash=warrior+'/'+suffix;
      await until(()=>text(one('h1'))===label&&one('.uni-head [role=status]'),suffix+' unavailable practice');
      check(suffix+' keeps the requested subject and offers the parent guide',!chapters().length&&one('.uni-head a')?.hash===warrior);
    }
    const lesson=warrior+'/101/warrior-101-race';
    location.hash=lesson;
    const practice=()=>one('.volPage [data-chapter="warrior-101-race"]')?.closest('.volChapter');
    await until(()=>ready('class/warrior',lesson)&&practice()?.contains(document.activeElement),'available practice bookmark focus');
    await checkLanding('Deep-linked exercise stays in view');
    check('Bookmark focuses the requested exercise among all chapters',!practice().hidden&&visible().length>1);
    for (const term of ['Brass-fitted chain','Brass–fitted chain']) {
      type(inside(),term);
      check('Heading and cell terms reveal the matching quest for '+term,
        all('.volPage tbody tr').some(r=>r.textContent.includes('#84211')&&r.textContent.includes('Brass-fitted')));
    }
    location.hash='#/guides/exams';
    const exam='.uni-exam-group a[href^="#/guides/exam/"]';
    await until(()=>one(exam),'mastery exam directory');
    one(exam).click();
    await until(()=>one('form.uni-exam input[type=radio]'),'open a legacy exam');
    one('form.uni-exam input[type=radio]').click();
    one('form.uni-exam button[type=submit]').click();
    check('An existing exam still grades answers locally',one('.uni-result h2')&&one('form.uni-exam button[type=submit]').disabled);
    // Compare every generated chapter and table with the DOM before a user
    // has to click or search. Practice exercises are separate from the volume.
    const visited=new Set();
    let chaptersSeen=0,rowsSeen=0;
    for(const t of catalog) {
      location.hash=base+t.slug;
      if(t.slug==='dungeon/ragefire-chasm'){
        await until(()=>readable(t.slug)&&one('.volRetry button:enabled'),'Manual option after bounded outage',20000);
        check('Five failed requests leave manual recovery, usable text and no partial terms',
          (await control('counts'))['dungeon-ragefire-chasm']===5&&visible().length>0&&!ready(t.slug));
        type(inside(),'fire');
        one('.volRetry button:enabled').click();
        await until(()=>ready(t.slug)&&!one('.volRetry'),'Retry details in place');
        check('One manual request restores details and preserves search',
          inside().value==='fire'&&(await control('counts'))['dungeon-ragefire-chasm']===6);
        button('.volFind','Clear').click();
      }
      await until(()=>ready(t.slug),t.title+' reader');
      if(!document.title.startsWith(t.title))throw Error('Tab title does not identify '+t.slug+': '+document.title);
      if(t.slug==='dungeon/blackrock-spire') {
        const {guideArt359}=await import('/static/raid-art357.js');
        const image=one('.uni-head .guideBackdrop359');
        image.scrollIntoView({block:'center'});
        await until(()=>image.complete&&image.naturalWidth>0,'Combined Spire artwork');
        const backdrop=new URL(image.src).pathname;
        check('Combined Spire guide retains a wing illustration',backdrop===guideArt359('Upper Blackrock Spire').backdrop&&backdrop!==guideArt359('').backdrop);
      }
      const source=await read(t.slug.replaceAll('/','-'));
      if(!document.querySelector('.volChapter .volTerm'))throw Error('No interactive references in '+t.slug);
      const firstPicture=one('.volPicture');
      if(!firstPicture)throw Error('No in-context illustrations in '+t.slug);
      await until(()=>getComputedStyle(firstPicture,'::before').backgroundImage.includes('/guide-icons366/'),'Decoded illustration for '+t.slug);
      await until(()=>getComputedStyle(one('.volBanner')).backgroundImage.includes('/static/wow/'),'Section scene for '+t.slug);
      if(t.slug==='class/mage/fire')check('Fire Mage uses its own tree art',getComputedStyle(one('.volBanner')).backgroundImage.includes('/bg-41.jpg'));
      if(all('.volPicture').some(n=>!n.dataset.record||!n.textContent.trim()||!n.style.getPropertyValue('--vol-art')))
        throw Error('Unresolved illustration at '+t.slug);
      if(t.slug==='class/warrior'){
        check('Trainer rows resolve empty spell names and set lists show individual pieces',
          document.querySelector('.volTerm[data-record="3127"]')?.innerText==='Parry'&&
          document.querySelector('.volTerm[data-record="280986"]')?.innerText.length>5);
      }
      if(t.slug==='profession/alchemy'){
        for(const id of [4597,4596,929,1244433]){
          const term=one('.volChapter .volTerm[data-record="'+id+'"]');
          term.scrollIntoView({block:'center'});
          await tick();
          term.focus();
          term.click();
          window.scrollBy(0,12);
          await tick();
          check('An Alchemy tap keeps the correct recipe or product through a small scroll '+id,
            tooltip()?.querySelector('.volTipTop')?.dataset.record===String(id));
          term.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
        }
      }
      const live=written();
      const expected=new Map(source.sections.map(s=>[s.group+' / '+s.title,s]));
      if(live.length!==source.sections.length)throw Error('Chapter count at '+t.slug+' ('+live.length+'/'+source.sections.length+')');
      for(const c of live){
        const key=text(c.closest('.volSection').querySelector('h2'))+' / '+text(c.querySelector('h3'));
        const section=expected.get(key);
        if(!section)throw Error('Unexpected chapter at '+t.slug+' / '+key);
        expected.delete(key);
        const steps=c.querySelectorAll('.volPage > p');
        if(steps.length!==section.steps.length||section.steps.some((p,i)=>p!==sourceText(steps[i])))throw Error('Changed text in '+key);
        const rows=c.querySelectorAll('tbody tr:not([hidden])');
        if(rows.length!==(section.rows?.length||0))throw Error('Missing rows in '+key);
        rows.forEach((row,i)=>{
          const values=section.rows[i];
          if(values.length!==row.cells.length||values.some((v,j)=>String(v)!==sourceText(row.cells[j])))throw Error('Changed row '+(i+1)+' in '+key);
        });
        rowsSeen+=rows.length;
      }
      chaptersSeen+=live.length;
      if(all('.volBook button').some(b=>/^(Next chapter|Previous|Next rows|Previous rows)$/.test(text(b))))throw Error('Unexpected pagination at '+t.slug);
      layout(t.slug);
      if(t.slug==='raid/hyjal-summit') {
        type(inside(),'#1250316');
        check('Hyjal spell lookup reaches the Bandalar timing row',all('.volPage tbody tr').some(r=>r.textContent.includes('#1250316')&&r.textContent.includes('20.7 s')));
        layout('Hyjal encounter timings');
      }
      visited.add(t.slug);
      if(visited.size%20===0) {
        check('Opened '+visited.size+' distinct routes',visited.size<=topics.size);
        await progress(checks.at(-1));
      }
    }
    check('Every generated volume opened at '+width+'px',visited.size===catalog.length);
    await tick();
    if(errors.length)throw Error(errors.join(', '));
    check('No uncaught errors or rejected promises',!errors.length);
    await post('result',{width,checks,volumes:visited.size,chaptersSeen,rowsSeen});
  }catch(error){
    await post('result',{error:String(error.stack||error)});
  }
}

const candidates = [process.env.OLYMPUS_CHROMIUM, process.env.CHROME_BIN,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
let executable;
for (const candidate of candidates) {
  try { await fs.access(candidate); executable = candidate; break; } catch {}
}
assert.ok(executable, 'Set OLYMPUS_CHROMIUM to an installed Chromium browser.');
const html = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<link rel="stylesheet" href="/static/app.css"><link rel="stylesheet" href="/static/wow-cursor.css">' +
  '<script type="application/json" id="boot">{"signedIn":true,"user":{"username":"Fixture","isAdmin":false},"settings":{},"meta":{}}</script>' +
  '<div id="app"></div><script src="/scenario.js"></script><script src="/static/app.js" defer></script></html>';
const mime = {json:'application/json',js:'text/javascript', css:'text/css', png:'image/png', jpg:'image/jpeg', webp:'image/webp', woff2:'font/woff2', svg:'image/svg+xml'};
let active;
const failures=new Map([
  ['class-paladin-holy',[503]],
  ['class-mage-fire',[503,503,'hold-fire']],
  ['class-mage-frost',[502,'bad-json']],
  ['sprite',[503,503]],
  ['dungeon-ragefire-chasm',Array(5).fill(503)],
  ['dungeon-wailing-caverns',[503,'hold-late']],
  ['dungeon-the-deadmines',[403]],
  ['dungeon-the-stockade',[401]]
]);
const desktopFailures=new Map([
  ['guide-reader369.js',[503,503]],['validate.js',[503,503]],
  ['university.js',[503,503]],['university.css',[503,503]],['mage',[503]]
]);
const server = http.createServer(async (req, res) => {
  const run = active, base = '/viewport/' + run?.width + '/' + run?.token;
  const reply = (status, body = '', type = 'text/plain') => {
    res.writeHead(status, {'Content-Type':type, 'Cache-Control':'no-store'});
    res.end(body);
  };
  if (req.method === 'POST' && run) {
    const kind = req.url.split('/').pop();
    if (req.url !== base + '/' + kind || !['ready','progress','result'].includes(kind)) return reply(404);
    let json = '';
    for await (const chunk of req) {
      json += chunk;
      if (json.length > 65536) return reply(413);
    }
    try { return reply(active === run && run.receive(run.token,kind,JSON.parse(json)) ? 204 : 409); }
    catch { return reply(400); }
  }
  if (req.method !== 'GET' || !run) return reply(404);
  res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; form-action 'none'; base-uri 'none'");
  if (req.url === base) return reply(200, '<!doctype html><iframe src="' + base + '/page#/guides" width="' + run.width + '" height="900" frameborder="0"></iframe>', 'text/html');
  if (req.url === base + '/page') return reply(200, html, 'text/html; charset=utf-8');
  if (req.url === '/scenario.js') return reply(200, '(' + scenario.toString() + ')();', 'text/javascript; charset=utf-8');
  if(req.url===base+'/in-flight')await run.started.promise;
  if(req.url===base+'/resume-fire')run.fire.resolve();
  if(req.url===base+'/resume-late')run.late.resolve();
  if(['in-flight','resume-fire','resume-late','counts'].some(action=>req.url===base+'/'+action)){
    return reply(200,JSON.stringify(run.counts),mime.json);
  }
  const file = req.url.split('?')[0];
  const key=file==='/static/wow/guide-icons366/7.webp'?'sprite':file==='/static/wow/class-mage.png'?'mage':
    file.match(/^\/static\/university\/tooltips\/([\w-]+)\.json$/)?.[1]||file.match(/^\/static\/university\/([\w.-]+)$/)?.[1];
  const faults=failures.get(key) || (run.width===1440&&desktopFailures.get(key));
  if(faults){
    const count=run.counts[key]||0;
    run.counts[key]=count+1;
    const fault=faults[count];
    if(typeof fault==='number')return reply(fault);
    if(fault==='bad-json')return reply(200,'[{',mime.json);
    if(fault==='hold-fire')await run.fire.promise;
    if(fault==='hold-late'){
      run.started.resolve();
      await run.late.promise;
    }
  }
  if (/^\/static\/(?:[\w-]+\/)*[\w.-]+\.(?:js|json|css|png|jpg|webp|woff2|svg)$/.test(file)) {
    try { return reply(200, await fs.readFile(new URL('../public' + file,import.meta.url)), mime[path.extname(file).slice(1)]); }
    catch { return reply(404); }
  }
  reply(404);
});

const profiles = await fs.mkdtemp(path.join(os.tmpdir(), 'olympus-volumes-'));
try {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  for (const width of [1440, 320]) {
    const run = active = browserRun(width,randomUUID());
    Object.assign(run,{counts:{},fire:Promise.withResolvers(),late:Promise.withResolvers(),started:Promise.withResolvers()});
    const browser = spawn(executable, ['--headless=new','--no-first-run','--disable-background-networking','--disable-extensions',
      '--disable-sync','--hide-scrollbars','--window-size=' + width + ',900','--user-data-dir=' + path.join(profiles,String(width)),
      'http://127.0.0.1:' + server.address().port + '/viewport/' + width + '/' + run.token],
    {stdio:['ignore','ignore','pipe'],windowsHide:true});
    // Wait for both the scene and a decoded illustration on every route,
    // alongside the real outage backoffs. Individual action limits still apply.
    const result = await readBrowserScenario(browser,run,{scenarioMs:300000});
    active = null;
    assert.equal(result.error,undefined,result.error);
    assert.equal(result.width,width);
    console.log(JSON.stringify({width,volumes:result.volumes,checks:result.checks.length,chapters:result.chaptersSeen,rows:result.rowsSeen}));
  }
} finally {
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
  await fs.rm(profiles,{recursive:true,force:true,maxRetries:6,retryDelay:150}).catch(() => {});
}
