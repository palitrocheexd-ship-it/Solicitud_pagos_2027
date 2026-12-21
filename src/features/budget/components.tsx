import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon, type IconName } from '@/components/Icon';
import { Button, Card, Chips, Empty, ErrorBox, Loading, ProgressBar, SectionLabel, StatusBadge } from '@/components/ui';
import { STATUS_FILTERS } from '@/components/RequestList';
import {
  useBudgetBreakdown,
  useDepartmentRequests,
  useStatusSummary,
  type BreakdownRow,
  type BudgetRow,
  type RequestStatus,
} from '@/features/budget/api';
import { useFiscalYears } from '@/features/settings/api';
import { formatDate, formatMoney, percent } from '@/lib/format';
import { useResponsive } from '@/lib/responsive';
import { toUserMessage } from '@/lib/supabase';
import { colors, space, statusMeta } from '@/theme';

export const C = { exercised: colors.primary, committed: '#E0A33A' };

export function Kpi({ label, value, tone, icon }: { label: string; value: string; tone?: string; icon?: IconName }) {
  const { isPhone } = useResponsive();
  return (
    // Celular: 2 por fila; tablet/escritorio: 4 (o los que quepan).
    <Card style={isPhone ? { ...styles.kpi, ...styles.kpiPhone } : styles.kpi}>
      <View style={styles.kpiHead}>
        {icon ? (
          <View style={[styles.kpiIcon, { backgroundColor: `${tone ?? colors.primary}1A` }]}>
            <Icon name={icon} size={16} color={tone ?? colors.primary} />
          </View>
        ) : null}
        <Text style={styles.kpiLabel}>{label}</Text>
      </View>
      <Text
        style={[styles.kpiValue, tone ? { color: tone } : null, isPhone && { fontSize: 17 }]}
        adjustsFontSizeToFit
        numberOfLines={1}
      >
        {value}
      </Text>
    </Card>
  );
}

function Metric({ label, value, dot, strong, tone }: { label: string; value: string; dot?: string; strong?: boolean; tone?: string }) {
  return (
    <View style={{ flexBasis: 120, flexGrow: 1, flexShrink: 1, minWidth: 120 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {dot ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: dot }} /> : null}
        <Text style={styles.metricLabel}>{label}</Text>
      </View>
      <Text style={[styles.metricValue, strong && { fontWeight: '800' }, tone ? { color: tone } : null]}>{value}</Text>
    </View>
  );
}

/** Selector de ejercicio fiscal: los años con presupuesto más el vigente. */
export function YearPicker({ value, onChange }: { value: number; onChange: (year: number) => void }) {
  const years = useFiscalYears();
  const list = years.data && years.data.length > 0 ? years.data : [value];
  if (list.length < 2) return null;
  return (
    <View style={{ marginBottom: space.md }}>
      <Chips options={list.map((y) => ({ value: y, label: String(y) }))} value={value} onChange={onChange} />
    </View>
  );
}

/** Tarjeta Asignado vs. Ejercido vs. En trámite vs. Disponible de un departamento. */
export function DepartmentCard({ row, onOpen, wide }: { row: BudgetRow; onOpen?: () => void; wide?: boolean }) {
  const { isDesktop } = useResponsive();
  const usedPct = percent(row.exercised, row.assigned);
  const committedPct = percent(row.committed, row.assigned);
  // Disponible real para nuevas solicitudes (lo que valida la BD): Asignado − Ejercido − En trámite.
  // Redondeo a centavos: evita que 800000 − 558929.96 − 241070.04 dé 1e-10 en punto flotante.
  const free = Math.round((row.assigned - row.exercised - row.committed) * 100) / 100;
  const overCommitted = free < 0;
  const exhausted = free <= 0;
  return (
    // Escritorio: 2 columnas; celular y tablet (o wide): a lo ancho.
    <Card style={isDesktop && !wide ? styles.dept : styles.deptFull}>
      <View style={styles.deptHeader}>
        <View style={styles.deptTitle}>
          <Icon name="building" size={18} color={colors.primary} />
          <Text style={styles.deptName}>{row.department_name}</Text>
        </View>
        <Text style={styles.deptPct}>{usedPct.toFixed(1)}% ejercido</Text>
      </View>
      <ProgressBar
        segments={[
          { pct: usedPct, color: C.exercised },
          { pct: Math.min(committedPct, 100 - usedPct), color: C.committed },
        ]}
      />
      <View style={styles.deptGrid}>
        <Metric label="Asignado" value={formatMoney(row.assigned)} />
        <Metric label="Ejercido" value={formatMoney(row.exercised)} dot={C.exercised} />
        <Metric label="En trámite" value={formatMoney(row.committed)} dot={C.committed} />
        <Metric label="Disponible" value={formatMoney(free)} strong tone={exhausted ? colors.danger : colors.accent} />
      </View>
      <View style={styles.deptFootRow}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
        {exhausted ? <Icon name="alert" size={15} color={colors.danger} /> : null}
        <Text style={[styles.deptFoot, exhausted && { color: colors.danger }]}>
          {row.paid_count} pago(s) registrados
          {overCommitted ? ' · Lo comprometido supera el asignado' : exhausted ? ' · Presupuesto agotado: no admite nuevas solicitudes' : ''}
        </Text>
        </View>
        {onOpen ? <Button label="Ver desglose" icon="chart" variant="ghost" compact onPress={onOpen} /> : null}
      </View>
    </Card>
  );
}

/** Conteo y monto de solicitudes por estatus. */
export function StatusSummary({ departmentId, year }: { departmentId?: number; year?: number }) {
  const q = useStatusSummary(departmentId, year);
  const { isPhone } = useResponsive();
  if (q.isPending) return <Loading />;
  if (q.isError) return <ErrorBox message={toUserMessage(q.error)} onRetry={() => q.refetch()} />;
  const byStatus = new Map(q.data.map((r) => [r.status, r]));
  const order: RequestStatus[] = ['enviada', 'preaprobada', 'aprobada', 'pagada', 'rechazada', 'cancelada'];
  return (
    <View style={styles.statusGrid}>
      {order.map((s) => {
        const r = byStatus.get(s);
        const meta = statusMeta[s];
        return (
          <View key={s} style={[styles.statusCell, isPhone && styles.statusCellPhone, { backgroundColor: meta.bg }]}>
            <View style={styles.statusHead}>
              <Icon name={meta.icon} size={14} color={meta.fg} strokeWidth={2.2} />
              <Text style={[styles.statusLabel, { color: meta.fg, flexShrink: 1 }]}>{meta.label}</Text>
            </View>
            <Text style={[styles.statusCount, { color: meta.fg }]}>{r?.request_count ?? 0}</Text>
            <Text style={[styles.statusAmount, { color: meta.fg }]}>{formatMoney(r?.amount ?? 0)}</Text>
          </View>
        );
      })}
    </View>
  );
}

/**
 * Desglose por partida: cuánto se ha ejercido (pagado) y cuánto está en trámite en cada partida.
 * La barra muestra la proporción respecto al asignado del departamento.
 */
export function BreakdownList({
  departmentId,
  assignedByDepartment,
  showDepartment,
  year,
}: {
  departmentId?: number;
  assignedByDepartment: Map<number, number>;
  showDepartment?: boolean;
  year?: number;
}) {
  const q = useBudgetBreakdown(departmentId, year);
  const [onlyWithMovements, setOnlyWithMovements] = useState(true);
  if (q.isPending) return <Loading />;
  if (q.isError) return <ErrorBox message={toUserMessage(q.error)} onRetry={() => q.refetch()} />;

  const rows = q.data
    .filter((r) => !onlyWithMovements || r.request_count > 0)
    .sort((a, b) => b.exercised + b.committed - (a.exercised + a.committed) || a.item_code.localeCompare(b.item_code));

  return (
    <Card style={{ padding: 0 }}>
      <View style={styles.breakHeader}>
        <SectionLabel icon="layers">Desglose por cuenta presupuestal</SectionLabel>
        <Chips
          options={[
            { value: 'mov', label: 'Con movimientos' },
            { value: 'all', label: 'Todas las cuentas' },
          ]}
          value={onlyWithMovements ? 'mov' : 'all'}
          onChange={(v) => setOnlyWithMovements(v === 'mov')}
        />
      </View>
      {rows.length === 0 ? (
        <View style={{ padding: space.lg }}>
          <Text style={{ color: colors.muted }}>Aún no hay solicitudes registradas en ninguna cuenta.</Text>
        </View>
      ) : (
        rows.map((r, i) => <BreakdownRowView key={`${r.department_id}-${r.budget_item_id}`} row={r} first={i === 0} assigned={assignedByDepartment.get(r.department_id) ?? 0} showDepartment={showDepartment} />)
      )}
    </Card>
  );
}

function BreakdownRowView({ row, first, assigned, showDepartment }: { row: BreakdownRow; first: boolean; assigned: number; showDepartment?: boolean }) {
  const exPct = percent(row.exercised, assigned);
  const coPct = percent(row.committed, assigned);
  return (
    <View style={[styles.breakRow, !first && styles.divider]}>
      <View style={styles.breakTop}>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 200 }}>
          <Text style={styles.breakName}>
            {row.item_code} · {row.item_name}
          </Text>
          <Text style={styles.breakMeta}>
            {showDepartment ? `${row.department_name} · ` : ''}
            {row.request_count} solicitud(es) · {row.paid_count} pagada(s) · {row.in_process_count} en trámite
          </Text>
        </View>
        <View style={styles.breakAmounts}>
          <Amount label="Ejercido" value={row.exercised} color={C.exercised} />
          <Amount label="En trámite" value={row.committed} color="#A86400" />
        </View>
      </View>
      <View style={{ marginTop: space.sm }}>
        <ProgressBar
          segments={[
            { pct: exPct, color: C.exercised },
            { pct: Math.min(coPct, 100 - exPct), color: C.committed },
          ]}
        />
        <Text style={styles.breakPct}>{(exPct + coPct).toFixed(2)}% del presupuesto del área</Text>
      </View>
    </View>
  );
}

function Amount({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <View style={{ alignItems: 'flex-end', minWidth: 110 }}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={[styles.amountValue, { color }]}>{formatMoney(value)}</Text>
    </View>
  );
}

/** Solicitudes que han tomado (pagadas) o comprometen (en trámite) el presupuesto del departamento. */
export function DepartmentRequests({
  departmentId,
  canOpen,
  header,
  year,
}: {
  departmentId: number;
  canOpen: (requesterId: string) => boolean;
  header?: ReactNode;
  year?: number;
}) {
  const [status, setStatus] = useState<RequestStatus | 'todas'>('todas');
  const q = useDepartmentRequests(departmentId, status, year);
  const { isPhone } = useResponsive();
  const items = q.data?.pages.flat() ?? [];

  return (
    <View>
      {header}
      <View style={{ marginBottom: space.md }}>
        <Chips options={STATUS_FILTERS} value={status} onChange={setStatus} />
      </View>
      {q.isPending ? (
        <Loading />
      ) : q.isError ? (
        <ErrorBox message={toUserMessage(q.error)} onRetry={() => q.refetch()} />
      ) : items.length === 0 ? (
        <Empty title="Sin solicitudes" message="No hay solicitudes con este estatus en el área." />
      ) : (
        <Card style={{ padding: 0 }}>
          {items.map((r, i) => {
            const clickable = canOpen(r.requester_id);
            return (
              <Pressable
                key={r.id}
                disabled={!clickable}
                accessibilityRole={clickable ? 'link' : undefined}
                onPress={() => router.push(`/solicitudes/${r.id}`)}
                style={({ pressed }) => [styles.reqRow, i > 0 && styles.divider, pressed && clickable && { backgroundColor: '#F1F5FA' }]}
              >
                <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: isPhone ? 180 : 260, minWidth: 0, gap: 2 }}>
                  <Text style={styles.reqMeta}>
                    #{r.folio} · {formatDate(r.created_at)} · {r.item_code} {r.item_name}
                  </Text>
                  <Text style={styles.reqRequester} numberOfLines={1}>
                    Solicitó: {r.requester_name}
                  </Text>
                  <Text style={styles.reqSupplier} numberOfLines={1}>
                    {r.supplier_name}
                  </Text>
                  <Text style={styles.reqConcept} numberOfLines={2}>
                    {r.concept}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 6 }}>
                  <Text style={styles.reqAmount}>{formatMoney(r.total)}</Text>
                  <StatusBadge status={r.status} />
                  {r.paid_at ? <Text style={styles.reqMeta}>Pagada {formatDate(r.paid_at)}</Text> : null}
                </View>
              </Pressable>
            );
          })}
        </Card>
      )}
      {q.hasNextPage ? (
        <Button label="Cargar más" variant="secondary" loading={q.isFetchingNextPage} onPress={() => q.fetchNextPage()} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  kpiHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: 6 },
  kpiIcon: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  statusHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  deptTitle: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexShrink: 1 },
  kpi: { flexBasis: 200, flexGrow: 1, flexShrink: 1, marginBottom: 0 },
  kpiPhone: { flexBasis: '46%', minWidth: 0 },
  kpiLabel: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  kpiValue: { color: colors.ink, fontSize: 22, fontWeight: '800', marginTop: 4, fontVariant: ['tabular-nums'] },
  dept: { flexBasis: 0, flexGrow: 1, minWidth: 420, marginBottom: 0 },
  deptFull: { width: '100%', marginBottom: 0 },
  deptHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: space.md },
  deptName: { fontSize: 18, fontWeight: '700', color: colors.ink },
  deptPct: { color: colors.muted, fontSize: 13 },
  deptGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginTop: space.lg },
  deptFootRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', marginTop: space.md, gap: space.sm },
  deptFoot: { color: colors.subtle, fontSize: 12, flexShrink: 1 },
  metricLabel: { color: colors.muted, fontSize: 12 },
  metricValue: { color: colors.ink, fontSize: 16, fontWeight: '600', marginTop: 2, fontVariant: ['tabular-nums'] },
  statusGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.md },
  statusCell: { flexGrow: 1, flexBasis: 150, borderRadius: 12, padding: space.md },
  statusCellPhone: { flexBasis: '46%' },
  statusLabel: { fontSize: 12, fontWeight: '700' },
  statusCount: { fontSize: 22, fontWeight: '800', marginTop: 2 },
  statusAmount: { fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },
  breakHeader: { padding: space.lg, paddingBottom: space.sm, gap: space.sm },
  breakRow: { paddingHorizontal: space.lg, paddingVertical: space.md },
  breakTop: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, alignItems: 'flex-start' },
  breakName: { fontSize: 15, fontWeight: '700', color: colors.ink },
  breakMeta: { fontSize: 12, color: colors.muted, marginTop: 2 },
  breakAmounts: { flexDirection: 'row', gap: space.lg },
  breakPct: { fontSize: 11, color: colors.subtle, marginTop: 4 },
  amountValue: { fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  reqRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, padding: space.lg, alignItems: 'flex-start' },
  reqMeta: { color: colors.subtle, fontSize: 12 },
  reqRequester: { color: colors.primary, fontSize: 13, fontWeight: '600' },
  reqSupplier: { color: colors.ink, fontSize: 15, fontWeight: '600' },
  reqConcept: { color: colors.muted, fontSize: 13 },
  reqAmount: { color: colors.ink, fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
