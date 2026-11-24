import {
  StyleSheet,
  View,
  type DimensionValue,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { colors, radius, spacing } from '@/ui/theme';

export interface SkeletonProps {
  width?: DimensionValue;
  height?: number;
  /** Radio del bloque; 8 por defecto, para que parezca una tarjeta. */
  rounded?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Bloque gris que ocupa el lugar de un dato mientras carga.
 *
 * Se usa en lugar del indicador giratorio cuando se conoce la forma de lo que
 * va a llegar: la pantalla no salta al terminar. El lector de pantalla no lee
 * el bloque; anuncia el estado con `accessibilityLabel` en el contenedor.
 */
export function Skeleton({
  width = '100%',
  height = 20,
  rounded = radius.sm,
  style,
}: SkeletonProps) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.block, { width, height, borderRadius: rounded }, style]}
    />
  );
}

/** Tres renglones de esqueleto, para listas. */
export function SkeletonList({ rows = 3 }: { rows?: number }) {
  return (
    <View accessible accessibilityLabel="Cargando" style={styles.list} testID="lista-cargando">
      {Array.from({ length: rows }, (_, index) => (
        <View key={index} style={styles.row}>
          <Skeleton width="62%" height={16} />
          <Skeleton width="38%" height={12} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    backgroundColor: colors.surfaceMuted,
    opacity: 0.9,
  },
  list: {
    gap: spacing.sm,
  },
  row: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
});
