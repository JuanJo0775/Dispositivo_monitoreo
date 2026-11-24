import type { BaseMapSource } from '@/ports/base-map';

/** Doble de los paquetes incluidos: siempre disponibles en rutas fijas. */
export const fakeBaseMap: BaseMapSource = {
  async ensureLocalFile() {
    return '/documentos/maps/base.pmtiles';
  },
  async ensureRegionFile() {
    return '/documentos/maps/region.pmtiles';
  },
};
