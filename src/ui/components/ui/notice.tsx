import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, typography } from '@/ui/theme';

export type NoticeTone = 'info' | 'success' | 'warning' | 'danger';

export interface NoticeProps {
  tone?: NoticeTone;
  /** Frase corta que resume el aviso. */
  title?: string;
  children: ReactNode;
}

const TONES: Record<NoticeTone, { background: string; border: string; text: string }> = {
  info: { background: colors.accentSoft, border: colors.accent, text: colors.primary },
  success: { background: colors.successSoft, border: colors.success, text: colors.primary },
  warning: { background: colors.warningSoft, border: colors.warning, text: colors.terracotta },
  danger: { background: colors.dangerSoft, border: colors.danger, text: colors.danger },
};

/**
 * Aviso en línea, dentro del flujo de la pantalla.
 *
 * Se usa para lo que la persona tiene que saber sin salir de donde está: que
 * el mapa cayó al croquis, que faltan datos del lote, que una actualización no
 * se pudo aplicar. El color acompaña, pero el texto explica.
 */
export function Notice({ tone = 'info', title, children }: NoticeProps) {
  const { background, border, text } = TONES[tone];

  return (
    <View
      accessibilityRole="alert"
      style={[styles.notice, { backgroundColor: background, borderColor: border }]}
    >
      {title === undefined ? null : <Text style={[styles.title, { color: text }]}>{title}</Text>}
      <View>
        {typeof children === 'string' ? <Text style={styles.text}>{children}</Text> : children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    gap: 2,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderLeftWidth: 4,
  },
  title: {
    ...typography.label,
    fontWeight: '700',
  },
  text: {
    ...typography.body,
    color: colors.text,
  },
});
