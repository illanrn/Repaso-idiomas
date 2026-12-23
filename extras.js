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
    };
    $("drill").querySelectorAll("[data-o]").forEach((b) => { b.onclick = () => answer(b.dataset.o); });
    const form = $("drill").querySelector("form");
    if (form) form.onsubmit = (e) => { e.preventDefault(); answer(form.querySelector("input").value); };
  }

  $("fixWord").onclick = () => {
    const word = window.App.state.current;
    if (!word) return;
    const es = prompt(`Traducción al español de «${word.lemma}»`, word.es || "");
    if (!es?.trim()) return;
    const fixes = JSON.parse(localStorage.getItem("vocab.fixes") || "{}");
    fixes[`${$("languageSelect").value}:${word.lemma}`] = { es: es.trim() };
    localStorage.setItem("vocab.fixes", JSON.stringify(fixes));
    word.es = es.trim();
    window.App.save();
    alert("Guardada en este navegador. La verás en las próximas tarjetas.");
  };

  Promise.all(["data/fr-verbos.tsv", "data/fr-temas.tsv", "data/fr-confusas.tsv"].map(rows)).then(([v, themes, pairs]) => {
    verbs = new Map(v.map(([lemma, regime, present, pp, aux]) => [lemma, { regime, present, pp, aux: aux?.trim() }]));
    $("extras").innerHTML = `<h3>Por temas</h3><div class="extras-row">${themes.map(([t], i) => `<button class="btn" data-theme-i="${i}">${t}</button>`).join("")}</div>
      <h3>Práctica</h3><div class="extras-row"><button class="btn" id="goVerbs">Conjugar verbos</button><button class="btn" id="goPairs">No las confundas</button></div><div id="tensePicker"></div><div id="drill"></div>`;
    $("extras").querySelectorAll("[data-theme-i]").forEach((b) => { b.onclick = () => window.App.startTheme(themes[b.dataset.themeI][1].trim().split(" ")); });
    $("goVerbs").onclick = () => {
      const { TENSES, conjugate, isRegular } = window.Conj;
      const chosen = new Set(JSON.parse(localStorage.getItem("vocab.tenses") || '["présent","passé composé","imparfait","futur"]'));
      // La tabla, más los regulares en -er que ya estés estudiando.
      const pool = new Map(verbs);
      window.App.state.words.forEach((w) => { if (w.pos === "v" && w.reps && !pool.has(w.lemma) && isRegular(w.lemma)) pool.set(w.lemma, {}); });
      const next = () => {
        const [lemma, data] = pick([...pool]);
        const tense = pick([...chosen]);
        const forms = conjugate(lemma, ["entrer", "monter", "tomber", "retourner"].includes(lemma) ? { aux: "e" } : data)[tense];
        const i = Math.floor(Math.random() * forms.length);
        const person = tense === "impératif" ? ["(tu)", "(nous)", "(vous)"][i] : PEOPLE[i];
        return { hint: `${tense} · escribe solo el verbo`, ask: `${person} … (${lemma})`, solution: forms[i], table: forms.join(", ") };
      };
      drill(next);
      $("tensePicker").innerHTML = `<details class="options"><summary>Tiempos</summary>${TENSES.map((t) => `<label class="check"><input type="checkbox" value="${t}"${chosen.has(t) ? " checked" : ""}> ${t}</label>`).join(" ")}</details>`;
      $("tensePicker").onchange = (e) => {
        if (e.target.checked) chosen.add(e.target.value);
        else if (chosen.size > 1) chosen.delete(e.target.value);
        else e.target.checked = true;
        localStorage.setItem("vocab.tenses", JSON.stringify([...chosen]));
        drill(next);
      };
    };
    $("goPairs").onclick = () => ($("tensePicker").innerHTML = "", drill(() => {
      const [a, esA, b, esB] = pick(pairs);
      const first = Math.random() < 0.5;
      return { hint: "¿Cuál es?", ask: first ? esA : esB.trim(), options: Math.random() < 0.5 ? [a, b] : [b, a], solution: first ? a : b };
    }));
    const sync = () => $("extras").classList.toggle("hidden", $("languageSelect").value !== "fr");
    $("languageSelect").addEventListener("change", sync);
    sync();
  }).catch((e) => console.warn("No se pudieron cargar los extras:", e));
})();
