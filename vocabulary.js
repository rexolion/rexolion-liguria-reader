/* Local vocabulary model. A card is one Serbian surface form and one meaning.
   Examples are snapshots, independent of future edits/removal of a book. */
'use strict';
const Vocabulary = (() => {
  const DAY = 86400000, MINUTE = 60000;
  const lower = s => s.normalize('NFC').trim().replace(/\s+/gu, ' ').toLocaleLowerCase('sr-Latn');
  const key = item => JSON.stringify([lower(item.word), lower(item.meaning)]);
  const location = e => JSON.stringify([e.bookId, e.sentence, e.offset, e.gloss]);
  const segmenter = typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter('sr-Latn', {granularity:'sentence'}) : null;

  function context(text, index, splitter = segmenter) {
    const parts = splitter ? splitter.segment(text) : Array.from(
      text.matchAll(/[^.!?…]+[.!?…]*[»“”"’')\]]*|[.!?…]+/gu),
      m => ({index:m.index, segment:m[0]})
    );
    for (const part of parts) {
      if (index >= part.index && index < part.index + part.segment.length) {
        const sentence = part.segment.trim();
        return {sentence, offset:index - part.index - part.segment.indexOf(sentence)};
      }
    }
    return {sentence:text, offset:index};
  }

  const empty = () => ({version:1, cards:[], cart:[]});
  const goodText = s => typeof s === 'string' && !!s.trim();
  const integer = n => Number.isSafeInteger(n) && n >= 0 && n <= 8640000000000000;
  function check(ok) {
    if (!ok) throw new Error('Invalid vocabulary backup. Check the file and try again.');
  }
  function example(x) {
    check(x && [x.bookId, x.title, x.author, x.sentence, x.word].every(goodText)
      && typeof x.gloss === 'string' && integer(x.offset)
      && /^[\p{L}\p{M}]+$/u.test(x.word)
      && x.sentence.slice(x.offset, x.offset + x.word.length) === x.word);
    const {word, gloss, sentence, offset, bookId, title, author} = x;
    return {word, gloss, sentence, offset, bookId, title, author};
  }
  function validate(data) {
    check(data && data.version === 1 && Array.isArray(data.cart) && Array.isArray(data.cards));
    const cart = data.cart.map(x => {
      const e = example(x);
      check(typeof x.meaning === 'string');
      return {...e, meaning:x.meaning};
    });
    const cards = data.cards.map(c => {
      check(c && goodText(c.word) && goodText(c.meaning)
        && Array.isArray(c.examples) && c.examples.length
        && [c.created, c.due, c.reviews, c.reviewedAt, c.interval].every(integer)
        && c.interval <= 3650 * DAY);
      const examples = c.examples.map(example);
      check(examples.every(e => lower(e.word) === lower(c.word)));
      const {word, meaning, created, due, reviews, reviewedAt, interval} = c;
      return {word, meaning, examples, created, due, reviews, reviewedAt, interval};
    });
    return {version:1, cart, cards};
  }

  // Idempotent restore. Keep all contexts and the most recently graded schedule.
  function merge(local, incoming) {
    const cards = new Map(), cart = new Map();
    for (const item of [...local.cart, ...incoming.cart]) {
      if (!cart.has(location(item))) cart.set(location(item), item);
    }
    for (const c of [...local.cards, ...incoming.cards]) {
      const id = key(c), old = cards.get(id);
      if (!old) { cards.set(id,c); continue; }
      const newest = c.reviewedAt > old.reviewedAt ? c : old;
      const examples = new Map([...old.examples, ...c.examples].map(e => [location(e),e]));
      cards.set(id, {...newest, created:Math.min(c.created,old.created), examples:[...examples.values()]});
    }
    return {version:1, cards:[...cards.values()], cart:[...cart.values()]};
  }
  function commitCart(data, bookId, now=Date.now()) {
    const entries = data.cart.filter(e => !bookId || e.bookId === bookId);
    const cards = entries.map(({meaning, ...e}) => {
      if (!meaning.trim()) throw new Error('Fill in the missing translations first.');
      return {word:e.word, meaning:meaning.trim(), created:now, due:now,
        interval:0, reviews:0, reviewedAt:0, examples:[e]};
    });
    return merge({...data, cart:data.cart.filter(e => bookId && e.bookId !== bookId)}, {cards,cart:[]});
  }
  function interval(card, grade) {
    const days = card.interval / DAY;
    if (grade === 'Again') return MINUTE;
    if (grade === 'Hard' && days < 1) return 10 * MINUTE;
    if (grade === 'Good' && days < 1) return DAY;
    if (grade === 'Easy' && days < 1) return 4 * DAY;
    const factor = {Hard:1.25, Good:2.5, Easy:3.5}[grade];
    return Math.min(3650, Math.max(days + 1, Math.round(days * factor))) * DAY;
  }
  function rate(card, grade, now=Date.now()) {
    const delay = interval(card,grade);
    return {...card, reviews:card.reviews+1, reviewedAt:now, interval:delay, due:now+delay};
  }
  function due(cards, now=Date.now()) {
    return cards.filter(c => c.due <= now).sort((a,b) =>
      Number(!a.reviews)-Number(!b.reviews) || a.due-b.due);
  }
  return {key, location, context, empty, validate, merge, commitCart, interval, rate, due};
})();
if (typeof module !== 'undefined') module.exports = Vocabulary;
