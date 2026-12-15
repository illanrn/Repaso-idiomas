#!/usr/bin/env python3
"""Añade a data/fr.tsv la definición en francés, la pronunciación (si falta) y ejemplos de uso
a partir de un volcado JSONL de Wiktionnaire procesado con wiktextract (kaikki.org).

Uso:  python tools/enrich_wiktionary.py ruta/al/volcado.jsonl
Genera: data/fr.tsv (actualizado) y data/examples.json  {lema: [frase, ...]}
No necesita librerías externas. Si una clave del JSON no existe se ignora, no falla."""
import csv, json, re, sys
JSONL = sys.argv[1]
TSV, EX = "data/fr.tsv", "data/examples.json"
POSMAP = {"n": ("noun", "name"), "nm": ("noun",), "nf": ("noun",), "v": ("verb",), "adj": ("adj",),
          "adv": ("adv",), "prep": ("prep",), "conj": ("conj",), "pron": ("pron",), "det": ("det", "art"),
          "interj": ("intj",), "num": ("num",)}
rows = list(csv.DictReader(open(TSV, encoding="utf-8"), delimiter="\t"))
wanted = {r["lemma"]: r for r in rows}
best = {}   # lema -> (puntuación, definición, ipa, ejemplos)
for line in open(JSONL, encoding="utf-8"):
    try: e = json.loads(line)
    except ValueError: continue
    w = e.get("word", "")
    if w not in wanted: continue
    r = wanted[w]
    pos_ok = (e.get("pos") or "") in POSMAP.get(r["pos"], ())
    defs, exs = "", []
    for s in e.get("senses", []):
        g = " ".join(s.get("glosses", [])[-1:]).strip()
        if not g or "forme" in g.lower()[:12]: continue   # «forme conjuguée de…», etc.
        if not defs: defs = g
        for x in s.get("examples", []):
            t = (x.get("text") or "").strip()
            if 15 <= len(t) <= 120 and len(exs) < 2: exs.append(t)
        if defs and len(exs) >= 2: break
    ipa = next((x["ipa"].strip("/[]") for x in e.get("sounds", []) if x.get("ipa")), "")
    score = (2 if pos_ok else 0) + (1 if defs else 0) + (1 if exs else 0)
    if defs and (w not in best or score > best[w][0]): best[w] = (score, defs, ipa, exs)
def short(d):
    d = re.sub(r"\s+", " ", d).strip()
    return d if len(d) <= 110 else d[:110].rsplit(" ", 1)[0] + "…"
examples = {}
for r in rows:
    b = best.get(r["lemma"])
    if not b: r["definition_fr"] = ""; continue
    r["definition_fr"] = short(b[1])
    if not r.get("pronunciation") and b[2]: r["pronunciation"] = b[2]
    if b[3]: examples[r["lemma"]] = b[3]
cols = ["rank", "lemma", "per_million", "pos", "level", "es", "en", "pronunciation", "definition_fr"]
with open(TSV, "w", encoding="utf-8", newline="") as fh:
    wr = csv.writer(fh, delimiter="\t", lineterminator="\n"); wr.writerow(cols)
    for r in rows: wr.writerow([r.get(c, "") for c in cols])
json.dump(examples, open(EX, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(f"definiciones: {len(best)}/{len(rows)} · con ejemplos: {len(examples)}", file=sys.stderr)
