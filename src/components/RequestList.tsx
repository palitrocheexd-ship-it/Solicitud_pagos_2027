import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Card, Chips, Empty, ErrorBox, Field, Loading, StatusBadge } from '@/components/ui';
import { useRequestList, type RequestStatus } from '@/features/requests/api';
import { formatDate, formatMoney } from '@/lib/format';
import { toUserMessage } from '@/lib/supabase';
import { colors, space } from '@/theme';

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
          <Field label="Buscar por solicitante" value={searchInput} onChangeText={setSearchInput} placeholder="Nombre del colaborador" />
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
        <Card style={{ padding: 0 }}>
          {items.map((r, i) => (
            <Pressable
              key={r.id}
              accessibilityRole="link"
              onPress={() => router.push(`/solicitudes/${r.id}`)}
              style={({ pressed }) => [styles.item, i > 0 && styles.divider, pressed && { backgroundColor: '#F8F6F2' }]}
            >
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <Text style={styles.meta}>
                    #{r.folio} · {formatDate(r.created_at)} · Factura {r.invoice_number}
                  </Text>
                  {scope === 'all' ? (
                    <Text style={styles.requester} numberOfLines={1}>
                      Solicitó: {r.profiles?.full_name ?? '—'} · {r.departments?.name ?? ''}
                    </Text>
                  ) : null}
                  <Text style={styles.supplier} numberOfLines={1}>
                    {r.supplier_name}
                  </Text>
                  <Text style={styles.concept} numberOfLines={1}>
                    {r.concept}
                  </Text>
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
  item: { flexDirection: 'row', gap: space.md, padding: space.lg, alignItems: 'center', minHeight: 44 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  meta: { color: colors.subtle, fontSize: 12 },
  requester: { color: colors.primary, fontSize: 13, fontWeight: '600' },
  supplier: { color: colors.ink, fontSize: 15, fontWeight: '600' },
  concept: { color: colors.muted, fontSize: 13 },
  amount: { color: colors.ink, fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
