import { Link, Stack, usePathname } from 'expo-router';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useAuth } from '@/features/auth/AuthProvider';
import { useNotifications, useNotificationsRealtime } from '@/features/notifications/api';
import { colors, space } from '@/theme';

type NavItem = { href: '/solicitudes' | '/bandeja' | '/presupuesto' | '/notificaciones'; label: string };

function TopBar() {
  const { profile, isFinance, signOut } = useAuth();
  const pathname = usePathname();
  const { width } = useWindowDimensions();
  useNotificationsRealtime(profile?.id);
  const notifications = useNotifications(profile?.id);
  const unread = notifications.data?.filter((n) => !n.read_at).length ?? 0;
  const compact = width < 720;

  const items: NavItem[] = isFinance
    ? [
        { href: '/bandeja', label: 'Bandeja' },
        { href: '/presupuesto', label: 'Presupuesto' },
        { href: '/solicitudes', label: 'Mis solicitudes' },
      ]
    : [
        { href: '/solicitudes', label: 'Mis solicitudes' },
        { href: '/presupuesto', label: 'Presupuesto' },
      ];

  return (
    <View style={styles.bar}>
      <View style={[styles.inner, compact && { flexWrap: 'wrap' }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg, flexWrap: 'wrap' }}>
          <Text style={styles.brand}>Pagos 2027</Text>
          <View style={styles.nav}>
            {items.map((item) => {
              const active = pathname.startsWith(item.href);
              return (
                <Link key={item.href} href={item.href} asChild>
                  <Pressable style={[styles.navItem, active && styles.navItemActive]}>
                    <Text style={[styles.navText, active && styles.navTextActive]}>{item.label}</Text>
                  </Pressable>
                </Link>
              );
            })}
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <Link href="/notificaciones" asChild>
            <Pressable accessibilityLabel={`Notificaciones, ${unread} sin leer`} style={styles.bell}>
              <Text style={styles.navText}>Avisos</Text>
              {unread > 0 ? (
                <View style={styles.dot}>
                  <Text style={styles.dotText}>{unread > 9 ? '9+' : unread}</Text>
                </View>
              ) : null}
            </Pressable>
          </Link>
          {!compact ? (
            <View>
              <Text style={styles.user}>{profile?.full_name}</Text>
              <Text style={styles.userMeta}>
                {profile?.departments?.name ?? 'Sin departamento'} · {isFinance ? 'Finanzas' : 'Colaborador'}
              </Text>
            </View>
          ) : null}
          <Pressable onPress={signOut} accessibilityRole="button" style={styles.navItem}>
            <Text style={styles.navText}>Salir</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

export default function AppLayout() {
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <TopBar />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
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
