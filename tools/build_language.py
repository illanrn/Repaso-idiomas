#!/usr/bin/env python3
"""Rebuilds the dictionaries from Wiktionary (kaikki.org) + word frequencies (wordfreq).

Workflow: on branch dev, run it, commit data/, open a PR to main.

  python tools/build_language.py          # every language that already has data/<id>.tsv
  python tools/build_language.py fr de    # only these (fr, de, sv, it, pt)

Installs its own dependencies. Writes data/<id>.tsv (words + expressions) and data/<id>-forms.tsv.
Existing levels and expressions are kept. Downloads are cached in /tmp, outside the repo."""
import argparse, csv, gzip, json, os, re, subprocess, sys, unicodedata, urllib.request

try:
    from wordfreq import top_n_list, word_frequency, zipf_frequency
    import simplemma
except ImportError:
    subprocess.check_call([sys.executable, "-m", "pip", "install", "-q", "wordfreq", "simplemma"])
    from wordfreq import top_n_list, word_frequency, zipf_frequency
    import simplemma

NAMES = {"fr": "French", "de": "German", "sv": "Swedish", "it": "Italian", "pt": "Portuguese"}
ES_URL = "https://kaikki.org/eswiktionary/raw-wiktextract-data.jsonl.gz"
EN_URL = "https://kaikki.org/dictionary/{n}/kaikki.org-dictionary-{n}.jsonl"
OWN_URL = "https://kaikki.org/{l}wiktionary/raw-wiktextract-data.jsonl.gz"
# Palabras de una sola letra que sí existen; el resto son entradas de letras del alfabeto.
ONE_LETTER = {"fr": "àyô", "pt": "aoeé", "it": "aeèio", "sv": "iåö", "ca": "aio", "ro": "oa", "da": "iå", "nl": "u", "pl": "iaozwu", "cs": "aiosuvkz"}
CACHE = "/tmp/kaikki"
COLS = ["rank", "lemma", "per_million", "pos", "level", "es", "en", "pronunciation", "definition_fr"]
CUTS = [(600, "A1"), (1500, "A2"), (3500, "B1"), (7000, "B2"), (14000, "C1"), (10**9, "C2")]
POS = {"noun": "n", "verb": "v", "adj": "adj", "adv": "adv", "prep": "prep", "conj": "conj", "pron": "pron",
       "det": "det", "article": "det", "intj": "interj", "num": "num", "particle": "part"}
GENDER = {"masculine": "nm", "feminine": "nf", "neuter": "nn", "common": "nc"}

CHECK_FR = ["faire du mal", "faire du bien", "faire attention", "faire partie", "faire semblant", "faire la queue", "avoir besoin de",
            "avoir envie de", "avoir lieu", "avoir peur", "avoir l'air", "en avoir marre", "en train de", "tout de suite", "tout à coup",
            "se rendre compte", "quand même", "du coup", "il y a", "à peu près", "d'ailleurs", "au fur et à mesure", "tant pis", "ça marche"]

def norm(s):
    return "".join(c for c in unicodedata.normalize("NFD", s.lower()) if unicodedata.category(c) != "Mn")

def fetch(src):
    """Devuelve una ruta local; si src es una URL la descarga una sola vez a /tmp."""
    if not src.startswith("http"): return src
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, src.split("/")[3] + "-" + src.rsplit("/", 1)[1])
    if not os.path.exists(path):
        print(f"Descargando {src} (puede tardar varios minutos)…", file=sys.stderr)
        req = urllib.request.Request(src, headers={"User-Agent": "Mozilla/5.0 build_language"})
        with urllib.request.urlopen(req) as r, open(path + ".part", "wb") as out:
            while chunk := r.read(1 << 20): out.write(chunk)
            size = r.headers.get("Content-Length")
            if size and out.tell() != int(size):   # una descarga cortada no da error por sí sola
                sys.exit(f"Descarga incompleta ({out.tell()} de {size} bytes). Vuelve a ejecutar el script.")
        os.replace(path + ".part", path)
    return path

def entries(src, lang):
    path = fetch(src)
    opener = gzip.open if path.endswith(".gz") else open
    with opener(path, "rt", encoding="utf-8") as fh:
        for line in fh:
            if f'"{lang}"' not in line: continue
            try: e = json.loads(line)
            except ValueError: continue
            if e.get("lang_code") == lang and e.get("word"): yield e

def clean(g):
    g = re.sub(r"\([^)]*\)|\[[^\]]*\]", "", g)
    return re.sub(r"\s+", " ", g).strip(" .,;:")

def short(glosses):
    """1-3 traducciones breves; si solo hay una definición larga, se recorta."""
    brief = [g for g in glosses if len(g) <= 35]
    if brief: return "; ".join(dict.fromkeys(g[0].lower() + g[1:] for g in brief[:3]))
    return (glosses[0][:70].rsplit(" ", 1)[0] + "…") if glosses else ""

def read(src, lang, side, words, formof):
    for e in entries(src, lang):
        word, pos = e["word"], e.get("pos", "")
        if pos == "name" or re.search(r"\d", word) or (" " in word and lang != "de" and word != word.lower()): continue
        glosses = []
        for s in e.get("senses", []):
            targets = s.get("form_of") or s.get("alt_of")
            if targets or "form-of" in s.get("tags", []):
                if targets and targets[0].get("word"): formof.setdefault(word.lower(), targets[0]["word"].lower())
                continue
            g = clean((s.get("glosses") or [""])[-1])
            if g and not re.match(r"(forma|plural|femenino|participio|primera|segunda|tercera) .*\bde\b", g, re.I): glosses.append(g)
        if not glosses: continue
        key = word if word[:1].isupper() and lang == "de" else word.lower()
        w = words.setdefault(key.lower(), {"word": key, "pos": "", "es": [], "en": []})
        w[side].extend(g for g in glosses if g not in w[side])
        if not w["pos"]:
            tags = set(e.get("tags", [])) | {t for s in e.get("senses", []) for t in s.get("tags", [])}
            p = POS.get(pos, "expr" if " " in word else "")
            w["pos"] = next((GENDER[t] for t in GENDER if t in tags), p) if p == "n" else p

# Símbolos admitidos por idioma: una transcripción con otros se descarta y se prueba la siguiente.
# Los idiomas sin entrada aquí se aceptan tal cual.
IPA_OK = {"fr": set("aɑeɛəiouyøœɔpbtdkɡfvszʃʒmnɲŋlʁjɥwh\u0303\u0361 .‿()-")}

def clean_ipa(ipa, lang):
    """Normaliza detalles de notación; devuelve "" si no vale para el idioma."""
    ipa = ipa.strip().strip("/[]\\").strip()
    if lang not in IPA_OK: return ipa
    for old, new in (("ˈ", ""), ("ˌ", ""), ("ː", ""), ("g", "ɡ"), ("r", "ʁ"), ("ʀ", "ʁ")):
        ipa = ipa.replace(old, new)
    return ipa if set(unicodedata.normalize("NFD", ipa)) <= IPA_OK[lang] else ""

def set_pronunciation(rows, lang, sources):
    """Rellena la fonética. Las fuentes van de más a menos fiable; si ninguna vale, queda vacía."""
    pending = {}
    for row in rows: pending.setdefault(row["lemma"].lower(), []).append(row)
    total, used = len(pending), []
    for name, src in sources:
        found = 0
        try:
            for e in entries(src, lang):
                key = e["word"].lower()
                if key not in pending: continue
                ipa = next(filter(None, (clean_ipa(x.get("ipa", ""), lang) for x in e.get("sounds", []))), "")
                if not ipa: continue
                for row in pending.pop(key): row["pronunciation"] = ipa
                found += 1
        except OSError as err:
            print(f"Fonética: sin la fuente {name} ({err}).", file=sys.stderr)
        used.append(f"{name} {found}")
    # Sin dato en ninguna fuente: se conserva la anterior solo si es válida.
    for group in pending.values():
        for row in group: row["pronunciation"] = clean_ipa(row.get("pronunciation") or "", lang)
    print(f"Fonética ({total} palabras): " + ", ".join(used) + f", sin fuente {len(pending)}", file=sys.stderr)

def ipa_sources(lang, a):
    return [("wiktionary propio", a.own_file or OWN_URL.format(l=lang)),
            ("wiktionary inglés", a.en_file or EN_URL.format(n=NAMES[lang])),
            ("wiktionary español", a.es_file)]

def only_pronunciation(lang, a):
    """Actualiza solo la columna de fonética; el resto del diccionario no cambia."""
    path = f"data/{lang}.tsv"
    rows = load_tsv(path)
    columns = list(rows[0])
    set_pronunciation(rows, lang, ipa_sources(lang, a))
    save_tsv(path, columns, rows)

def load_tsv(path):
    if not os.path.exists(path): return []
    return list(csv.DictReader(open(path, encoding="utf-8"), delimiter="\t"))

def save_tsv(path, cols, rows):
    with open(path, "w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=cols, delimiter="\t", lineterminator="\n", extrasaction="ignore")
        w.writeheader(); w.writerows(rows)

def add_own_edition(rows, lang, src):
    """Del Wiktionary del propio idioma: traducciones al español que falten y (francés) definiciones."""
    by_word = {r["lemma"].lower(): r for r in rows}
    found, defs = {}, {}
    try:
        for e in entries(src, lang):
            key = e["word"].lower()
            if key not in by_word: continue
            for block in [e, *e.get("senses", [])]:
                for t in block.get("translations", []):
                    if (t.get("lang_code") or t.get("code")) == "es" and t.get("word"):
                        found.setdefault(key, {})[t["word"].strip()] = 1
            for sense in e.get("senses", []):
                if key in defs or sense.get("form_of") or "form-of" in sense.get("tags", []) or not sense.get("glosses"): continue
                defs[key] = sense["glosses"][-1].strip()
    except OSError as err:
        print(f"Sin Wiktionary propio de «{lang}» ({err}); sigo sin él.", file=sys.stderr)
    for key, row in by_word.items():
        if not row["es"] and key in found: row["es"] = "; ".join(list(found[key])[:3])
        if lang == "fr":
            d = defs.get(key, "")
            row["definition_fr"] = d if len(d) <= 110 else d[:110].rsplit(" ", 1)[0] + "…"

def add_pivot(rows, es_src):
    """Último recurso: traduce vía inglés (palabra -> glosa inglesa -> español), exigiendo la misma categoría."""
    english = {}
    for e in entries(es_src, "en"):
        for sense in e.get("senses", []):
            g = clean((sense.get("glosses") or [""])[-1])
            if g and len(g) <= 30 and not sense.get("form_of") and "form-of" not in sense.get("tags", []):
                english.setdefault((e["word"].lower(), POS.get(e.get("pos", ""), "")), g[0].lower() + g[1:])
                break
    n = 0
    for row in rows:
        if row["es"]: continue
        pos = "n" if row["pos"] in GENDER.values() else row["pos"]
        for gloss in re.split(r"[;,]", row["en"]):
            key = re.sub(r"^(to|a|an|the) ", "", gloss.strip().lower())
            tries = ("", "v", "adv", "interj", "adj", "prep", "conj") if pos == "expr" else (pos,)
            hit = next((english[(k, p)] for p in tries for k in (key, gloss.strip().lower()) if (k, p) in english), "")
            if hit: row["es"] = hit; n += 1; break
    print(f"{n} traducidas vía inglés", file=sys.stderr)

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("langs", nargs="*", metavar="lang")
    ap.add_argument("--keep", type=int, default=20000); ap.add_argument("--reset-levels", action="store_true")
    ap.add_argument("--es-file", default=ES_URL); ap.add_argument("--en-file"); ap.add_argument("--own-file")
    ap.add_argument("--solo-fonetica", action="store_true")
    a = ap.parse_args()
    if set(a.langs) - set(NAMES): sys.exit("Languages: " + ", ".join(NAMES))
    os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))   # works from any folder
    for lang in a.langs or [l for l in NAMES if os.path.exists(f"data/{l}.tsv")]:
        print(f"== {lang}", file=sys.stderr)
        only_pronunciation(lang, a) if a.solo_fonetica else build(lang, a)

def build(lang, a):
    words, formof = {}, {}
    read(a.es_file, lang, "es", words, formof)
    read(a.en_file or EN_URL.format(n=NAMES[lang]), lang, "en", words, formof)
    if not words: sys.exit("No se ha leído ninguna palabra: revisa los ficheros descargados en " + CACHE)

    freq, forms = {}, {}
    for form in top_n_list(lang, 200000, wordlist="best"):
        f = word_frequency(form, lang) * 1e6
        own = form in words and " " not in form
        base = formof.get(form)
        if base not in words: base = simplemma.lemmatize(form, lang=lang).lower() if not own else None
        if base == form or base not in words: base = None
        if own and base:     # ambigua (porte = sustantivo y forma de porter): se reparte la frecuencia
            share = 0.3 if f < 200 else 0.03
            freq[form] = freq.get(form, 0) + f * share; freq[base] = freq.get(base, 0) + f * (1 - share)
        elif own: freq[form] = freq.get(form, 0) + f
        elif base: freq[base] = freq.get(base, 0) + f; forms[norm(form)] = norm(base)

    old = {r["lemma"].lower(): r for r in load_tsv(f"data/{lang}.tsv")}
    rows = []
    for key in [k for k in sorted(freq, key=lambda k: -freq[k]) if " " not in k and (len(k) > 1 and any(c.isalpha() for c in k) or k in ONE_LETTER.get(lang, ""))][:a.keep]:
        w, prev = words[key], old.get(key, {})
        rank = len(rows) + 1
        level = next(l for limit, l in CUTS if rank <= limit)
        rows.append({"rank": rank, "lemma": w["word"], "per_million": round(freq[key], 3), "pos": w["pos"],
                     "level": level if a.reset_levels else prev.get("level") or level,
                     "es": short(w["es"]), "en": short(w["en"]), "pronunciation": prev.get("pronunciation", ""),
                     "definition_fr": prev.get("definition_fr", "")})

    set_pronunciation(rows, lang, ipa_sources(lang, a))

    # Expresiones: van al final del mismo TSV (pos = expr, sin rango). Las que ya estaban no se tocan.
    exprs = [r for r in old.values() if r.get("pos") == "expr"]
    seen = {r["lemma"].lower() for r in exprs} | {r["lemma"].lower() for r in rows}
    found = [k for k, w in words.items() if " " in k and k not in seen and (w["es"] or w["en"]) and w["pos"] not in ("n", "nm", "nf", "nn", "nc")]
    found.sort(key=lambda k: (not words[k]["es"], -zipf_frequency(k, lang)))
    for i, k in enumerate(found):
        exprs.append({"lemma": words[k]["word"], "pos": "expr", "level": "A2" if i < 100 else "B1" if i < 400 else "B2" if i < 900 else "C1",
                      "es": short(words[k]["es"]), "en": short(words[k]["en"])})
    # Rellenar el español que falte, en palabras y expresiones.
    add_own_edition(rows + exprs, lang, a.own_file or OWN_URL.format(l=lang))
    add_pivot(rows + exprs, a.es_file)
    # Se comprueba al final: algunos idiomas tienen poco español directo y lo ganan en los pasos de relleno.
    with_es = sum(bool(r["es"]) for r in rows)
    if a.es_file == ES_URL and (len(rows) < 5000 or with_es < 2000):
        sys.exit(f"Resultado sospechosamente pequeño: {len(rows)} palabras, {with_es} con español. No se ha escrito el diccionario.")
    keys = {norm(r["lemma"]) for r in rows}
    with open(f"data/{lang}-forms.tsv", "w", encoding="utf-8", newline="") as fh:
        fh.writelines(f"{f}\t{l}\n" for f, l in sorted(forms.items()) if l in keys and f != l)

    save_tsv(f"data/{lang}.tsv", COLS, rows + exprs)

    if lang == "fr":   # control: expresiones muy comunes que tienen que estar
        have = {r["lemma"].lower() for r in rows + exprs}
        missing = [x for x in CHECK_FR if x not in have]
        print(f"CONTROL: {len(CHECK_FR) - len(missing)} de {len(CHECK_FR)} expresiones comunes. Faltan: {', '.join(missing) or 'ninguna'}", file=sys.stderr)

    print(f"{len(rows)} palabras ({sum(1 for r in rows if r['es'])} con español) · {len(exprs)} expresiones · {sum(1 for r in rows[:3500] if r["es"])} de las 3500 más frecuentes con español · {len(forms)} formas", file=sys.stderr)

if __name__ == "__main__": main()
