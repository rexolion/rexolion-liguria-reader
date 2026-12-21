const CACHE = 'liguria-v2';
const ASSETS = [
  './index.html','./style.css?v=2','./flashcards.css?v=2','./vocabulary.js?v=2',
  './app.js?v=2','./flashcards.js?v=2','./books/starter.json'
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
  await caches.delete('liguria-v1');
})()));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET') return;
  const url=new URL(event.request.url);
  if(event.request.mode==='navigate') url.search='';
  const target=url.href===absolute('./')?absolute('./index.html'):url.href;
  if(!urls.has(target)) return;
  event.respondWith(caches.open(CACHE).then(async cache=>await cache.match(target)||fetch(event.request)));
});
