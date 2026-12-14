# Vocabulaire

Aplicación estática para estudiar vocabulario francés a partir de una lista de frecuencia.

## Publicar en GitHub Pages

1. Sube `index.html`, `styles.css`, `app.js` y `tests.js` a la raíz del repositorio.
2. Crea una carpeta `data` y coloca dentro el TSV enriquecido con el nombre exacto `vocabulaire-enriched.tsv`.
3. En **Settings → Pages**, selecciona `Deploy from a branch`, rama `main` y carpeta `/ (root)`.
4. Guarda los cambios. La aplicación cargará el TSV automáticamente al abrirse. No hay compilación, Node, backend ni claves API.

El TSV incluye las traducciones ES/EN y las definiciones francesas; por eso no hace falta publicar ni descargar los diccionarios originales. El navegador obtiene todos esos datos de un único archivo. Si el TSV no está disponible, sigue existiendo la opción de importarlo manualmente.

## Enriquecer el TSV

El script `enrich_french_tsv.py` crea un TSV con estas columnas adicionales:

- `es`: traducción al español (FreeDict francés-español).
- `en`: traducción al inglés (FreeDict francés-inglés).
- `definition_fr`: definición breve en francés (Wiktionnaire, mediante API por lotes).
- `level`: nivel CEFR A1-C2.
- `cefr_source`: procedencia del nivel.

No descarga el volcado completo de Wiktionary. Consulta su API por lotes y guarda las definiciones en una caché local, por lo que las ejecuciones posteriores reutilizan lo ya descargado.

### Ejecución en Windows

Pon el script y el TSV en la misma carpeta. En el Explorador de Windows, abre esa carpeta, escribe `cmd` en la barra de direcciones y pulsa Enter. Ejecuta:

```powershell
py enrich_french_tsv.py fr-frequency.tsv
```

Sustituye `fr-frequency.tsv` por el nombre real del TSV. El resultado será `fr-frequency-enriched.tsv` en la misma carpeta.

El script solo utiliza la biblioteca estándar de Python. Necesita conexión a Internet durante la primera ejecución. Los diccionarios y la caché se guardan en `vocabulaire-dictionaries-cache`.

Si estabas ejecutando la versión anterior del script, interrúmpela con `Ctrl+C` antes de sustituir el archivo. La versión anterior descarga el volcado completo de Wiktionary y no debe continuar.

## Asignación de niveles CEFR

El script descarga **FLELex-CRF**, recurso léxico de francés como lengua extranjera de CENTAL/UCLouvain. Para cada lema asigna el primer nivel (A1, A2, B1, B2, C1 o C2) en el que FLELex registra una frecuencia mayor que cero. Es el criterio de primera aparición utilizado también por el analizador léxico de FLELex.

Cuando un lema no aparece en FLELex, se aplica este respaldo por posición en la lista de frecuencia de 10.000 palabras:

| Rango | Nivel asignado |
|---:|:---:|
| 1-500 | A1 |
| 501-1.000 | A2 |
| 1.001-2.000 | B1 |
| 2.001-4.000 | B2 |
| 4.001-7.000 | C1 |
| 7.001-10.000 | C2 |

Este método garantiza que todas las palabras tengan nivel. `cefr_source` distingue los niveles procedentes de FLELex de los asignados por el rango de frecuencia.

## Fuentes y atribución

- **FLELex-CRF:** CENTAL/UCLouvain, *A CEFR-graded lexical resource for French as a foreign language*. Datos de frecuencia por nivel A1-C2 y lemas. [Página del recurso](https://cental.uclouvain.be/cefrlex/flelex/) · [Descargas](https://cental.uclouvain.be/cefrlex/flelex/download/). Licencia indicada por el proyecto: CC BY-NC-SA 4.0. Cita: François, Gala, Watrin & Fairon (2014), *FLELex: a graded lexical resource for French foreign learners*.
- **FreeDict:** diccionarios francés-español y francés-inglés. Consulta la licencia y atribución incluidas en cada paquete descargado.
- **Wiktionnaire:** definiciones francesas consultadas mediante la API de Wikimedia; el contenido está sujeto a las condiciones de reutilización de Wiktionary (CC BY-SA, con atribución y compartir bajo la misma licencia).

Antes de redistribuir un TSV enriquecido, conserva las atribuciones y comprueba las condiciones de cada fuente. En particular, FLELex-CRF está sujeto a una licencia no comercial.

## Datos y copias

- El TSV enriquecido se carga automáticamente desde `data/vocabulaire-enriched.tsv`; la importación manual sigue disponible como alternativa.
- El progreso se guarda en `localStorage` del navegador.
- Usa `Exportar copia` para descargar un JSON y `Importar copia` para restaurarlo.
- Los datos no se sincronizan entre navegadores ni dispositivos.

## Conjugaciones

La aplicación intenta reconocer formas verbales frecuentes y asociarlas a la ficha del infinitivo. La heurística es local y no equivale a un lematizador completo; puede fallar con verbos irregulares, cambios ortográficos y formas ambiguas.

### Définitions françaises et limitation Wiktionary

Les définitions françaises sont recherchées pour les 10 000 premiers lemmes seulement. Les traductions ES/EN et les niveaux CECR sont traités sur toutes les lignes du TSV. Les définitions sont mises en cache après chaque lot. En cas de HTTP 429, le script respecte `Retry-After`, ralentit les requêtes et s'arrête proprement si le service reste indisponible ; relancer le script reprend les mots manquants.

