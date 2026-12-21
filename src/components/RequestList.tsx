import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon, type IconName } from '@/components/Icon';
import { Button, Card, Chips, Empty, ErrorBox, Field, Loading, StatusBadge } from '@/components/ui';
import { useRequestList, type RequestStatus } from '@/features/requests/api';
import { formatDate, formatMoney } from '@/lib/format';
import { toUserMessage } from '@/lib/supabase';
import { colors, space, statusMeta } from '@/theme';

function Meta({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <View style={styles.metaItem}>
      <Icon name={icon} size={13} color={colors.subtle} />
      <Text style={styles.meta}>{children}</Text>
    </View>
  );
}

export const STATUS_FILTERS: { value: RequestStatus | 'todas'; label: string }[] = [
  { value: 'todas', label: 'Todas' },
  { value: 'enviada', label: 'Enviadas' },
  { value: 'preaprobada', label: 'Por autorizar' },
  { value: 'aprobada', label: 'Por pagar' },
  { value: 'pagada', label: 'Pagadas' },
  { value: 'rechazada', label: 'Rechazadas' },
  { value: 'cancelada', label: 'Canceladas' },
];

type Props = {
  scope: 'mine' | 'all';
  userId?: string;
  status: RequestStatus | 'todas';
  onStatusChange: (s: RequestStatus | 'todas') => void;
  emptyAction?: ReactNode;
};

export function RequestList({ scope, userId, status, onStatusChange, emptyAction }: Props) {
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  // Debounce: consulta 350 ms después de dejar de escribir.
  useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput), 350);
    return () => clearTimeout(t);
  }, [searchInput]);
  const query = useRequestList(scope, status, userId, scope === 'all' ? search : '');
  const items = query.data?.pages.flat() ?? [];

  return (
    <View>
      {scope === 'all' ? (
        <View style={{ maxWidth: 420 }}>
          <Field icon="search" label="Buscar por solicitante" value={searchInput} onChangeText={setSearchInput} placeholder="Nombre del colaborador" />
        </View>
      ) : null}
      <View style={{ marginBottom: space.md }}>
        <Chips options={STATUS_FILTERS} value={status} onChange={onStatusChange} />
      </View>
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <ErrorBox message={toUserMessage(query.error)} onRetry={() => query.refetch()} />
      ) : items.length === 0 ? (
        <Empty
          title="No hay solicitudes"
          message={search ? 'Ningún solicitante coincide con la búsqueda.' : status === 'todas' ? 'Aún no se han registrado solicitudes.' : 'No hay solicitudes con este estatus.'}
          action={emptyAction}
        />
      ) : (
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          {items.map((r, i) => (
            <Pressable
              key={r.id}
              accessibilityRole="link"
              onPress={() => router.push(`/solicitudes/${r.id}`)}
              style={({ pressed }) => [styles.item, i > 0 && styles.divider, pressed && { backgroundColor: '#F1F5FA' }]}
            >
                <View style={[styles.stripe, { backgroundColor: statusMeta[r.status].fg }]} />
                <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                  <View style={styles.metaRow}>
                    <Text style={styles.folio}>#{r.folio}</Text>
                    <Meta icon="calendar">{formatDate(r.created_at)}</Meta>
                    <Meta icon="receipt">Factura {r.invoice_number}</Meta>
                  </View>
                  <Text style={styles.supplier} numberOfLines={1}>
                    {r.supplier_name}
                  </Text>
                  <Text style={styles.concept} numberOfLines={1}>
                    {r.concept}
                  </Text>
                  {scope === 'all' ? (
                    <View style={styles.requesterRow}>
                      <Icon name="user" size={13} color={colors.primary} />
                      <Text style={styles.requester} numberOfLines={1}>
                        {r.profiles?.full_name ?? '—'}
                      </Text>
                      {r.departments?.name ? (
                        <>
                          <Icon name="building" size={13} color={colors.primary} />
                          <Text style={styles.requester} numberOfLines={1}>
                            {r.departments.name}
                          </Text>
                        </>
                      ) : null}
                    </View>
                  ) : null}
                </View>
                <View style={{ alignItems: 'flex-end', gap: 6 }}>
                  <Text style={styles.amount}>{formatMoney(r.total)}</Text>
                  <StatusBadge status={r.status} />
                </View>
            </Pressable>
          ))}
        </Card>
      )}
      {query.hasNextPage ? (
        <Button
          label="Cargar más"
          variant="secondary"
          loading={query.isFetchingNextPage}
          onPress={() => query.fetchNextPage()}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', gap: space.md, paddingVertical: 14, paddingRight: space.lg, paddingLeft: space.lg + 4, alignItems: 'center', minHeight: 44 },
  stripe: { position: 'absolute', left: 0, top: 10, bottom: 10, width: 4, borderTopRightRadius: 4, borderBottomRightRadius: 4 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.md, rowGap: 2 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  folio: { color: colors.primary, fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
  meta: { color: colors.subtle, fontSize: 12 },
  requesterRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2, flexWrap: 'wrap' },
  requester: { color: colors.primary, fontSize: 13, fontWeight: '600', marginRight: 6 },
  supplier: { color: colors.ink, fontSize: 16, fontWeight: '700', letterSpacing: -0.2 },
  concept: { color: colors.muted, fontSize: 13 },
  amount: { color: colors.ink, fontSize: 17, fontWeight: '800', fontVariant: ['tabular-nums'], letterSpacing: -0.3 },
});
