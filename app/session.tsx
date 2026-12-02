import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';

import { listFarms, listPlots } from '@/application/farm/list-farms';
import { startSession } from '@/application/session/start-session';
import type { Plot } from '@/domain/farm/types';
import type { SettingsStore } from '@/ports/stores/settings-store';
import { Field } from '@/ui/components/field';
import { PlotPicker } from '@/ui/components/plot-picker';
import { PrimaryButton } from '@/ui/components/primary-button';
import { Badge } from '@/ui/components/ui/badge';
import { Card } from '@/ui/components/ui/card';
import { FormSection } from '@/ui/components/ui/form-section';
import { Notice } from '@/ui/components/ui/notice';
import { useStickStatus } from '@/ui/hooks/use-stick-status';
import { useApp } from '@/ui/providers/app-context';
import { colors, spacing, typography } from '@/ui/theme';

/** Clave de ajustes donde vive el contador de sesiones. */
const CONTADOR_SESIONES = 'next_session_id';

/**
 * Identificador legible de sesión: `sesion-1`, `sesion-2`, …
 *
 * El contador vive en los ajustes para que el identificador no se repita
 * aunque la app se reinicie.
 */
async function nextSessionId(settings: SettingsStore): Promise<string> {
  const guardado = await settings.get(CONTADOR_SESIONES);
  const leido = guardado === null ? Number.NaN : Number.parseInt(guardado, 10);
  const siguiente = Number.isInteger(leido) && leido >= 1 ? leido : 1;

  await settings.set(CONTADOR_SESIONES, String(siguiente + 1));

  return `sesion-${siguiente}`;
}

export default function SessionScreen() {
  const { stores, thresholds, gateway } = useApp();
  const status = useStickStatus(gateway);
  const params = useLocalSearchParams<{ plotId?: string }>();

  const [plots, setPlots] = useState<readonly Plot[]>([]);
  const [farmNames, setFarmNames] = useState<Record<string, string>>({});
  const [selectedPlotId, setSelectedPlotId] = useState<string | null>(params.plotId ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async (): Promise<void> => {
    try {
      const [fincas, lotes] = await Promise.all([
        listFarms({ farms: stores.farms }),
        listPlots(null, { farms: stores.farms }),
      ]);

      const nombres: Record<string, string> = {};

      for (const farm of fincas) {
        for (const plot of lotes) {
          if (plot.farmId === farm.id) {
            nombres[plot.id] = farm.name;
          }
        }
      }

      setPlots(lotes);
      setFarmNames(nombres);
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'No se pudieron leer los lotes');
    }
  }, [stores]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const plot = plots.find((item) => item.id === selectedPlotId) ?? null;

  function etiquetaCultivo(clave: string | null): string | null {
    if (clave === null) {
      return null;
    }

    return thresholds.crops[clave]?.label ?? clave;
  }

  function etiquetaUnidad(clave: string | null): string | null {
    if (clave === null) {
      return null;
    }

    return thresholds.cartographicUnits[clave]?.label ?? clave;
  }

  async function handleSave(): Promise<void> {
    setError(null);
    setMessage(null);

    if (plot === null) {
      setError('Elige el lote que vas a medir.');
      return;
    }

    if (plot.cropPrimary === null) {
      setError('El lote no tiene cultivo principal: edítalo antes de iniciar la sesión.');
      return;
    }

    setBusy(true);

    try {
      const id = await nextSessionId(stores.settings);

      const session = await startSession(
        {
          plotId: plot.id,
          cropPrimary: plot.cropPrimary,
          cropSecondary: plot.cropSecondary,
          depthCm: plot.depthCm,
          cartographicUnit: plot.cartographicUnit,
          lastFertilizationDate: plot.lastFertilizationDate,
        },
        {
          farms: stores.farms,
          sessions: stores.sessions,
          settings: stores.settings,
          gateway,
          clock: { now: () => new Date().toISOString() },
          thresholds,
          newId: () => id,
        },
      );

      setMessage(
        `Sesión guardada con la configuración ${session.configId}. Ya puedes medir en ese lote.`,
      );
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'No se pudo iniciar la sesión');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Sesión de medición</Text>
      <Text style={styles.subtitle}>
        Elige el lote y revisa el contexto antes de escribir la configuración al bastón.
      </Text>

      <View style={styles.statusRow}>
        <Text style={styles.statusLabel}>Bastón</Text>
        <Badge
          label={status.connected ? 'conectado' : 'desconectado'}
          tone={status.connected ? 'success' : 'neutral'}
        />
      </View>

      <Card accent="primary">
        <FormSection title="Lote">
          <PlotPicker
            plots={plots}
            selectedPlotId={selectedPlotId}
            onSelect={(item) => setSelectedPlotId(item.id)}
            farmNames={farmNames}
            emptyMessage="Todavía no hay lotes registrados. Crea una finca y un lote primero."
          />
        </FormSection>
      </Card>

      <Card accent="accent">
        <FormSection title="Contexto de la sesión">
          {plot === null ? (
            <Text style={styles.empty}>Elige un lote para ver su contexto.</Text>
          ) : (
            <View style={styles.fields}>
              <Field label="Lote" value={plot.name} />
              <Field label="Cultivo principal" value={etiquetaCultivo(plot.cropPrimary)} />
              <Field label="Cultivo asociado" value={etiquetaCultivo(plot.cropSecondary)} />
              <Field label="Unidad cartográfica" value={etiquetaUnidad(plot.cartographicUnit)} />
              <Field
                label="Profundidad de muestreo"
                value={plot.depthCm === null ? null : `${plot.depthCm} cm`}
              />
              <Field label="Última fertilización" value={plot.lastFertilizationDate} />
              <Field label="Versión de umbrales" value={thresholds.version} />
            </View>
          )}
        </FormSection>
      </Card>

      {message !== null ? <Notice tone="success">{message}</Notice> : null}
      {error !== null ? <Notice tone="danger">{error}</Notice> : null}

      <View style={styles.actions}>
        <PrimaryButton
          label="Guardar sesión en el bastón"
          disabled={busy || plot === null}
          onPress={() => {
            void handleSave();
          }}
        />
      </View>

      <Notice tone="info">
        La configuración se escribe al bastón por Bluetooth, cifrada, y queda guardada en el
        teléfono antes de enviarse. Si el bastón de prueba está activo, la sesión y sus capturas se
        marcan como ensayo.
      </Notice>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  title: {
    ...typography.display,
    color: colors.primary,
  },
  subtitle: {
    ...typography.subtitle,
  },
  statusRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
  },
  statusLabel: {
    ...typography.body,
    color: colors.textMuted,
  },
  fields: {
    gap: spacing.md,
  },
  empty: {
    ...typography.body,
    color: colors.textMuted,
  },
  actions: {
    gap: spacing.md,
  },
});
