/* Selección de tarjetas.
   dificultad = 1/(1 + intervalo/3) + 0,25·fallos (máx. 4)   (cuanto peor la sabes, más alta)
   prioridad  = dificultad · (1 + retraso/intervalo, máx. +2)  (si aún no vence: dificultad · 0,15) */
(() => {
  const DAY = 86400000, SIZE = 20;
  const weakness = (w) => 1 / (1 + (w.interval || 0) / 3) + 0.25 * Math.min(4, w.lapses || 0);
  const priority = (w, now) => weakness(w) * (w.due <= now ? 1 + Math.min(2, (now - w.due) / DAY / Math.max(1, w.interval || 0)) : 0.15);

  // Sorteo ponderado sin repetición: más prioridad, más probabilidad y antes sale.
  const draw = (list, n, now, random) => list
    .map((w) => ({ w, key: Math.pow(random(), 1 / priority(w, now)) }))
    .sort((a, b) => b.key - a.key).slice(0, n).map((x) => x.w);

  function newWords(list, n) {
    const single = list.filter((w) => w.pos !== "expr").sort((a, b) => (a.rank || Infinity) - (b.rank || Infinity));
    // Las expresiones no tienen frecuencia: una de cada seis, sin pasar del nivel de la siguiente palabra.
    const top = single[0]?.level || "C2";
    const expr = list.filter((w) => w.pos === "expr" && w.level <= top).sort((a, b) => a.level.localeCompare(b.level))
      .slice(0, single.length ? Math.floor(n / 6) : n);
    return [...single.slice(0, n - expr.length), ...expr];
  }

  // mode: "class" (repaso y pocas nuevas) o "discover" (mezcla, sin límite de nuevas)
  function buildQueue(words, { mode, now, seen, poolCap, random = Math.random }) {
    const fresh = words.filter((w) => !seen.has(w.id));
    const reviewable = fresh.filter((w) => w.status === "learning" || (w.status === "known" && w.due && w.due <= now));
    const unseen = fresh.filter((w) => w.status === "new");
    let nNew = 12;
    if (mode === "class") {
      // De 6 nuevas (vas sobrado) a 2 (mucho por afianzar); 1 si llegas al máximo.
      const learning = words.filter((w) => w.status === "learning");
      const load = learning.reduce((sum, w) => sum + weakness(w), 0);
      nNew = learning.length >= poolCap ? 1 : Math.round(6 - 4 * Math.min(1, load / 12));
    }
    const queue = draw(reviewable, SIZE - nNew, now, random);
    const added = newWords(unseen, mode === "class" ? nNew : SIZE - queue.length);
    const step = Math.max(1, Math.floor(queue.length / (added.length || 1)));
    added.forEach((w, i) => queue.splice(Math.min(queue.length, i * (step + 1) + 1), 0, w));
    return queue;
  }

  const api = { buildQueue, weakness };
  if (typeof module !== "undefined") module.exports = api; else window.SRS = api;
})();
