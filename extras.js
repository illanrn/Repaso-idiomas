/* Temas, palabras que se confunden, verbos y corrección de traducciones (solo francés). */
(() => {
  const $ = (id) => document.getElementById(id);
  const rows = async (f) => (await (await fetch(f, { cache: "no-cache" })).text()).trim().split("\n").slice(1).map((r) => r.split("\t"));
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const PEOPLE = ["je", "tu", "il/elle", "nous", "vous", "ils/elles"];
  let verbs = new Map();

  const kind = (lemma, v) => !v.present ? (lemma.endsWith("er") ? "regular en -er" : "regular como finir")
    : ["manger", "commencer", "appeler", "acheter", "payer", "envoyer", "préférer"].includes(lemma) ? "-er con cambio ortográfico" : "irregular";

  window.Extras = {
    cardInfo(word) {
      const v = word.pos === "v" && verbs.get(word.lemma);
      return v ? `<div><span class="badge">${kind(word.lemma, v)}</span>${v.regime ? `<span class="badge">${v.regime}</span>` : ""}</div>` : "";
    }
  };

  function drill(next) {
    const q = next();
    $("drill").innerHTML = `<p class="muted">${q.hint}</p><h3>${q.ask}</h3>${q.options
      ? q.options.map((o) => `<button class="btn" data-o="${o}">${o}</button>`).join(" ")
      : '<form><input class="field" autocomplete="off" autocapitalize="off" aria-label="Respuesta"> <button class="btn">Comprobar</button></form>'}<p id="drillResult"></p>`;
    let done = false;
    const answer = (text) => {
      if (done) return;
      done = true;
      const ok = text.trim().toLowerCase().replace(/’/g, "'") === q.solution;
      $("drillResult").innerHTML = `${ok ? "✓ Bien" : `✗ Era <b>${q.solution}</b>`} <button class="btn" id="drillNext">Siguiente</button>`;
      if (q.table) $("drillResult").insertAdjacentHTML("beforeend", `<br><small>${q.table}</small>`);
      $("drillNext").onclick = () => drill(next);
      const button = $("drillNext");
      if (ok) setTimeout(() => { if (button.isConnected) drill(next); }, 800);
    };
    $("drill").querySelectorAll("[data-o]").forEach((b) => { b.onclick = () => answer(b.dataset.o); });
    const form = $("drill").querySelector("form");
    if (form) form.onsubmit = (e) => { e.preventDefault(); answer(form.querySelector("input").value); };
  }

  // Teclas para las letras francesas, bajo cualquier casilla de respuesta.
  const addAccents = () => document.querySelectorAll('#promptArea input:not([type=checkbox]):not([type=radio]), #drill input').forEach((input) => {
    if (input.dataset.accents || $("languageSelect").value !== "fr") return;
    input.dataset.accents = "1";
    const row = document.createElement("div");
    row.className = "extras-row accents";
    [..."éèêëàâçîïôùûœ"].forEach((c) => {
      const key = document.createElement("button");
      key.type = "button"; key.className = "btn"; key.textContent = c;
      key.onpointerdown = (e) => e.preventDefault();
      key.onclick = () => { if (input.disabled) return; input.setRangeText(c, input.selectionStart, input.selectionEnd, "end"); input.focus(); };
      row.append(key);
    });
    (input.closest("form") || input.parentElement).after(row);
  });
  new MutationObserver(addAccents).observe($("study"), { childList: true, subtree: true });

  $("fixWord").onclick = () => {
    const word = window.App.state.current;
    if (!word) return;
    const es = prompt(`Traducción al español de «${word.lemma}»`, word.es || "");
    if (!es?.trim()) return;
    const fixes = JSON.parse(localStorage.getItem("vocab.fixes") || "{}");
    fixes[`${$("languageSelect").value}:${word.lemma}`] = { ...fixes[`${$("languageSelect").value}:${word.lemma}`], es: es.trim() };
    localStorage.setItem("vocab.fixes", JSON.stringify(fixes));
    word.es = es.trim();
    window.App.save();
    alert("Guardada en este navegador. La verás en las próximas tarjetas.");
  };

  Promise.all(["data/fr-verbos.tsv", "data/fr-temas.tsv", "data/fr-confusas.tsv"].map(rows)).then(([v, themes, pairs]) => {
    verbs = new Map(v.map(([lemma, regime, present, pp, aux]) => [lemma, { regime, present, pp, aux: aux?.trim() }]));
    $("extras").innerHTML = `<div class="home"><button class="mode" id="goVerbs"><b>Verbos</b><span>Conjugación</span></button>
      <button class="mode" id="goPairs"><b>No las confundas</b><span>Parejas traicioneras</span></button>
      <button class="mode" id="goThemes"><b>Por temas</b><span>${themes.length} temas</span></button></div>`;
    const screen = (title) => {
      $("studyHome").classList.add("hidden");
      $("drillScreen").classList.remove("hidden");
      $("studyOptions").classList.add("hidden");
      $("drillTitle").textContent = title;
      $("tensePicker").innerHTML = $("drill").innerHTML = "";
    };
    $("drillBack").onclick = () => { $("studyOptions").classList.remove("hidden"); $("drillScreen").classList.add("hidden"); $("studyHome").classList.remove("hidden"); };
    $("goThemes").onclick = () => {
      screen("Por temas");
      $("tensePicker").innerHTML = `<div class="home">${themes.map(([t, l], i) => `<button class="mode" data-theme-i="${i}"><b>${t}</b><span>${l.trim().split(" ").length} palabras</span></button>`).join("")}</div>`;
      $("tensePicker").querySelectorAll("[data-theme-i]").forEach((b) => { b.onclick = () => { $("drillBack").click(); window.App.startTheme(themes[b.dataset.themeI][1].trim().split(" ")); }; });
    };
    $("goVerbs").onclick = () => {
      screen("Verbos");
      const { TENSES, conjugate, isRegular } = window.Conj;
      const cfg = JSON.parse(localStorage.getItem("vocab.verbs") || "null") || { tenses: ["présent", "passé composé"], types: ["regular", "irregular"] };
      const box = (group, value, label) => `<label class="check"><input type="checkbox" data-g="${group}" value="${value}"${cfg[group].includes(value) ? " checked" : ""}> ${label}</label>`;
      $("tensePicker").innerHTML = `<h3>Tiempos</h3><div class="extras-row">${TENSES.map((t) => box("tenses", t, t)).join("")}</div>
        <h3>Verbos</h3><div class="extras-row">${box("types", "regular", "Regulares")}${box("types", "irregular", "Irregulares y con cambios")}</div>
        <button class="btn primary" id="startVerbs">Practicar</button>`;
      $("startVerbs").onclick = () => {
        ["tenses", "types"].forEach((g) => { cfg[g] = [...$("tensePicker").querySelectorAll(`[data-g="${g}"]:checked`)].map((x) => x.value); });
        const pool = new Map(verbs);
        window.App.state.words.forEach((w) => { if (w.pos === "v" && w.reps && !pool.has(w.lemma) && isRegular(w.lemma)) pool.set(w.lemma, {}); });
        const list = [...pool].filter(([lemma, v]) => cfg.types.includes(v.present ? "irregular" : "regular"));
        if (!cfg.tenses.length || !list.length) { $("drill").textContent = "Elige al menos un tiempo y un tipo de verbo."; return; }
        localStorage.setItem("vocab.verbs", JSON.stringify(cfg));
        drill(() => {
          const [lemma, data] = pick(list);
          const tense = pick(cfg.tenses);
          const forms = conjugate(lemma, ["entrer", "monter", "tomber", "retourner"].includes(lemma) ? { aux: "e" } : data)[tense];
          const i = Math.floor(Math.random() * forms.length);
          const person = tense === "impératif" ? ["(tu)", "(nous)", "(vous)"][i] : PEOPLE[i];
          return { hint: `${tense} · escribe solo el verbo`, ask: `${person} … (${lemma})`, solution: forms[i], table: forms.join(", ") };
        });
      };
    };
    $("goPairs").onclick = () => {
      screen("No las confundas");
      drill(() => {
        const [a, esA, b, esB] = pick(pairs);
        const first = Math.random() < 0.5;
        return { hint: "¿Cuál es?", ask: first ? esA : esB.trim(), options: Math.random() < 0.5 ? [a, b] : [b, a], solution: first ? a : b };
      });
    };
    // El idioma se fija después de cargar: se sigue el atributo de la página, no el desplegable.
    const sync = () => $("extras").classList.toggle("hidden", document.documentElement.dataset.lang !== "fr");
    new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ["data-lang"] });
    sync();
  }).catch((e) => console.warn("No se pudieron cargar los extras:", e));
})();
