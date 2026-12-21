const CACHE = 'liguria-v3';
const ASSETS = [
  './index.html','./style.css?v=3','./flashcards.css?v=3','./vocabulary.js?v=3',
  './app.js?v=3','./flashcards.js?v=3','./books/starter.json'
];
const absolute = path => new URL(path,self.location.href).href;
const urls = new Set(ASSETS.map(absolute));
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await cache.addAll(ASSETS.map(path=>new Request(absolute(path),{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  await self.clients.claim();
  await Promise.all(['liguria-v1','liguria-v2'].map(name=>caches.delete(name)));
})()));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET') return;
  const url=new URL(event.request.url);
  if(event.request.mode==='navigate') url.search='';
  const target=url.href===absolute('./')?absolute('./index.html'):url.href;
  if(!urls.has(target)) return;
  event.respondWith(caches.open(CACHE).then(async cache=>await cache.match(target)||fetch(event.request)));
});
