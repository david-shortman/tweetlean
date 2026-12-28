import { JUNK, clean, mood, wordTable, average, vote, cosine } from './live-core.js?v=0dea67d423';
const $ = s => document.querySelector(s), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, narrow = matchMedia('(max-width: 820px), (max-height: 700px)');
const get = (f, as) => fetch(f + new URL(import.meta.url).search).then(r => { if (!r.ok) throw Error(f); return r[as](); });
const pct = v => `${Math.round(v * 100)}%`;
const COLOR = { left: 'var(--left)', right: 'var(--right)', irrelevant: 'var(--gray)' };
const input = $('#tweet');

function strip(canvas, v, max) {
  canvas.width = v.length; canvas.height = 1; const c = canvas.getContext('2d');
  v.forEach((x, i) => { c.fillStyle = `rgba(${x < 0 ? '0,168,136' : '224,138,0'},${Math.min(1, Math.abs(x) / max)})`; c.fillRect(i, 0, 1, 1); });
}
function bars(node, rows, base) {
  node.replaceChildren(...rows.map(([label, value, text]) => {
    const m = el('div', 'meter'), b = el('div', 'bar'), i = el('i'); i.style.width = Math.max(0, value * 100) + '%'; b.append(i);
    if (base) { const u = el('u'); u.style.left = base * 100 + '%'; b.append(u); }
    m.append(el('span', '', label), b, el('strong', '', text ?? pct(value))); return m;
  }));
}
function sims(node, rows) {
  node.replaceChildren(...rows.map(([label, v]) => { const r = el('div', 'simrow'), b = el('div', 'bar'), i = el('i'); i.style.width = Math.max(0, v * 100) + '%'; b.append(i); r.append(el('span', '', label), el('strong', '', v.toFixed(2)), b); return r; }));
}

/* ---- 2019 ---- */
let D, lookup, known = [];
function runOld() {
  const raw = input.value, cleaned = clean(raw), words = cleaned.split(' ').filter(Boolean);
  const box = $('#cleaned'); box.replaceChildren(); let at = 0, cut = 0;
  for (const m of raw.matchAll(JUNK)) { box.append(raw.slice(at, m.index), el('del', '', m[0])); at = m.index + m[0].length; cut += m[0].length; }
  box.append(raw.slice(at)); $('#cleanNote').textContent = cut ? `${cut} characters removed. ${words.length} words left.` : `Nothing to remove. ${words.length} words.`;

  const s = mood(cleaned, D.lexicon), emotional = Math.abs(s.polarity) > .01, opinion = s.subjectivity > .3;
  $('#mood').replaceChildren(...s.parts.map(p => { const w = el('span', 'word', p.words.join(' ') + ' '); w.append(el('small', '', (p.p > 0 ? '+' : '') + p.p.toFixed(2))); return w; }));
  if (!s.parts.length) $('#mood').append(el('span', 'note', 'No words from the list.'));
  bars($('#moodMeters'), [['Emotion, either way', Math.abs(s.polarity), Math.abs(s.polarity).toFixed(2)], ['Opinion', s.subjectivity, s.subjectivity.toFixed(2)]]);
  $('#moodNote').textContent = emotional && opinion ? 'Emotional and opinionated enough. As a training example, it would have kept its left or right label.' : `Not ${!emotional ? 'emotional' : 'opinionated'} enough. As a training example, it would have been labeled “irrelevant”.`;

  const all = words.map(w => ({ w, v: lookup(w) })); known = all.filter(x => x.v); const missing = all.filter(x => !x.v).map(x => x.w);
  const rows = $('#wordRows'); rows.replaceChildren(...known.slice(0, 10).map(({ w, v }) => { const r = el('div', 'wordrow'), c = el('canvas'); strip(c, v, .4); r.append(el('span', '', w), c); return r; }));
  $('#wordNote').textContent = (known.length > 10 ? `Showing 10 of ${known.length} words. ` : '') + (missing.length ? `Skipped, because word2vec has no numbers for them here: ${[...new Set(missing)].join(', ')}.` : '');
  shown = -1; onScroll();

  const lanes = $('#contests'), verdict = $('#oldVerdict');
  if (!known.length) { lanes.replaceChildren(); verdict.textContent = 'No known words, so the 2019 pipeline skips this tweet.'; return; }
  const r = vote(average(known.map(x => x.v)), D.svm), name = i => D.svm.classes[i];
  lanes.replaceChildren(...r.contests.map(({ a, b, score }) => {
    const row = el('div', 'contest'), lane = el('div', 'lane'), i = el('i'), w = Math.min(50, Math.abs(score) * 25), won = score > 0 ? b : a;
    i.style.width = w + '%'; i.style.left = (score > 0 ? 50 : 50 - w) + '%'; i.style.setProperty('--c', COLOR[name(won)]); lane.append(i);
    row.append(el('span', won === a ? 'won' : '', name(a)), lane, el('span', won === b ? 'won' : '', name(b))); return row;
  }));
  verdict.replaceChildren('The 2019 model says ', el('mark', '', r.label), `, with ${r.votes[r.winner]} of 3 votes.`);
}

/* The averaging step fills in as you scroll. */
let shown = -1;
function onScroll() {
  if (!known.length) { $('#avgCanvas').width = 1; $('#avgLabel').textContent = 'Average'; return; }
  const tall = $('#avgStep'), r = tall.getBoundingClientRect(), room = r.height - innerHeight * .75;
  const p = calm || narrow.matches ? 1 : Math.max(0, Math.min(1, (innerHeight * .35 - r.top) / room)), n = Math.max(1, Math.ceil(p * known.length));
  if (n === shown) return; shown = n;
  [...$('#wordRows').children].forEach((row, i) => row.classList.toggle('wait', i >= n));
  strip($('#avgCanvas'), average(known.slice(0, n).map(x => x.v)), .25); $('#avgLabel').textContent = n < known.length ? `Average of ${n}` : 'Average';
}

/* ---- Modern models, in a worker ---- */
let worker, calls = 0; const waiting = new Map(), bar = {};
function ask(task, args = {}) {
  if (!worker) {
    worker = new Worker('live-worker.js?v=0dea67d423', { type: 'module' });
    worker.onmessage = ({ data }) => { if (data.name) { if (bar[data.name]) bar[data.name](data.progress); return; } const w = waiting.get(data.id); waiting.delete(data.id); data.error ? w[1](Error(data.error)) : w[0](data.result); };
    worker.onerror = () => { waiting.forEach(w => w[1](Error('worker'))); waiting.clear(); worker = null; };
  }
  return new Promise((ok, no) => { const id = ++calls; waiting.set(id, [ok, no]); worker.postMessage({ id, task, ...args }); });
}
function loader(boxId, name, stepsId, after) {
  const box = $(boxId), b = box.querySelector('button'), p = box.querySelector('.progress'), note = box.querySelector('.note');
  b.onclick = async () => {
    b.disabled = true; p.hidden = false; note.textContent = 'Downloading…';
    bar[name] = v => { p.firstChild.style.width = v * 100 + '%'; note.textContent = v < 1 ? `Downloading, ${pct(v)}` : 'Starting the model…'; };
    try { await ask('load', { name }); await after(); box.hidden = true; $(stepsId).hidden = false; $(stepsId).scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); }
    catch (e) { console.error(e); b.disabled = false; p.hidden = true; note.textContent = 'That didn’t work. Check your connection, or try a computer if your phone is short on memory.'; }
  };
}

let M, tweets, miniOn = false, miniRun = 0;
async function startMini() {
  if (!M) { const [m, buf] = await Promise.all([get('live/minilm.json', 'json'), get('live/tweets.bin', 'arrayBuffer')]); M = m; tweets = new Int8Array(buf); }
  $('#sureAcc').textContent = Math.round(M.accuracy_when_sure) + '%'; $('#miniAcc').textContent = Math.round(M.accuracy) + '%';
  const S = ['We have the right to vote', 'Everyone has a right to speak', 'The far right won the vote'], v = [];
  for (const s of S) { const r = await ask('embed', { text: s }), i = r.pieces.indexOf('right'); v.push(r.vectors.slice(i * 384, i * 384 + 384)); }
  $('#rightDemo').replaceChildren(el('p', '', `“${S[0]}” compared with:`)); const d = el('div'); $('#rightDemo').append(d, el('p', 'note', 'With word2vec, both would score 1.00.')); sims(d, [[`“${S[1]}”`, cosine(v[0], v[1])], [`“${S[2]}”`, cosine(v[0], v[2])]]);
  const [a, b] = ['not bad actually good', 'not good actually bad'], [x, y] = [await ask('embed', { text: a }), await ask('embed', { text: b })];
  const w = t => average(t.split(' ').map(lookup)); $('#swapDemo').append(el('p', '', `“${a}” against “${b}”:`)); const e = el('div'); $('#swapDemo').append(e); sims(e, [['word2vec average', cosine(w(a), w(b))], ['MiniLM', cosine(x.pooled, y.pooled)]]);
  miniOn = true; await runMini();
}
async function runMini() {
  if (!miniOn) return; const run = ++miniRun, text = clean(input.value), r = await ask('embed', { text }); if (run !== miniRun) return;
  $('#pieces').replaceChildren(...r.pieces.map(p => el('span', 'word' + (/^\[/.test(p) ? ' off' : ''), p)));
  strip($('#miniCanvas'), r.pooled, .15);
  const N = M.texts.length, s = new Float32Array(N), k = .35 / 127;
  for (let i = 0; i < N; i++) { let d = 0; for (let j = 0; j < 384; j++) d += tweets[i * 384 + j] * r.pooled[j]; s[i] = d * k; }
  const top = [...s.keys()].sort((a, b) => s[b] - s[a]).slice(0, 5);
  $('#near').replaceChildren(...top.map(i => { const li = el('li'), t = el('span', 'tag', M.right[i] ? 'right' : 'left'); t.style.setProperty('--c', COLOR[M.right[i] ? 'right' : 'left']); li.append(t, el('span', '', M.texts[i]), el('span', '', s[i].toFixed(2))); return li; }));
  let z = M.bias; r.pooled.forEach((v, i) => z += v * M.w[i]); const p = 1 / (1 + Math.exp(-z)), side = p > .5 ? 'right' : 'left', sure = Math.abs(p - .5) >= M.sure;
  $('#miniNeedle').style.left = p * 100 + '%';
  $('#miniVerdict').replaceChildren(...(!text ? ['Write something above.'] : sure ? ['It says ', el('mark', '', side), `, ${pct(Math.max(p, 1 - p))} sure.`] : ['It says ', el('mark', '', 'not sure'), `. If forced, ${side} at ${pct(Math.max(p, 1 - p))}.`]));
}

let P, said = '', busy = false, done = false, smolOn = false, smolRun = 0;
const END = '<|im_end|>', fullPrompt = () => P.prompt.replace('{}', () => clean(input.value));
function resetSmol() {
  if (!smolOn) return; smolRun++; said = ''; done = false; $('#answer').textContent = '…'; $('#cands').replaceChildren(); $('#next').disabled = $('#all').disabled = false; $('#smolNote').textContent = 'Press “Next piece” to start.';
  $('#prompt').replaceChildren(...fullPrompt().split(/(<\|im_start\|>\w+\n|<\|im_end\|>)/).map(t => /^<\|/.test(t) ? el('i', '', t) : t));
}
async function nextPiece() {
  if (busy || done) return; busy = true; const run = smolRun; $('#smolNote').textContent = 'Reading everything so far…';
  try {
    const c = await ask('next', { text: fullPrompt() + said }); if (run !== smolRun) return;
    const label = t => t === END ? '(stop)' : t.trim() ? t.replace(/\n/g, '⏎') : t.includes('\n') ? '(new line)' : '(space)';
    bars($('#cands'), c.map(x => [label(x.text), x.p, x.p < .01 ? '<1%' : pct(x.p)]));
    if (c[0].text === END || said.length > 160) { done = true; $('#next').disabled = $('#all').disabled = true; $('#smolNote').textContent = `Finished. When forced to pick a side on ${P.rows} of our tweets, it matched our labels ${Math.round(P.accuracy)}% of the time, about the same as flipping a coin.`; }
    else { said += c[0].text; $('#answer').replaceChildren(said.slice(0, -c[0].text.length), el('mark', '', c[0].text)); $('#smolNote').textContent = 'The five likeliest pieces it considered. The top one was added.'; }
  } catch (e) { console.error(e); done = true; $('#smolNote').textContent = 'The model stopped working. Reload the page to try again.'; } finally { busy = false; }
}
async function startSmol() { P = await get('live/smol.json', 'json'); smolOn = true; resetSmol(); }
$('#next').onclick = nextPiece;
$('#all').onclick = async () => { const run = smolRun; while (!done && run === smolRun) { await nextPiece(); await new Promise(r => setTimeout(r, calm ? 0 : 350)); } };
loader('#loadMini', 'mini', '#miniSteps', startMini); loader('#loadSmol', 'smol', '#smolSteps', startSmol);

/* ---- Page ---- */
let timer; const rerun = () => { clearTimeout(timer); timer = setTimeout(() => { if (D) runOld(); runMini().catch(console.error); resetSmol(); }, 250); };
input.oninput = rerun;
[['Tax cuts', input.value], ['Health care', 'Everyone deserves affordable health care, not just the wealthy'], ['A life motto', 'Enjoy life today because yesterday is gone and tomorrow is never promised'], ['Sarcasm', 'Oh great, another brilliant plan from Congress. So much winning!'], ['Lunch', 'I had a sandwich for lunch']].forEach(([n, t]) => { const b = el('button', '', n); b.onclick = () => { input.value = t; rerun(); }; $('#samples').append(b); });
addEventListener('scroll', () => requestAnimationFrame(onScroll), { passive: true }); addEventListener('resize', () => { shown = -1; onScroll(); });
const links = [...document.querySelectorAll('nav div a[href^="#"]')], seen = new IntersectionObserver(es => es.forEach(e => links.forEach(a => { if (a.hash === '#' + e.target.id) { a.classList.toggle('on', e.isIntersecting); if (e.isIntersecting) a.parentNode.scrollTo({ left: a.offsetLeft - 60 }); } })), { rootMargin: '-35% 0px -60%' });
document.querySelectorAll('main > section').forEach(s => seen.observe(s));

try {
  const [svm, lexicon, list, buf, text, blind, smol, mini] = await Promise.all([get('live/svm2019.json', 'json'), get('live/sentiment.json', 'json'), get('live/words.txt', 'text'), get('live/words.bin', 'arrayBuffer'), get('data/text.json', 'json'), get('data/blind.json', 'json'), get('live/smol.json', 'json'), get('live/minilm.json', 'json')]);
  D = { svm, lexicon }; M = null; lookup = wordTable(list.split('\n'), buf); runOld();
  const a = text.accuracy, f = v => [v / 100, `${v}%`];
  bars($('#board'), [['Our 2019 method', ...f(a.word2vec_svm)], ['Counting words and word parts', ...f(a.tfidf)], ['Small transformer (MiniLM)', ...f(mini.accuracy)], ['Tiny language model (SmolLM2)', ...f(Math.round(smol.accuracy))], ['Large language model (Claude)', ...f(blind.all)]], .5);
} catch (e) { console.error(e); $('#fail').hidden = false; }
