import { createElement } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { Field } from '@/components/ui';
import { maskDate } from '@/lib/inputFormat';
import { colors, radius, space } from '@/theme';

type Props = {
  label: string;
  value: string; // AAAA-MM-DD o ''
  onChange: (value: string) => void;
  error?: string;
  required?: boolean;
  min?: string;
  max?: string;
};

/**
 * Campo de fecha que sólo acepta fechas.
 * Web: <input type="date"> nativo del navegador (calendario; no se puede escribir texto libre).
 * iOS/Android: texto con máscara AAAA-MM-DD y teclado numérico.
 */
export function DateField({ label, value, onChange, error, required, min, max }: Props) {
  if (Platform.OS !== 'web') {
    return (
      <Field
        label={label}
        required={required}
        value={value}
        onChangeText={(t) => onChange(maskDate(t))}
        error={error}
        placeholder="AAAA-MM-DD"
        keyboardType="number-pad"
        maxLength={10}
      />
    );
  }
  return (
    <View style={styles.field}>
      <Text style={styles.label}>
        {label}
        {required ? <Text style={{ color: colors.danger }}> *</Text> : null}
      </Text>
      {createElement('input', {
        type: 'date',
        value,
        min,
        max,
        required,
        'aria-label': label,
        'aria-invalid': !!error,
        onChange: (e: { target: { value: string } }) => onChange(e.target.value),
        style: {
          fontFamily: 'inherit',
          fontSize: 16,
          minHeight: 44,
          boxSizing: 'border-box',
          width: '100%',
          padding: '10px 12px',
          borderRadius: radius.md,
          border: `1px solid ${error ? colors.danger : colors.border}`,
          backgroundColor: '#FCFBF9',
          color: value ? colors.ink : colors.subtle,
        },
      })}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { marginBottom: space.md, flexGrow: 1, flexShrink: 1, flexBasis: 'auto', minWidth: 220 },
  label: { fontSize: 13, fontWeight: '600', color: colors.ink, marginBottom: space.xs },
  error: { color: colors.danger, fontSize: 12, marginTop: space.xs },
});
