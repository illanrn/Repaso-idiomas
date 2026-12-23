/* Conjugador francés: las formas se calculan; solo se guardan las raíces irregulares (data/fr-verbos.tsv). */
(() => {
  const list = (s) => s.split(" ");
  const TENSES = ["présent", "imparfait", "futur", "conditionnel", "subjonctif", "passé simple", "impératif",
    "passé composé", "plus-que-parfait", "futur antérieur", "conditionnel passé", "subjonctif passé"];
  const IMP = list("ais ais ait ions iez aient"), FUT = list("ai as a ons ez ont"), SUB = list("e es e ions iez ent");
  // Raíz de futuro y de passé simple de los irregulares.
  const STEMS = Object.fromEntries(("être:ser:fu avoir:aur:eu aller:ir: faire:fer:fi dire::di pouvoir:pourr:pu voir:verr:vi savoir:saur:su " +
    "vouloir:voudr:voulu venir:viendr:vin devoir:devr:du prendre::pri mettre::mi partir::parti sortir::sorti tenir:tiendr:tin croire::cru " +
    "connaître::connu attendre::attendi entendre::entendi répondre::répondi perdre::perdi rendre::rendi comprendre::compri apprendre::appri " +
    "lire::lu écrire::écrivi boire::bu vivre::vécu suivre::suivi ouvrir::ouvri offrir::offri dormir::dormi mourir:mourr:mouru recevoir:recevr:reçu " +
    "appeler:appeller: acheter:achèter: payer:paier: envoyer:enverr:").split(" ").map((x) => { const [l, f, p] = x.split(":"); return [l, { f, p }]; }));
  const SUBJ = { être: "sois sois soit soyons soyez soient", avoir: "aie aies ait ayons ayez aient", aller: "aille ailles aille allions alliez aillent",
    faire: "fasse fasses fasse fassions fassiez fassent", pouvoir: "puisse puisses puisse puissions puissiez puissent",
    savoir: "sache saches sache sachions sachiez sachent", vouloir: "veuille veuilles veuille voulions vouliez veuillent" };
  const IMPER = { être: "sois soyons soyez", avoir: "aie ayons ayez", savoir: "sache sachons sachez" };
  // -ger y -cer: la e y la cedilla solo ante a, o, u.
  const soft = (f) => f.replace(/ge(?=[iér])(?!rent)/, "g").replace(/ç(?=[eiéè])/, "c");

  function conjugate(lemma, v = {}) {
    const er = lemma.endsWith("er"), stem = lemma.slice(0, -2), info = STEMS[lemma] || {};
    const front = /g$/.test(stem) ? stem + "e" : /c$/.test(stem) ? stem.slice(0, -1) + "ç" : stem;
    const present = v.present ? list(v.present) : er
      ? ["e", "es", "e", "ons", "ez", "ent"].map((e, i) => (i === 3 ? front : stem) + e)
      : list("is is it issons issez issent").map((e) => stem + e);
    const imp = lemma === "être" ? "ét" : present[3].slice(0, -3);
    const imparfait = IMP.map((e) => /ge$/.test(imp) && e[0] === "i" ? imp.slice(0, -1) + e : /ç$/.test(imp) && e[0] === "i" ? imp.slice(0, -1) + "c" + e : imp + e);
    const fut = info.f || lemma.replace(/e$/, "");
    const futur = FUT.map((e) => fut + e);
    const conditionnel = IMP.map((e) => fut + e);
    const subj = SUBJ[lemma] ? list(SUBJ[lemma]) : SUB.map((e, i) => i === 3 || i === 4 ? imparfait[i] : present[5].slice(0, -3) + e);
    let ps;
    if (er) ps = list("ai as a âmes âtes èrent").map((e) => (e === "èrent" ? stem : front) + e);
    else {
      const p = info.p || stem + "i";
      const hat = (s) => s.replace(/[iu](?=n?$)/, (c) => c === "i" ? "î" : "û");
      ps = [p + "s", p + "s", p + "t", hat(p) + "mes", hat(p) + "tes", p + "rent"];
    }
    const imper = IMPER[lemma] ? list(IMPER[lemma]) : [er || /^(ouvr|offr)/.test(lemma) ? present[1].replace(/s$/, "") : present[1], present[3], present[4]];
    if (lemma === "aller") imper[0] = "va";
    const pp = v.pp || stem + (er ? "é" : "i");
    const compound = (aux) => aux.map((a, i) => `${a} ${pp}${v.aux && (i === 3 || i === 5) ? "s" : ""}`);
    const a = v.aux ? list("suis es est sommes êtes sont|étais étais était étions étiez étaient|serai seras sera serons serez seront|serais serais serait serions seriez seraient|sois sois soit soyons soyez soient".replace(/\|/g, " "))
      : list("ai as a avons avez ont avais avais avait avions aviez avaient aurai auras aura aurons aurez auront aurais aurais aurait aurions auriez auraient aie aies ait ayons ayez aient");
    const six = (n) => compound(a.slice(n * 6, n * 6 + 6));
    return { présent: present, imparfait: imparfait.map(soft), futur, conditionnel, subjonctif: subj.map(soft), "passé simple": ps,
      impératif: imper, "passé composé": six(0), "plus-que-parfait": six(1), "futur antérieur": six(2), "conditionnel passé": six(3), "subjonctif passé": six(4) };
  }
  // -er sin cambios de raíz: se pueden conjugar aunque no estén en la tabla.
  const isRegular = (l) => /^[a-zàâçéèêîôûï]{2,}er$/.test(l) && l !== "aller" && !/yer$|[eé](ch|gu|gn|gl|gr|br|cr|tr|vr|[b-df-hj-np-tv-z])er$/.test(l);

  const api = { TENSES, conjugate, isRegular };
  if (typeof module !== "undefined") module.exports = api; else window.Conj = api;
})();
