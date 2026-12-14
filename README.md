# Vocabulaire

Aplicación estática para estudiar vocabulario francés a partir de una lista de frecuencia.

## Publicar en GitHub Pages

1. Crea un repositorio de GitHub.
2. Sube estos cuatro archivos a la raíz del repositorio:
   - `index.html`
   - `styles.css`
   - `app.js`
   - `tests.js`
3. En **Settings → Pages**, selecciona `Deploy from a branch`, la rama `main` y la carpeta `/ (root)`.
4. Guarda los cambios. GitHub Pages publicará la aplicación en la URL del repositorio.

No hay compilación, Node, backend ni claves API. Los cuatro archivos deben permanecer juntos en la misma carpeta.

## Datos y copias

- Importa una lista TSV desde la propia aplicación.
- El progreso se guarda en `localStorage` del navegador.
- Usa `Exportar copia` para descargar un JSON y `Importar copia` para restaurarlo.
- Los datos no se sincronizan entre navegadores ni dispositivos.

## Niveles MCER

El MCER no prescribe un número oficial de palabras para A1-C2. La aplicación asigna un nivel orientativo según el rango de frecuencia de cada lema: A1 hasta el puesto 1.150, A2 hasta 1.700, B1 hasta 2.400, B2 hasta 2.700, C1 hasta 3.200 y C2 para el resto.

Los umbrales son una simplificación práctica inspirada en los resultados de Milton y Alexiou (2009), que estimaron tamaños de vocabulario francés de aproximadamente 1.160 (A1), 1.650 (A2), 2.422 (B1), 2.630 (B2), 3.212 (C1) y 3.525 (C2), dentro de un test de los 5.000 lemas más frecuentes. No son equivalencias exactas entre el rango de una lista y el nivel de un estudiante. Los grupos estudiados se solapan y el propio estudio presenta las cifras como indicativas.

Referencia: James Milton & Thomaï Alexiou, *Vocabulary Size and the Common European Framework of Reference in Languages* (2009), resumido en su artículo de 2010, [PDF](https://www.enl.auth.gr/gala/14th/papers/english%20papers/milton%26alexiou.pdf).

## Conjugaciones

La aplicación intenta reconocer algunas formas frecuentes e infinitivos regulares para asociarlos a la ficha del verbo. Es una heurística local, no un lematizador lingüístico completo. Puede fallar con verbos irregulares, cambios ortográficos y formas ambiguas. Para una cobertura fiable haría falta incorporar un lematizador francés con licencia compatible.
