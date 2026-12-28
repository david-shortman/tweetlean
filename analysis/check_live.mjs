// Checks the browser port against the 2019 files: node analysis/check_live.mjs
import { readFileSync as read } from 'node:fs';
import { clean, mood, wordTable, average, vote } from '../docs/live-core.js';
const at = p => new URL('../' + p, import.meta.url), json = p => JSON.parse(read(at(p))), rows = p => read(at(p), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l.replace(/"id": (\d+)/, '"id": "$1"')));
const svm = json('docs/live/svm2019.json'), lex = json('docs/live/sentiment.json'), b = read(at('docs/live/words.bin'));
const lookup = wordTable(read(at('docs/live/words.txt'), 'utf8').split('\n'), b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
let ok = 0, n = 0;
for (const t of rows('Data/master_compendium_tweets.json')) {
  const s = mood(clean(t.text), lex), p = s.polarity > .01 ? 'positive' : s.polarity < -.01 ? 'negative' : 'neutral';
  n++; ok += p === t.softSentiment && (s.subjectivity > .3 ? 'subjective' : 'objective') === t.mediumSubjectivity;
}
console.log(`mood labels: ${ok} of ${n} match`);
for (const [f, o] of [['AOC', 'AOC'], ['abortion', 'abortion'], ['donald_trump', 'donald_trump_tweets'], ['climate_change', 'climate_change_tweets']]) {
  const old = new Map(json(`docs/original/assets/master_${o}_classified.json`).map(t => [t.id, t])); let ok = 0, n = 0;
  for (const t of old.values()) { const v = clean(t.text).split(' ').map(lookup).filter(Boolean); if (!v.length) continue; n++; ok += vote(average(v), svm).label === t.class; }
  console.log(`${f}: ${ok} of ${n} labels match, from raw text`);
}
