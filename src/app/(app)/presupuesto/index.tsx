import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Empty, ErrorBox, Loading, Screen, SectionLabel, Title } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { FISCAL_YEAR, useBudgetSummary } from '@/features/budget/api';
import { BreakdownList, DepartmentCard, DepartmentRequests, Kpi, StatusSummary, C } from '@/features/budget/components';
import { formatMoney } from '@/lib/format';
import { toUserMessage } from '@/lib/supabase';
import { colors, space } from '@/theme';

/**
 * Dashboard presupuestal 2027.
 * Finanzas/admin: vista global de todos los departamentos con acceso al desglose de cada uno.
 * Colaborador: el desglose completo de su propio departamento.
 */
export default function BudgetDashboardScreen() {
  const { isFinance, profile } = useAuth();
  const q = useBudgetSummary();

  if (q.isPending || !profile) return <Loading />;
  const rows = q.data ?? [];
  const assignedByDepartment = new Map(rows.map((r) => [r.department_id, r.assigned]));

  if (!isFinance) {
    const mine = rows[0];
    return (
      <Screen>
        <Title subtitle="Presupuesto de tu departamento y las solicitudes que lo afectan. El gasto se refleja cuando Finanzas confirma el pago.">
          Dashboard {FISCAL_YEAR}
        </Title>
        {q.isError ? <ErrorBox message={toUserMessage(q.error)} onRetry={() => q.refetch()} /> : null}
        {!mine ? (
          <Empty title="Sin presupuesto asignado" message="Pide a Finanzas que asigne el presupuesto de tu departamento." />
        ) : (
          <>
            <DepartmentCard row={mine} wide />
            <SectionLabel>Solicitudes por estatus</SectionLabel>
            <StatusSummary departmentId={mine.department_id} />
            <BreakdownList departmentId={mine.department_id} assignedByDepartment={assignedByDepartment} />
            <SectionLabel>Solicitudes del departamento</SectionLabel>
            <DepartmentRequests departmentId={mine.department_id} canOpen={(requesterId) => requesterId === profile.id} />
          </>
        )}
      </Screen>
    );
  }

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
      <Title subtitle="Asignado vs. ejercido vs. disponible por departamento, desglose por partida y solicitudes que afectan cada presupuesto.">
        Dashboard presupuestal {FISCAL_YEAR}
      </Title>
      {q.isError ? <ErrorBox message={toUserMessage(q.error)} onRetry={() => q.refetch()} /> : null}
      {rows.length === 0 ? (
        <Empty title="Sin presupuestos" message="Aún no hay presupuestos asignados para el ejercicio." />
      ) : (
        <>
          <View style={styles.kpis}>
            <Kpi label="Asignado total" value={formatMoney(totals.assigned)} />
            <Kpi label="Ejercido" value={formatMoney(totals.exercised)} tone={C.exercised} />
            <Kpi label="En trámite" value={formatMoney(totals.committed)} tone="#A86400" />
            <Kpi label="Disponible" value={formatMoney(totals.assigned - totals.exercised - totals.committed)} tone={colors.accent} />
          </View>

          <SectionLabel>Solicitudes por estatus · todos los departamentos</SectionLabel>
          <StatusSummary />

          <SectionLabel>Presupuesto por departamento</SectionLabel>
          <View style={styles.depts}>
            {rows.map((r) => (
              <DepartmentCard
                key={r.department_id}
                row={r}
                onOpen={() => router.push({ pathname: '/presupuesto/[departamento]', params: { departamento: String(r.department_id) } })}
              />
            ))}
          </View>

          <View style={{ height: space.lg }} />
          <BreakdownList assignedByDepartment={assignedByDepartment} showDepartment />

          <Text style={styles.note}>
            Ejercido = pagos confirmados por Finanzas. En trámite = solicitudes enviadas o aprobadas aún no pagadas (se descuentan al
            validar nuevas solicitudes para evitar sobregiros). Disponible = Asignado − Ejercido − En trámite (lo que aún se puede solicitar).
          </Text>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  kpis: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginBottom: space.md },
  depts: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  note: { color: colors.subtle, fontSize: 12, marginTop: space.lg },
});
