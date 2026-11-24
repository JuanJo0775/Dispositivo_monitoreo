import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { colors, radius, spacing, typography } from '@/ui/theme';

/** Opción de un filtro: lo que se muestra y lo que vale. */
export interface FilterOption {
  readonly label: string;
  readonly value: string;
}

export interface FilterChipsProps {
  options: readonly FilterOption[];
  /** Valor elegido; `null` significa «todos». */
  value: string | null;
  onChange: (value: string | null) => void;
  /** Texto del chip que quita el filtro. */
  allLabel?: string;
  /** Qué se está filtrando, para el lector de pantalla. */
  accessibilityLabel?: string;
}

/**
 * Filtros de una sola elección.
 *
 * El primer chip quita el filtro. Volver a tocar el chip elegido también lo
 * quita, que es lo que la gente intenta antes de buscar el botón de «todos».
 */
export function FilterChips({
  options,
  value,
  onChange,
  allLabel = 'Todos',
  accessibilityLabel = 'Filtros',
}: FilterChipsProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.list}
      accessibilityLabel={accessibilityLabel}
      testID="filtros"
    >
      <Chip
        label={allLabel}
        selected={value === null}
        onPress={() => onChange(null)}
        testID="filtro-todos"
      />
      {options.map((option) => (
        <Chip
          key={option.value}
          label={option.label}
          selected={value === option.value}
          onPress={() => onChange(value === option.value ? null : option.value)}
          testID={`filtro-${option.value}`}
        />
      ))}
    </ScrollView>
  );
}

function Chip({
  label,
  selected,
  onPress,
  testID,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        selected && styles.chipSelected,
        pressed && !selected && styles.chipPressed,
      ]}
    >
      <Text style={[styles.chipLabel, selected && styles.chipLabelSelected]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.sm,
    paddingVertical: 2,
  },
  chip: {
    minHeight: 38,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  chipSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  chipPressed: {
    backgroundColor: colors.primarySoft,
  },
  chipLabel: {
    ...typography.caption,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '600',
    color: colors.textMuted,
  },
  chipLabelSelected: {
    color: colors.textOnDark,
  },
});
