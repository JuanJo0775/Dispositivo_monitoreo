import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from '@/ui/components/primary-button';
import { colors, radius, spacing, typography } from '@/ui/theme';

export interface ConfirmModalProps {
  visible: boolean;
  title: string;
  /** Qué pasa si se confirma, con la consecuencia dicha. */
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** `danger` para lo que borra; `primary` para lo que solo avanza. */
  tone?: 'primary' | 'danger';
  /** Mientras corre la acción: el botón queda ocupado y el modal no se cierra. */
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Confirmación de una acción que no se puede deshacer.
 *
 * El modal dice qué se va a hacer, no solo «¿seguro?». Tocar fuera del cuadro
 * cancela; tocar dentro no hace nada, para que un toque de más no confirme
 * nada (el modal de Cofinet tenía justo ese problema).
 */
export function ConfirmModal({
  visible,
  title,
  message,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  tone = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  function cerrar(): void {
    if (!loading) {
      onCancel();
    }
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={cerrar}
      statusBarTranslucent
    >
      <Pressable
        accessibilityLabel="Cerrar la confirmación"
        style={styles.overlay}
        onPress={cerrar}
      >
        <Pressable style={styles.card} onPress={() => {}} accessible accessibilityViewIsModal>
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          <Text style={styles.message}>{message}</Text>
          <View style={styles.actions}>
            <View style={styles.action}>
              <PrimaryButton
                label={cancelLabel}
                variant="secondary"
                disabled={loading}
                onPress={cerrar}
              />
            </View>
            <View style={styles.action}>
              <PrimaryButton
                label={loading ? 'Un momento…' : confirmLabel}
                variant={tone === 'danger' ? 'danger' : 'primary'}
                disabled={loading}
                onPress={onConfirm}
              />
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    backgroundColor: 'rgba(13, 32, 26, 0.55)',
  },
  card: {
    width: '100%',
    maxWidth: 420,
    gap: spacing.sm,
    padding: spacing.xl,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  title: {
    ...typography.title,
  },
  message: {
    ...typography.body,
    color: colors.textMuted,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  action: {
    flex: 1,
  },
});
