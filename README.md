# Vocabulaire

Aplicación estática para estudiar vocabulario por frecuencia, con selección de idioma y progreso independiente para cada uno.

## Publicar en GitHub Pages

1. Sube `index.html`, `styles.css`, `app.js` y `tests.js` a la raíz del repositorio.
2. Conserva la carpeta `data` y su archivo `languages.json`.
3. Coloca el TSV enriquecido de francés en `data/vocabulaire-enriched.tsv`.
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

Cada TSV usa una fila de cabecera. Las columnas reconocidas son `rank`, `lemma`, `per_million`/`frequency`, `pronunciation`, `pos`, `es`, `en`, `definition`/`definition_fr`, `level` y `cefr_source`. Las columnas lingüísticas pueden quedar vacías si no hay datos. `es` y `en` representan traducciones al español y al inglés.

El progreso se guarda en el navegador con una clave distinta por idioma. El progreso francés de las versiones anteriores se migra automáticamente al nuevo sistema; no hace falta volver a importarlo. Las copias JSON también incluyen el identificador de idioma y solo pueden restaurarse cuando ese idioma está seleccionado.

Los textos del test inicial que vienen incluidos son franceses. Para añadir textos de otro idioma, `tests.js` puede definir `window.PLACEMENT_TEXTS_BY_LANGUAGE` con el código del idioma como clave y los niveles A1-C2 en su interior. Cuando no hay textos configurados para un idioma, el test se desactiva para evitar mostrar textos franceses por error.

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
- Usa `Exportar copia` para descargar un JSON del idioma seleccionado y `Importar copia` para restaurarlo.
- Los datos no se sincronizan entre navegadores ni dispositivos.

## Conjugaciones

La aplicación intenta reconocer formas verbales frecuentes y asociarlas a la ficha del infinitivo. La heurística es local y no equivale a un lematizador completo; puede fallar con verbos irregulares, cambios ortográficos y formas ambiguas.

### Définitions françaises et limitation Wiktionary

Les définitions françaises manquantes sont recherchées pour les 10 000 premiers lemmes seulement. Les informations déjà présentes dans FreeDict sont extraites directement. Les traductions ES/EN et les niveaux CECR sont traités sur toutes les lignes du TSV. Les définitions sont mises en cache après chaque lot. En cas de HTTP 429, le script respecte `Retry-After`, ralentit les requêtes et s'arrête proprement si le service reste indisponible ; relancer le script reprend les mots manquants.

