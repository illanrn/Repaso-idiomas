/* --------------------------------------------------------------------------
   Textos y preguntas del diagnóstico inicial de francés.
   Cada etapa incluye dos lecturas y seis preguntas de vocabulario contextual.
   Se avanza con al menos 5 respuestas correctas de 6.
   -------------------------------------------------------------------------- */
window.PLACEMENT_TEXTS = {
  A1: [
    {
      title: "Une journée ordinaire",
      text: "Je m'appelle Lucie et j'habite à Lyon avec mon frère. Chaque matin, je prends le bus à huit heures. Je travaille dans une petite école. À midi, je mange avec mes collègues. Le soir, je rentre chez moi, je prépare le dîner et je regarde parfois un film. Le samedi, je vois mes amis ou je fais du sport."
    },
    {
      title: "Au marché",
      text: "Ce matin, Paul va au marché avec sa mère. Ils achètent des pommes, du pain, du fromage et des tomates. Il fait beau, mais il y a beaucoup de monde. Après les courses, ils prennent un café près de la place. Paul doit rentrer tôt parce qu'il a rendez-vous avec un ami."
    }
  ],
  A2: [
    {
      title: "Un nouvel appartement",
      text: "Depuis quelques semaines, Nadia cherche un appartement plus proche de son travail. Elle voudrait habiter dans un quartier calme, avec des commerces et un parc. Hier, elle a visité un logement au troisième étage. Les pièces sont assez grandes et le loyer est raisonnable, mais la cuisine doit être rénovée. Elle va réfléchir avant de donner sa réponse."
    },
    {
      title: "Un week-end à la campagne",
      text: "Le mois dernier, nous avons passé deux jours dans une maison à la campagne. Comme il faisait beau, nous sommes partis nous promener après le petit déjeuner. Le chemin traversait une forêt et longeait une rivière. Nous avons rencontré un couple qui nous a conseillé un petit restaurant. Le lendemain, nous sommes rentrés en train, un peu fatigués mais contents de notre séjour."
    }
  ],
  B1: [
    {
      title: "Changer de travail",
      text: "Lorsque j'ai changé de travail, je pensais que l'adaptation serait difficile. Pourtant, mes collègues m'ont rapidement aidé à comprendre le fonctionnement de l'équipe. Les premières semaines, je devais prendre beaucoup de notes et demander des précisions. Peu à peu, j'ai gagné en autonomie et j'ai commencé à participer aux décisions. Cette expérience m'a appris qu'il faut parfois accepter de ne pas tout maîtriser immédiatement."
    },
    {
      title: "Les transports en ville",
      text: "De nombreuses villes cherchent à réduire la place de la voiture dans leur centre. Elles développent les pistes cyclables, améliorent les transports publics et rendent certaines rues piétonnes. Ces mesures peuvent compliquer les déplacements de ceux qui habitent loin ou travaillent tard. Pour être efficaces, elles doivent donc s'accompagner d'alternatives fiables et accessibles à tous. Le changement demande du temps, mais il peut améliorer la qualité de vie."
    }
  ],
  B2: [
    {
      title: "L'information en ligne",
      text: "Bien que les nouvelles technologies facilitent considérablement l'accès à l'information, elles modifient aussi notre manière de la traiter. Il devient essentiel de distinguer les sources fiables des contenus approximatifs, faute de quoi on risque de confondre rapidité et pertinence. Les plateformes personnalisent souvent les contenus proposés, ce qui peut limiter l'exposition à des points de vue contradictoires. Il convient donc de développer des habitudes de vérification et de conserver une certaine distance critique."
    },
    {
      title: "Le monde professionnel",
      text: "La généralisation du travail à distance a conduit de nombreuses entreprises à revoir leur organisation. Si certains salariés apprécient la souplesse offerte, d'autres regrettent la disparition des échanges informels. Les responsables doivent trouver un équilibre entre autonomie individuelle et cohésion collective. Cela suppose de définir des objectifs clairs, sans multiplier les dispositifs de contrôle qui risqueraient d'affaiblir la confiance. À long terme, la réussite de ces changements dépendra surtout de leur adaptation aux besoins réels des équipes."
    }
  ],
  C1: [
    {
      title: "La responsabilité des médias",
      text: "À mesure que l'information circule à une vitesse croissante, la responsabilité des médias ne saurait se limiter à transmettre des faits. Ils doivent également rendre compte des conditions dans lesquelles ceux-ci ont été établis, signaler les incertitudes et rectifier publiquement les erreurs. Cette exigence se heurte toutefois à des contraintes économiques qui favorisent parfois la publication immédiate au détriment de l'enquête approfondie. Il importe dès lors de préserver des espaces où la vérification prime sur la course à l'audience."
    },
    {
      title: "La transformation des villes",
      text: "La rénovation urbaine est fréquemment présentée comme un moyen de corriger les inégalités territoriales. Pourtant, lorsqu'elle entraîne une hausse rapide des loyers, elle peut déplacer les populations auxquelles elle était censée profiter. Les politiques publiques doivent donc anticiper les effets indirects de leurs décisions et associer les habitants aux choix qui transforment leur environnement. Sans cette vigilance, l'amélioration du cadre de vie risque de se traduire par une exclusion progressive des ménages les plus modestes."
    }
  ],
  C2: [
    {
      title: "La mémoire collective",
      text: "La mémoire collective ne constitue ni un inventaire exhaustif du passé ni un héritage transmis à l'identique. Elle se recompose au gré des préoccupations du présent, des rapports de force et des récits auxquels une société choisit d'accorder une visibilité particulière. Cette plasticité ne signifie pas que toutes les interprétations se valent : l'exigence historique impose de confronter les témoignages aux traces disponibles, tout en reconnaissant les lacunes irréductibles de toute entreprise de restitution. La difficulté consiste précisément à maintenir ensemble la rigueur documentaire et la conscience des usages politiques du souvenir."
    },
    {
      title: "La nuance dans le débat public",
      text: "La polarisation du débat public tient en partie à la difficulté croissante de faire entendre des positions qui ne se laissent pas réduire à des oppositions binaires. Une argumentation nuancée est parfois assimilée à une forme d'indécision, alors qu'elle peut témoigner d'une attention scrupuleuse aux limites des connaissances disponibles. Encore faut-il que cette prudence ne serve pas de prétexte à éluder les choix qui s'imposent. La pensée critique consiste moins à suspendre indéfiniment son jugement qu'à proportionner ses conclusions à la solidité des éléments dont elle dispose."
    }
  ]
};

/*
 * Preguntas de significado en contexto. Las respuestas se han redactado
 * expresamente para el diagnóstico: no dependen de la calidad variable de
 * las traducciones del diccionario.
 */
window.PLACEMENT_QUIZ = {
  A1: [
    { lemma: "habiter", sentence: "Je m'appelle Lucie et j'habite à Lyon avec mon frère.", options: ["Vivir o residir en un lugar", "Visitar un lugar durante unas horas", "Trabajar en una ciudad"], answer: 0 },
    { lemma: "marché", sentence: "Ce matin, Paul va au marché avec sa mère.", options: ["Un edificio donde se estudia", "Un lugar donde se compran y venden productos", "Una estación de transporte"], answer: 1 },
    { lemma: "acheter", sentence: "Ils achètent des pommes, du pain et du fromage.", options: ["Comprar", "Preparar", "Regalar"], answer: 0 },
    { lemma: "collègue", sentence: "À midi, je mange avec mes collègues.", options: ["Familiares", "Vecinos", "Compañeros de trabajo"], answer: 2 },
    { lemma: "rentrer", sentence: "Le soir, je rentre chez moi.", options: ["Volver, regresar", "Salir de casa", "Quedarse fuera"], answer: 0 },
    { lemma: "rendez-vous", sentence: "Paul a rendez-vous avec un ami.", options: ["Un viaje largo", "Una cita o encuentro acordado", "Una tarea urgente"], answer: 1 }
  ],
  A2: [
    { lemma: "quartier", sentence: "Elle voudrait habiter dans un quartier calme.", options: ["Una habitación de una casa", "Un barrio o zona de una ciudad", "Un edificio de oficinas"], answer: 1 },
    { lemma: "logement", sentence: "Hier, elle a visité un logement au troisième étage.", options: ["Una vivienda o lugar donde alojarse", "Un contrato de trabajo", "Un medio de transporte"], answer: 0 },
    { lemma: "loyer", sentence: "Le loyer est raisonnable.", options: ["El precio de compra de una casa", "El dinero que se paga por alquilar una vivienda", "Los gastos de electricidad"], answer: 1 },
    { lemma: "rénover", sentence: "La cuisine doit être rénovée.", options: ["Limpiar rápidamente", "Ampliar una habitación", "Reformar para mejorar o poner al día"], answer: 2 },
    { lemma: "longer", sentence: "Le chemin traversait une forêt et longeait une rivière.", options: ["Seguir el borde o recorrer algo junto a ello", "Cruzar de un lado al otro", "Alejarse de un lugar"], answer: 0 },
    { lemma: "séjour", sentence: "Nous sommes rentrés, contents de notre séjour.", options: ["Una mudanza", "Una estancia en un lugar durante cierto tiempo", "Una excursión de una hora"], answer: 1 }
  ],
  B1: [
    { lemma: "adaptation", sentence: "Je pensais que l'adaptation serait difficile.", options: ["El proceso de acostumbrarse a una situación nueva", "La decisión de abandonar un trabajo", "La explicación de una norma"], answer: 0 },
    { lemma: "fonctionnement", sentence: "J'ai compris le fonctionnement de l'équipe.", options: ["La composición física de un edificio", "La manera en que algo funciona u opera", "El horario de una actividad"], answer: 1 },
    { lemma: "précision", sentence: "Je devais demander des précisions.", options: ["Permisos oficiales", "Opiniones personales", "Datos o aclaraciones que aportan detalle"], answer: 2 },
    { lemma: "autonomie", sentence: "Peu à peu, j'ai gagné en autonomie.", options: ["Capacidad de actuar por cuenta propia", "Obligación de seguir instrucciones", "Rapidez para terminar una tarea"], answer: 0 },
    { lemma: "maîtriser", sentence: "Il faut accepter de ne pas tout maîtriser immédiatement.", options: ["Empezar algo desde cero", "Dominar o controlar algo", "Explicar algo a otra persona"], answer: 1 },
    { lemma: "fiable", sentence: "Elles doivent s'accompagner d'alternatives fiables.", options: ["Que cuesta poco dinero", "Que cambia con frecuencia", "En lo que se puede confiar"], answer: 2 }
  ],
  B2: [
    { lemma: "considérablement", sentence: "Les nouvelles technologies facilitent considérablement l'accès à l'information.", options: ["De manera limitada", "En gran medida, de forma importante", "De forma accidental"], answer: 1 },
    { lemma: "traiter", sentence: "Elles modifient aussi notre manière de traiter l'information.", options: ["Procesar, analizar o manejar información", "Ocultar una información", "Publicar una noticia"], answer: 0 },
    { lemma: "distinguer", sentence: "Il devient essentiel de distinguer les sources fiables des contenus approximatifs.", options: ["Reunir elementos diferentes", "Evitar tomar una decisión", "Reconocer la diferencia entre varias cosas"], answer: 2 },
    { lemma: "approximatif", sentence: "Il faut distinguer les sources fiables des contenus approximatifs.", options: ["Exacto y comprobado", "Impreciso o poco exacto", "Completo y detallado"], answer: 1 },
    { lemma: "pertinence", sentence: "On risque de confondre rapidité et pertinence.", options: ["Relevancia o adecuación al asunto", "Popularidad de una persona", "Velocidad de transmisión"], answer: 0 },
    { lemma: "souplesse", sentence: "Certains salariés apprécient la souplesse offerte.", options: ["Rigidez de las normas", "Falta de organización", "Flexibilidad para adaptarse a distintas situaciones"], answer: 2 }
  ],
  C1: [
    { lemma: "incertitude", sentence: "Ils doivent signaler les incertitudes.", options: ["Una contradicción demostrada", "Falta de certeza o seguridad sobre algo", "Una información confidencial"], answer: 1 },
    { lemma: "rectifier", sentence: "Ils doivent rectifier publiquement les erreurs.", options: ["Corregir algo que era incorrecto", "Explicar algo por primera vez", "Ocultar un error"], answer: 0 },
    { lemma: "contrainte", sentence: "Cette exigence se heurte à des contraintes économiques.", options: ["Una ventaja inesperada", "Una opinión mayoritaria", "Una limitación u obligación que restringe"], answer: 2 },
    { lemma: "approfondi", sentence: "La publication immédiate se fait parfois au détriment de l'enquête approfondie.", options: ["Rápida y superficial", "Detallada y realizada con profundidad", "Breve y fácil de entender"], answer: 1 },
    { lemma: "préserver", sentence: "Il importe de préserver des espaces de vérification.", options: ["Proteger y mantener algo", "Sustituir por completo", "Poner a prueba"], answer: 0 },
    { lemma: "anticiper", sentence: "Les politiques publiques doivent anticiper les effets indirects.", options: ["Negar que algo pueda ocurrir", "Reaccionar mucho después", "Prever algo antes de que suceda"], answer: 2 }
  ],
  C2: [
    { lemma: "exhaustif", sentence: "La mémoire collective ne constitue ni un inventaire exhaustif du passé.", options: ["Que solo recoge una parte", "Que pretende incluir todos los elementos", "Que se basa en recuerdos personales"], answer: 1 },
    { lemma: "héritage", sentence: "Ni un héritage transmis à l'identique.", options: ["Un legado recibido del pasado", "Una norma que acaba de aprobarse", "Un recuerdo individual sin continuidad"], answer: 0 },
    { lemma: "visibilité", sentence: "Les récits auxquels une société choisit d'accorder une visibilité particulière.", options: ["La exactitud de un relato", "La duración de un acontecimiento", "El grado de presencia o exposición pública"], answer: 2 },
    { lemma: "plasticité", sentence: "Cette plasticité ne signifie pas que toutes les interprétations se valent.", options: ["La imposibilidad de cambiar", "La capacidad de adaptarse o adoptar distintas formas", "La falta de coherencia de una idea"], answer: 1 },
    { lemma: "irréductible", sentence: "Les lacunes irréductibles de toute entreprise de restitution.", options: ["Que no pueden eliminarse o reducirse", "Que aparecen de manera temporal", "Que pueden explicarse fácilmente"], answer: 0 },
    { lemma: "scrupuleux", sentence: "Une attention scrupuleuse aux limites des connaissances disponibles.", options: ["Distraída y superficial", "Excesivamente desconfiada", "Muy rigurosa, minuciosa y cuidadosa"], answer: 2 }
  ]
};

/* Preguntas de contraste: solo se usan si la primera ronda queda cerca del corte. */
window.PLACEMENT_RECHECK = {
  A1: [
    { lemma: "place", sentence: "Ils prennent un café près de la place.", options: ["Un espacio público en una localidad", "Una habitación privada", "Una parada de autobús"], answer: 0 },
    { lemma: "monde", sentence: "Il y a beaucoup de monde au marché.", options: ["Mucho ruido", "Muchas personas", "Muchos productos"], answer: 1 },
    { lemma: "parfois", sentence: "Je regarde parfois un film.", options: ["Nunca", "Todos los días", "En algunas ocasiones"], answer: 2 },
    { lemma: "courses", sentence: "Après les courses, ils prennent un café.", options: ["Las compras o recados para adquirir productos", "Las clases de la mañana", "Los viajes al trabajo"], answer: 0 }
  ],
  A2: [
    { lemma: "raisonnable", sentence: "Le loyer est raisonnable.", options: ["Excesivamente alto", "Moderado y aceptable", "Completamente gratuito"], answer: 1 },
    { lemma: "réfléchir", sentence: "Elle va réfléchir avant de donner sa réponse.", options: ["Pensar detenidamente antes de decidir", "Responder inmediatamente", "Pedir permiso"], answer: 0 },
    { lemma: "traverser", sentence: "Le chemin traversait une forêt.", options: ["Rodear sin entrar", "Seguir el borde", "Pasar de un lado al otro por el interior"], answer: 2 },
    { lemma: "conseiller", sentence: "Un couple nous a conseillé un petit restaurant.", options: ["Recomendar algo a alguien", "Prohibir una actividad", "Reservar una mesa"], answer: 0 }
  ],
  B1: [
    { lemma: "participer", sentence: "J'ai commencé à participer aux décisions.", options: ["Estar en desacuerdo con todo", "Tomar parte en algo", "Delegar una tarea"], answer: 1 },
    { lemma: "compliquer", sentence: "Ces mesures peuvent compliquer les déplacements.", options: ["Hacer algo más difícil", "Hacer algo más rápido", "Evitar un problema"], answer: 0 },
    { lemma: "déplacement", sentence: "Ces mesures peuvent compliquer les déplacements.", options: ["Un cambio de opinión", "Una reunión de trabajo", "Un trayecto de un lugar a otro"], answer: 2 },
    { lemma: "accessible", sentence: "Des alternatives fiables et accessibles à tous.", options: ["Que se puede utilizar o alcanzar", "Que está reservado a especialistas", "Que no tiene ningún coste"], answer: 0 }
  ],
  B2: [
    { lemma: "contradictoire", sentence: "Limiter l'exposition à des points de vue contradictoires.", options: ["Que se repite muchas veces", "Que se opone o entra en conflicto con otra cosa", "Que carece de importancia"], answer: 1 },
    { lemma: "cohésion", sentence: "Trouver un équilibre entre autonomie individuelle et cohésion collective.", options: ["La unión y consistencia de un grupo", "La competencia entre trabajadores", "La distribución del horario"], answer: 0 },
    { lemma: "dispositif", sentence: "Sans multiplier les dispositifs de contrôle.", options: ["Una persona responsable", "Un resultado inesperado", "Un conjunto organizado de medidas o mecanismos"], answer: 2 },
    { lemma: "objectif", sentence: "Cela suppose de définir des objectifs clairs.", options: ["Una tarea ya terminada", "Una meta que se pretende alcanzar", "Una dificultad imprevista"], answer: 1 }
  ],
  C1: [
    { lemma: "établir", sentence: "Les conditions dans lesquelles les faits ont été établis.", options: ["Determinar o demostrar mediante un proceso", "Difundir ampliamente", "Poner en duda sin pruebas"], answer: 0 },
    { lemma: "signaler", sentence: "Ils doivent signaler les incertitudes.", options: ["Eliminar una posibilidad", "Indicar o llamar la atención sobre algo", "Garantizar un resultado"], answer: 1 },
    { lemma: "favoriser", sentence: "Des contraintes économiques favorisent parfois la publication immédiate.", options: ["Impedir por completo", "Retrasar deliberadamente", "Contribuir a que algo ocurra"], answer: 2 },
    { lemma: "audience", sentence: "La vérification prime sur la course à l'audience.", options: ["El público al que llega un medio", "La duración de una investigación", "La autoridad de un tribunal"], answer: 0 }
  ],
  C2: [
    { lemma: "recomposer", sentence: "Elle se recompose au gré des préoccupations du présent.", options: ["Desaparecer gradualmente", "Volver a organizarse o formarse", "Conservarse sin cambios"], answer: 1 },
    { lemma: "irréductible", sentence: "Les lacunes irréductibles de toute entreprise de restitution.", options: ["Que no se puede eliminar ni reducir", "Que aparece de forma voluntaria", "Que se puede corregir fácilmente"], answer: 0 },
    { lemma: "restitution", sentence: "Toute entreprise de restitution du passé.", options: ["Una crítica del presente", "Una predicción del futuro", "La reconstrucción o presentación de algo"], answer: 2 },
    { lemma: "éluder", sentence: "Un prétexte à éluder les choix qui s'imposent.", options: ["Tomar una decisión", "Evitar abordar una cuestión", "Explicar todos los detalles"], answer: 1 }
  ]
};
