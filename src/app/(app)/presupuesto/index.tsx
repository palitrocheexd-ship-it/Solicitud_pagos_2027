import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Empty, ErrorBox, Loading, Screen, SectionLabel, Title } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { useBudgetBreakdown, useBudgetSummary } from '@/features/budget/api';
import { BreakdownList, DepartmentCard, DepartmentRequests, Kpi, StatusSummary, YearPicker, C } from '@/features/budget/components';
import { exportBudget } from '@/features/reports/export';
import { useOrgSettings } from '@/features/settings/api';
import { notify } from '@/lib/dialog';
import { formatMoney } from '@/lib/format';
import { toUserMessage } from '@/lib/supabase';
import { colors, space } from '@/theme';

/**
 * Dashboard presupuestal del ejercicio vigente (o el que se elija).
 * Finanzas/admin: vista global de todas las áreas con acceso al desglose de cada una.
 * Colaborador: el desglose completo de su propia área.
 */
export default function BudgetDashboardScreen() {
  const { isFinance, profile } = useAuth();
  const settings = useOrgSettings();
  const [picked, setPicked] = useState<number | undefined>(undefined);
  const year = picked ?? settings.data?.current_fiscal_year;
  const q = useBudgetSummary(year);
  const breakdown = useBudgetBreakdown(undefined, year);

  if (q.isPending || !profile || settings.isPending || !year) return <Loading />;
  const rows = q.data ?? [];
  const assignedByDepartment = new Map(rows.map((r) => [r.department_id, r.assigned]));

  if (!isFinance) {
    const mine = rows[0];
    return (
      <Screen>
        <Title icon="chart" subtitle="Presupuesto de tu área y las solicitudes que lo afectan. El gasto se refleja cuando Finanzas confirma el pago.">
          Dashboard {year}
        </Title>
        <YearPicker value={year} onChange={setPicked} />
        {q.isError ? <ErrorBox message={toUserMessage(q.error)} onRetry={() => q.refetch()} /> : null}
        {!mine ? (
          <Empty title="Sin presupuesto asignado" message={`Tu área no tiene presupuesto para ${year}. Pide al administrador que lo asigne.`} />
        ) : (
          <>
            <DepartmentCard row={mine} wide />
            <SectionLabel>Solicitudes por estatus</SectionLabel>
            <StatusSummary departmentId={mine.department_id} year={year} />
            <BreakdownList departmentId={mine.department_id} assignedByDepartment={assignedByDepartment} year={year} />
            <SectionLabel>Solicitudes del área</SectionLabel>
            <DepartmentRequests departmentId={mine.department_id} year={year} canOpen={(requesterId) => requesterId === profile.id} />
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
    }),
    { assigned: 0, exercised: 0, committed: 0 },
  );

  const doExport = () => {
    if (!exportBudget(year, rows, breakdown.data ?? [])) notify('Exportar', 'La descarga está disponible en la versión web.');
  };

  return (
    <Screen>
      <View style={styles.header}>
        <Title icon="chart" subtitle="Asignado vs. ejercido vs. disponible por área, desglose por cuenta y solicitudes que afectan cada presupuesto.">
          Dashboard presupuestal {year}
        </Title>
        {rows.length > 0 ? (
          <Button icon="download" label="Exportar a Excel" variant="secondary" compact onPress={doExport} disabled={breakdown.isPending} />
        ) : null}
      </View>
      <YearPicker value={year} onChange={setPicked} />
      {q.isError ? <ErrorBox message={toUserMessage(q.error)} onRetry={() => q.refetch()} /> : null}
      {rows.length === 0 ? (
        <Empty
          title={`Sin presupuestos para ${year}`}
          message="El administrador asigna los presupuestos por área en Configuración → Presupuestos."
          action={profile.role === 'admin' ? <Button label="Ir a Configuración" onPress={() => router.push('/configuracion')} /> : undefined}
        />
      ) : (
        <>
          <View style={styles.kpis}>
            <Kpi icon="wallet" label="Asignado total" value={formatMoney(totals.assigned)} />
            <Kpi icon="banknote" label="Ejercido" value={formatMoney(totals.exercised)} tone={C.exercised} />
            <Kpi icon="clock" label="En trámite" value={formatMoney(totals.committed)} tone="#A86400" />
            <Kpi icon="check" label="Disponible" value={formatMoney(Math.round((totals.assigned - totals.exercised - totals.committed) * 100) / 100)} tone={colors.accent} />
          </View>

          <SectionLabel>Solicitudes por estatus · todas las áreas</SectionLabel>
          <StatusSummary year={year} />

          <SectionLabel icon="building">Presupuesto por área</SectionLabel>
          <View style={styles.depts}>
            {rows.map((r) => (
              <DepartmentCard
                key={r.department_id}
                row={r}
                onOpen={() =>
                  router.push({ pathname: '/presupuesto/[departamento]', params: { departamento: String(r.department_id), anio: String(year) } })
                }
              />
            ))}
          </View>

          <View style={{ height: space.lg }} />
          <BreakdownList assignedByDepartment={assignedByDepartment} showDepartment year={year} />

          <Text style={styles.note}>
            Ejercido = pagos confirmados por Finanzas. En trámite = solicitudes enviadas, preaprobadas o aprobadas aún no pagadas (se
            descuentan al validar nuevas solicitudes para evitar sobregiros). Disponible = Asignado − Ejercido − En trámite.
          </Text>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: space.sm, marginBottom: space.sm },
  kpis: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginBottom: space.md },
  depts: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  note: { color: colors.subtle, fontSize: 12, marginTop: space.lg },
});
