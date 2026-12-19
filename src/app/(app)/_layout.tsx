import { Stack, router, usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChangePasswordForm } from '@/components/ChangePasswordForm';
import { Card, Loading, Screen, Title } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { IDLE_MINUTES, useIdleLogout } from '@/features/auth/useIdleLogout';
import { useNotifications, useNotificationsRealtime } from '@/features/notifications/api';
import { returnToOrigin } from '@/features/auth/godMode';
import { notify } from '@/lib/dialog';
import { useResponsive } from '@/lib/responsive';
import { colors, space } from '@/theme';

type NavItem = { href: '/solicitudes' | '/bandeja' | '/presupuesto' | '/usuarios'; label: string };

function TopBar() {
  const { profile, isFinance, isAdmin, signOut } = useAuth();
  const pathname = usePathname();
  const { isCompact } = useResponsive();
  const [menuOpen, setMenuOpen] = useState(false);
  useNotificationsRealtime(profile?.id);
  const notifications = useNotifications(profile?.id);
  const unread = notifications.data?.filter((n) => !n.read_at).length ?? 0;
  const roleLabel = isAdmin ? 'Administrador' : isFinance ? 'Finanzas' : 'Colaborador';

  // Al cambiar de pantalla (o pasar a escritorio) se cierra el menú móvil.
  useEffect(() => setMenuOpen(false), [pathname, isCompact]);

  const items: NavItem[] = [
    ...(isFinance ? [{ href: '/bandeja' as const, label: 'Bandeja' }] : []),
    { href: '/solicitudes', label: 'Mis solicitudes' },
    { href: '/presupuesto', label: 'Dashboard' },
    ...(isAdmin ? [{ href: '/usuarios' as const, label: 'Usuarios' }] : []),
  ];
  // En el detalle de una solicitud, Finanzas viene de la Bandeja; el colaborador, de Mis solicitudes.
  const inDetail = /^\/solicitudes\/(?!nueva)/.test(pathname);
  const isActive = (href: NavItem['href']) =>
    inDetail ? href === (isFinance ? '/bandeja' : '/solicitudes') : pathname.startsWith(href);

  const bell = (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push('/notificaciones')}
      accessibilityLabel={`Avisos, ${unread} sin leer`}
      style={styles.bell}
    >
      <Text style={styles.navText}>Avisos</Text>
      {unread > 0 ? (
        <View style={styles.dot}>
          <Text style={styles.dotText}>{unread > 9 ? '9+' : unread}</Text>
        </View>
      ) : null}
    </Pressable>
  );

  if (isCompact) {
    // Celular y tablet: marca + avisos + botón de menú; el menú se despliega a lo ancho.
    return (
      <View style={styles.bar}>
        <View style={styles.inner}>
          <Text style={styles.brand}>Pagos 2027</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
            {bell}
            <Pressable
              onPress={() => setMenuOpen((v) => !v)}
              accessibilityRole="button"
              accessibilityLabel={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
              accessibilityState={{ expanded: menuOpen }}
              style={[styles.menuButton, menuOpen && styles.navItemActive]}
            >
              <Text style={styles.menuIcon}>{menuOpen ? '✕' : '☰'}</Text>
            </Pressable>
          </View>
        </View>
        {menuOpen ? (
          <View style={styles.mobileMenu}>
            {items.map((item) => (
              <Pressable
                key={item.href}
                accessibilityRole="link"
                onPress={() => router.push(item.href)}
                style={isActive(item.href) ? [styles.mobileItem, styles.navItemActive] : styles.mobileItem}
              >
                <Text style={isActive(item.href) ? [styles.mobileText, styles.navTextActive] : styles.mobileText}>
                  {item.label}
                </Text>
              </Pressable>
            ))}
            <View style={styles.mobileDivider} />
            <Pressable accessibilityRole="link" onPress={() => router.push('/cuenta')} style={styles.mobileItem}>
              <Text style={styles.user}>{profile?.full_name}</Text>
              <Text style={styles.userMeta}>
                {profile?.departments?.name ?? 'Sin departamento'} · {roleLabel} · Mi cuenta
              </Text>
            </Pressable>
            <Pressable onPress={() => signOut()} accessibilityRole="button" style={styles.mobileItem}>
              <Text style={styles.mobileText}>Salir</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.bar}>
      <View style={styles.inner}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
          <Text style={styles.brand}>Pagos 2027</Text>
          <View style={styles.nav}>
            {items.map((item) => (
              <Pressable
                key={item.href}
                accessibilityRole="link"
                onPress={() => router.push(item.href)}
                style={isActive(item.href) ? [styles.navItem, styles.navItemActive] : styles.navItem}
              >
                <Text style={isActive(item.href) ? [styles.navText, styles.navTextActive] : styles.navText}>{item.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          {bell}
          <Pressable accessibilityRole="link" onPress={() => router.push('/cuenta')} accessibilityLabel="Mi cuenta" style={styles.navItem}>
            <Text style={[styles.user, { textAlign: 'right' }]}>{profile?.full_name}</Text>
            <Text style={[styles.userMeta, { textAlign: 'right' }]}>
              {profile?.departments?.name ?? 'Sin departamento'} · {roleLabel}
            </Text>
          </Pressable>
          <Pressable onPress={() => signOut()} accessibilityRole="button" style={styles.navItem}>
            <Text style={styles.navText}>Salir</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

/** Banda visible mientras un administrador navega como otro usuario (modo dios, sólo pruebas). */
function GodModeBanner() {
  const { godOrigin, profile, isAdmin, isFinance } = useAuth();
  const [busy, setBusy] = useState(false);
  if (!godOrigin || !profile) return null;
  // Defensa adicional: si ya eres el usuario de origen, no hay nada a qué volver.
  if (godOrigin.email && godOrigin.email.toLowerCase() === (profile.email ?? '').toLowerCase()) return null;
  const role = isAdmin ? 'Administrador' : isFinance ? 'Finanzas' : 'Colaborador';
  const back = async () => {
    setBusy(true);
    try {
      await returnToOrigin();
      router.replace('/usuarios');
    } catch (e) {
      notify('Modo dios', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={styles.godBar} accessibilityRole="alert">
      <Text style={styles.godText}>
        ⚡ Modo dios · estás como <Text style={{ fontWeight: '800' }}>{profile.full_name}</Text> ({role} ·{' '}
        {profile.departments?.name ?? 'sin depto.'})
      </Text>
      <Pressable onPress={back} disabled={busy} accessibilityRole="button" style={styles.godButton}>
        <Text style={styles.godButtonText}>{busy ? 'Volviendo…' : `Volver a ${godOrigin.name}`}</Text>
      </Pressable>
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
      {profile ? <GodModeBanner /> : null}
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
  godBar: {
    backgroundColor: '#F2B134',
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  godText: { color: colors.ink, fontSize: 13, flexShrink: 1 },
  godButton: { backgroundColor: colors.ink, borderRadius: 8, paddingHorizontal: space.md, minHeight: 32, justifyContent: 'center' },
  godButtonText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  bar: { backgroundColor: colors.primary, paddingHorizontal: space.lg, paddingVertical: space.md, zIndex: 10 },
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
  bell: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.sm, minHeight: 44 },
  dot: { backgroundColor: '#F2B134', borderRadius: 999, minWidth: 20, paddingHorizontal: 5, alignItems: 'center' },
  dotText: { color: colors.ink, fontSize: 11, fontWeight: '800' },
  user: { color: '#fff', fontSize: 13, fontWeight: '600' },
  userMeta: { color: 'rgba(255,255,255,0.7)', fontSize: 12 },
  menuButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  menuIcon: { color: '#fff', fontSize: 22, fontWeight: '600' },
  mobileMenu: { width: '100%', maxWidth: 1040, alignSelf: 'center', marginTop: space.sm, gap: 2 },
  mobileItem: { minHeight: 44, justifyContent: 'center', paddingHorizontal: space.md, borderRadius: 8 },
  mobileText: { color: 'rgba(255,255,255,0.9)', fontSize: 16, fontWeight: '500' },
  mobileDivider: { height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.25)', marginVertical: space.sm },
});

export { AppErrorBoundary as ErrorBoundary } from '@/components/AppErrorBoundary';
