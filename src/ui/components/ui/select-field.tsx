import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BottomSheet } from '@/ui/components/ui/bottom-sheet';
import { colors, radius, spacing, typography } from '@/ui/theme';

export interface SelectOption<T extends string | null> {
  value: T;
  label: string;
}

export interface SelectFieldProps<T extends string | null> {
  label: string;
  value: T;
  options: readonly SelectOption<T>[];
  onChange: (value: T) => void;
  /** Texto cuando todavía no hay elección. */
  placeholder?: string;
  /** Ayuda debajo del disparador: formato, obligatoriedad o qué implica. */
  help?: string;
  disabled?: boolean;
}

/**
 * Selector de una opción entre varias, con hoja inferior.
 *
 * El disparador muestra la opción elegida (o el texto de espera) y la hoja
 * lista todas con la elegida marcada con la palabra «Elegido», no solo con
 * color. Pensado para listas largas —cultivos, unidades cartográficas— donde
 * una fila de chips no entra en la pantalla.
 */
export function SelectField<T extends string | null>({
  label,
  value,
  options,
  onChange,
  placeholder = 'Elegir…',
  help,
  disabled = false,
}: SelectFieldProps<T>) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);

  function elegir(opcion: T): void {
    onChange(opcion);
    setOpen(false);
  }

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: selected?.label ?? placeholder }}
        accessibilityState={{ disabled, expanded: open }}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.trigger,
          pressed && styles.triggerPressed,
          disabled && styles.disabled,
        ]}
      >
        <Text
          style={[styles.value, selected === undefined && styles.placeholder]}
          numberOfLines={1}
        >
          {selected?.label ?? placeholder}
        </Text>
        <Text style={styles.chevron}>▾</Text>
      </Pressable>

      {help === undefined ? null : <Text style={styles.help}>{help}</Text>}

      <BottomSheet visible={open} title={label} onClose={() => setOpen(false)}>
        {options.map((option) => {
          const activa = option.value === value;

          return (
            <Pressable
              key={option.value ?? 'sin-valor'}
              accessibilityRole="radio"
              accessibilityState={{ selected: activa }}
              accessibilityLabel={option.label}
              onPress={() => elegir(option.value)}
              style={({ pressed }) => [
                styles.option,
                activa && styles.optionActive,
                pressed && styles.optionPressed,
              ]}
            >
              <Text style={[styles.optionText, activa && styles.optionTextActive]}>
                {option.label}
              </Text>
              {activa ? <Text style={styles.tag}>Elegido</Text> : null}
            </Pressable>
          );
        })}
      </BottomSheet>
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
  trigger: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  triggerPressed: {
    backgroundColor: colors.primarySoft,
  },
  disabled: {
    backgroundColor: colors.surfaceMuted,
  },
  value: {
    flexShrink: 1,
    ...typography.body,
  },
  placeholder: {
    color: colors.textSoft,
  },
  chevron: {
    fontSize: 16,
    color: colors.textMuted,
  },
  help: {
    ...typography.caption,
    fontSize: 12,
    lineHeight: 16,
  },
  option: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  optionActive: {
    borderWidth: 2,
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  optionPressed: {
    opacity: 0.85,
  },
  optionText: {
    flexShrink: 1,
    ...typography.body,
  },
  optionTextActive: {
    fontWeight: '700',
    color: colors.primary,
  },
  tag: {
    ...typography.label,
    fontSize: 13,
    color: colors.primary,
  },
});
