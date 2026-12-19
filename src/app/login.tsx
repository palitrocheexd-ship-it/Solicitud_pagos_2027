import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import { Button, ErrorBox, Field } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { toUserMessage } from '@/lib/supabase';
import { colors, radius, space } from '@/theme';

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!email.trim() || !password) {
      setError('Ingresa tu correo y contraseña.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await signIn(email, password);
    } catch (e) {
      setError(toUserMessage(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.card}>
        <Text style={styles.kicker}>Finanzas · Ejercicio 2027</Text>
        <Text style={styles.title}>Solicitudes de pago</Text>
        <Text style={styles.subtitle}>Inicia sesión con la cuenta que te asignó Finanzas.</Text>
        <View style={{ height: space.xl }} />
        {error ? <ErrorBox message={error} /> : null}
        <Field
          label="Correo"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          inputMode="email"
          placeholder="nombre@empresa.mx"
        />
        <Field
          label="Contraseña"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="current-password"
          onSubmitEditing={submit}
          returnKeyType="go"
        />
        <View style={{ height: space.sm }} />
        <Button label="Entrar" onPress={submit} loading={loading} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', padding: space.lg },
  card: { width: '100%', maxWidth: 420, backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.xl },
  kicker: { color: colors.accent, fontWeight: '700', fontSize: 12, letterSpacing: 1, textTransform: 'uppercase' },
  title: { fontSize: 28, fontWeight: '700', color: colors.ink, marginTop: space.xs },
  subtitle: { color: colors.muted, marginTop: space.xs },
});
