/* --------------------------------------------------------------------------
   Vocabulaire — lógica de la aplicación

   Este proyecto está pensado para GitHub Pages: no hay servidor, cuentas ni
   llamadas a APIs. El progreso se guarda en localStorage y puede exportarse
   e importarse como JSON.
   -------------------------------------------------------------------------- */
(() => {
  "use strict";

  // ------------------------------------------------------------------------
  // Configuración y estado
  // ------------------------------------------------------------------------
  const LANGUAGES_URL = "data/languages.json";
  let pageSize = Number(localStorage.getItem("vocab.pageSize")) || 50;
  const DAY = 24 * 60 * 60 * 1000;
  // Ninguna palabra conocida tarda más de MAX_DAYS en volver a repasarse.
  const MAX_DAYS = 30;
  const spreadDue = () => Date.now() + Math.ceil(Math.random() * MAX_DAYS) * DAY;

  const state = {
    words: [],
    languages: [],
    language: null,
    page: 0,
    queue: [],
    current: null,
    answered: false,
    dirtyLanguages: new Set(),
    loadToken: 0,
    testItems: [],
    placement: null
  };

  const $ = (id) => document.getElementById(id);
  const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);

  // Con memoria: buscar, guardar y clasificar normalizan los mismos textos miles de veces.
  const normalized = new Map();
  function normalize(value) {
    const text = String(value || "");
    let result = normalized.get(text);
    if (result === undefined) {
      result = text
        .toLocaleLowerCase(state.language?.locale || "fr")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[’']/g, "'")
        .trim();
      normalized.set(text, result);
    }
    return result;
  }

  function now() {
    return Date.now();
  }

  // Palabras funcionales que normalmente no merece la pena estudiar como
  // vocabulario aislado. Se pueden mostrar desactivando el filtro de la tabla.
  const FUNCTION_WORDS = new Set((
    "à au aux avec ce cet cette ces dans de des du elle elles en et eux " +
    "il ils je j' la le les leur leurs lui ma mais me même mes moi mon " +
    "ne nos notre nous on ou par pas pour qu que qui quoi dont où sa se " +
    "ses son sur ta te tes toi ton tu un une vos votre vous y celui celle " +
    "ceux celles ceci cela lequel laquelle lesquels lesquelles aucun " +
    "aucune chaque plusieurs tout toute tous toutes"
  ).split(/\s+/));

  // Francés: lista propia. Resto de idiomas: palabras cuya categoría (pos) en el TSV es gramatical.
  const FUNCTION_POS = new Set(["det", "prep", "conj", "pron", "part"]);
  let functionSet = null;
  function isFunctionWord(lemma) {
    const key = normalize(lemma);
    if (state.language?.id === "fr") return FUNCTION_WORDS.has(key);
    if (!functionSet || functionSet.words !== state.words || functionSet.size !== state.words.length) {
      functionSet = { words: state.words, size: state.words.length, set: new Set(state.words.filter((w) => FUNCTION_POS.has(w.pos)).map((w) => normalize(w.lemma))) };
    }
    return functionSet.set.has(key);
  }

  // Clasificación de respaldo para palabras ausentes de FLELex.
  // El TSV enriquecido lleva el nivel FLELex cuando existe; estos tramos
  // solo se usan para lemas sin correspondencia en esa fuente.
  // Para una lista de 10.000 palabras: 500 / 500 / 1.000 / 2.000 / 3.000 / resto.
  const LEVEL_LIMITS = [
    [500, "A1"],
    [1000, "A2"],
    [2000, "B1"],
    [4000, "B2"],
    [7000, "C1"],
    [Infinity, "C2"]
  ];

  function estimatedLevel(rank) {
    const position = Number(rank) || 10000;
    return LEVEL_LIMITS.find(([limit]) => position <= limit)[1];
  }

  // Formas irregulares frecuentes. El objetivo es que una forma flexionada
  // apunte a la ficha del infinitivo y no cree una palabra independiente.
  const IRREGULAR_FORMS = {
    suis: "être", es: "être", est: "être", sommes: "être", êtes: "être",
    sont: "être", étais: "être", était: "être", étions: "être", étiez: "être",
    étaient: "être", été: "être", étant: "être", serai: "être", sera: "être",
    serons: "être", serez: "être", seront: "être", serais: "être", serait: "être",
    ai: "avoir", as: "avoir", a: "avoir", avons: "avoir", avez: "avoir",
    ont: "avoir", avais: "avoir", avait: "avoir", avions: "avoir", aviez: "avoir",
    avaient: "avoir", eu: "avoir", eus: "avoir", eue: "avoir", ayant: "avoir",
    vais: "aller", vas: "aller", va: "aller", allons: "aller", allez: "aller",
    vont: "aller", allais: "aller", allait: "aller", allions: "aller",
    alliez: "aller", allaient: "aller", allé: "aller", allée: "aller",
    allés: "aller", irai: "aller", ira: "aller", iront: "aller",
    fais: "faire", fait: "faire", faisons: "faire", faites: "faire",
    font: "faire", faisait: "faire", faisaient: "faire", faisais: "faire",
    appelle: "appeler", appelles: "appeler", appellent: "appeler",
    appelait: "appeler", appelaient: "appeler", appelé: "appeler",
    vend: "vendre", vends: "vendre", vendent: "vendre", vendait: "vendre",
    vendaient: "vendre", répond: "répondre", réponds: "répondre",
    répondent: "répondre", répondait: "répondre",
    ferai: "faire", fera: "faire", feront: "faire", ferait: "faire",
    peux: "pouvoir", peut: "pouvoir", pouvons: "pouvoir", pouvez: "pouvoir",
    peuvent: "pouvoir", pouvait: "pouvoir", pouvaient: "pouvoir", pu: "pouvoir",
    veux: "vouloir", veut: "vouloir", voulons: "vouloir", voulez: "vouloir",
    veulent: "vouloir", voulait: "vouloir", voulaient: "vouloir", voulu: "vouloir",
    dois: "devoir", doit: "devoir", devons: "devoir", devez: "devoir",
    doivent: "devoir", devait: "devoir", devaient: "devoir", dû: "devoir",
    sais: "savoir", sait: "savoir", savons: "savoir", savez: "savoir",
    savent: "savoir", savait: "savoir", savaient: "savoir", su: "savoir",
    dis: "dire", dit: "dire", disons: "dire", dites: "dire", disent: "dire",
    disait: "dire", disaient: "dire", vu: "voir", vois: "voir", voit: "voir",
    voyons: "voir", voyez: "voir", voient: "voir", voyait: "voir",
    venu: "venir", venue: "venir", viennent: "venir",
    viens: "venir", vient: "venir", venons: "venir", venez: "venir",
    venait: "venir", venaient: "venir", prend: "prendre", prends: "prendre",
    prenons: "prendre", prenez: "prendre", prennent: "prendre", prenait: "prendre",
    pris: "prendre", mise: "mettre", mis: "mettre", mets: "mettre",
    met: "mettre", mettons: "mettre", mettent: "mettre", mettait: "mettre",
    écrit: "écrire", écris: "écrire", écrivons: "écrire", écrivent: "écrire",
    écrivait: "écrire", lu: "lire", lis: "lire", lit: "lire", lisons: "lire",
    lisent: "lire",
  };

  // Verbos habituales usados para validar las reglas morfológicas sencillas.
  // La heurística solo acepta una forma si el infinitivo existe en el vocabulario.
  const COMMON_VERBS = new Set((
    "aimer aller appeler arriver attendre avoir boire comprendre connaître " +
    "continuer courir croire demander descendre devenir devoir dire donner " +
    "dormir écrire entendre entrer envoyer essayer être étudier expliquer " +
    "faire finir fuir gagner garder habiter jeter jouer laisser lire manger " +
    "marcher mettre monter mourir naître offrir ouvrir parler partir passer " +
    "payer penser perdre permettre plaire pleuvoir porter pouvoir prendre " +
    "préférer préparer recevoir reconnaître répondre rester retourner rire " +
    "savoir sentir sortir suivre tenir tomber travailler trouver utiliser " +
    "venir vivre voir vouloir acheter ajouter apprendre appeler apporter " +
    "construire conduire découvrir discuter espérer falloir manquer obtenir " +
    "proposer rappeler rendre réussir servir souhaiter traduire vendre visiter"
  ).split(/\s+/).map(normalize));
  const IRREGULAR_LOOKUP = new Map(
    Object.entries(IRREGULAR_FORMS).map(([form, lemma]) => [normalize(form), lemma])
  );

  // ------------------------------------------------------------------------
  // Persistencia: cada idioma tiene su propio progreso en localStorage.
  // ------------------------------------------------------------------------
  function getStorageKey(languageId = state.language?.id || "fr") {
    return `vocabulaire_progress_${languageId}_v1`;
  }

  function getLegacyStorageKeys(languageId) {
    // Migra automáticamente el progreso que guardaban las versiones anteriores.
    return languageId === "fr"
      ? ["vocabulaire_fr_v3", "vocabulaire_fr_v2", "vocabulaire_fr_v1"]
      : [];
  }

  function isCurrentLanguageDirty() {
    return Boolean(state.language && state.dirtyLanguages.has(state.language.id));
  }

  function updateExportButton() {
    // La copia incluye todos los idiomas. Se puede descargar en cualquier
    // momento, aunque no haya cambios desde la última exportación.
    const button = $("export");
    button.disabled = false;
    button.classList.toggle("dirty", state.dirtyLanguages.size > 0);
    button.title = "Descargar una copia completa del progreso de todos los idiomas";
  }

  // Se guarda solo el progreso (estado y repasos), no las traducciones: unos pocos KB en vez de varios MB.
  // Las palabras añadidas a mano se guardan completas porque no existen en el TSV.
  function serializeWords(words) {
    const manual = (w) => w.added || String(w.id).startsWith("user_");
    const touched = (w) => manual(w) || w.status !== (isFunctionWord(w.lemma) ? "ignored" : "new") || w.reps || w.due;
    return {
      v: 2,
      words: words.filter(touched).map((w) => manual(w) ? w : {
        id: w.id, lemma: w.lemma, status: w.status, due: w.due || 0, interval: w.interval || 0,
        reps: w.reps || 0, lapses: w.lapses || 0, streak: w.streak || 0, shown: w.shown || 0, shownDay: w.shownDay || "", left: w.left || 0, planDay: w.planDay || ""
      })
    };
  }

  // Reduce cualquier lista de palabras (copia antigua con traducciones incluidas, o ya compacta) a lo que hay que guardar.
  function compactRecords(words) {
    const manual = (w) => w.added || String(w.id || "").startsWith("user_");
    return words.filter((w) => w && w.lemma && (manual(w) || (w.status && w.status !== "new") || w.reps || w.seen || w.due))
      .map((w) => manual(w) ? w : {
        id: w.id, lemma: w.lemma, status: w.status || "new", due: Number(w.due) || 0, interval: Number(w.interval) || 0,
        reps: Number(w.reps || w.seen) || 0, lapses: Number(w.lapses) || 0, streak: Number(w.streak) || 0, shown: Number(w.shown) || 0, shownDay: w.shownDay || "", left: Number(w.left) || 0, planDay: w.planDay || ""
      });
  }
  const wordsOf = (parsed) => (Array.isArray(parsed) ? parsed : Array.isArray(parsed?.words) ? parsed.words : null);

  function save({ markDirty = true } = {}) {
    if (!state.language) return;

    try {
      localStorage.setItem(getStorageKey(), JSON.stringify(serializeWords([...state.words, ...(state.orphans || [])])));
    } catch (error) {
      // No interrumpimos el uso por errores de cuota o almacenamiento privado.
      console.warn("No se pudo guardar en el navegador:", error);
    }

    if (markDirty) state.dirtyLanguages.add(state.language.id);
    updateExportButton();
  }

  function loadSavedData(language) {
    let raw = localStorage.getItem(getStorageKey(language.id));

    if (!raw) {
      for (const key of getLegacyStorageKeys(language.id)) {
        raw = localStorage.getItem(key);
        if (raw) {
          // Copia el progreso antiguo a la nueva clave sin borrar el original.
          try {
            localStorage.setItem(getStorageKey(language.id), raw);
          } catch (error) {
            console.warn("No se pudo migrar la clave de progreso:", error);
          }
          break;
        }
      }
    }

    if (!raw) return;

    try {
      const parsed = JSON.parse(raw);
      const savedWords = Array.isArray(parsed) ? parsed : parsed.words;
      if (Array.isArray(savedWords)) state.words = savedWords.map(normalizeWordRecord);
    } catch (error) {
      console.warn(`No se pudo leer el progreso de ${language.name}:`, error);
    }
  }

  function downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  $("export").addEventListener("click", () => {
    // Asegura que el idioma abierto esté guardado antes de reunir el resto.
    save({ markDirty: false });

    const prefix = "vocabulaire_progress_";
    const suffix = "_v1";
    const languages = {};

    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (!key || !key.startsWith(prefix) || !key.endsWith(suffix)) continue;

      const languageId = key.slice(prefix.length, -suffix.length);
      if (!/^[a-z0-9_-]{2,12}$/.test(languageId)) continue;

      try {
        const words = wordsOf(JSON.parse(localStorage.getItem(key)));
        if (!words) continue;
        const configured = state.languages.find((item) => item.id === languageId);
        languages[languageId] = {
          languageName: configured?.name || languageId.toUpperCase(),
          words: compactRecords(words)
        };
      } catch (error) {
        console.warn(`No se pudo incluir el progreso de ${languageId} en la copia:`, error);
      }
    }

    // Incluye el idioma abierto aunque todavía no se haya generado una clave.
    if (state.language && !languages[state.language.id]) {
      languages[state.language.id] = {
        languageName: state.language.name,
        words: serializeWords([...state.words, ...(state.orphans || [])]).words
      };
    }

    const logs = {};
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (key?.startsWith("vocab.log.")) { try { logs[key.slice(10)] = JSON.parse(localStorage.getItem(key)); } catch (e) { /* registro dañado */ } }
    }
    const backup = {
      app: "Vocabulaire",
      format: "vocabulaire-multilingual-backup",
      version: 5,
      exported: new Date().toISOString(),
      languages,
      logs,
      fixes: JSON.parse(localStorage.getItem("vocab.fixes") || "{}")
    };

    if (state.shareNext) {
      state.shareNext = false;
      const file = new File([JSON.stringify(backup)], "vocabulaire-copia.txt", { type: "text/plain" });
      navigator.share({ files: [file], title: "Copia de Vocabulaire" }).catch(() => {});
      return;
    }
    downloadFile(
      JSON.stringify(backup, null, 2),
      "vocabulaire-backup-completo.json",
      "application/json"
    );
    state.dirtyLanguages.clear();
    updateExportButton();
  });

  $("backup").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    try {
      const parsed = JSON.parse(await file.text());
      const languageEntries = parsed?.languages && !Array.isArray(parsed.languages)
        ? Object.entries(parsed.languages)
        : null;

      if (languageEntries) {
        const restored = [];
        const preview = languageEntries.map(([id, payload]) => {
          const words = Array.isArray(payload) ? payload : payload?.words;
          return /^[a-z0-9_-]{2,12}$/.test(id) && Array.isArray(words)
            ? `${id} (${words.length})`
            : null;
        }).filter(Boolean);
        if (!preview.length) throw new Error("La copia no contiene datos de idiomas válidos.");
        if (!confirm(`Se van a restaurar los datos de ${preview.join(", ")}. Se sustituirá el progreso actual de esos idiomas. ¿Continuar?`)) return;

        for (const [languageId, payload] of languageEntries) {
          if (!/^[a-z0-9_-]{2,12}$/.test(languageId)) continue;
          const words = Array.isArray(payload) ? payload : payload?.words;
          if (!Array.isArray(words)) continue;
          localStorage.setItem(getStorageKey(languageId), JSON.stringify({ v: 2, words: compactRecords(words) }));
          restored.push(languageId);
        }

        if (!restored.length) throw new Error("La copia no contiene datos de idiomas válidos.");
        for (const [languageId, log] of Object.entries(parsed.logs || {})) {
          if (/^[a-z0-9_-]{2,12}$/.test(languageId) && log && typeof log === "object") localStorage.setItem(`vocab.log.${languageId}`, JSON.stringify(log));
        }
        if (parsed.fixes) localStorage.setItem("vocab.fixes", JSON.stringify({ ...JSON.parse(localStorage.getItem("vocab.fixes") || "{}"), ...parsed.fixes }));
        state.dirtyLanguages.clear();
        if (state.language && restored.includes(state.language.id)) {
          await loadLanguage(state.language.id, { discardCurrent: true }); // vuelve a leer el TSV y mezcla el progreso restaurado
        }
        updateExportButton();
        alert(`Copia restaurada. Idiomas recuperados: ${restored.join(", ")}.`);
        return;
      }

      // Compatibilidad con copias antiguas: v4 por idioma y arrays JSON.
      const importedWords = Array.isArray(parsed) ? parsed : parsed.words;
      if (!Array.isArray(importedWords)) throw new Error("El JSON no contiene palabras ni una copia multidioma válida.");

      if (parsed.languageId && parsed.languageId !== state.language?.id) {
        throw new Error(
          `Esta copia pertenece a ${parsed.languageName || parsed.languageId}. ` +
          `Selecciona ese idioma antes de restaurarla.`
        );
      }

      if (!state.language) throw new Error("Selecciona un idioma antes de restaurar esta copia antigua.");
      if (!confirm(`Se van a restaurar ${importedWords.length} palabras de ${state.language.name}. Esto sustituirá los datos actuales de ese idioma. ¿Continuar?`)) return;

      state.words = importedWords.map(normalizeWordRecord);
      localStorage.setItem(getStorageKey(), JSON.stringify(serializeWords([...state.words, ...(state.orphans || [])])));
      state.dirtyLanguages.delete(state.language.id);
      updateExportButton();
      renderAll();
      alert("Copia restaurada correctamente.");
    } catch (error) {
      const quota = error?.name === "QuotaExceededError" || /quota/i.test(error?.message || "");
      alert(quota
        ? "No se pudo restaurar: el navegador no tiene espacio. Recarga la página con la caché vaciada (por si aún usa una versión antigua) y vuelve a intentarlo. El almacenamiento se comparte con otras páginas de illanrn.github.io."
        : `No se pudo restaurar: ${error.message}`);
    } finally {
      event.target.value = "";
    }
  });

  function normalizeWordRecord(word) {
    const lemma = String(word.lemma || word.word || word.mot || "").trim();
    const rank = Number(word.rank) || null;
    return {
      ...word,
      id: word.id || `w${rank || "u"}_${normalize(lemma)}`,
      lemma,
      rank,
      level: word.level || (rank ? estimatedLevel(rank) : ""),
      pronunciation: word.pronunciation || "",
      pos: word.pos || "",
      es: word.es || "",
      en: word.en || "",
      definition_fr: word.definition_fr || "",
      status: word.status || ((isFunctionWord(lemma) || (state.language?.id !== "fr" && FUNCTION_POS.has(word.pos))) ? "ignored" : "new"),
      due: Number(word.due) || 0,
      interval: Number(word.interval) || 0,
      reps: Number(word.reps || word.seen) || 0,
      lapses: Number(word.lapses) || 0,
      streak: Number(word.streak) || 0,
      shown: Number(word.shown) || 0,
      shownDay: word.shownDay || "",
      left: Number(word.left) || 0,
      planDay: word.planDay || "",
      added: Boolean(word.added)
    };
  }

  // ------------------------------------------------------------------------
  // Importación de listas TSV/CSV
  // ------------------------------------------------------------------------
  function parseDelimitedFile(text) {
    const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim());
    if (!lines.length) return [];

    const delimiter = lines[0].includes("\t") ? "\t" : ",";
    const headers = lines[0].split(delimiter).map((cell) => cell.trim().toLowerCase().replace(/^"|"$/g, ""));
    const column = (...names) => headers.findIndex((header) => names.includes(header));

    let rankIndex = column("rank", "ranking", "position");
    let lemmaIndex = column("lemma", "word", "mot", "term");
    let frequencyIndex = column("per_million", "frequency", "freq", "count");
    const pronunciationIndex = column("pronunciation", "pron", "ipa");
    const posIndex = column("pos", "part_of_speech", "partofspeech", "category", "grammatical_category");
    const esIndex = column("es", "spanish", "español", "translation_es");
    const enIndex = column("en", "english", "translation_en");
    const definitionIndex = column("definition_fr", "definition", "définition", "definition_french");
    const levelIndex = column("level", "cefr", "cefr_level", "niveau");
    const cefrSourceIndex = column("cefr_source", "level_source", "source_cefr");

    const hasHeader = lemmaIndex >= 0;
    if (!hasHeader) {
      // Formatos simples sin cabecera: rank<TAB>lemma o una palabra por línea.
      const firstCells = lines[0].split(delimiter);
      rankIndex = firstCells.length > 1 && /^\d+$/.test(firstCells[0].trim()) ? 0 : -1;
      lemmaIndex = rankIndex >= 0 ? 1 : 0;
      frequencyIndex = -1;
    }

    return lines.slice(hasHeader ? 1 : 0).map((line, index) => {
      const cells = line.split(delimiter).map((cell) => cell.trim().replace(/^"|"$/g, ""));
      const lemma = cells[lemmaIndex];
      if (!lemma) return null;

      const rank = (rankIndex >= 0 ? Number(cells[rankIndex]) : 0) || index + 1;
      return normalizeWordRecord({
        id: `w${rank}_${normalize(lemma)}`,
        rank,
        lemma,
        freq: frequencyIndex >= 0 ? Number(String(cells[frequencyIndex]).replace(",", ".")) : null,
        pronunciation: pronunciationIndex >= 0 ? cells[pronunciationIndex] : "",
        pos: posIndex >= 0 ? cells[posIndex] : "",
        es: esIndex >= 0 ? cells[esIndex] : "",
        en: enIndex >= 0 ? cells[enIndex] : "",
        definition_fr: definitionIndex >= 0 ? cells[definitionIndex] : "",
        level: levelIndex >= 0 ? cells[levelIndex] : "",
        cefr_source: cefrSourceIndex >= 0 ? cells[cefrSourceIndex] : "",
        status: "new",
        due: 0,
        interval: 0,
        reps: 0,
        lapses: 0
      });
    }).filter((word) => word && word.lemma);
  }

  // Para identificar una palabra los acentos cuentan: «ou» y «où» no comparten progreso.
  const wordKey = (lemma) => String(lemma || "").normalize("NFC").trim().toLowerCase();
  function mergeVocabulary(imported, { markDirty = true } = {}) {
    const previous = new Map(state.words.map((word) => [wordKey(word.lemma), word]));
    const importedLemmas = new Set(imported.map((word) => wordKey(word.lemma)));

    state.words = imported.map((word) => {
      const saved = previous.get(wordKey(word.lemma));
      if (!saved) return word;
      return {
        ...word,
        ...saved,
        rank: word.rank,
        freq: word.freq,
        level: word.level || saved.level,
        cefr_source: word.cefr_source || saved.cefr_source || "",
        // Los datos lingüísticos del TSV publicado prevalecen si están presentes.
        pronunciation: word.pronunciation || saved.pronunciation,
        pos: word.pos || saved.pos,
        es: word.es || saved.es,
        en: word.en || saved.en,
        definition_fr: word.definition_fr || ""
      };
    });

    // Conserva también las palabras añadidas manualmente que no figuran en el TSV.
    state.orphans = [];
    for (const word of previous.values()) {
      if (importedLemmas.has(wordKey(word.lemma))) continue;
      if (String(word.id).startsWith("user_") || word.added) state.words.push(word);
      else if (word.status !== "new") state.orphans.push(word);
    }

    const limit = Date.now() + MAX_DAYS * DAY;
    for (const w of state.words) {
      if (w.status === "known" && (!w.due || w.due > limit)) Object.assign(w, { due: spreadDue(), reps: w.reps || 1 });
    }

    state.words.sort((a, b) => (a.rank || Infinity) - (b.rank || Infinity));
    state.page = 0;
    save({ markDirty });
    renderAll();
  }

  $("tsv").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    try {
      const imported = parseDelimitedFile(await file.text());
      if (!imported.length) throw new Error("No se encontraron palabras en el archivo.");
      mergeVocabulary(imported);
      alert(`Importadas ${imported.length.toLocaleString("es-ES")} palabras. Se ha conservado el progreso existente.`);
    } catch (error) {
      alert(`Error al importar: ${error.message}`);
    } finally {
      event.target.value = "";
    }
  });

  function normalizeLanguageConfig(item) {
    if (!item || typeof item !== "object") return null;
    const id = String(item.id || "").trim().toLowerCase();
    const name = String(item.name || "").trim();
    const file = String(item.file || "").trim();
    const files = (Array.isArray(item.files) ? item.files : [file])
      .map((path) => String(path || "").trim().replace(/^\/+/, ""))
      .filter(Boolean);

    if (!/^[a-z0-9_-]{2,12}$/.test(id) || !name || !files.length) return null;
    return {
      id,
      name,
      file: files[0],
      flag: String(item.flag || "").trim(),
      files: [...new Set(files)],
      locale: String(item.locale || id),
      corrections: String(item.corrections || "").trim()
    };
  }

  async function loadLanguage(languageId, { discardCurrent = false } = {}) {
    const language = state.languages.find((item) => item.id === languageId);
    if (!language) return;

    // Guarda el idioma anterior antes de cambiar de conjunto de palabras.
    if (state.language && !discardCurrent) save({ markDirty: false });

    const requestToken = ++state.loadToken;
    state.language = language;
    normalized.clear();
    state.words = [];
    formsMap = new Map();
    state.page = 0;
    state.queue = [];
    state.current = null;
    state.answered = false;
    state.testItems = [];
    state.placement = null;

    showHome();
    $("languageSelect").value = language.id;
    $("languageLogo").textContent = language.id.toUpperCase();
    const title = { fr: "Vocabulaire", de: "Wortschatz", pt: "Vocabulário", it: "Vocabolario", sv: "Ordförråd" }[language.id] || "Vocabulario";
    document.querySelector("h1").textContent = title;
    document.title = `${title} — vocabulario por idiomas`;
    document.documentElement.dataset.lang = language.id;
    $("languageSubtitle").textContent = `${language.name} · vocabulario y repetición espaciada`;
    $("tablearea").innerHTML = `<div class="empty">Cargando ${escapeHTML(language.name)}…</div>`;
    $("modalroot").innerHTML = "";
    $("feedback").textContent = "";
    $("promptArea").innerHTML = "";
    $("cardword").textContent = "Cargando vocabulario…";
    $("cardmeta").textContent = "";
    $("nextCard").textContent = "Empezar sesión";
    $("skipCard").classList.add("hidden");
    $("studyControls").classList.remove("hidden");
    $("afterAnswer").classList.add("hidden");

    loadSavedData(language);
    updateExportButton();
    renderAll();
    resetPlacementTestUI();

    const failures = [];
    for (const file of language.files || [language.file]) {
      try {
        const response = await fetch(new URL(file, document.baseURI).href, { cache: "no-cache" });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const imported = parseDelimitedFile(await response.text());
        if (!imported.length) {
          throw new Error("El archivo se ha encontrado, pero no contiene filas reconocibles. La cabecera debe incluir lemma, word, mot o term.");
        }
        imported.forEach((w) => { if (w.pos === "expr") w.rank = null; });
        for (let i = imported.length - 1; i >= 0; i -= 1) if (imported[i].pos === "expr" && /\b(afrique|europe|europée|amérique|asie|océanie|africain)/i.test(imported[i].lemma)) imported.splice(i, 1); // las expresiones van en el mismo TSV, sin rango
        if (requestToken !== state.loadToken) return;

        if (language.corrections) {
          try {
            const res = await fetch(new URL(language.corrections, document.baseURI).href, { cache: "no-cache" });
            const rows = res.ok ? (await res.text()).split(/\r?\n/).slice(1) : [];
            const fixes = new Map(rows.map((r) => r.split("\t")).map(([lemma, es, en, pos]) => [wordKey(lemma), { es, en, pos }]));
            imported.forEach((w) => {
              const fix = fixes.get(wordKey(w.lemma));
              if (fix?.es) w.es = fix.es.trim();
              if (fix?.en) w.en = fix.en.trim();
              if (fix?.pos?.trim()) w.pos = fix.pos.trim(); // género que no corresponde a la traducción
            });
          } catch (e) { console.warn("No se pudieron cargar las correcciones:", e); }
        }
        if (requestToken !== state.loadToken) return;

        const mine = JSON.parse(localStorage.getItem("vocab.fixes") || "{}");
        imported.forEach((w) => Object.assign(w, mine[`${language.id}:${w.lemma}`]));

        language.loadedFile = file;
        mergeVocabulary(imported, { markDirty: false });
        resetPlacementTestUI();
        $("languageSubtitle").textContent = `${language.name} · ${state.words.length.toLocaleString("es-ES")} palabras · ${file} · v0.14.3`;
        $("cardword").textContent = "Todo listo";
        $("cardmeta").textContent = "Pulsa «Empezar sesión» para repasar y aprender palabras nuevas.";
        console.info(`Vocabulario ${language.name} cargado: ${imported.length} palabras desde ${file}.`);
        try {
          localStorage.setItem("vocab.lang", language.id);
          if ((localStorage.getItem(getStorageKey()) || "").length > 400000) save({ markDirty: false }); // reescribe estados antiguos (varios MB) en formato compacto
        } catch (e) { /* sin espacio: no se puede compactar ahora */ }
        loadForms(language);
        return true;
      } catch (error) {
        failures.push(`${file}: ${error.message}`);
      }
    }

    if (requestToken !== state.loadToken) return;
    const details = failures.join(" · ");
    console.warn(`No se pudo cargar el vocabulario ${language.name}. ${details}`);
    const warning = `<div class="empty"><strong>No se ha podido cargar el TSV de ${escapeHTML(language.name)}.</strong><br>Rutas probadas: ${escapeHTML((language.files || [language.file]).join(", "))}.<br>${escapeHTML(details)}<br>Comprueba el nombre del archivo dentro de <code>data/</code> y que la cabecera tenga una columna <code>lemma</code>, <code>word</code>, <code>mot</code> o <code>term</code>.</div>`;
    if (state.words.length) {
      renderTable();
      $("tablearea").insertAdjacentHTML("afterbegin", warning);
      $("languageSubtitle").textContent = `${language.name} · ${state.words.length.toLocaleString("es-ES")} palabras guardadas localmente; TSV no disponible`;
    } else {
      $("tablearea").innerHTML = warning;
      $("languageSubtitle").textContent = `${language.name} · no se pudo cargar el TSV`;
    }
  }

  async function initializeLanguages() {
    const fallbackManifest = {
      defaultLanguage: "fr",
      languages: [{
        id: "fr",
        name: "Français",
        locale: "fr-FR",
        file: "data/fr.tsv",
        files: ["data/fr.tsv"]
      }]
    };

    let manifest = fallbackManifest;
    try {
      const response = await fetch(LANGUAGES_URL, { cache: "no-cache" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      manifest = await response.json();
    } catch (error) {
      console.warn(`No se pudo leer ${LANGUAGES_URL}; se usará la configuración francesa predeterminada.`, error);
    }

    const languages = Array.isArray(manifest.languages)
      ? manifest.languages.map(normalizeLanguageConfig).filter(Boolean)
      : [];

    const all = languages.length ? languages : fallbackManifest.languages;
    const exists = await Promise.all(all.map((l) => fetch(new URL(l.files?.[0] || l.file, document.baseURI).href, { method: "HEAD", cache: "no-cache" }).then((r) => r.ok, () => false)));
    state.languages = all.filter((_, i) => exists[i]);
    if (!state.languages.length) state.languages = all;
    const remembered = localStorage.getItem("vocab.lang");
    const defaultId = state.languages.some((item) => item.id === remembered) ? remembered
      : state.languages.some((item) => item.id === manifest.defaultLanguage) ? manifest.defaultLanguage
      : state.languages[0].id;

    $("languageSelect").innerHTML = state.languages.map((language) =>
      `<option value="${escapeHTML(language.id)}">${escapeHTML(language.name)}</option>`
    ).join("");
    $("languageSelect").disabled = false;

    await loadLanguage(defaultId);
  }

  $("languageSelect").addEventListener("change", async (event) => {
    const previous = state.language?.id, target = event.target.value;
    if (previous === target) return;
    const ok = await loadLanguage(target);
    if (!ok && previous) {
      const name = state.languages.find((item) => item.id === target)?.name || target;
      await loadLanguage(previous, { discardCurrent: true });
      $("languageSubtitle").textContent = `Todavía no hay datos de ${name}. Genéralos con tools/build_language.py (README: «Añadir un idioma»).`;
    }
  });

  // ------------------------------------------------------------------------
  // Vocabulario, filtros, tabla y fichas
  // ------------------------------------------------------------------------
  function findWordById(id) {
    return state.words.find((word) => word.id === id);
  }

  // Solo se dibuja la pantalla visible; las demás se dibujan al abrirlas.
  let tableStale = true;
  const visibleTab = (id) => !$(id).classList.contains("hidden");
  function renderAll() {
    tableStale = true;
    if (visibleTab("words")) renderTable();
    updateExportButton();
    renderHome();
    if (visibleTab("home")) window.UI?.home();
  }

  const COLS = [["rank", "#"], ["lemma", "Palabra"], ["pronunciation", "Pronunciación"], ["pos", "Categoría"], ["type", "Tipo"], ["level", "Nivel"], ["es", "Español"], ["en", "Inglés"]];
  const STATUSES = [["new", "No conocida"], ["learning", "Aprendiendo"], ["known", "Conocida"], ["mastered", "Dominada"], ["ignored", "Omitida"]];
  const TYPES = [["word", "Palabras"], ["expr", "Expresiones"]];
  const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"].map((l) => [l, l]);
  const savedModes = (() => { try { return JSON.parse(localStorage.getItem("vocab.modes")); } catch (e) { return null; } })();
  const MODES = [["choice", "Elegir traducción"], ["reverse", "Elegir la palabra"], ["typing", "Escribir"], ["tf", "Verdadero / falso"]];
  const ui = { type: new Set(["word", "expr"]), modes: new Set(Array.isArray(savedModes) ? savedModes : ["choice", "reverse", "typing"]), status: new Set(STATUSES.map((s) => s[0])), level: new Set(LEVELS.map((l) => l[0])), cols: new Set(window.innerWidth < 700 ? ["lemma", "level", "es"] : ["rank", "lemma", "pos", "level", "es", "en"]) };
  try { const saved = JSON.parse(localStorage.getItem("vocab.cols")); if (Array.isArray(saved)) ui.cols = new Set(saved); } catch (e) { /* sin preferencia guardada */ }
  ui.cols.add("type");
  function cell(key, word) {
    const v = key === "type" ? (word.pos === "expr" ? "Expresión" : "Palabra") : word[key];
    if (key === "lemma") return `<td class="word" data-k="lemma">${escapeHTML(v)}</td>`;
    if (key === "level") return `<td data-k="level"><span class="tag">${escapeHTML(v || "—")}</span></td>`;
    return `<td class="${key === "rank" ? "rank" : ""}" data-k="${key}">${escapeHTML(v || "—")}</td>`;
  }
  // Desplegable con casillas: permite elegir varias opciones a la vez.
  function buildMulti(id, label, options, set, onChange) {
    const root = $(id);
    const paint = () => {
      root.innerHTML = `<details><summary class="field">${label} <small>${set.size}/${options.length}</small></summary><div class="menu"><div class="menu-actions"><button type="button" class="linkbtn" data-all>Todos</button> · <button type="button" class="linkbtn" data-none>Ninguno</button></div>${options.map(([v, t]) => `<label><input type="checkbox" value="${v}" ${set.has(v) ? "checked" : ""}> ${t}</label>`).join("")}</div></details>`;
    };
    paint();
    root.addEventListener("click", (event) => {
      const all = event.target.closest("[data-all]"), none = event.target.closest("[data-none]");
      if (!all && !none) return;
      set.clear();
      if (all) options.forEach(([v]) => set.add(v));
      root.querySelectorAll("input[type=checkbox]").forEach((box) => { box.checked = Boolean(all); });
      root.querySelector("small").textContent = `${set.size}/${options.length}`;
      onChange();
    });
    root.addEventListener("change", (event) => {
      const box = event.target.closest("input[type=checkbox]");
      if (!box) return;
      box.checked ? set.add(box.value) : set.delete(box.value);
      root.querySelector("small").textContent = `${set.size}/${options.length}`;
      onChange();
    });
  }
  document.addEventListener("click", (event) => document.querySelectorAll(".multi details[open]").forEach((d) => { if (!d.parentNode.contains(event.target)) d.open = false; }));
  buildMulti("statusMulti", "Estado", STATUSES, ui.status, () => { state.page = 0; renderTable(); });
  buildMulti("typeMulti", "Tipo", TYPES, ui.type, () => { state.page = 0; renderTable(); });
  buildMulti("levelMulti", "Nivel", LEVELS, ui.level, () => { state.page = 0; renderTable(); });
  $("pageSize").value = String(pageSize);
  $("pageSize").addEventListener("change", () => { pageSize = Number($("pageSize").value); localStorage.setItem("vocab.pageSize", pageSize); state.page = 0; renderTable(); });
  buildMulti("modesMulti", "Pruebas", MODES, ui.modes, () => localStorage.setItem("vocab.modes", JSON.stringify([...ui.modes])));
  buildMulti("colsMulti", "Columnas", COLS, ui.cols, () => { localStorage.setItem("vocab.cols", JSON.stringify([...ui.cols])); renderTable(); });

  function setStatus(w, status) {
    w.status = status;
    if (status === "learning") { w.due = now(); w.interval = Math.min(w.interval || 0, 3); w.reps = w.reps || 1; }
    else if (status === "known") { w.interval = Math.min(MAX_DAYS, Math.max(7, w.interval || 0)); w.due = now() + w.interval * DAY; w.reps = w.reps || 1; }
    else if (status === "mastered") { w.interval = 60; w.due = 0; }
    else if (status === "new") { w.interval = 0; w.due = 0; w.reps = 0; w.streak = 0; }
  }
  function bindSelection() {
    state.selected ||= new Set();
    const boxes = [...$("tablearea").querySelectorAll("[data-sel]")];
    const update = () => {
      $("bulkCount").textContent = `${state.selected.size.toLocaleString("es-ES")} seleccionadas`;
      $("bulkBar").classList.toggle("hidden", !state.selected.size);
    };
    boxes.forEach((box) => { box.onchange = () => { state.selected[box.checked ? "add" : "delete"](box.dataset.sel); update(); }; });
    if ($("selPage")) $("selPage").onchange = (e) => boxes.forEach((box) => { box.checked = e.target.checked; box.onchange(); });
    $("bulkAll").onclick = () => { (state.filtered || []).forEach((w) => state.selected.add(w.id)); renderTable(); };
    $("bulkClear").onclick = () => { state.selected.clear(); renderTable(); };
    $("bulkStatus").onchange = (e) => {
      const status = e.target.value;
      e.target.value = "";
      if (!status || !confirm(`¿Cambiar el estado de ${state.selected.size} palabras?`)) return;
      state.words.forEach((w) => { if (state.selected.has(w.id)) setStatus(w, status); });
      state.selected.clear();
      save();
      renderAll();
    };
    update();
  }

  function renderTable() {
    tableStale = false;
    const query = normalize($("search").value);
    const statusFilter = ui.status, levelFilter = ui.level;
    const sortMode = $("sort").value;
    const hideFunctionWords = $("hideFunction").checked;

    const filtered = state.words.filter((word) => {
      const matchesQuery = !query || [word.lemma, word.es, word.en]
        .some((value) => normalize(value).includes(query));
      const matchesStatus = statusFilter.has(word.status);
      const matchesLevel = levelFilter.has(word.level);
      const visibleFunctionWord = !hideFunctionWords || !isFunctionWord(word.lemma);
      return ui.type.has(word.pos === "expr" ? "expr" : "word") && matchesQuery && matchesStatus && matchesLevel && visibleFunctionWord;
    });

    filtered.sort((a, b) => {
      if (sortMode === "alpha") return a.lemma.localeCompare(b.lemma, "fr");
      if (sortMode === "due") return (a.due || 0) - (b.due || 0);
      if (a.rank || b.rank) return (a.rank || Infinity) - (b.rank || Infinity);
      return String(a.level).localeCompare(String(b.level)) || a.lemma.localeCompare(b.lemma, "fr");
    });
    state.filtered = filtered;

    const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
    state.page = Math.min(state.page, pageCount - 1);
    const visible = filtered.slice(state.page * pageSize, (state.page + 1) * pageSize);

    $("tablearea").innerHTML = visible.length ? `
      <div class="tablewrap">
        <table>
          <thead>
            <tr>
              <th><input type="checkbox" id="selPage" aria-label="Seleccionar esta página"></th>
              ${COLS.filter(([k]) => ui.cols.has(k)).map(([k, t]) => `<th data-k="${k}">${t}</th>`).join("")}<th>Estado</th><th></th>
            </tr>
          </thead>
          <tbody>
            ${visible.map((word) => `
              <tr>
                <td><input type="checkbox" data-sel="${escapeHTML(word.id)}" ${state.selected?.has(word.id) ? "checked" : ""} aria-label="Seleccionar ${escapeHTML(word.lemma)}"></td>
                ${COLS.filter(([k]) => ui.cols.has(k)).map(([k]) => cell(k, word)).join("")}
                <td>
                  <select class="field status-select" data-status="${escapeHTML(word.id)}" aria-label="Estado de ${escapeHTML(word.lemma)}">
                    <option value="new" ${word.status === "new" ? "selected" : ""}>Nueva</option>
                    ${[["learning","Aprendiendo"],["known","Conocida"],["mastered","Dominada"]].map(([v,t]) => `<option value="${v}" ${word.status === v ? "selected" : ""}>${t}</option>`).join("")}
                    <option value="ignored" ${word.status === "ignored" ? "selected" : ""}>Omitida</option>
                  </select>
                </td>
                <td><button class="linkbtn" data-open="${escapeHTML(word.id)}">Ficha</button></td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    ` : `<div class="empty">No hay resultados.</div>`;

    bindSelection();
    $("pagination").classList.toggle("hidden", filtered.length <= pageSize);
    $("pageinfo").textContent = `${filtered.length.toLocaleString("es-ES")} palabras · página ${state.page + 1}/${pageCount}`;
    $("prev").disabled = state.page === 0;
    $("next").disabled = state.page >= pageCount - 1;
  }

  let searchTimer = 0;
  const refilter = () => { state.page = 0; renderTable(); };
  $("search").addEventListener("input", () => { clearTimeout(searchTimer); searchTimer = setTimeout(refilter, 200); });
  ["sort", "hideFunction"].forEach((id) => $(id).addEventListener("change", refilter));
  $("prev").addEventListener("click", () => { state.page--; renderTable(); });
  $("next").addEventListener("click", () => { state.page++; renderTable(); });

  $("tablearea").addEventListener("change", (event) => {
    const select = event.target.closest("[data-status]");
    if (!select) return;
    const word = findWordById(select.dataset.status);
    if (!word) return;
    setStatus(word, select.value);
    save();
  });

  $("tablearea").addEventListener("click", (event) => {
    const button = event.target.closest("[data-open]");
    if (button) openWordCard(button.dataset.open);
  });

  function makeDefinitionClickable(text) {
    const parts = String(text).split(/([\p{L}]+(?:['’][\p{L}]+)*)/gu);
    return parts.map((part) => {
      if (!/^[\p{L}]+(?:['’][\p{L}]+)*$/u.test(part)) return escapeHTML(part);
      const word = findWordByLemma(part);
      if (word) return `<span class="token known" data-word="${escapeHTML(word.id)}">${escapeHTML(part)}</span>`;
      return `<span class="token unknown" data-add="${escapeHTML(part)}" title="Añadir al vocabulario">${escapeHTML(part)}＋</span>`;
    }).join("");
  }

  function openWordCard(id) {
    const word = findWordById(id);
    if (!word) return;

    setTimeout(() => $("cardSpeak")?.addEventListener("click", () => speak(speechText(word))), 0);
    $("modalroot").innerHTML = `
      <div class="modalback" id="modalBackdrop">
        <div class="modal">
          <div class="between">
            <h3>${escapeHTML(withArticle(word))} <span class="muted small">${word.rank ? `#${word.rank}` : "añadida"}</span> ${canSpeak ? `<button class="linkbtn" id="cardSpeak" aria-label="Escuchar">🔊</button>` : ""}</h3>
            <button class="linkbtn" id="closeModal">Cerrar</button>
          </div>
          <div class="def">
            <b>Pronunciación:</b> ${escapeHTML(word.pronunciation || "Sin dato")}<br>
            <b>Categoría gramatical:</b> ${escapeHTML(word.pos || "Sin dato")}<br>
            <label>Español <input class="field" id="editEs" value="${escapeHTML(word.es || "")}"></label><br>
            <label>English <input class="field" id="editEn" value="${escapeHTML(word.en || "")}"></label><br>
            <b>Definición:</b> ${makeDefinitionClickable(word.definition_fr || "Definición no disponible")}
          </div>
          <div class="small muted">Nivel estimado: ${escapeHTML(word.level || "—")} · Frecuencia: ${word.freq ?? "—"} por millón · Repasos: ${word.reps || 0} · Intervalo: ${word.interval || 0} días</div>
          <label for="modalStatus">Estado de aprendizaje</label>
          <select class="field" id="modalStatus" style="width:100%">
            <option value="new">No conocida</option>
            <option value="learning">Aprendiendo</option>
            <option value="known">Conocida</option>
            <option value="mastered">Dominada</option>
            <option value="ignored">Omitida</option>
          </select>
          <div class="modalfoot">
            <button class="btn" id="removeWord">Quitar del vocabulario</button>
            <button class="btn primary" id="saveWordStatus">Guardar cambios</button>
          </div>
        </div>
      </div>
    `;

    $("modalStatus").value = word.status;
    $("saveWordStatus").addEventListener("click", () => {
      const es = $("editEs").value.trim(), en = $("editEn").value.trim();
      if (es === (word.es || "") && en === (word.en || "")) return;
      const fixes = JSON.parse(localStorage.getItem("vocab.fixes") || "{}");
      const key = `${$("languageSelect").value}:${word.lemma}`;
      fixes[key] = { ...fixes[key], ...(es && { es }), ...(en && { en }) };
      localStorage.setItem("vocab.fixes", JSON.stringify(fixes));
      Object.assign(word, fixes[key]);
    });
    $("closeModal").addEventListener("click", closeModal);
    $("modalBackdrop").addEventListener("click", (event) => {
      if (event.target.id === "modalBackdrop") closeModal();
    });
    $("saveWordStatus").addEventListener("click", () => {
      const status = $("modalStatus").value;
      if (status !== word.status) setStatus(word, status);
      save();
      renderAll();
      closeModal();
    });
    $("removeWord").addEventListener("click", () => {
      if (!confirm("¿Eliminar esta palabra del vocabulario?")) return;
      // Las del diccionario volverían al recargar: se omiten. Las añadidas a mano se borran.
      if (word.added || String(word.id).startsWith("user_")) state.words = state.words.filter((item) => item.id !== word.id);
      else setStatus(word, "ignored");
      save();
      renderAll();
      closeModal();
    });
  }

  function closeModal() {
    $("modalroot").innerHTML = "";
  }

  // Índice lema normalizado -> palabra. Se reconstruye solo si cambia la lista (antes cada búsqueda recorría las 19.000 palabras).
  // forma flexionada -> lema (data/<idioma>-forms.tsv), cargada en segundo plano para que «Leer» reconozca plurales, conjugaciones, etc.
  let formsMap = new Map();
  async function loadForms(language) {
    try {
      const response = await fetch(new URL(`data/${language.id}-forms.tsv`, document.baseURI).href);
      if (!response.ok) return;
      const map = new Map();
      for (const line of (await response.text()).split("\n")) {
        const tab = line.indexOf("\t");
        if (tab > 0) map.set(line.slice(0, tab), line.slice(tab + 1).trim());
      }
      if (state.language === language) formsMap = map;
    } catch (e) { /* sin formas: solo se reconocen lemas */ }
  }
  let lemmaIndex = null;
  function findWordByLemma(lemma) {
    if (!lemmaIndex || lemmaIndex.words !== state.words || lemmaIndex.size !== state.words.length) {
      const map = new Map();
      for (const word of state.words) {
        const key = normalize(word.lemma);
        if (!map.has(key)) map.set(key, word);
      }
      lemmaIndex = { words: state.words, size: state.words.length, map };
    }
    return lemmaIndex.map.get(normalize(lemma));
  }

  function addWord(term) {
    let lemma = String(term || "").trim().toLocaleLowerCase(state.language?.locale || "fr");
    if (!lemma) return null;

    // Al añadir una forma con apóstrofo, descartamos el clítico (l', d', j'…).
    if (lemma.includes("'")) lemma = lemma.split("'").pop();
    const normalizedLemma = normalize(lemma);
    const guessedLemma = guessVerbLemma(normalizedLemma);
    if (guessedLemma) lemma = guessedLemma;

    const existing = findWordByLemma(lemma);
    if (existing) return existing;

    const word = normalizeWordRecord({
      id: `user_${now()}_${normalize(lemma)}`,
      lemma,
      rank: null,
      level: "",
      pronunciation: "",
      pos: "",
      es: "",
      en: "",
      definition_fr: "",
      status: "new",
      added: true
    });
    state.words.push(word);
    save();
    renderAll();
    return word;
  }

  // ------------------------------------------------------------------------
  // Reconocimiento de formas verbales
  // ------------------------------------------------------------------------
  function guessVerbLemma(surface) {
    if (state.language?.id !== "fr") return "";

    const endings = [
      ["aient", "er"], ["ait", "er"], ["ais", "er"], ["ent", "er"],
      ["ons", "er"], ["ez", "er"], ["es", "er"], ["e", "er"],
      ["ées", "er"], ["ée", "er"], ["és", "er"], ["é", "er"],
      ["ant", "er"], ["issaient", "ir"], ["issait", "ir"],
      ["issent", "ir"], ["issons", "ir"], ["issez", "ir"], ["it", "ir"],
      ["is", "ir"], ["i", "ir"]
    ];
    for (const [ending, infinitiveEnding] of endings) {
      if (surface.length <= ending.length + 2 || !surface.endsWith(ending)) continue;
      const candidate = `${surface.slice(0, -ending.length)}${infinitiveEnding}`;
      if (COMMON_VERBS.has(candidate)) return candidate;
    }
    return "";
  }

  function findWordForToken(token) {
    const key = normalize(token);
    const exact = findWordByLemma(key);
    if (exact) return exact;
    const viaForm = formsMap.get(key);
    if (viaForm) {
      const lemmaWord = findWordByLemma(viaForm);
      if (lemmaWord) return lemmaWord;
    }

    // En francés, el apóstrofo une pronombres/artículos con la palabra
    // siguiente: j'habite, l'accès, d'accord. Buscamos también esa segunda
    // parte para no tratar toda la contracción como una palabra desconocida.
    if (key.includes("'")) {
      const suffix = key.split("'").pop();
      const suffixMatch = findWordForToken(suffix);
      if (suffixMatch) return suffixMatch;
    }

    if (state.language?.id !== "fr") return null;

    const irregularLemma = IRREGULAR_LOOKUP.get(key);
    if (irregularLemma) {
      const irregularWord = findWordByLemma(irregularLemma);
      if (irregularWord) return irregularWord;
    }

    // Reglas aproximadas para verbos regulares. Solo se aceptan candidatos
    // cuyo infinitivo esté en el vocabulario y en nuestra lista de verbos.
    const endings = [
      ["aient", "er"], ["assions", "er"], ["issions", "ir"], ["eraient", "er"],
      ["eront", "er"], ["iront", "ir"], ["ront", "re"], ["aient", "ir"],
      ["asse", "er"], ["asses", "er"], ["assent", "er"], ["issant", "ir"],
      ["aient", "re"], ["ions", "er"], ["iez", "er"], ["ais", "er"],
      ["ait", "er"], ["ent", "er"], ["ons", "er"], ["ez", "er"],
      ["es", "er"], ["e", "er"], ["ée", "er"], ["ées", "er"],
      ["és", "er"], ["é", "er"], ["ant", "er"], ["era", "er"],
      ["erez", "er"], ["erai", "er"], ["erais", "er"], ["erait", "er"],
      ["issent", "ir"], ["issez", "ir"], ["issons", "ir"], ["issait", "ir"],
      ["issaient", "ir"], ["i", "ir"], ["ie", "ir"], ["is", "ir"],
      ["it", "ir"], ["ies", "ir"], ["ira", "ir"], ["irai", "ir"],
      ["irait", "ir"], ["iront", "ir"], ["u", "re"], ["ue", "re"],
      ["us", "re"], ["ut", "re"], ["ons", "re"], ["ez", "re"],
      ["ent", "re"], ["ais", "re"], ["ait", "re"], ["aient", "re"]
    ];

    for (const [ending, infinitiveEnding] of endings) {
      if (key.length <= ending.length + 2 || !key.endsWith(ending)) continue;
      const stem = key.slice(0, -ending.length);
      const candidate = `${stem}${infinitiveEnding}`;
      if (!COMMON_VERBS.has(candidate)) continue;
      const match = findWordByLemma(candidate);
      if (match) return match;
    }

    return null;
  }

  // ------------------------------------------------------------------------
  // Repetición espaciada y sesión de estudio
  // ------------------------------------------------------------------------
  // Aprender va por aciertos; repasar lo aprendido va por días.
  // REGLAS DE APRENDIZAJE (cambiar aquí):
  // cada acierto suma 1 de LEARN_HITS (10 = 10% por acierto), un fallo no suma ni resta,
  // y cada palabra sale como máximo DAILY_MAX veces al día. REVIEW_STEPS: días entre repasos.
  const LEARN_HITS = 10, DAILY_MAX = 3, REVIEW_STEPS = [3, 7, 15, 30];
  function dayKey(ms = Date.now()) { return new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
  const shownToday = (w) => w.shownDay === dayKey() ? w.shown || 0 : 0;
  // Tarjetas que le quedan hoy: 3 si se está aprendiendo (o es nueva), 1 si es un repaso espaciado.
  const cardsLeft = (w) => Math.max(0, Math.min((w.status === "known" ? 1 : DAILY_MAX) - shownToday(w), w.planDay === dayKey() ? w.left : DAILY_MAX));
  function plan(cards) { // apunta cuántas tarjetas le tocan hoy a cada palabra
    const count = new Map();
    cards.forEach((w) => count.set(w, (count.get(w) || 0) + 1));
    count.forEach((n, w) => Object.assign(w, { left: n, planDay: dayKey() }));
    save();
    return cards;
  }
  // Reparte preguntas: una palabra solo se repite si han pasado al menos MIN_GAP preguntas.
  const MIN_GAP = 15;
  function spaced(words, limit = Infinity) {
    const cards = [];
    for (let round = 0; round < DAILY_MAX; round++) {
      for (const w of words) if (cardsLeft(w) > round && !cards.slice(-(MIN_GAP - 1)).includes(w)) cards.push(w);
    }
    return cards.slice(0, limit);
  }

  function updateSchedule(word, correct) {
    const currentTime = now(), tomorrow = new Date(currentTime).setHours(24, 0, 0, 0);
    const learned = word.status === "known" || word.status === "mastered";
    word.reps = (word.reps || 0) + 1;
    word.last = currentTime;
    word.shown = shownToday(word) + 1;
    word.shownDay = dayKey();
    word.left = word.planDay === dayKey() ? Math.max(0, word.left - 1) : 0;

    if (!correct) {
      word.lapses = (word.lapses || 0) + 1;
      // Fallar un repaso baja un escalón de REVIEW_STEPS (en el primero se queda).
      if (learned) {
        const prev = [...REVIEW_STEPS].reverse().find((days) => days < word.interval) || REVIEW_STEPS[0];
        Object.assign(word, { status: "known", interval: prev, due: currentTime + prev * DAY });
        return;
      }
    } else if (!learned) {
      word.streak = (word.streak || 0) + 1;
      if (word.streak >= LEARN_HITS) {
        Object.assign(word, { status: "known", interval: REVIEW_STEPS[0], due: currentTime + REVIEW_STEPS[0] * DAY });
        return;
      }
    } else {
      const next = REVIEW_STEPS.find((days) => days > (word.interval || 0));
      Object.assign(word, next ? { interval: next, due: currentTime + next * DAY } : { status: "mastered", interval: 60, due: 0 });
      return;
    }
    Object.assign(word, { status: "learning", interval: (word.streak || 0) / 3, due: word.left ? currentTime : tomorrow });
  }

  const sessionSize = () => Number(localStorage.getItem("vocab.size") ?? 20); // preguntas de palabras nuevas; 0 = solo repaso
  function dueWords() {
    const end = new Date().setHours(24, 0, 0, 0);
    return state.words.filter((w) => w.reps && (w.status === "learning" || w.status === "known") && w.due < end && cardsLeft(w) > 0 && !isFunctionWord(w.lemma) && (w.es || w.en));
  }

  function selectStudyQueue() {
    // Una sola lógica: primero todos los repasos pendientes y después las preguntas nuevas elegidas.
    // Los repasos de dificultad parecida (mismo tramo de 0,25) se barajan para no repetir siempre la secuencia.
    const order = new Map(dueWords().map((w) => [w, [Math.round(window.SRS.weakness(w) * 4), Math.random()]]));
    const reviews = [...order.keys()].sort((a, b) => order.get(b)[0] - order.get(a)[0] || order.get(a)[1] - order.get(b)[1]);
    if (state.mode === "theme") return plan(spaced(state.words.filter((w) => state.theme.has(w.lemma) && w.status !== "ignored" && !shownToday(w)), sessionSize() || 20));
    const fresh = state.words.filter((w) => w.status === "new" && (state.mode !== "expr" || w.pos === "expr") && !shownToday(w) && !isFunctionWord(w.lemma) && (w.es || w.en || w.definition_fr));
    const size = state.mode === "discover" ? sessionSize() || 20 : sessionSize(), distinct = Math.min(size, Math.max(MIN_GAP, Math.ceil(size / DAILY_MAX)));
    const added = size ? window.SRS.newWords(fresh, distinct) : [];
    return plan([...spaced(reviews), ...spaced(added, size)]);
  }

  function renderHome() {
    const studied = state.words.filter((w) => w.status !== "ignored");
    const due = spaced(dueWords()).length;
    $("classInfo").textContent = `${due} de repaso + ${sessionSize()} nuevas`;
    const expr = state.words.filter((w) => w.pos === "expr" && w.status !== "ignored");
    $("exprInfo").textContent = `${expr.filter((w) => w.reps).length} de ${expr.length} empezadas`;
    $("goExpr").classList.toggle("hidden", !expr.length);
  }
  function showHome() {
    state.current = null;
    $("studyHome").classList.remove("hidden");
    $("studySession").classList.add("hidden");
    renderHome();
  }
  function progress(w) {
    if (w.status === "mastered") return { blue: 100, green: 100 };
    if (w.status === "known") return { blue: 100, green: 100 * REVIEW_STEPS.filter((d) => d < (w.interval || 0)).length / REVIEW_STEPS.length };
    return { blue: w.status === "learning" ? 100 * Math.min(1, (w.streak || 0) / LEARN_HITS) : 0, green: 0 };
  }
  function renderCardMeta(word, from) {
    const tag = !word.reps ? '<span class="badge new">Nueva</span>' : "";
    const kind = (word.pos === "expr" ? '<span class="badge expr">Expresión</span>' : "") + (!word.es && word.en ? '<span class="badge">Solo inglés</span>' : "");
    $("cardmeta").innerHTML = `<div>${tag}${kind}<span class="badge">${escapeHTML(word.level || "sin nivel")}</span></div>
      <div class="mastery" role="img" aria-label="Progreso"><span class="blue" style="width:${(from || progress(word)).blue}%"></span><span class="green" style="width:${(from || progress(word)).green}%"></span></div>
      ${window.Extras?.cardInfo(word) || ""}`;
    if (from) {
      const bars = $("cardmeta").querySelectorAll(".mastery span");
      void bars[0].offsetWidth; // fija el ancho anterior para que la transición se vea
      bars[0].style.width = `${progress(word).blue}%`;
      bars[1].style.width = `${progress(word).green}%`;
    }
  }

  function startStudySession(mode = state.mode || "class") {
    state.mode = mode;
    $("studyHome").classList.add("hidden");
    $("studySession").classList.remove("hidden");
    state.current = null;
    state.seen = new Map(); // id -> { word, ok } (primer intento de cada palabra)
    state.queue = selectStudyQueue();
        showNextCard();
  }

  const ARTICLES = { fr: /^(l'|(le|la|les|un|une)\s+)/, de: /^(der|die|das|ein|eine)\s+/, it: /^(l'|un'|(il|lo|la|i|gli|le|un|uno|una)\s+)/, pt: /^(o|a|os|as|um|uma)\s+/, sv: /^(en|ett)\s+/ };
  const VOWEL = /^[aeiouyàâäéèêëîïôöùûüœ]/i;
  function withArticle(w) { // sustantivos: artículo; en francés, un/une si le/la se elidiría
    const lang = state.language?.id, vowelStart = /^[aeiouàèéìíîòóùú]/i.test(w.lemma);
    if (lang === "de") return { nm: "der", nf: "die", nn: "das" }[w.pos] ? `${{ nm: "der", nf: "die", nn: "das" }[w.pos]} ${w.lemma}` : w.lemma;
    if (lang === "sv") return { nc: "en", nn: "ett" }[w.pos] ? `${{ nc: "en", nn: "ett" }[w.pos]} ${w.lemma}` : w.lemma;
    if (lang === "it") {
      if (w.pos === "nf") return vowelStart ? `l’${w.lemma}` : `la ${w.lemma}`;
      if (w.pos === "nm") return vowelStart ? `l’${w.lemma}` : /^(s[^aeiou]|z|gn|ps|x|y)/i.test(w.lemma) ? `lo ${w.lemma}` : `il ${w.lemma}`;
      return w.lemma;
    }
    if (w.pos !== "nm" && w.pos !== "nf") return w.lemma;
    const m = w.pos === "nm";
    return `${frArticles(w)[m ? 0 : 1]} ${w.lemma}`;
  }
  // Nunca l’: ante vocal o h se usa un/une, que sí muestra el género.
  const frArticles = (w) => /^h/i.test(w.lemma) || VOWEL.test(w.lemma) ? ["un", "une"] : ["le", "la"];
  const ipaText = (w) => { const p = String(w.pronunciation || "").replace(/^[\/\[]|[\/\]]$/g, "").trim(); return p ? `/${p}/` : ""; };
  const ipaHTML = (w) => ipaText(w) ? ` <span class="ipa">${escapeHTML(ipaText(w))}</span>` : "";
  // Voz: síntesis integrada del navegador (speechSynthesis). La voz la pone el dispositivo; no hay API ni coste.
  const canSpeak = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
  const speechText = (w) => withArticle(w).replace("’", "'");
  function voiceAvailable() {
    if (!canSpeak) return false;
    const voices = speechSynthesis.getVoices(), prefix = (state.language?.locale || "").slice(0, 2).toLowerCase();
    return !voices.length || voices.some((v) => v.lang.toLowerCase().replace("_", "-").startsWith(prefix)); // lista vacía: algunos navegadores la rellenan tarde
  }
  function speak(text) {
    if (!canSpeak || !text) return;
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text), locale = state.language?.locale || "fr-FR";
    utterance.lang = locale;
    const voice = speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().replace("_", "-") === locale.toLowerCase())
      || speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().replace("_", "-").startsWith(locale.slice(0, 2).toLowerCase()));
    if (voice) utterance.voice = voice;
    utterance.rate = 0.9;
    speechSynthesis.speak(utterance);
  }
  const autoSpeak = () => canSpeak && $("autoSpeak").checked;
  if (canSpeak) { speechSynthesis.onvoiceschanged = () => { $("speakBtn").classList.toggle("hidden", !voiceAvailable() || !state.current || (!state.answered && !!$("answerForm"))); }; }
  $("autoSpeak").checked = localStorage.getItem("vocab.autoSpeak") === "1";
  $("autoSpeak").addEventListener("change", () => localStorage.setItem("vocab.autoSpeak", $("autoSpeak").checked ? "1" : "0"));
  $("speakBtn").addEventListener("click", () => state.current && speak(speechText(state.current)));
  document.querySelectorAll("[data-speakoff]").forEach((el) => el.classList.toggle("hidden", !canSpeak));

  const firstOf = (value, n = 2) => String(value || "").split(";").map((s) => s.trim()).filter(Boolean).slice(0, n).join(" / ");
  const glossOf = (word) => firstOf(word.es) || firstOf(word.en);
  const sample = (list, n) => [...list].sort(() => Math.random() - 0.5).slice(0, n);
  function distractors(word, n) {
    const mine = new Set(`${word.es};${word.en}`.split(";").map(normalize));
    const ok = (c) => c.id !== word.id && glossOf(c) && ![...`${c.es};${c.en}`.split(";").map(normalize)].some((t) => t && mine.has(t));
    const near = state.words.filter((c) => ok(c) && c.pos === word.pos && Math.abs((c.rank || 0) - (word.rank || 0)) < 3000);
    const picked = sample(near, n);
    return picked.length < n ? picked.concat(sample(state.words.filter((c) => ok(c) && !picked.includes(c)), n - picked.length)) : picked;
  }

  function showNextCard() {
    if (!state.queue.length && state.mode === "discover") state.queue = selectStudyQueue(); // sin fin: se rellena hasta que pulses Finalizar o no queden palabras
    const word = state.queue.shift() || null;
    state.current = word;
    state.answered = false;
    $("feedback").textContent = "";
    $("promptArea").innerHTML = "";
    $("afterAnswer").classList.add("hidden");
    $("studyControls").classList.remove("hidden");
    $("skipCard").classList.add("hidden");
    if (!word) return renderSessionSummary();
    $("studycount").textContent = state.mode === "discover" ? `${state.seen.size} vistas` : `Quedan ${state.queue.length + 1} tarjetas`;
    renderCardMeta(word);
    $("studyControls").classList.add("hidden");
    renderExercise(word);
  }

  // Mezcla de pruebas: elegir traducción, verdadero/falso, palabra a partir de la traducción y escribir.
  function renderExercise(word) {
    const enabled = MODES.map(([m]) => m).filter((m) => ui.modes.has(m));
    if (!enabled.length) enabled.push("choice");
    // Palabras recién empezadas: pruebas fáciles; palabras ya conocidas: reconocer la palabra y escribirla.
    // Cuantos más aciertos, más probable es tener que escribirla.
    const hits = word.streak || 0;
    const stage = word.status === "known" || word.status === "mastered" ? 3 : word.status !== "learning" || hits < 3 ? 0 : hits < 6 ? 1 : 2;
    const base = { ...[{ choice: 5, tf: 3, reverse: 2, typing: 0 }, { choice: 3, tf: 2, reverse: 3, typing: 2 }, { choice: 1, tf: 0, reverse: 3, typing: 6 }, { choice: 0, tf: 0, reverse: 2, typing: 8 }][stage] };
    const tongue = { fr: "francés", de: "alemán", pt: "portugués", it: "italiano", sv: "sueco" }[state.language.id] || state.language.name;
    if (word.pos === "expr") base.typing = 0; // demasiadas traducciones válidas para corregirlas
    const weights = Object.fromEntries(enabled.map((m) => [m, base[m]]));
    let roll = Math.random() * Object.values(weights).reduce((x, y) => x + y, 0);
    const mode = roll > 0 ? enabled.find((m) => (roll -= weights[m]) < 0) : enabled[Math.floor(Math.random() * enabled.length)];
    const prompt = $("promptArea");
    if (autoSpeak() && mode !== "reverse" && mode !== "typing") speak(speechText(word));
    const choiceButtons = (items, label, isCorrect, words) => {
      prompt.innerHTML = `<p class="muted small">${label}</p><div class="choices">${items.map((t, i) => `<button class="choice" data-i="${i}">${i + 1}. ${escapeHTML(t)}${words ? ipaHTML(words[i]) : ""}</button>`).join("")}</div>`;
      prompt.querySelectorAll("[data-i]").forEach((b) => b.addEventListener("click", () => { const ok = isCorrect(Number(b.dataset.i)); b.classList.add(ok ? "right" : "wrong"); submitAnswer(ok); }));
    };
    // Fonética y audio solo si la palabra está a la vista; si no, darían la respuesta.
    const hidden = mode === "typing" || mode === "reverse";
    $("speakBtn").classList.toggle("hidden", hidden || !voiceAvailable());
    $("cardipa").textContent = hidden ? "" : ipaText(word);
    $("cardword").textContent = withArticle(word);
    if (mode === "typing") {
      // Se muestra el significado y se escribe la palabra; la pista distingue entre sinónimos.
      const gloss = glossOf(word);
      const gendered = state.language.id === "fr" && (word.pos === "nm" || word.pos === "nf");
      $("cardword").textContent = gloss;
      prompt.innerHTML = `<p class="muted small">¿Cómo se dice en ${tongue}? Escríbelo. Empieza por «${escapeHTML(word.lemma.slice(0, 1))}».</p><form id="answerForm">${gendered ? `<fieldset class="genders" aria-label="Artículo">${frArticles(word).map((a, i) => `<label><input type="radio" name="gender" value="${i ? "nf" : "nm"}" required><span>${a}</span></label>`).join("")}</fieldset>` : ""}<input id="typedAnswer" class="field studyinput" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Tu respuesta"> <button class="btn primary" type="submit">Comprobar</button></form>`;
      $("answerForm").addEventListener("submit", (event) => {
        event.preventDefault();
        // No cuentan el artículo ni la marca de género: «usage», «l'usage» y «l'usage (m.)» valen.
        const clean = (v) => String(v || "").normalize("NFC").trim().toLowerCase().replace(/’/g, "'")
          .replace(/\s*\([mfn]\.?\)$/, "").replace(ARTICLES[state.language?.id] || /^$/, "").trim();
        const same = state.words.filter((w) => w.id === word.id || (w.es && w.es === word.es && w.pos === word.pos));
        const gender = prompt.querySelector('[name="gender"]:checked')?.value;
        const valid = gendered ? same.filter((w) => w.pos === gender) : same;
        submitAnswer(valid.flatMap((w) => [w.lemma, withArticle(w)]).map(clean).includes(clean($("typedAnswer").value)));
      });
      $("typedAnswer").focus();
    } else if (mode === "tf") {
      const truth = Math.random() < 0.5;
      const shown = truth ? glossOf(word) : glossOf(distractors(word, 1)[0] || word);
      $("cardword").innerHTML = `${escapeHTML(withArticle(word))} <span class="muted">=</span> ${escapeHTML(shown)}`;
      choiceButtons(["Verdadero", "Falso"], "¿Es correcta esta traducción?", (i) => (i === 0) === truth);
    } else if (mode === "reverse") {
      const options = sample([word, ...distractors(word, 3)], 4);
      $("cardword").textContent = glossOf(word);
      choiceButtons(options.map(withArticle), `¿Cómo se dice en ${tongue}?`, (i) => options[i].id === word.id, options);
    } else {
      const options = sample([word, ...distractors(word, 3)], 4);
      choiceButtons(options.map(glossOf), "Selecciona la traducción correcta.", (i) => options[i].id === word.id);
    }
  }

  // Registro diario de repasos (para el panel de progreso): { "2026-12-16": [intentos, aciertos] }
  const logKey = () => `vocab.log.${state.language?.id || "x"}`;
  const readLog = () => { try { return JSON.parse(localStorage.getItem(logKey())) || {}; } catch (e) { return {}; } };
  function logReview(correct) {
    try {
      const log = readLog(), key = dayKey(), entry = log[key] || [0, 0];
      log[key] = [entry[0] + 1, entry[1] + (correct ? 1 : 0)];
      Object.keys(log).sort().slice(0, -90).forEach((k) => delete log[k]);
      localStorage.setItem(logKey(), JSON.stringify(log));
    } catch (e) { /* sin registro */ }
  }

  function submitAnswer(correct) {
    if (!state.current || state.answered) return;
    state.answered = true;
    const word = state.current;
    const first = !state.seen.has(word.id);
    const before = progress(word);
    const learned = word.status === "known" || word.status === "mastered";
    // Repasar antes de tiempo algo ya aprendido no adelanta su calendario.
    const early = learned && word.due >= new Date().setHours(24, 0, 0, 0);
    if (!correct || !early) updateSchedule(word, correct);
    if (first) {
      logReview(correct);
      state.seen.set(word.id, { word, ok: correct });
    }
    save();
    renderCardMeta(word, before);
    // Sin reinserciones: la cola ya trae las tarjetas de hoy. Si ya se ha aprendido, sobran las demás.
    if (word.status === "known" && !learned) state.queue = state.queue.filter((w) => w !== word);
    $("promptArea").querySelectorAll("button, input").forEach((el) => { el.disabled = true; });
    if (autoSpeak() && /^¿Cómo se dice/.test($("promptArea").querySelector(".muted")?.textContent || "")) speak(speechText(word));
    $("speakBtn").classList.toggle("hidden", !voiceAvailable()); // ya respondida: se puede escuchar
    if (correct) { // acierto: salta sola a la siguiente
      $("feedback").innerHTML = `<strong class="correct">Correcto</strong><br><b>${escapeHTML(withArticle(word))}</b>${ipaHTML(word)}`;
      setTimeout(() => { if (state.current === word) showNextCard(); }, 1100);
      return;
    }
    $("feedback").innerHTML = `<strong class="incorrect">Incorrecto</strong><br><b>${escapeHTML(withArticle(word))}</b>${ipaHTML(word)} · ${escapeHTML(word.es || "")} · ${escapeHTML(word.en || "")}`;
    $("afterAnswer").classList.remove("hidden");
    $("continueStudy").focus();
  }

  function renderSessionSummary() {
    $("cardipa").textContent = "";
    const seen = [...state.seen.values()];
    $("studycount").textContent = "Sesión terminada";
    $("cardword").textContent = seen.length ? `${seen.filter((s) => s.ok).length}/${seen.length} aciertos` : "No hay palabras pendientes";
    const learningNow = state.words.filter((word) => word.status === "learning").length;
    $("cardmeta").textContent = seen.length ? "Elige el estado de cada palabra. «Aprendiendo» las seguirás repasando; «Dominada» u «Omitida» no vuelven a salir." : `No queda nada por hacer ahora. Tienes ${learningNow} palabras aprendiendo: vuelve más tarde.`;
    const STATE_OPTIONS = [["learning", "Aprendiendo"], ["known", "Conocida"], ["mastered", "Dominada"], ["ignored", "Omitida"], ["new", "No conocida"]];
    $("promptArea").innerHTML = seen.length ? `<div class="summary">${seen.map(({ word, ok }, i) => `<div class="summaryrow"><span class="${ok ? "correct" : "incorrect"}">${ok ? "✓" : "✗"}</span> <b>${escapeHTML(withArticle(word))}</b> <span class="muted grow">${escapeHTML(glossOf(word))}</span>
        <select class="field" data-s="${i}">${STATE_OPTIONS.map(([v, t]) => `<option value="${v}" ${word.status === v ? "selected" : ""}>${t}</option>`).join("")}</select></div>`).join("")}</div>
      <button class="btn primary" id="addToPool">Guardar estados</button>` : "";
    if (seen.length) $("addToPool").addEventListener("click", () => {
      $("promptArea").querySelectorAll("select[data-s]").forEach((sel) => {
        const w = seen[Number(sel.dataset.s)].word, s = sel.value;
        if (s === w.status) return;
        w.status = s;
        if (s === "learning") { w.due = now(); w.interval = 0; w.streak = 0; w.shown = 0; }
        else if (s === "known") { w.interval = Math.min(MAX_DAYS, Math.max(7, w.interval || 0)); w.due = now() + w.interval * DAY; }
        else if (s === "mastered") { w.interval = 60; w.due = 0; }
        else if (s === "new") { w.interval = 0; w.due = 0; w.reps = 0; w.streak = 0; }
      });
      save(); renderAll();
      $("promptArea").innerHTML = `<p class="correct">Estados guardados.</p>`;
    });
    $("nextCard").textContent = "Volver a Aprender";
    $("studyControls").classList.remove("hidden");
  }

  document.addEventListener("keydown", (event) => {
    if ($("study").classList.contains("hidden") || /INPUT|TEXTAREA|SELECT/.test(event.target.tagName) && event.target.type !== "checkbox") return;
    if (event.key === "Enter" && state.answered && state.current) showNextCard();
    const btn = /^[1-4]$/.test(event.key) && !state.answered && $("promptArea").querySelector(`[data-i="${Number(event.key) - 1}"]`);
    if (btn) btn.click();
  });

  $("continueStudy").addEventListener("click", showNextCard);
  $("finishStudy").addEventListener("click", () => {
    if (!state.seen) return;
    state.queue = []; state.current = null; state.answered = true;
    renderSessionSummary();
  });
  $("nextCard").addEventListener("click", () => {
    if (!state.current) showHome();
  });
  $("skipCard").addEventListener("click", () => {
    if (state.current) state.queue.push(state.current);
    showNextCard();
  });
  $("startStudy").addEventListener("click", () => {
    document.querySelector('[data-tab="study"]').click();
    startStudySession("class");
  });
  $("sessionSize").addEventListener("change", (e) => { localStorage.setItem("vocab.size", e.target.value); showHome(); });
  document.querySelectorAll("[data-start]").forEach((b) => b.addEventListener("click", () => startStudySession(b.dataset.start)));
  $("backHome").addEventListener("click", showHome);

  // ------------------------------------------------------------------------
  // Lectura libre: seleccionar formas conjugadas y añadir lemas
  // ------------------------------------------------------------------------
  function renderClickableText(text, container, onlyUnknown = false) {
    const tokenPattern = /[\p{L}]+(?:['’][\p{L}]+)*/gu;
    let html = "";
    let previousIndex = 0;
    let knownCount = 0;
    let pendingCount = 0;
    let unlistedCount = 0;
    let match;

    while ((match = tokenPattern.exec(text))) {
      html += escapeHTML(text.slice(previousIndex, match.index));
      const token = match[0];
      const word = findWordForToken(token);

      if (!word) {
        unlistedCount++;
        html += `<span class="token unknown" data-add="${escapeHTML(token)}" title="Añadir «${escapeHTML(token)}» al vocabulario">${escapeHTML(token)}＋</span>`;
      } else {
        if (word.status === "known" || word.status === "mastered") knownCount++;
        else if (word.status !== "ignored") pendingCount++;

        const cssClass = word.status === "known" || word.status === "mastered" ? "known" : word.status === "ignored" ? "ignored" : "unknown";
        if (onlyUnknown && cssClass !== "unknown") {
          html += escapeHTML(token);
        } else {
          html += `<span class="token ${cssClass}" data-word="${escapeHTML(word.id)}" title="${escapeHTML(word.lemma)} · ${escapeHTML(word.es || word.en || word.status)}">${escapeHTML(token)}</span>`;
        }
      }
      previousIndex = match.index + token.length;
    }

    html += escapeHTML(text.slice(previousIndex));
    container.innerHTML = html;
    return { knownCount, pendingCount, unlistedCount };
  }

  $("analyze").addEventListener("click", () => {
    const text = $("reading").value;
    if (!text.trim()) return;
    const result = renderClickableText(text, $("readresult"), $("onlyUnknown").checked);
    $("readstats").textContent = `${result.knownCount} dominadas · ${result.pendingCount} pendientes · ${result.unlistedCount} formas sin entrada. Pulsa una palabra para abrirla o añadirla.`;
  });
  $("onlyUnknown").addEventListener("change", () => $("analyze").click());
  $("readresult").addEventListener("click", (event) => {
    const token = event.target.closest("[data-word], [data-add]");
    if (!token) return;
    if (token.dataset.word) {
      openWordCard(token.dataset.word);
    } else {
      const added = addWord(token.dataset.add);
      if (added) openWordCard(added.id);
    }
  });

  // ------------------------------------------------------------------------
  // Diagnóstico inicial: textos largos y selección de palabras desconocidas
  // ------------------------------------------------------------------------
  const PLACEMENT_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];
  const PLACEMENT_MIN_WORDS = 10; // mínimo de palabras evaluables por nivel entre todas las lecturas
  const PLACEMENT_MAX_UNKNOWN = 0.15; // máximo acumulado de desconocidas desde A1 hasta el nivel evaluado
  const levelOf = (word) => String(word.level || "").toUpperCase().trim();

  function getLanguagePlacementPassages() {
    const languageId = state.language?.id;
    if (window.PLACEMENT_PASSAGES_BY_LANGUAGE?.[languageId]) {
      return window.PLACEMENT_PASSAGES_BY_LANGUAGE[languageId];
    }
    if (languageId === "fr") return window.PLACEMENT_PASSAGES?.fr || {};
    // Sin lecturas redactadas para este idioma: una lista de 40 palabras por nivel, repartidas por todo el nivel.
    if (placementLists?.words !== state.words || placementLists.size !== state.words.length) {
      const lists = {};
      for (const level of PLACEMENT_LEVELS) {
        const candidates = state.words.filter((w) => levelOf(w) === level && w.status !== "ignored" && !isFunctionWord(w.lemma) && (w.es || w.en));
        const step = Math.max(1, Math.floor(candidates.length / 40));
        lists[level] = { title: `Lista de palabras ${level}`, text: candidates.filter((_, i) => i % step === 0).slice(0, 40).map((w) => w.lemma).join(" · ") };
      }
      placementLists = { words: state.words, size: state.words.length, lists };
    }
    return placementLists.lists;
  }
  let placementLists = null;

  function getPlacementTokens(text) {
    return String(text || "").split(/([\p{L}\p{M}]+(?:[’'][\p{L}\p{M}]+)?)/u);
  }

  // Evaluables: todas las palabras de las lecturas que están en el vocabulario (salvo las gramaticales).
  function placementPool() {
    const pool = new Map();
    for (const passage of Object.values(getLanguagePlacementPassages())) {
      for (const token of getPlacementTokens(passage.text)) {
        if (!/^[\p{L}\p{M}]/u.test(token)) continue;
        const word = findWordForToken(token);
        if (!word || word.status === "ignored" || isFunctionWord(word.lemma)) continue;
        if (PLACEMENT_LEVELS.includes(levelOf(word))) pool.set(word.id, word);
      }
    }
    return pool;
  }
  const getPlacementCandidateWords = (level) => new Map([...placementPool()].filter(([, w]) => levelOf(w) === level));

  function resetPlacementTestUI() {
    state.placement = null;
    $("placementIntro").classList.remove("hidden");
    $("placementRunner").classList.add("hidden");
    $("placementResult").classList.add("hidden");

    const pool = [...placementPool().values()];
    const availability = PLACEMENT_LEVELS.filter((level) => getLanguagePlacementPassages()[level]).map((level) => ({ level, count: pool.filter((w) => levelOf(w) === level).length }));
    const insufficient = availability.filter((item) => item.count < PLACEMENT_MIN_WORDS);
    $("startPlacement").disabled = insufficient.length > 0;
    $("placementAvailability").textContent = insufficient.length
      ? `No hay suficientes palabras de cada nivel en los textos y el TSV. Mínimo: ${PLACEMENT_MIN_WORDS}. ` +
        insufficient.map((item) => `${item.level}: ${item.count}`).join(" · ") +
        ". No se puede hacer una estimación fiable con una muestra menor."
      : `Palabras disponibles en los textos: ${availability.map((item) => `${item.level}: ${item.count}`).join(" · ")}.`;
  }

  function startPlacementTest() {
    const pool = placementPool();
    if (PLACEMENT_LEVELS.some((level) => [...pool.values()].filter((w) => levelOf(w) === level).length < PLACEMENT_MIN_WORDS)) return;
    state.placement = { pool, unknownIds: new Set(), results: [], lastPassedIndex: -1, finished: false, shown: ["A2", "B2", "C2"], phase: 1, sampled: [], visible: new Set() };
    $("placementIntro").classList.add("hidden");
    $("placementResult").classList.add("hidden");
    $("placementRunner").classList.remove("hidden");
    renderPlacementStage();
  }

  function updatePlacementWordStats() {
    const placement = state.placement;
    if (!placement) return;
    const total = placement.visible.size, unknown = placement.unknownIds.size;
    $("placementWordStats").innerHTML = `
      <div><strong>${total - unknown}/${total}</strong><span>Palabras reconocidas</span></div>
      <div><strong>${unknown}</strong><span>Marcadas como desconocidas</span></div>
      <div><strong>${total ? Math.round(((total - unknown) / total) * 100) : 0}%</strong><span>Porcentaje reconocido</span></div>`;
  }

  function renderPlacementStage() {
    const placement = state.placement, passages = getLanguagePlacementPassages();
    $("placementStage").textContent = "Paso 1 de 3 · lecturas para ubicar tu tramo";
    $("placementStageScore").textContent = `${placement.shown.length} lectura(s)`;
    $("placementBar").style.width = "0%";
    $("placementReadings").innerHTML = placement.shown.map((level) => {
      const passage = passages[level];
      return `<article class="placement-reading placement-reading-long"><h3>${escapeHTML(passage.title)}</h3><p>${getPlacementTokens(passage.text).map((token) => {
        if (!/^[\p{L}\p{M}]/u.test(token)) return escapeHTML(token);
        const word = findWordForToken(token);
        if (!word || !placement.pool.has(word.id)) return escapeHTML(token);
        return `<button type="button" class="placement-word" data-placement-word="${escapeHTML(word.id)}" aria-pressed="false" title="Marcar como no conocida">${escapeHTML(token)}</button>`;
      }).join("")}</p></article>`;
    }).join("");
    $("placementReadings").querySelectorAll("[data-placement-word]").forEach((el) => placement.visible.add(el.dataset.placementWord));
    $("placementHint").textContent = "Marca todas las palabras que no conoces (en cualquier lectura). Después calcula tu nivel.";
    $("placementFeedback").classList.add("hidden");
    $("submitPlacement").classList.remove("hidden");
    $("submitPlacement").disabled = false;
    $("submitPlacement").textContent = "Continuar";
    updatePlacementWordStats();
  }

  function togglePlacementWord(wordId, button) {
    const placement = state.placement;
    if (!placement || placement.finished) return;
    if (placement.unknownIds.has(wordId)) placement.unknownIds.delete(wordId);
    else placement.unknownIds.add(wordId);

    Array.from(document.querySelectorAll("[data-placement-word]")).filter((item) => item.dataset.placementWord === wordId).forEach((item) => {
      const marked = placement.unknownIds.has(wordId);
      item.classList.toggle("is-unknown", marked);
      item.setAttribute("aria-pressed", String(marked));
      item.title = marked ? "Marcada como no conocida" : "Marcar como no conocida";
    });
    updatePlacementWordStats();
  }

  function submitPlacementStage() {
    const placement = state.placement;
    if (!placement || placement.finished) return;
    const measure = (level) => {
      const words = [...placement.pool.values()].filter((w) => levelOf(w) === level && placement.visible.has(w.id));
      const unknown = words.filter((w) => placement.unknownIds.has(w.id)).length;
      const knownPercent = words.length ? Math.round((1 - unknown / words.length) * 100) : 0;
      return { level, total: words.length, unknown, knownPercent, passed: knownPercent >= 100 - PLACEMENT_MAX_UNKNOWN * 100 };
    };
    if (placement.phase === 1) {
      const passed = ["A2", "B2", "C2"].filter((level, i, all) => all.slice(0, i + 1).every((l) => measure(l).passed)).pop();
      const [lo, hi] = { A2: [500, 6000], B2: [2000, 12000], C2: [5000, 19000] }[passed] || [50, 3000];
      showSample(2, lo / 5, hi, 45);
    } else if (placement.phase === 2) {
      const cut = frontier();
      if (cut) showSample(3, cut * 0.6, Math.max(200, cut * 1.7), 36);
      else showSample(3, 20, Math.min(...placement.sampled.map((w) => w.rank)), 36); // la frontera está por debajo
    } else {
      placement.cut = frontier();
      placement.finished = true;
      renderPlacementResult();
    }
  }

  const rankedWords = () => state.words.filter((w) => w.rank && w.pos !== "expr" && w.status !== "ignored" && w.es && !isFunctionWord(w.lemma))
    .sort((a, b) => a.rank - b.rank);

  // Muestra repartida por frecuencia (en escala logarítmica) entre los puestos lo y hi.
  function showSample(phase, lo, hi, n) {
    const placement = state.placement, all = rankedWords(), used = new Set(placement.sampled.map((w) => w.id));
    const picked = [];
    for (let i = 0; i < n; i += 1) {
      const target = lo * Math.pow(hi / lo, (i + Math.random()) / n);
      const word = all.find((w) => w.rank >= target && !used.has(w.id));
      if (word) { used.add(word.id); picked.push(word); }
    }
    placement.phase = phase;
    placement.sampled.push(...picked);
    picked.forEach((w) => { placement.pool.set(w.id, w); placement.visible.add(w.id); });
    $("placementStage").textContent = `Paso ${phase} de 3 · palabras sueltas`;
    $("placementStageScore").textContent = `${picked.length} palabras`;
    $("placementHint").textContent = "Toca las que NO sabrías traducir. Sé exigente.";
    $("submitPlacement").textContent = phase === 3 ? "Ver mi resultado" : "Continuar";
    $("placementReadings").innerHTML = `<div class="wordgrid">${[...picked].sort(() => Math.random() - 0.5)
      .map((w) => `<button type="button" class="placement-word" data-placement-word="${escapeHTML(w.id)}" aria-pressed="false">${escapeHTML(w.lemma)}</button>`).join("")}</div>`;
    updatePlacementWordStats();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // Puesto de frecuencia hasta el que se conocen unas 3 de cada 4 palabras.
  function frontier() {
    let score = 0, best = 0, cut = 0;
    [...state.placement.sampled].sort((a, b) => a.rank - b.rank).forEach((w) => {
      score += state.placement.unknownIds.has(w.id) ? -3 : 1;
      if (score > best) { best = score; cut = w.rank; }
    });
    return Math.round(cut / 50) * 50;
  }

  function renderPlacementResult() {
    const { cut } = state.placement;
    const nf = (n) => Number(n).toLocaleString("es-ES");
    const next = rankedWords().find((w) => w.rank > cut);
    $("placementRunner").classList.add("hidden");
    $("placementResult").classList.remove("hidden");
    $("placementResult").innerHTML = `<div class="placement-result-head"><h3>Tu frontera está cerca de la palabra n.º ${nf(cut)}</h3>
      <p>Es una estimación por muestreo${next ? ` (nivel aproximado: ${escapeHTML(levelOf(next) || "—")})` : ""}. Hasta el puesto ${nf(Math.round(cut * 0.6))} quedan como dominadas; de ahí a la frontera, como conocidas, con repasos repartidos en un mes. Las que has marcado y las posteriores, como nuevas.</p></div>
      <div class="placement-controls"><button class="btn primary" id="applyPlacement">Aplicar a mi vocabulario</button>
      <button class="btn" id="restartPlacement">Repetir</button></div>`;
    $("applyPlacement").addEventListener("click", applyPlacementResult);
    $("restartPlacement").addEventListener("click", startPlacementTest);
  }

  function applyPlacementResult() {
    const placement = state.placement;
    if (!placement?.finished) return;
    if (!confirm("Esto sustituye tu progreso actual en las palabras. ¿Continuar?")) return;
    state.words.forEach((word) => {
      if (word.status === "ignored" || word.pos === "expr" || !word.rank) return;
      const unknown = placement.unknownIds.has(word.id);
      if (!unknown && word.rank <= placement.cut * 0.6) {
        Object.assign(word, { status: "mastered", interval: 60, due: 0, reps: Math.max(1, word.reps || 0) });
      } else if (!unknown && word.rank <= placement.cut) {
        Object.assign(word, { status: "known", interval: 30, due: spreadDue(), reps: Math.max(1, word.reps || 0) });
      } else {
        Object.assign(word, { status: "new", interval: 0, due: 0, reps: 0 });
      }
    });
    save();
    renderAll();
    document.querySelector('[data-tab="home"]').click();
  }

  $("placementReadings").addEventListener("click", (event) => {
    const button = event.target.closest("[data-placement-word]");
    if (!button) return;
    togglePlacementWord(button.dataset.placementWord, button);
  });
  $("startPlacement").addEventListener("click", startPlacementTest);
  $("submitPlacement").addEventListener("click", submitPlacementStage);

  // ------------------------------------------------------------------------
  // Panel de progreso
  // ------------------------------------------------------------------------
  const DASH_STATES = [["mastered", "Dominadas"], ["known", "Conocidas"], ["learning", "Aprendiendo"], ["new", "No conocidas"]];
  let dashView = "pct", wordView = "close";
  const WORD_VIEWS = [["close", "Cerca de dominar"], ["hard", "Más difíciles"], ["new", "Recién empezadas"]];
  function wordTable() {
    const t = now(), worked = state.words.filter((w) => (w.status === "learning" || w.status === "known") && w.reps > 0);
    const sorters = { close: (a, b) => (b.interval || 0) - (a.interval || 0) || (b.streak || 0) - (a.streak || 0),
      hard: (a, b) => (b.lapses || 0) - (a.lapses || 0) || (a.interval || 0) - (b.interval || 0),
      new: (a, b) => (a.interval || 0) - (b.interval || 0) || (b.last || 0) - (a.last || 0) };
    const list = (wordView === "hard" ? worked.filter((w) => w.lapses) : worked).sort(sorters[wordView]).slice(0, 20);
    if (!list.length) return `<p class="muted">Aún no hay palabras trabajadas en esta vista. Estudia unas cuantas y vuelve.</p>`;
    const label = { learning: "Aprendiendo", known: "Conocida" };
    return `<div class="tablewrap"><table><thead><tr><th>Palabra</th><th>Significado</th><th>Estado</th><th>Hacia dominada</th><th>Repasos</th><th>Fallos</th><th>Próximo</th></tr></thead><tbody>${list.map((w) => {
      const days = Math.round(((w.due || 0) - t) / DAY);
      return `<tr><td class="word">${escapeHTML(withArticle(w))}</td><td>${escapeHTML(glossOf(w))}</td><td>${label[w.status]}</td><td><div class="mini"><span style="width:${Math.min(100, Math.round(((w.interval || 0) / 60) * 100))}%"></span></div></td><td>${w.reps || 0}</td><td>${w.lapses || 0}</td><td>${days <= 0 ? "hoy" : "en " + days + " d"}</td></tr>`;
    }).join("")}</tbody></table></div>`;
  }
  const HEAT_COLORS = { mastered: "#15803d", known: "#65a30d", learning: "#d97706", new: "#e2e8f0", ignored: "#94a3b8" };
  function drawHeatmap(canvasId, tipId, words) {
    const canvas = $(canvasId), cell = 6;
    const width = Math.floor(((canvas.parentElement.clientWidth || 900) - 2) / cell) * cell, cols = width / cell, rows = Math.ceil(words.length / cols);
    canvas.width = width; canvas.height = Math.max(cell, rows * cell);
    const ctx = canvas.getContext && canvas.getContext("2d");
    if (!ctx) return;
    words.forEach((w, i) => { ctx.fillStyle = HEAT_COLORS[w.status] || HEAT_COLORS.new; ctx.fillRect((i % cols) * cell, Math.floor(i / cols) * cell, cell - 1, cell - 1); });
    const tip = $(tipId);
    canvas.onmousemove = (event) => {
      const box = canvas.getBoundingClientRect(), x = event.clientX - box.left, y = event.clientY - box.top;
      // El lienzo se estira para llenar el ancho: hay que deshacer la escala antes de buscar la casilla.
      const col = Math.floor((x * canvas.width / box.width) / cell), row = Math.floor((y * canvas.height / box.height) / cell);
      const w = col < cols ? words[row * cols + col] : null;
      if (!w) return tip.classList.add("hidden");
      tip.textContent = `${w.rank ? "#" + w.rank + " " : ""}${w.lemma} · ${w.level} · ${(DASH_STATES.find(([s]) => s === w.status) || ["", "Omitida"])[1]}`;
      tip.classList.remove("hidden");
      tip.style.left = `${canvas.offsetLeft + Math.max(0, Math.min(x + 12, canvas.clientWidth - tip.offsetWidth))}px`;
      tip.style.top = `${canvas.offsetTop + y - 32}px`;
    };
    canvas.onclick = canvas.onmousemove;
    canvas.onmouseleave = () => tip.classList.add("hidden");
  }
  // % de las palabras de un texto medio que conoces; las gramaticales (le, de, et…) se dan por sabidas.
  function textCoverage() {
    const freq = (list) => list.reduce((sum, w) => sum + (Number(w.freq) || 0), 0);
    return 100 * freq(state.words.filter((w) => w.status === "known" || w.status === "mastered" || isFunctionWord(w.lemma))) / (freq(state.words) || 1);
  }
  // Curva por frecuencia. Tu punto va sobre ella, en el % de texto que cubres de verdad.
  function coverageData() {
    const f = (w) => Number(w.freq) || 0;
    const total = state.words.reduce((sum, w) => sum + f(w), 0);
    const study = state.words.filter((w) => w.pos !== "expr" && !isFunctionWord(w.lemma)).sort((a, b) => f(b) - f(a));
    const known = study.filter((w) => w.status === "known" || w.status === "mastered").length;
    let acc = state.words.filter((w) => isFunctionWord(w.lemma)).reduce((sum, w) => sum + f(w), 0);
    const curve = [acc, ...study.map((w) => (acc += f(w)))].map((v) => 100 * v / (total || 1));
    // Cuántas palabras, aprendidas en orden, cubrirían lo mismo que cubres tú.
    const mineNow = textCoverage(); // una sola vez: recorre todo el diccionario
    const found = curve.findIndex((v) => v >= mineNow - 0.001);
    const same = found < 0 ? curve.length - 1 : found;
    const max = Math.min(study.length, Math.max(10000, Math.ceil((same + 2000) / 5000) * 5000));
    // Cuántas palabras hay hasta el final de cada nivel.
    let count = 0;
    const cuts = ["A1", "A2", "B1", "B2", "C1"].map((level) => ({ level, n: (count += study.filter((w) => levelOf(w) === level).length) })).filter((c) => c.n && c.n < max);
    return { curve, mine: same, known, max, cuts };
  }
  const chartX = (n, max) => 34 + 316 * n / max, chartY = (p) => 170 - 1.6 * p;
  const nf = (n) => n.toLocaleString("es-ES");

  function coverageChart({ curve, mine, known, max, cuts }) {
    const x = (n) => chartX(n, max), y = chartY;
    const at = [...new Set([...Array.from({ length: 201 }, (_, i) => Math.round(max * i / 200)), mine])].sort((a, b) => a - b);
    return `<h3>Palabras que sabes y texto que entiendes</h3>
      <svg class="covchart" id="covChart" viewBox="0 0 360 195" role="img" aria-label="Sabes ${nf(known)} palabras y cubres el ${curve[mine].toFixed(0)} % de un texto">
        ${[0, 50, 100].map((p) => `<line x1="34" x2="350" y1="${y(p)}" y2="${y(p)}" class="grid"/><text x="28" y="${y(p) + 3}" text-anchor="end">${p}%</text>`).join("")}
        ${cuts.map((c) => `<line x1="${x(c.n)}" x2="${x(c.n)}" y1="10" y2="170" class="cut"/><text x="${x(c.n) - 2}" y="166" text-anchor="end">${c.level}</text>`).join("")}
        ${Array.from({ length: 6 }, (_, i) => Math.round(max * i / 5)).map((n) => `<text x="${x(n)}" y="186" text-anchor="middle">${n ? `${nf(n / 1000)}k` : "0"}</text>`).join("")}
        <polyline points="${at.map((n) => `${x(n).toFixed(1)},${y(curve[n]).toFixed(1)}`).join(" ")}" class="curve"/>
        <line id="covCursor" x1="${x(mine)}" x2="${x(mine)}" y1="10" y2="170" class="cursor"/>
        <circle cx="${x(mine)}" cy="${y(curve[mine])}" r="5" class="me"/>
      </svg>
      <p id="covInfo" class="covinfo">Tú: ${nf(known)} palabras → ${curve[mine].toFixed(0)} % de un texto</p>
      <p class="muted">Toca y desliza por el gráfico. La línea supone que se aprenden por orden de frecuencia${mine < known * 0.9 ? `; como te faltan algunas muy frecuentes, tu punto equivale a las ${nf(mine)} primeras` : ""}.</p>`;
  }
  function bindChart({ curve, max }) {
    const svg = $("covChart");
    if (!svg) return;
    const move = (event) => {
      const box = svg.getBoundingClientRect(), px = (event.clientX - box.left) * 360 / box.width;
      const n = Math.round(Math.max(0, Math.min(1, (px - 34) / 316)) * max / 50) * 50;
      const i = Math.min(n, curve.length - 1);
      $("covCursor").setAttribute("x1", chartX(i, max));
      $("covCursor").setAttribute("x2", chartX(i, max));
      $("covInfo").textContent = `${nf(i)} palabras → ${curve[i].toFixed(1)} % de un texto`;
    };
    svg.onpointerdown = svg.onpointermove = move;
  }

  function renderDashboard() {
    const nf = (n) => Number(n).toLocaleString("es-ES");
    const words = state.words.filter((w) => w.pos !== "expr" && w.status !== "ignored" && PLACEMENT_LEVELS.includes(levelOf(w)));
    const byLevel = PLACEMENT_LEVELS.map((level) => {
      const ws = words.filter((w) => levelOf(w) === level), counts = {};
      DASH_STATES.forEach(([s]) => { counts[s] = ws.filter((w) => w.status === s).length; });
      return { level, total: ws.length, counts };
    });
    const max = Math.max(1, ...byLevel.map((l) => l.total));
    const solid = (l) => l.total ? (l.counts.mastered + l.counts.known) / l.total : 0;
    const work = byLevel.find((l) => l.total && solid(l) < 0.8) || byLevel[byLevel.length - 1];
    const t = now(), due = state.words.filter((w) => (w.status === "learning" || w.status === "known") && (w.due || 0) <= t && w.reps > 0).length;
    const fresh = state.words.filter((w) => w.status === "new" && levelOf(w) === work.level && !isFunctionWord(w.lemma) && (w.es || w.en)).length;
    const known = state.words.filter((w) => w.status === "known" || w.status === "mastered");
    const coverage = textCoverage();
    const chart = coverageData();
    const log = readLog(), today = dayKey(), todayEntry = log[today] || [0, 0];
    let streak = 0;
    for (let k = log[today] ? 0 : 1; log[dayKey(Date.now() - k * DAY)]; k++) streak++;
    const days = Array.from({ length: 14 }, (_, i) => dayKey(Date.now() - (13 - i) * DAY));
    const dayMax = Math.max(1, ...days.map((d) => (log[d] || [0])[0]));
    const future = Array.from({ length: 7 }, (_, i) => state.words.filter((w) => (w.status === "learning" || w.status === "known") && w.reps > 0 &&
      (i === 0 ? (w.due || 0) < t + DAY : (w.due || 0) >= t + i * DAY && (w.due || 0) < t + (i + 1) * DAY)).length);
    const futMax = Math.max(1, ...future);
    const bar = (value, maxValue, cls = "") => `<span class="vbar ${cls}" style="height:${Math.round((value / maxValue) * 100)}%" title="${value}"></span>`;
    const hasProgress = (id) => { try { return (wordsOf(JSON.parse(localStorage.getItem(getStorageKey(id)))) || []).some((w) => w.reps || (w.status && w.status !== "new" && w.status !== "ignored")); } catch (e) { return false; } };
    const studied = state.languages.filter((l) => l.id === state.language.id || hasProgress(l.id));
    const langTabs = studied.length > 1 ? `<div class="seg langtabs">${studied.map((l) => `<button class="btn ${l.id === state.language.id ? "primary" : ""}" data-dlang="${l.id}">${escapeHTML(l.name)}</button>`).join("")}</div>` : "";
    $("dashBody").innerHTML = `${langTabs}
      <div class="hero"><small>Estás en el nivel</small><div class="big">${work.level}</div>
        <p>Conoces el <b>${Math.round(100 * solid(work))} %</b> de sus palabras</p>
        <div class="mastery wide"><span style="width:${100 * solid(work)}%"></span></div>
        <p>En un texto medio conoces el <b>${coverage.toFixed(0)} %</b> de las palabras</p>
        <button class="btn primary" id="dashStudy">Seguir aprendiendo</button></div>
      ${coverageChart(chart)}
      <h3>Palabras por nivel y estado</h3>
      <div class="legend">${DASH_STATES.map(([s, n]) => `<span><i class="dot s-${s}"></i>${n}</span>`).join("")}</div>
      ${byLevel.map((l) => `<div class="hrow"><b>${l.level}</b><div class="hbar" style="width:${dashView === "pct" ? 100 : Math.max(4, Math.round((l.total / max) * 100))}%">${DASH_STATES.map(([s, n]) => l.counts[s] ? `<span class="s-${s}" style="flex:${l.counts[s]}" title="${n}: ${nf(l.counts[s])}">${dashView === "pct" ? Math.round((l.counts[s] / l.total) * 100) + (l.counts[s] / l.total > 0.07 ? "%" : "") : l.counts[s] / l.total > 0.12 ? nf(l.counts[s]) : ""}</span>` : "").join("")}</div><small class="muted">${nf(l.total)}</small></div>`).join("")}
      <div class="seg"><button class="btn ${dashView === "pct" ? "primary" : ""}" data-dview="pct">Ver en %</button> <button class="btn ${dashView === "n" ? "primary" : ""}" data-dview="n">Ver en número</button></div>
      <h3>Expresiones</h3>
      ${PLACEMENT_LEVELS.map((level) => {
        const ws = state.words.filter((w) => w.pos === "expr" && w.status !== "ignored" && levelOf(w) === level);
        return ws.length ? `<div class="hrow"><b>${level}</b><div class="exprbar">${DASH_STATES.map(([s, n]) => { const c = ws.filter((w) => w.status === s).length; return c ? `<span class="s-${s}" style="flex:${c}" title="${n}: ${c}">${c}</span>` : ""; }).join("")}</div></div>` : "";
      }).join("")}
      <h3>Mapa de palabras <small class="muted">(una casilla por palabra, de más a menos frecuente)</small></h3>
      <div class="legend">${DASH_STATES.map(([s, n]) => `<span><i class="dot s-${s}"></i>${n}</span>`).join("")}<span><i class="dot s-ignored"></i>Omitidas</span></div>
      <canvas id="heat" class="heat"></canvas><div id="heatTip" class="heattip hidden"></div>
      <h3>Mapa de expresiones <small class="muted">(por nivel; no tienen frecuencia)</small></h3>
      <canvas id="heatExpr" class="heat"></canvas><div id="heatExprTip" class="heattip hidden"></div>
      <h3>Palabras</h3>
      <div class="seg">${WORD_VIEWS.map(([v, t]) => `<button class="btn ${wordView === v ? "primary" : ""}" data-wview="${v}">${t}</button>`).join("")}</div>
      ${wordTable()}
`;
    bindChart(chart);
    drawHeatmap("heat", "heatTip", state.words.filter((w) => w.pos !== "expr"));
    drawHeatmap("heatExpr", "heatExprTip", state.words.filter((w) => w.pos === "expr").sort((a, b) => String(a.level).localeCompare(String(b.level)) || a.lemma.localeCompare(b.lemma, "fr")));
    $("dashBody").querySelectorAll("[data-dlang]").forEach((b) => b.addEventListener("click", async () => {
      if (b.dataset.dlang !== state.language.id) await loadLanguage(b.dataset.dlang);
      renderDashboard();
    }));
    $("dashBody").querySelectorAll("[data-wview]").forEach((b) => b.addEventListener("click", () => { wordView = b.dataset.wview; renderDashboard(); }));
    $("dashStudy").addEventListener("click", () => document.querySelector('[data-tab="study"]').click());
    $("dashBody").querySelectorAll("[data-dview]").forEach((b) => b.addEventListener("click", () => { dashView = b.dataset.dview; renderDashboard(); }));
  }

  // ------------------------------------------------------------------------
  // Navegación entre secciones
  // ------------------------------------------------------------------------
  document.querySelectorAll(".tab").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((tab) => tab.classList.toggle("active", tab === button));
      ["home", "words", "study", "dashboard", "test", "read", "profile"].forEach((sectionId) => {
        $(sectionId).classList.toggle("hidden", sectionId !== button.dataset.tab);
      });
      document.body.dataset.tab = button.dataset.tab;
      if (button.dataset.tab === "home") window.UI?.home();
      if (button.dataset.tab === "words" && tableStale) renderTable();
      if (button.dataset.tab === "dashboard") renderDashboard();
    });
  });

  // ------------------------------------------------------------------------
  // Inicio
  // ------------------------------------------------------------------------
  renderAll();
  initializeLanguages();
  window.App = {
    state, save, renderCardMeta, textCoverage, dueWords, spaced, cardsLeft, sessionSize, start: (mode) => startStudySession(mode),
    startTheme: (lemmas) => { state.theme = new Set(lemmas); startStudySession("theme"); }
  };
})();
