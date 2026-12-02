import { StyleSheet, Text, TextInput, View, type KeyboardTypeOptions } from 'react-native';

import { colors, radius, spacing, typography } from '@/ui/theme';

export interface TextFieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  /** Ayuda debajo del campo: formato, límite o si es opcional. */
  help?: string;
  multiline?: boolean;
  keyboardType?: KeyboardTypeOptions;
  maxLength?: number;
  editable?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  /** Etiqueta para el lector de pantalla; por defecto, la del campo. */
  accessibilityLabel?: string;
  testID?: string;
}

/**
 * Campo de texto con su etiqueta y su ayuda.
 *
 * Reúne lo que los formularios de finca, lote y sesión repetían: etiqueta en
 * mayúsculas, caja tocable de 48 puntos, ayuda en gris y el mismo borde del
 * tema. La ayuda no es un adorno: dice el formato o si el dato es opcional.
 */
export function TextField({
  label,
  value,
  onChangeText,
  placeholder,
  help,
  multiline = false,
  keyboardType,
  maxLength,
  editable = true,
  autoCapitalize = 'sentences',
  accessibilityLabel,
  testID,
}: TextFieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={accessibilityLabel ?? label}
        style={[styles.input, multiline && styles.inputMultiline, !editable && styles.disabled]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textSoft}
        multiline={multiline}
        keyboardType={keyboardType}
        maxLength={maxLength}
        editable={editable}
        autoCapitalize={autoCapitalize}
        testID={testID}
      />
      {help === undefined ? null : <Text style={styles.help}>{help}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: spacing.xs,
  },
  label: {
    ...typography.caption,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    fontSize: 12,
    fontWeight: '700',
  },
  input: {
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    ...typography.body,
    backgroundColor: colors.surface,
  },
  inputMultiline: {
    minHeight: 96,
    textAlignVertical: 'top',
  },
  disabled: {
    backgroundColor: colors.surfaceMuted,
  },
  help: {
    ...typography.caption,
    fontSize: 12,
    lineHeight: 16,
  },
});
