'use strict';
(function(){
 const analytics=document.createElement('script');analytics.src=new URL('analytics.js?v=9.3',document.currentScript.src).href;document.head.append(analytics);
 const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname), origin=local?'http://127.0.0.1:4184':'https://sanjuli-guest-media.sanjaysrai.workers.dev';
 const url=p=>/^\/public\/v7\/media\/[a-zA-Z0-9_-]+\/(?:preview|original|poster|4k|hd)$/.test(p)?origin+p:'';
 for(const e of document.querySelectorAll('[data-media]'))e.src=url(e.dataset.media);
 for(const e of document.querySelectorAll('[data-poster]'))e.poster=url(e.dataset.poster);
 for(const e of document.querySelectorAll('[data-download]'))e.href=url(e.dataset.download)+'?download=1';

})();
