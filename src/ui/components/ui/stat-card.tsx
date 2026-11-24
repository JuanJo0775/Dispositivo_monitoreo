import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, typography } from '@/ui/theme';

export type StatCardTone = 'primary' | 'accent' | 'wine' | 'warning' | 'neutral';

export interface StatCardProps {
  /** Qué se está contando o midiendo. */
  label: string;
  value: string;
  /** Unidad o aclaración corta, en tamaño menor. */
  unit?: string;
  /** Línea de contexto: «de 12 celdas», «última medición hoy». */
  hint?: string;
  tone?: StatCardTone;
}

const TONES: Record<StatCardTone, string> = {
  primary: colors.primary,
  accent: colors.accent,
  wine: colors.wine,
  warning: colors.warning,
  neutral: colors.textMuted,
};

/**
 * Número grande con su etiqueta.
 *
 * Sirve para el resumen de un lote: cuántas celdas tienen dato, cuántas no se
 * pueden concluir y cuántas quedan sin medir. No es una tabla: cada tarjeta se
 * lee sola.
 */
export function StatCard({ label, value, unit, hint, tone = 'primary' }: StatCardProps) {
  return (
    <View style={styles.card} accessible accessibilityLabel={`${label}: ${value}${unit ?? ''}`}>
      <View style={[styles.marker, { backgroundColor: TONES[tone] }]} />
      <Text style={styles.label}>{label}</Text>
      <View style={styles.valueRow}>
        <Text style={[styles.value, { color: TONES[tone] }]}>{value}</Text>
        {unit === undefined ? null : <Text style={styles.unit}>{unit}</Text>}
      </View>
      {hint === undefined ? null : <Text style={styles.hint}>{hint}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexGrow: 1,
    flexBasis: 150,
    minWidth: 140,
    gap: 2,
    padding: spacing.md,
    paddingLeft: spacing.md + 4,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  marker: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
  },
  label: {
    ...typography.caption,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    fontSize: 11,
    fontWeight: '700',
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  value: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '700',
  },
  unit: {
    ...typography.caption,
    color: colors.textMuted,
  },
  hint: {
    ...typography.caption,
    fontSize: 12,
    lineHeight: 16,
  },
});
