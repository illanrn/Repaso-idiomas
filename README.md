# Vocabulaire

> **Release 10:** modo Clase (repaso priorizado por dificultad, pocas nuevas) y modo Descubrir (sin límite). Fórmula en `srs.js`. Las expresiones son una categoría aparte (`data/fr-expressions.tsv`, escritas a mano, nivel orientativo). Sube los dos archivos nuevos.

> **Release 7 (idiomas y copia de seguridad):** selector de idioma (francés, alemán, sueco, italiano; solo se carga el último que usaste), pestañas por idioma en el panel de progreso, tabla de formas flexionadas para «Leer» (`data/<id>-forms.tsv`) y copia de seguridad compacta.
>
> **Añadir un idioma** (alemán, sueco, italiano... o cualquiera que soporten `wordfreq` y `simplemma`):
> 1. `pip install wordfreq simplemma`
> 2. `python tools/build_language.py de` crea `data/de.tsv` (frecuencia, lemas, niveles por tamaños 600/900/2.000/3.500/7.000/resto) y `data/de-forms.tsv`. Sin traducciones aún.
> 3. Descarga el volcado JSONL de Wiktionary de ese idioma desde kaikki.org y ejecuta `python tools/build_language.py de --kaikki volcado.jsonl`. Añade categoría, género (der/die/das, en/ett, il/la), glosas en inglés y pronunciación. No lo subas a git (cientos de MB).
> 4. Las palabras sin traducción no se estudian, y solo hay inglés (la columna `es` queda vacía; la app usa `en` como respaldo).
> 5. El test de nivel de los idiomas sin textos redactados usa listas de 40 palabras por nivel.

> **Release 4:** (1) niveles recalculados con `python tools/assign_levels.py` (mezcla frecuencia en subtítulos + nivel en manuales FLELex; ejecútalo una vez sobre tu `data/fr.tsv`). (2) Test de nivel en una sola pantalla: las 6 lecturas, todas las palabras del vocabulario seleccionables, un único botón «Calcular mi nivel». (3) Estados: No conocida → Aprendiendo → Conocida (se repasa) → Dominada (no se repasa). Intervalos 1, 3, 7, 15, 33, 73 días; conocida desde 7 días, dominada desde 60. (4) Entrenamiento sin fin con «Finalizar y ver resumen» y artículo/género en los sustantivos. (5) Registros por página (25/50/100/250). (6) El progreso se guarda compacto (solo estados y repasos).

> **Release 3 (entrenamiento):** pruebas mezcladas (elegir traducción, verdadero/falso, elegir la palabra, escribir). Acierto: salta sola a la siguiente. Fallo: se detiene, enseña la respuesta y la palabra vuelve a aparecer unas tarjetas después. Al terminar, resumen con todas las palabras vistas para añadir las que quieras al pool de repaso. Teclas: 1-4 eligen, Intro continúa.
>
> **Definiciones, fonética y ejemplos (opcional):** descarga un volcado JSONL de Wiktionnaire procesado con wiktextract (kaikki.org) y ejecuta `python tools/enrich_wiktionary.py volcado.jsonl`. Rellena `definition_fr` y `pronunciation` en `data/fr.tsv` y crea `data/examples.json`. Aún no se ha probado con un volcado real.

> **Release 1 (diccionario v2 + tabla):** la app ya no carga el TSV de 80k filas (14 MB), sino `data/fr.tsv` (≈1 MB, 19k lemas limpios). Se regenera con `pip install simplemma && python tools/build_dictionary.py`. El script quita apóstrofos de elisión (l', d', j'…), une mayúsculas/minúsculas, agrupa formas flexionadas en su lema, descarta nombres propios y deja 1-3 traducciones cortas. Los niveles A1-C2 ahora salen de bandas de rango de frecuencia (600 / 1.500 / 3.500 / 7.000 / 14.000).

Aplicación estática para estudiar vocabulario por frecuencia, con selección de idioma y progreso independiente para cada uno.

## Publicar en GitHub Pages

1. Sube `index.html`, `styles.css`, `app.js` y `tests.js` a la raíz del repositorio.
2. Conserva la carpeta `data` y su archivo `languages.json`.
3. Coloca el TSV enriquecido de francés dentro de `data/`. La aplicación prueba automáticamente `vocabulaire-enriched.tsv`, `fr-frequency-enriched.tsv` y `fr-frequency-enriched-structured.tsv`, en ese orden. Si utilizas otro nombre, actualiza `file` en `data/languages.json`.
4. En **Settings → Pages**, selecciona `Deploy from a branch`, rama `main` y carpeta `/ (root)`.
5. Guarda los cambios. La aplicación lee `data/languages.json`, carga el idioma predeterminado y muestra un desplegable para cambiar de idioma.

No hay compilación, Node, backend ni claves API. El navegador descarga el TSV seleccionado directamente desde GitHub Pages. No es necesario publicar los diccionarios originales ni la caché local de enriquecimiento.

## Añadir otro idioma

Cada idioma se configura en `data/languages.json`. El TSV correspondiente se guarda dentro de `data` y se añade una entrada al array `languages`. Por ejemplo:

```json
{
  "defaultLanguage": "fr",
  "languages": [
    {
      "id": "fr",
      "name": "Français",
      "locale": "fr-FR",
      "file": "data/vocabulaire-enriched.tsv"
    },
    {
      "id": "en",
      "name": "English",
      "locale": "en-GB",
      "file": "data/en.tsv"
    }
  ]
}
```

En ese ejemplo, el segundo TSV se guardaría como `data/en.tsv`. El desplegable se genera automáticamente a partir de `languages.json`; no hay que modificar `app.js` al añadir idiomas.

Cada TSV usa una fila de cabecera. Las columnas reconocidas son `rank` (opcional), `lemma`/`word`/`mot`/`term`, `per_million`/`frequency`, `pronunciation`, `pos`, `es`, `en`, `definition`/`definition_fr`, `level` y `cefr_source`. Si no hay columna de rango, la aplicación asigna la posición de cada fila. Las columnas lingüísticas pueden quedar vacías si no hay datos. `es` y `en` representan traducciones al español y al inglés.

El progreso se guarda en el navegador con una clave distinta por idioma. El progreso francés de las versiones anteriores se migra automáticamente al nuevo sistema; no hace falta volver a importarlo. **Exportar copia completa** descarga un único JSON con el progreso de todos los idiomas guardados en ese navegador. **Restaurar copia** recupera todos los idiomas del archivo, aunque no estén seleccionados en ese momento; los idiomas que no estén configurados todavía conservan su progreso y lo recuperarán cuando se añadan a `languages.json`. También se admiten las copias antiguas de un solo idioma (v4) y los arrays JSON anteriores.

### Diagnóstico inicial (release 2)

Una lectura por nivel (A1-C2) en `tests.js`. Las palabras evaluables son los lemas de `data/fr.tsv` cuyo nivel coincide con el de la lectura; se usan las 25 primeras de cada una (misma muestra por nivel). Marcas las que no conoces. Para superar el nivel N, las desconocidas **acumuladas desde A1 hasta N** no pueden pasar del 15 %; el test para en el primer nivel no superado.

Resultado: el último nivel superado queda como `learning` (conocidas), los inferiores como `known` (dominadas) y el no superado y los superiores como `new`. Las `ignored` y las sin nivel no se tocan. Si cambias el TSV, comprueba que cada lectura sigue teniendo ≥25 palabras de su nivel.

## Enriquecer el TSV

El script `enrich_french_tsv.py` crea un TSV con estas columnas adicionales:

- `pronunciation`: pronunciación IPA extraída de FreeDict.
- `pos`: categoría gramatical extraída de FreeDict.
- `es`: traducción al español, separada de los metadatos (FreeDict francés-español).
- `en`: traducción al inglés, separada de los metadatos (FreeDict francés-inglés).
- `definition_fr`: definición en francés de FreeDict; Wiktionnaire se usa como respaldo cuando FreeDict no aporta una.
- `level`: nivel CEFR A1-C2.
- `cefr_source`: procedencia del nivel.

No descarga el volcado completo de Wiktionary. Consulta su API por lotes y guarda las definiciones en una caché local, por lo que las ejecuciones posteriores reutilizan lo ya descargado.

### Ejecución en Windows

Pon el script y el TSV en la misma carpeta. En el Explorador de Windows, abre esa carpeta, escribe `cmd` en la barra de direcciones y pulsa Enter. Ejecuta:

```powershell
py enrich_french_tsv.py fr-frequency.tsv
```

Sustituye `fr-frequency.tsv` por el nombre real del TSV original de frecuencias. El resultado será `fr-frequency-enriched.tsv` en la misma carpeta. Si ya generaste un TSV con la versión anterior del script, vuelve a ejecutar el script sobre el TSV original: la caché existente se reutiliza y no tendrás que descargar de nuevo los diccionarios ni las definiciones ya guardadas.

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

- La lista de idiomas y las rutas de sus TSV se configuran en `data/languages.json`.
- El progreso se guarda en `localStorage` con una clave independiente por idioma.
- Usa `Exportar copia completa` para descargar un único JSON de todos los idiomas y `Restaurar copia` para recuperarlos.
- Los datos no se sincronizan entre navegadores ni dispositivos.

## Conjugaciones

La aplicación intenta reconocer formas verbales frecuentes y asociarlas a la ficha del infinitivo. La heurística es local y no equivale a un lematizador completo; puede fallar con verbos irregulares, cambios ortográficos y formas ambiguas.

### Définitions françaises et limitation Wiktionary

Les définitions françaises manquantes sont recherchées pour les 10 000 premiers lemmes seulement. Les informations déjà présentes dans FreeDict sont extraites directement. Les traductions ES/EN et les niveaux CECR sont traités sur toutes les lignes du TSV. Les définitions sont mises en cache après chaque lot. En cas de HTTP 429, le script respecte `Retry-After`, ralentit les requêtes et s'arrête proprement si le service reste indisponible ; relancer le script reprend les mots manquants.

