import { StyleSheet, Text, View } from 'react-native';
import { Card, Empty, ErrorBox, Loading, ProgressBar, Screen, Title } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { FISCAL_YEAR, useBudgetSummary, type BudgetRow } from '@/features/budget/api';
import { formatMoney, percent } from '@/lib/format';
import { toUserMessage } from '@/lib/supabase';
import { useResponsive } from '@/lib/responsive';
import { colors, space } from '@/theme';

const C = { exercised: colors.primary, committed: '#E0A33A' };

function Kpi({ label, value, tone }: { label: string; value: string; tone?: string }) {
  const { isPhone } = useResponsive();
  return (
    // Celular: 2 por fila; tablet/escritorio: 4 (o los que quepan).
    <Card style={isPhone ? { ...styles.kpi, ...styles.kpiPhone } : styles.kpi}>
      <Text style={styles.kpiLabel}>{label}</Text>
      <Text style={[styles.kpiValue, tone ? { color: tone } : null, isPhone && { fontSize: 17 }]} adjustsFontSizeToFit numberOfLines={1}>
        {value}
      </Text>
    </Card>
  );
}

function DepartmentCard({ row }: { row: BudgetRow }) {
  const { isDesktop } = useResponsive();
  const usedPct = percent(row.exercised, row.assigned);
  const committedPct = percent(row.committed, row.assigned);
  const overCommitted = row.exercised + row.committed > row.assigned;
  return (
    // Escritorio: 2 columnas; celular y tablet: una tarjeta a lo ancho.
    <Card style={isDesktop ? styles.dept : styles.deptFull}>
      <View style={styles.deptHeader}>
        <Text style={styles.deptName}>{row.department_name}</Text>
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
        <Metric label="Disponible" value={formatMoney(row.available)} strong tone={row.available < 0 ? colors.danger : colors.accent} />
      </View>
      <Text style={styles.deptFoot}>
        {row.paid_count} pago(s) registrados{overCommitted ? ' · ⚠ lo comprometido supera el disponible' : ''}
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

export default function BudgetScreen() {
  const { isFinance } = useAuth();
  const q = useBudgetSummary();

  if (q.isPending) return <Loading />;

  const rows = q.data ?? [];
  const totals = rows.reduce(
    (acc, r) => ({
      assigned: acc.assigned + r.assigned,
      exercised: acc.exercised + r.exercised,
      committed: acc.committed + r.committed,
      available: acc.available + r.available,
    }),
    { assigned: 0, exercised: 0, committed: 0, available: 0 },
  );

  return (
    <Screen>
      <Title
        subtitle={
          isFinance
            ? 'Asignado vs. ejercido vs. disponible por departamento. El gasto se refleja al confirmar cada pago.'
            : 'Presupuesto de tu departamento. El gasto se refleja cuando Finanzas confirma el pago.'
        }
      >
        Presupuesto {FISCAL_YEAR}
      </Title>
      {q.isError ? <ErrorBox message={toUserMessage(q.error)} onRetry={() => q.refetch()} /> : null}
      {rows.length === 0 && !q.isError ? (
        <Empty title="Sin presupuesto asignado" message="Pide a Finanzas que asigne el presupuesto de tu departamento." />
      ) : (
        <>
          {rows.length > 1 ? (
            <View style={styles.kpis}>
              <Kpi label="Asignado total" value={formatMoney(totals.assigned)} />
              <Kpi label="Ejercido" value={formatMoney(totals.exercised)} tone={C.exercised} />
              <Kpi label="En trámite" value={formatMoney(totals.committed)} tone="#A86400" />
              <Kpi label="Disponible" value={formatMoney(totals.available)} tone={colors.accent} />
            </View>
          ) : null}
          <View style={styles.depts}>
            {rows.map((r) => (
              <DepartmentCard key={r.department_id} row={r} />
            ))}
          </View>
          <Text style={styles.note}>
            Disponible = Asignado − Ejercido. "En trámite" son solicitudes enviadas o aprobadas aún no pagadas; se descuentan al validar
            nuevas solicitudes para evitar sobregiros.
          </Text>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  kpis: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginBottom: space.sm },
  kpi: { flexBasis: 200, flexGrow: 1, flexShrink: 1, marginBottom: 0 },
  kpiPhone: { flexBasis: '46%', minWidth: 0 },
  kpiLabel: { color: colors.muted, fontSize: 13 },
  kpiValue: { color: colors.ink, fontSize: 22, fontWeight: '800', marginTop: 4, fontVariant: ['tabular-nums'] },
  depts: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginTop: space.md },
  dept: { flexBasis: 0, flexGrow: 1, minWidth: 420, marginBottom: 0 },
  deptFull: { width: '100%', marginBottom: 0 },
  deptHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: space.md },
  deptName: { fontSize: 18, fontWeight: '700', color: colors.ink },
  deptPct: { color: colors.muted, fontSize: 13 },
  deptGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginTop: space.lg },
  deptFoot: { color: colors.subtle, fontSize: 12, marginTop: space.md },
  metricLabel: { color: colors.muted, fontSize: 12 },
  metricValue: { color: colors.ink, fontSize: 16, fontWeight: '600', marginTop: 2, fontVariant: ['tabular-nums'] },
  note: { color: colors.subtle, fontSize: 12, marginTop: space.lg },
});
