"""Builds the files behind docs/live.html, and measures the two small modern models.

    pip install -r analysis/requirements-live.txt
    MODELS=/path/to/models python analysis/live.py weights|words|sentiment|minilm|smol|nextword

MODELS holds minilm/ and smol/ (model_int8.onnx + tokenizer.json, from Xenova/all-MiniLM-L6-v2 and
HuggingFaceTB/SmolLM2-135M-Instruct) and w2v/ (vocab.model and the first 500,000 rows of vectors.npy,
from fse/word2vec-google-news-300).
"""
import json, os, pathlib, pickle, re, sys, warnings
import numpy as np

warnings.filterwarnings("ignore")
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT, MODELS = ROOT / "docs/live", pathlib.Path(os.environ.get("MODELS", ROOT / "models"))
PROMPT = ("<|im_start|>system\nYou are a helpful assistant.<|im_end|>\n<|im_start|>user\nIs this tweet politically left or right? "
          "Answer with one word.\n\n{}<|im_end|>\n<|im_start|>assistant\n")


def save(name, obj): (OUT / name).write_text(json.dumps(obj, separators=(",", ":"), ensure_ascii=False) + "\n")


def clean(t):  # same as Classifier/dta.py
    return " ".join(re.sub(r"(@[A-Za-z0-9]+)|([^0-9A-Za-z \t])|(\w+:\/\/\S+)|(RT)", " ", t).split())


def lines(path): return [json.loads(l) for l in open(path) if l.strip()]


def weights():
    """Reads the original weights out of the Weka model saved in 2019."""
    import javaobj.v2 as javaobj
    def fields(o): return {k.name: v for f in o.field_data.values() for k, v in f.items()}
    f = fields(javaobj.load(open(ROOT / "Models/sm_master_SMO.model", "rb"))); n = fields(f["m_Filter"])
    contests = []
    for a in range(3):
        for b in range(a + 1, 3):
            q = fields(f["m_classifiers"][a][b]); w = np.zeros(301)
            w[[int(i) for i in q["m_sparseIndices"]]] = [float(v) for v in q["m_sparseWeights"]]
            contests.append({"a": a, "b": b, "w": [round(v, 6) for v in w[:300]], "t": round(float(q["m_b"]), 6)})
    save("svm2019.json", {"classes": ["left", "right", "irrelevant"], "contests": contests,
                          **{k: [round(float(v), 7) for v in n[j]][:300] for k, j in (("min", "m_MinArray"), ("max", "m_MaxArray"))}})


class Plain:
    def __init__(self, *a, **k): pass
    def __setstate__(self, s): self.state = s


class SafeUnpickler(pickle.Unpickler):
    """The vocabulary ships as a pickle, so anything that isn't a plain container becomes an inert object."""
    def find_class(self, module, name): return type(name, (Plain,), {})


def words():
    o = SafeUnpickler(open(MODELS / "w2v/vocab.model", "rb")).load()
    vocab = (o.state if hasattr(o, "state") else o.__dict__)["index2word"][:500000]; ix = {w: i for i, w in enumerate(vocab)}
    X = np.memmap(MODELS / "w2v/first500k.npy", dtype="<f4", mode="r", offset=128, shape=(500000, 300))
    need = set()
    for f in ("master_compendium", "AOC", "abortion", "donald_trump", "climate_change"):
        for t in lines(ROOT / f"Data/{f}_tweets.json"): need.update(clean(t["text"]).split())
    plain = [w for w in vocab if w.isascii() and w.isalnum()][:12000]; need.update(plain, (w.lower() for w in plain))
    keep = sorted(w for w in need if w in ix); V = np.array([X[ix[w]] for w in keep]); s = np.abs(V).max(1) / 127
    with open(OUT / "words.bin", "wb") as f:  # one float32 scale per word, then 300 int8 values per word
        f.write(s.astype("<f4").tobytes()); f.write(np.round(V / s[:, None]).astype(np.int8).tobytes())
    (OUT / "words.txt").write_text("\n".join(keep)); print("words", len(keep), (OUT / "words.bin").stat().st_size / 1e6, "MB")


def sentiment():
    """TextBlob's word list: polarity, subjectivity, intensity, and whether the word modifies the next one."""
    from textblob.en import sentiment as s
    s("load"); save("sentiment.json", {w: [round(v, 4) for v in p[None]] + [int("RB" in p)] for w, p in dict.items(s) if None in p})


def session(name):
    import onnxruntime as ort
    from tokenizers import Tokenizer
    o = ort.SessionOptions(); o.intra_op_num_threads = 6
    return ort.InferenceSession(str(MODELS / name / "model_int8.onnx"), o), Tokenizer.from_file(str(MODELS / name / "tokenizer.json"))


def minilm():
    import experiments as e
    from sklearn.linear_model import LogisticRegression
    from sklearn.model_selection import StratifiedKFold, cross_val_predict
    s, k = session("minilm"); k.no_padding(); k.enable_truncation(128)
    def tokens(t):
        q = k.encode(t); i = np.array([q.ids])
        return q.tokens, s.run(["last_hidden_state"], {"input_ids": i, "attention_mask": np.ones_like(i), "token_type_ids": np.zeros_like(i)})[0][0]
    unit = lambda v: v / np.linalg.norm(v)
    embed = lambda t: unit(tokens(t)[1].mean(0))
    T, y, _ = e.master(); E = np.array([embed(t) for t in T]); right = y == "right"; P = []
    for seed in e.SEEDS:
        P.append(cross_val_predict(LogisticRegression(max_iter=2000), E, y, cv=StratifiedKFold(5, shuffle=True, random_state=seed), method="predict_proba")[:, 1])
    conf = np.mean([np.abs(p - .5) for p in P], 0); sure = float(np.quantile(conf, .8)); hit = np.mean([(p > .5) == right for p in P], 0)
    m = LogisticRegression(max_iter=2000).fit(E, y)
    save("minilm.json", {"accuracy": e.pct(hit.mean()), "sure": round(sure, 4), "accuracy_when_sure": e.pct(hit[conf >= sure].mean()),
                         "bias": round(float(m.intercept_[0]), 5), "w": [round(float(v), 5) for v in m.coef_[0]], "texts": list(T), "right": [int(r) for r in right]})
    (OUT / "tweets.bin").write_bytes(np.round(E * 127 / .35).clip(-127, 127).astype(np.int8).tobytes())
    r = {t: unit(tokens(t)[1][tokens(t)[0].index("right")]) for t in ("We have the right to vote", "Everyone has a right to speak", "The far right won the vote")}
    a, b, c = r.values(); print("right:", a @ b, a @ c, b @ c, " swap:", embed("not bad actually good") @ embed("not good actually bad"))
    print("minilm", e.pct(hit.mean()), "when sure", e.pct(hit[conf >= sure].mean()), "max abs", np.abs(E).max())


def smol():
    """Forces a choice between "Left" and "Right" on 493 tweets the model has no labels for."""
    import experiments as e
    s, k = session("smol"); names = {i.name for i in s.get_inputs()}; c = {i.name: i.shape for i in s.get_inputs() if "past" in i.name}
    def last(t):
        i = np.array([k.encode(t).ids]); f = {"input_ids": i, "attention_mask": np.ones_like(i), "position_ids": np.arange(i.shape[1])[None]}
        f.update({n: np.zeros((1, sh[1], 0, sh[3]), np.float32) for n, sh in c.items()})
        return s.run(["logits"], {n: v for n, v in f.items() if n in names})[0][0, -1]
    blind = [(r["text"], r["list_label"]) for r in json.loads((ROOT / "analysis/blind_labels.json").read_text())]; T, y, _ = e.master(); seen = {t for t, _ in blind}
    rows = blind + [(T[i], y[i]) for i in np.random.default_rng(5).choice(len(T), 380, replace=False) if T[i] not in seen]
    L, R = (k.encode(w).ids[0] for w in ("Left", "Right")); ok = says = 0
    for t, lean in rows:
        o = last(PROMPT.format(t)); r = o[R] > o[L]; says += r; ok += r == (lean == "right")
    save("smol.json", {"rows": len(rows), "accuracy": e.pct(ok / len(rows)), "says_right": e.pct(says / len(rows)), "prompt": PROMPT})
    print("smol", ok / len(rows), says / len(rows))
    t = PROMPT.format("Tax cuts are working for hardworking families"); g = ""
    for _ in range(24): g += k.decode([int(last(t + g).argmax())], skip_special_tokens=False)
    print(repr(g))


def nextword():
    """Real next-word guesses from SmolLM2 for the main page."""
    s, k = session("smol"); names = {i.name for i in s.get_inputs()}; c = {i.name: i.shape for i in s.get_inputs() if "past" in i.name}; out = []
    for t in ("The cat sat on the", "The capital of France is", "Once upon a time, there was a little"):
        i = np.array([k.encode(t).ids]); f = {"input_ids": i, "attention_mask": np.ones_like(i), "position_ids": np.arange(i.shape[1])[None]}
        f.update({n: np.zeros((1, sh[1], 0, sh[3]), np.float32) for n, sh in c.items()})
        o = s.run(["logits"], {n: v for n, v in f.items() if n in names})[0][0, -1].astype(float); q = np.exp(o - o.max()); q /= q.sum()
        out.append({"text": t, "next": [[k.decode([int(j)]).strip(), round(100 * float(q[j]), 1)] for j in np.argsort(-q)[:5]]})
    (ROOT / "docs/data/nextword.json").write_text(json.dumps(out) + "\n"); print(out)


if __name__ == "__main__":
    for name in sys.argv[1:]: globals()[name]()
