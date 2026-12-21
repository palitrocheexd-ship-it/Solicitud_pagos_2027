import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Guilloche } from '@/components/Guilloche';
import { Icon } from '@/components/Icon';
import { Button, ErrorBox, Field } from '@/components/ui';
import { EMAIL_RE, useAuth } from '@/features/auth/AuthProvider';
import { useBranding } from '@/features/settings/api';
import { lockRemaining, registerFailure, resetThrottle } from '@/lib/loginThrottle';
import { colors, radius, space } from '@/theme';

const minutesLabel = (ms: number) => {
  const s = Math.ceil(ms / 1000);
  return s >= 60 ? `${Math.ceil(s / 60)} min` : `${s} s`;
};

export default function LoginScreen() {
  const { signIn, signOutReason } = useAuth();
  const branding = useBranding();
  const needsSetup = branding.data ? !branding.data.setup_completed : false;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [lockedMs, setLockedMs] = useState(0);

  // Cuenta regresiva del bloqueo por intentos fallidos.
  useEffect(() => {
    lockRemaining().then(setLockedMs);
    const t = setInterval(() => setLockedMs((ms) => Math.max(0, ms - 1000)), 1000);
    return () => clearInterval(t);
  }, []);

  const submit = async () => {
    if (lockedMs > 0) return;
    if (!email.trim() || !password) {
      setError('Ingresa tu correo y contraseña.');
      return;
    }
    if (!EMAIL_RE.test(email.trim().toLowerCase())) {
      // Formato inválido: no se envía a Supabase ni cuenta como intento fallido.
      setError('Escribe un correo válido (ej. nombre@empresa.mx). No se permite iniciar sesión sólo con el nombre de usuario.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await signIn(email, password);
      await resetThrottle();
    } catch (e) {
      const msg = (e as { message?: string }).message ?? '';
      if (/rate limit|too many/i.test(msg)) {
        setError('Demasiados intentos. Espera unos minutos e inténtalo de nuevo.');
      } else if (/banned/i.test(msg)) {
        setError('Tu cuenta está desactivada. Contacta al administrador.');
      } else {
        const wait = await registerFailure();
        setLockedMs(wait);
        // Mensaje genérico: no revela si el correo existe.
        setError(wait > 0 ? `Demasiados intentos fallidos. Intenta de nuevo en ${minutesLabel(wait)}.` : 'Correo o contraseña incorrectos.');
      }
      setPassword('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Guilloche opacity={0.12} />
      <View style={styles.brandRow}>
        <View style={styles.brandMark}>
          <Icon name="receipt" size={22} color="#fff" />
        </View>
        <View style={{ flexShrink: 1 }}>
          <Text style={styles.brand} numberOfLines={1}>
            {branding.data?.company_name ?? ' '}
          </Text>
          <Text style={styles.brandSub}>Control de pagos y presupuesto</Text>
        </View>
      </View>
      <View style={styles.card}>
        <Text style={styles.title} accessibilityRole="header">
          Inicio de sesión
        </Text>
        <Text style={styles.subtitle}>Usa la cuenta que te asignó el administrador de tu empresa.</Text>
        <View style={{ height: space.xl }} />
        {needsSetup ? (
          <View style={styles.info}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <Icon name="info" size={18} color={colors.primary} />
              <Text style={{ color: colors.primary, fontWeight: '700' }}>Instalación nueva</Text>
            </View>
            <Text style={{ color: colors.primary, marginVertical: space.sm }}>
              Aún no hay administrador. Configura la empresa y crea la primera cuenta con el código de instalación.
            </Text>
            <Button label="Configurar instalación" compact onPress={() => router.push('/instalacion')} />
          </View>
        ) : null}
        {signOutReason && !error ? (
          <View style={styles.info}>
            <Text style={{ color: colors.primary }}>{signOutReason}</Text>
          </View>
        ) : null}
        {error ? <ErrorBox message={error} /> : null}
        <Field
          icon="mail"
          label="Correo"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          inputMode="email"
          placeholder="nombre@empresa.mx"
          maxLength={254}
        />
        <Field
          icon="lock"
          label="Contraseña"
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!showPassword}
          autoComplete="current-password"
          onSubmitEditing={submit}
          returnKeyType="go"
          maxLength={72}
        />
        <Pressable
          onPress={() => setShowPassword((v) => !v)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: showPassword }}
          style={styles.linkRow}
        >
          <Icon name="eye" size={16} color={colors.primary} />
          <Text style={styles.link}>{showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}</Text>
        </Pressable>
        <View style={{ height: space.md }} />
        <Button
          label={lockedMs > 0 ? `Bloqueado · ${minutesLabel(lockedMs)}` : 'Entrar'}
          onPress={submit}
          loading={loading}
          disabled={lockedMs > 0}
        />
        <Text style={styles.help}>
          ¿Olvidaste tu contraseña? Pide al administrador que la restablezca; recibirás una temporal que deberás cambiar al entrar.
        </Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.primaryDeep, alignItems: 'center', justifyContent: 'center', padding: space.lg, overflow: 'hidden' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, width: '100%', maxWidth: 440, marginBottom: space.lg },
  brandMark: { width: 44, height: 44, borderRadius: 12, backgroundColor: colors.signal, alignItems: 'center', justifyContent: 'center' },
  brand: { color: '#fff', fontWeight: '800', fontSize: 20, letterSpacing: -0.4 },
  brandSub: { color: 'rgba(255,255,255,0.7)', fontSize: 13 },
  card: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: space.xl,
    borderTopWidth: 4,
    borderTopColor: colors.signal,
  },
  title: { fontSize: 28, fontWeight: '800', color: colors.ink, letterSpacing: -0.6 },
  subtitle: { color: colors.muted, marginTop: space.xs },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', minHeight: 32 },
  link: { color: colors.primary, fontWeight: '600', fontSize: 13 },
  help: { color: colors.subtle, fontSize: 12, marginTop: space.lg, textAlign: 'center' },
  info: { backgroundColor: colors.primarySoft, borderRadius: radius.md, padding: space.md, marginBottom: space.md },
});
