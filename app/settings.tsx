import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { useFocusEffect, useRouter } from 'expo-router';

import { getSettings } from '@/application/settings/get-settings';
import { setTrialMode } from '@/application/settings/set-trial-mode';
import { deleteUserData } from '@/application/privacy/delete-user-data';
import { FACTORY_CALIBRATION_VERSION, ENGINE_VERSION } from '@/shared/versions';
import { PrimaryButton } from '@/ui/components/primary-button';
import { Card } from '@/ui/components/ui/card';
import { ConfirmModal } from '@/ui/components/ui/confirm-modal';
import { InfoRow } from '@/ui/components/ui/info-row';
import { Notice } from '@/ui/components/ui/notice';
import { useApp } from '@/ui/providers/app-context';
import { colors, spacing, typography } from '@/ui/theme';

/** Versión de la app que declara `app.json`. */
const APP_VERSION = Constants.expoConfig?.version ?? 'sin dato';

/** Texto del origen de la versión que está corriendo. */
function origenDelBundle(kind: 'embedded' | 'downloaded' | 'development'): string {
  if (kind === 'embedded') {
    return 'Incluida en la instalación';
  }

  if (kind === 'downloaded') {
    return 'Descargada en el teléfono';
  }

  return 'Desarrollo: sin actualizaciones';
}

/**
 * Ajustes mínimos.
 *
 * Solo presenta lo que hay y llama a los casos de uso: no borra datos ni decide reglas.
 */
export default function SettingsScreen() {
  const { stores, thresholds, mapFiles, updates } = useApp();
  const router = useRouter();

  const [trialMode, setTrialModeValue] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [running] = useState(() => updates.running());
  const [checking, setChecking] = useState(false);
  const [updateMessage, setUpdateMessage] = useState<string | null>(null);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [readyToApply, setReadyToApply] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;

      async function load(): Promise<void> {
        try {
          const settings = await getSettings({ settings: stores.settings });

          if (!cancelled) {
            setTrialModeValue(settings.trialMode);
          }
        } catch (loadError) {
          if (!cancelled) {
            setError(
              loadError instanceof Error ? loadError.message : 'No se pudieron leer los ajustes',
            );
          }
        }
      }

      void load();

      return () => {
        cancelled = true;
      };
    }, [stores]),
  );

  async function handleTrialMode(enabled: boolean): Promise<void> {
    setError(null);
    setMessage(null);

    try {
      await setTrialMode(enabled, { settings: stores.settings });
      setTrialModeValue(enabled);
      setMessage(
        enabled
          ? 'Modo ensayo activado: las capturas quedan marcadas como ensayo.'
          : 'Modo ensayo desactivado.',
      );
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'No se pudo guardar el ajuste');
    }
  }

  async function handleDeleteAll(): Promise<void> {
    setError(null);
    setMessage(null);
    setDeleting(true);

    try {
      const result = await deleteUserData({
        userData: stores.userData,
        mapPackages: stores.mapPackages,
        files: mapFiles,
      });

      const partes = [
        `${result.erased.measurements} ${result.erased.measurements === 1 ? 'medición' : 'mediciones'}`,
        `${result.erased.plots} ${result.erased.plots === 1 ? 'lote' : 'lotes'}`,
        `${result.erased.farms} ${result.erased.farms === 1 ? 'finca' : 'fincas'}`,
      ];
      let texto = `Se borraron ${partes.join(', ')}.`;

      if (result.erased.mapPackages > 0) {
        texto += ` También se borraron ${result.erased.mapPackages} ${
          result.erased.mapPackages === 1
            ? 'paquete de mapa importado'
            : 'paquetes de mapa importados'
        }.`;
      }

      if (result.failedFiles > 0) {
        texto +=
          ' Algunos archivos de mapa no se pudieron borrar del almacenamiento; el resto de sus datos sí se borró.';
      }

      setTrialModeValue(false);
      setConfirmingDelete(false);
      setMessage(texto);
    } catch (deleteError) {
      setError(
        deleteError instanceof Error ? deleteError.message : 'No se pudieron borrar los datos',
      );
    } finally {
      setDeleting(false);
    }
  }

  async function handleCheckUpdate(): Promise<void> {
    setChecking(true);
    setUpdateError(null);
    setUpdateMessage(null);

    try {
      const resultado = await updates.checkAndDownload();

      if (resultado === 'none') {
        setUpdateMessage('Ya tenés la última versión publicada.');
      } else {
        setReadyToApply(true);
        setUpdateMessage('Actualización descargada. Se aplica al reiniciar la app.');
      }
    } catch {
      setUpdateError(
        'No se pudo buscar la actualización. Revisá la conexión a internet e intentá de nuevo.',
      );
    } finally {
      setChecking(false);
    }
  }

  async function handleApplyUpdate(): Promise<void> {
    setUpdateError(null);

    try {
      await updates.apply();
    } catch {
      setUpdateError(
        'No se pudo reiniciar la app. Cerrala y volvé a abrirla para aplicar el cambio.',
      );
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Card accent="primary">
        <Text style={styles.cardTitle}>Versiones activas</Text>

        <InfoRow label="Umbrales" value={thresholds.version} emphasis />
        <InfoRow label="Calibración" value={FACTORY_CALIBRATION_VERSION} emphasis />
        <InfoRow label="Motor de diagnóstico" value={ENGINE_VERSION} emphasis />
      </Card>

      <Card accent="accent">
        <Text style={styles.cardTitle}>Actualizaciones</Text>

        <InfoRow label="Versión de la app" value={APP_VERSION} emphasis />
        <InfoRow label="Origen" value={origenDelBundle(running.kind)} />
        {running.updateId === null ? null : (
          <InfoRow label="Identificador" value={running.updateId.slice(0, 8)} />
        )}

        <Text style={styles.hint}>
          La app busca mejoras al abrirse y las aplica la próxima vez que la abrís. Nunca descarga
          datos suyos ni necesita internet para funcionar: sin conexión, todo sigue igual.
        </Text>

        <PrimaryButton
          label="Buscar actualización"
          variant="secondary"
          disabled={checking || !running.enabled}
          onPress={() => {
            void handleCheckUpdate();
          }}
        />

        {readyToApply ? (
          <PrimaryButton
            label="Aplicar y reiniciar"
            onPress={() => {
              void handleApplyUpdate();
            }}
          />
        ) : null}

        {updateMessage !== null ? <Notice tone="success">{updateMessage}</Notice> : null}
        {updateError !== null ? <Notice tone="danger">{updateError}</Notice> : null}
      </Card>

      <Card accent="wine">
        <Text style={styles.cardTitle}>Modo ensayo</Text>

        <View style={styles.switchRow}>
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: trialMode }}
            accessibilityLabel="Modo ensayo"
            onPress={() => {
              void handleTrialMode(!trialMode);
            }}
            style={styles.switchLabel}
          >
            <Text style={styles.label}>Modo ensayo</Text>
            <Text style={styles.hint}>
              En modo ensayo las capturas no son productivas: sirven para probar el equipo.
            </Text>
          </Pressable>

          <Switch
            value={trialMode}
            onValueChange={(value) => {
              void handleTrialMode(value);
            }}
            trackColor={{ false: colors.borderStrong, true: colors.primary }}
            thumbColor={colors.surface}
          />
        </View>
      </Card>

      <Card accent="terracotta">
        <Text style={styles.cardTitle}>Sus datos</Text>

        <Text style={styles.hint}>
          Fincas, lotes, mediciones y diagnósticos viven solo en este teléfono. Puede borrarlos aquí
          cuando quiera.
        </Text>
        <PrimaryButton
          label="Borrar todos mis datos"
          variant="secondary"
          onPress={() => {
            setMessage(null);
            setError(null);
            setConfirmingDelete(true);
          }}
        />
      </Card>

      <ConfirmModal
        visible={confirmingDelete}
        title="¿Borrar todos sus datos?"
        message="Se borran las fincas, los lotes, las capturas, las mediciones, los diagnósticos, las sesiones y los paquetes de mapa importados. No se puede deshacer. Se conservan los umbrales científicos y el mapa incluido en la app."
        confirmLabel="Sí, borrar todo"
        loading={deleting}
        onCancel={() => setConfirmingDelete(false)}
        onConfirm={() => {
          void handleDeleteAll();
        }}
      />

      {message !== null ? <Notice tone="success">{message}</Notice> : null}
      {error !== null ? <Notice tone="danger">{error}</Notice> : null}

      <PrimaryButton
        label="Ver aviso de privacidad"
        variant="secondary"
        onPress={() => {
          router.push('/privacy');
        }}
      />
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
  cardTitle: {
    ...typography.caption,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    fontSize: 12,
    fontWeight: '700',
  },
  label: {
    ...typography.body,
    color: colors.textMuted,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 48,
  },
  switchLabel: {
    flex: 1,
    minHeight: 48,
    justifyContent: 'center',
    gap: 2,
  },
  hint: {
    ...typography.caption,
    lineHeight: 20,
  },
});
