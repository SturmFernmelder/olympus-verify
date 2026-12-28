// Run with node tests/raid_application417_dom_test.cjs. Local DOM and synthetic
// accounts only. Exercise the page's actual event handlers with mock receipts.
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const ts = require("typescript");
const parse = file => ts.createSourceFile(file, fs.readFileSync(path.join(__dirname,file),"utf8"),
  ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
const flush = () => new Promise(resolve => setImmediate(resolve));

function fixture(api) {
  // Reuse the house DOM without starting frontend_check's worker or suites.
  const source = parse("frontend_check.cjs");
  const dom = source.statements.filter(n => ts.isClassDeclaration(n) ||
    ts.isFunctionDeclaration(n) && ["makeWindow","matchOne","parseCompound"].includes(n.name?.text) ||
    ts.isVariableStatement(n) && n.declarationList.declarations.some(d=>d.name.getText()==="walk"));
  const sandbox = vm.createContext({
    now: Math.floor(Date.now()/1000), apiMock: api, URL, URLSearchParams, console,
    setTimeout:()=>1, clearTimeout(){}, setInterval:()=>1, clearInterval(){},
    boot: JSON.stringify({signedIn:true,user:{id:"player"},community:{},meta:{
      classes:[{key:"mage",label:"Mage"},{key:"priest",label:"Priest"}],
      applicationSpecs219:{mage:[{key:"fire",label:"Fire"}],priest:[{key:"holy",label:"Holy"}]}
    }}),
  });
  vm.runInContext(dom.map(n=>n.getText()).join("\n")+
    "\n Object.assign(globalThis,makeWindow(boot)); globalThis.Event=Event;",sandbox);
  // The site is a self-executing script. Run its declarations in a private
  // scope, replacing only startup with test bindings, leaving production
  // free of test exports and avoiding text snapshots or source hash pins.
  const page = parse("../public/static/app.js");
  const main = page.statements.find(n=>ts.isExpressionStatement(n) && ts.isCallExpression(n.expression));
  const body = main.expression.expression.expression.body;
  const startup = body.statements.find(n=>ts.isExpressionStatement(n) && ts.isCallExpression(n.expression)
    && n.expression.expression.getText()==="render");
  const bindings = "api=apiMock; confirmBox=async()=>true; Object.assign(globalThis,{rsvpForm,h,offerIndicator417,eventHref,S});";
  vm.runInContext(page.text.slice(0,startup.getStart())+bindings+page.text.slice(startup.end),sandbox);
  return sandbox;
}

(async()=>{
  const calls=[];
  const now=Math.floor(Date.now()/1000), iso=n=>new Date((now+n)*1000).toISOString();
  const event={id:"abCDefghiJ123456789012",title:"Lair",durationMin:90,isRaid:true,status:"scheduled",
    startsAt:iso(7200),signupClosesAt:iso(3600),revision:9,signupQuestions:["Ready?","Which week?"],
    cardVisibility:{hidden:false,stamp:"card"}};
  const ctx=fixture(async(method,url,body)=>{
    if(method==="GET")return {viewer:"person",eventId:event.id,revision:event.revision,own:{signupRevision:5}};
    calls.push(JSON.parse(JSON.stringify(body)));
    if(body.action==="confirmSeat374")return {confirmed:true};
    if(body.cardChoice==="hide")return {shown:false};
    return {event:{id:event.id,mine:{status:body.status}}};
  });
  const {app,document,rsvpForm,h,eventHref,offerIndicator417}=ctx;
  const render=async e=>{app.replaceChildren(rsvpForm(e,async()=>{}));await flush();};
  const field=name=>document.getElementById("f-rsvp-"+name);
  const set=(name,value)=>{const c=field(name);c.value=value;c.dispatchEvent(new ctx.Event("change"));};
  const submit=async()=>{app.querySelector("form").dispatchEvent(new ctx.Event("submit"));await flush();};
  const click=async title=>{const button=app.querySelectorAll("button").find(b=>b.textContent===title);assert.ok(button&&!button.disabled,title);button.click();await flush();};
  const fill=()=>{set("character","  Ñò   Life ");set("class","mage");set("spec","fire");set("question-0"," Yes ");set("question-1","Both");};

  // A shortcut only selects the intent. Missing names, wrong specializations
  // and blank custom answers cannot be silently saved.
  await render(event);
  app.querySelector('[data-role="ranged"]').click();
  assert.equal(field("status").value,"yes");
  await submit();assert.equal(document.activeElement,field("character"));
  set("character","Onlyone");await submit();assert.equal(document.activeElement,field("character"));
  fill();set("class","priest");await submit();assert.equal(document.activeElement,field("spec"));
  fill();set("question-1","   ");await submit();assert.equal(document.activeElement,field("question-1"));
  assert.equal(calls.length,0);
  set("status","tentative");set("question-1","Both");field("sharing").checked=true;await submit();
  assert.deepEqual(calls.pop(),{eventId:event.id,status:"tentative",revision:0,character:"Ñò Life",raidRole:"damage",
    signupPreference:"ranged",signupClass:"mage",signupSpec:"fire",signupAnswers:["Yes","Both"],signupDetailsRevision:0,
    remindMention:false,eventRevision:9,cardChoice:"signupHidden",cardStamp:"card"});

  // A No and a privacy-only edit must not be blocked by incomplete details.
  const mine={status:"yes",signupDetailsRevision:2,revision:5};
  await render({...event,mine:{...mine,raidRole:"damage",signupPreference:"ranged",character:"Frost Bliss",
    signupClass:"mage",signupSpec:"fire",signupAnswers:["Ready","Both"]}});
  assert.equal(field("spec").value,"fire");assert.equal(field("question-0").value,"Ready");
  await submit();assert.deepEqual(calls.pop(),{eventId:event.id,status:"yes",revision:5,character:"Frost Bliss",raidRole:"damage",
    signupPreference:"ranged",signupClass:"mage",signupSpec:"fire",signupDetailsRevision:2,signupAnswers:["Ready","Both"],
    remindMention:false,eventRevision:9});
  await render({...event,mine,cardVisibility:{shown:true,canToggle:true,stamp:"card"}});
  await click("Hide me from card");
  assert.deepEqual(calls.pop(),{eventId:event.id,revision:5,eventRevision:9,cardChoice:"hide",cardStamp:"card"});
  await render({...event,mine,cardVisibility:{hidden:true,stamp:"card"}});
  set("status","no");
  assert.equal(field("sharing").disabled,true);assert.equal(field("character").disabled,true);
  await submit();
  assert.deepEqual(calls.pop(),{eventId:event.id,status:"no",revision:5,remindMention:false,eventRevision:9,cardChoice:"signupHidden",cardStamp:"card"});
  await render({...event,isRaid:false});set("status","yes");await submit();
  assert.deepEqual(calls.pop(),{eventId:event.id,status:"yes",revision:0,character:null,raidRole:null,remindMention:false});

  // An approval after signup cutoff must still be answerable. An older
  // application without required fields must be completed before accepting.
  const offer={...event,mine:{...mine,raidRole:"damage",status:"tentative",decision:"accepted"},
    myOffer:{revision:11,deadline:now+600,needsApplication:true},signupClosesAt:iso(-60)};
  await render(offer);
  assert.equal(field("role").options.some(o=>o.value==="tank"),false);
  await click("Confirm my seat");assert.equal(calls.length,0);
  fill();set("role","ranged");await click("Confirm my seat");
  const confirm={action:"confirmSeat374",viewer:"person",event:event.id,revision:9,offerRevision:11};
  assert.deepEqual(calls.pop(),{...confirm,signupRevision:5,character:"Ñò Life",raidRole:"damage",
    signupPreference:"ranged",signupClass:"mage",signupSpec:"fire",signupDetailsRevision:2,signupAnswers:["Yes","Both"]});
  await render(offer);await click("Decline and withdraw");
  assert.deepEqual(calls.pop(),{eventId:event.id,revision:5,eventRevision:9,status:"no",remindMention:false});
  await render({...offer,myOffer:{...offer.myOffer,needsApplication:false}});
  assert.equal(field("character"),null);
  await click("Confirm my seat");assert.deepEqual(calls.pop(),confirm);
  await render({...offer,mine:{...offer.mine,raidRole:"healer"}});
  assert.equal(field("role").disabled,true);assert.equal(field("role").value,"healer");
  const original=ctx.S.user;ctx.S.user={id:"other"};await click("Confirm my seat");ctx.S.user=original;
  assert.equal(calls.length,0);

  // A personal offer has a direct, read-only link. Renewals remove settled
  // offers, ignore expired ones and never render another account's response.
  const {mountRaidInvites395}=await import("../public/static/raid-invites395.js");
  const link=h("a",{id:"seat-offers417"}),host=h("section"),content=h("div");
  app.replaceChildren(link,host);host.append(content);
  let refresh;
  const result={ok:true,viewer:"self",account:"player",invitations:[],offers:[{...event,deadline:now+600},{...event,title:"Expired",deadline:now-5}]};
  mountRaidInvites395(host,content,{h,live:()=>true,api:async()=>result,account:"player",eventHref,nowSec:()=>now,
    format:x=>x,server:x=>x,notify:offerIndicator417,watch:fn=>{refresh=fn;}});
  await flush();
  assert.equal(host.hidden,false);assert.equal(link.hidden,false);assert.equal(link.textContent.includes(event.title),false);
  assert.equal(content.querySelector(".inv417-offer .btn").getAttribute("href"),eventHref(event.id));
  assert.equal(content.textContent.includes("Expired"),false);
  result.invitations=[{...event,key:"invitation",expiresAt:iso(700),suggestedRole:"melee"}];
  result.offers=[];refresh();await flush();assert.equal(host.hidden,false);assert.equal(link.hidden,true);
  assert.equal(content.querySelector(".card .btn").getAttribute("href"),eventHref(event.id));
  assert.deepEqual(content.querySelectorAll(".card button").map(b=>b.textContent).join(""),"Decline");
  result.invitations=[];refresh();await flush();assert.equal(host.hidden,true);assert.equal(link.hidden,true);
  result.account="other";result.offers=[{...event,deadline:now+600}];refresh();await flush();
  assert.equal(content.textContent.includes(event.title),false);assert.equal(link.hidden,true);
  assert.equal(calls.length,0);
  console.log("417 website DOM passed · applications, privacy, withdrawals, old and complete approvals, account-scoped inbox");
})().catch(error=>{console.error(error);process.exitCode=1;});
