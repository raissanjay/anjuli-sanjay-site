/* Standalone film links and explicit file sharing. No account or review-state access. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.FilmShare=api;
})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 const MAX_FILE_BYTES=64*1024*1024;
 function urls(href){
  const u=new URL(href);
  if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw Error('Use an HTTP(S) site origin');
  const local=['localhost','127.0.0.1','[::1]'].includes(u.hostname),media=(local?'http://127.0.0.1:4184':'https://sanjuli-guest-media.sanjaysrai.workers.dev')+'/public/v7/media/engagement-film/';return {page:new URL('/engagement/film/',u.origin).href,video:media+'4k',poster:media+'poster',shareVideo:media+'hd'};
 }
 function mp4Signature(data){
  const b=new Uint8Array(data);
  return b.length>=12&&String.fromCharCode(...b.slice(4,8))==='ftyp';
 }
 function fileAllowed(navigatorLike,file){
  try{return Boolean(navigatorLike.share&&navigatorLike.canShare?.({files:[file]}))}catch{return false}
 }
 function attach({config,button,document:doc=window.document,nav=window.navigator,href=window.location.href}){
  if(!config?.enabled||!button)return false;
  const local=Boolean(config.synthetic)||['127.0.0.1','localhost','[::1]'].includes(new URL(href).hostname);
  const links=urls(href);
  let dlg=doc.querySelector('#film-share-dialog');
  if(!dlg){
   dlg=doc.createElement('dialog');dlg.id='film-share-dialog';dlg.setAttribute('aria-label','Share engagement film');
   dlg.innerHTML='<div class="film-share-inner"><button class="film-share-close" aria-label="Close film sharing">×</button><h2>Share the film</h2><section><h3>Share a watch link</h3><div class="film-link-preview"><img alt="" width="1200" height="630"><div><strong class="film-link-title"></strong><small>1:56 · Watch the engagement film</small><small class="film-link-domain"></small></div></div><p>Opens the film-only page, not the photo gallery. Messaging apps decide how the link preview appears.</p><label class="film-link-label">Film link<input class="film-url" readonly></label><div class="film-share-actions"><button class="btn primary copy-film-link">Copy film link</button><button class="btn native-film-link">Share link on device</button></div></section><section><h3>Send the video itself</h3><p>Download saves the selected MP4 to your device. Choose 1080p for a smaller file or 2160p for the master. Prepare readies the 1080p MP4 for an app; preparing alone sends nothing. Recipients receive a separate copy that can be saved and forwarded.</p><div class="film-share-actions"><a class="btn primary download-film-hd" download>Download 1080p MP4</a><a class="btn download-film-file" download>Download 2160p MP4</a><button class="btn prepare-film-file">Prepare 1080p file</button><button class="btn primary native-film-file" hidden>Share video file</button></div><p class="film-file-status" aria-live="polite"></p></section><details><summary>Direct 1080p MP4 link</summary><p>This points directly to the video file. It may play or download, but does not have the film page’s preview card.</p><label class="film-link-label">Video URL<input class="film-mp4-url" readonly></label><button class="btn copy-mp4-link">Copy MP4 link</button></details><p class="film-share-privacy"></p><p class="film-share-status" aria-live="polite"></p></div>';
   doc.body.append(dlg);
  }
  const $=s=>dlg.querySelector(s);
  let prepared=null, generation=0;
  const status=message=>$('.film-share-status').textContent=message;
  const fileStatus=message=>$('.film-file-status').textContent=message;
  const copy=async(input,label)=>{try{await nav.clipboard.writeText(input.value);globalThis.GalleryAnalytics?.record('share_link_copy',{media:'engagement-film'});status(label+' copied.'+(local?' Local test link only.':''))}catch{input.focus();input.select();status('Select and copy the link manually.')}};
  const open=()=>{
   generation++;prepared=null;globalThis.GalleryAnalytics?.record('share_sheet_open',{media:'engagement-film'});
   $('.film-link-preview img').src=links.poster;
   $('.film-link-title').textContent=config.title;
   $('.film-link-domain').textContent=new URL(links.page).hostname;
   $('.film-url').value=globalThis.GalleryAnalytics?.shareLink(links.page)||links.page;
   $('.film-mp4-url').value=links.shareVideo;
   $('.copy-film-link').textContent=local?'Copy local test link':'Copy film link';
   $('.download-film-hd').href=links.shareVideo+'?download=1';
   $('.download-film-hd').download=config.synthetic?'Synthetic-Engagement-Test-1080p.mp4':'Engagement-Revision-7-1080p.mp4';
   $('.download-film-file').href=links.video+'?download=1';
   $('.download-film-file').download=config.synthetic?'Synthetic-Engagement-Test.mp4':'Engagement-Revision-7-2160p.mp4';
   $('.native-film-link').disabled=local||!nav.share;
   $('.native-film-file').hidden=true;
   $('.prepare-film-file').disabled=false;
   $('.prepare-film-file').textContent='Prepare 1080p file';
   $('.film-share-privacy').textContent=local?(config.synthetic?'Local synthetic test only. Links cannot be used by outside recipients; native sharing is disabled. No real media is included.':'Local review only. Links are not accessible to outside recipients. Native sharing is disabled; nothing is sent.'):'Anyone who can access the watch page or video URL can view the film under the current audience policy. Preview images may be cached. Forwarded files cannot be revoked. The film-only page is not a separate access restriction.';
   status('');fileStatus('');
   if(!dlg.open)dlg.showModal();
  };
  $('.film-share-close').onclick=()=>dlg.close();
  dlg.onclose=()=>{generation++;prepared=null};
  $('.copy-film-link').onclick=()=>copy($('.film-url'),'Film link');
  $('.copy-mp4-link').onclick=()=>copy($('.film-mp4-url'),'MP4 link');
  for(const field of [$('.film-url'),$('.film-mp4-url')])field.onclick=()=>field.select();
  $('.native-film-link').onclick=async()=>{if(local||!nav.share)return;try{await nav.share({title:config.title,url:$('.film-url').value});globalThis.GalleryAnalytics?.record('native_share_handoff',{media:'engagement-film'});status('Link handed to the device share interface. Delivery is not confirmed.')}catch(e){if(e.name!=='AbortError')status('Use Copy film link instead.')}};
  $('.prepare-film-file').onclick=async()=>{
   const token=++generation;prepared=null;$('.prepare-film-file').disabled=true;$('.native-film-file').hidden=true;fileStatus('Preparing the 1080p file…');
   try{
    const response=await fetch(links.shareVideo,{credentials:'omit'});
    if(!response.ok)throw Error('Video unavailable');
    const type=(response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
    const size=Number(response.headers.get('content-length'));
    if(type!=='video/mp4'||(size>MAX_FILE_BYTES))throw Error('Unexpected file type or size');
    // Bound memory even if a server omits Content-Length.
    const reader=response.body.getReader(),chunks=[];let length=0;
    while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>MAX_FILE_BYTES){await reader.cancel();throw Error('Video exceeds in-browser sharing limit')}chunks.push(value)}
    const file=new File(chunks,'Engagement-Revision-7-1080p.mp4',{type:'video/mp4'});
    if(!mp4Signature(await file.slice(0,12).arrayBuffer()))throw Error('Invalid MP4');
    if(token!==generation||!dlg.open)return;
    prepared=file;globalThis.GalleryAnalytics?.record('file_prepared',{media:'engagement-film',variant:'hd'});
    const sizeLabel=(file.size/1024/1024).toFixed(2)+' MB';
    if(local){fileStatus((config.synthetic?'Synthetic MP4 ready · ':'MP4 ready · ')+sizeLabel+'. Native file sharing is intentionally disabled; use Download 1080p MP4 to test saving.')}
    else if(fileAllowed(nav,file)){$('.native-film-file').hidden=false;fileStatus('Video ready · '+sizeLabel+'. Tap Share video file.')}
    else fileStatus('Video ready · '+sizeLabel+'. This browser cannot share the file directly. Use Download 1080p MP4 and attach it in your messaging app.');
   }catch(e){if(token===generation&&dlg.open)fileStatus('Could not prepare the MP4. Use Download 1080p MP4 or the film link instead.')}
   finally{if(token===generation&&dlg.open){$('.prepare-film-file').disabled=false;$('.prepare-film-file').textContent='Prepare 1080p file again'}}
  };
  $('.native-film-file').onclick=async()=>{if(local||!prepared||!fileAllowed(nav,prepared))return;try{await nav.share({files:[prepared]});globalThis.GalleryAnalytics?.record('native_share_handoff',{media:'engagement-film',variant:'hd'});fileStatus('File handed to the device share interface. Delivery is not confirmed.')}catch(e){if(e.name!=='AbortError')fileStatus('File sharing unavailable. Download the MP4 and attach it manually.')}};
  button.onclick=open;
  return true;
 }
 return {urls,mp4Signature,fileAllowed,MAX_FILE_BYTES,attach};
});
