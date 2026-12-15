// Every file goes through the member gate. A burst of parallel checks can
// overload D1 even when all the underlying static files are healthy.
const delays=[500,1250,2500,5000];
const transient=status=>!status||[408,425,429,500,502,503,504].includes(status);
const failure=(status=0,after=0)=>Object.assign(new Error("Guide data unavailable"),{status,after});
function retryAfter(value){
  if(!value)return 0;
  return /^\d+$/.test(value)?Number(value)*1000:Math.max(0,Date.parse(value)-Date.now())||0;
}
function pause(ms,signal){
  return new Promise((resolve,reject)=>{
    if(signal.aborted)return reject(signal.reason);
    const timer=setTimeout(()=>{signal.removeEventListener("abort",stop);resolve();},ms);
    function stop(){clearTimeout(timer);reject(signal.reason);}
    signal.addEventListener("abort",stop,{once:true});
  });
}

// One queue per mount. Sleep outside the two slots, release slots on all
// outcomes, and never pass an in-flight response to another route.
export function guideResources(signal){
  const queue=[],pending=new Map(),recoveries=new Map();
  // One delayed second chance after a sustained outage. A reconnect can
  // wake a waiting guide sooner. Never poll an unavailable service forever.
  function recover(key,error,action){
    if(signal.aborted||!transient(error.status))return false;
    const first=!recoveries.has(key);
    const later=Date.now()+(error.after||0);
    const wake=()=>{
      if(signal.aborted||Date.now()<later||recoveries.get(key)!==wake)return;
      recoveries.set(key,null);
      action();
    };
    recoveries.set(key,wake);
    if(first&&(!error.after||error.after<=60000)){
      pause(Math.max(30000,error.after||0),signal).then(wake,()=>{});
    }
    return true;
  }
  window.addEventListener("online",()=>{
    for(const wake of recoveries.values())wake?.();
  },{signal});
  let busy=0,resumeAt=0;
  function pump(){
    while(queue.length&&busy<2){
      const {read,resolve,reject}=queue.shift();
      if(signal.aborted){reject(signal.reason);continue;}
      busy++;
      read().then(resolve,reject).finally(()=>{busy--;pump();});
    }
  }
  async function run(read,onDelay){
    for(let i=0;;i++){
      const wait=Math.max(0,resumeAt-Date.now());
      if(wait)await pause(wait,signal);
      try{
        return await new Promise((resolve,reject)=>{
          queue.push({read:async()=>{
            if(resumeAt>Date.now())await pause(resumeAt-Date.now(),signal);
            signal.throwIfAborted();
            const ctrl=new AbortController(),abort=()=>ctrl.abort();
            signal.addEventListener("abort",abort,{once:true});
            const timer=setTimeout(abort,12000);
            try{return await read(i,ctrl.signal);}
            finally{clearTimeout(timer);signal.removeEventListener("abort",abort);}
          },resolve,reject});
          pump();
        });
      }catch(error){
        if(signal.aborted||!transient(error.status)||i>=delays.length||error.after>60000)throw error;
        onDelay?.();
        // Slow down neighbouring reads too, without stalling the entire book
        // for a long retry on a single resource.
        const delay=Math.max(error.after||0,delays[i]+Math.floor(Math.random()*180));
        resumeAt=Math.max(resumeAt,Date.now()+Math.min(delay,700));
        await pause(delay,signal);
      }
    }
  }
  function json(path,validate,onDelay){
    if(!pending.has(path)){
      const task=run(async(_,token)=>{
        const r=await fetch("/static/university/"+path,{credentials:"same-origin",redirect:"error",cache:"no-store",signal:token});
        if(!r.ok)throw failure(r.status,retryAfter(r.headers.get("Retry-After")));
        const data=await r.json();
        if(validate&&!validate(data))throw failure();
        return data;
      },onDelay).finally(()=>pending.delete(path));
      pending.set(path,task);
    }
    return pending.get(path);
  }
  // Share a successful native image within this mount. No browser storage,
  // data URLs or changes to the site's CSP or membership checks.
  const pictures=new Map();
  function start(path,page){
    run((i,token)=>loadImage(i?path+"?attempt="+(i+1):path,token)).then(img=>{
      if(signal.aborted)return;
      page.image=img;
      page.url=img.getAttribute("src");
      for(const use of page.targets)use(page.url);
      page.targets.clear();
    },error=>{
      recover(path,error,()=>start(path,page));
    });
  }
  function picture(path,use){
    if(!/^\/static\/wow\/[a-zA-Z0-9_/-]+\.(?:png|jpg|webp)$/.test(path)||signal.aborted)return;
    if(!pictures.has(path)){
      const page={targets:new Set()};
      pictures.set(path,page);
      start(path,page);
    }
    const page=pictures.get(path);
    if(page.image)use(page.url);
    else page.targets.add(use);
  }
  return {json,picture,recover};
}

function loadImage(url,signal){
  return new Promise((resolve,reject)=>{
    const img=new Image();
    function done(error){
      img.onload=img.onerror=null;
      signal.removeEventListener("abort",stop);
      if(error)reject(error);
      else resolve(img);
    }
    function stop(){img.removeAttribute("src");done(failure());}
    signal.addEventListener("abort",stop,{once:true});
    img.onload=()=>img.naturalWidth&&img.naturalHeight?done():done(failure());
    img.onerror=()=>{
      // Resource Timing can distinguish an HTTP denial from a dropped image.
      const status=performance.getEntriesByName(img.src,"resource").at(-1)?.responseStatus;
      done(failure(status===200?0:status));
    };
    img.src=url;
  });
}

// Load once per sheet, not once per term. Only publish a CSS URL after it
// works. The same URL repairs the currently open tooltip and future cards.
export function spriteSheets(resources,book,intro){
  const pages=new Map(),roots=[book,intro].filter(Boolean);
  function sheet(slot,img){
    const n=Math.floor(slot/256);
    if(!pages.has(n)){
      const page={};
      pages.set(n,page);
      resources.picture("/static/wow/guide-icons366/"+n+".webp",url=>{
        page.src=url;
        for(const node of roots)node.style.setProperty("--vol-sheet-"+n,'url("'+url+'")');
        for(const target of book.querySelectorAll('.volGameIcon img[data-sheet="'+n+'"]'))target.src=url;
      });
    }
    if(img){
      img.dataset.sheet=n;
      const src=pages.get(n).src;
      if(src)img.src=src;
    }
    return "var(--vol-sheet-"+n+")";
  }
  return sheet;
}

// The shelf used to fetch every CSS landscape before any guide was opened.
// Observe only the cards near the viewport and use the same queue as the book.
export function guideArtwork(resources,signal,book){
  function paint(property,url){
    // A landscape only affects banners. Avoid invalidating style on every
    // cell in a multi-thousand-row guide when this texture finishes loading.
    if(book)for(const node of book.querySelectorAll(".volBanner"))node.style.setProperty(property,'url("'+url+'")');
  }
  const observer=new IntersectionObserver(changes=>{
    for(const {target,isIntersecting} of changes){
      if(!isIntersecting||!target.isConnected||signal.aborted)continue;
      observer.unobserve(target);
      for(const img of target.querySelectorAll("img[data-art]")){
        resources.picture(img.dataset.art,url=>{
          if(!img.isConnected)return;
          img.src=url;
          if(img.classList.contains("guideBackdrop359"))paint("--vol-scene",url);
        });
      }
      if(target.dataset.course?.startsWith("profession/")){
        resources.picture("/static/wow/rock.jpg",url=>{
          if(!target.isConnected)return;
          target.style.setProperty("--vol-rock",'url("'+url+'")');
          paint("--vol-rock",url);
        });
      }
      const landscape=getComputedStyle(target).getPropertyValue("--guide-landscape");
      const path=/url\(["']?([^"')]+)["']?\)/.exec(landscape)?.[1];
      if(path)resources.picture(path.startsWith(location.origin+"/")?path.slice(location.origin.length):path,url=>{
        if(!target.isConnected)return;
        target.style.setProperty("--vol-painted",'url("'+url+'")');
        paint("--vol-scene",url);
      });
    }
  },{rootMargin:"240px"});
  signal.addEventListener("abort",()=>observer.disconnect(),{once:true});
  return nodes=>{
    observer.disconnect();
    for(const node of nodes)observer.observe(node);
  };
}
