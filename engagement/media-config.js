'use strict';
(function(){
  const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  const origin=local?'http://127.0.0.1:4184':'https://sanjuli-guest-media.sanjaysrai.workers.dev';
  // Only generated, exact selected catalogue paths may be used.
  const paths=new Set(window.REVIEW_CATALOG.items.flatMap(p=>Object.values(p.variants)));
  const url=(p,download=false)=>paths.has(p)?origin+p+(download?'?download=1':''):'';
  window.GALLERY_MEDIA={local,origin,url,paths,siteBase:new URL('/engagement/',location.origin).href};
  for(const item of window.REVIEW_CATALOG.items)
    for(const [k,p] of Object.entries(item.variants)) item.variants[k]=url(p);
  for(const [id,o] of Object.entries(window.PHOTO_OPTIONS?.originals||{}))o.url=url(o.url);
})();
