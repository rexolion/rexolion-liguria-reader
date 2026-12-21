'use strict';
const $=id=>document.getElementById(id), KEY='liguria.reader.v1', WORD=/[\p{L}\p{M}]+/gu;
const normalize=s=>s.normalize('NFC').toLocaleLowerCase('sr-Latn');
const words=s=>Array.from(s.matchAll(WORD),m=>m[0]);
const archive=[['Zona Zamfirova','Stevan Sremac','2026-11-18'],['Derviš i smrt','Meša Selimović','2026-11-19'],['Prvi put s ocem na jutrenje','Laza Lazarević','2026-11-20'],['Koštana','Borisav Stanković','2026-12-08'],['Vođa','Radoje Domanović','2026-12-10'],['Jazavac pred sudom','Petar Kočić','2026-12-11']];
let state={books:{},progress:{},settings:{translations:true,size:22,dark:false},seeded:false}, current=null, active=null,pinned=false, scrollTimer, restoring=false;
function message(t){$('status').textContent=t;}
try{const saved=JSON.parse(localStorage.getItem(KEY)||'null');if(saved)state={...state,...saved,settings:{...state.settings,...saved.settings}};}catch(e){message('Could not read saved library. Your original stored data has not been modified.');}
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));return true;}catch(e){message('Storage unavailable or full. Export a backup to keep your changes.');return false;}}
function validate(b){if(!b||b.version!==1||typeof b.id!=='string'||! /^[a-z0-9][a-z0-9-]{0,100}$/.test(b.id)||typeof b.title!=='string'||!b.title.trim()||typeof b.author!=='string'||!b.author.trim()||typeof b.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(b.date)||!Array.isArray(b.blocks)||!b.blocks.length||!b.glossary||typeof b.glossary!=='object'||Array.isArray(b.glossary))throw Error('Invalid Liguria book (version 1 required).');
const glossary=Object.create(null);for(const [k,v] of Object.entries(b.glossary))if(typeof v==='string'&&v.trim())glossary[normalize(k)]=v.trim();let count=0,missing=0;const absent=new Set();const blocks=b.blocks.map(x=>{if(!x||typeof x.text!=='string'||!x.text.trim()||!['heading','prose','dialogue','voice','practice','note'].includes(x.type))throw Error('Invalid paragraph.');const text=x.text.normalize('NFC');const overrides=Object.create(null);if(x.overrides&&typeof x.overrides==='object')for(const [k,v] of Object.entries(x.overrides))if(/^\d+$/.test(k)&&typeof v==='string'&&v.trim())overrides[k]=v.trim();return{type:x.type,text,overrides};});
for(const block of [{text:b.title},{text:b.author},...blocks])words(block.text).forEach((w,i)=>{count++;if(!(block.overrides?.[i]||glossary[normalize(w)])){missing++;absent.add(w);}});return {book:{version:1,id:b.id,title:b.title.normalize('NFC'),author:b.author.normalize('NFC'),date:b.date,blocks,glossary},count,missing,absent:[...absent]};}
function importBook(b,{seed=false}={}){const v=validate(b);state.books[v.book.id]=v.book;if(seed&&!state.progress[v.book.id])state.progress[v.book.id]={done:true,ratio:1};return v;}
function download(name,data){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function renderLibrary(){const list=$('books');list.replaceChildren();const entries=Object.values(state.books).sort((a,b)=>b.date.localeCompare(a.date));$('count').textContent=entries.length+' books · '+entries.filter(b=>state.progress[b.id]?.done).length+' read';if(!entries.length)list.append(el('p','note','Import your first book to get started.'));for(const b of entries){const p=state.progress[b.id]||{};const row=el('div','book'),left=el('div'),button=el('button','open'),title=el('h3','',b.title);button.append(title,el('small','',b.author+' · '+b.date));button.onclick=()=>openBook(b.id);left.append(button);const a=el('div','book-actions');a.append(el('span','read-tag',p.done?'Read':p.ratio>0?Math.round(p.ratio*100)+'%':'New'));const read=el('button','',p.ratio>0&&!p.done?'Continue':'Read');read.onclick=()=>openBook(b.id);const del=el('button','quiet','Remove');del.setAttribute('aria-label','Remove '+b.title);del.onclick=()=>{if(confirm('Remove '+b.title+' from this device?')){delete state.books[b.id];delete state.progress[b.id];save();renderLibrary();}};a.append(read,del);row.append(left,a);list.append(row);}const h=$('archive');h.replaceChildren();for(const [t,a,d] of archive)h.append(el('li','',t+' · '+a+' · '+d));}
function glossText(node,text,book,overrides={}) {
  let pos=0,i=0;
  for (const m of text.matchAll(WORD)) {
    node.append(document.createTextNode(text.slice(pos,m.index)));
    const gloss=overrides[i++]||book.glossary[normalize(m[0])]||'';
    const span=el('span','word'+(gloss?'':' missing'),m[0]);
    span.dataset.gloss=gloss;
    span.dataset.offset=m.index;
    span.setAttribute('role','button');
    node.append(span);
    pos=m.index+m[0].length;
  }
  node.append(document.createTextNode(text.slice(pos)));
}
function applySettings() {
  document.body.classList.toggle('dark',!!state.settings.dark);
  document.body.classList.toggle('translations-off',!state.settings.translations);
  document.documentElement.style.setProperty('--font',state.settings.size+'px');
  $('translations').checked=state.settings.translations;
  for (const w of document.querySelectorAll('.word')) {
    w.tabIndex=0;
    w.setAttribute('aria-label',w.textContent+(state.settings.translations && w.dataset.gloss ? ', '+w.dataset.gloss : '')+', word cart');
  }
  if(!state.settings.translations) hide();
}
function openBook(id){if(current)record();hide();const b=state.books[id];if(!b)return;current=id;restoring=true;$('library').hidden=true;$('reading').hidden=false;const c=$('content');c.replaceChildren();const title=el('h1'),author=el('p','author');glossText(title,b.title,b);glossText(author,b.author,b);c.append(title,author);for(const block of b.blocks){const n=el(block.type==='heading'?'h2':'p',block.type);glossText(n,block.text,b,block.overrides);c.append(n);}const v=validate(b);if(v.missing)message(v.missing+' untranslated word occurrences: '+v.absent.slice(0,12).join(', ')+(v.absent.length>12?'…':'')+'. You can still read this book.');else message('');updateDone();applySettings();flash.opened();requestAnimationFrame(()=>{const ratio=state.progress[id]?.ratio||0;window.scrollTo(0,ratio*Math.max(0,document.documentElement.scrollHeight-innerHeight));restoring=false;updateProgress();});}
function updateDone(){const p=state.progress[current]||{};$('done').textContent=p.done?'Mark as unread':'Mark as read';$('doneHint').textContent=p.done?'Completed. Reply “done” in the scheduled ChatGPT conversation to request the next book.':'When finished, mark this book as read and reply “done” in ChatGPT.';}
function updateProgress(){const max=Math.max(0,document.documentElement.scrollHeight-innerHeight);const ratio=max?Math.min(1,Math.max(0,scrollY/max)):0;$('progressFill').style.width=ratio*100+'%';document.querySelector('.progress').setAttribute('aria-valuenow',Math.round(ratio*100));return ratio;}
function record(){if(!current||restoring)return;state.progress[current]={...state.progress[current],ratio:updateProgress()};save();}
function library(){record();hide();current=null;flash.leave();$('reading').hidden=true;$('library').hidden=false;renderLibrary();message('');window.scrollTo(0,0);}
function hide(){if(active)active.classList.remove('active');active=null;pinned=false;$('tooltip').hidden=true;}
function show(w,pin=false){if(!state.settings.translations||!w?.dataset.gloss)return;if(active)active.classList.remove('active');active=w;pinned=pin;w.classList.add('active');const t=$('tooltip');t.textContent=w.dataset.gloss;
if(pin)t.append(el('small','selection',w.classList.contains('selected')?'Added to word cart':'Removed from cart'));t.hidden=false;const r=w.getBoundingClientRect(),gap=8;let x=Math.max(8,Math.min(innerWidth-t.offsetWidth-8,r.left+(r.width-t.offsetWidth)/2));let y=r.top-t.offsetHeight-gap;if(y<8)y=r.bottom+gap;y=Math.max(8,Math.min(innerHeight-t.offsetHeight-8,y));t.style.left=x+'px';t.style.top=y+'px';}
const c=$('content');c.addEventListener('pointerover',e=>{const w=e.target.closest('.word');if(e.pointerType==='mouse'&&w&&active!==w)show(w);});c.addEventListener('pointerout',e=>{if(!pinned&&active&&e.target===active&&!active.contains(e.relatedTarget))hide();});c.addEventListener('focusin',e=>{const w=e.target.closest('.word');if(w&&!pinned)show(w);});c.addEventListener('focusout',()=>{hide();});c.addEventListener('click',e=>{const w=e.target.closest('.word');if(w && (!e.detail || !window.getSelection()?.toString())){flash.toggle(w);if(w.dataset.gloss && state.settings.translations)show(w,true);}});c.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)&&e.target.matches('.word')&&!e.repeat){e.preventDefault();e.target.click();}});document.addEventListener('keydown',e=>{if(e.key==='Escape')hide();});document.addEventListener('pointerdown',e=>{if(!e.target.closest('.word') || e.target!==active)hide();});window.addEventListener('resize',()=>{hide();if(current)updateProgress();});window.addEventListener('scroll',()=>{hide();if(current&&!restoring){updateProgress();clearTimeout(scrollTimer);scrollTimer=setTimeout(record,180);}});window.addEventListener('pagehide',record);
async function importFiles(input, wordsOnly=false) {
  const notes=[];
  record();
  for(const f of input.files) {
    try {
      const data=JSON.parse(await f.text());
      const full=data?.format==='liguria-backup';
      if(full && (!Array.isArray(data.books) || ![1,2].includes(data.version))) throw Error('Invalid library backup.');
      if(data?.format==='liguria-words' && data.version!==1) throw Error('Unsupported words backup version.');
      const vocabulary=full ? data.vocabulary : data?.format==='liguria-words' ? data.vocabulary : undefined;
      if (vocabulary!==undefined || wordsOnly || data?.format==='liguria-words' || (full && data.version===2)) {
        const incoming=Vocabulary.validate(vocabulary);
        if(full && !wordsOnly) data.books.forEach(validate);
        flash.restore(incoming);
        notes.push('Restored vocabulary');
        if(wordsOnly || !full) continue;
      }
      const items=full ? data.books : [data];
      if(full && vocabulary===undefined) items.forEach(validate);
      for(const b of items) {
        const v=importBook(b);
        notes.push('Imported '+v.book.title+(v.missing?' ('+v.missing+' missing glosses)':''));
        const p=full && data.progress?.[v.book.id];
        if(p) state.progress[v.book.id]={done:p.done===true,ratio:Math.max(0,Math.min(1,Number(p.ratio)||0))};
      }
    } catch(err) {notes.push(f.name+' — '+err.message);}
  }
  input.value='';
  if(!wordsOnly && !save()) notes.push('Changes not persisted. Export a backup.');
  if(wordsOnly) flash.openDeck();
  else {current=null;library();}
  message(notes.join(' · '));
}
$('file').onchange=e=>importFiles(e.target);
$('restoreWords').onchange=e=>importFiles(e.target,true);
$('backup').onclick=()=>{
  record();
  download('liguria-backup.json',{format:'liguria-backup',version:2,books:Object.values(state.books),
    progress:state.progress,vocabulary:flash.backup()});
};
$('export').onclick=()=>{if(current)download(current+'.json',state.books[current]);};$('back').onclick=library;$('home').onclick=e=>{e.preventDefault();library();};$('done').onclick=()=>{if(!current)return;const p=state.progress[current]||{};state.progress[current]={...p,done:!p.done};save();updateDone();};$('translations').onchange=e=>{state.settings.translations=e.target.checked;applySettings();save();};$('smaller').onclick=()=>{state.settings.size=Math.max(16,state.settings.size-1);applySettings();save();};$('larger').onclick=()=>{state.settings.size=Math.min(32,state.settings.size+1);applySettings();save();};$('theme').onclick=()=>{state.settings.dark=!state.settings.dark;applySettings();save();};
(async()=>{applySettings();renderLibrary();if(!state.seeded){try{const resp=await fetch('./books/starter.json');if(!resp.ok)throw Error('Starter books unavailable');const b=await resp.json();for(const item of b){if(!state.books[item.id])importBook(item,{seed:true});}state.seeded=true;save();renderLibrary();}catch(e){message('Starter library could not load. Import the included book JSON files manually.');}}})();
if('serviceWorker' in navigator&&window.isSecureContext)navigator.serviceWorker.register('./sw.js').catch(()=>{});
