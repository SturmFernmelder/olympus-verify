// Same parsing and random draw on the private raid hub and planner.
// No participant, event, storage or network access is needed.
export const raidTools341 = {
  stamp: {button:"Discord timestamp", fields:[
    {key:"date",label:"Date (YYYY-MM-DD)",example:"2027-01-16",max:10},
    {key:"time",label:"24-hour time (HH:MM)",example:"19:30",max:5},
    {key:"offset",label:"UTC offset on this date (+HH:MM or -HH:MM)",example:"-06:00",max:6}
  ]},
  timer: {button:"Countdown", fields:[
    {key:"duration",label:"Duration (1 second to 7 days)",example:"1h 15m 30s",max:24}
  ]},
  dice: {button:"Roll dice", fields:[
    {key:"count",label:"Dice (1–20)",example:"2",max:2},
    {key:"sides",label:"Sides per die (2–1,000,000)",example:"20",max:7}
  ]}
};

function timestamp({date,time,offset}) {
  const wall = date+"T"+time;
  const utc = Date.parse(wall+":00Z");
  if (!/^(19[7-9]\d|[2-9]\d{3})-\d\d-\d\d$/.test(date)
      || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)
      || !Number.isFinite(utc) || new Date(utc).toISOString().slice(0,16)!==wall) {
    throw Error("Enter a real date from 1970 to 9999 and a 24-hour time such as 19:30.");
  }
  const zone = /^([+-])(\d\d):([0-5]\d)$/.exec(offset);
  const minutes = zone && (Number(zone[2])*60 + Number(zone[3])) * (zone[1]==="-" ? -1 : 1);
  if (minutes===null || minutes < -720 || minutes > 840) throw Error("Use the UTC offset for that date, from -12:00 to +14:00.");
  const at = utc/1000 - minutes*60;
  if (at<0 || at>=253402300800) throw Error("Choose a date inside the supported UTC range.");
  return at;
}

function countdown(duration) {
  const parts = /^(?:(\d{1,3})h\s*)?(?:(\d{1,5})m\s*)?(?:(\d{1,6})s)?$/i.exec(duration);
  const seconds = parts && Number(parts[1]||0)*3600 + Number(parts[2]||0)*60 + Number(parts[3]||0);
  if (!seconds || seconds>604800) throw Error("Enter a duration such as 45s, 90m or 1h 15m. The limit is 7 days.");
  return seconds;
}

function dice({count,sides}, random) {
  if (!/^[1-9]\d?$/.test(count) || Number(count)>20 || !/^[1-9]\d{0,6}$/.test(sides)
      || Number(sides)<2 || Number(sides)>1000000) {
    throw Error("Choose 1–20 dice with 2–1,000,000 sides each. Use whole numbers without commas.");
  }
  const n=Number(count), faces=Number(sides), values=[];
  // Reject the incomplete bucket before reducing, bounding even a failing RNG.
  const limit=Math.floor(2**32/faces)*faces;
  const words=new Uint32Array(n+16);
  random.getRandomValues(words);
  for (const word of words) {
    if (word>=limit) continue;
    values.push(word%faces+1);
    if (values.length===n) return {values, total:values.reduce((sum,v)=>sum+v,0), sides:faces};
  }
  throw Error("The dice could not be rolled. Try again.");
}

export function calculateRaidTool341(tool, input, now, random=globalThis.crypto) {
  if (tool==="dice") return dice(input,random);
  if (tool!=="stamp" && tool!=="timer") throw Error("Choose a raid tool.");
  const at = tool==="timer" ? now+countdown(input.duration) : timestamp(input);
  return {at, absolute:"<t:"+at+":F>", relative:"<t:"+at+":R>"};
}

export function mountPrivateTools341(container, make, live) {
  const section = make("section");
  section.append(make("h3","Raid timing and dice"),
    make("p","Private tools for your next raid. Only you see the results unless you share them."));
  for (const [tool, spec] of Object.entries(raidTools341)) {
    const details=make("details"), grid=make("div"), results=make("div");
    details.className="raid-details";
    grid.className="raid-week-window";
    results.setAttribute("aria-live","polite");
    details.append(make("summary",spec.button));
    if (tool==="stamp") details.append(make("p","Use the UTC offset in effect on your raid date. Discord shows each reader their local time."));
    if (tool==="timer") details.append(make("p","Enter hours, minutes or seconds, such as 90m or 1h 15m. Leave this page open to see the countdown."));
    if (tool==="dice") details.append(make("p","These rolls are separate from recorded raid rounds."));
    const inputs={};
    for (const field of spec.fields) {
      const input=make("input"),label=make("label",field.label+" ");
      input.name=field.key;
      input.type=field.key==="date" || field.key==="time" ? field.key : "text";
      input.placeholder=field.example;
      input.maxLength=field.max;
      input.autocomplete="off";
      if(tool==="dice") { input.inputMode="numeric"; input.value=field.key==="count"?"1":"100"; }
      if(tool==="timer") input.value="10m";
      inputs[field.key]=input;
      label.append(input);
      grid.append(label);
    }
    if (tool==="stamp") {
      const pad=n=>String(n).padStart(2,"0");
      const today=new Date();
      inputs.date.value=[today.getFullYear(),pad(today.getMonth()+1),pad(today.getDate())].join("-");
      inputs.time.value="19:00";
      let automatic=true;
      const suggestOffset=()=>{
        if (!automatic) return;
        const minutes=-new Date(inputs.date.value+"T"+inputs.time.value).getTimezoneOffset();
        if (Number.isFinite(minutes)) inputs.offset.value=(minutes<0?"-":"+")+pad(Math.floor(Math.abs(minutes)/60))+":"+pad(Math.abs(minutes)%60);
      };
      inputs.offset.addEventListener("input",()=>{automatic=false;});
      inputs.date.addEventListener("input",suggestOffset);
      inputs.time.addEventListener("input",suggestOffset);
      suggestOffset();
    }
    const button = text=>{
      const b=make("button",text);
      b.type="button";
      b.className="btn small";
      return b;
    };
    const run=button(tool==="dice"?"Roll now":tool==="timer"?"Start countdown":"Make timestamp");
    const clock=make("p");
    clock.hidden=true;
    let timer;
    const reset=()=>{
      clearInterval(timer);
      clock.hidden=true;
      results.replaceChildren();
    };
    grid.addEventListener("input",reset);
    run.addEventListener("click",()=>{
      if (!live()) return;
      reset();
      const values=Object.fromEntries(Object.entries(inputs).map(([key,input])=>[key,input.value.trim()]));
      let result;
      try { result=calculateRaidTool341(tool,values,Math.floor(Date.now()/1000)); }
      catch (err) { results.append(make("p",err.message)); return; }
      if ("values" in result) {
        results.append(make("p",result.values.length+"d"+result.sides+" · "+result.values.join(" + ")+" = "+result.total));
        return;
      }
      const local=new Date(result.at*1000).toLocaleString(undefined,{dateStyle:"full",timeStyle:"medium"});
      const label=make("label","Paste into Discord "), code=make("input");
      code.readOnly=true;
      code.value=result.absolute+" "+result.relative;
      label.append(code);
      const copy=button("Copy for Discord");
      copy.addEventListener("click",async()=>{
        try {
          await navigator.clipboard.writeText(code.value);
          copy.textContent="Copied";
        } catch {
          code.select();
          copy.textContent="Selected · copy manually";
        }
      });
      results.append(make("p",(tool==="timer"?"Ends ":"Local time · ")+local),label,copy);
      if (tool==="timer") {
        const stop=button("Clear countdown");
        stop.addEventListener("click",reset);
        results.append(stop);
        const tick=()=>{
          if (!live() || !container.isConnected) { clearInterval(timer); return; }
          const left=Math.max(0,result.at-Math.floor(Date.now()/1000));
          clock.hidden=false;
          clock.textContent=left ? Math.floor(left/3600)+"h "+Math.floor(left/60)%60+"m "+left%60+"s remaining" : "Countdown complete.";
          if (!left) clearInterval(timer);
        };
        timer=setInterval(tick,1000);
        tick();
      }
    });
    grid.append(run);
    details.append(grid,clock,results);
    section.append(details);
  }
  container.append(section);
}
