// Runs the two modern models off the main thread, so the page stays smooth.
import { AutoTokenizer, AutoModel, AutoModelForCausalLM } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';
const MODELS = {
  mini: ['Xenova/all-MiniLM-L6-v2', AutoModel, '751bff37182d3f1213fa05d7196b954e230abad9'],
  smol: ['HuggingFaceTB/SmolLM2-135M-Instruct', AutoModelForCausalLM, '12fd25f77366fa6b3b4b768ec3050bf629380bac']
};
const ready = {};
const tasks = {
  async load({ name }) {
    const [id, Model, revision] = MODELS[name];
    const progress_callback = p => { if (p.status === 'progress' && /onnx/.test(p.file) && p.total) postMessage({ progress: p.loaded / p.total, name }); };
    ready[name] = { tok: await AutoTokenizer.from_pretrained(id, { revision }), model: await Model.from_pretrained(id, { revision, dtype: 'int8', device: 'wasm', progress_callback }) };
  },
  async embed({ text }) {
    const { tok, model } = ready.mini, input = await tok(text, { truncation: true, max_length: 128 });
    const { last_hidden_state: h } = await model(input), [, n, d] = h.dims, pooled = new Float32Array(d);
    for (let i = 0; i < n; i++) for (let j = 0; j < d; j++) pooled[j] += h.data[i * d + j] / n;
    const len = Math.hypot(...pooled), ids = Array.from(input.input_ids.data, Number);
    return { pieces: ids.map(i => tok.decode([i], { clean_up_tokenization_spaces: false })), pooled: pooled.map(v => v / len), vectors: Float32Array.from(h.data) };
  },
  async next({ text }) {
    const { tok, model } = ready.smol, input = await tok(text, { add_special_tokens: false });
    const { logits } = await model(input), [, n, v] = logits.dims, row = Float32Array.from(logits.data.subarray((n - 1) * v, n * v));
    let max = -Infinity; for (const x of row) if (x > max) max = x;
    let sum = 0; for (const x of row) sum += Math.exp(x - max);
    const top = []; row.forEach((x, i) => { if (top.length < 5 || x > top[4][0]) { top.push([x, i]); top.sort((a, b) => b[0] - a[0]); top.length = Math.min(5, top.length); } });
    return top.map(([x, i]) => ({ text: tok.decode([i], { skip_special_tokens: false }), p: Math.exp(x - max) / sum }));
  }
};
onmessage = async ({ data: { id, task, ...args } }) => {
  try { postMessage({ id, result: await tasks[task](args) }); } catch (e) { postMessage({ id, error: String(e?.message || e) }); }
};
