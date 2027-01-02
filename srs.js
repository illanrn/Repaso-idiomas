/* Selección de tarjetas.
   dificultad = 1/(1 + intervalo/3) + 0,25·fallos (máx. 4)   (cuanto peor la sabes, más alta) */
(() => {
  const weakness = (w) => 1 / (1 + (w.interval || 0) / 3) + 0.25 * Math.min(4, w.lapses || 0);

  function newWords(list, n) {
    const single = list.filter((w) => w.pos !== "expr").sort((a, b) => (a.rank || Infinity) - (b.rank || Infinity));
    // Las expresiones no tienen frecuencia: una de cada seis, sin pasar del nivel de la siguiente palabra.
    const top = single[0]?.level || "C2";
    const expr = list.filter((w) => w.pos === "expr" && w.level <= top).sort((a, b) => a.level.localeCompare(b.level))
      .slice(0, single.length ? Math.floor(n / 6) : n);
    return [...single.slice(0, n - expr.length), ...expr];
  }

  const api = { newWords, weakness };
  if (typeof module !== "undefined") module.exports = api; else window.SRS = api;
})();
