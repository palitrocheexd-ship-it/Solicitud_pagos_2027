import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { Button, Empty, ErrorBox, Loading, Screen, SectionLabel, Title } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { FISCAL_YEAR, useBudgetSummary } from '@/features/budget/api';
import { BreakdownList, DepartmentCard, DepartmentRequests, StatusSummary } from '@/features/budget/components';
import { toUserMessage } from '@/lib/supabase';
import { space } from '@/theme';

/** Desglose de un departamento: presupuesto, partidas, estatus y cada solicitud que lo afecta (Finanzas/admin). */
export default function DepartmentBudgetScreen() {
  const { departamento } = useLocalSearchParams<{ departamento: string }>();
  const departmentId = Number(departamento);
  const { isFinance, profile } = useAuth();
  const q = useBudgetSummary();

  if (!profile || q.isPending) return <Loading />;
  // Un colaborador sólo tiene su propio desglose (en el dashboard principal).
  if (!isFinance) return <Redirect href="/presupuesto" />;

  const rows = q.data ?? [];
  const row = rows.find((r) => r.department_id === departmentId);
  const assignedByDepartment = new Map(rows.map((r) => [r.department_id, r.assigned]));

  return (
    <Screen>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: space.sm }}>
        <Title subtitle={`Presupuesto ${FISCAL_YEAR}: qué se ha solicitado y qué se ha tomado del presupuesto.`}>
          {row ? `Desglose · ${row.department_name}` : 'Desglose'}
        </Title>
        <Button label="← Dashboard" variant="secondary" compact onPress={() => router.push('/presupuesto')} />
      </View>
      {q.isError ? <ErrorBox message={toUserMessage(q.error)} onRetry={() => q.refetch()} /> : null}
      {!row ? (
        <Empty title="Departamento no encontrado" message="No hay presupuesto asignado para este departamento." />
      ) : (
        <>
          <DepartmentCard row={row} wide />
          <SectionLabel>Solicitudes por estatus</SectionLabel>
          <StatusSummary departmentId={departmentId} />
          <BreakdownList departmentId={departmentId} assignedByDepartment={assignedByDepartment} />
          <SectionLabel>Solicitudes del departamento</SectionLabel>
          <DepartmentRequests departmentId={departmentId} canOpen={() => true} />
        </>
      )}
    </Screen>
  );
}
