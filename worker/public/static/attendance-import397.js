import {mountLog397} from "./raid-log397.js";

const labels = {
  new: "Will record", unchanged: "Already recorded", unavailable: "No eligible match",
  conflict: "Different mark on file", guest_requires_presence: "Guest needs a presence record"
};

// Local input only. No log or pasted sheet persists after navigating away.
// Even an edited preview needs a new, actor- and event-bound Worker approval.
export function mountAttendance397({host,h,api,event,start,draw,table,row,fmt}){
  const select=h("select",{"aria-label":"Evidence source"},
    h("option",{value:"",text:"Choose your evidence…"}),
    h("option",{value:"raid_log",text:"Raid log"}),
    h("option",{value:"roll_call",text:"Officer roll call"}),
    h("option",{value:"attendance_sheet",text:"Recorded attendance sheet"}));
  const upload=h("input",{type:"file",accept:".csv,text/csv","aria-label":"Attendance CSV"});
  const input=h("textarea",{rows:5,maxlength:8192,spellcheck:"false",autocomplete:"off",
    "aria-label":"Attendance CSV",placeholder:"discord_id,state,reason"});
  const preview=h("button",{class:"btn",type:"button",text:"Review attendance"});
  const feedback=h("p",{class:"small muted",role:"status"}), output=h("div",{class:"stack"});
  const log=h("div");
  const info=text=>h("p",{class:"muted small",text});
  let version=0, writing=false;
  const clear=()=>{version++; output.replaceChildren();feedback.textContent="";preview.disabled=writing;};
  const live=n=>n===version&&host.isConnected;
  input.addEventListener("input",clear);
  select.addEventListener("change",clear);
  upload.addEventListener("change",async()=>{
    clear();
    const current=version,file=upload.files?.[0];
    input.value="";
    if(!file)return;
    try{
      if(file.size>8192)throw Error();
      const value=await file.text();
      if(live(current))input.value=value;
    }catch{if(live(current))feedback.textContent="Choose a UTF-8 CSV file of at most 8 KiB.";}
  });
  mountLog397({h,host:log,start,end:start+event.durationMin*60,capacity:event.capacity,title:event.title,
    onReset:()=>{if(!writing){clear();input.value="";upload.value="";select.value="";}},
    onCsv:csv=>{if(!writing){clear();select.value="raid_log";input.value=csv;upload.value="";preview.focus();}}});
  const send=body=>api("POST","/api/community/attendance/record",body);
  preview.addEventListener("click",async()=>{
    clear();
    const current=version;
    const payload={eventId:event.id,evidence:select.value,attendanceCsv:input.value};
    if(!payload.evidence||!payload.attendanceCsv.trim()){
      feedback.textContent="Choose your evidence and provide the recorded attendance.";return;
    }
    preview.disabled=true;
    feedback.textContent="Checking names and existing attendance…";
    try{
      const result=await send(payload);
      if(!live(current))return;
      const lines=payload.attendanceCsv.split(/\r\n|\n|\r/), columns=["Source","Member","Mark","Review"];
      const tbody=h("tbody");
      for(const x of result.review){
        const key=lines[x.line-1].split(",")[0].replaceAll('"',"").trim();
        const name=x.displayName?x.displayName+(x.guest?" · guest":""):"—";
        const state=x.state+(x.reason?" · "+x.reason.replace("_"," "):"");
        tbody.append(row(columns,[key,name,state,labels[x.status]].map(text=>h("td",{text}))));
      }
      const held=result.review.filter(x=>!["new","unchanged"].includes(x.status)).length;
      const same=result.review.filter(x=>x.status==="unchanged").length;
      feedback.textContent=`${result.title} · ${fmt(result.startsAt)} · ${result.additions} new · ${same} unchanged · ${held} held`;
      output.append(table(columns,tbody));
      if(held)output.append(info("Held rows stay unchanged. Check disputed marks individually. A guest must have an eligible listed profile. A character from a log must also match the trusted roster and a verified account held since the start."));
      if(!result.approval||!result.additions)return;
      const confirm=h("input",{type:"checkbox"});
      const save=h("button",{class:"btn",type:"button",disabled:true,text:"Record "+result.additions+" new marks"});
      output.append(h("label",null,confirm," I checked the date, names, guest matches and marks against actual attendance. Only rows marked “Will record” should be saved."),
        h("div",{class:"btn-row"},save,h("button",{class:"btn small",type:"button",text:"Cancel",onclick:clear})),
        info("This review expires in five minutes. It cannot replace existing marks or change any seats or replies."));
      confirm.addEventListener("change",()=>{save.disabled=!confirm.checked;});
      save.addEventListener("click",async()=>{
        if(!live(current)||!confirm.checked||writing)return;
        if(payload.attendanceCsv!==input.value||payload.evidence!==select.value){clear();return;}
        writing=true;
        for(const el of host.querySelectorAll("button,input,select,textarea"))el.disabled=true;
        let message;
        try{
          const saved=await send({...payload,approval:result.approval});
          if(saved.results?.length===result.additions&&saved.results.every(x=>x.result==="ok"))
            message=`Recorded ${result.additions} marks. ${held} held and ${same} previously recorded rows were left unchanged.`;
          else message="Check the refreshed attendance before importing any remaining names.";
        }catch(err){
          message=err?.status===409?"The review expired or the raid changed. Review the refreshed list first.":"The result could not be confirmed. Check the refreshed list before trying again.";
        }
        if(live(current))await draw(message);
      });
    }catch(err){
      if(!live(current))return;
      const data=err?.data;
      if(data?.error==="attendance_csv_invalid")
        feedback.textContent=(data.line?"Line "+data.line+" is invalid or repeated. ":"")+"Use one exact ID and one observed mark per row, up to 100 rows.";
      else if(data?.error==="attendance_evidence_mismatch")feedback.textContent="For a combat log, use the character IDs from completed encounters. For Discord IDs, choose a recorded attendance sheet or an officer roll call.";
      else if(data?.error==="attendance_duplicate_account")feedback.textContent="More than one character matched the same account. Keep only one verified row for each raider.";
      else if(err?.status===401||err?.status===403)await draw("Access changed. Request a new attendance list.");
      else feedback.textContent="Review unavailable. Check that the raid has ended, recording is open and the correct source is selected.";
    }finally{if(live(current))preview.disabled=false;}
  });
  host.append(h("details",null,h("summary",{text:"Import observed attendance"}),
    h("div",{class:"stack"},info("Use a raid log, roll call or attendance sheet. A signup or seat alone cannot establish who attended. Unlisted people stay unmarked."),
      log,
      h("label",null,"Evidence ",select),
      info("Choose a file or paste up to 100 rows. Keep Discord IDs as text. Use present, absent or excused. For present you may add late or left_early. Only combat logs can use character_guid in place of discord_id."),
      h("pre",{text:"discord_id,state,reason\n<Discord ID>,present,late"}),upload,input,
      h("div",{class:"btn-row"},preview),feedback,output)));
}
