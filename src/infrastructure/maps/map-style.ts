import { layers, namedFlavor, type Flavor } from '@protomaps/basemaps';
import type { LayerSpecification, StyleSpecification } from '@maplibre/maplibre-react-native';

/**
 * Estilo del mapa sobre archivos PMTiles locales.
 *
 * Tres fuentes vectoriales, de menos a más detalle: la **base** (Colombia a
 * zoom bajo, siempre incluida), la **regional** (la zona piloto con caminos y
 * construcciones, incluida con la app) y la **detallada**, que la persona
 * importa para su propio lote. Se dibujan en ese orden: donde la de arriba no
 * tiene datos, se ve la de abajo, y el mapa nunca queda en blanco.
 *
 * El estilo no pide nada por red: no lleva `glyphs` ni `sprite` y las capas de
 * Protomaps se generan **sin** opciones de idioma, lo que deja solo capas sin
 * `symbol`. Los rótulos de lugar quedan fuera por ahora: exigirían empaquetar
 * fuentes de glifos.
 */

/** Identificador de la fuente del paquete base incluido. */
export const BASE_SOURCE_ID = 'base';

/** Identificador de la fuente del paquete regional incluido. */
export const REGION_SOURCE_ID = 'region';

/** Identificador de la fuente del paquete detallado importado. */
export const DETAIL_SOURCE_ID = 'detalle';

/** Prefijo de los identificadores de las capas del detalle. */
const DETAIL_LAYER_PREFIX = 'detalle:';

/** Prefijo de los identificadores de las capas del regional. */
const REGION_LAYER_PREFIX = 'region:';

/** Identificador de la única capa de fondo del estilo. */
const BACKGROUND_LAYER_ID = 'fondo';

/** Las fuentes, ya resueltas a URIs `pmtiles://`, o `null` si no hay. */
export interface MapSources {
  readonly base: string | null;
  /** Paquete regional con detalle de la zona piloto. */
  readonly region?: string | null;
  readonly detalle: string | null;
}

/**
 * Paleta del mapa.
 *
 * Se parte del tema claro de Protomaps y se cambian solo los colores que dan
 * carácter: el crema del papel, verdes de pasto y monte, agua verdosa y vías
 * blancas. Así el mapa se lee como parte de la app y no como un mapa ajeno
 * pegado en una tarjeta. Las celdas del lote se dibujan encima y no dependen
 * de estos tonos.
 */
const BRAND_FLAVOR: Flavor = {
  ...namedFlavor('light'),
  background: '#F7F1E8',
  earth: '#F4EDE2',
  park_a: '#DCEBD2',
  park_b: '#D3E5C8',
  wood_a: '#CFE2C4',
  wood_b: '#C6DCBA',
  scrub_a: '#DDE9D3',
  scrub_b: '#D5E3CA',
  water: '#BBD8DE',
  sand: '#F0E4CC',
  beach: '#F3E9D6',
  buildings: '#E8DCCB',
  minor_a: '#FFFFFF',
  minor_b: '#FBF6EE',
  minor_service: '#FBF6EE',
  link: '#FFFFFF',
  major: '#FFFFFF',
  highway: '#F7D9B8',
  railway: '#D9CDBE',
  boundaries: '#B9AFA1',
};

/**
 * Construye el estilo con las fuentes disponibles.
 *
 * Sin fuentes el estilo trae solo el fondo: sirve para abrir el mapa sin que
 * MapLibre falle mientras se resuelve el paquete base.
 */
export function buildMapStyle(sources: MapSources): StyleSpecification {
  const flavor = BRAND_FLAVOR;

  return {
    version: 8,
    sources: {
      ...(sources.base === null
        ? {}
        : { [BASE_SOURCE_ID]: { type: 'vector' as const, url: sources.base } }),
      ...(sources.region === null || sources.region === undefined
        ? {}
        : { [REGION_SOURCE_ID]: { type: 'vector' as const, url: sources.region } }),
      ...(sources.detalle === null
        ? {}
        : { [DETAIL_SOURCE_ID]: { type: 'vector' as const, url: sources.detalle } }),
    },
    layers: [
      {
        id: BACKGROUND_LAYER_ID,
        type: 'background',
        paint: { 'background-color': flavor.background },
      },
      ...(sources.base === null ? [] : capasDe(BASE_SOURCE_ID, flavor, '')),
      ...(sources.region === null || sources.region === undefined
        ? []
        : capasDe(REGION_SOURCE_ID, flavor, REGION_LAYER_PREFIX)),
      ...(sources.detalle === null ? [] : capasDe(DETAIL_SOURCE_ID, flavor, DETAIL_LAYER_PREFIX)),
    ],
  };
}

/**
 * Capas de una fuente, sin el fondo y con identificadores únicos.
 *
 * `layers()` devuelve su propia capa `background` en cada llamada; acá se
 * descarta porque el fondo es uno solo. Las capas del detalle llevan prefijo:
 * sin él, las dos fuentes producirían los mismos identificadores y el estilo
 * sería inválido.
 */
function capasDe(sourceId: string, flavor: Flavor, prefix: string): readonly LayerSpecification[] {
  return layers(sourceId, flavor)
    .filter((layer) => layer.type !== 'background')
    .map((layer) =>
      prefix === '' ? layer : ({ ...layer, id: `${prefix}${layer.id}` } as LayerSpecification),
    );
}
