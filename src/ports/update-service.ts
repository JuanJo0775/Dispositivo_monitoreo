/**
 * Estado de la versión que está corriendo.
 *
 * `embedded` es la que vino dentro de la instalación; `downloaded` es una
 * actualización que el teléfono bajó y aplicó. En desarrollo no hay
 * actualizaciones: el bundle lo sirve la computadora.
 */
export interface RunningUpdate {
  /** `false` cuando las actualizaciones no están disponibles (desarrollo). */
  readonly enabled: boolean;
  readonly kind: 'embedded' | 'downloaded' | 'development';
  /** Identificador de la actualización aplicada, si hay una. */
  readonly updateId: string | null;
  /** Cuándo se publicó esa actualización, en ISO 8601. */
  readonly createdAt: string | null;
}

/** Resultado de buscar una actualización. */
export type UpdateCheckResult =
  /** No hay nada nuevo: lo que corre es lo último que se publicó. */
  | 'none'
  /** Se descargó una actualización y se aplica al reiniciar. */
  | 'downloaded';

/**
 * Servicio de actualizaciones del teléfono.
 *
 * La app es offline first: una actualización **solo agrega mejoras**, nunca
 * habilita lo que faltaba. Sin internet no hay búsqueda y nada deja de
 * funcionar; el mapa y los datos siguen en el teléfono.
 */
export interface UpdateService {
  /** Lo que está corriendo ahora mismo. No hace red. */
  running(): RunningUpdate;
  /** Busca, descarga y deja lista la actualización. Puede fallar sin conexión. */
  checkAndDownload(): Promise<UpdateCheckResult>;
  /** Reinicia la app para aplicar lo descargado. */
  apply(): Promise<void>;
}
