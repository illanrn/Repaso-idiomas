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
  const PAGE_SIZE = 60;
  const DAY = 24 * 60 * 60 * 1000;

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
    testItems: []
  };

  const $ = (id) => document.getElementById(id);
  const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);

  function normalize(value) {
    return String(value || "")
      .toLocaleLowerCase(state.language?.locale || "fr")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[’']/g, "'")
      .trim();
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

  function isFunctionWord(lemma) {
    // La lista de palabras funcionales y sus filtros son específicos del francés.
    return state.language?.id === "fr" && FUNCTION_WORDS.has(normalize(lemma));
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
    répondent: "répondre", répondait: "répondre", répondait: "répondre",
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
    savaient: "savoir", venu: "venir", venue: "venir", viennent: "venir",
    viens: "venir", vient: "venir", venons: "venir", venez: "venir",
    venait: "venir", venaient: "venir", prend: "prendre", prends: "prendre",
    prenons: "prendre", prenez: "prendre", prennent: "prendre", prenait: "prendre",
    pris: "prendre", mise: "mettre", mis: "mettre", mets: "mettre",
    met: "mettre", mettons: "mettre", mettent: "mettre", mettait: "mettre",
    écrit: "écrire", écris: "écrire", écrivons: "écrire", écrivent: "écrire",
    écrivait: "écrire", lu: "lire", lis: "lire", lit: "lire", lisons: "lire",
    lisent: "lire", disait: "dire", sommes: "être"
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
    const button = $("export");
    const dirty = isCurrentLanguageDirty();
    button.disabled = !dirty;
    button.classList.toggle("dirty", dirty);
    button.title = dirty
      ? "Hay cambios sin exportar para este idioma"
      : "No hay cambios desde la última exportación de este idioma";
  }

  function save({ markDirty = true } = {}) {
    if (!state.language) return;

    try {
      localStorage.setItem(getStorageKey(), JSON.stringify(state.words));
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
    if (!isCurrentLanguageDirty()) return;
    const backup = {
      app: "Vocabulaire",
      version: 4,
      languageId: state.language.id,
      languageName: state.language.name,
      exported: new Date().toISOString(),
      words: state.words
    };
    downloadFile(
      JSON.stringify(backup, null, 2),
      `vocabulaire-${state.language.id}-backup.json`,
      "application/json"
    );
    state.dirtyLanguages.delete(state.language.id);
    updateExportButton();
  });

  $("backup").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    try {
      const parsed = JSON.parse(await file.text());
      const importedWords = Array.isArray(parsed) ? parsed : parsed.words;
      if (!Array.isArray(importedWords)) throw new Error("El JSON no contiene una lista de palabras.");

      if (parsed.languageId && parsed.languageId !== state.language?.id) {
        throw new Error(
          `Esta copia pertenece a ${parsed.languageName || parsed.languageId}. ` +
          `Selecciona ese idioma antes de restaurarla.`
        );
      }

      if (!confirm(`Se van a restaurar ${importedWords.length} palabras de ${state.language?.name || "este idioma"}. Esto sustituirá los datos actuales. ¿Continuar?`)) return;

      state.words = importedWords.map(normalizeWordRecord);
      localStorage.setItem(getStorageKey(), JSON.stringify(state.words));
      state.dirtyLanguages.delete(state.language.id);
      updateExportButton();
      renderAll();
      alert("Copia restaurada correctamente.");
    } catch (error) {
      alert(`No se pudo restaurar: ${error.message}`);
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
      status: word.status || (isFunctionWord(lemma) ? "ignored" : "new"),
      due: Number(word.due) || 0,
      interval: Number(word.interval) || 0,
      reps: Number(word.reps || word.seen) || 0,
      lapses: Number(word.lapses) || 0,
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

    const hasHeader = rankIndex >= 0 && lemmaIndex >= 0;
    if (!hasHeader) {
      rankIndex = 0;
      lemmaIndex = 1;
      frequencyIndex = 2;
    }

    return lines.slice(hasHeader ? 1 : 0).map((line, index) => {
      const cells = line.split(delimiter).map((cell) => cell.trim().replace(/^"|"$/g, ""));
      const lemma = cells[lemmaIndex];
      if (!lemma) return null;

      const rank = Number(cells[rankIndex]) || index + 1;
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

  function mergeVocabulary(imported, { markDirty = true } = {}) {
    const previous = new Map(state.words.map((word) => [normalize(word.lemma), word]));
    const importedLemmas = new Set(imported.map((word) => normalize(word.lemma)));

    state.words = imported.map((word) => {
      const saved = previous.get(normalize(word.lemma));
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
        definition_fr: word.definition_fr || saved.definition_fr
      };
    });

    // Conserva también las palabras añadidas manualmente que no figuran en el TSV.
    for (const word of previous.values()) {
      if (!importedLemmas.has(normalize(word.lemma))) state.words.push(word);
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

    if (!/^[a-z0-9_-]{2,12}$/.test(id) || !name || !file) return null;
    return {
      id,
      name,
      file: file.replace(/^\/+/, ""),
      locale: String(item.locale || id)
    };
  }

  async function loadLanguage(languageId) {
    const language = state.languages.find((item) => item.id === languageId);
    if (!language) return;

    // Guarda el idioma anterior antes de cambiar de conjunto de palabras.
    if (state.language) save({ markDirty: false });

    const requestToken = ++state.loadToken;
    state.language = language;
    state.words = [];
    state.page = 0;
    state.queue = [];
    state.current = null;
    state.answered = false;
    state.testItems = [];

    $("languageSelect").value = language.id;
    $("languageLogo").textContent = language.id.toUpperCase();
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
    populateTestTextChoices();

    try {
      const response = await fetch(language.file, { cache: "no-cache" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const imported = parseDelimitedFile(await response.text());
      if (!imported.length) throw new Error("El TSV está vacío o no tiene un formato válido.");
      if (requestToken !== state.loadToken) return;

      mergeVocabulary(imported, { markDirty: false });
      console.info(`Vocabulario ${language.name} cargado: ${imported.length} palabras.`);
    } catch (error) {
      if (requestToken !== state.loadToken) return;
      console.warn(`No se pudo cargar ${language.file}.`, error);
      if (!state.words.length) {
        $("tablearea").innerHTML = `<div class="empty">No se ha podido cargar el vocabulario de ${escapeHTML(language.name)}. Comprueba que existe <code>${escapeHTML(language.file)}</code> en el repositorio o importa un TSV manualmente.</div>`;
      }
    }
  }

  async function initializeLanguages() {
    const fallbackManifest = {
      defaultLanguage: "fr",
      languages: [{
        id: "fr",
        name: "Français",
        locale: "fr-FR",
        file: "data/vocabulaire-enriched.tsv"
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

    state.languages = languages.length ? languages : fallbackManifest.languages;
    const defaultId = state.languages.some((item) => item.id === manifest.defaultLanguage)
      ? manifest.defaultLanguage
      : state.languages[0].id;

    $("languageSelect").innerHTML = state.languages.map((language) =>
      `<option value="${escapeHTML(language.id)}">${escapeHTML(language.name)}</option>`
    ).join("");
    $("languageSelect").disabled = false;

    await loadLanguage(defaultId);
  }

  $("languageSelect").addEventListener("change", (event) => {
    loadLanguage(event.target.value);
  });

  // ------------------------------------------------------------------------
  // Vocabulario, filtros, tabla y fichas
  // ------------------------------------------------------------------------
  function findWordById(id) {
    return state.words.find((word) => word.id === id);
  }

  function updateStatistics() {
    const count = (status) => state.words.filter((word) => word.status === status).length;
    $("total").textContent = state.words.length.toLocaleString("es-ES");
    $("knownN").textContent = count("known").toLocaleString("es-ES");
    $("learningN").textContent = count("learning").toLocaleString("es-ES");
    $("newN").textContent = count("new").toLocaleString("es-ES");
    $("progress").style.width = `${state.words.length ? count("known") / state.words.length * 100 : 0}%`;
  }

  function renderAll() {
    updateStatistics();
    renderTable();
    updateExportButton();
  }

  function renderTable() {
    const query = normalize($("search").value);
    const statusFilter = $("filter").value;
    const levelFilter = $("levelFilter").value;
    const sortMode = $("sort").value;
    const hideFunctionWords = $("hideFunction").checked;

    const filtered = state.words.filter((word) => {
      const matchesQuery = !query || [word.lemma, word.pronunciation, word.pos, word.es, word.en, word.definition_fr]
        .some((value) => normalize(value).includes(query));
      const matchesStatus = statusFilter === "all" || word.status === statusFilter;
      const matchesLevel = levelFilter === "all" || word.level === levelFilter;
      const visibleFunctionWord = !hideFunctionWords || !isFunctionWord(word.lemma);
      return matchesQuery && matchesStatus && matchesLevel && visibleFunctionWord;
    });

    filtered.sort((a, b) => {
      if (sortMode === "alpha") return a.lemma.localeCompare(b.lemma, "fr");
      if (sortMode === "due") return (a.due || 0) - (b.due || 0);
      return (a.rank || Infinity) - (b.rank || Infinity);
    });

    const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    state.page = Math.min(state.page, pageCount - 1);
    const visible = filtered.slice(state.page * PAGE_SIZE, (state.page + 1) * PAGE_SIZE);

    $("tablearea").innerHTML = visible.length ? `
      <div class="tablewrap">
        <table>
          <thead>
            <tr>
              <th>#</th><th>Palabra</th><th>Pronunciación</th><th>Categoría</th>
              <th>Nivel aprox.</th><th>Español</th><th>Inglés</th><th>Definición</th><th>Estado</th><th></th>
            </tr>
          </thead>
          <tbody>
            ${visible.map((word) => `
              <tr>
                <td class="rank">${word.rank || "—"}</td>
                <td class="word">${escapeHTML(word.lemma)}</td>
                <td>${escapeHTML(word.pronunciation || "—")}</td>
                <td>${escapeHTML(word.pos || "—")}</td>
                <td><span class="tag">${escapeHTML(word.level || "—")}</span></td>
                <td>${escapeHTML(word.es || "—")}</td>
                <td>${escapeHTML(word.en || "—")}</td>
                <td>${escapeHTML(word.definition_fr || "—")}</td>
                <td>
                  <select class="field status-select" data-status="${escapeHTML(word.id)}" aria-label="Estado de ${escapeHTML(word.lemma)}">
                    <option value="new" ${word.status === "new" ? "selected" : ""}>Nueva</option>
                    <option value="learning" ${word.status === "learning" ? "selected" : ""}>Aprendiendo</option>
                    <option value="known" ${word.status === "known" ? "selected" : ""}>Dominada</option>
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

    $("pagination").classList.toggle("hidden", filtered.length <= PAGE_SIZE);
    $("pageinfo").textContent = `${filtered.length.toLocaleString("es-ES")} palabras · página ${state.page + 1}/${pageCount}`;
    $("prev").disabled = state.page === 0;
    $("next").disabled = state.page >= pageCount - 1;
  }

  ["search", "filter", "levelFilter", "sort", "hideFunction"].forEach((id) => {
    $(id).addEventListener(id === "search" ? "input" : "change", () => {
      state.page = 0;
      renderTable();
    });
  });
  $("prev").addEventListener("click", () => { state.page--; renderTable(); });
  $("next").addEventListener("click", () => { state.page++; renderTable(); });

  $("tablearea").addEventListener("change", (event) => {
    const select = event.target.closest("[data-status]");
    if (!select) return;
    const word = findWordById(select.dataset.status);
    if (!word) return;
    word.status = select.value;
    save();
    updateStatistics();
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

    $("modalroot").innerHTML = `
      <div class="modalback" id="modalBackdrop">
        <div class="modal">
          <div class="between">
            <h3>${escapeHTML(word.lemma)} <span class="muted small">${word.rank ? `#${word.rank}` : "añadida"}</span></h3>
            <button class="linkbtn" id="closeModal">Cerrar</button>
          </div>
          <div class="def">
            <b>Pronunciación:</b> ${escapeHTML(word.pronunciation || "Sin dato")}<br>
            <b>Categoría gramatical:</b> ${escapeHTML(word.pos || "Sin dato")}<br>
            <b>Español:</b> ${escapeHTML(word.es || "Sin dato")}<br>
            <b>English:</b> ${escapeHTML(word.en || "No entry")}<br>
            <b>Definición:</b> ${makeDefinitionClickable(word.definition_fr || "Definición no disponible")}
          </div>
          <div class="small muted">Nivel estimado: ${escapeHTML(word.level || "—")} · Frecuencia: ${word.freq ?? "—"} por millón · Repasos: ${word.reps || 0} · Intervalo: ${word.interval || 0} días</div>
          <label for="modalStatus">Estado de aprendizaje</label>
          <select class="field" id="modalStatus" style="width:100%">
            <option value="new">Nueva / desconocida</option>
            <option value="learning">En aprendizaje</option>
            <option value="known">Dominada</option>
            <option value="ignored">Omitida</option>
          </select>
          <div class="modalfoot">
            <button class="btn" id="removeWord">Quitar del vocabulario</button>
            <button class="btn primary" id="saveWordStatus">Guardar estado</button>
          </div>
        </div>
      </div>
    `;

    $("modalStatus").value = word.status;
    $("closeModal").addEventListener("click", closeModal);
    $("modalBackdrop").addEventListener("click", (event) => {
      if (event.target.id === "modalBackdrop") closeModal();
    });
    $("saveWordStatus").addEventListener("click", () => {
      word.status = $("modalStatus").value;
      save();
      renderAll();
      closeModal();
    });
    $("removeWord").addEventListener("click", () => {
      if (!confirm("¿Eliminar esta palabra del vocabulario?")) return;
      state.words = state.words.filter((item) => item.id !== word.id);
      save();
      renderAll();
      closeModal();
    });
  }

  function closeModal() {
    $("modalroot").innerHTML = "";
  }

  function findWordByLemma(lemma) {
    const key = normalize(lemma);
    return state.words.find((word) => normalize(word.lemma) === key);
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
  function updateSchedule(word, correct) {
    const currentTime = now();
    const previousInterval = Number(word.interval) || 0;

    word.reps = (word.reps || 0) + 1;
    word.last = currentTime;

    if (!correct) {
      word.lapses = (word.lapses || 0) + 1;
      word.interval = word.lapses === 1 ? 0.02 : 0.08; // ~29 min / ~2 h
      word.due = currentTime + word.interval * DAY;
      word.status = "learning";
      return;
    }

    word.interval = previousInterval < 1 ? 1 : previousInterval < 3 ? 3 : Math.round(previousInterval * 2.2);
    word.due = currentTime + word.interval * DAY;
    word.status = word.interval >= 21 ? "known" : "learning";
  }

  function selectStudyQueue() {
    const currentTime = now();
    const candidates = state.words.filter((word) => {
      if (word.status === "ignored" || isFunctionWord(word.lemma)) return false;
      // Sin traducción o definición no hay ejercicio que se pueda corregir.
      if (!word.es && !word.en && !word.definition_fr) return false;
      if (word.status === "new") return true;
      return word.due && word.due <= currentTime;
    });

    const overdue = candidates.filter((word) => word.status !== "new");
    const newWords = candidates
      .filter((word) => word.status === "new")
      .sort((a, b) => (a.rank || Infinity) - (b.rank || Infinity))
      .slice(0, 8);

    // Muestreo ponderado sin reemplazo. La probabilidad aumenta con el
    // retraso del repaso, los fallos previos y la frecuencia de la palabra.
    function weightedSample(pool, limit) {
      const remaining = [...pool];
      const selected = [];

      while (remaining.length && selected.length < limit) {
        const weights = remaining.map((word) => {
          const overdueDays = word.due && word.due < currentTime
            ? Math.min(30, (currentTime - word.due) / DAY)
            : 0;
          const frequencyWeight = 1 + 3 / (1 + (word.rank || 10000) / 1200);
          const lapseWeight = 1 + Math.min(4, (word.lapses || 0) * 0.5);
          const statusWeight = word.status === "new" ? 0.65 : 1.5;
          return (1 + overdueDays) * frequencyWeight * lapseWeight * statusWeight;
        });
        const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
        let draw = Math.random() * totalWeight;
        let selectedIndex = 0;
        for (let index = 0; index < weights.length; index++) {
          draw -= weights[index];
          if (draw <= 0) { selectedIndex = index; break; }
        }
        selected.push(remaining.splice(selectedIndex, 1)[0]);
      }
      return selected;
    }

    return [
      ...weightedSample(overdue, 22),
      ...weightedSample(newWords, 8)
    ];
  }

  function startStudySession() {
    state.queue = selectStudyQueue();
    state.current = null;
    showNextCard();
  }

  function showNextCard() {
    const word = state.queue.shift() || null;
    state.current = word;
    state.answered = false;

    $("feedback").textContent = "";
    $("promptArea").innerHTML = "";
    $("afterAnswer").classList.add("hidden");
    $("studyControls").classList.remove("hidden");
    $("studycount").textContent = word
      ? `${state.queue.length + 1} palabras en esta sesión`
      : "Sesión terminada";
    $("cardword").textContent = word ? word.lemma : "No hay palabras pendientes";
    $("cardmeta").textContent = word
      ? `#${word.rank || "añadida"} · ${word.level || "sin nivel"} · ${word.status === "new" ? "Nueva" : "Repaso vencido"}`
      : "Puedes volver a estudiar cuando haya palabras pendientes.";

    if (!word) {
      $("studyControls").classList.remove("hidden");
      $("nextCard").textContent = "Nueva sesión";
      $("skipCard").classList.add("hidden");
      return;
    }

    $("skipCard").classList.remove("hidden");
    renderExercise(word);
    $("studyControls").classList.add("hidden");
  }

  function renderExercise(word) {
    const mode = $("studyMode").value;
    if (mode === "typing") {
      $("promptArea").innerHTML = `
        <p class="muted small">Escribe la traducción en español o inglés.</p>
        <form id="answerForm">
          <input id="typedAnswer" class="field studyinput" autocomplete="off" placeholder="Traducción…">
          <button class="btn primary" type="submit">Comprobar</button>
        </form>
      `;
      $("answerForm").addEventListener("submit", (event) => {
        event.preventDefault();
        const answer = normalize($("typedAnswer").value);
        const accepted = [word.es, word.en].flatMap((value) => value.split(/[;,/]/)).map(normalize).filter(Boolean);
        submitAnswer(accepted.includes(answer));
      });
      $("typedAnswer").focus();
      return;
    }

    const distractors = state.words
      .filter((candidate) => candidate.id !== word.id && (candidate.es || candidate.en))
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);
    const choices = [word, ...distractors].sort(() => Math.random() - 0.5);

    $("promptArea").innerHTML = `
      <p class="muted small">Selecciona la traducción correcta.</p>
      <div class="choices">
        ${choices.map((choice, index) => `
          <button class="choice" data-answer="${choice.id}">${escapeHTML(choice.es || choice.en || "—")}</button>
        `).join("")}
      </div>
    `;
    $("promptArea").querySelectorAll("[data-answer]").forEach((button) => {
      button.addEventListener("click", () => submitAnswer(button.dataset.answer === word.id));
    });
  }

  function submitAnswer(correct) {
    if (!state.current || state.answered) return;
    state.answered = true;

    updateSchedule(state.current, correct);
    save();
    updateStatistics();

    $("feedback").innerHTML = `
      <strong class="${correct ? "correct" : "incorrect"}">${correct ? "Correcto" : "Incorrecto"}</strong><br>
      ${escapeHTML(state.current.es || "")} · ${escapeHTML(state.current.en || "")}<br>
      <span class="small muted">${escapeHTML(state.current.definition_fr || "")}</span>
    `;
    $("promptArea").querySelectorAll("button, input").forEach((element) => { element.disabled = true; });
    $("afterAnswer").classList.remove("hidden");
  }

  $("continueStudy").addEventListener("click", showNextCard);
  $("nextCard").addEventListener("click", () => {
    if (!state.current) startStudySession();
  });
  $("skipCard").addEventListener("click", () => {
    if (state.current) state.queue.push(state.current);
    showNextCard();
  });
  $("studyMode").addEventListener("change", () => {
    if (state.current && !state.answered) renderExercise(state.current);
  });
  $("startStudy").addEventListener("click", () => {
    document.querySelector('[data-tab="study"]').click();
    startStudySession();
  });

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
        if (word.status === "known") knownCount++;
        else if (word.status !== "ignored") pendingCount++;

        const cssClass = word.status === "known" ? "known" : word.status === "ignored" ? "ignored" : "unknown";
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
  // Test inicial: textos fijos A1-C2, dos lecturas por nivel
  // ------------------------------------------------------------------------
  function getLanguagePlacementTexts() {
    const languageId = state.language?.id;
    if (window.PLACEMENT_TEXTS_BY_LANGUAGE?.[languageId]) {
      return window.PLACEMENT_TEXTS_BY_LANGUAGE[languageId];
    }
    // tests.js contiene actualmente los textos de francés.
    return languageId === "fr" ? (window.PLACEMENT_TEXTS || {}) : {};
  }

  function populateTestTextChoices() {
    const level = $("testLevel").value;
    const texts = getLanguagePlacementTexts()[level] || [];
    const hasTexts = texts.length > 0;

    $("testTextChoice").innerHTML = texts.map((item, index) =>
      `<option value="${index}">${escapeHTML(item.title)}</option>`
    ).join("");
    $("testLevel").disabled = !hasTexts;
    $("testTextChoice").disabled = !hasTexts;
    $("loadTest").disabled = !hasTexts;
    $("saveTest").disabled = !hasTexts;

    if (!hasTexts) {
      $("testText").textContent = `No hay textos de evaluación configurados para ${state.language?.name || "este idioma"}.`;
      $("testSummary").textContent = "Los textos de evaluación se configuran por idioma en tests.js.";
    } else {
      $("testText").textContent = "Selecciona un nivel y carga un texto.";
      $("testSummary").textContent = "Pulsa las palabras que no conozcas.";
    }
  }

  function loadPlacementText() {
    const level = $("testLevel").value;
    const textIndex = Number($("testTextChoice").value) || 0;
    const selected = (getLanguagePlacementTexts()[level] || [])[textIndex];
    if (!selected) return;

    const container = $("testText");
    const tokenPattern = /[\p{L}]+(?:['’][\p{L}]+)*/gu;
    const knownWords = new Set();
    let html = "";
    let previousIndex = 0;
    let match;

    while ((match = tokenPattern.exec(selected.text))) {
      html += escapeHTML(selected.text.slice(previousIndex, match.index));
      const token = match[0];
      const word = findWordForToken(token);

      if (word && !isFunctionWord(word.lemma)) {
        knownWords.add(word.id);
        html += `<span class="token known" data-test="${escapeHTML(word.id)}" title="${escapeHTML(word.lemma)}">${escapeHTML(token)}</span>`;
      } else if (!word && !isFunctionWord(token)) {
        // Las palabras fuera del TSV se pueden añadir directamente desde el test.
        html += `<span class="token unknown" data-test-add="${escapeHTML(token)}" title="Añadir «${escapeHTML(token)}» al vocabulario">${escapeHTML(token)}＋</span>`;
      } else {
        html += escapeHTML(token);
      }
      previousIndex = match.index + token.length;
    }
    html += escapeHTML(selected.text.slice(previousIndex));

    container.innerHTML = `<h3>${escapeHTML(selected.title)}</h3><p>${html}</p>`;
    state.testItems = [...knownWords];
    $("testSummary").textContent = "Pulsa las palabras que no conozcas. Las palabras amarillas se marcarán como nuevas; las demás como conocidas al guardar.";
  }

  $("testLevel").addEventListener("change", populateTestTextChoices);
  $("loadTest").addEventListener("click", loadPlacementText);
  $("testText").addEventListener("click", (event) => {
    const token = event.target.closest("[data-test], [data-test-add]");
    if (!token) return;

    if (token.dataset.testAdd) {
      const added = addWord(token.dataset.testAdd);
      if (!added) return;
      token.removeAttribute("data-test-add");
      token.dataset.test = added.id;
      token.textContent = token.textContent.replace(/＋$/, "");
      // La palabra recién añadida queda marcada como desconocida.
      return;
    }

    token.classList.toggle("unknown");
    token.classList.toggle("known");
  });

  $("saveTest").addEventListener("click", () => {
    const tokens = [...$("testText").querySelectorAll("[data-test]")];
    if (!tokens.length) return;

    let unknownCount = 0;
    let knownCount = 0;
    tokens.forEach((token) => {
      const word = findWordById(token.dataset.test);
      if (!word || word.status === "ignored") return;

      if (token.classList.contains("unknown")) {
        word.status = "new";
        word.due = 0;
        unknownCount++;
      } else {
        word.status = "known";
        word.due = now() + 21 * DAY;
        word.interval = Math.max(word.interval || 0, 21);
        knownCount++;
      }
    });

    save();
    renderAll();
    $("testSummary").textContent = `Evaluadas ${knownCount + unknownCount} palabras: ${unknownCount} desconocidas y ${knownCount} reconocidas.`;
  });

  // ------------------------------------------------------------------------
  // Navegación entre secciones
  // ------------------------------------------------------------------------
  document.querySelectorAll(".tab").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((tab) => tab.classList.toggle("active", tab === button));
      ["words", "study", "test", "read"].forEach((sectionId) => {
        $(sectionId).classList.toggle("hidden", sectionId !== button.dataset.tab);
      });
      $("overview").classList.toggle("hidden", button.dataset.tab === "read");
    });
  });

  // ------------------------------------------------------------------------
  // Inicio
  // ------------------------------------------------------------------------
  renderAll();
  initializeLanguages();
})();
