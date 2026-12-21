import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { Button, Empty, ErrorBox, Loading, Screen, SectionLabel, Title } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { useBudgetSummary } from '@/features/budget/api';
import { BreakdownList, DepartmentCard, DepartmentRequests, StatusSummary } from '@/features/budget/components';
import { useOrgSettings } from '@/features/settings/api';
import { toUserMessage } from '@/lib/supabase';
import { space } from '@/theme';

/** Desglose de un área: presupuesto, cuentas, estatus y cada solicitud que lo afecta (Finanzas/admin). */
export default function DepartmentBudgetScreen() {
  const { departamento, anio } = useLocalSearchParams<{ departamento: string; anio?: string }>();
  const departmentId = Number(departamento);
  const { isFinance, profile } = useAuth();
  const settings = useOrgSettings();
  const parsed = Number(anio);
  const year = Number.isInteger(parsed) && parsed >= 2020 && parsed <= 2100 ? parsed : settings.data?.current_fiscal_year;
  const q = useBudgetSummary(year);

  if (!profile || q.isPending || !year) return <Loading />;
  // Un colaborador sólo tiene su propio desglose (en el dashboard principal).
  if (!isFinance) return <Redirect href="/presupuesto" />;

  const rows = q.data ?? [];
  const row = rows.find((r) => r.department_id === departmentId);
  const assignedByDepartment = new Map(rows.map((r) => [r.department_id, r.assigned]));

  return (
    <Screen>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: space.sm }}>
        <Title icon="building" subtitle={`Ejercicio ${year}: qué se ha solicitado y qué se ha tomado del presupuesto.`}>
          {row ? `Desglose · ${row.department_name}` : 'Desglose'}
        </Title>
        <Button icon="arrowLeft" label="Dashboard" variant="secondary" compact onPress={() => router.push('/presupuesto')} />
      </View>
      {q.isError ? <ErrorBox message={toUserMessage(q.error)} onRetry={() => q.refetch()} /> : null}
      {!row ? (
        <Empty title="Área no encontrada" message={`No hay presupuesto asignado para esta área en ${year}.`} />
      ) : (
        <>
          <DepartmentCard row={row} wide />
          <SectionLabel>Solicitudes por estatus</SectionLabel>
          <StatusSummary departmentId={departmentId} year={year} />
          <BreakdownList departmentId={departmentId} assignedByDepartment={assignedByDepartment} year={year} />
          <SectionLabel>Solicitudes del área</SectionLabel>
          <DepartmentRequests departmentId={departmentId} year={year} canOpen={() => true} />
        </>
      )}
    </Screen>
  );
}
