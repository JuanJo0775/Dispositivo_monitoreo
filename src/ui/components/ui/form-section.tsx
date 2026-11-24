import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, spacing, typography } from '@/ui/theme';

export interface FormSectionProps {
  title: string;
  /** Marca la sección como opcional, sin una nota aparte. */
  optional?: boolean;
  children: ReactNode;
}

/**
 * Grupo de campos con su título.
 *
 * Los formularios largos (finca, lote, sesión) se leen mejor por bloques: acá
 * vive el título y la separación, no el campo.
 */
export function FormSection({ title, optional = false, children }: FormSectionProps) {
  return (
    <View style={styles.section}>
      <View style={styles.heading}>
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        {optional ? <Text style={styles.optional}>Opcional</Text> : null}
      </View>
      <View style={styles.fields}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.sm,
  },
  heading: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  title: {
    ...typography.label,
    color: colors.primary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    fontSize: 12,
  },
  optional: {
    ...typography.caption,
    fontSize: 12,
  },
  fields: {
    gap: spacing.sm,
  },
});
