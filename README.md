# Liguria · Serbian reader

A dependency-free Serbian literature reader. Import a JSON book, hover or tap words for English glosses, and keep progress locally. Tab to a word and press Enter or Space to collect it. Escape dismisses a tooltip or closes the cart. Includes text size, dark mode, shared vocabulary, spaced review and backup.

## Deploy
Upload this directory's contents (including `books/`) to the root of the default branch. In GitHub Settings → Pages choose Deploy from a branch, then the default branch and `/ (root)`. No build step, package manager, server or API key. Local preview: `python3 -m http.server 8000` from this directory. Offline caching works after a successful HTTPS load. Imported books and progress stay in this browser; clearing site data removes them. Back up regularly. No cross-device sync.

## Collecting words

Hover or focus a word to look it up. Click, tap, Enter or Space toggles that occurrence in the open book’s word cart. Turning off Translations hides hints while leaving collection available. Open the cart from the sticky reading controls or the end of the book. Correct the English meaning or remove selections before choosing **Add all to deck**. Supply a meaning for any missing gloss. The library also lets you review pending selections across books.

Each card keeps the inflected Serbian form, English meaning and excerpts with their original translations, positions, titles and authors. Liguria uses the block’s translation override first. It finds sentence boundaries inside each block with Intl.Segmenter when available and a punctuation fallback otherwise. Abbreviations can occasionally split a sentence. Cards with matching forms and meanings share examples, ignoring case and redundant spaces. Different translations and inflections remain separate. Removing a book doesn’t delete its examples or cards.

## Studying

Open **Flashcards** from the library. Recall the English meaning before requesting a sentence hint. When multiple senses share a spelling, the sentence appears immediately. In **Missing Serbian word** mode, say the missing form aloud using the English cue and surrounding sentence. Both directions share one schedule per card. Show the answer to see the word in context, its meaning and source. Additional examples rotate with reviews.

- **Review due** starts with previously reviewed cards that are due, then new cards. Space reveals the answer. Rate with 1 (Again), 2 (Hard), 3 (Good) or 4 (Easy). Choose Again when you missed the answer. Use Hard for difficult but successful recall.
- Again schedules another attempt in 1 minute. For new or short-step cards, Hard, Good and Easy schedule 10 minutes, 1 day or 4 days. For established cards they grow the previous interval by roughly 1.25×, 2.5× or 3.5×, rounded in days with at least one day of growth, up to 3,650 days. Times are elapsed durations. This is a simple local scheduler, independent of Anki and FSRS.
- **Practice all** shuffles every card. Try again puts a miss at the end of the current queue. Got it advances. The practice session never changes your review dates. Escape returns to the deck.
- Search by word, translation or source. Expand an entry to inspect all examples or delete the card.

## Storage and backup

Books and progress keep their original localStorage key `liguria.reader.v1`. The deck and queued selections are stored separately in `liguria.words.v1`. There is no account or sync. Each browser profile has its own data. Back up before clearing site data or changing devices.

**Back up words** saves cards, schedules, examples and all pending carts to `liguria-words.json`. **Restore** accepts a words backup or the vocabulary portion of a full backup. It merges matching cards, retaining the latest review schedule, and keeps unrelated cards. The top-level **Backup** includes books, progress and vocabulary. **Import book** accepts individual books, words backups, and both old and new full backups. Old backups keep the existing deck. A book export contains only that book. Treat backups as personal files.

Run the vocabulary tests with `node --test tests/*.test.js` on Node 20 or newer. When changing the offline shell, bump the service worker cache name and the corresponding asset queries in the HTML and service worker.

## Book format (version 1)
One UTF-8 JSON file per book. No HTML. Example:

```json
{"version":1,"id":"primer","title":"Primer","author":"Pisac","date":"2026-12-18","blocks":[{"type":"heading","text":"Partitura glasova"},{"type":"voice","text":"Čitaj mirno."},{"type":"prose","text":"Dan je bio tih."},{"type":"dialogue","text":"Dobro jutro!"}],"glossary":{"primer":"example","pisac":"writer","partitura":"score","glasova":"of voices","čitaj":"read","mirno":"calmly","dan":"day","je":"was (auxiliary)","bio":"was","tih":"quiet","dobro":"good","jutro":"morning"}}
```

Allowed block types: `heading`, `note`, `voice`, `prose`, `dialogue`, `practice`. Text is ordinary Serbian Latin text with punctuation and spaces. Glossary keys are lowercase NFC word forms, not lemmas; include title, author, headings, cues and all blocks. Words are consecutive Unicode letters/marks, excluding punctuation and numbers. For a contextual exception add `"overrides":{"2":"alternative English meaning"}` to a block; key is the zero-based word index within the block. Missing glosses are reported without blocking reading. Use a stable ASCII slug for `id`; reimporting the same ID replaces content while retaining progress. Content is rendered as text, never HTML.

Two previously completed books are included as starter data. Six earlier books are listed in the archive without their text. Marking read in this app does not notify ChatGPT; reply `done` in the scheduled task conversation. Backup exports all imported books and progress; restore via Import book.