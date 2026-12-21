import { type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { useResponsive } from '@/lib/responsive';
import { colors, radius, space, statusMeta } from '@/theme';
import type { Database } from '@/types/database';

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  const { isPhone } = useResponsive();
  const inner = <View style={styles.screenInner}>{children}</View>;
  const pad = isPhone ? styles.screenContentPhone : null;
  return scroll ? (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.screenContent, pad]} keyboardShouldPersistTaps="handled">
      {inner}
    </ScrollView>
  ) : (
    <View style={[styles.screen, styles.screenContent, pad]}>{inner}</View>
  );
}

export function Title({ children, subtitle }: { children: ReactNode; subtitle?: string }) {
  const { isPhone } = useResponsive();
  return (
    <View style={{ marginBottom: space.lg, flexShrink: 1 }}>
      <Text style={[styles.title, isPhone && { fontSize: 22 }]} accessibilityRole="header">
        {children}
      </Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const { isPhone } = useResponsive();
  return <View style={[styles.card, isPhone && { padding: space.md }, style]}>{children}</View>;
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <Text style={styles.sectionLabel}>{children}</Text>;
}

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  loading?: boolean;
  disabled?: boolean;
  compact?: boolean;
};

export function Button({ label, onPress, variant = 'primary', loading, disabled, compact }: ButtonProps) {
  const isDisabled = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.btn,
        compact && styles.btnCompact,
        styles[`btn_${variant}`],
        pressed && { opacity: 0.85 },
        isDisabled && { opacity: 0.5 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'primary' || variant === 'danger' ? '#fff' : colors.primary} />
      ) : (
        <Text style={[styles.btnText, styles[`btnText_${variant}`]]}>{label}</Text>
      )}
    </Pressable>
  );
}

type FieldProps = TextInputProps & { label: string; error?: string; hint?: string; required?: boolean };

export function Field({ label, error, hint, required, style, ...props }: FieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>
        {label}
        {required ? <Text style={{ color: colors.danger }}> *</Text> : null}
      </Text>
      <TextInput
        placeholderTextColor={colors.subtle}
        accessibilityLabel={label}
        style={[styles.input, !!error && styles.inputError, props.multiline && { minHeight: 80, textAlignVertical: 'top' }, style]}
        {...props}
      />
      {error ? (
        <Text style={styles.errorText} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

export function Chips<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T | undefined;
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.chips}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            onPress={() => onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            style={[styles.chip, active && styles.chipActive]}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Selección múltiple con el mismo aspecto que Chips (casillas). */
export function MultiChips<T extends string | number>({
  options,
  values,
  onToggle,
  disabled,
}: {
  options: { value: T; label: string }[];
  values: T[];
  onToggle: (v: T, checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <View style={styles.chips}>
      {options.map((o) => {
        const active = values.includes(o.value);
        return (
          <Pressable
            key={String(o.value)}
            disabled={disabled}
            onPress={() => onToggle(o.value, !active)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: active, disabled: !!disabled }}
            style={[styles.chip, active && styles.chipActive, disabled && { opacity: 0.5 }]}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]}>
              {active ? '✓ ' : ''}
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Interruptor sí/no con etiqueta. */
export function Toggle({ label, value, onChange, hint }: { label: string; value: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <Pressable
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      style={styles.toggleRow}
    >
      <View style={[styles.toggleTrack, value && styles.toggleTrackOn]}>
        <View style={[styles.toggleKnob, value && styles.toggleKnobOn]} />
      </View>
      <View style={{ flexShrink: 1 }}>
        <Text style={styles.toggleLabel}>{label}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
    </Pressable>
  );
}

export function StatusBadge({ status }: { status: Database['public']['Enums']['request_status'] }) {
  const m = statusMeta[status];
  return (
    <View style={[styles.badge, { backgroundColor: m.bg }]}>
      <Text style={[styles.badgeText, { color: m.fg }]}>{m.label}</Text>
    </View>
  );
}

export function ProgressBar({ segments }: { segments: { pct: number; color: string }[] }) {
  return (
    <View style={styles.progress} accessibilityRole="progressbar">
      {segments.map((s, i) => (
        <View key={i} style={{ width: `${Math.max(0, s.pct)}%` as const, backgroundColor: s.color }} />
      ))}
    </View>
  );
}

export function Loading() {
  return (
    <View style={styles.center}>
      <ActivityIndicator color={colors.primary} />
    </View>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={styles.errorBox}>
      <Text style={{ color: colors.danger, flex: 1 }}>{message}</Text>
      {onRetry ? <Button label="Reintentar" variant="ghost" compact onPress={onRetry} /> : null}
    </View>
  );
}

export function Empty({ title, message, action }: { title: string; message?: string; action?: ReactNode }) {
  return (
    <Card style={{ alignItems: 'center', paddingVertical: space.xxl }}>
      <Text style={{ fontSize: 16, fontWeight: '600', color: colors.ink }}>{title}</Text>
      {message ? <Text style={[styles.subtitle, { textAlign: 'center', marginTop: space.xs }]}>{message}</Text> : null}
      {action ? <View style={{ marginTop: space.lg }}>{action}</View> : null}
    </Card>
  );
}

export function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      {typeof value === 'string' || typeof value === 'number' ? <Text style={styles.rowValue}>{value}</Text> : value}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  screenContent: { padding: space.lg, paddingBottom: space.xxl * 2 },
  screenContentPhone: { padding: space.md, paddingBottom: space.xxl * 2 },
  screenInner: { width: '100%', maxWidth: 1040, alignSelf: 'center' },
  title: { fontSize: 26, fontWeight: '700', color: colors.ink, letterSpacing: -0.3 },
  subtitle: { fontSize: 14, color: colors.muted, marginTop: 2 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.lg,
    marginBottom: space.md,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: space.sm,
    marginTop: space.sm,
  },
  btn: {
    minHeight: 44,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  btnCompact: { minHeight: 34, paddingHorizontal: space.md },
  btn_primary: { backgroundColor: colors.primary },
  btn_secondary: { backgroundColor: colors.surface, borderColor: colors.border },
  btn_danger: { backgroundColor: colors.danger },
  btn_ghost: { backgroundColor: 'transparent' },
  btnText: { fontSize: 15, fontWeight: '600' },
  btnText_primary: { color: colors.primaryInk },
  btnText_secondary: { color: colors.ink },
  btnText_danger: { color: '#fff' },
  btnText_ghost: { color: colors.primary },
  // flexBasis 'auto' + minWidth: crece a lo ancho en filas (grid) sin estirarse a lo alto en columnas.
  field: { marginBottom: space.md, flexGrow: 1, flexShrink: 1, flexBasis: 'auto', minWidth: 220 },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: colors.ink, marginBottom: space.xs },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: 10,
    minHeight: 44,
    // 16 px evita que Safari en iPhone haga zoom al enfocar el campo.
    fontSize: 16,
    color: colors.ink,
    backgroundColor: '#FCFBF9',
  },
  inputError: { borderColor: colors.danger },
  errorText: { color: colors.danger, fontSize: 12, marginTop: space.xs },
  hint: { color: colors.subtle, fontSize: 12, marginTop: space.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    paddingHorizontal: space.md,
    paddingVertical: 8,
    minHeight: 40,
    justifyContent: 'center',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.ink, fontSize: 13 },
  chipTextActive: { color: '#fff', fontWeight: '600' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm, minHeight: 44 },
  toggleTrack: { width: 44, height: 26, borderRadius: 13, backgroundColor: '#D6D1C8', padding: 3, justifyContent: 'center' },
  toggleTrackOn: { backgroundColor: colors.accent },
  toggleKnob: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#fff' },
  toggleKnobOn: { alignSelf: 'flex-end' },
  toggleLabel: { color: colors.ink, fontSize: 14, fontWeight: '600' },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgeText: { fontSize: 12, fontWeight: '700' },
  progress: { flexDirection: 'row', height: 10, borderRadius: 999, overflow: 'hidden', backgroundColor: '#ECE8E1' },
  center: { padding: space.xxl, alignItems: 'center', justifyContent: 'center' },
  errorBox: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.sm,
    backgroundColor: colors.dangerBg,
    borderRadius: radius.md,
    padding: space.md,
    marginBottom: space.md,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: space.md,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  rowLabel: { color: colors.muted, fontSize: 14, flexShrink: 0 },
  rowValue: { color: colors.ink, fontSize: 14, fontWeight: '500', textAlign: 'right', flexShrink: 1, flexWrap: 'wrap' },
});
