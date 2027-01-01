/* Engagement gallery only. Default enabled, footer disclosure and opt-out, opaque link attribution. */
(function(){
 'use strict';
 if(!location.pathname.startsWith('/engagement/'))return;
 const MEDIA='https://sanjuli-guest-media.sanjaysrai.workers.dev';
 const endpoint=MEDIA+'/public/v7/analytics/events';
 const prefix='sanjuli.engagement.analytics.v1.',TTL=30*86400000;
 const uuidRE=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
 const uuid=v=>typeof v==='string'&&uuidRE.test(v)?v:null;
 const viaID=v=>typeof v==='string'&&v.length>0&&v.length<=128&&!/[\x00-\x1f\x7f]/.test(v)?v:null;
 const fresh=()=>crypto.randomUUID();
 const OUTBOX='outbox';
 const storage=(kind,key,value)=>{try{let s=window[kind];if(value===undefined)return JSON.parse(s.getItem(prefix+key));if(value===null)s.removeItem(prefix+key);else s.setItem(prefix+key,JSON.stringify(value))}catch{}return null};
 const get=(k)=>storage('localStorage',k),set=(k,v)=>storage('localStorage',k,v);
 let preference=get('consent')==='no'||navigator.globalPrivacyControl===true?'no':'yes',state=null,queue=[],busy=false,lastPage='',sent=0,seen=new Set(),pending=new Map(),films=new WeakMap();
 const explicit=()=>viaID(new URL(location.href).searchParams.get('via'));
 function start(){
  // Keep the current tab's link attribution across pages; other tabs may
  // have opened a different recipient link and changed the local fallback.
  const validAttribution=a=>a&&a.expires>Date.now()&&uuid(a.browser);
  const tab=storage('sessionStorage','attribution'), shared=get('attribution');
  const prev=validAttribution(tab)?tab:shared, valid=validAttribution(prev);
  const via=new URL(location.href).searchParams.has('via')?explicit():(valid?viaID(prev.via):null), browser=valid?prev.browser:fresh();
  const old=storage('sessionStorage','session'), session=old&&uuid(old.id)&&old.via===via&&old.browser===browser?old.id:fresh();
  state={via,browser,session};
  const saved=storage('sessionStorage',OUTBOX);
  queue=saved&&saved.session===session&&saved.via===via&&saved.browser===browser&&saved.expires>Date.now()&&Array.isArray(saved.events)?saved.events.slice(0,150):[];
  const attribution={via,browser,expires:explicit()||!valid?Date.now()+TTL:prev.expires};set('attribution',attribution);storage('sessionStorage','attribution',attribution);
  storage('sessionStorage','session',{id:session,via,browser});persistQueue();
  seen=new Set();lastPage='';sent=0;films=new WeakMap();
 }
 const permitted=()=>preference==='yes'&&!!state;
 const visible=()=>document.visibilityState==='visible';
 function page(){
  if(location.pathname.startsWith('/engagement/photo-review/'))return 'photo';
  if(location.pathname.startsWith('/engagement/film/'))return 'film';
  const h=location.hash.replace(/^#\/?/,'');
  return h.startsWith('photo/')?'photo':['album','guests','photobooth','film'].includes(h)?h:!h?'home':null;
 }
 function media(url){
  try{const u=new URL(url,location.href),m=/^\/public\/v7\/media\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9_-]+)$/.exec(u.pathname);
   if(u.origin===MEDIA&&m)return {media:m[1],variant:m[2]};
  }catch{}return null;
 }
 function persistQueue(){
  if(!state)return;
  storage('sessionStorage',OUTBOX,queue.length?{...state,expires:Date.now()+TTL,events:queue.slice(0,150)}:null);
 }
 // CORS keepalive fetch, not sendBeacon: Safari can submit a cross-site beacon
 // with Origin:null. Only an accepted 204 removes events; IDs are idempotent.
 function flush(){
  if(!permitted()||!queue.length||busy)return;
  const batch=queue.slice(0,25),active=state,ids=new Set(batch.map(e=>e.id));
  const payload=JSON.stringify({consent:true,via:active.via,browser:active.browser,session:active.session,events:batch});
  busy=true;
  fetch(endpoint,{method:'POST',headers:{'Content-Type':'text/plain'},body:payload,mode:'cors',credentials:'omit',keepalive:true,referrerPolicy:'no-referrer'})
   .then(r=>{if(r.status===204&&state===active&&permitted()){queue=queue.filter(e=>!ids.has(e.id));persistQueue()}})
   .catch(()=>{})
   .finally(()=>{busy=false});
 }
 function record(event,details={}){
  const p=page();if(!permitted()||!p||sent>=1400||queue.length>=150)return;
  queue.push({id:event==='download_click'&&uuid(details.attempt)?details.attempt:fresh(),event,page:p,...details});sent++;
  persistQueue();
  if(queue.length>=20)flush();
 }
 function recordPage(){
  if(!permitted()||!visible())return;
  const p=page(),key=location.pathname+location.hash;if(!p||lastPage===key)return;
  if(!lastPage)record('landing');lastPage=key;record('page_view');flush();
 }
 function photoDetail(id,variant){return id?{media:id,...(variant?{variant}:{})}:{}}
 function shareLink(input){
  try{const u=new URL(input,location.href);if(permitted()&&state.via&&u.origin===location.origin&&u.pathname.startsWith('/engagement/'))u.searchParams.set('via',state.via);return u.href}catch{return input}
 }
 window.GalleryAnalytics={record,shareLink};
 document.addEventListener('click',e=>{const a=e.target?.closest?.('a[href]');if(!a||!permitted())return;try{const u=new URL(a.href,location.href);if(u.origin===location.origin&&u.pathname.startsWith('/engagement/')&&u.pathname!==location.pathname)a.href=shareLink(u.href)}catch{}},true);
 // Only explicit attached-download clicks receive a correlation token. No query on playback or image src.
 document.addEventListener('click',e=>{
  const a=e.target?.closest?.('a[href]');if(!a||!permitted())return;
  const u=new URL(a.href,location.href),m=media(u.href);if(!m||u.searchParams.get('download')!=='1'||[...u.searchParams.keys()].some(k=>!['download','attempt','browser','session','page','via'].includes(k))||!['original','preview','4k','hd'].includes(m.variant))return;
  const attempt=fresh(),p=page();if(!p)return;
  record('download_click',{...m,attempt});flush();
  const original=u.origin+u.pathname+'?download=1';u.search='?download=1';u.searchParams.set('attempt',attempt);
  u.searchParams.set('browser',state.browser);u.searchParams.set('session',state.session);
  u.searchParams.set('page',p);if(state.via)u.searchParams.set('via',state.via);
  a.href=u.href;
  setTimeout(()=>{if(a.href===u.href)a.setAttribute('href',original)},1200);
 },true);
 // Intersection geometry is checked after load, for a full visible second.
 const observed=new WeakSet(), opened=new WeakMap();
 function qualifies(img){
  if(!permitted()||!visible()||!img.complete||!img.naturalWidth||img.hidden||!img.isConnected)return false;
  const ownerDialog=img.closest('dialog');if(ownerDialog&&!ownerDialog.open)return false;
  const modal=document.querySelector('dialog[open]');if(modal&&!modal.contains(img))return false;
  const r=img.getBoundingClientRect(), s=getComputedStyle(img);
  if(s.visibility!=='visible'||s.display==='none'||r.width<=0||r.height<=0)return false;
  const overlap=Math.max(0,Math.min(r.right,innerWidth)-Math.max(r.left,0))*Math.max(0,Math.min(r.bottom,innerHeight)-Math.max(r.top,0));
  return overlap/(r.width*r.height)>=.5;
 }
 const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>entries.forEach(({target})=>check(target)),{threshold:[0,.5,1]}):null;
 function check(img){
  const item=media(img.currentSrc||img.src);
  if(!item||item.media==='engagement-film'||img.closest('#photo-share-dialog,#film-share-dialog'))return;
  const p=page(), ownerDialog=img.closest('dialog'), isOpen=img.id==='viewer-img'?ownerDialog?.id==='photo-viewer'&&ownerDialog.open:p==='photo'&&img.matches('[data-media]');
  if(isOpen&&permitted()&&visible()&&img.complete&&img.naturalWidth&&!img.hidden&&img.isConnected&&(!document.querySelector('dialog[open]')||document.querySelector('dialog[open]').contains(img))&&img.getBoundingClientRect().width>0&&img.getBoundingClientRect().height>0){
    const openKey='open:'+state.session+':'+p+':'+item.media;
    if(opened.get(img)!==openKey){opened.set(img,openKey);record('photo_open',item)}
  }
  const key=p+':'+item.media;
  if(!qualifies(img)||seen.has(key)){clearTimeout(pending.get(img));pending.delete(img);return}
  if(pending.has(img))return;
  pending.set(img,setTimeout(()=>{pending.delete(img);const now=media(img.currentSrc||img.src);if(qualifies(img)&&now?.media===item.media&&page()===p&&!seen.has(key)){seen.add(key);record('photo_impression',item)}},1050));
 }
 function scan(){
  if(!permitted())return;
  document.querySelectorAll('img').forEach(img=>{if(!observed.has(img)){observed.add(img);observer?.observe(img);img.addEventListener('load',()=>check(img))}check(img)});
  for(const [img,t] of pending)if(!img.isConnected){clearTimeout(t);pending.delete(img)}
 }
 let scanQueued=false;
 const scheduleScan=()=>{if(scanQueued)return;scanQueued=true;requestAnimationFrame(()=>{scanQueued=false;scan()})};
 new MutationObserver(scheduleScan).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['src','hidden','open','class']});
 addEventListener('hashchange',()=>{recordPage();scheduleScan()});
 addEventListener('scroll',scheduleScan,{passive:true});addEventListener('resize',scheduleScan,{passive:true});
 document.addEventListener('visibilitychange',()=>{if(!visible()){for(const t of pending.values())clearTimeout(t);pending.clear();flush(true)}else{recordPage();scan();flush()}});
 for(const name of ['playing','pause','seeked','timeupdate','ended']){
  document.addEventListener(name,e=>{
   const v=e.target,m=media(v.currentSrc||v.src);if(!permitted()||v.tagName!=='VIDEO'||m?.media!=='engagement-film'||!visible())return;
   let f=films.get(v);if(!f){f={last:v.currentTime,watched:0,marks:new Set(),playing:false};films.set(v,f)}
   const pos=Math.max(0,Math.floor(v.currentTime)), detail={...m,position:pos,watched:Math.floor(f.watched)};
   if(name==='playing'){if(!f.playing)record('film_play',detail);f.playing=true;f.last=v.currentTime}
   else if(name==='pause'){if(f.playing)record('film_pause',detail);f.playing=false;f.last=v.currentTime}
   else if(name==='seeked'){record('film_seek',detail);f.last=v.currentTime}
   else if(name==='timeupdate'&&!v.paused&&!v.seeking){const delta=v.currentTime-f.last;if(delta>0&&delta<3)f.watched+=delta;f.last=v.currentTime;const pct=v.duration?Math.floor(f.watched/v.duration*100):0;for(const mark of [25,50,75,95])if(pct>=mark&&!f.marks.has(mark)){f.marks.add(mark);record('film_progress',{...detail,watched:Math.floor(f.watched),milestone:mark})}}
   else if(name==='ended'){record('film_progress',{...detail,milestone:Math.min(100,Math.floor(f.watched/(v.duration||1)*100))});f.playing=false}
  },true);
 }
 // A compact footer disclosure replaces the intrusive banner. Tracking is on unless opted out.
 const ui=document.createElement('details');ui.className='gallery-privacy';ui.setAttribute('aria-label','Gallery privacy');
 ui.style.cssText='max-width:560px;margin:12px auto 20px;padding:0 16px;font:12px/1.5 system-ui,sans-serif;text-align:center;color:inherit;';
 ui.innerHTML='<summary style="cursor:pointer;display:list-item;width:max-content;margin:auto;">Privacy</summary><div style="padding:10px 0 0"><p style="margin:0 0 8px">The gallery owners can see privately reported visits, photo and film interactions, and download requests. Shared links may identify the intended recipient, not the actual viewer. You can turn analytics off at any time.</p><button type="button" style="font:inherit;padding:6px 12px;background:transparent;border:1px solid currentColor;border-radius:4px" data-toggle></button></div>';
 const toggle=ui.querySelector('[data-toggle]');
 const render=()=>{toggle.textContent=preference==='yes'?'Turn off activity tracking':'Turn on activity tracking';};
 function stopTracking(persist){preference='no';if(persist)set('consent','no');state=null;queue=[];storage('sessionStorage',OUTBOX,null);storage('sessionStorage','attribution',null);if(persist)set('attribution',null);storage('sessionStorage','session',null);for(const a of document.querySelectorAll('a[href]')){try{const u=new URL(a.href,location.href);if(media(u.href)&&u.searchParams.has('attempt')&&u.searchParams.has('browser')){u.search='?download=1';a.href=u.href}}catch{}}for(const t of pending.values())clearTimeout(t);pending.clear();seen.clear();render()}
 function enableTracking(persist){if(typeof crypto.randomUUID!=='function')return;preference='yes';if(persist)set('consent','yes');if(!state){start();recordPage();scan()}render()}
 toggle.onclick=()=>{if(preference==='yes')stopTracking(true);else enableTracking(true)};
 addEventListener('storage',e=>{if(e.key===prefix+'consent'){if(e.newValue===JSON.stringify('yes'))enableTracking(false);else stopTracking(false)}});
 const footer=document.querySelector('footer');const main=document.querySelector('main');if(footer)footer.after(ui);else if(main)main.after(ui);else document.body.append(ui);
 if(preference==='yes')enableTracking(false);else render();
 setInterval(()=>flush(),4000);addEventListener('pagehide',()=>flush(true));
})();
