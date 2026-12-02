import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, typography } from '@/ui/theme';

export type ListItemTone = 'default' | 'primary' | 'warning' | 'danger';

export interface ListItemProps {
  title: string;
  subtitle?: string;
  /** Dato a la derecha: una hora, un valor, un conteo. */
  value?: string;
  valueTone?: ListItemTone;
  /** Distintivo a la derecha, debajo del valor. */
  badge?: ReactNode;
  /** Líneas extra debajo del título: alertas, coordenadas, una aclaración. */
  detail?: ReactNode;
  /** Elemento a la izquierda: un punto de color, un número, un icono. */
  leading?: ReactNode;
  onPress?: () => void;
  /**
   * Texto completo para el lector de pantalla cuando el título solo no
   * alcanza; por defecto se compone de título, valor y subtítulo.
   */
  accessibilityLabel?: string;
  testID?: string;
}

const TONES: Record<ListItemTone, string> = {
  default: colors.text,
  primary: colors.primary,
  warning: colors.warning,
  danger: colors.danger,
};

/**
 * Fila de una lista de datos.
 *
 * Es la pieza que comparten el listado de puntos del lote y las alertas del
 * mapa: título arriba, contexto abajo y el dato a la derecha. Cuando la fila
 * lleva a algún lado, se nota al tocarla y muestra la flecha.
 */
export function ListItem({
  title,
  subtitle,
  value,
  valueTone = 'default',
  badge,
  detail,
  leading,
  onPress,
  accessibilityLabel,
  testID,
}: ListItemProps) {
  const contenido = (
    <>
      {leading === undefined ? null : <View style={styles.leading}>{leading}</View>}
      <View style={styles.texts}>
        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>
        {subtitle === undefined ? null : (
          <Text style={styles.subtitle} numberOfLines={2}>
            {subtitle}
          </Text>
        )}
        {detail}
      </View>
      <View style={styles.trailing}>
        {value === undefined ? null : (
          <Text style={[styles.value, { color: TONES[valueTone] }]} numberOfLines={1}>
            {value}
          </Text>
        )}
        {badge}
      </View>
      {onPress === undefined ? null : (
        <Text style={styles.chevron} accessibilityElementsHidden>
          ›
        </Text>
      )}
    </>
  );

  const etiqueta = accessibilityLabel ?? [title, value, subtitle].filter(Boolean).join('. ');

  if (onPress === undefined) {
    return (
      <View testID={testID} accessible accessibilityLabel={etiqueta} style={styles.row}>
        {contenido}
      </View>
    );
  }

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      onPress={onPress}
      style={({ pressed }) => [styles.row, styles.pressable, pressed && styles.pressed]}
    >
      {contenido}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 64,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  pressable: {
    // Área tocable cómoda con guantes; el color de presión viene del tema.
    minHeight: 68,
  },
  pressed: {
    backgroundColor: colors.primarySoft,
  },
  leading: {
    justifyContent: 'center',
  },
  texts: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.label,
  },
  subtitle: {
    ...typography.caption,
  },
  trailing: {
    alignItems: 'flex-end',
    gap: 4,
  },
  value: {
    ...typography.label,
    fontVariant: ['tabular-nums'],
  },
  chevron: {
    fontSize: 22,
    lineHeight: 24,
    color: colors.textSoft,
  },
});
