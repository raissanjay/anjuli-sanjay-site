/* Share an actual JPEG separately from a page URL. No name or review-state access. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PhotoShare=api})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 const MAX_BYTES=40*1024*1024;
 const jpeg=b=>{let a=new Uint8Array(b);return a.length>=3&&a[0]===255&&a[1]===216&&a[2]===255};
 function sameOrigin(href,path){const u=new URL(path,href),o=new URL(href);if(!['http:','https:'].includes(u.protocol)||u.origin!==o.origin||u.username||u.password)throw Error('Unsafe media URL');return u.href}
 function mediaUrl(href,path,origin){const u=new URL(path,href);if(u.origin!==origin||u.username||u.password||u.search||u.hash||!/^\/public\/v7\/media\/[a-zA-Z0-9_-]+\/(?:preview|thumbnail|original)$/.test(u.pathname))throw Error('Unsafe media URL');return u.href}
 function allowed(nav,f){try{return Boolean(nav.share&&nav.canShare?.({files:[f]}))}catch{return false}}
 function attach({button,getPhoto,config={},doc=window.document,nav=window.navigator,href=window.location.href}){
  if(!button)return;let dlg=doc.querySelector('#photo-share-dialog');
  if(!dlg){dlg=doc.createElement('dialog');dlg.id='photo-share-dialog';dlg.setAttribute('aria-label','Share photograph');dlg.innerHTML='<div class="film-share-inner"><button class="film-share-close" aria-label="Close photo sharing">×</button><h2>Share this photo</h2><section><h3>Send the actual image</h3><p>Share a smaller gallery-quality JPEG attachment so the recipient receives the picture itself, not a gallery link. Messaging apps may compress it.</p><div class="film-share-actions"><a class="btn download-photo-file" download>Download smaller JPEG</a><button class="btn prepare-photo-file">Prepare JPEG</button><button class="btn primary native-photo-file" hidden>Share JPEG file</button></div><p class="photo-file-status" aria-live="polite"></p></section><section><h3>Share a photo link</h3><div class="film-link-preview"><img alt=""><div><strong>Engagement photograph</strong><small class="photo-preview-description"></small></div></div><p class="photo-link-note"></p><label class="film-link-label">Photo link<input class="photo-url" readonly></label><div class="film-share-actions"><button class="btn primary copy-photo-link">Copy photo link</button><button class="btn native-photo-link">Share link on device</button></div></section><p class="photo-share-privacy"></p><p class="photo-share-status" aria-live="polite"></p></div>';doc.body.append(dlg)}
  const $=s=>dlg.querySelector(s);let gen=0,prepared=null,selected=null;
  const local=Boolean(config.synthetic)||['localhost','127.0.0.1','[::1]'].includes(new URL(href).hostname);
  const status=s=>$('.photo-share-status').textContent=s,fileStatus=s=>$('.photo-file-status').textContent=s;
  const reset=()=>{gen++;prepared=null;$('.native-photo-file').hidden=true;$('.prepare-photo-file').disabled=false;fileStatus('');status('')};
  dlg.onclose=reset;$('.film-share-close').onclick=()=>dlg.close();
  button.onclick=()=>{const p=getPhoto();if(!p)return;reset();selected=p;globalThis.GalleryAnalytics?.record('share_sheet_open',{media:p.id});
   const route=config.previewPages?.[p.id];const page=route?sameOrigin(href,route):p.page;
   $('.photo-url').value=globalThis.GalleryAnalytics?.shareLink(page)||page;$('.film-link-preview img').src=mediaUrl(href,p.preview,config.mediaOrigin);
   $('.photo-preview-description').textContent=route?'Dedicated photo page · Preview example':'Gallery page link · Image preview not guaranteed';
   $('.photo-link-note').textContent=route?'This dedicated page has photo-specific metadata. Chat apps decide whether they display the preview.':'This link opens the selected photo in the gallery. Its hash route does not provide photo-specific server metadata.';
   const a=$('.download-photo-file'),prep=$('.prepare-photo-file');a.hidden=!p.jpeg;prep.hidden=!p.jpeg;
   if(p.jpeg){a.href=mediaUrl(href,p.jpeg,config.mediaOrigin)+'?download=1';a.download=p.filename;}else{a.removeAttribute('href');fileStatus('No verified gallery-quality JPEG available for this image.')}
   $('.native-photo-link').disabled=local||!nav.share;$('.copy-photo-link').textContent=local?'Copy local test link':'Copy photo link';
   $('.photo-share-privacy').textContent=local?(config.synthetic?'Synthetic QA only. Device sharing is disabled; nothing is sent.':'Local review only. Device sharing is disabled; nothing is sent.'):'The link follows the gallery audience policy. Recipients can save and forward JPEG attachments independently of the site. Link-preview images may be cached.';
   dlg.showModal();
  };
  $('.photo-url').onclick=e=>e.target.select();
  $('.copy-photo-link').onclick=async()=>{try{await nav.clipboard.writeText($('.photo-url').value);globalThis.GalleryAnalytics?.record('share_link_copy',{media:selected.id});status('Photo link copied.'+(local?' Local test only.':''))}catch{$('.photo-url').focus();$('.photo-url').select();status('Select and copy the link manually.')}};
  $('.native-photo-link').onclick=async()=>{if(local||!nav.share)return;try{await nav.share({url:$('.photo-url').value,title:'Engagement photograph'});globalThis.GalleryAnalytics?.record('native_share_handoff',{media:selected.id});status('Link handed to device sharing. Delivery is not confirmed.')}catch(e){if(e.name!=='AbortError')status('Use Copy photo link instead.')}};
  $('.prepare-photo-file').onclick=async()=>{const p=selected,token=++gen;prepared=null;$('.native-photo-file').hidden=true;$('.prepare-photo-file').disabled=true;fileStatus('Preparing gallery-quality JPEG…');
   try{const r=await fetch(mediaUrl(href,p.jpeg,config.mediaOrigin),{credentials:'omit'});if(!r.ok||(r.headers.get('content-type')||'').split(';')[0].toLowerCase()!=='image/jpeg'||Number(r.headers.get('content-length'))>MAX_BYTES)throw Error('JPEG unavailable');
    const reader=r.body.getReader(),chunks=[];let size=0;while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>MAX_BYTES){await reader.cancel();throw Error('Too large')}chunks.push(value)}
    const f=new File(chunks,p.filename,{type:'image/jpeg'});if(!jpeg(await f.slice(0,3).arrayBuffer()))throw Error('Not a JPEG');if(token!==gen||!dlg.open)return;prepared=f;globalThis.GalleryAnalytics?.record('file_prepared',{media:p.id,variant:'preview'});
    if(local)fileStatus((config.synthetic?'Synthetic JPEG ready · ':'JPEG ready · ')+f.size+' bytes. Device sharing intentionally disabled.');
    else if(allowed(nav,f)){$('.native-photo-file').hidden=false;fileStatus('JPEG ready. Tap Share JPEG file.')}
    else fileStatus('JPEG ready. This browser cannot share attachments directly; download and attach it manually.');
   }catch{if(token===gen&&dlg.open)fileStatus('Could not prepare the JPEG. Use Download smaller JPEG instead.')}finally{if(token===gen&&dlg.open)$('.prepare-photo-file').disabled=false}
  };
  $('.native-photo-file').onclick=async()=>{if(local||!prepared||!allowed(nav,prepared))return;try{await nav.share({files:[prepared]});globalThis.GalleryAnalytics?.record('native_share_handoff',{media:selected.id,variant:'preview'});fileStatus('JPEG handed to device sharing. Delivery is not confirmed.')}catch(e){if(e.name!=='AbortError')fileStatus('Download the JPEG and attach it manually.')}};
 }
 return {sameOrigin,mediaUrl,jpeg,allowed,attach};
});
