import {
  DEMO_DEVICE_ID,
  DEMO_FARM_ID,
  DEMO_FARM_NAME,
  DEMO_PLOT_ID,
  DEMO_PLOT_NAME,
  DEMO_SESSION_ID,
  seedDemo,
  type SeedDemoDeps,
} from '@/application/demo/seed-demo';
import { parseThresholdSet } from '@/domain/diagnosis/threshold-set';

import rawSet from '../../../assets/thresholds/2026.11-v1.json';
import {
  makeInMemoryDiagnosisStore,
  makeInMemorySettingsStore,
} from '../../helpers/in-memory-diagnosis-stores';
import { makeInMemoryFarmStore } from '../../helpers/in-memory-farm-store';
import { makeInMemorySessionStore } from '../../helpers/in-memory-session-store';
import { makeInMemoryStores } from '../../helpers/in-memory-stores';

const thresholds = parseThresholdSet(rawSet);
const clock = { now: () => '2026-11-21T13:00:00Z' };

function makeDeps(nextConfigId = '1'): {
  deps: SeedDemoDeps;
  farms: ReturnType<typeof makeInMemoryFarmStore>;
  sessions: ReturnType<typeof makeInMemorySessionStore>;
  settings: ReturnType<typeof makeInMemorySettingsStore>;
  stores: ReturnType<typeof makeInMemoryStores>;
  diagnoses: ReturnType<typeof makeInMemoryDiagnosisStore>;
} {
  const stores = makeInMemoryStores();
  const farms = makeInMemoryFarmStore();
  const sessions = makeInMemorySessionStore();
  const settings = makeInMemorySettingsStore({ next_config_id: nextConfigId });
  const diagnoses = makeInMemoryDiagnosisStore();

  return {
    deps: {
      uow: stores.uow,
      farms: farms.farms,
      sessions: sessions.sessions,
      settings: settings.settings,
      measurements: stores.measurements,
      diagnoses: diagnoses.diagnoses,
      thresholds,
      clock: clock.now,
    },
    farms,
    sessions,
    settings,
    stores,
    diagnoses,
  };
}

describe('seedDemo', () => {
  it('crea la finca, el lote y las capturas del ensayo', async () => {
    const { deps, farms, stores, sessions } = makeDeps();

    const resultado = await seedDemo(deps);

    expect(resultado.status).toBe('created');
    expect(resultado.plotId).toBe(DEMO_PLOT_ID);
    expect(resultado.measurements).toBe(12);
    expect(resultado.diagnosed).toBe(12);

    expect(farms.farmRows).toHaveLength(1);
    expect(farms.farmRows[0]?.name).toBe(DEMO_FARM_NAME);
    expect(farms.plotRows).toHaveLength(1);
    expect(farms.plotRows[0]?.name).toBe(DEMO_PLOT_NAME);
    expect(farms.plotRows[0]?.cropPrimary).toBe('cafe');
    expect(farms.plotRows[0]?.cartographicUnit).toBe('chinchina');
    expect(sessions.sessionRows).toHaveLength(1);
    expect(sessions.sessionRows[0]?.thresholdsVersion).toBe(thresholds.version);

    const mediciones = await stores.measurements.list({ plotId: DEMO_PLOT_ID });
    expect(mediciones).toHaveLength(12);
  });

  it('marca todas las capturas como simuladas y las deja fuera del dictamen', async () => {
    const { deps, stores } = makeDeps();

    await seedDemo(deps);

    const capturas = await stores.captures.listAll();

    expect(capturas).toHaveLength(12);
    expect(capturas.every((captura) => captura.flags.simulated)).toBe(true);
    expect(capturas.every((captura) => captura.deviceId === DEMO_DEVICE_ID)).toBe(true);

    const mediciones = await stores.measurements.list({ plotId: DEMO_PLOT_ID });

    expect(mediciones.every((medicion) => !medicion.valid)).toBe(true);
    expect(mediciones.every((m) => m.invalidReasons.includes('simulated_data'))).toBe(true);
  });

  it('deja diagnósticos con clases y el aviso de dato simulado', async () => {
    const { deps, stores, diagnoses } = makeDeps();

    await seedDemo(deps);

    const mediciones = await stores.measurements.list({ plotId: DEMO_PLOT_ID });
    const conClases: number[] = [];

    for (const medicion of mediciones) {
      const filas = await diagnoses.diagnoses.listByMeasurement(medicion.id);
      expect(filas).toHaveLength(1);

      const resultado = filas[0]?.result;

      expect(resultado?.alerts.some((alerta) => alerta.code === 'dato_simulado')).toBe(true);

      if (resultado !== null && resultado !== undefined && resultado.classes.length > 0) {
        conClases.push(resultado.classes.length);
      }
    }

    // El ensayo tiene que mostrar el motor funcionando, no un bloqueo general.
    expect(conClases.length).toBeGreaterThanOrEqual(10);
  });

  it('ubica los puntos alrededor de Chinchiná, no en el centro del mundo', async () => {
    const { deps, stores } = makeDeps();

    await seedDemo(deps);

    const mediciones = await stores.measurements.list({ plotId: DEMO_PLOT_ID });

    for (const medicion of mediciones) {
      expect(medicion.payload.latitude).toBeCloseTo(4.5339, 2);
      expect(medicion.payload.longitude).toBeCloseTo(-75.6811, 2);
      expect(medicion.positionValid).toBe(true);
    }
  });

  it('reserva un config_id libre y no choca con una sesión real', async () => {
    const { deps, sessions, settings, stores } = makeDeps('4');

    await seedDemo(deps);

    const demo = await sessions.sessions.get(DEMO_SESSION_ID);

    expect(demo?.configId).toBe(4);
    expect(settings.settingRows.next_config_id).toBe('5');

    const capturas = await stores.captures.listAll();

    expect(capturas.every((captura) => captura.configId === 4)).toBe(true);
  });

  it('se puede preparar dos veces sin duplicar nada', async () => {
    const { deps, farms, stores, sessions, diagnoses } = makeDeps();

    await seedDemo(deps);
    const segunda = await seedDemo(deps);

    expect(segunda.status).toBe('already_seeded');
    expect(segunda.measurements).toBe(12);
    expect(segunda.diagnosed).toBe(0);

    expect(farms.farmRows).toHaveLength(1);
    expect(farms.farmRows[0]?.id).toBe(DEMO_FARM_ID);
    expect(farms.plotRows).toHaveLength(1);
    expect(sessions.sessionRows).toHaveLength(1);
    expect(await stores.captures.listAll()).toHaveLength(12);

    const mediciones = await stores.measurements.list({ plotId: DEMO_PLOT_ID });
    const filas = await Promise.all(
      mediciones.map((medicion) => diagnoses.diagnoses.listByMeasurement(medicion.id)),
    );

    expect(filas.every((lista) => lista.length === 1)).toBe(true);
  });
});
