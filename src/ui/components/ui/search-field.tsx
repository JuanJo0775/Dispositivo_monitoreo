import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { colors, radius, spacing, typography } from '@/ui/theme';

export interface SearchFieldProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  /** Qué busca el campo, para el lector de pantalla. */
  accessibilityLabel?: string;
}

/**
 * Campo de búsqueda con botón para limpiar.
 *
 * Filtra mientras se escribe: las listas de la app viven en el teléfono y son
 * cortas, así que no hace falta esperar a que la persona termine. El botón de
 * limpiar solo aparece cuando hay algo que limpiar.
 */
export function SearchField({
  value,
  onChangeText,
  placeholder = 'Buscar…',
  accessibilityLabel = 'Buscar',
}: SearchFieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.icon} accessibilityElementsHidden>
        ⌕
      </Text>
      <TextInput
        accessibilityLabel={accessibilityLabel}
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textSoft}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
      />
      {value === '' ? null : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Limpiar la búsqueda"
          hitSlop={10}
          onPress={() => onChangeText('')}
          style={styles.clear}
        >
          <Text style={styles.clearText}>✕</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  icon: {
    fontSize: 20,
    lineHeight: 22,
    color: colors.textSoft,
  },
  input: {
    ...typography.body,
    flex: 1,
    minHeight: 48,
    paddingVertical: 8,
  },
  clear: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
  },
  clearText: {
    fontSize: 14,
    lineHeight: 16,
    color: colors.textMuted,
  },
});
