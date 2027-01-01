/* Local review: shared manual quality controller for both film routes. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.FilmQuality=api;
})(typeof globalThis!=='undefined'?globalThis:this,()=>{
  const labels={hd:'1080p', '4k':'2160p'};
  function attach({video,buttons,urls,status,initial='hd'}){
    const controls=Array.from(buttons);
    let quality=initial,pending=null,generation=0,cleanup=()=>{};
    const tell=text=>{if(status)status.textContent=text;};
    const update=()=>{
      for(const b of controls){
        const q=b.dataset.quality;
        b.setAttribute('aria-pressed',String(q===quality));
        b.disabled=!urls[q];
      }
    };
    const cancel=()=>{cleanup();cleanup=()=>{}};
    function switchTo(next){
      if(!Object.hasOwn(labels,next)||!urls[next]||next===quality)return false;
      // During a rapid switch the media element can report time 0 and paused
      // while loading. Preserve the original target and playback state instead.
      const target=pending?.time??(Number.isFinite(video.currentTime)?video.currentTime:0);
      const resume=pending?.resume??(!video.paused&&!video.ended);
      const previous=quality;
      cancel();
      const id=++generation;
      pending={time:target,resume};
      quality=next;update();tell('Switching to '+labels[next]+'…');
      video.pause();
      const isCurrent=()=>generation===id;
      const finish=()=>{
        if(!isCurrent())return;
        cancel();pending=null;tell(labels[next]+' selected');
        if(resume){
          try{Promise.resolve(video.play()).catch(()=>{if(isCurrent())tell(labels[next]+' ready. Press Play to resume.');});}
          catch{if(isCurrent())tell(labels[next]+' ready. Press Play to resume.');}
        }
      };
      const fail=()=>{
        if(!isCurrent())return;
        cancel();pending=null;
        tell(labels[next]+' unavailable. Select '+labels[previous]+' to retry at the saved position.');
        // Retain bookmark for a manual recovery. Do not force a fallback or autoplay.
        pending={time:target,resume};
      };
      const metadata=()=>{
        if(!isCurrent())return;
        const end=Number.isFinite(video.duration)?Math.max(0,video.duration):target;
        const seek=Math.max(0,Math.min(target,end));
        const settled=()=>{if(isCurrent())finish();};
        if(Math.abs(video.currentTime-seek)<0.05){finish();return;}
        video.addEventListener('seeked',settled,{once:true});
        const oldCleanup=cleanup;
        cleanup=()=>{oldCleanup();video.removeEventListener('seeked',settled);};
        try{video.currentTime=seek;}catch{fail();}
      };
      // Register before changing src so cached metadata cannot be missed.
      video.addEventListener('loadedmetadata',metadata,{once:true});
      video.addEventListener('error',fail,{once:true});
      cleanup=()=>{video.removeEventListener('loadedmetadata',metadata);video.removeEventListener('error',fail);};
      video.src=urls[next];
      return true;
    }
    update();
    for(const b of controls)b.onclick=()=>switchTo(b.dataset.quality);
    return {switchTo,get quality(){return quality;},dispose(){generation++;cancel();for(const b of controls)b.onclick=null;}};
  }
  return {attach};
});
