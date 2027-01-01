'use strict';
const filmVideo=document.querySelector('#standalone-film');
const filmLinks=window.FilmShare.urls(location.href);
window.FilmQuality.attach({video:filmVideo,buttons:document.querySelectorAll('[data-quality]'),urls:{hd:filmLinks.shareVideo,'4k':filmLinks.video},status:document.querySelector('.film-quality-status')});
window.FilmShare.attach({config:window.FILM_SHARE_CONFIG,button:document.querySelector('#standalone-share')});
