import { StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from '@/ui/components/primary-button';
import { colors, spacing, typography } from '@/ui/theme';

export interface EmptyStateProps {
  /** Título corto: qué falta, no un «ups». */
  title?: string;
  /** Qué hacer al respecto, en una o dos frases. */
  message?: string;
  /** Acción que resuelve el vacío; sin ella el bloque es solo texto. */
  actionLabel?: string;
  onAction?: () => void;
}

/**
 * Bloque para cuando no hay nada que mostrar.
 *
 * Explica qué falta y, si existe, ofrece el botón que lo resuelve. Nunca deja
 * una pantalla en blanco sin decir por qué.
 */
export function EmptyState({
  title = 'Todavía no hay datos',
  message = 'Cuando haya algo que mostrar, aparece acá.',
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <Text style={styles.message}>{message}</Text>
      {actionLabel === undefined || onAction === undefined ? null : (
        <View style={styles.action}>
          <PrimaryButton label={actionLabel} variant="secondary" onPress={onAction} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
  },
  title: {
    ...typography.title,
    color: colors.textMuted,
    textAlign: 'center',
  },
  message: {
    ...typography.body,
    color: colors.textSoft,
    textAlign: 'center',
    maxWidth: 420,
  },
  action: {
    marginTop: spacing.sm,
    alignSelf: 'stretch',
  },
});
