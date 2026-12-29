/* Pantalla de inicio y botón de compartir. */
(() => {
  const $ = (id) => document.getElementById(id);
  const DAY = 86400000;
  const key = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  function home() {
    const state = window.App?.state;
    if (!state?.words.length) return;
    const words = state.words.filter((w) => w.status !== "ignored" && w.pos !== "expr");
    const history = words.some((w) => w.reps || w.status !== "new");
    const due = window.App.spaced(window.App.dueWords()).length;
    const known = words.filter((w) => w.status === "known" || w.status === "mastered").length;
    let log = {};
    try { log = JSON.parse(localStorage.getItem(`vocab.log.${state.language.id}`)) || {}; } catch (e) { /* sin registro */ }
    let streak = 0;
    for (let k = log[key(Date.now())] ? 0 : 1; log[key(Date.now() - k * DAY)]; k++) streak++;
    const week = Array.from({ length: 7 }, (_, i) => Date.now() - (6 - i) * DAY);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const pending = state.words.filter((w) => w.reps && (w.status === "learning" || w.status === "known"));
    const next = Array.from({ length: 7 }, (_, i) => {
      const from = i ? today.getTime() + i * DAY : -Infinity, to = today.getTime() + (i + 1) * DAY;
      return i === 0 ? { day: "Hoy", n: due } : { day: i ? "DLMXJVS"[new Date(today.getTime() + i * DAY).getDay()] : "Hoy", n: pending.filter((w) => w.due >= from && w.due < to).length };
    });
    const max = Math.max(1, ...next.map((d) => d.n));
    const forecast = history ? `<div class="forecast"><p>Repasos por día</p><div>${next.map((d) => `<span><b>${d.n}</b><i style="height:${Math.round((d.n / max) * 48) + 2}px"></i>${d.day}</span>`).join("")}</div></div>` : "";
    const exprs = state.words.filter((w) => w.pos === "expr").length;
    const size = `<p class="muted small dictsize">Diccionario: ${(state.words.length - exprs).toLocaleString("es-ES")} palabras · ${exprs.toLocaleString("es-ES")} expresiones · ${state.words.filter((w) => w.es).length.toLocaleString("es-ES")} con español</p>`;
    $("home").innerHTML = `<div class="hero">
        <div class="big"><svg class="ico flame" aria-hidden="true"><use href="assets/icons.svg#flame"/></svg> ${streak}</div><p>${streak === 1 ? "día seguido" : "días seguidos"}</p>
        <div class="week">${week.map((t) => `<span class="${log[key(t)] ? "on" : ""}">${"DLMXJVS"[new Date(t).getDay()]}</span>`).join("")}</div>
        <p class="muted">${week.filter((t) => log[key(t)]).length} de los últimos 7 días</p>
      </div>
      ${due ? `<button class="cta" data-go="review">Repasar <b>${due}</b></button>` : ""}
      <p class="muted">Preguntas con palabras nuevas</p><p>${[10, 20, 30, 50].map((n) => `<button class="btn" data-new="${n}">${n}</button>`).join(" ")}</p>
      ${history ? "" : '<button class="btn" data-go="test">¿Ya sabes algo? Haz el test de nivel</button>'}
      <div class="figures"><div><b>${known.toLocaleString("es-ES")}</b><span>palabras conocidas</span></div>
        <div><b>${words.filter((w) => w.status === "learning").length}</b><span>aprendiendo</span></div>
        <div><b>${window.App.textCoverage().toFixed(0)} %</b><span>de un texto medio</span></div></div>${forecast}${size}`;
    $("home").querySelectorAll("[data-go]").forEach((b) => { b.onclick = () => go(b.dataset.go); });
    $("home").querySelectorAll("[data-new]").forEach((b) => { b.onclick = () => {
      localStorage.setItem("vocab.size", b.dataset.new);
      $("sessionSize").value = b.dataset.new;
      go("new");
    }; });
  }
  function go(what) {
    document.querySelector(`[data-tab="${what === "test" ? "test" : "study"}"]`).click();
    if (what !== "test") window.App.start(what);
  }
  $("sessionSize").value = localStorage.getItem("vocab.size") || "20";
  $("sessionSize").onchange = (e) => localStorage.setItem("vocab.size", e.target.value);
  $("goTest").onclick = () => go("test");
  if (navigator.canShare?.({ files: [new File(["x"], "x.txt", { type: "text/plain" })] })) $("share").classList.remove("hidden");
  $("share").onclick = () => { window.App.state.shareNext = true; $("export").click(); };
  window.UI = { home };
  home();
})();
