#!/usr/bin/env python3
"""Genera data/fr.tsv (limpio y compacto) a partir de data/vocabulaire-enriched.tsv.
Uso:  pip install simplemma && python tools/build_dictionary.py"""
import csv, json, re, sys, collections
import simplemma
csv.field_size_limit(10**9)
SRC, OUT = "data/vocabulaire-enriched.tsv", "data/fr.tsv"
ELISION = re.compile(r"^(l|d|j|n|m|t|s|c|qu|jusqu|lorsqu|puisqu|quelqu)['’](?=.)", re.I)
KEEP = {"aujourd'hui","quelqu'un","quelqu'une","d'abord","d'accord","d'ailleurs","d'après","d'habitude",
        "d'autant","d'emblée","c'est-à-dire","n'importe","presqu'île","chef-d'œuvre","main-d'œuvre","prud'homme"}
POS = {"n, masc":"nm","n, fem":"nf","n":"n","v":"v","adj":"adj","adv":"adv","prep":"prep","conj":"conj",
       "pron":"pron","art":"art","interj":"interj","num":"num"}
LEVELS = [(600,"A1"),(1500,"A2"),(3500,"B1"),(7000,"B2"),(14000,"C1"),(10**9,"C2")]

FL = {}  # lema -> etiqueta FLELex más frecuente
for ln in open("vocabulaire-dictionaries-cache/FleLex_CRF.csv", encoding="utf-8").read().splitlines()[1:]:
    c = ln.split("\t")
    if len(c) > 8 and (c[0] not in FL or float(c[8]) > FL[c[0]][1]): FL[c[0]] = (c[1], float(c[8]))
TAG = {"N":"n","V":"v","ADJ":"adj","ADV":"adv","PREP":"prep","CON":"conj","PRO":"pron","DET":"det","INTJ":"interj","NUM":"num"}
def pick(senses, tag):
    """Descarta nombres propios y, si hay sentidos de la categoría principal, usa solo esos."""
    senses = [x for x in senses if not (x.get("pos") or "").startswith("pn")]
    want = {"n":("n","masc","fem"),"v":("v",),"adj":("adj",),"adv":("adv",)}.get(tag)
    if want:
        m = [x for x in senses if (x.get("pos") or "").split(",")[0].strip() in want]
        if m: return m
    return senses

def clean_tr(senses, limit=3):
    out = []
    for s in senses[:3]:
        for t in s.get("translations", []):
            t = t.strip()
            if not t or len(t.split()) > 3 or re.search(r"[:;()\[\]]", t) or t in out: continue
            out.append(t)
    return "; ".join(out[:limit])

def pos_of(s, tag):
    if tag == "n":
        for sense in s.get("es", []) + s.get("en", []):
            p = (sense.get("pos") or "").strip()
            if p in ("n, masc", "n, fem"): return POS[p]
    return tag

def short_def(d):
    d = re.sub(r"\[note \d+\]|\s+", " ", d.split(" | ")[0]).strip()
    d = re.sub(r"^\d+\.\s*", "", d)
    return (d[:110].rsplit(" ", 1)[0] + "…") if len(d) > 110 else d

rows = list(csv.DictReader(open(SRC, encoding="utf-8-sig"), delimiter="\t"))
entries = {}  # clave minúscula -> dict
def key_of(w):
    w = w.strip()
    if w.lower() in KEEP: return w.lower()
    w = ELISION.sub("", w)
    return w.lower()
for r in rows:
    w = r["lemma"].strip()
    if not w or re.search(r"[0-9_@/.]", w): continue
    k = key_of(w)
    if not re.fullmatch(r"[a-zàâäçéèêëîïôöùûüÿœæ]+(?:-[a-zàâäçéèêëîïôöùûüÿœæ]+)*|[a-zàâäçéèêëîïôöùûüÿœæ]+'[a-zàâäçéèêëîïôöùûüÿœæ]+", k): continue
    if len(k) == 1 and k not in "aàyô": continue
    try: senses = json.loads(r["dictionary_senses_json"] or "{}")
    except Exception: senses = {}
    e = entries.setdefault(k, {"f": 0.0, "senses": None, "ipa": "", "def": "", "own": False})
    e["f"] += float(r["per_million"] or 0)
    if w == k or (not e["own"] and senses):  # prioriza la fila en minúscula
        if senses and (w == k or not e["senses"]):
            e["senses"], e["ipa"], e["def"], e["own"] = senses, r["pronunciation"], r["definition_fr"], w == k
# Fusionar formas flexionadas en su lema si el lema ya existe con diccionario.
merged = collections.defaultdict(float); alias = {}
for k, e in entries.items():
    lem = simplemma.lemmatize(k, lang="fr") if "'" not in k else k
    lem = lem.lower()
    tgt = lem if lem in entries and entries[lem]["senses"] else k
    alias[k] = tgt; merged[tgt] += e["f"]
final = []
for k, f in merged.items():
    e = entries[k]; s = e["senses"] or {}
    tag = TAG.get(FL.get(k, ("", 0))[0], "")
    es, en = clean_tr(pick(s.get("es", []), tag)), clean_tr(pick(s.get("en", []), tag))
    if not (es or en): continue
    final.append((f, k, es, en, pos_of(s, tag), e["ipa"]))
final.sort(key=lambda x: -x[0])
with open(OUT, "w", encoding="utf-8", newline="") as fh:
    w = csv.writer(fh, delimiter="\t", lineterminator="\n")
    w.writerow(["rank","lemma","per_million","pos","level","es","en","pronunciation"])
    for i, (f, k, es, en, p, ipa) in enumerate(final, 1):
        lv = next(l for lim, l in LEVELS if i <= lim)
        w.writerow([i, k, round(f, 3), p, lv, es, en, ipa])
print(len(rows), "->", len(final), "palabras", file=sys.stderr)
