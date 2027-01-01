'use strict';
(function(){
 const analytics=document.createElement('script');analytics.src=new URL('analytics.js?v=8.2',document.currentScript.src).href;document.head.append(analytics);
 const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname), origin=local?'http://127.0.0.1:4184':'https://sanjuli-guest-media.sanjaysrai.workers.dev';
 const url=p=>/^\/public\/v7\/media\/[a-zA-Z0-9_-]+\/(?:preview|original|poster|4k|hd)$/.test(p)?origin+p:'';
 for(const e of document.querySelectorAll('[data-media]'))e.src=url(e.dataset.media);
 for(const e of document.querySelectorAll('[data-poster]'))e.poster=url(e.dataset.poster);
 for(const e of document.querySelectorAll('[data-download]'))e.href=url(e.dataset.download)+'?download=1';
 const b=document.querySelector('#standalone-hd'),v=document.querySelector('#standalone-film');
 if(b&&v)b.onclick=()=>{const hd=b.getAttribute('aria-pressed')!=='true', t=v.currentTime, playing=!v.paused;v.pause();v.src=url('/public/v7/media/engagement-film/'+(hd?'hd':'4k'));v.addEventListener('loadedmetadata',()=>{v.currentTime=Math.min(t,v.duration||t);if(playing)v.play().catch(()=>{})},{once:true});b.setAttribute('aria-pressed',String(hd));b.textContent=hd?'Return to 2160p':'1080p fallback'};
})();
