'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const V=require('../vocabulary');
const time=Date.UTC(2026,11,21,9);
const day=86400000;
const item=(word,meaning,bookId='a',sentence=word+'.')=>({
  word,meaning,gloss:meaning,bookId,title:'Knjiga '+bookId,author:'Autor',
  sentence,offset:sentence.indexOf(word)
});
const cart=(...entries)=>({...V.empty(),cart:entries});
const first=item('Luk','onion','a','Luk je svež.');
const second=item('luk','onion','b','Kupila je luk.');
const other=item('luk','bow','c','Zategao je luk.');

test('Only the sentence around the actual occurrence is saved',()=>{
  const text='— Gde je ključ?  „Ključ je ovde!”  Pruži mi ključ.';
  const s=V.context(text,text.lastIndexOf('ključ'));
  assert.deepEqual(s,{sentence:'Pruži mi ključ.',offset:9});
  assert.equal(V.context(text,text.indexOf('Ključ')).sentence,'„Ključ je ovde!”');
  assert.deepEqual(V.context(text,text.lastIndexOf('ključ'),null),s);
  assert.deepEqual(V.context('Glava šećera',6),{sentence:'Glava šećera',offset:6});
});
test('Every starter word round-trips, including context-specific translations',()=>{
  let checked=0,overridden=0;
  for(const book of require('../books/starter.json')) {
    for(const block of book.blocks) {
      let i=0;
      for(const m of block.text.matchAll(/[\p{L}\p{M}]+/gu)) {
        const {sentence,offset}=V.context(block.text,m.index);
        const override=block.overrides?.[i++];
        const gloss=override||book.glossary[m[0].toLocaleLowerCase('sr-Latn')];
        if(override) overridden++;
        assert.equal(sentence.slice(offset,offset+m[0].length),m[0]);
        const sample={...item(m[0],gloss,book.id,sentence),offset};
        assert.deepEqual(V.validate(cart(sample)).cart[0],sample);
        checked++;
      }
    }
  }
  assert.ok(checked>2000 && overridden>0);
});
test('Separate carts, merge equal meanings, preserve distinct senses and Serbian forms',()=>{
  const data=cart(first,second,other,item('luka','of an onion','b'));
  const a=V.commitCart(data,'a',time);
  assert.equal(a.cards.length,1);
  assert.equal(a.cart.length,3);
  a.cards[0]=V.rate(a.cards[0],'Easy',time);
  const all=V.commitCart(a,null,time+10);
  assert.equal(all.cards.length,3);
  assert.equal(all.cart.length,0);
  assert.equal(all.cards[0].reviews,1);
  assert.equal(all.cards[0].due,time+4*day);
  assert.equal(all.cards[0].examples.length,2);
  assert.notEqual(V.key(first),V.key(other));
  assert.equal(V.key(first),V.key(second));
  assert.equal(V.key(item('Čas','Hour')),V.key(item('C\u030cas','hour')));
  assert.notEqual(V.key(item('čas','hour')),V.key(item('ćas','hour')));
});
test('Backup restore is idempotent and an old backup cannot roll back newer reviews',()=>{
  const data=V.commitCart(cart(first,second,other),'a',time);
  const backup=V.validate(JSON.parse(JSON.stringify(data)));
  data.cards[0]=V.rate(data.cards[0],'Hard',time+1);
  const merged=V.merge(data,backup);
  assert.deepEqual(merged,data);
  assert.deepEqual(V.merge(backup,merged),merged);
  assert.deepEqual(V.merge(V.empty(),backup),backup);
  assert.deepEqual(V.merge(merged,merged),merged);
});
test('Missing meanings must be filled, malformed backups rejected before merge',()=>{
  const blank=cart(item('trag',''));
  assert.throws(()=>V.commitCart(blank,'a',time));
  blank.cart[0].meaning='trace';
  const complete=V.commitCart(blank,null,time);
  assert.equal(complete.cards[0].meaning,'trace');
  assert.equal(complete.cards[0].examples[0].gloss,'');
  for(const bad of [{},null,{...complete,version:2},cart({...first,offset:2}),cart({...first,title:null}),
    {...complete,cards:[{...complete.cards[0],due:NaN}]}]) assert.throws(()=>V.validate(bad));
});
test('Grades are spaced, persistent and due at exact boundaries',()=>{
  const [a,b]=V.commitCart(cart(first,other),null,time).cards;
  for(const [grade,delay] of [['Again',60000],['Hard',600000],['Good',day],['Easy',4*day]]) {
    const c=V.rate(a,grade,time);
    assert.equal(c.interval,delay);
    assert.equal(c.due,time+delay);
    assert.deepEqual(V.due([b,c],c.due-1),[b]);
    assert.deepEqual(V.due([b,c],c.due),[c,b]);
    assert.equal(c.reviews,1);
    if(delay>=day) assert.ok(V.rate(c,'Good',c.due).interval>delay);
  }
  assert.equal(a.reviews,0);
});
