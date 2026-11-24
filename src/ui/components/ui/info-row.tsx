import { StyleSheet, Text, View } from 'react-native';

import { colors, spacing, typography } from '@/ui/theme';

/** Tono del valor: el color señala, pero el texto siempre está. */
export type InfoRowTone = 'default' | 'primary' | 'warning' | 'danger';

export interface InfoRowProps {
  label: string;
  value: string;
  /** El valor en negrita, para los datos que se leen de un vistazo. */
  emphasis?: boolean;
  tone?: InfoRowTone;
}

const TONES: Record<InfoRowTone, string> = {
  default: colors.text,
  primary: colors.primary,
  warning: colors.warning,
  danger: colors.danger,
};

/**
 * Una etiqueta y su valor, en una línea.
 *
 * Es la forma de mostrar los datos de un lote, una medición o una versión sin
 * inventar una tabla: la etiqueta a la izquierda en gris, el valor a la derecha
 * alineado, y el lector de pantalla lo anuncia como una sola frase.
 */
export function InfoRow({ label, value, emphasis = false, tone = 'default' }: InfoRowProps) {
  return (
    <View style={styles.row} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={styles.label}>{label}</Text>
      <Text style={[styles.value, emphasis && styles.emphasis, { color: TONES[tone] }]}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: 3,
  },
  label: {
    ...typography.caption,
    flexShrink: 1,
  },
  value: {
    ...typography.body,
    flexShrink: 1,
    textAlign: 'right',
  },
  emphasis: {
    fontWeight: '700',
  },
});
