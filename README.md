# Liguria · Serbian reader

A dependency-free Serbian literature reader. Import a JSON book, hover or tap words for English glosses, and keep progress locally. Keyboard: Tab to words, Enter/Space to pin, Escape to dismiss. Includes translations switch, text size, dark mode, export and backup.

## Deploy
Upload this directory's contents (including `books/`) to the root of the default branch. In GitHub Settings → Pages choose Deploy from a branch, then the default branch and `/ (root)`. No build step, package manager, server or API key. Local preview: `python3 -m http.server 8000` from this directory. Offline caching works after a successful HTTPS load. Imported books and progress stay in this browser; clearing site data removes them. Back up regularly. No cross-device sync.

## Book format (version 1)
One UTF-8 JSON file per book. No HTML. Example:

```json
{"version":1,"id":"primer","title":"Primer","author":"Pisac","date":"2026-12-18","blocks":[{"type":"heading","text":"Partitura glasova"},{"type":"voice","text":"Čitaj mirno."},{"type":"prose","text":"Dan je bio tih."},{"type":"dialogue","text":"Dobro jutro!"}],"glossary":{"primer":"example","pisac":"writer","partitura":"score","glasova":"of voices","čitaj":"read","mirno":"calmly","dan":"day","je":"was (auxiliary)","bio":"was","tih":"quiet","dobro":"good","jutro":"morning"}}
```

Allowed block types: `heading`, `note`, `voice`, `prose`, `dialogue`, `practice`. Text is ordinary Serbian Latin text with punctuation and spaces. Glossary keys are lowercase NFC word forms, not lemmas; include title, author, headings, cues and all blocks. Words are consecutive Unicode letters/marks, excluding punctuation and numbers. For a contextual exception add `"overrides":{"2":"alternative English meaning"}` to a block; key is the zero-based word index within the block. Missing glosses are reported without blocking reading. Use a stable ASCII slug for `id`; reimporting the same ID replaces content while retaining progress. Content is rendered as text, never HTML.

Two previously completed books are included as starter data. Six earlier books are listed in the archive without their text. Marking read in this app does not notify ChatGPT; reply `done` in the scheduled task conversation. Backup exports all imported books and progress; restore via Import book.