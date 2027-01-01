'use strict';
const $=s=>document.querySelector(s);
const review=document.querySelector('meta[name="gallery-mode"]').content==='review';
const labels={album:'Our album',guests:'Guest gallery',photobooth:'Photobooth',film:'The engagement film'};
const descriptions={album:'A collection of our favorite photographs.',guests:'Find your favorite moments with family and friends.',photobooth:'A little fun with our favorite people.'};
const main=$('#main'),dialog=$('#photo-viewer');let catalog=[],collections=[],active='home',visible=[],total=0,nextOffset=null,search='',reverse=false,filterType='all',viewIndex=0,viewList=[],ticket=0,authenticated=false,inviteReturn='#/',timer;
const release=window.GUEST_RELEASE||{names:{},decisions:{},covers:{},hiddenGroups:{}};
let peopleIndex={},representativeOverrides=release.covers||{},albumStyle='editorial',showAll=false;
const groups=window.GUEST_GROUPS||[],groupFor=new Map(groups.flatMap(g=>g.members.map(id=>[id,g])));
const Core=window.ReviewCore;
const tagNames=p=>[];
const draftNames=p=>[];
const repFor=g=>g.members.includes(representativeOverrides[g.representative])?representativeOverrides[g.representative]:g.representative;
const persist=()=>{};
const guestCuratedCount=groups.length;
let tagMode=false, albumReview=false, reviewFilter='all', hiddenMode=false;
let reviewed={},conflicts={},suggestions={},hiddenGroups=release.hiddenGroups||{};
const status=p=>'unreviewed';
const saveReview=()=>{};
const curatedCount=()=>window.CurationCore.apply(byCol('guests'),groups,release,'all').length;
let rendered=0;
async function refreshGrid(){const c=active,y=window.scrollY,loaded=visible.length;await getPage(c,true);while(active===c&&nextOffset!==null&&visible.length<loaded)await getPage(c,false);if(active===c)window.scrollTo({top:y,behavior:'instant'})}

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl=v=>{try{const u=new URL(v);return u.origin===window.GALLERY_MEDIA.origin&&window.GALLERY_MEDIA.paths.has(u.pathname)&&!u.username&&!u.password&&!u.search&&!u.hash?u.href:''}catch{return ''}};
const photo=(id,variant='thumbnail')=>safeUrl(catalog.find(x=>x.id===id)?.variants?.[variant]||'');
const byCol=c=>catalog.filter(x=>x.collection===c);
const count=c=>review?byCol(c).length:(collections.find(x=>x.id===c)?.count||0);
const fmt=n=>Number(n).toLocaleString();
const bg=u=>u?'style="background-image:url(\''+esc(u)+'\')"':'';
const sample={album:'album-eng-197',portrait:'album-eng-340',film:'album-eng-370',guests:'guests-eng-532',photobooth:'photobooth-0089-1219_Sanjay__Anjuli-d3'};
function toast(msg){const t=$('#toast');t.textContent=msg;clearTimeout(timer);timer=setTimeout(()=>t.textContent='',2900)}
function groupItems(id){const g=groupFor.get(id);return g?g.members.map(n=>catalog.find(p=>p.id===n)).filter(Boolean):[]}
function guestNameList(c){const items=c==='guests'?window.CurationCore.apply(byCol(c),groups,release,'all'):byCol(c);return [...new Set(items.flatMap(tagNames))].sort((a,b)=>a.localeCompare(b))}

async function api(path,options={}){const res=await fetch('/api'+path,{credentials:'same-origin',...options});if(res.status===401&&path!='/session'){authenticated=false;inviteReturn=location.hash||'#/';location.hash='#/invite';throw Error('Sign in again to continue.')}if(!res.ok)throw Error(res.status===401?'That invite code did not work.':'Unable to load the gallery. Please try again.');return res.json()}
function home(){ main.innerHTML='<div class="wrap"><div class="intro"><div><div class="eyebrow">The engagement · 19 December 2026</div><h1>A day to remember.</h1></div><p>Gathered with our family and friends, at the Ranch at Silver Creek.</p></div><div class="home-grid">'+
 '<a class="feature" href="#/album"><div class="photo" '+bg(photo(sample.album))+' role="img" aria-label="Anjuli and Sanjay under the arch"></div><div class="caption"><div class="eyebrow">The keepsake</div><h2>Our album</h2><p>A collection of our favorite photographs.</p><span class="action">Explore the album</span></div></a>'+
 '<a href="#/film" class="film-card" '+bg(photo(sample.film))+'><div><div class="eyebrow">The engagement film</div><h2>Our story in motion.</h2><span class="film-duration-card">1:56</span></div><span class="play-icon" aria-hidden="true">▶</span></a>'+
 '<a class="mini" href="#/guests"><div class="photo" '+bg(photo(sample.guests))+' role="img" aria-label="Engagement group photograph"></div><div class="caption"><h2>Guest gallery</h2><span class="arrow" aria-hidden="true">↗</span></div><p>'+fmt(review&&guestCuratedCount?curatedCount():count('guests'))+' photographs</p></a>'+
 '<a class="mini" href="#/photobooth"><div class="photo" '+bg(photo(sample.photobooth))+' role="img" aria-label="Photobooth guests"></div><div class="caption"><h2>Photobooth</h2><span class="arrow" aria-hidden="true">↗</span></div><p>Find your photos</p></a></div></div>'}
function header(title,desc){return '<a class="back" href="#/">‹ All collections</a><div class="page-head"><div class="eyebrow">Anjuli &amp; Sanjay · The engagement</div><h1>'+esc(title)+'</h1><p>'+esc(desc)+'</p></div>'}
const cAudit=p=>false;
function tile(p){let ar=(p.width>0&&p.height>0)?p.width/p.height:1.5;const group=null;let names=tagNames(p);return '<article class="photo-tile"><button class="thumb" data-open="'+esc(p.id)+'" aria-label="View photograph'+(names.length?' of '+esc(names.join(', ')):'')+'" style="--ar:'+ar+'"><img src="'+esc(safeUrl(p.variants.thumbnail))+'" loading="lazy" decoding="async" alt="'+esc(names.length?names.join(', '):'Engagement photograph')+'" width="'+(p.width||800)+'" height="'+(p.height||600)+'"></button>'+(group&&group.members.length>1&&!showAll?'<button class="similar-tag" data-group="'+esc(p.id)+'">'+group.members.length+' similar shots</button>':'')+(review&&((cAudit(p))||hiddenMode)?'<div class="source-label">'+esc(p.filename)+' · '+(status(p)==='reviewed'?'Confirmed':status(p)==='conflict'?'Conflict':'Not reviewed')+'</div>':'')+(names.length?'<div class="person-label">'+esc(names.join(' · '))+'</div>':'')+'</article>'}

async function getPage(c,reset){const currentTicket=++ticket;if(reset){visible=[];nextOffset=0;total=0;rendered=0}let result;
 if(review){let items=c==='guests'?window.CurationCore.apply(byCol(c),groups,release,'all'):Core.selectPhotos(byCol(c),{query:search,names:tagNames,filterType:c==='photobooth'?filterType:'all'});
 if(reverse)items=[...items].reverse();const offset=nextOffset||0;const limit=c==='album'?100:48;result={items:items.slice(offset,offset+limit),total:items.length,nextOffset:offset+limit<items.length?offset+limit:null};
 }else{const params=new URLSearchParams({collection:c,limit:48,offset:nextOffset||0,q:search});result=await api('/photos?'+params);if(search)result.items=result.items.filter(p=>Core.matches(tagNames(p),search))}
 if(currentTicket!==ticket||active!==c)return;visible=visible.concat(result.items);total=result.total;nextOffset=result.nextOffset;drawGrid()}

function drawGrid(){const grid=$('#grid');if(!grid)return;if(!visible.length){grid.innerHTML='<div class="empty"><h2>No photos found</h2><p>Try another photo type or clear filters.</p><button class="btn" id="clear-search">Clear filters</button></div>';rendered=0}else{if(!rendered)grid.innerHTML='';grid.insertAdjacentHTML('beforeend',visible.slice(rendered).map(tile).join(''));rendered=visible.length}$('#count').textContent=fmt(total)+' '+(total===1?'photo':'photos')+(visible.length<total?' · showing '+fmt(visible.length):'');$('#more').hidden=nextOffset===null}
function gallery(c){if(c==='album'){renderAlbum();return}
 main.innerHTML='<div class="wrap">'+header(labels[c],descriptions[c])+'<div class="gallery-tools"><div class="gallery-count" id="count" aria-live="polite">Loading photos…</div>'+(c==='photobooth'?'<select id="type" aria-label="Photo type"><option value="all">All photos</option><option value="photos">Individual photos</option><option value="strips">Photo strips</option></select>':'')+'</div><div class="masonry '+(c==='photobooth'?'booth-grid':'')+'" id="grid"></div><div class="more" id="more" hidden><button class="btn" id="load-more">Load more photos</button></div></div>';
 if($('#type')){$('#type').value=filterType;$('#type').onchange=e=>{filterType=e.target.value;getPage(c,true).catch(showError)}}
 $('#load-more').onclick=async e=>{let b=e.currentTarget;b.disabled=true;try{await getPage(c,false)}finally{b.disabled=false}};getPage(c,true).catch(showError)}
const albumChapters=[
 {title:'Getting ready',ids:[17,26,53,61,110]},
 {title:'The first look',ids:[161,163,181,197,211,234]},
 {title:'Just the two of us',ids:[340,370,376,420]},
 {title:'The celebration',ids:[388,392,394,395,445,507,618,648]}
];
function albumImage(id,cls=''){let p=catalog.find(x=>x.id==='album-eng-'+id);if(!p)return '';return '<button class="album-shot '+cls+'" data-open="'+esc(p.id)+'" aria-label="View album photograph"><img src="'+esc(safeUrl(cls==='cover-photo'?(p.variants.download||p.variants.preview||p.variants.thumbnail):(p.variants.thumbnail||p.variants.preview)))+'" alt="Engagement portrait" '+(cls==='cover-photo'?'loading="eager" fetchpriority="high"':'loading="lazy"')+'></button>'}
function renderAlbum(){active='album';visible=byCol('album');let content;
content='<section class="album-cover editorial-cover"><div class="cover-text"><div class="eyebrow">19 December 2026</div><h1>Our forever<br>begins here.</h1><p>Anjuli &amp; Sanjay</p></div>'+albumImage(197,'cover-photo')+'</section>'+albumChapters.map((ch,i)=>'<section class="editorial-chapter"><div class="chapter-heading"><h2>'+ch.title+'</h2><div class="chapter-line"></div></div><div class="editorial-spread">'+ch.ids.map((id,k)=>albumImage(id,k===0?'lead':'')).join('')+'</div></section>').join('');
main.innerHTML='<div class="album-shell editorial"><div class="album-toolbar"><a class="back" href="#/">‹ All collections</a></div>'+content+'<div class="album-end"><h2>And so it begins.</h2><a class="btn" href="#/film">Watch our film</a> <button class="btn" id="album-share">Share album</button></div></div>';$('#album-share').onclick=()=>share('#/album')}
function showError(e){if(!authenticated&&!review)return;main.innerHTML='<div class="empty"><h2>Something went wrong</h2><p>'+esc(e.message)+'</p><button class="btn" id="retry">Try again</button></div>';$('#retry').onclick=route}
let filmQualityController=null,activeFilmVideo=null;
function film(){const f=byCol('film')[0];if(!f)return;const four=safeUrl(f.variants['4k']),hd=safeUrl(f.variants.hd),poster=safeUrl(f.variants.poster);
 main.innerHTML='<div class="wrap">'+header(labels.film,'Our story in motion.')+'<div class="film-wrap"><div class="video-frame"><video controls playsinline preload="metadata" id="film-player" poster="'+esc(poster)+'" src="'+esc(hd)+'" aria-label="Engagement film"></video></div><div class="film-tools"><div class="quality" role="group" aria-label="Playback quality"><span id="film-duration">1:56</span><button data-quality="hd" aria-pressed="true">1080p</button><button data-quality="4k" aria-pressed="false">2160p</button></div><div class="film-share-actions"><button class="btn" id="film-share">Share film</button><a id="film-download-hd" class="btn primary" href="'+esc(hd)+'?download=1" download>Download 1080p</a><a id="film-download" class="btn" href="'+esc(four)+'?download=1" download>Download 2160p</a></div></div><p class="film-caption">1080p is recommended for phones and smaller downloads. The 2160p master is also available (735 MB).</p><p class="film-quality-status" role="status" aria-live="polite"></p></div></div>';
 const v=$('#film-player');v.addEventListener('loadedmetadata',()=>{const secs=Math.round(v.duration);$('#film-duration').textContent=Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0')});window.FilmShare.attach({config:window.FILM_SHARE_CONFIG,button:$('#film-share')});
 activeFilmVideo=v;filmQualityController=window.FilmQuality.attach({video:v,buttons:main.querySelectorAll('[data-quality]'),urls:{hd,'4k':four},status:main.querySelector('.film-quality-status')});
}
async function loadLiveCatalog(){const data=await api('/collections');collections=data.collections||[];catalog=[];await Promise.all(collections.filter(x=>x.available).map(async c=>{const result=await api('/photos?collection='+c.id+'&limit=48');catalog.push(...result.items)}));for(let k of Object.keys(sample)){if(!photo(sample[k])){const col=k==='portrait'?'album':k==='film'?'album':k;sample[k]=byCol(col)[0]?.id||''}}}
function route(){if(filmQualityController){filmQualityController.dispose();filmQualityController=null;}if(activeFilmVideo){activeFilmVideo.pause();activeFilmVideo=null;}for(const id of ['#share-dialog','#film-share-dialog','#photo-share-dialog']){const d=$(id);if(d?.open)d.close()}ticket++;const h=location.hash.replace(/^#\/?/,'')||'home';active=h.startsWith('photo/')?'photo':h;search='';reverse=false;filterType='all';showAll=false;hiddenMode=false;albumReview=false;reviewFilter='all';if(dialog.open)dialog.close();$('.nav nav').classList.remove('open');$('.menu-button').setAttribute('aria-expanded','false');document.querySelectorAll('.nav nav a').forEach(a=>a.getAttribute('href')==='#/'+active?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));if(!review&&!authenticated&&active!=='invite'){inviteReturn=location.hash||'#/';location.hash='#/invite';return}if(active==='home')home();else if(active==='invite'){active='home';home()}else if(active==='film')film();else if(active==='photo'){let id;try{id=decodeURIComponent(h.slice('photo/'.length))}catch{id=''}let p=catalog.find(x=>x.id===id&&x.kind==='image');if(p){active=p.collection;gallery(active);const list=p.collection==='guests'?window.CurationCore.apply(byCol('guests'),groups,release,'all'):byCol(p.collection);openViewer(id,list);}else if(!review){api('/photos/'+encodeURIComponent(id)).then(item=>{catalog.push(item);active=item.collection;gallery(active);openViewer(item.id,[item])}).catch(showError)}else home()}else if(['album','guests','photobooth'].includes(active))gallery(active);else{active='home';home()}window.scrollTo(0,0)}
function openViewer(id,items){viewList=items.length?items:visible;viewIndex=viewList.findIndex(x=>x.id===id);if(viewIndex<0)return;showPhoto();if(!dialog.open){dialog.showModal();document.body.style.overflow='hidden';$('#viewer-close').focus()}}
let shareFileRequest=0,readyPhoto=null;
function showPhoto(){
 const p=viewList[viewIndex];if(!p)return;
 const old=$('#viewer-img'),img=old.cloneNode(false),a=$('#viewer-download'),full=$('#viewer-full'),detail=$('#viewer-detail'),original=$('#viewer-original'),loading=$('#viewer-loading'),stage=$('.viewer-stage'),shareButton=$('#viewer-share');
 const req=++shareFileRequest;readyPhoto=null;img.removeAttribute('src');img.hidden=true;old.replaceWith(img);a.hidden=true;full.hidden=true;original.hidden=true;shareButton.disabled=true;a.removeAttribute('href');full.removeAttribute('href');original.removeAttribute('href');
 loading.hidden=false;stage.setAttribute('aria-busy','true');$('#viewer-unavailable').hidden=true;img.alt=tagNames(p).join(', ')||'Engagement photograph';$('#viewer-title').textContent=tagNames(p).join(' · ')||labels[p.collection]||'Engagement photograph';
 $('#viewer-position').textContent=(viewIndex+1)+' / '+fmt(viewList.length);$('#prev').disabled=viewIndex===0;$('#next').disabled=viewIndex>=viewList.length-1;
 detail.textContent='Loading image…';
 const current=()=>req===shareFileRequest&&viewList[viewIndex]?.id===p.id;
 const reveal=()=>{if(!current())return;loading.hidden=true;stage.setAttribute('aria-busy','false');img.hidden=false;shareButton.disabled=false;readyPhoto={id:p.id,preview:img.src,page:Core.shareTarget(location.href,'#/photo/'+encodeURIComponent(p.id),new Set([p.id]))}};
 const setPlan=plan=>{if(!current())return;reveal();
   const o=window.PHOTO_OPTIONS?.originals?.[p.id];
   if(o&&safeUrl(o.url)&&o.bytes>0){original.href=o.url+'?download=1';original.download=o.filename;original.textContent='Download original · '+o.width+' × '+o.height+' · '+(o.bytes/1000000).toFixed(1)+' MB';original.hidden=false;
    full.href=o.url;full.hidden=false;full.textContent='Open original';}
   detail.textContent=img.naturalWidth+' × '+img.naturalHeight+' · display preview';
   if(safeUrl(p.variants.preview)){a.href=p.variants.preview+'?download=1';a.download=p.id+'-gallery.jpg';a.textContent='Download smaller JPEG';a.hidden=false;readyPhoto.jpeg=p.variants.preview;readyPhoto.filename=a.download}
 };
 const failed=()=>{if(!current())return;img.onerror=null;img.hidden=true;loading.hidden=true;stage.setAttribute('aria-busy','false');$('#viewer-unavailable').hidden=false;detail.textContent='Image unavailable. No download offered.';a.hidden=true;full.hidden=true;original.hidden=true;shareButton.disabled=true};
 function loadPreview(){
   if(!current())return;
   const url=safeUrl(p.variants.thumbnail);if(!url){failed();return}
   img.onload=()=>{if(current())setPlan(Core.downloadPlan(p,{previewReady:true}))};img.onerror=failed;img.src=url;
 }
 if(review&&safeUrl(p.variants.download)){
   const url=safeUrl(p.variants.download);
   img.onload=()=>{if(!current())return;const plan=Core.downloadPlan({...p,downloadWidth:img.naturalWidth,downloadHeight:img.naturalHeight},{highReady:true});setPlan(plan)};img.onerror=loadPreview;img.src=url;
 }else if(review)loadPreview();
 else {img.onload=()=>{if(!current())return;reveal();full.href=img.src;full.hidden=false;detail.textContent='Preview';if(safeUrl(p.variants.original)){a.href=safeUrl(p.variants.original)+'?download=1';a.download=p.filename||p.id;a.textContent='Download original';a.hidden=false}};img.onerror=failed;img.src=safeUrl(p.variants.preview||p.variants.thumbnail)}

}

function move(n){const idx=viewIndex+n;if(idx>=0&&idx<viewList.length){viewIndex=idx;showPhoto()}}
async function share(path){
 const d=$('#share-dialog');let url;
 try{url=Core.shareTarget(location.href,path,new Set(catalog.filter(x=>x.kind==='image').map(x=>x.id)))}catch(e){toast('This link is unavailable.');return}
 url=window.GalleryAnalytics?.shareLink(url)||url;window.GalleryAnalytics?.record('share_sheet_open');
 const u=new URL(url),local=Boolean(window.LOCAL_SYNTHETIC_QA)||u.protocol==='file:'||['localhost','127.0.0.1','[::1]'].includes(u.hostname);
 $('#share-address').value=local?'':url;$('#share-note').textContent=local?'Local review: no shareable guest URL. Destination preview: '+u.hash+'. No messages are sent.':'Anyone with the current gallery link can view it. Forwarding and downloaded copies cannot be revoked. ';
 $('#copy-link').disabled=local;$('#native-share').disabled=local||!navigator.share;
 $('#copy-link').onclick=async()=>{if(local)return;try{await navigator.clipboard.writeText(url);window.GalleryAnalytics?.record('share_link_copy');$('#share-note').textContent='Link copied. Anyone with it can view the current gallery.'}catch{$('#share-address').focus();$('#share-address').select();$('#share-note').textContent='Copy the selected link manually.'}};
 $('#share-address').onclick=e=>e.target.select();
 $('#native-share').onclick=async()=>{if(local||!navigator.share)return;try{await navigator.share({title:'Anjuli & Sanjay · Engagement',url});window.GalleryAnalytics?.record('native_share_handoff')}catch(e){if(e.name!=='AbortError')$('#share-note').textContent='Device sharing unavailable; use Copy link or copy the selected link.'}};
 if(!d.open)d.showModal()
}

main.addEventListener('error',e=>{if(e.target.tagName==='IMG'&&e.target.closest('.thumb')){e.target.closest('.thumb').classList.add('media-unavailable');e.target.hidden=true}},true);
main.addEventListener('click',e=>{const o=e.target.closest('[data-open]');if(o)openViewer(o.dataset.open,active==='album'?byCol('album'):visible);if(e.target.id==='clear-search'){search='';filterType='all';showAll=false;gallery(active)}});
$('#viewer-close').onclick=()=>dialog.close();$('#prev').onclick=()=>move(-1);$('#next').onclick=()=>move(1);$('#share-close').onclick=()=>$('#share-dialog').close();
window.PhotoShare?.attach({button:$('#viewer-share'),getPhoto:()=>readyPhoto,config:{...window.PHOTO_OPTIONS,mediaOrigin:window.GALLERY_MEDIA.origin,synthetic:window.LOCAL_SYNTHETIC_QA}});if(!window.PhotoShare)$('#viewer-share').onclick=()=>{if(readyPhoto)share('#/photo/'+encodeURIComponent(readyPhoto.id))};

dialog.addEventListener('close',()=>{shareFileRequest++;readyPhoto=null;document.body.style.overflow='';if(reviewFilter!=='all'&&$('#grid')){const y=window.scrollY;getPage(active,true).then(()=>window.scrollTo(0,y)).catch(showError)}});document.addEventListener('keydown',e=>{if(dialog.open&&!['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)&&!$('#share-dialog').open&&!$('#photo-share-dialog')?.open){if(e.key==='ArrowLeft')move(-1);if(e.key==='ArrowRight')move(1)}});let touchX;$('.viewer-stage').addEventListener('touchstart',e=>touchX=e.changedTouches[0].clientX,{passive:true});$('.viewer-stage').addEventListener('touchend',e=>{const dx=e.changedTouches[0].clientX-touchX;if(Math.abs(dx)>60)move(dx<0?1:-1)},{passive:true});
$('.menu-button').onclick=()=>{const nav=$('.nav nav'),open=nav.classList.toggle('open');$('.menu-button').setAttribute('aria-expanded',String(open))};
$('#share-site').onclick=()=>share('#/');$('#invite-link').textContent='Sign out';if(review)$('#invite-link').hidden=true;$('#invite-link').onclick=async()=>{if(review){inviteReturn=location.hash||'#/';location.hash='#/invite'}else{await api('/session',{method:'DELETE'});authenticated=false;inviteReturn='#/';location.hash='#/invite'}};
async function init(){if(review){catalog=window.REVIEW_CATALOG?.items||[];if(!catalog.length)throw Error('The review catalog is not available.');authenticated=true}else{authenticated=(await api('/session')).authenticated;if(authenticated)await loadLiveCatalog()}window.addEventListener('hashchange',route);route()}init().catch(showError)
