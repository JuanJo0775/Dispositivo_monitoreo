import type { RunningUpdate, UpdateCheckResult, UpdateService } from '@/ports/update-service';

export interface FakeUpdateService extends UpdateService {
  /** Resultado que devuelve `checkAndDownload`; se puede cambiar en la prueba. */
  nextCheck: UpdateCheckResult;
  /** Cuántas veces se pidió aplicar la actualización. */
  applied: number;
}

/** Servicio de actualizaciones de prueba, sin red ni reinicios. */
export function makeFakeUpdateService(
  running: Partial<RunningUpdate> = {},
  nextCheck: UpdateCheckResult = 'none',
): FakeUpdateService {
  const estado: RunningUpdate = {
    enabled: true,
    kind: 'downloaded',
    updateId: 'update-1',
    createdAt: '2026-12-01T10:00:00.000Z',
    ...running,
  };

  const fake: FakeUpdateService = {
    nextCheck,
    applied: 0,
    running: () => estado,
    async checkAndDownload() {
      return fake.nextCheck;
    },
    async apply() {
      fake.applied += 1;
    },
  };

  return fake;
}
