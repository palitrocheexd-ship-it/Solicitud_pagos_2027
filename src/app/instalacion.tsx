import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, ErrorBox, Field, Loading } from '@/components/ui';
import { EMAIL_RE, useAuth } from '@/features/auth/AuthProvider';
import { runInitialSetup, useBranding } from '@/features/settings/api';
import { passwordProblem } from '@/lib/password';
import { colors, radius, space } from '@/theme';

/**
 * Configuración inicial de una instalación nueva: datos de la empresa y primer administrador.
 * Sólo funciona una vez y requiere el código de instalación (SETUP_TOKEN) que define quien instala.
 */
export default function SetupScreen() {
  const branding = useBranding();
  const { signIn } = useAuth();
  const [token, setToken] = useState('');
  const [company, setCompany] = useState('');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (branding.isPending) return <Loading />;
  if (branding.data?.setup_completed) {
    return (
      <View style={styles.page}>
        <View style={styles.card}>
          <Text style={styles.title}>Instalación configurada</Text>
          <Text style={styles.subtitle}>Esta plataforma ya tiene administrador. Inicia sesión con tu cuenta.</Text>
          <View style={{ height: space.lg }} />
          <Button label="Ir al inicio de sesión" onPress={() => router.replace('/login')} />
        </View>
      </View>
    );
  }

  const submit = async () => {
    setError(null);
    const mail = email.trim().toLowerCase();
    const y = Number(year);
    if (token.trim().length < 16) return setError('Escribe el código de instalación.');
    if (company.trim().length < 2) return setError('Escribe el nombre de la empresa.');
    if (!Number.isInteger(y) || y < 2020 || y > 2100) return setError('El ejercicio fiscal debe ser un año entre 2020 y 2100.');
    if (fullName.trim().length < 3) return setError('Escribe el nombre completo del administrador.');
    if (!EMAIL_RE.test(mail)) return setError('Escribe un correo válido.');
    const problem = passwordProblem(password, mail);
    if (problem) return setError(`Contraseña: ${problem}`);
    if (password !== confirm) return setError('Las contraseñas no coinciden.');
    setLoading(true);
    try {
      await runInitialSetup({
        setup_token: token.trim(),
        company_name: company.trim(),
        fiscal_year: y,
        admin_full_name: fullName.trim(),
        admin_email: mail,
        admin_password: password,
        app_url: Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : null,
      });
      await branding.refetch();
      await signIn(mail, password);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Text style={styles.kicker}>Instalación nueva</Text>
          <Text style={styles.title} accessibilityRole="header">
            Configura tu empresa
          </Text>
          <Text style={styles.subtitle}>
            Crea la cuenta del primer administrador. Después podrás dar de alta áreas, cuentas, presupuestos y usuarios desde Configuración.
          </Text>
          <View style={{ height: space.lg }} />
          {error ? <ErrorBox message={error} /> : null}
          <Field
            label="Código de instalación"
            required
            value={token}
            onChangeText={setToken}
            secureTextEntry
            autoCapitalize="none"
            hint="Lo define quien instala la plataforma (secreto SETUP_TOKEN)."
          />
          <Field label="Nombre de la empresa" required value={company} onChangeText={setCompany} maxLength={120} />
          <Field
            label="Ejercicio fiscal vigente"
            required
            value={year}
            onChangeText={(t) => setYear(t.replace(/\D/g, '').slice(0, 4))}
            inputMode="numeric"
          />
          <Field label="Nombre del administrador" required value={fullName} onChangeText={setFullName} maxLength={120} />
          <Field
            label="Correo del administrador"
            required
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            inputMode="email"
            autoComplete="email"
          />
          <Field
            label="Contraseña"
            required
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="new-password"
            hint="Mínimo 12 caracteres con mayúsculas, minúsculas, número y símbolo."
            maxLength={72}
          />
          <Field label="Confirmar contraseña" required value={confirm} onChangeText={setConfirm} secureTextEntry autoComplete="new-password" maxLength={72} />
          <Button label="Crear administrador y entrar" onPress={submit} loading={loading} />
          <View style={{ height: space.md }} />
          <Button label="Volver" variant="ghost" onPress={() => router.replace('/login')} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, backgroundColor: colors.primaryDeep, alignItems: 'center', justifyContent: 'center', padding: space.lg },
  card: { width: '100%', maxWidth: 480, backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.xl, borderTopWidth: 4, borderTopColor: colors.signal },
  kicker: { color: colors.signal, fontWeight: '700', fontSize: 14 },
  title: { fontSize: 28, fontWeight: '800', letterSpacing: -0.6, color: colors.ink, marginTop: space.xs },
  subtitle: { color: colors.muted, marginTop: space.xs },
});
