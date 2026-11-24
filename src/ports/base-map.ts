/**
 * Acceso a los paquetes de mapa que viajan con la app.
 *
 * Es un puerto, no una dependencia directa: la app real lo resuelve con
 * `expo-asset` y `expo-file-system`, y las pruebas con un doble, sin tocar el
 * teléfono.
 *
 * Son dos paquetes con propósitos distintos:
 *
 * - **base**: Colombia entera a zoom bajo. Siempre está; sirve para ubicarse.
 * - **regional**: la zona piloto con detalle de caminos y construcciones. Sin
 *   él, al acercarse al lote el mapa se ve como una mancha: el base no tiene
 *   detalle a esa escala.
 */
export interface BaseMapSource {
  /**
   * Deja el paquete base como archivo real en el almacenamiento privado de la
   * app y devuelve su ruta.
   *
   * El paquete llega comprimido dentro del APK: copiarlo a documentos es lo
   * que permite abrirlo por posiciones. Si ya está copiado no se vuelve a
   * copiar.
   */
  ensureLocalFile(): Promise<string>;
  /**
   * Deja el paquete regional como archivo real, o devuelve `null` si esta
   * instalación no trae uno.
   *
   * Es opcional a propósito: la app tiene que seguir funcionando con el mapa
   * general cuando el regional no está o no se pudo copiar.
   */
  ensureRegionFile(): Promise<string | null>;
}
