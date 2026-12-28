// The 2019 pipeline, ported from Classifier/dta.py, TextBlob and Weka. Checked by analysis/check_live.mjs.
export const JUNK = /(@[A-Za-z0-9]+)|([^0-9A-Za-z \t])|([\p{L}\p{N}_]+:\/\/\S+)|(RT)/gu;
export const clean = t => t.replace(JUNK, ' ').split(/\s+/).filter(Boolean).join(' ');

const NEG = new Set(['no', 'not', "n't", 'never']), clamp = v => Math.max(-1, Math.min(1, v));
export function mood(cleaned, lexicon) {
  const a = []; let mod = null, neg = null;
  for (const w of cleaned.toLowerCase().split(' ').filter(Boolean)) {
    if (Object.hasOwn(lexicon, w)) {
      const [p, s, i, isMod] = lexicon[w];
      if (mod === null) a.push({ w: [w], p, s, i, n: 1 });
      else { const l = a.at(-1); l.w.push(w); l.p = clamp(p * l.i); l.s = clamp(s * l.i); l.i = i; }
      if (neg !== null) { const l = a.at(-1); l.w.unshift(neg); l.i = 1 / l.i; l.n = -1; }
      mod = neg = null;
      if (isMod) mod = w;
      if (NEG.has(w)) neg = w;
    } else {
      if (NEG.has(w)) neg = w; else if (neg && w.length > 1) neg = null;
      if (neg !== null && mod !== null && mod.endsWith('ly')) { const l = a.at(-1); l.w.push(neg); l.n = -1; neg = null; }
      else if (mod && w.length > 2) mod = null;
    }
  }
  const parts = a.map(x => ({ words: x.w, p: x.n < 0 ? x.p * -.5 : x.p, s: x.s })), avg = k => parts.reduce((t, x) => t + x[k], 0) / (parts.length || 1);
  return { parts, polarity: avg('p'), subjectivity: avg('s') };
}

export function wordTable(list, buffer) {
  const index = new Map(list.map((w, i) => [w, i])), n = list.length, scale = new Float32Array(buffer, 0, n), data = new Int8Array(buffer, n * 4);
  return w => { const i = index.get(w); return i === undefined ? null : Float32Array.from(data.subarray(i * 300, i * 300 + 300), v => v * scale[i]); };
}

export const average = vs => { const o = new Float32Array(vs[0].length); for (const v of vs) for (let i = 0; i < o.length; i++) o[i] += v[i] / vs.length; return o; };

export function vote(x, m) {
  const votes = [0, 0, 0];
  const contests = m.contests.map(({ a, b, w, t }) => {
    let s = -t; for (let i = 0; i < 300; i++) { const r = m.max[i] - m.min[i]; s += w[i] * (r > 0 ? (x[i] - m.min[i]) / r : x[i] - m.min[i]); }
    votes[s > 0 ? b : a]++; return { a, b, score: s };
  });
  const winner = votes.indexOf(Math.max(...votes)); return { contests, votes, winner, label: m.classes[winner] };
}

export const cosine = (a, b) => { let d = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; x += a[i] ** 2; y += b[i] ** 2; } return d / Math.sqrt(x * y); };
