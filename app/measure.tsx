import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { diagnoseMeasurement } from '@/application/diagnosis/diagnose-measurement';
import { ingestCapture } from '@/application/capture/ingest-capture';
import {
  resolveCaptureAssignment,
  type CaptureAssignment,
} from '@/application/capture/resolve-capture-assignment';
import type { RawCapture } from '@/domain/capture/types';
import type { DiagnosisResult } from '@/domain/diagnosis/types';
import type { Measurement } from '@/domain/measurement/types';
import { useStickStatus } from '@/ui/hooks/use-stick-status';
import { PrimaryButton } from '@/ui/components/primary-button';
import { classesToText } from '@/ui/components/diagnosis-card';
import { useApp } from '@/ui/providers/app-context';
import { formatDateTimeLocal, formatMeasure } from '@/shared/format';
import { colors } from '@/ui/theme';

export default function MeasureScreen() {
  const { gateway, uow, stores, thresholds } = useApp();
  const status = useStickStatus(gateway);
  const [lastMeasurement, setLastMeasurement] = useState<Measurement | null>(null);
  const [diagnosis, setDiagnosis] = useState<DiagnosisResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * Lote y sesión de la captura, resueltos ANTES de guardarla.
   *
   * La sesión se reutiliza para el diagnóstico: así el punto y su dictamen
   * llevan el mismo contexto, el que el bastón tenía al capturar.
   */
  const resolveAssignment = useCallback(
    async (capture: RawCapture): Promise<CaptureAssignment> =>
      resolveCaptureAssignment(
        {
          plotCode: capture.payload.plotCode,
          configId: capture.configId,
          fallbackPlotId: capture.plotId,
        },
        { farms: stores.farms, sessions: stores.sessions },
      ),
    [stores],
  );

  /** Diagnóstico de la medición recién guardada; sin sesión no hay diagnóstico. */
  const diagnoseCapture = useCallback(
    async (
      measurement: Measurement | null,
      assignment: CaptureAssignment,
    ): Promise<DiagnosisResult | null> => {
      if (measurement === null) {
        return null;
      }

      const session =
        assignment.sessionId === null ? null : await stores.sessions.get(assignment.sessionId);

      return diagnoseMeasurement(
        { measurement, session },
        {
          diagnoses: stores.diagnoses,
          measurements: stores.measurements,
          sessions: stores.sessions,
          farms: stores.farms,
          thresholds,
          clock: { now: () => new Date().toISOString() },
          newId: () => `${measurement.id}:diagnostico:${Date.now()}`,
        },
      );
    },
    [stores, thresholds],
  );

  useEffect(() => {
    const unsubscribeCapture = gateway.onCapture((capture) => {
      void (async () => {
        try {
          const assignment = await resolveAssignment(capture);

          const result = await ingestCapture(
            {
              capture,
              plotId: assignment.plotId,
              sessionId: assignment.sessionId,
              confirm: (sequence) => gateway.confirm(sequence),
            },
            {
              uow,
              clock: () => new Date().toISOString(),
              newId: () => `${capture.deviceId}:${capture.sequence}:medicion`,
            },
          );

          if (result.status === 'saved') {
            const measurement = await stores.measurements.get(result.measurementId);
            setLastMeasurement(measurement);

            try {
              setDiagnosis(await diagnoseCapture(measurement, assignment));
            } catch (diagnosisError) {
              setDiagnosis(null);
              setError(
                diagnosisError instanceof Error
                  ? diagnosisError.message
                  : 'No se pudo calcular el diagnóstico',
              );
            }
          }
        } catch (ingestError) {
          setError(
            ingestError instanceof Error ? ingestError.message : 'No se pudo guardar la captura',
          );
        }
      })();
    });

    return () => {
      unsubscribeCapture();
    };
  }, [diagnoseCapture, gateway, resolveAssignment, stores, uow]);

  async function handleCapture(): Promise<void> {
    setBusy(true);
    setError(null);
    try {
      await gateway.requestCapture();
    } catch (captureError) {
      setError(captureError instanceof Error ? captureError.message : 'No se pudo capturar');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.statusRow}>
        <Text style={styles.statusLabel}>Bastón:</Text>
        <Text style={styles.statusValue}>{status.connected ? 'conectado' : 'desconectado'}</Text>
      </View>

      <PrimaryButton
        label="Capturar ahora"
        disabled={busy || !status.connected}
        onPress={handleCapture}
      />

      {!status.connected ? (
        <Text style={styles.note}>Conecta el bastón en la pantalla Conectar para poder medir.</Text>
      ) : null}

      {error !== null ? <Text style={styles.error}>{error}</Text> : null}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Última captura guardada</Text>
        {lastMeasurement === null ? (
          <Text style={styles.empty}>Todavía no hay capturas en esta sesión.</Text>
        ) : (
          <>
            <Text style={styles.date}>{formatDateTimeLocal(lastMeasurement.capturedAtUtc)}</Text>
            <Text style={styles.value}>
              Humedad: {formatMeasure(lastMeasurement.payload.humidityPct, '% v/v')}
            </Text>
            <Text style={styles.value}>
              Temperatura: {formatMeasure(lastMeasurement.payload.temperatureC, '°C')}
            </Text>
            <Text style={styles.value}>pH: {formatMeasure(lastMeasurement.payload.ph, '')}</Text>
            <Text style={styles.value}>
              CE: {formatMeasure(lastMeasurement.payload.ecUsCm, 'µS/cm')}
            </Text>
            <Text style={styles.value}>
              {lastMeasurement.valid
                ? 'Dato válido para diagnóstico.'
                : `Revisar: ${lastMeasurement.invalidReasons.join(', ')}`}
            </Text>
          </>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Diagnóstico</Text>
        {lastMeasurement === null ? (
          <Text style={styles.empty}>Todavía no hay una medición que diagnosticar.</Text>
        ) : diagnosis === null ? (
          <Text style={styles.empty}>
            Esta medición todavía no tiene diagnóstico. Configurá una sesión de medición para que la
            app pueda interpretarla.
          </Text>
        ) : (
          <>
            <Text style={styles.diagnosisClass}>Clase: {classesToText(diagnosis.classes)}</Text>
            <Text style={styles.explanation}>{diagnosis.explanation}</Text>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    gap: 16,
  },
  statusRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  statusLabel: {
    fontSize: 16,
    color: colors.textMuted,
  },
  statusValue: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.primary,
  },
  note: {
    fontSize: 14,
    color: colors.textMuted,
  },
  error: {
    fontSize: 15,
    color: colors.danger,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 6,
  },
  cardTitle: {
    fontSize: 13,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    color: colors.textMuted,
  },
  empty: {
    fontSize: 15,
    color: colors.textMuted,
  },
  date: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.primary,
  },
  value: {
    fontSize: 16,
    color: colors.text,
  },
  diagnosisClass: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.primary,
  },
  explanation: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.text,
  },
});
