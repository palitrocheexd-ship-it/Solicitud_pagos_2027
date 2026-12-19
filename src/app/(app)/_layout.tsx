import { Stack, router, usePathname } from 'expo-router';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { ChangePasswordForm } from '@/components/ChangePasswordForm';
import { Card, Loading, Screen, Title } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { IDLE_MINUTES, useIdleLogout } from '@/features/auth/useIdleLogout';
import { useNotifications, useNotificationsRealtime } from '@/features/notifications/api';
import { colors, space } from '@/theme';

type NavItem = { href: '/solicitudes' | '/bandeja' | '/presupuesto' | '/usuarios'; label: string };

function TopBar() {
  const { profile, isFinance, isAdmin, signOut } = useAuth();
  const pathname = usePathname();
  const { width } = useWindowDimensions();
  useNotificationsRealtime(profile?.id);
  const notifications = useNotifications(profile?.id);
  const unread = notifications.data?.filter((n) => !n.read_at).length ?? 0;
  const compact = width < 720;

  const items: NavItem[] = [
    ...(isFinance ? [{ href: '/bandeja' as const, label: 'Bandeja' }] : []),
    { href: '/solicitudes', label: 'Mis solicitudes' },
    { href: '/presupuesto', label: 'Presupuesto' },
    ...(isAdmin ? [{ href: '/usuarios' as const, label: 'Usuarios' }] : []),
  ];

  return (
    <View style={styles.bar}>
      <View style={[styles.inner, compact && { flexWrap: 'wrap' }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg, flexWrap: 'wrap' }}>
          <Text style={styles.brand}>Pagos 2027</Text>
          <View style={styles.nav}>
            {items.map((item) => {
              // En el detalle de una solicitud, Finanzas viene de la Bandeja; el colaborador, de Mis solicitudes.
              const inDetail = /^\/solicitudes\/(?!nueva)/.test(pathname);
              const active = inDetail
                ? item.href === (isFinance ? '/bandeja' : '/solicitudes')
                : pathname.startsWith(item.href);
              return (
                <Pressable
                  key={item.href}
                  accessibilityRole="link"
                  onPress={() => router.push(item.href)}
                  style={active ? [styles.navItem, styles.navItemActive] : styles.navItem}
                >
                  <Text style={active ? [styles.navText, styles.navTextActive] : styles.navText}>{item.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <Pressable accessibilityRole="link" onPress={() => router.push('/notificaciones')} accessibilityLabel={`Avisos, ${unread} sin leer`} style={styles.bell}>
              <Text style={styles.navText}>Avisos</Text>
              {unread > 0 ? (
                <View style={styles.dot}>
                  <Text style={styles.dotText}>{unread > 9 ? '9+' : unread}</Text>
                </View>
              ) : null}
          </Pressable>
          <Pressable accessibilityRole="link" onPress={() => router.push('/cuenta')} accessibilityLabel="Mi cuenta" style={styles.navItem}>
              <Text style={styles.user}>{compact ? 'Mi cuenta' : profile?.full_name}</Text>
              {!compact ? (
                <Text style={styles.userMeta}>
                  {profile?.departments?.name ?? 'Sin departamento'} ·{' '}
                  {isAdmin ? 'Administrador' : isFinance ? 'Finanzas' : 'Colaborador'}
                </Text>
              ) : null}
          </Pressable>
          <Pressable onPress={() => signOut()} accessibilityRole="button" style={styles.navItem}>
            <Text style={styles.navText}>Salir</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

/** Contraseña temporal: no se puede usar la app hasta cambiarla. */
function ForcedPasswordChange() {
  const { profile, refreshProfile, signOut } = useAuth();
  if (!profile) return null;
  return (
    <Screen>
      <View style={{ maxWidth: 520, width: '100%', alignSelf: 'center', marginTop: space.xl }}>
        <Title subtitle="Tu cuenta tiene una contraseña temporal. Crea una propia para continuar.">Cambia tu contraseña</Title>
        <Card>
          <ChangePasswordForm email={profile.email} onDone={() => refreshProfile()} />
        </Card>
        <Pressable onPress={() => signOut()}>
          <Text style={{ color: colors.primary, textAlign: 'center', fontWeight: '600' }}>Salir</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

export default function AppLayout() {
  const { profile, signOut } = useAuth();
  const touch = useIdleLogout(!!profile, () => signOut(`Tu sesión se cerró tras ${IDLE_MINUTES} minutos sin actividad.`));

  // El Stack siempre se monta; la carga y el cambio obligatorio de contraseña se dibujan encima.
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }} onTouchStart={touch}>
      {profile ? <TopBar /> : null}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
      {!profile ? (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg, justifyContent: 'center' }]}>
          <Loading />
        </View>
      ) : profile.must_change_password ? (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg }]}>
          <ForcedPasswordChange />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { backgroundColor: colors.primary, paddingHorizontal: space.lg, paddingVertical: space.md },
  inner: {
    width: '100%',
    maxWidth: 1040,
    alignSelf: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: space.md,
  },
  brand: { color: '#fff', fontWeight: '800', fontSize: 17, letterSpacing: -0.2 },
  nav: { flexDirection: 'row', gap: space.xs, flexWrap: 'wrap' },
  navItem: { paddingHorizontal: space.md, paddingVertical: 6, borderRadius: 8 },
  navItemActive: { backgroundColor: 'rgba(255,255,255,0.16)' },
  navText: { color: 'rgba(255,255,255,0.8)', fontSize: 14, fontWeight: '500' },
  navTextActive: { color: '#fff', fontWeight: '700' },
  bell: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.sm, paddingVertical: 6 },
  dot: { backgroundColor: '#F2B134', borderRadius: 999, minWidth: 20, paddingHorizontal: 5, alignItems: 'center' },
  dotText: { color: colors.ink, fontSize: 11, fontWeight: '800' },
  user: { color: '#fff', fontSize: 13, fontWeight: '600', textAlign: 'right' },
  userMeta: { color: 'rgba(255,255,255,0.7)', fontSize: 12, textAlign: 'right' },
});

export { AppErrorBoundary as ErrorBoundary } from '@/components/AppErrorBoundary';
