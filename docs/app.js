// No libraries. Measured numbers come from data/*.json, written by analysis/experiments.py.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const svgEl = (tag, attrs) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
const version = new URL(document.currentScript.src).search; // set by analysis/stamp.py
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const press = (buttons, on) => buttons.forEach(b => b.setAttribute('aria-pressed', b === on));
const onSee = (node, fn, threshold = .3) => {
  const o = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { o.disconnect(); fn(); } }), { threshold });
  o.observe(node);
};
// Teal for negative numbers, amber for positive: deliberately not the left/right colors.
const cell = (v, max) => { const i = el('i'); i.style.background = `color-mix(in oklab, ${v < 0 ? '#00a888' : '#e08a00'} ${Math.min(100, Math.abs(v) / max * 100)}%, var(--chip))`; return i; };

/* Hero */
function hero() {
  const box = $('#dots'), kinds = Array(350).fill('');
  // Spread 10 left and 6 right dots through the grid (99 and 64 of 3,504 tweets).
  for (let k = 0; k < 16; k++) kinds[(k * 67 + 23) % 350] = k % 8 < 5 ? 'left' : 'right';
  kinds.forEach(k => box.append(el('i', k && `${k} miss`)));
  const grade = (ours, first) => {
    if (!first) box.className = 'wait'; $('#heroScore').className = '';
    $$('i', box).forEach((d, i) => d.style.transitionDelay = calm ? '0s' : `${(i % 25) * 18}ms`);
    setTimeout(() => {
      box.className = 'graded';
      $('#heroScore').textContent = ours ? '95.4%' : '95.3%';
      $('#heroNote').textContent = ours ? 'of its answers were correct' : 'correct, without reading a word';
      $('#heroScore').className = 'lit';
    }, calm ? 0 : 450);
  };
  const bs = $$('[data-grade]');
  bs.forEach(b => b.onclick = () => { press(bs, b); grade(b.dataset.grade === 'ours'); });
  grade(true, true);
}

/* Pipeline */
function pipeline(ex) {
  const tag = (t, c) => { const e = el('span', 'tag', t); if (c) e.style.setProperty('--c', `var(--${c})`); return e; };
  const steps = [
    ['Collect', 'We downloaded tweets from public Twitter lists. A list is a set of accounts that someone has grouped, such as New York Times reporters or conservative commentators.', o => o.append(tag('From a list we considered right-leaning'))],
    ['Label', 'Training needs right answers. We gave every tweet the side of its list, without reading it. This one is about enjoying life, and it is now officially “right”.', o => o.append(tag('right', 'right'))],
    ['Filter', 'To remove tweets that weren’t political, a tool looked for emotional and opinionated words. “Enjoy” was enough. The tweet passes as political and keeps its label.', o => o.append(tag('emotional: yes'), tag('opinionated: yes'), tag('stays right', 'right'))],
    ['Turn into numbers', 'word2vec gives each word 300 numbers, and we average them. Each square is one number, teal below zero and amber above. This is the tweet’s real average from 2019, and it is all the model ever sees.', o => {
      const v = el('div', 'vec'); ex.vector.forEach((x, i) => { const c = cell(x, .2); c.style.animationDelay = `${i * 2}ms`; v.append(c); }); o.append(v);
    }],
    ['Train', 'The model studies 7,504 tweets like this and looks for patterns in the numbers that separate the three labels. From this one, it learns that a thought about life is what “right-wing” looks like.', o => o.append(tag('left', 'left'), tag('right', 'right'), tag('irrelevant'))]
  ];
  $('#pipeTweet').textContent = ex.text;
  let timer;
  const show = i => {
    $$('#steps button').forEach((b, j) => j === i ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'));
    const out = $('#pipeOut'); out.replaceChildren(); steps[i][2](out); $('#pipeText').textContent = steps[i][1];
  };
  steps.forEach(([name], i) => { const li = el('li'), b = el('button', '', name); b.onclick = () => { clearInterval(timer); show(i); }; li.append(b); $('#steps').append(li); });
  show(0);
  if (!calm) onSee($('.pipeline'), () => { let i = 0; timer = setInterval(() => { show(++i); if (i === 4) clearInterval(timer); }, 7000); }, .5);
}

/* A model small enough to watch: one point per word, up or down */
function teach() {
  const lessons = [['loved this funny movie', 1], ['boring and slow', 0], ['loved the music', 1], ['slow and sad', 0], ['a funny and clever story', 1], ['the story was boring', 0]];
  const exams = [['a clever and funny movie', 1], ['sad boring music', 0], ['not boring', 1]];
  let n, score;
  const face = up => up ? 'happy' : 'unhappy', signed = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v);
  const draw = fresh => {
    const words = Object.entries(score).sort((a, b) => b[1] - a[1]);
    $('#tally').replaceChildren(...(words.length ? words.map(([w, v]) => { const c = el('span', 'word' + (fresh.includes(w) ? ' fresh' : '') + (v ? '' : ' zero'), `${w} `); c.append(el('small', '', signed(v))); return c; }) : [el('span', 'soft', 'Nothing yet.')]));
    $('#guesses').replaceChildren(...exams.map(([t, up]) => {
      const s = t.split(' ').reduce((x, w) => x + (score[w] || 0), 0), row = el('div', 'guess'), ok = s !== 0 && (s > 0) === !!up;
      row.append(el('span', '', `“${t}”`), el('span', '', s ? `${face(s > 0)} (${signed(s)})` : 'no idea (0)'), el('b', '', !n || !s ? '' : ok ? '✓ right' : '✗ wrong')); return row;
    }));
  };
  const reset = () => { n = 0; score = {}; $('#teach').disabled = false; $('#teachNow').textContent = 'It hasn’t seen any reviews yet, so it knows nothing.'; $('#teachNote').textContent = ''; draw([]); };
  $('#teach').onclick = () => {
    const [t, up] = lessons[n++], ws = t.split(' '); ws.forEach(w => score[w] = (score[w] || 0) + (up ? 1 : -1));
    $('#teachNow').replaceChildren(`Review ${n} of ${lessons.length}: “${t}”. Label: `, el('b', '', face(up)), '.'); draw(ws);
    if (n === lessons.length) { $('#teach').disabled = true; $('#teachNote').textContent = 'Nobody told it that “funny” is good. It found that in the examples. But it fails on “not boring”: it never saw “not”, and it can’t tell that one word flips another.'; }
  };
  $('#teachReset').onclick = reset; reset();
}

function nextWords(items) {
  const tabs = $('#nextTabs'), show = i => {
    press($$('button', tabs), tabs.children[i]); $('#nextText').replaceChildren(items[i].text + ' ', el('mark', '', items[i].next[0][0]));
    meters($('#nextBars'), items[i].next.map(([w, p]) => [w, p]));
  };
  items.forEach((x, i) => { const b = el('button', '', x.text + ' …'); b.onclick = () => show(i); tabs.append(b); }); show(0);
}

/* Averaging */
function averaging() {
  const vec = { not: [-.8, .3, .1, -.5, .6, -.2, .4, -.7, .2, .5, -.3, .1], bad: [.7, -.9, .4, .2, -.6, .8, -.3, .5, -.7, .1, .6, -.4], actually: [.1, .4, -.6, .3, .2, -.5, .7, .1, .3, -.8, .2, .5], good: [-.5, .8, .5, -.7, .3, .6, -.9, .4, .6, .2, -.6, .7] };
  const orders = [['not', 'bad', 'actually', 'good'], ['not', 'good', 'actually', 'bad']];
  const strip = v => { const s = el('div', 'strip'); s.setAttribute('aria-hidden', 'true'); v.forEach(x => s.append(cell(x, 1))); return s; };
  const nodes = {}, box = $('#avgWords'); let n = 0;
  for (const w in vec) { const d = nodes[w] = el('div', 'word', w); d.append(strip(vec[w])); }
  $('#avgStrip').append(...vec.not.map((_, i) => cell(Object.values(vec).reduce((s, v) => s + v[i], 0) / 4, .5)));
  const place = () => {
    const old = {}; for (const w in nodes) if (nodes[w].parentNode) old[w] = nodes[w].getBoundingClientRect();
    orders[n].forEach(w => box.append(nodes[w]));
    if (!calm) for (const w in old) { const r = nodes[w].getBoundingClientRect(); nodes[w].animate([{ transform: `translate(${old[w].x - r.x}px,${old[w].y - r.y}px)` }, { transform: 'none' }], { duration: 700, easing: 'cubic-bezier(.3,.9,.3,1)' }); }
    $('#avgNote').textContent = n ? 'Now it’s a complaint. The average hasn’t changed at all, so the model can’t tell the two apart.' : 'This is praise.';
  };
  place(); $('#shuffle').onclick = () => { n = 1 - n; place(); };
}

/* SVM */
function svmDemo() {
  const A = [[60, 60], [95, 40], [80, 105], [120, 80], [150, 48], [50, 140], [105, 135], [165, 92]], B = [[230, 120], [265, 160], [215, 175], [300, 130], [185, 205], [290, 200], [320, 170], [250, 95]];
  const svg = $('#svm'), band = svgEl('polygon', { fill: 'var(--mark)', opacity: .45 }), line = svgEl('line', { stroke: 'var(--ink)', 'stroke-width': 2.5 });
  const clip = svgEl('clipPath', { id: 'c' }); clip.append(svgEl('rect', { width: 360, height: 230 }));
  const g = svgEl('g', { 'clip-path': 'url(#c)' }); g.append(band, line); svg.append(clip, g);
  A.forEach(([x, y]) => svg.append(svgEl('circle', { cx: x, cy: y, r: 7, fill: 'var(--left)' })));
  B.forEach(([x, y]) => svg.append(svgEl('rect', { x: x - 6, y: y - 6, width: 12, height: 12, fill: 'var(--right)' })));
  const calc = deg => {
    const t = deg * Math.PI / 180, n = [Math.cos(t), Math.sin(t)], p = q => q[0] * n[0] + q[1] * n[1];
    const a = A.map(p), b = B.map(p), hi = Math.max(...a), lo = Math.min(...b);
    return { n, gap: lo - hi, mid: (lo + hi) / 2 };
  };
  const input = $('#angle');
  const draw = () => {
    const { n, gap, mid } = calc(+input.value), d = [-n[1], n[0]], w = Math.max(gap, 0) / 2;
    const at = (o, s) => [n[0] * (mid + o) + d[0] * s, n[1] * (mid + o) + d[1] * s];
    const [p, q] = [at(0, -600), at(0, 600)];
    line.setAttribute('x1', p[0]); line.setAttribute('y1', p[1]); line.setAttribute('x2', q[0]); line.setAttribute('y2', q[1]);
    band.setAttribute('points', [at(-w, -600), at(-w, 600), at(w, 600), at(w, -600)].map(r => r.join()).join(' '));
    $('#gap').textContent = gap > 0 ? `Gap: ${Math.round(gap)}` : 'This line can’t separate the groups.';
  };
  input.oninput = draw; input.value = 100; draw();
  $('#solve').onclick = () => {
    let best = 0; for (let d = 0; d <= 180; d++) if (calc(d).gap > calc(best).gap) best = d;
    const from = +input.value, t0 = performance.now();
    if (calm) { input.value = best; return draw(); }
    (function tick(t) { const k = Math.min(1, Math.max(0, (t - t0) / 900)), e = 1 - (1 - k) ** 3; input.value = from + (best - from) * e; draw(); if (k < 1) requestAnimationFrame(tick); })(t0);
  };
}

/* Bars used in several places. base = reference line in percent */
function meters(node, rows, base) {
  node.replaceChildren(...rows.map(([label, value, color]) => {
    const m = el('div', 'meter'), bar = el('div', 'bar'), i = el('i');
    i.style.width = '0'; if (color) i.style.setProperty('--c', `var(--${color})`);
    bar.append(i); if (base) { const u = el('u'); u.style.left = base + '%'; bar.append(u); }
    m.append(el('span', '', label), bar, el('strong', '', `${value}%`)); m.go = () => i.style.width = value + '%'; return m;
  }));
  onSee(node, () => $$('.meter', node).forEach((m, i) => setTimeout(m.go, calm ? 0 : i * 150)));
}

function dumbbells(trials) {
  const name = { s: 'Loose', m: 'Medium', h: 'Strict' }, x = v => (v - 40) / 60 * 100, box = $('#bars');
  trials.forEach(t => {
    const r = el('div', 'row'), tr = el('div', 'track'), i = el('i'), z = el('b', 'z'), m = el('b', 'm');
    const lo = Math.min(t.always_irrelevant, t.reported), d = Math.max(0, t.reported - t.always_irrelevant);
    z.style.left = m.style.left = i.style.left = x(t.always_irrelevant) + '%'; i.style.width = 0;
    tr.append(i, m, z); r.append(el('span', '', `${name[t.sentiment]} / ${name[t.subjectivity].toLowerCase()}`), tr, el('span', '', `${t.always_irrelevant} → ${t.reported}`));
    r.go = () => { i.style.left = x(lo) + '%'; i.style.width = d / 60 * 100 + '%'; m.style.left = x(t.reported) + '%'; }; box.append(r);
  });
  onSee(box, () => $$('.row', box).forEach((r, i) => setTimeout(r.go, calm ? 0 : i * 110)));
}

function copies(a) {
  const box = $('#folds');
  for (let f = 0; f < 10; f++) { const d = el('div', 'fold'); for (let i = 0; i < (f < 6 ? 20 : 19); i++) d.append(el('i', f === 3 && i === 0 ? 'keep' : '')); box.append(d); }
  let f = 0; const mark = () => { $$('.fold').forEach((d, i) => d.classList.toggle('test', i === f)); f = (f + 1) % 10; };
  mark(); if (!calm) setInterval(mark, 1100);
  const show = on => {
    const r = on ? a.medium_with_copies : a.medium_without_copies;
    box.classList.toggle('gone', !on);
    meters($('#recall'), [['Left tweets found', r.recall.left, 'left'], ['Right tweets found', r.recall.right, 'right']]);
    $('#dupNote').textContent = on ? `Each box is one of the ten parts, and each square is a copy of the same tweet. The outlined part is being tested. Accuracy is ${r.accuracy}%, against ${r.always_irrelevant}% for the lazy guess.`
      : `Accuracy is ${r.accuracy}%, against ${r.always_irrelevant}% for the lazy guess. Without the copies, the model finds almost nothing.`;
  };
  const bs = $$('[data-copies]'); bs.forEach(b => b.onclick = () => { press(bs, b); show(b.dataset.copies === '1'); }); show(true);
}

function quiz() {
  [['Democrats should not allow Republicans to define them', 0, 'It names both parties, but the tool found no emotional words.'],
   ['The first half of the 20th century was an awkward time for travel writing', 1, '“Awkward” counts as emotional. It came from a list we called right, so it became an example of right-wing speech.'],
   ['Trump s reelection campaign will be the biggest winner in China trade deal', 0, 'It is about an election and a trade deal, but the wording is too neutral for the tool.'],
   ['Enjoy life today because yesterday is gone and tomorrow is never promised', 1, 'This is the tweet from the steps above. A life motto became an example of right-wing speech.']
  ].forEach(([text, kept, why]) => {
    const a = el('article'), bs = el('div', 'buttons'); a.append(el('p', '', text), bs);
    ['Kept as political', 'Called irrelevant'].forEach((t, i) => { const b = el('button', '', t); b.onclick = () => {
      const ans = el('div', 'ans'); ans.setAttribute('role', 'status');
      ans.append(el('b', '', kept ? 'Kept as political' : 'Called irrelevant'), ` ${why}${(i === 0) === !!kept ? ' You called it.' : ''}`); bs.replaceWith(ans);
    }; bs.append(b); }); $('#quiz').append(a);
  });
}

function coverage(points) {
  const svg = $('#cov'), X = v => 40 + v / 100 * 590, Y = v => 195 - (v - 50) / 50 * 180;
  [50, 75, 100].forEach(v => { svg.append(svgEl('line', { x1: 40, x2: 630, y1: Y(v), y2: Y(v), stroke: 'var(--line)' })); const t = svgEl('text', { x: 0, y: Y(v) + 4 }); t.textContent = v + '%'; svg.append(t); });
  [[5, 'Only the surest 5%', 'start'], [100, 'Every tweet', 'end']].forEach(([v, s, a]) => { const t = svgEl('text', { x: X(v), y: 220, 'text-anchor': a }); t.textContent = s; svg.append(t); });
  const path = svgEl('path', { d: 'M' + points.map(p => `${X(p.answered)},${Y(p.accuracy)}`).join('L'), fill: 'none', stroke: 'var(--ink)', 'stroke-width': 2, pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': calm ? 0 : 1 });
  path.style.transition = 'stroke-dashoffset 1.6s'; const dot = svgEl('circle', { r: 8, fill: 'var(--ink)', stroke: 'var(--panel)', 'stroke-width': 2 }); svg.append(path, dot);
  onSee(svg, () => path.setAttribute('stroke-dashoffset', 0));
  const input = $('#covRange'), draw = () => { const p = points.find(q => q.answered === +input.value); dot.setAttribute('cx', X(p.answered)); dot.setAttribute('cy', Y(p.accuracy)); $('#covAcc').textContent = Math.round(p.accuracy) + '%'; $('#covShare').textContent = p.answered + '%'; };
  input.oninput = draw; draw();
  svg.onpointermove = e => { const r = svg.getBoundingClientRect(), v = ((e.clientX - r.left) / r.width * 640 - 40) / 5.9; input.value = Math.min(100, Math.max(5, Math.round(v / 5) * 5)); draw(); };
  const t = el('table'), h = el('tr'); h.append(el('th', '', 'Answered'), el('th', '', 'Correct')); t.append(h);
  points.forEach(p => { const r = el('tr'); r.append(el('td', '', p.answered + '%'), el('td', '', p.accuracy + '%')); t.append(r); }); $('#covTable').append(t);
}

function tryIt(model) {
  const input = $('#tryText');
  const run = () => {
    const words = input.value.toLowerCase().replace(/https?:\/\/\S+|@\w+/g, ' ').match(/[a-z0-9]{2,}/g) || [], n = {};
    words.forEach(w => { if (Object.hasOwn(model.words, w)) n[w] = (n[w] || 0) + 1; });
    const tf = {}; let norm = 0; for (const w in n) { tf[w] = (1 + Math.log(n[w])) * model.words[w][0]; norm += tf[w] ** 2; } norm = Math.sqrt(norm) || 1;
    let z = model.bias; const push = {}; for (const w in tf) { push[w] = tf[w] / norm * model.words[w][1]; z += push[w]; }
    const p = 1 / (1 + Math.exp(-z)), known = Object.keys(n).length;
    $('#tryWords').replaceChildren(...words.map(w => { const s = el('span', 'word', w), v = push[w]; if (v) s.style.setProperty('--c', `color-mix(in oklab, var(--${v > 0 ? 'right' : 'left'}) ${Math.min(100, 15 + Math.abs(v) * 130)}%, transparent)`); return s; }));
    $('#needle').style.left = (known ? p * 100 : 50) + '%';
    const top = Object.entries(push).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
    $('#tryNote').textContent = !known ? 'It doesn’t know any of these words.' : `It guesses ${p > .5 ? 'right' : 'left'}, ${Math.round(Math.max(p, 1 - p) * 100)}% sure. The strongest push came from “${top[0]}”, toward the ${top[1] > 0 ? 'right' : 'left'}.`;
  };
  input.oninput = run; run();
}

function context() {
  const S = [{ w: ['We', 'have', 'the', 'right', 'to', 'vote'], k: 3, a: [.1, .5, .15, 0, .35, .95], m: 'a freedom' }, { w: ['The', 'far', 'right', 'won', 'the', 'vote'], k: 2, a: [.2, .95, 0, .45, .1, .4], m: 'a political side' }];
  const box = $('#ctx'); let on = 0;
  S.forEach(s => { const d = s.d = el('div', 'sent'), sv = svgEl('svg', { 'aria-hidden': 'true' }), ws = el('div', 'words'); s.nodes = s.w.map((w, i) => { const e = el('span', 'word' + (i === s.k ? ' key-word' : ''), w); ws.append(e); return e; }); s.p = el('p'); d.append(sv, ws, s.p); box.append(d); s.paths = s.w.map(() => { const p = svgEl('path', {}); sv.append(p); return p; }); });
  const draw = () => S.forEach(s => {
    const o = s.d.getBoundingClientRect().left, mid = n => { const r = n.getBoundingClientRect(); return r.left - o + r.width / 2; }, k = mid(s.nodes[s.k]);
    s.paths.forEach((p, i) => { const x = mid(s.nodes[i]); p.setAttribute('d', `M${k},56 C${k},${i === s.k ? 56 : 8} ${x},${i === s.k ? 56 : 8} ${x},56`); p.style.opacity = on ? s.a[i] : 0; p.style.strokeWidth = s.a[i] * 5; });
    s.p.textContent = on ? `“right” now means ${s.m}` : '“right” is the same 300 numbers in both sentences';
  });
  const bs = $$('[data-ctx]'); bs.forEach(b => b.onclick = () => { press(bs, b); on = +b.dataset.ctx; draw(); }); draw(); addEventListener('resize', draw);
}

function chrome() {
  $$('section > h2, section > h3, section > .panel, .era, .uses article').forEach(n => { n.classList.add('reveal'); onSee(n, () => n.classList.add('in'), .08); });
  const links = $$('nav div a'), o = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) links.forEach(a => { const on = a.hash === '#' + e.target.id; a.classList.toggle('on', on); if (on) a.parentNode.scrollTo({ left: a.offsetLeft - 60, behavior: calm ? 'auto' : 'smooth' }); }); }), { rootMargin: '-30% 0px -65%' });
  $$('main > section, main > header').forEach(s => o.observe(s));
}

hero(); teach(); averaging(); svmDemo(); quiz(); context(); chrome();
Promise.all(['audit', 'text', 'authors', 'demo', 'example', 'blind', 'modern', 'nextword'].map(n => fetch(`data/${n}.json${version}`).then(r => { if (!r.ok) throw Error(n); return r.json(); }))).then(([audit, text, authors, demo, example, blind, modern, next]) => {
  nextWords(next); pipeline(example); dumbbells(audit.trials); copies(audit);
  const b = authors.balanced_accuracy, a = text.accuracy;
  meters($('#ladderWrong'), [['New tweets, familiar people', b.random_split], ['People it has never seen', b.unseen_authors], ['News outlets it has never seen', b.unseen_outlets]], 50);
  meters($('#ladderThen'), [['Our 2019 method: averaged word vectors', a.word2vec_svm], ['Counting words and word parts', a.tfidf], ['Both together', a.tfidf_plus_word2vec]], 50);
  meters($('#ladderAuthors'), authors.by_tweets_per_author.map(r => [`${r.tweets} tweet${r.tweets > 1 ? 's' : ''} from each person`, r.accuracy]), 50);
  meters($('#ladderNow'), [['Our 2019 method', a.word2vec_svm], ['Small transformer (MiniLM)', modern.minilm], ['Tiny language model (SmolLM2)', modern.smol], ['Large language model (Claude)', blind.all], ['Claude, on the 34 tweets it called clearly political', blind.clear]], 50);
  coverage(text.answer_only_when_confident); tryIt(demo);
}).catch(e => { console.error(e); $('#fail').hidden = false; });
