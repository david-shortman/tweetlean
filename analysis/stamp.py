"""Run after changing anything in docs/: python3 analysis/stamp.py

Adds ?v=<hash> to every script, stylesheet and data link, so a browser never pairs a new page with old saved files.
"""
import hashlib, pathlib, re

docs = pathlib.Path(__file__).resolve().parent.parent / "docs"
pages, code = [docs / "index.html", docs / "live.html"], sorted([*docs.glob("*.js"), *docs.glob("*.css")])
strip = lambda b: re.sub(rb"\?v=[0-9a-f]+", b"", b)
h = hashlib.sha256()
for f in code + sorted([*(docs / "data").iterdir(), *(docs / "live").iterdir()]): h.update(strip(f.read_bytes()))
v = h.hexdigest()[:10]
for f in pages + code:
    old = f.read_text()
    new = re.sub(r"""(["'](?:\./)?[\w-]+\.(?:js|css))(?:\?v=[0-9a-f]+)?(["'])""", rf"\1?v={v}\2", old)
    if new != old: f.write_text(new)
print("version", v)
