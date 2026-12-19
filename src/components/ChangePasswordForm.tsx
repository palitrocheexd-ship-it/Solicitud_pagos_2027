import { useState } from 'react';
import { Text, View } from 'react-native';
import { Button, ErrorBox, Field, ProgressBar } from '@/components/ui';
import { useChangeOwnPassword } from '@/features/users/api';
import { PASSWORD_RULES, passwordProblem, passwordStrength } from '@/lib/password';
import { colors, space } from '@/theme';

const STRENGTH = ['Muy débil', 'Débil', 'Aceptable', 'Buena', 'Fuerte'];
const STRENGTH_COLOR = [colors.danger, colors.danger, colors.warning, colors.accent, colors.accent];

export function ChangePasswordForm({ email, onDone }: { email: string; onDone: () => void }) {
  const change = useChangeOwnPassword();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const strength = passwordStrength(next);

  const submit = async () => {
    setError(null);
    const problem = passwordProblem(next, email);
    if (!current) return setError('Escribe tu contraseña actual.');
    if (problem) return setError(problem);
    if (next !== confirm) return setError('La confirmación no coincide.');
    try {
      await change.mutateAsync({ current_password: current, new_password: next });
      setCurrent('');
      setNext('');
      setConfirm('');
      onDone();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <View>
      {error ? <ErrorBox message={error} /> : null}
      <Field label="Contraseña actual" value={current} onChangeText={setCurrent} secureTextEntry autoComplete="current-password" maxLength={72} />
      <Field label="Nueva contraseña" value={next} onChangeText={setNext} secureTextEntry autoComplete="new-password" hint={PASSWORD_RULES} maxLength={72} />
      {next ? (
        <View style={{ marginTop: -space.xs, marginBottom: space.md, gap: 4 }}>
          <ProgressBar segments={[{ pct: (strength / 4) * 100, color: STRENGTH_COLOR[strength]! }]} />
          <Text style={{ fontSize: 12, color: colors.muted }}>{STRENGTH[strength]}</Text>
        </View>
      ) : null}
      <Field label="Confirmar nueva contraseña" value={confirm} onChangeText={setConfirm} secureTextEntry autoComplete="new-password" onSubmitEditing={submit} maxLength={72} />
      <Button label="Cambiar contraseña" onPress={submit} loading={change.isPending} />
    </View>
  );
}
