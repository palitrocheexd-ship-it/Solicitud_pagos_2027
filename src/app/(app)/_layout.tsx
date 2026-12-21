import { Stack, router, usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChangePasswordForm } from '@/components/ChangePasswordForm';
import { Guilloche } from '@/components/Guilloche';
import { Icon, type IconName } from '@/components/Icon';
import { Card, Loading, Screen, Title } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { IDLE_MINUTES, useIdleLogout } from '@/features/auth/useIdleLogout';
import { useNotifications, useNotificationsRealtime } from '@/features/notifications/api';
import { useBranding } from '@/features/settings/api';
import { useResponsive } from '@/lib/responsive';
import { colors, space } from '@/theme';

type NavItem = {
  href: '/solicitudes' | '/bandeja' | '/presupuesto' | '/usuarios' | '/configuracion' | '/ayuda';
  label: string;
  icon: IconName;
};

const initials = (name?: string | null) =>
  (name ?? '')
    .split(/\s+/)
    .filter((w) => w && !/^\(/.test(w))
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('') || '·';

function TopBar() {
  const { profile, isFinance, isAdmin, signOut } = useAuth();
  const pathname = usePathname();
  // Con iconos y textos, el menú completo necesita ~1180 px; debajo se usa el menú desplegable.
  const { width } = useResponsive();
  const isCompact = width < 1180;
  const showName = width >= 1480;
  const [menuOpen, setMenuOpen] = useState(false);
  useNotificationsRealtime(profile?.id);
  const notifications = useNotifications(profile?.id);
  const unread = notifications.data?.filter((n) => !n.read_at).length ?? 0;
  const branding = useBranding();
  const roleLabel = isAdmin ? 'Administrador' : isFinance ? 'Finanzas' : 'Colaborador';

  // Al cambiar de pantalla (o pasar a escritorio) se cierra el menú móvil.
  useEffect(() => setMenuOpen(false), [pathname, isCompact]);

  const items: NavItem[] = [
    ...(isFinance ? [{ href: '/bandeja' as const, label: 'Bandeja', icon: 'inbox' as const }] : []),
    { href: '/solicitudes', label: 'Mis solicitudes', icon: 'file' },
    { href: '/presupuesto', label: 'Dashboard', icon: 'chart' },
    ...(isAdmin
      ? [
          { href: '/usuarios' as const, label: 'Usuarios', icon: 'users' as const },
          { href: '/configuracion' as const, label: 'Configuración', icon: 'sliders' as const },
        ]
      : []),
    { href: '/ayuda', label: 'Ayuda', icon: 'help' },
  ];
  const brand = branding.data?.company_name ?? '';
  // En el detalle de una solicitud, Finanzas viene de la Bandeja; el colaborador, de Mis solicitudes.
  const inDetail = /^\/solicitudes\/(?!nueva)/.test(pathname);
  const isActive = (href: NavItem['href']) =>
    inDetail ? href === (isFinance ? '/bandeja' : '/solicitudes') : pathname.startsWith(href);

  const brandMark = (
    <View style={styles.brandRow}>
      <View style={styles.brandMark}>
        <Icon name="receipt" size={18} color="#fff" />
      </View>
      <Text style={styles.brand} numberOfLines={1}>
        {brand}
      </Text>
    </View>
  );

  const bell = (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push('/notificaciones')}
      accessibilityLabel={`Avisos, ${unread} sin leer`}
      style={({ pressed }) => [styles.iconButton, pathname.startsWith('/notificaciones') && styles.navItemActive, pressed && styles.pressed]}
    >
      <Icon name="bell" size={20} color="#fff" />
      {unread > 0 ? (
        <View style={styles.dot}>
          <Text style={styles.dotText}>{unread > 9 ? '9+' : unread}</Text>
        </View>
      ) : null}
    </Pressable>
  );

  const avatar = <View style={styles.avatar}><Text style={styles.avatarText}>{initials(profile?.full_name)}</Text></View>;

  if (isCompact) {
    // Celular y tablet: marca + avisos + botón de menú; el menú se despliega a lo ancho.
    return (
      <View style={styles.bar}>
        <Guilloche />
        <View style={styles.inner}>
          {brandMark}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
            {bell}
            <Pressable
              onPress={() => setMenuOpen((v) => !v)}
              accessibilityRole="button"
              accessibilityLabel={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
              accessibilityState={{ expanded: menuOpen }}
              style={[styles.iconButton, menuOpen && styles.navItemActive]}
            >
              <Icon name={menuOpen ? 'close' : 'menu'} size={22} color="#fff" />
            </Pressable>
          </View>
        </View>
        {menuOpen ? (
          <View style={styles.mobileMenu}>
            {items.map((item) => {
              const active = isActive(item.href);
              return (
                <Pressable
                  key={item.href}
                  accessibilityRole="link"
                  onPress={() => router.push(item.href)}
                  style={active ? [styles.mobileItem, styles.navItemActive] : styles.mobileItem}
                >
                  <Icon name={item.icon} size={20} color={active ? '#fff' : 'rgba(255,255,255,0.75)'} />
                  <Text style={active ? [styles.mobileText, styles.navTextActive] : styles.mobileText}>{item.label}</Text>
                </Pressable>
              );
            })}
            <View style={styles.mobileDivider} />
            <Pressable accessibilityRole="link" onPress={() => router.push('/cuenta')} style={styles.mobileItem}>
              {avatar}
              <View style={{ flexShrink: 1 }}>
                <Text style={styles.user}>{profile?.full_name}</Text>
                <Text style={styles.userMeta}>
                  {profile?.departments?.name ?? 'Sin área'} · {roleLabel} · Mi cuenta
                </Text>
              </View>
            </Pressable>
            <Pressable onPress={() => signOut()} accessibilityRole="button" style={styles.mobileItem}>
              <Icon name="logout" size={20} color="rgba(255,255,255,0.75)" />
              <Text style={styles.mobileText}>Salir</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.bar}>
      <Guilloche />
      <View style={styles.inner}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg, flexShrink: 1 }}>
          <View style={{ flexShrink: 0, maxWidth: 240 }}>{brandMark}</View>
          <View style={styles.nav}>
            {items.map((item) => {
              const active = isActive(item.href);
              return (
                <Pressable
                  key={item.href}
                  accessibilityRole="link"
                  onPress={() => router.push(item.href)}
                  style={({ pressed }) => [styles.navItem, active && styles.navItemActive, pressed && styles.pressed]}
                >
                  <Icon name={item.icon} size={17} color={active ? '#fff' : 'rgba(255,255,255,0.7)'} />
                  <Text style={active ? [styles.navText, styles.navTextActive] : styles.navText}>{item.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          {bell}
          <Pressable
            accessibilityRole="link"
            onPress={() => router.push('/cuenta')}
            accessibilityLabel={`Mi cuenta: ${profile?.full_name ?? ''}, ${roleLabel}`}
            style={({ pressed }) => [styles.account, pathname.startsWith('/cuenta') && styles.navItemActive, pressed && styles.pressed]}
          >
            {showName ? (
              <View>
                <Text style={[styles.user, { textAlign: 'right' }]} numberOfLines={1}>
                  {profile?.full_name}
                </Text>
                <Text style={[styles.userMeta, { textAlign: 'right' }]} numberOfLines={1}>
                  {profile?.departments?.name ?? 'Sin área'} · {roleLabel}
                </Text>
              </View>
            ) : null}
            {avatar}
          </Pressable>
          <Pressable
            onPress={() => signOut()}
            accessibilityRole="button"
            accessibilityLabel="Salir"
            style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
          >
            <Icon name="logout" size={20} color="rgba(255,255,255,0.85)" />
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
        <Title icon="lock" subtitle="Tu cuenta tiene una contraseña temporal. Crea una propia para continuar.">Cambia tu contraseña</Title>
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
  bar: {
    backgroundColor: colors.primaryDeep,
    paddingHorizontal: space.lg,
    paddingVertical: 10,
    zIndex: 10,
    overflow: 'hidden',
    borderBottomWidth: 3,
    borderBottomColor: colors.signal,
  },
  inner: {
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: space.md,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  brandMark: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.signal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: { color: '#fff', fontWeight: '800', fontSize: 17, letterSpacing: -0.3, flexShrink: 1, minWidth: 60, maxWidth: 240 },
  nav: { flexDirection: 'row', gap: 2, flexWrap: 'wrap' },
  navItem: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 11, minHeight: 38, borderRadius: 10 },
  navItemActive: { backgroundColor: 'rgba(255,255,255,0.14)' },
  pressed: { backgroundColor: 'rgba(255,255,255,0.1)' },
  navText: { color: 'rgba(255,255,255,0.78)', fontSize: 14, fontWeight: '500' },
  navTextActive: { color: '#fff', fontWeight: '700' },
  iconButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  dot: {
    position: 'absolute',
    top: 4,
    right: 3,
    backgroundColor: '#F2B134',
    borderRadius: 999,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.primaryDeep,
  },
  dotText: { color: colors.ink, fontSize: 10, fontWeight: '800' },
  account: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 10, paddingRight: 4, minHeight: 44, borderRadius: 12 },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.primaryDeep, fontWeight: '800', fontSize: 13 },
  user: { color: '#fff', fontSize: 13, fontWeight: '600', maxWidth: 180 },
  userMeta: { color: 'rgba(255,255,255,0.65)', fontSize: 12, maxWidth: 180 },
  mobileMenu: { width: '100%', maxWidth: 1120, alignSelf: 'center', marginTop: space.sm, gap: 2, paddingBottom: space.xs },
  mobileItem: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48, paddingHorizontal: space.md, borderRadius: 10 },
  mobileText: { color: 'rgba(255,255,255,0.9)', fontSize: 16, fontWeight: '500' },
  mobileDivider: { height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.25)', marginVertical: space.sm },
});

export { AppErrorBoundary as ErrorBoundary } from '@/components/AppErrorBoundary';
