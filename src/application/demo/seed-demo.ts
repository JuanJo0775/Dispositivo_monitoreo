import { ingestCapture } from '@/application/capture/ingest-capture';
import { diagnoseMeasurement } from '@/application/diagnosis/diagnose-measurement';
import { saveFarm } from '@/application/farm/save-farm';
import { savePlot } from '@/application/farm/save-plot';
import { reserveConfigId } from '@/application/session/start-session';
import type { CapturePayload, RawCapture } from '@/domain/capture/types';
import type { ThresholdSet } from '@/domain/diagnosis/threshold-set';
import type { DiagnosisStore } from '@/ports/stores/diagnosis-store';
import type { FarmStore } from '@/ports/stores/farm-store';
import type { MeasurementStore } from '@/ports/stores/measurement-store';
import type { Session, SessionStore } from '@/ports/stores/session-store';
import type { SettingsStore } from '@/ports/stores/settings-store';
import type { UnitOfWork } from '@/ports/stores/unit-of-work';

/**
 * Siembra la demostración con el bastón de prueba.
 *
 * Crea una finca, un lote, su sesión y una docena de capturas alrededor de
 * Chinchiná, para que la app tenga algo que mostrar sin depender de que el
 * bastón real esté conectado.
 *
 * Reglas que se respetan a propósito:
 *
 * - **Todo va marcado como simulado.** Las capturas viajan con la bandera de
 *   ensayo del contrato, así que ninguna entra al dictamen de las celdas ni
 *   puede confundirse con un dato de campo. La app lo muestra como tal.
 * - **No se inventa nada fuera de la app.** Todo pasa por los mismos casos de
 *   uso que usa la captura real: guardar finca, guardar lote, ingerir captura.
 * - **Es idempotente.** Los identificadores son fijos y las capturas tienen
 *   secuencias fijas, así que preparar la demostración dos veces no duplica
 *   nada; solo completa lo que falte.
 */

/** Identificador fijo de la finca de demostración. */
export const DEMO_FARM_ID = 'demo:finca';

/** Identificador fijo del lote de demostración. */
export const DEMO_PLOT_ID = 'demo:lote';

/** Identificador fijo de la sesión de demostración. */
export const DEMO_SESSION_ID = 'demo:sesion';

/** Identificador del bastón de prueba que firma las capturas. */
export const DEMO_DEVICE_ID = 'demo-baston';

/** Nombre de la finca de demostración. */
export const DEMO_FARM_NAME = 'Finca de demostración';

/** Nombre del lote de demostración. */
export const DEMO_PLOT_NAME = 'Lote de demostración';

/** Centro aproximado del lote, en Chinchiná (Caldas). */
const DEMO_LATITUDE = 4.5339;
const DEMO_LONGITUDE = -75.6811;

/** Metros por grado de latitud, para ubicar los puntos del ensayo. */
const METROS_POR_GRADO = 111_320;

/**
 * Desplazamiento de cada punto respecto del centro del lote, en metros.
 *
 * Tres filas por cuatro columnas separadas unos 50 m: el área queda alrededor
 * de 1,8 ha y la malla de 0,4 ha muestra varias celdas, que es lo que se quiere
 * ver en la demostración.
 */
const DESPLAZAMIENTOS: readonly (readonly [number, number])[] = [
  [-60, -75],
  [-60, -25],
  [-60, 25],
  [-60, 75],
  [0, -75],
  [0, -25],
  [0, 25],
  [0, 75],
  [60, -75],
  [60, -25],
  [60, 25],
  [60, 75],
];

/**
 * Lecturas de cada punto.
 *
 * Están elegidas para que el motor produzca clases distintas y no un bloqueo:
 * humedad por debajo, dentro y por encima de la banda sin estrés del café en
 * Chinchiná (40,2 a 48,3 % v/v), pH repartido alrededor del óptimo (5,0 a 5,5)
 * y nutrientes en el rango medio. No son datos de campo: son un ensayo.
 */
const LECTURAS: readonly {
  readonly humidityPct: number;
  readonly ph: number;
  readonly ecUsCm: number;
  readonly temperatureC: number;
  readonly nMgKg: number;
  readonly pMgKg: number;
  readonly kMgKg: number;
}[] = [
  { humidityPct: 44, ph: 5.2, ecUsCm: 110, temperatureC: 20.5, nMgKg: 14, pMgKg: 18, kMgKg: 85 },
  { humidityPct: 42, ph: 5.4, ecUsCm: 130, temperatureC: 21, nMgKg: 18, pMgKg: 22, kMgKg: 100 },
  { humidityPct: 45, ph: 5.1, ecUsCm: 95, temperatureC: 20, nMgKg: 11, pMgKg: 15, kMgKg: 70 },
  { humidityPct: 41, ph: 5.7, ecUsCm: 160, temperatureC: 22, nMgKg: 22, pMgKg: 26, kMgKg: 120 },
  { humidityPct: 38, ph: 5.3, ecUsCm: 120, temperatureC: 21.5, nMgKg: 16, pMgKg: 20, kMgKg: 90 },
  { humidityPct: 35, ph: 5.5, ecUsCm: 140, temperatureC: 22.5, nMgKg: 19, pMgKg: 23, kMgKg: 105 },
  { humidityPct: 47, ph: 5.9, ecUsCm: 105, temperatureC: 19.5, nMgKg: 12, pMgKg: 16, kMgKg: 75 },
  { humidityPct: 39, ph: 5.2, ecUsCm: 150, temperatureC: 21, nMgKg: 24, pMgKg: 28, kMgKg: 130 },
  { humidityPct: 30, ph: 5.6, ecUsCm: 125, temperatureC: 22, nMgKg: 15, pMgKg: 19, kMgKg: 88 },
  { humidityPct: 26, ph: 5.0, ecUsCm: 100, temperatureC: 23, nMgKg: 10, pMgKg: 14, kMgKg: 68 },
  { humidityPct: 33, ph: 5.4, ecUsCm: 135, temperatureC: 21, nMgKg: 17, pMgKg: 21, kMgKg: 98 },
  { humidityPct: 36, ph: 5.8, ecUsCm: 145, temperatureC: 20.5, nMgKg: 21, pMgKg: 25, kMgKg: 115 },
];

/** Cómo quedó la demostración después de prepararla. */
export interface SeedDemoResult {
  /** `created` la primera vez; `already_seeded` si no faltaba nada. */
  readonly status: 'created' | 'already_seeded';
  /** Lote al que llevan las mediciones sembradas. */
  readonly plotId: string;
  /** Mediciones del lote al terminar; incluye las que ya estaban. */
  readonly measurements: number;
  /** Diagnósticos escritos en esta pasada. */
  readonly diagnosed: number;
}

/** Dependencias del sembrador: los mismos almacenes que usa la app. */
export interface SeedDemoDeps {
  readonly uow: UnitOfWork;
  readonly farms: FarmStore;
  readonly sessions: SessionStore;
  readonly settings: SettingsStore;
  readonly measurements: MeasurementStore;
  readonly diagnoses: DiagnosisStore;
  readonly thresholds: ThresholdSet;
  readonly clock: () => string;
}

/**
 * Prepara la demostración y devuelve qué quedó.
 *
 * Si ya existe, no vuelve a crear la finca ni el lote: completa las capturas
 * que falten y los diagnósticos que no estén. Un fallo a mitad de camino deja
 * lo anterior guardado y la próxima pasada lo completa.
 */
export async function seedDemo(deps: SeedDemoDeps): Promise<SeedDemoResult> {
  const existingFarm = await deps.farms.getFarm(DEMO_FARM_ID);
  const existingPlot = await deps.farms.getPlot(DEMO_PLOT_ID);

  if (existingFarm === null) {
    // Sin `id`: el caso de uso crea y toma el identificador de `newId`, que acá
    // es fijo para que la demostración se pueda volver a preparar sin duplicar.
    await saveFarm(
      { name: DEMO_FARM_NAME },
      { farms: deps.farms, clock: { now: deps.clock }, newId: () => DEMO_FARM_ID },
    );
  }

  if (existingPlot === null) {
    await savePlot(
      {
        farmId: DEMO_FARM_ID,
        name: DEMO_PLOT_NAME,
        cropPrimary: 'cafe',
        depthCm: 20,
        cartographicUnit: 'chinchina',
        altitudeM: 1550,
        plantingDensityHa: 4500,
      },
      { farms: deps.farms, clock: { now: deps.clock }, newId: () => DEMO_PLOT_ID },
    );
  }

  const session = await ensureSession(deps);

  const now = Date.parse(deps.clock());

  for (const [index, lectura] of LECTURAS.entries()) {
    // Las capturas quedan repartidas en los últimos 48 minutos, de la más
    // vieja a la más nueva, para que el historial se vea como una salida.
    const momentoSegundos = 60 * 4 * (LECTURAS.length - index);
    const capturedAtUtc = new Date(now - momentoSegundos * 1000).toISOString();

    await ingestCapture(
      {
        capture: buildCapture(index + 1, lectura, capturedAtUtc, session.configId),
        plotId: DEMO_PLOT_ID,
        sessionId: session.id,
      },
      {
        uow: deps.uow,
        clock: deps.clock,
        newId: () => `${DEMO_DEVICE_ID}:${index + 1}:medicion`,
      },
    );
  }

  const mediciones = await deps.measurements.list({ plotId: DEMO_PLOT_ID });
  let diagnosed = 0;

  for (const measurement of mediciones) {
    const anteriores = await deps.diagnoses.listByMeasurement(measurement.id);

    if (anteriores.length > 0) {
      continue;
    }

    const resultado = await diagnoseMeasurement(
      { measurement, session },
      {
        diagnoses: deps.diagnoses,
        measurements: deps.measurements,
        sessions: deps.sessions,
        farms: deps.farms,
        thresholds: deps.thresholds,
        clock: { now: deps.clock },
        newId: () => `${measurement.id}:diagnostico:demo`,
      },
    );

    if (resultado !== null) {
      diagnosed += 1;
    }
  }

  return {
    status: existingFarm !== null && existingPlot !== null ? 'already_seeded' : 'created',
    plotId: DEMO_PLOT_ID,
    measurements: mediciones.length,
    diagnosed,
  };
}

/**
 * Crea la sesión de la demostración si no existe.
 *
 * No se usa `startSession` porque ese caso de uso escribe la configuración al
 * bastón y acá no hay bastón conectado. Sí se reserva el `config_id` con el
 * mismo contador que la app: la columna es única y usar uno fijo podría chocar
 * con una sesión real, o peor, hacer que una captura real se lea con la
 * configuración de la demostración.
 */
async function ensureSession(deps: SeedDemoDeps): Promise<Session> {
  const existente = await deps.sessions.get(DEMO_SESSION_ID);

  if (existente !== null) {
    return existente;
  }

  const now = deps.clock();
  const configId = await reserveConfigId(deps.settings);

  const session: Session = {
    id: DEMO_SESSION_ID,
    plotId: DEMO_PLOT_ID,
    configId,
    cropPrimary: 'cafe',
    cropSecondary: null,
    depthCm: 20,
    cartographicUnit: 'chinchina',
    lastFertilizationDate: null,
    thresholdsVersion: deps.thresholds.version,
    firmwareVersion: '0.1.0',
    sentAt: now,
    acceptedAt: now,
    status: 'accepted',
  };

  await deps.sessions.insert(session);

  return session;
}

/** Arma la captura cruda de un punto del ensayo. */
function buildCapture(
  sequence: number,
  lectura: (typeof LECTURAS)[number],
  capturedAtUtc: string,
  configId: number,
): RawCapture {
  const [norteSur, esteOeste] = DESPLAZAMIENTOS[sequence - 1] ?? [0, 0];

  // Un grado de longitud mide menos a medida que uno se aleja del ecuador:
  // sin esta corrección, la malla saldría deformada de este a oeste.
  const metrosPorGradoLongitud = METROS_POR_GRADO * Math.cos((DEMO_LATITUDE * Math.PI) / 180);

  const payload: CapturePayload = {
    latitude: DEMO_LATITUDE + norteSur / METROS_POR_GRADO,
    longitude: DEMO_LONGITUDE + esteOeste / metrosPorGradoLongitud,
    altitudeM: 1550,
    speedKmh: 0.4,
    satellites: 9,
    hdop: 0.9,
    fixAgeS: 1,
    depthCm: 20,
    cropCode: 'cafe',
    plotCode: DEMO_PLOT_ID,
    lastFertilizationDate: null,
    humidityPct: lectura.humidityPct,
    temperatureC: lectura.temperatureC,
    ph: lectura.ph,
    ecUsCm: lectura.ecUsCm,
    nMgKg: lectura.nMgKg,
    pMgKg: lectura.pMgKg,
    kMgKg: lectura.kMgKg,
    batteryPct: 84,
    firmwareVersion: '0.1.0',
  };

  return {
    deviceId: DEMO_DEVICE_ID,
    sequence,
    payload,
    capturedAtUtc,
    receivedAtUtc: capturedAtUtc,
    origin: 'stick',
    flags: {
      positionValid: true,
      recentFix: true,
      probeOk: true,
      ecOverThreshold: false,
      timeValid: true,
      // La marca que impide que el ensayo se confunda con un dato de campo.
      simulated: true,
    },
    configId,
    plotId: DEMO_PLOT_ID,
  };
}
