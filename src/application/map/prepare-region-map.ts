import type { BaseMapSource } from '@/ports/base-map';
import { pmtilesFileUri } from '@/shared/pmtiles-uri';

/**
 * Prepara el paquete regional y devuelve su URI, o `null` si no hay.
 *
 * A diferencia del base, el regional no es obligatorio: la app tiene que abrir
 * el mapa igual cuando la instalación no lo trae o el teléfono no pudo
 * copiarlo. Por eso un fallo no se propaga, se responde `null` y el mapa queda
 * con el paquete general.
 */
export async function prepareRegionMap(source: BaseMapSource): Promise<string | null> {
  try {
    const path = await source.ensureRegionFile();

    if (path === null || path.trim() === '') {
      return null;
    }

    return pmtilesFileUri(path);
  } catch {
    return null;
  }
}
