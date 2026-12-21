'use strict';
const flash = (() => {
  const V = Vocabulary, STORAGE='liguria.words.v1';
  let data=V.empty(), broken=false, transient=false, noticeTimer, cartBook=null;
  let queue=[], practice=false, cloze=false, flipped=false, exampleIndex=0, reviewed=0;
  let spans=new WeakMap();
  const count=(n,thing)=>n+' '+thing+(n===1?'':'s');
  const setText=(id,value)=>$(id).textContent=value;
  const field=(tag,cls,text)=>{
    const n=el(tag,cls,text);
    n.lang='sr-Latn';
    return n;
  };
  function button(label,fn,css='') {
    const b=el('button',css,label);
    b.type='button';
    b.onclick=fn;
    return b;
  }
  function focus(node) {
    node.tabIndex=-1;
    node.focus({preventScroll:true});
  }
  function notify(text) {
    clearTimeout(noticeTimer);
    const t=$('notice');
    t.hidden=false;
    t.textContent=text;
    noticeTimer=setTimeout(()=>{t.hidden=true;},3400);
  }
  function load(raw) {
    data=raw===null?V.empty():V.validate(JSON.parse(raw));
    broken=false;
  }
  try { load(localStorage.getItem(STORAGE)); }
  catch {
    broken=true;
    $('wordWarning').hidden=false;
  }
  function saveWords(next) {
    data=next;
    try {
      if(broken) throw Error();
      localStorage.setItem(STORAGE,JSON.stringify(next));
      transient=false;
      $('wordWarning').hidden=true;
    } catch {
      transient=true;
      $('wordWarning').hidden=false;
    }
    refreshCounts();
  }
  function entries() { return data.cart.filter(x=>!cartBook || x.bookId===cartBook); }
  function refreshCounts() {
    const due=V.due(data.cards).length;
    setText('deckCount',data.cards.length ? count(data.cards.length,'card')+' · '+due+' due' : 'One deck for all your books');
    for (const id of ['pending','deckCart']) {
      $(id).hidden=!data.cart.length;
      setText(id,'Review word carts ('+data.cart.length+')');
    }
    if(current) {
      const n=data.cart.filter(x=>x.bookId===current).length;
      setText('cartCount',n);
      $('finishCart').hidden=!n;
      $('done').classList.toggle('primary',!n);
      setText('finishCart','Review '+count(n,'selection'));
    }
  }
  function exampleFor(w) {
    if(!spans.has(w)) {
      const b=state.books[current];
      const info=V.context(w.parentNode.textContent,Number(w.dataset.offset));
      spans.set(w,{word:w.textContent,gloss:w.dataset.gloss,bookId:b.id,title:b.title,author:b.author,...info});
    }
    return spans.get(w);
  }
  function select(w,on) {
    w.classList.toggle('selected',on);
    w.setAttribute('aria-pressed',String(on));
  }
  function syncSelections() {
    if(!current) return;
    const selected=data.cart.filter(x=>x.bookId===current);
    const forms=new Set(selected.map(x=>x.word)), places=new Set(selected.map(V.location));
    for(const w of $('content').querySelectorAll('.word')) {
      select(w,forms.has(w.textContent) && places.has(V.location(exampleFor(w))));
    }
  }
  function opened() {
    spans=new WeakMap();
    refreshCounts();
    syncSelections();
  }
  function toggle(w) {
    const e=exampleFor(w), id=V.location(e);
    const kept=data.cart.filter(x=>V.location(x)!==id);
    const added=kept.length===data.cart.length;
    if(added) kept.push({...e,meaning:e.gloss});
    saveWords({...data,cart:kept});
    select(w,added);
    setText('wordStatus',e.word+(added?' added to word cart':' removed from word cart'));
    if(added && !e.gloss) openCart(current);
  }
  function sentence(e,blank=false) {
    const p=field('p','sentence');
    const end=e.offset+e.word.length;
    const mask=s=>blank?s.replace(WORD,word=>normalize(word)===normalize(e.word)?'____':word):s;
    p.append(mask(e.sentence.slice(0,e.offset)),el('mark','',blank?'____':e.word),mask(e.sentence.slice(end)));
    return p;
  }
  function source(e) { return field('small','source',e.title+' · '+e.author); }
  function openCart(bookId) {
    hide();
    cartBook=bookId;
    renderCart();
    $('cart').showModal();
    $('cartRows').scrollTop=0;
    const missing=$('cartRows').querySelector('input:invalid');
    if(missing) missing.focus();
  }
  function updateCartFooter() {
    const items=entries();
    const deck=new Set(data.cards.map(V.key));
    const newCards=new Set(items.filter(x=>x.meaning.trim() && !deck.has(V.key(x))).map(V.key));
    const missing=items.some(x=>!x.meaning.trim());
    $('addCards').disabled=missing || !items.length;
    setText('addCards',items.length && !newCards.size && !missing?'Merge into deck':'Add all to deck');
    let note=missing?'Enter a translation for each word.':items.length?count(newCards.size,'new card')+
      (items.length>newCards.size?' · Matching cards keep their schedule.':''):'';
    if(transient || broken) note='Storage full or unavailable. Export your words before leaving.';
    setText('cartNote',note);
  }
  function renderCart() {
    const rows=$('cartRows'), list=entries();
    setText('cartSubtitle',(cartBook?state.books[cartBook].title:'All books')+' · '+count(list.length,'selection'));
    rows.replaceChildren();
    if(!list.length) rows.append(el('p','note','Select a word while reading to save its translation and sentence here.'));
    list.forEach((e,i)=>{
      const row=el('div','entry');
      const first=el('div','entry-head');
      const remove=button('Remove',()=>{
        saveWords({...data,cart:data.cart.filter(x=>x!==e)});
        syncSelections();
        renderCart();
        const buttons=rows.querySelectorAll('button');
        (buttons[Math.min(i,buttons.length-1)] || $('closeCart')).focus();
      },'text-action');
      remove.setAttribute('aria-label','Remove '+e.word+' from cart');
      first.append(field('strong','term',e.word),remove);
      const input=el('input','meaning');
      input.setAttribute('aria-label','English translation of '+e.word);
      input.placeholder='Add an English meaning';
      input.required=true;
      input.value=e.meaning;
      input.oninput=()=>{
        e.meaning=input.value;
        saveWords(data);
        updateCartFooter();
      };
      row.append(first,input,sentence(e));
      if(!cartBook) row.append(source(e));
      rows.append(row);
    });
    updateCartFooter();
  }
  function addCards() {
    const before=data.cards.length;
    saveWords(V.commitCart(data,cartBook));
    $('cart').close();
    setText('wordStatus','');
    syncSelections();
    if(!$('deck').hidden) renderDeck();
    const diff=data.cards.length-before;
    if(!transient) notify(diff?count(diff,'card')+' added to Flashcards.':'Saved to existing cards. Review dates kept.');
  }
  function leave() {
    $('deck').hidden=$('study').hidden=true;
    queue=[];
    refreshCounts();
  }
  function openDeck() {
    record();
    hide();
    current=null;
    message('');
    queue=[];
    $('library').hidden=$('reading').hidden=$('study').hidden=true;
    $('deck').hidden=false;
    $('search').value='';
    $('wordList').open=false;
    renderDeck();
    window.scrollTo(0,0);
    focus($('deckTitle'));
  }
  function scheduleLabel(due) {
    if(due<=Date.now()) return 'Due now';
    return 'Due '+new Date(due).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
  }
  function renderStats() {
    const n=data.cards.length, due=V.due(data.cards).length;
    setText('deckStats',count(n,'card')+' · '+due+' due'+(n && !due?' · Next review '+new Date(Math.min(...data.cards.map(c=>c.due))).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):''));
    setText('reviewDue','Review due ('+due+')');
    $('reviewDue').disabled=!due;
    $('emptyDeck').hidden=!!n;
    $('studyOptions').hidden=$('wordList').hidden=!n;
    $('wordsBackup').disabled=!n && !data.cart.length;
  }
  function renderDeck() {
    refreshCounts();
    renderStats();
    renderList();
  }
  function renderList() {
    if(!$('wordList').open) {
      $('cards').replaceChildren();
      return;
    }
    const query=normalize($('search').value.trim()), container=$('cards');
    const filtered=data.cards.filter(c=>!query || [c.word,c.meaning,...c.examples.map(e=>e.title+' '+e.author)].some(s=>normalize(s).includes(query)));
    container.replaceChildren();
    if(!filtered.length)container.append(el('p','note','No matching cards.'));
    for(const c of filtered.reverse()) {
      const row=el('details','card-row'), label=el('summary');
      label.append(field('strong','term',c.word),el('span','gloss',c.meaning),el('small','source',c.reviews?scheduleLabel(c.due):'New'));
      row.append(label);
      for(const e of c.examples) row.append(sentence(e),source(e));
      const remove=button('Delete card',()=>{
        if(!confirm('Delete the card for “'+c.word+'” and its review history?')) return;
        saveWords({...data,cards:data.cards.filter(x=>x!==c)});
        renderDeck();
        $('search').focus();
      },'text-action');
      row.append(remove);
      container.append(row);
    }
  }
  function start(all) {
    practice=all;
    cloze=document.querySelector('input[name="mode"]:checked').value==='form';
    queue=all?[...data.cards]:V.due(data.cards);
    if(all) {
      for(let i=queue.length-1;i>0;i--) {
        const j=Math.floor(Math.random()*(i+1));
        [queue[i],queue[j]]=[queue[j],queue[i]];
      }
    }
    reviewed=0;
    $('deck').hidden=true;
    $('study').hidden=false;
    next();
  }
  function intervalText(ms) {
    return ms<86400000 ? ms/60000+' min' : count(ms/86400000,'day');
  }
  function next() {
    flipped=false;
    const q=$('question'), buttons=$('answers');
    q.replaceChildren();
    buttons.replaceChildren();
    window.scrollTo(0,0);
    setText('remaining',(practice?'Practice':'Due review')+' · '+queue.length+' left');
    if(!queue.length) {
      const heading=el('h2','',practice?'Practice complete':'Review complete');
      q.append(heading,el('p','note',count(reviewed,'answer')+' checked.'));
      if(!practice && data.cards.length) {
        const soonest=data.cards.reduce((a,b)=>a.due<b.due?a:b);
        const label=el('p','note','Next card · '+scheduleLabel(soonest.due));
        label.id='nextDue';
        q.append(label);
        const resume=button('Review due',()=>start(false),'primary');
        resume.id='resume';
        resume.hidden=!V.due(data.cards).length;
        buttons.append(resume);
      }
      buttons.append(button('Back to deck',openDeck,'primary'));
      setText('shortcuts','');
      focus(heading);
      return;
    }
    const card=queue[0];
    exampleIndex=card.reviews%card.examples.length;
    const e=card.examples[exampleIndex];
    const prompt=el('h2','eyebrow',cloze?'Which Serbian word fits?':'What does this mean?');
    q.append(prompt);
    if(cloze) {
      q.append(sentence(e,true),el('p','cue',card.meaning));
    } else if(data.cards.some(c=>c!==card && normalize(c.word)===normalize(card.word))) {
      // A bare Serbian prompt would be ambiguous when two senses share a spelling.
      q.append(field('div','target',e.word),sentence(e));
    } else {
      q.append(field('div','target',e.word));
      const hint=button('Show sentence',()=>{
        hint.replaceWith(sentence(e),source(e));
        $('reveal').focus({preventScroll:true});
      },'text-action');
      hint.id='hint';
      q.append(hint);
    }
    const reveal=button('Show answer',showAnswer,'primary');
    reveal.id='reveal';
    buttons.append(reveal);
    setText('shortcuts','Space to show the answer');
    focus(prompt);
  }
  const grades=['Again','Hard','Good','Easy'];
  function showAnswer() {
    if(!queue.length || flipped) return;
    flipped=true;
    const card=queue[0], e=card.examples[exampleIndex], q=$('question');
    const answer=field('h2','target',e.word);
    q.replaceChildren(answer,el('p','definition',card.meaning),sentence(e),source(e));
    if(card.examples.length>1) {
      const another=button('Another sentence',()=>{
        exampleIndex=(exampleIndex+1)%card.examples.length;
        const item=card.examples[exampleIndex];
        q.querySelector('.sentence').replaceWith(sentence(item));
        q.querySelector('.source').replaceWith(source(item));
        answer.textContent=item.word;
      },'text-action');
      q.append(another);
    }
    const buttons=$('answers');
    buttons.replaceChildren();
    if(practice) {
      buttons.append(button('Try again',()=>grade(0)),button('Got it',()=>grade(1),'primary'));
      setText('shortcuts','1 to repeat · 2 to continue · No schedule changes');
    } else {
      grades.forEach((name,i)=>{
        const b=button(name,()=>grade(i),i===2?'primary':'');
        b.append(el('small','',intervalText(V.interval(card,name))));
        buttons.append(b);
      });
      setText('shortcuts','1–4 to rate · Use Again if you needed the answer');
    }
    focus(answer);
    if(buttons.getBoundingClientRect().bottom>innerHeight) buttons.scrollIntoView({block:'end'});
  }
  function grade(i) {
    if(!flipped || !queue.length || i<0 || i>(practice?1:3)) return;
    const card=queue.shift();
    reviewed++;
    if(practice) {
      if(i===0) queue.push(card);
    } else {
      const rated=V.rate(card,grades[i]);
      saveWords({...data,cards:data.cards.map(c=>c===card?rated:c)});
      // Bring back any short learning steps that have fallen due during review.
      const pending=new Set(queue);
      for(const c of V.due(data.cards)) if(!pending.has(c)) queue.push(c);
    }
    next();
  }
  document.addEventListener('keydown',event=>{
    if($('study').hidden || event.altKey || event.ctrlKey || event.metaKey || event.repeat ||
       event.target.matches('input,textarea,select') || $('cart').open) return;
    if(event.key==='Escape') openDeck();
    if(event.key===' ' && !flipped && queue.length && !event.target.closest('button')) {
      event.preventDefault();
      showAnswer();
    }
    if(flipped && /^[1-4]$/.test(event.key)) grade(Number(event.key)-1);
  });
  function refreshTime() {
    if(!$('library').hidden) refreshCounts();
    if(!$('deck').hidden) renderStats();
    if(!$('study').hidden && $('resume') && V.due(data.cards).length) {
      $('resume').hidden=false;
      setText('nextDue','More cards are ready.');
    }
  }
  setInterval(refreshTime,15000);
  window.addEventListener('focus',refreshTime);
  window.addEventListener('storage',event=>{
    if(event.key!==STORAGE || transient) return;
    try { load(event.newValue); } catch { return; }
    if(!$('study').hidden) {
      openDeck();
      notify('Deck updated in another tab. Start review again.');
    } else if(!$('deck').hidden) renderDeck();
    syncSelections();
    refreshCounts();
    if($('cart').open) renderCart();
  });
  $('flashcards').onclick=openDeck;
  $('pending').onclick=$('deckCart').onclick=()=>openCart(null);
  $('cartButton').onclick=$('finishCart').onclick=()=>openCart(current);
  $('addCards').onclick=addCards;
  $('closeCart').onclick=()=>$('cart').close();
  $('deckBack').onclick=$('chooseBook').onclick=()=>{library();$('flashcards').focus();};
  $('wordList').ontoggle=renderList;
  $('search').oninput=renderList;
  $('reviewDue').onclick=()=>start(false);
  $('reviewAll').onclick=()=>start(true);
  $('exitStudy').onclick=openDeck;
  $('wordsBackup').onclick=()=>download('liguria-words.json',{format:'liguria-words',version:1,vocabulary:data});
  refreshCounts();
  return {opened, toggle, leave, openDeck, backup:()=>data, restore:incoming=>saveWords(V.merge(data,incoming))};
})();
