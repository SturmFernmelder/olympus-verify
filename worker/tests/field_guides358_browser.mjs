// Exercise the real hash router, lazy guides and CSS with a synthetic signed-in
// member. Disposable, headless Chromium sees only this local fixture.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {browserRun, readBrowserScenario} from './raid_browser_process.mjs';
import {fieldCatalog358} from '../public/static/field-guides358.js';
import {fieldSources358} from '../public/static/field-sources358.js';

assert.equal(new Set(fieldCatalog358.map(g=>g.slug)).size, fieldCatalog358.length, 'Unique guide addresses');
for(const g of fieldCatalog358){
  assert.match(g.slug,/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  assert.notEqual(g.slug,'sources');
  assert.ok(g.summary && g.tags.length && g.sections.length && g.sources.length,g.title);
  for(const s of g.sections)assert.ok(s.title && s.steps.length && s.steps.every(x=>x.trim()),g.title);
}
for(const source of [...fieldSources358,...fieldCatalog358.flatMap(g=>g.sources)]){
  assert.ok(source.name && new URL(source.url).protocol==='https:',source.name);
}

async function scenario() {
  const width = innerWidth;
  const route = location.pathname.slice(0, location.pathname.lastIndexOf('/'));
  const post = (kind, value) => fetch(route + '/' + kind, {method:'POST', body:JSON.stringify(value)});
  const checks = [], errors = [];
  function check(name, pass) {
    if (!pass) throw Error(name + ' at ' + location.hash);
    checks.push(name);
  }
  const all = selector => [...document.querySelectorAll('main ' + selector)].filter(n => n.getClientRects().length);
  const guides = () => all('article a[href^="#/guides/read/"]');
  const find = text => guides().find(a => a.textContent.includes(text));
  const input = () => all('input[type="search"]').find(n => (n.ariaLabel || [...n.labels].map(l => l.textContent).join(' ')).includes('Search Forever guides'));
  const tick = () => new Promise(resolve => requestAnimationFrame(resolve));
  async function until(test, label) {
    const start = performance.now();
    while (!test()) {
      if (errors.length) throw Error(errors.join(', '));
      if (performance.now() - start > 5000) throw Error(label + ' at ' + location.hash + '\n' + document.querySelector('main')?.innerText.slice(0, 320));
      await tick();
    }
  }
  function layout(stage) {
    const clipped = all(':is(input,button,a,h1,h2,h3,h4,li,p)').filter(n => {
      const box = n.getBoundingClientRect();
      return box.left < -1 || box.right > width + 1 || (n.clientWidth && n.tagName !== 'INPUT' && n.scrollWidth > n.clientWidth + 2);
    });
    if (clipped.length) throw Error(stage + ' overflow at ' + width + 'px: ' + clipped.slice(0,3).map(n => n.textContent.slice(0,60)).join(', '));
    check(stage + ' fits the viewport', document.documentElement.scrollWidth <= width + 1);
  }
  function focus(node, label) {
    node?.focus();
    check(label + ' is keyboard reachable', node && node.tabIndex >= 0 && document.activeElement === node);
  }
  const facet = key => document.querySelector('[data-library="'+key+'"]');
  async function pick(key,value) {
    if (facet(key).closest("details")) facet(key).closest("details").open=true;
    await until(()=>!facet(key).disabled && [...facet(key).options].some(o=>o.value===value), key+" options");
    const node=facet(key);
    focus(node,key);
    node.value=value;
    node.dispatchEvent(new Event("change",{bubbles:true}));
    check(key+" retains its selection",node.value===value);
  }
  async function category(label, valid) {
    await pick("category",label==="All"?"":label);
    await until(valid,label+" results");
  }
  async function search(term, valid) {
    const node = input();
    node.focus();
    node.value = term;
    node.dispatchEvent(new InputEvent('input', {bubbles:true}));
    await until(valid, 'search for ' + term);
    check('search keeps focus for ' + (term || 'clearing'), node === document.activeElement && node.value === term);
  }

  addEventListener('error', event => errors.push(event.message));
  addEventListener('unhandledrejection', event => errors.push(String(event.reason)));
  await post('ready', {width:Number(route.split('/')[2])});
  try {
    await until(() => input() && find('Hyjal Summit'), 'guide directory');
    await document.fonts.ready;
    await until(()=>!facet("category").disabled, "loaded publisher metadata");
    check("old hub redirects to one library", location.hash==="#/guides" && !all('a[href^="#/guides/field"]').length);
    check("all 89 walkthroughs visible on browse", guides().length===89);
    const backgrounds = all(".uni-card[data-course]");
    check("26 course illustrations", backgrounds.length===26 && backgrounds.every(n=>getComputedStyle(n,"::before").backgroundImage.includes("/static/wow/")));
    check("38 instance illustrations", all(".guideBackdrop359").length===38);
    layout('Directory');
    focus(input(), 'Labelled search');
    await category('Classes', () => find('Feral Druid · Bear') && find('Feral Druid · Cat') && !find('Hyjal Summit'));
    check('Feral roles open distinct builds', find('Feral Druid · Bear').hash !== find('Feral Druid · Cat').hash);
    await search('hOLy', () => find('Holy Priest') && find('Holy Paladin') && !find('Feral Druid · Cat'));
    await search('', () => find('Feral Druid · Cat'));
    await category('Professions', () => find('Alchemy') && !find('Holy Priest'));
    check('at least twelve profession guides', new Set(guides().map(a => a.hash)).size >= 12);
    layout('Professions');
    await category('Preparation', () => find('Join your first Olympus raid') && !find('Alchemy'));
    await category('Dungeons', () => find('Ragefire Chasm') && !find('Join your first Olympus raid'));
    await search('Gahz’rilla', () => find('Zul’Farrak') && !find('Ragefire Chasm'));
    await search('zzzz-no-guide-🗺', () => !guides().length);
    const reset = all('button').find(n => n.textContent.includes('Reset'));
    focus(reset, 'Reset');
    reset.click();
    check('reset restores all topics and focus', find('Ragefire Chasm') && find('Holy Priest') && document.activeElement === input() && input().value === '');
    await category('Raids', () => find('Hyjal Summit') && !find('Ragefire Chasm'));
    await category('All', () => find('Hyjal Summit') && find('Ragefire Chasm') && find('Alchemy') && find('Holy Priest'));
    await search('Bandalar', () => find('Hyjal Summit') && !find('Holy Priest'));
    await post('progress', {count:checks.length,name:'Guide filters and search'});
    const raid = find('Hyjal Summit');
    focus(raid, 'Raid guide');
    raid.click();
    await until(() => location.hash === '#/guides/read/hyjal-summit' && all('.fgChapters h3').some(n => n.textContent.includes('Bandalar')), 'raid encounter notes');
    check('reader has encounter instructions and source links', all('li').length >= 2 && all('a[href^="https://"]').length >= 1);
    layout('Raid reader');
    const jump = all('button').find(n => n.textContent.includes('Bandalar'));
    focus(jump, 'Section link');
    jump.click();
    check('section jump focuses its heading', document.activeElement.matches('h3') && document.activeElement.textContent.includes('Bandalar'));
    const box = all('input[type=checkbox]').find(n => n.labels[0]?.textContent.includes('Bandalar'));
    focus(box, 'Section checklist');
    box.click();
    check('review increments the local count', all('[role=status]').some(n => /^1\b/.test(n.textContent)));
    check('reader sources have safe new tabs', all('a[href^="https://"]').every(a => a.target === '_blank' && a.relList.contains('noopener')));
    history.back();
    await until(() => location.hash === '#/guides' && input(), 'browser Back returns to search');
    check("query restored after navigation",input().value==="Bandalar");
    await search('', () => find('Feral Druid · Bear'));
    find('Feral Druid · Bear').click();
    await until(() => !input() && all(':is(h1,h2,h3)').some(n => n.textContent.includes('Feral Druid · Bear')), 'bear build');
    check('class guide has steps and sources', all('li').length >= 2 && all('a[href^="https://"]').length >= 1);
    layout('Class reader');
    check('class course link is available', all('a[href="#/guides/class/druid"]').length === 1);
    all('a[href="#/guides/read/sources"]')[0].click();
    await until(() => all('article a[href^="https://"]').length >= 17, 'source directory');
    layout('Source directory');
    location.hash="#/guides";
    await until(()=>input() && facet("collection"),"return to library");
    await pick("collection","guides");
    const status=()=>all(".libCount")[0]?.textContent||"";
    await until(()=>status().includes("3,920"),"all guide entries");
    await pick("specialization","Affliction");
    await pick("section","Rotation");
    await pick("source","Icy Veins");
    await pick("sort","az");
    await until(()=>all(".libResults article").length,"filtered references");
    layout("Filtered guide list");
    all(".libResults h3 a")[0].click();
    await until(()=>all(".libFacts dd").length && all(".libJumps a").length,"direct section links");
    check("reference sections point to publisher",all(".libJumps a").every(a=>a.hash && a.hostname==="www.icy-veins.com" && a.relList.contains("noreferrer")));
    await until(()=>all(".bkWrap button").some(n=>n.textContent==="Retry handbook"),"retry after a transient guide data interruption");
    check("reference survives failed local load",all(".libFacts dd").length>0);
    all(".bkWrap button").find(n=>n.textContent==="Retry handbook").click();
    await until(()=>all(".bkChapter").length>1,"Olympus handbook");
    const total=all(".bkChapter").length;
    check("Olympus chapters and a private checklist",all(".bkIndex .bkLinks button").length===total&&all(".bkFoot input").length===total);
    all(".bkLinks button")[1].click();
    check("jump focuses chapter",document.activeElement===all(".bkChapter h3")[1]);
    all(".bkFoot input")[1].click();
    check("checklist reflects progress",all(".bkIndex")[0].textContent.includes("1 of "+total+" chapters read"));
    const query=all(".bkIndex input")[0];
    const filter=term=>{query.value=term;query.dispatchEvent(new Event("input",{bubbles:true}));};
    filter("zzzz-no-such-guide-term");
    check("no results",all(".bkChapter").length===0&&all(".bkIndex")[0].textContent.includes("No match"));
    filter("Affliction");
    check("search specialization inside guide",all(".bkChapter").length>0);
    all(".bkIndex .bkNav button")[0].click();
    check("search reset preserves progress",all(".bkChapter").length===total&&all(".bkFoot input")[1].checked);
    layout("Publisher reference");
    history.back();
    await until(()=>input() && facet("section").value==="Rotation","restored filters");
    await pick("collection","all");
    await until(()=>status().includes("28,831"),"complete directory");
    all(".libPages button").find(n=>n.textContent==="Next").click();
    check("next page",status().includes("25–48"));
    await pick("version","1.60.1.71346");
    await until(()=>status().includes("2,713"),"mixed patch and exact build mentions");
    await pick("sort","relevance");
    await pick("collection","atlas");
    await until(()=>status().includes("82,470"),"sitemap");
    await search("battle-pet 39",()=>all(".libResults h3 a")[0]?.textContent==="battle-pet 39");
    all(".libResults h3 a")[0].click();
    await until(()=>all(".libFacts a").some(a=>a.href.endsWith("/battle-pet/39")),"game record");
    layout("Game reference");
    for(const [id,topic] of [["15f426469323","Alchemy"],["e01d69789c9b","Hyjal"],["ca78b4be1a5b","Sleeping Bag"],["1b860f049abb","PvP"],["347e71db9c52","appearances"],["3d01300c517c","Legacy"]]){
      location.hash="#/guides/source/guides/"+id;
      await until(()=>all(".bkBook h2").some(n=>n.textContent.includes(topic)),topic+" handbook");
      layout(topic+" handbook");
    }
    const sub=all(".bkIndex input")[0];
    sub.value="Novice Warlock";
    sub.dispatchEvent(new Event("input",{bubbles:true}));
    check("deep search brings a later row into view",all(".bkGrid tbody tr").some(n=>n.textContent.includes("Novice Warlock")));
    all(".bkIndex .bkNav button")[0].click();
    const grid=all(".bkGrid").find(n=>n.querySelector("table").ariaLabel.includes("Legacy milestone"));
    const [prev,next]=grid.querySelectorAll("button"),start=grid.querySelector("tbody").textContent;
    next.click();
    check("table advances",start!==grid.querySelector("tbody").textContent);
    prev.click();
    check("table returns",start===grid.querySelector("tbody").textContent);
    for (const [id,label,term,expected] of [
      ["a5ab00850b2b","Armorsmith","Bronze Warhammer","Bronze Warhammer × 4"],
      ["875ca583ac00","PvP","#8168","Maximum level 29"],
      ["3eea612a896f","Kathris","Soul Vigor",""],
      ["e96b8d4ca7bb","Bandalar","#1250316","20.7 s"],
      ["f75da3ae91d2","Trade camps","#22815","#22813"],
      ["6e657927d2c5","Rogue","Dirty Deeds","Subtlety"]
    ]) {
      location.hash="#/guides/source/guides/"+id;
      await until(()=>all(".bkBook h2").some(n=>n.textContent.includes(label)),label+" guide");
      const find=all(".bkIndex input")[0];
      find.value=term;
      find.dispatchEvent(new Event("input",{bubbles:true}));
      if(expected)check(label+" search reveals matching table data",all(".bkGrid tbody tr").some(n=>n.getClientRects().length&&n.textContent.includes(expected)&&n.textContent.includes(term)));
      else check("Kathris has a wave timing chapter",all(".bkChapter").some(n=>n.getClientRects().length&&n.textContent.includes(term)&&n.textContent.includes("30%")));
      if(label==="Rogue")check("Rogue reset path is visible",all(".bkChapter").some(n=>n.getClientRects().length&&n.querySelector("h3").textContent.includes("Reset path")&&n.textContent.includes(term)));
      layout(label+" filtered guide");
    }
    location.hash="#/guides/source/guides/ebc6e03e9da0";
    const related='nav[aria-label="Related chapters"]';
    await until(()=>all(related+" button").length,"chapter shortcut");
    const shortcut=all(related+" button")[0], inBook=all(".bkIndex input")[0];
    inBook.value="match-no-current-chapter";
    inBook.dispatchEvent(new Event("input",{bubbles:true}));
    shortcut.click();
    check("shortcut reveals filtered target",!inBook.value&&document.activeElement.textContent.includes(shortcut.textContent));
    layout("chapter shortcuts");
    location.hash="#/guides/source/guides/ba4d4d46f9fe";
    await until(()=>all(related+" a").some(a=>a.hash.endsWith("/d02793713e99")),"related leveling guide");
    all(related+" a").find(a=>a.hash.endsWith("/d02793713e99")).click();
    await until(()=>all(".bkBook h2").some(n=>n.textContent.includes("Balance Druid · Leveling")),"related target");
    check("related guide opens in Olympus",location.hash.endsWith("/d02793713e99"));
    location.hash="#/guides/field/hyjal-summit";
    await until(()=>location.hash==="#/guides/read/hyjal-summit" && all(".fgChapters").length,"saved guide link");
    check('no uncaught browser errors', !errors.length);
    await post('result', {width,checks});
  } catch (error) {
    await post('result', {error:String(error.stack || error)});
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
  if (req.url === base) return reply(200, '<!doctype html><iframe src="' + base + '/page#/guides/field" width="' + run.width + '" height="900" frameborder="0"></iframe>', 'text/html');
  if (req.url === base + '/page') return reply(200, html, 'text/html; charset=utf-8');
  if (req.url === '/scenario.js') return reply(200, '(' + scenario.toString() + ')();', 'text/javascript; charset=utf-8');
  const file = req.url.split('?')[0];
  if (file==='/static/university/handbook-world360.json' && !run.interrupted) {
    run.interrupted=true;
    return reply(503);
  }
  if (/^\/static\/(?:[\w-]+\/)*[\w.-]+\.(?:js|json|css|png|jpg|webp|woff2|svg)$/.test(file)) {
    try { return reply(200, await fs.readFile(new URL('../public' + file,import.meta.url)), mime[path.extname(file).slice(1)]); }
    catch { return reply(404); }
  }
  reply(404);
});

const profiles = await fs.mkdtemp(path.join(os.tmpdir(), 'olympus-guides-'));
try {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  for (const width of [1440, 320]) {
    const run = active = browserRun(width,randomUUID());
    const browser = spawn(executable, ['--headless=new','--no-first-run','--disable-background-networking','--disable-extensions',
      '--disable-sync','--hide-scrollbars','--window-size=' + width + ',900','--user-data-dir=' + path.join(profiles,String(width)),
      'http://127.0.0.1:' + server.address().port + '/viewport/' + width + '/' + run.token],
    {stdio:['ignore','ignore','pipe'],windowsHide:true});
    const result = await readBrowserScenario(browser,run);
    active = null;
    assert.equal(result.error,undefined,result.error);
    assert.equal(result.width,width);
    console.log(JSON.stringify(result));
  }
} finally {
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
  await fs.rm(profiles,{recursive:true,force:true,maxRetries:6,retryDelay:150}).catch(() => {});
}
