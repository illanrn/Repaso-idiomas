#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Enrichit une liste de fréquence française avec traductions et niveaux CECR.

Usage :
    py enrich_french_tsv.py fr-frequency.tsv

Sortie : fr-frequency-enriched.tsv, dans le même dossier que le fichier source.

Sources téléchargées une seule fois dans ./vocabulaire-dictionaries-cache :
- FreeDict français-espagnol : traductions ES
- FreeDict français-anglais : traductions EN
- FLELex CRF (CENTAL/UCLouvain) : niveaux CECR A1-C2
- Wiktionnaire français via son API MediaWiki : définitions FR pour les 10 000 premiers lemmes

Aucune clé API ni bibliothèque Python externe n'est nécessaire.
"""

from __future__ import annotations

import csv
import gzip
import html
import io
import json
import re
import sys
import tarfile
import time
import unicodedata
import urllib.parse
import urllib.request
from pathlib import Path

# URLs officielles des ressources. FLELex CRF fournit des fréquences A1-C2.
URLS = {
    "es": "https://download.freedict.org/dictionaries/fra-spa/2026.12.07/freedict-fra-spa-2026.12.07.stardict.tar.xz",
    "en": "https://download.freedict.org/dictionaries/fra-eng/0.4.1/freedict-fra-eng-0.4.1.stardict.tar.xz",
    "flelex": "https://cental.uclouvain.be/cefrlex/static/resources/fr/FleLex_CRF.csv",
}
WIKTIONARY_API = "https://fr.wiktionary.org/w/api.php"
LEVELS = ("A1", "A2", "B1", "B2", "C1", "C2")
USER_AGENT = "VocabulaireFrenchWordList/1.0 (personal vocabulary project)"


def norm(text: object, strip_accents: bool = False) -> str:
    """Normalisation pour rapprocher les lemmes des différentes sources."""
    value = str(text or "").strip().lower().replace("’", "'")
    value = unicodedata.normalize("NFC", value)
    if strip_accents:
        value = "".join(
            char for char in unicodedata.normalize("NFD", value)
            if unicodedata.category(char) != "Mn"
        )
    value = re.sub(r"\s+", " ", value)
    return value.strip(" \t\r\n.,;:!?()[]{}\"'")


def lookup(mapping: dict[str, str], word: str) -> str:
    """Accent-sensitive match first, accent-insensitive fallback second."""
    exact = norm(word)
    if exact in mapping:
        return mapping[exact]
    return mapping.get(norm(word, strip_accents=True), "")


def fetch(url: str, destination: Path) -> Path:
    """Download a file once, showing progress and keeping a partial file safe."""
    if destination.exists() and destination.stat().st_size > 1000:
        print(f"  Cache : {destination.name}")
        return destination

    destination.parent.mkdir(parents=True, exist_ok=True)
    temporary = destination.with_suffix(destination.suffix + ".part")
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    print(f"  Téléchargement : {url}")
    try:
        with urllib.request.urlopen(request, timeout=90) as response, temporary.open("wb") as out:
            total = int(response.headers.get("Content-Length") or 0)
            received = 0
            while True:
                chunk = response.read(1024 * 1024)
                if not chunk:
                    break
                out.write(chunk)
                received += len(chunk)
                if total:
                    print(f"    {received / total:6.1%}", end="\r", flush=True)
        temporary.replace(destination)
        print(f"  Terminé : {destination.name} ({destination.stat().st_size / 1024 / 1024:.1f} Mo)")
    except Exception:
        temporary.unlink(missing_ok=True)
        raise
    return destination


def clean_markup(value: str) -> str:
    value = re.sub(r"<br\s*/?>", "; ", value, flags=re.I)
    value = re.sub(r"</(?:p|div|li)>", "; ", value, flags=re.I)
    value = re.sub(r"<[^>]+>", " ", value)
    value = html.unescape(value)
    return re.sub(r"\s+", " ", value).strip(" ;\t\n")


def parse_freedict_entry(raw: str) -> dict[str, str]:
    """Split the flattened FreeDict entry into its independent data fields.

    FreeDict StarDict/DICTD exports flatten TEI markup into display text. In
    the French-Spanish package this can look like:
        /a.vwaʁ/; noun; haber; ; bienes; ; Ensemble des biens ...
    The old importer stored that entire string in the Spanish translation.
    """
    text = clean_markup(raw)
    parts = [re.sub(r"\s+", " ", part).strip() for part in text.split(";")]
    parts = [part for part in parts if part]

    pronunciation = ""
    pos = ""
    definition_fr = ""
    translations: list[str] = []

    pos_values = {
        "n", "noun", "nom", "substantif", "m", "f", "masculine", "feminine",
        "masculin", "féminin", "feminin", "verb", "verbe", "v", "adjective",
        "adjectif", "adj", "adverb", "adverbe", "adv", "preposition",
        "préposition", "preposition", "pronoun", "pronom", "article",
        "determiner", "déterminant", "conjunction", "conjonction", "interjection",
        "numeral", "numéral", "proper noun", "nom propre", "locution", "expression",
        "participle", "participe", "auxiliary", "auxiliaire",
    }

    def is_pos(value: str) -> bool:
        cleaned = value.lower().strip().rstrip(".")
        if cleaned in pos_values:
            return True
        # Common compound forms such as "noun masculine" or "verb transitive".
        return bool(re.match(
            r"^(?:noun|nom|verb|verbe|adjective|adjectif|adverb|adverbe|pronoun|pronom)\b",
            cleaned,
        ))

    for part in parts:
        candidate = part.strip()
        if not pronunciation and re.fullmatch(r"[/\[]\s*[^/\]]{1,40}\s*[/\]]", candidate):
            pronunciation = candidate.strip("/[] ")
            continue
        if not pos and is_pos(candidate):
            pos = candidate

    # The French explanation is normally the longest sentence-like part of
    # the FreeDict entry; translations are retained separately.
    definition_candidates = []
    french_markers = re.compile(
        r"\b(?:de|du|des|d'|un|une|le|la|les|qui|que|dans|pour|par|avec|est|être|avoir|où|au|aux|son|sa|ses|leur|ou)\b",
        re.I,
    )
    for part in parts:
        if part == pos or (pronunciation and pronunciation in part):
            continue
        if len(part) >= 38 and len(part.split()) >= 6 and french_markers.search(part):
            definition_candidates.append(part)

    if definition_candidates:
        # Usually this is the French definition at the end of the entry.
        definition_fr = definition_candidates[-1]

    for part in parts:
        if part == pos or (pronunciation and pronunciation in part) or part == definition_fr:
            continue
        if part not in translations:
            translations.append(part)

    return {
        "pronunciation": pronunciation,
        "pos": pos,
        "translation": "; ".join(translations),
        "definition_fr": definition_fr,
    }


def merge_dictionary_entries(first: dict[str, str] | None, second: dict[str, str]) -> dict[str, str]:
    """Merge duplicate headwords while keeping every field in its own column."""
    if not first:
        return dict(second)
    merged = dict(first)
    for field in ("pos", "translation"):
        values = [value.strip() for value in (first.get(field, ""), second.get(field, "")) if value.strip()]
        unique = list(dict.fromkeys(item for value in values for item in value.split("; ") if item))
        merged[field] = "; ".join(unique)
    if not merged.get("pronunciation") and second.get("pronunciation"):
        merged["pronunciation"] = second["pronunciation"]
    definitions = list(dict.fromkeys(
        value for value in (first.get("definition_fr", ""), second.get("definition_fr", ""))
        if value
    ))
    merged["definition_fr"] = " ; ".join(definitions)
    return merged


def stardict_dictionary(archive_path: Path) -> dict[str, dict[str, str]]:
    """Read and structure FreeDict entries from StarDict or dictd archives."""
    print(f"  Lecture du dictionnaire : {archive_path.name}")
    with tarfile.open(archive_path, "r:*") as archive:
        members = archive.getmembers()
        text_index = next((m for m in members if m.name.endswith(".index")), None)
        binary_index = next((m for m in members if m.name.endswith(".idx")), None)
        compressed_index = next((m for m in members if m.name.endswith(".idx.gz")), None)
        dict_member = next(
            (m for m in members if m.name.endswith(".dict.dz") or m.name.endswith(".dict")),
            None,
        )
        if not (text_index or binary_index or compressed_index) or not dict_member:
            found = ", ".join(Path(m.name).name for m in members if not m.isdir())
            raise RuntimeError(
                f"Archive FreeDict non reconnue : {archive_path.name}. "
                f"Fichiers trouvés : {found or '(aucun)'}"
            )
        index_member = text_index or binary_index or compressed_index
        index_file = archive.extractfile(index_member)
        dict_file = archive.extractfile(dict_member)
        if index_file is None or dict_file is None:
            raise RuntimeError(f"Impossible de lire les fichiers de : {archive_path.name}")
        index_data = index_file.read()
        dictionary_data = dict_file.read()

    if dict_member.name.endswith(".dz"):
        dictionary_data = gzip.decompress(dictionary_data)
    if index_member.name.endswith(".idx.gz"):
        index_data = gzip.decompress(index_data)

    result: dict[str, dict[str, str]] = {}

    def add_entry(headword: str, raw: bytes) -> None:
        if not headword:
            return
        parsed = parse_freedict_entry(raw.decode("utf-8", "replace"))
        if not any(parsed.values()):
            return
        for key in dict.fromkeys((norm(headword), norm(headword, strip_accents=True))):
            result[key] = merge_dictionary_entries(result.get(key), parsed)

    if index_member.name.endswith(".index"):
        for raw_line in index_data.decode("utf-8", "replace").splitlines():
            fields = raw_line.split("\t")
            if len(fields) < 3:
                continue
            headword = fields[0].strip()
            try:
                start, end = int(fields[-2]), int(fields[-1])
            except ValueError:
                continue
            if 0 <= start < end <= len(dictionary_data):
                add_entry(headword, dictionary_data[start:end])
    else:
        offset = 0
        while offset < len(index_data):
            end = index_data.find(b"\0", offset)
            if end < 0 or end + 9 > len(index_data):
                break
            headword = index_data[offset:end].decode("utf-8", "replace")
            start = int.from_bytes(index_data[end + 1:end + 5], "big")
            size = int.from_bytes(index_data[end + 5:end + 9], "big")
            if start + size <= len(dictionary_data):
                add_entry(headword, dictionary_data[start:start + size])
            offset = end + 9

    if not result:
        raise RuntimeError(
            f"Index reconnu mais aucune entrée exploitable dans {archive_path.name}. "
            "Le format ou les offsets du dictionnaire ont changé."
        )
    print(f"    {len(result):,} clés chargées")
    return result


def read_flelex(path: Path) -> dict[str, str]:
    """Map each FLELex lemma to its first observed CEFR level (A1 to C2)."""
    print("  Lecture de FLELex CRF…")
    text = path.read_text(encoding="utf-8-sig", errors="replace")
    sample = text[:8192]
    try:
        dialect = csv.Sniffer().sniff(sample, delimiters="\t,;")
        delimiter = dialect.delimiter
    except csv.Error:
        delimiter = "\t" if "\t" in sample.splitlines()[0] else ","

    rows = csv.DictReader(io.StringIO(text), delimiter=delimiter)
    if not rows.fieldnames:
        raise RuntimeError("FLELex ne contient pas d'en-tête reconnu.")

    headers = {re.sub(r"[^a-z0-9]", "", h.lower()): h for h in rows.fieldnames if h}
    word_col = next((headers[n] for n in ("word", "lemma", "lem", "mot") if n in headers), None)
    if not word_col:
        # Anciennes variantes : première colonne = lemme.
        word_col = rows.fieldnames[0]

    level_cols = {}
    for level in LEVELS:
        # FLELex_CRF.csv uses columns named freq_a1, freq_a2, ... freq_c2.
        # After header normalisation these become freqa1, freqa2, etc.
        accepted_names = {
            level.lower(),
            f"freq{level.lower()}",
            f"{level.lower()}freq",
            f"levelfreq{level.lower()}",
            f"frequency{level.lower()}",
            f"{level.lower()}frequency",
        }
        col = next((original for cleaned, original in headers.items()
                    if cleaned in accepted_names), None)
        if col:
            level_cols[level] = col

    # Certains exports exposent directement une colonne de niveau calculé.
    direct_level_col = next((headers[n] for n in ("cefr", "cefrlevel", "level", "niveau") if n in headers), None)
    if not level_cols and not direct_level_col:
        raise RuntimeError(
            "Colonnes de niveau introuvables dans FLELex : "
            f"{rows.fieldnames}. En-têtes normalisés : {list(headers)}"
        )

    result: dict[str, str] = {}
    for row in rows:
        lemma = (row.get(word_col) or "").strip()
        if not lemma:
            continue
        level = ""
        if direct_level_col:
            candidate = (row.get(direct_level_col) or "").strip().upper()
            if candidate in LEVELS:
                level = candidate
        if not level and level_cols:
            # Méthode de première apparition : premier niveau où la fréquence est > 0.
            for candidate in LEVELS:
                col = level_cols.get(candidate)
                if not col:
                    continue
                raw = (row.get(col) or "0").strip().replace(",", ".")
                try:
                    present = float(raw) > 0
                except ValueError:
                    present = False
                if present:
                    level = candidate
                    break
        if level:
            result.setdefault(norm(lemma), level)
            result.setdefault(norm(lemma, strip_accents=True), level)
    print(f"    {len(result):,} correspondances de lemmes/niveaux")
    return result


def batched(items: list[str], size: int):
    for start in range(0, len(items), size):
        yield items[start:start + size]


def wiktionary_definitions(words: list[str], cache_dir: Path, limit: int = 10_000) -> dict[str, str]:
    """Fetch French definitions for the first `limit` words, with a durable cache.

    MediaWiki plaintext extracts do not retain wikitext definition markers (#),
    so parsing is handled by extract_french_gloss() using the rendered numbering.
    Requests are deliberately throttled and HTTP 429 responses honour Retry-After.
    """
    cache_file = cache_dir / "wiktionary-fr-definitions.json"
    try:
        cache = json.loads(cache_file.read_text(encoding="utf-8")) if cache_file.exists() else {}
    except (OSError, json.JSONDecodeError):
        cache = {}

    # The source contains 80,000 rows, but the application currently uses the
    # first 10,000. Do not spend hours querying definitions outside that range.
    selected = [w for w in words[:limit] if w]
    missing = [w for w in selected if norm(w) not in cache and norm(w, strip_accents=True) not in cache]
    if not missing:
        print("  Définitions françaises : cache complet pour les mots ciblés")
        return cache

    batch_size = 40  # MediaWiki allows up to 50 titles for ordinary clients.
    total_batches = (len(missing) + batch_size - 1) // batch_size
    print(f"  Définitions françaises : {len(missing):,} mots à rechercher ({total_batches:,} lots, maximum {limit:,} mots)")
    consecutive_rate_limits = 0

    for batch_number, batch in enumerate(batched(missing, batch_size), start=1):
        params = {
            "action": "query",
            "format": "json",
            "formatversion": "2",
            "prop": "extracts",
            "explaintext": "1",
            "exsectionformat": "plain",
            "redirects": "1",
            "titles": "|".join(batch),
        }
        url = WIKTIONARY_API + "?" + urllib.parse.urlencode(params)
        payload = None
        for attempt in range(8):
            request = urllib.request.Request(
                url,
                headers={
                    "User-Agent": USER_AGENT + " (local personal vocabulary project)",
                    "Accept": "application/json",
                },
            )
            try:
                with urllib.request.urlopen(request, timeout=60) as response:
                    payload = json.loads(response.read().decode("utf-8"))
                consecutive_rate_limits = 0
                break
            except urllib.error.HTTPError as error:
                if error.code == 429 or error.code in (500, 502, 503, 504):
                    retry_after = error.headers.get("Retry-After", "")
                    try:
                        wait_seconds = max(5, min(300, int(retry_after)))
                    except (TypeError, ValueError):
                        wait_seconds = min(300, 10 * (2 ** min(attempt, 4)))
                    consecutive_rate_limits += 1
                    print(f"    Limite Wiktionary (HTTP {error.code}), pause de {wait_seconds}s puis reprise du lot {batch_number}…")
                    time.sleep(wait_seconds)
                    continue
                print(f"    Lot {batch_number}: erreur HTTP {error.code}; ignoré")
                break
            except Exception as error:
                if attempt == 7:
                    print(f"    Lot {batch_number}: échec ({error}); ignoré")
                else:
                    wait_seconds = min(120, 5 * (2 ** attempt))
                    print(f"    Lot {batch_number}: {error}; nouvelle tentative dans {wait_seconds}s")
                    time.sleep(wait_seconds)

        if payload:
            pages = payload.get("query", {}).get("pages", [])
            for page in pages:
                title = page.get("title", "")
                extract = page.get("extract", "")
                definition = extract_french_gloss(extract)
                if definition:
                    cache[norm(title)] = definition
                    cache.setdefault(norm(title, strip_accents=True), definition)
        else:
            # Do not keep sending requests after a sustained rate limit or outage.
            # The cache is safe; rerunning later resumes at the first missing word.
            cache_file.write_text(json.dumps(cache, ensure_ascii=False), encoding="utf-8")
            print("    Arrêt prudent : Wiktionary ne répond pas. Relancez plus tard ; le cache est conservé.")
            break

        # Save after EVERY batch: an interruption never loses hours of work.
        cache_file.write_text(json.dumps(cache, ensure_ascii=False), encoding="utf-8")
        if batch_number % 5 == 0 or batch_number == total_batches:
            print(f"    Lots traités : {batch_number}/{total_batches} · définitions en cache : {len(cache):,}")

        # Respectful baseline delay. After repeated 429s, increase the pause.
        time.sleep(5 if consecutive_rate_limits == 0 else 15)

    print(f"  Définitions obtenues ou conservées en cache : {len(cache):,}")
    return cache

def extract_french_gloss(extract: str) -> str:
    """Extract up to two French definitions from a MediaWiki plaintext extract.

    With explaintext=1, MediaWiki removes wikitext markers such as '#'. The
    remaining definitions are usually numbered ("1.", "2.") or shown as
    short unnumbered lines below the French part-of-speech heading.
    """
    if not extract:
        return ""

    lines = [re.sub(r"\s+", " ", line).strip() for line in extract.splitlines()]
    # Prefer the French-language section, but tolerate extracts that already
    # start directly at the French entry.
    start = 0
    for index, line in enumerate(lines):
        normalized = line.lower().strip(" =[]")
        if normalized.startswith("français") or normalized.startswith("francais"):
            start = index + 1
            break

    definitions = []
    for line in lines[start:]:
        if not line:
            continue
        # Stop at the next language section.
        if re.match(r"^={2,}\s*[^=]+\s*={2,}$", line) and definitions:
            break
        # Ignore headings, pronunciation, etymology and usage examples.
        if line.startswith("=") or "modifier le wikicode" in line.lower():
            continue
        if re.match(r"^(?:étymologie|prononciation|synonymes|antonymes|dérivés|anagrammes|notes|voir aussi)\b", line, re.I):
            continue

        candidate = re.sub(r"^\s*(?:\d+[.)]?|[*#]+)\s*", "", line)
        candidate = re.sub(r"^\[[^]]+\]\s*", "", candidate)
        candidate = clean_markup(candidate)
        # Definition lines are prose, not headings or example sentences.
        if len(candidate) < 12 or candidate.endswith(":"):
            continue
        if candidate not in definitions:
            definitions.append(candidate)
        if len(definitions) >= 2:
            break

    return " ; ".join(definitions)[:700]

def read_frequency_file(source: Path):
    with source.open("r", encoding="utf-8-sig", newline="") as handle:
        first = handle.readline()
        delimiter = "\t" if "\t" in first else ","
        handle.seek(0)
        reader = csv.DictReader(handle, delimiter=delimiter)
        if not reader.fieldnames:
            raise RuntimeError("Le fichier source n'a pas d'en-tête.")
        rows = list(reader)
    return rows, reader.fieldnames


def rank_fallback(rank: int) -> str:
    """Fallback pragmatique si un mot n'existe pas dans FLELex.

    Les seuils sont volontairement simples pour la liste de 10 000 mots :
    1-500 A1, 501-1000 A2, 1001-2000 B1, 2001-4000 B2,
    4001-7000 C1, 7001+ C2.
    """
    if rank <= 500:
        return "A1"
    if rank <= 1000:
        return "A2"
    if rank <= 2000:
        return "B1"
    if rank <= 4000:
        return "B2"
    if rank <= 7000:
        return "C1"
    return "C2"


def main() -> int:
    if len(sys.argv) < 2:
        print("Usage : py enrich_french_tsv.py fr-frequency.tsv")
        return 2

    source = Path(sys.argv[1]).expanduser().resolve()
    if not source.is_file():
        print(f"Fichier introuvable : {source}")
        print("Astuce : place le script et le TSV dans le même dossier, ouvre CMD dans ce dossier, puis lance :")
        print(f'  py "{Path(__file__).name}" "NOM-DU-FICHIER.tsv"')
        return 2

    cache_dir = source.parent / "vocabulaire-dictionaries-cache"
    cache_dir.mkdir(exist_ok=True)
    print("\n=== 1/4 · Téléchargement des dictionnaires et de FLELex ===")
    es_file = fetch(URLS["es"], cache_dir / "freedict-fra-spa.tar.xz")
    en_file = fetch(URLS["en"], cache_dir / "freedict-fra-eng.tar.xz")
    flelex_file = fetch(URLS["flelex"], cache_dir / "FleLex_CRF.csv")

    print("\n=== 2/4 · Lecture des traductions et niveaux CECR ===")
    es_dict = stardict_dictionary(es_file)
    en_dict = stardict_dictionary(en_file)
    cefr_dict = read_flelex(flelex_file)

    print("\n=== 3/4 · Lecture de la liste de fréquence ===")
    rows, original_fields = read_frequency_file(source)
    if not rows:
        raise RuntimeError("Le fichier source está vacío.")

    lemma_col = next((name for name in ("lemma", "word", "mot", "term") if name in original_fields), None)
    rank_col = next((name for name in ("rank", "ranking", "position") if name in original_fields), None)
    if not lemma_col:
        raise RuntimeError(f"No encuentro la columna lemma/word/mot. Cabeceras: {original_fields}")

    lemmas = [(row.get(lemma_col) or "").strip() for row in rows]
    # FreeDict already supplies French definitions for many entries. Query
    # Wiktionary only for words that still lack one, avoiding needless batches.
    words_needing_definition = []
    for row, lemma in zip(rows, lemmas):
        if not lemma or (row.get("definition_fr") or "").strip():
            continue
        es_entry = lookup(es_dict, lemma) or {}
        en_entry = lookup(en_dict, lemma) or {}
        if not (es_entry.get("definition_fr") or en_entry.get("definition_fr")):
            words_needing_definition.append(lemma)
    definitions = wiktionary_definitions(words_needing_definition, cache_dir)

    print("\n=== 4/4 · Generación del TSV enriquecido ===")
    output_fields = list(original_fields)
    for column in ("pronunciation", "pos", "es", "en", "definition_fr", "level", "cefr_source"):
        if column not in output_fields:
            output_fields.append(column)

    counts = {name: 0 for name in ("pronunciation", "pos", "es", "en", "definition_fr", "level")}
    for index, row in enumerate(rows, start=1):
        lemma = (row.get(lemma_col) or "").strip()
        if not lemma:
            continue
        rank = 0
        if rank_col:
            try:
                rank = int(float(row.get(rank_col) or 0))
            except ValueError:
                pass
        rank = rank or index

        # FreeDict records contain several independent fields. Never put the
        # whole formatted record into the translation column.
        es_entry = lookup(es_dict, lemma) or {}
        en_entry = lookup(en_dict, lemma) or {}
        for column in ("pronunciation", "pos"):
            if not (row.get(column) or "").strip():
                value = es_entry.get(column) or en_entry.get(column) or ""
                if value:
                    row[column] = value
                    counts[column] += 1

        previous_record_was_mixed = False
        for column, entry in (("es", es_entry), ("en", en_entry)):
            existing = (row.get(column) or "").strip()
            # Repair TSVs produced by the previous importer, which put the
            # pronunciation, POS and French definition inside es/en.
            existing_is_mixed = bool(existing and (
                re.search(r"[/\[][^/\]]{1,40}[/\]]", existing)
                or re.search(r";\s*(?:noun|nom|verb|verbe|adjective|adjectif)\b", existing, re.I)
                or len(existing) > 160
            ))
            previous_record_was_mixed = previous_record_was_mixed or existing_is_mixed
            if (not existing or existing_is_mixed) and entry.get("translation"):
                row[column] = entry["translation"]
                counts[column] += 1

        if not (row.get("definition_fr") or "").strip() or previous_record_was_mixed:
            # Prefer a French definition attached to the FreeDict sense; use
            # Wiktionary only when FreeDict has no French explanation.
            value = (es_entry.get("definition_fr") or en_entry.get("definition_fr")
                     or lookup(definitions, lemma) or "")
            if value:
                row["definition_fr"] = value
                counts["definition_fr"] += 1

        if not (row.get("level") or "").strip():
            level = lookup(cefr_dict, lemma)
            if level:
                row["level"] = level
                row["cefr_source"] = "FLELex-CRF-first-occurrence"
            else:
                row["level"] = rank_fallback(rank)
                row["cefr_source"] = "frequency-rank-fallback"
            counts["level"] += 1
        elif not (row.get("cefr_source") or "").strip():
            row["cefr_source"] = "provided-in-source"

    target = source.with_name(source.stem + "-enriched.tsv")
    with target.open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=output_fields, delimiter="\t", extrasaction="ignore")
        writer.writeheader()
        writer.writerows(rows)

    total = len(rows)
    print(f"\nFichier créé : {target}")
    print(f"Mots traités : {total:,}")
    print("Ajouts : " + " · ".join(f"{name} {count:,}/{total:,}" for name, count in counts.items()))
    print("\nNiveaux : FLELex-CRF = premier niveau A1-C2 où le lemme apparaît.")
    print("Mots absents de FLELex : classement de secours par rang (A1 1-500, A2 501-1000, B1 1001-2000, B2 2001-4000, C1 4001-7000, C2 7001+).")
    print("Sources : FreeDict (prononciation, catégorie, traductions, définitions FR), Wiktionnaire (définitions FR de secours), FLELex CRF (CECR). Consulte les licences avant redistribution.")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except KeyboardInterrupt:
        print("\nInterrompu. Les téléchargements terminés et le cache des définitions sont conservés.")
        raise SystemExit(130)
    except Exception as exc:
        print(f"\nERREUR : {exc}")
        raise SystemExit(1)
