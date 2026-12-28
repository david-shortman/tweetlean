"""Re-checks TweetLean's 2019 results and measures what better method alone could have done.

    pip install -r analysis/requirements.txt
    python analysis/experiments.py audit|text|authors|demo|blind     (each writes docs/data/<name>.json)

Weka's SMO defaults are approximated by a linear SVM (C=1) on 0-1 scaled features.
"""
import collections, json, pathlib, re, sys, warnings
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, balanced_accuracy_score, recall_score
from sklearn.model_selection import StratifiedGroupKFold, StratifiedKFold, cross_val_predict
from sklearn.pipeline import make_pipeline, make_union
from sklearn.preprocessing import MinMaxScaler
from sklearn.svm import SVC

warnings.filterwarnings("ignore")
ROOT = pathlib.Path(__file__).resolve().parent.parent
SEEDS = (1, 2, 3)


def arff(path):
    ids, X, y, data = [], [], [], False
    for line in open(path):
        line = line.strip()
        if data and line:
            a = line.split(",")
            ids.append(a[0].strip("'")); X.append(np.array(a[1:-1], dtype=np.float32)); y.append(a[-1])
        elif line == "@data":
            data = True
    return np.array(ids), np.array(X), np.array(y)


def svm():
    return make_pipeline(MinMaxScaler(), SVC(kernel="linear", C=1, cache_size=500))


def tfidf():
    return make_pipeline(
        make_union(TfidfVectorizer(ngram_range=(1, 2), min_df=2, sublinear_tf=True),
                   TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), min_df=3, sublinear_tf=True, max_features=60000)),
        LogisticRegression(C=3, max_iter=500, solver="liblinear"))


def pct(x): return round(100 * float(x), 1)


def audit():
    out = {"trials": []}
    for se in "smh":
        for su in "smh":
            base = ROOT / "Trials/MultiSourceSets"
            ids, _, y = arff(base / f"{se}{su}_vectors.arff")
            txt = (base / f"{se}{su}MultiSourceResults.txt").read_text()
            out["trials"].append({
                "sentiment": se, "subjectivity": su,
                "reported": pct(float(re.search(r"accuracy: ([\d.]+)", txt)[1]) / 100),
                "always_irrelevant": pct(np.mean(y == "irrelevant")),
                "left_recall": pct(np.mean([float(r) for r in re.findall(r"Recall: ([\d.]+)", txt)]))})
    ids, X, y = arff(ROOT / "Trials/MultiSourceSets/mm_vectors.arff")
    keep = np.sort(np.unique(np.round(X, 5), axis=0, return_index=True)[1])
    for name, A, b in (("medium_with_copies", X, y), ("medium_without_copies", X[keep], y[keep])):
        p = cross_val_predict(svm(), A, b, cv=StratifiedKFold(10, shuffle=True, random_state=1), n_jobs=3)
        r = dict(zip(np.unique(b), (pct(v) for v in recall_score(b, p, average=None))))
        out[name] = {"rows": len(b), "accuracy": pct(accuracy_score(b, p)), "always_irrelevant": pct(np.mean(b == "irrelevant")), "recall": r}
    out["most_repeated"] = [n for _, n in collections.Counter(ids).most_common(3)]
    return out


def master():
    """Final dataset: one row per distinct text, no conflicting labels, 4+ words, with its word2vec vector."""
    ids, X, _ = arff(ROOT / "Data/sm_master_vectors.arff")
    vec = dict(zip(ids, X)); by = {}
    for line in open(ROOT / "Data/master_compendium_tweets.json"):
        t = json.loads(line); by.setdefault(t["text"], []).append(t)
    rows = [(k, v[0]["lean"], vec[str(v[0]["id"])]) for k, v in by.items()
            if len({t["lean"] for t in v}) == 1 and len(k.split()) >= 4 and str(v[0]["id"]) in vec]
    T, y, V = zip(*rows)
    return np.array(T, dtype=object), np.array(y), np.array(V)


def text():
    T, y, V = master(); res = collections.defaultdict(list); P = []
    for s in SEEDS:
        cv = StratifiedKFold(5, shuffle=True, random_state=s)
        res["word2vec_svm"].append(accuracy_score(y, cross_val_predict(svm(), V, y, cv=cv, n_jobs=3)))
        a = cross_val_predict(tfidf(), T, y, cv=cv, method="predict_proba")[:, 1]
        b = cross_val_predict(make_pipeline(MinMaxScaler(), LogisticRegression(max_iter=2000)), V, y, cv=cv, method="predict_proba")[:, 1]
        res["tfidf"].append(np.mean((a > .5) == (y == "right")))
        res["tfidf_plus_word2vec"].append(np.mean(((a + b) / 2 > .5) == (y == "right"))); P.append((a + b) / 2)
    p = np.mean(P, axis=0); conf = np.abs(p - .5); order = np.argsort(-conf); hit = ((p > .5) == (y == "right"))[order]
    return {"rows": len(y), "always_majority": pct(max(np.mean(y == "left"), np.mean(y == "right"))),
            "accuracy": {k: pct(np.mean(v)) for k, v in res.items()},
            "answer_only_when_confident": [{"answered": c, "accuracy": pct(hit[:int(len(y) * c / 100)].mean())} for c in range(5, 101, 5)]}


def authors():
    X, y, u, o, seen = [], [], [], [], set()
    for f, lean in (("foxnews", "right"), ("brietbart", "right"), ("nyt", "left"), ("buzzfeed", "left"), ("washington_post", "left")):
        for line in open(ROOT / f"Data/{f}_journalist_tweets.json"):
            try: t = json.loads(line)
            except ValueError: continue
            s = " ".join(re.sub(r"https?://\S+|@\w+|\bRT\b", " ", t["text"]).split())
            if len(s.split()) < 4 or s in seen: continue
            seen.add(s); X.append(s); y.append(lean); u.append(str(t["user"]["id"])); o.append(f)
    X, y, u, o = np.array(X, dtype=object), np.array(y), np.array(u), np.array(o)
    r = {"random": [], "author": []}; users = collections.defaultdict(list); rng = np.random.default_rng(0)
    size = collections.Counter(u); big = [a for a in size if size[a] >= 10]
    for s in SEEDS:
        r["random"].append(balanced_accuracy_score(y, cross_val_predict(tfidf(), X, y, cv=StratifiedKFold(5, shuffle=True, random_state=s))))
        p = cross_val_predict(tfidf(), X, y, groups=u, cv=StratifiedGroupKFold(5, shuffle=True, random_state=s), method="predict_proba")[:, 1]
        r["author"].append(balanced_accuracy_score(y, np.where(p > .5, "right", "left")))
        for n in (1, 2, 3, 5, 10):
            for _ in range(50):
                hits = {"left": [], "right": []}
                for a in big:
                    i = rng.choice(np.flatnonzero(u == a), n, replace=False)
                    hits[y[i[0]]].append((p[i].mean() > .5) == (y[i[0]] == "right"))
                users[n].append(np.mean([np.mean(v) for v in hits.values()]))
    outlets = [balanced_accuracy_score(y[te], tfidf().fit(X[~te], y[~te]).predict(X[te]))
               for a in ("foxnews", "brietbart") for b in ("nyt", "buzzfeed", "washington_post") for te in [(o == a) | (o == b)]]
    lean = {a: y[u == a][0] for a in big}
    return {"rows": len(y), "authors": len(size), "balanced_accuracy": {"random_split": pct(np.mean(r["random"])), "unseen_authors": pct(np.mean(r["author"])), "unseen_outlets": pct(np.mean(outlets))},
            "outlet_range": [pct(min(outlets)), pct(max(outlets))],
            "authors_with_10_plus": dict(collections.Counter(lean.values())),
            "by_tweets_per_author": [{"tweets": n, "accuracy": pct(np.mean(v))} for n, v in users.items()]}


def demo():
    """A small word-only model the web page can run by itself."""
    T, y, _ = master()
    vec = TfidfVectorizer(ngram_range=(1, 1), min_df=4, sublinear_tf=True, token_pattern=r"[a-z0-9]{2,}")
    m = make_pipeline(vec, LogisticRegression(C=2, max_iter=1000))
    acc = np.mean([accuracy_score(y, cross_val_predict(m, T, y, cv=StratifiedKFold(5, shuffle=True, random_state=s))) for s in SEEDS])
    m.fit(T, y); w = m[1].coef_[0]
    return {"accuracy": pct(acc), "bias": round(float(m[1].intercept_[0]), 4),
            "words": {k: [round(float(vec.idf_[i]), 2), round(float(w[i]), 3)] for k, i in sorted(vec.vocabulary_.items())}}


def blind():
    """Scores the guesses Claude made on 120 random tweets before seeing their labels."""
    rows = json.loads((ROOT / "analysis/blind_labels.json").read_text())
    hit = np.array([r["list_label"] == r["claude_guess"] for r in rows]); c = np.array([r["marked_clearly_partisan"] for r in rows])
    return {"rows": len(rows), "all": round(100 * hit.mean()), "clear_rows": int(c.sum()), "clear": round(100 * hit[c].mean())}


if __name__ == "__main__":
    for name in sys.argv[1:] or ["audit", "text", "authors", "demo", "blind"]:
        r = {"audit": audit, "text": text, "authors": authors, "demo": demo, "blind": blind}[name]()
        (ROOT / f"docs/data/{name}.json").write_text(json.dumps(r, separators=(",", ":")) + "\n")
        print(name, {k: v for k, v in r.items() if k != "words"}, flush=True)
