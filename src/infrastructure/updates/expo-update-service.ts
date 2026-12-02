import * as Updates from 'expo-updates';

import type { RunningUpdate, UpdateCheckResult, UpdateService } from '@/ports/update-service';

/**
 * Actualizaciones sobre `expo-updates`.
 *
 * La app publica al canal `preview` desde `main` y el teléfono aplica lo que
 * baja. Todo está envuelto en `try`: en desarrollo, en el simulador o en una
 * instalación sin el módulo nativo, las actualizaciones simplemente no están
 * disponibles y la app tiene que seguir funcionando igual.
 */
export const expoUpdateService: UpdateService = {
  running(): RunningUpdate {
    try {
      if (!Updates.isEnabled) {
        return { enabled: false, kind: 'development', updateId: null, createdAt: null };
      }

      return {
        enabled: true,
        kind: Updates.isEmbeddedLaunch ? 'embedded' : 'downloaded',
        updateId: Updates.updateId ?? null,
        createdAt: Updates.createdAt?.toISOString() ?? null,
      };
    } catch {
      return { enabled: false, kind: 'development', updateId: null, createdAt: null };
    }
  },

  async checkAndDownload(): Promise<UpdateCheckResult> {
    const resultado = await Updates.checkForUpdateAsync();

    if (!resultado.isAvailable) {
      return 'none';
    }

    await Updates.fetchUpdateAsync();

    return 'downloaded';
  },

  async apply(): Promise<void> {
    await Updates.reloadAsync();
  },
};
