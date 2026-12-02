import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import type { Measurement } from '@/domain/measurement/types';
import { formatDateTimeLocal, formatMeasure } from '@/shared/format';
import { Badge } from '@/ui/components/ui/badge';
import { colors, radius, spacing, typography } from '@/ui/theme';

export interface HistoryListProps {
  measurements: readonly Measurement[];
  onSelect: (measurement: Measurement) => void;
  emptyMessage?: string;
  /** Identificadores de las mediciones marcadas como ensayo. */
  trialMeasurementIds?: readonly string[];
  /** Nombre del lote de cada medición, con el id del lote como clave. */
  plotNames?: Readonly<Record<string, string>>;
  /**
   * Si viene, las mediciones sin lote muestran el botón «Asignar lote».
   * La lista no asigna nada: avisa y la pantalla decide.
   */
  onAssignPlot?: (measurement: Measurement) => void;
}

function textoDelLote(
  measurement: Measurement,
  plotNames: Readonly<Record<string, string>>,
): string {
  if (measurement.plotId === null) {
    return 'Sin lote asignado';
  }

  return `Lote: ${plotNames[measurement.plotId] ?? 'no disponible'}`;
}

function MeasurementRow({
  measurement,
  onSelect,
  onAssign,
  trial,
  plotNames,
}: {
  measurement: Measurement;
  onSelect: (measurement: Measurement) => void;
  onAssign?: (measurement: Measurement) => void;
  trial: boolean;
  plotNames: Readonly<Record<string, string>>;
}) {
  const status = measurement.valid ? 'válida' : 'revisar';
  const fecha = formatDateTimeLocal(measurement.capturedAtUtc);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Medición del ${fecha}, ${status}`}
      onPress={() => onSelect(measurement)}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <View style={styles.rowHeader}>
        <Text style={styles.date}>{fecha}</Text>
        <View style={styles.badges}>
          {trial ? <Badge label="ensayo" tone="wine" /> : null}
          <Badge label={status} tone={measurement.valid ? 'success' : 'warning'} />
        </View>
      </View>

      <View style={styles.values}>
        <View style={styles.valueBlock}>
          <Text style={styles.label}>Humedad</Text>
          <Text style={styles.value}>
            {formatMeasure(measurement.payload.humidityPct, '% v/v')}
          </Text>
        </View>
        <View style={styles.valueBlock}>
          <Text style={styles.label}>pH</Text>
          <Text style={styles.value}>{formatMeasure(measurement.payload.ph, '')}</Text>
        </View>
        <View style={styles.valueBlock}>
          <Text style={styles.label}>CE</Text>
          <Text style={styles.value}>{formatMeasure(measurement.payload.ecUsCm, 'µS/cm')}</Text>
        </View>
      </View>

      <View style={styles.plotRow}>
        <Text style={styles.plot}>{textoDelLote(measurement, plotNames)}</Text>
        {measurement.plotId === null && onAssign !== undefined ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Asignar lote a la medición del ${fecha}`}
            onPress={() => onAssign(measurement)}
            style={({ pressed }) => [styles.assign, pressed && styles.assignPressed]}
          >
            <Text style={styles.assignText}>Asignar lote</Text>
          </Pressable>
        ) : null}
      </View>
    </Pressable>
  );
}

/** Lista de mediciones del historial. No consulta datos: recibe y muestra. */
export function HistoryList({
  measurements,
  onSelect,
  emptyMessage = 'Todavía no hay mediciones guardadas.',
  trialMeasurementIds = [],
  plotNames = {},
  onAssignPlot,
}: HistoryListProps) {
  return (
    <FlatList
      data={measurements}
      keyExtractor={(measurement) => measurement.id}
      contentContainerStyle={measurements.length === 0 ? styles.emptyContainer : styles.list}
      renderItem={({ item }) => (
        <MeasurementRow
          measurement={item}
          onSelect={onSelect}
          onAssign={onAssignPlot}
          trial={trialMeasurementIds.includes(item.id)}
          plotNames={plotNames}
        />
      )}
      ListEmptyComponent={<Text style={styles.empty}>{emptyMessage}</Text>}
    />
  );
}

const styles = StyleSheet.create({
  list: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  emptyContainer: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  empty: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
  },
  row: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowPressed: {
    backgroundColor: colors.primarySoft,
  },
  rowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  badges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  date: {
    ...typography.label,
    color: colors.primary,
  },
  values: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.lg,
  },
  valueBlock: {
    minWidth: 84,
  },
  label: {
    ...typography.caption,
    fontSize: 12,
  },
  value: {
    fontSize: 17,
    lineHeight: 23,
    color: colors.text,
  },
  plotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.primarySoft,
    paddingTop: spacing.sm,
  },
  plot: {
    flexShrink: 1,
    ...typography.caption,
    fontSize: 14,
  },
  assign: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  assignPressed: {
    backgroundColor: colors.primarySoft,
  },
  assignText: {
    ...typography.label,
    fontSize: 14,
    color: colors.primary,
  },
});
