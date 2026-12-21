import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card, Empty, ErrorBox, Loading, Screen, Title } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { useMarkNotificationsRead, useNotifications } from '@/features/notifications/api';
import { formatDateTime } from '@/lib/format';
import { toUserMessage } from '@/lib/supabase';
import { colors, space } from '@/theme';

export default function NotificationsScreen() {
  const { profile } = useAuth();
  const q = useNotifications(profile?.id);
  const markRead = useMarkNotificationsRead();
  const unreadIds = (q.data ?? []).filter((n) => !n.read_at).map((n) => n.id);
  const unreadKey = unreadIds.join(',');

  // Al abrir la pantalla se marcan como leídas (se muestran resaltadas en esta visita).
  useEffect(() => {
    if (unreadKey) markRead.mutate(unreadKey.split(',').map(Number));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unreadKey]);

  if (q.isPending) return <Loading />;

  return (
    <Screen>
      <Title icon="bell" subtitle="Cambios de estatus de tus solicitudes y nuevas solicitudes por atender.">Avisos</Title>
      {q.isError ? <ErrorBox message={toUserMessage(q.error)} onRetry={() => q.refetch()} /> : null}
      {q.data && q.data.length === 0 ? (
        <Empty title="Sin avisos" message="Aquí verás las actualizaciones en tiempo real." />
      ) : (
        <Card style={{ padding: 0 }}>
          {q.data?.map((n, i) => (
            <Pressable
              key={n.id}
              onPress={() => n.request_id && router.push(`/solicitudes/${n.request_id}`)}
              style={[styles.item, i > 0 && styles.divider, !n.read_at && styles.unread]}
            >
              <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 220 }}>
                <Text style={styles.title}>{n.title}</Text>
                <Text style={styles.body}>{n.body}</Text>
              </View>
              <Text style={styles.date}>{formatDateTime(n.created_at)}</Text>
            </Pressable>
          ))}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  // flexWrap: en celular la fecha baja debajo del texto en vez de comprimirlo.
  item: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, padding: space.lg, minHeight: 44 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  unread: { backgroundColor: '#F1F5FA' },
  title: { fontWeight: '600', color: colors.ink },
  body: { color: colors.muted, marginTop: 2 },
  date: { color: colors.subtle, fontSize: 12 },
});
