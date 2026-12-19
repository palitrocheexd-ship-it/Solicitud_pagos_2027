import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export const FISCAL_YEAR = 2027;

export type BudgetRow = {
  department_id: number;
  department_name: string;
  assigned: number;
  exercised: number;
  committed: number;
  available: number;
  paid_count: number;
};

/** Finanzas recibe todos los departamentos; un colaborador sólo el suyo (lo decide la función en la base). */
export function useBudgetSummary(year = FISCAL_YEAR) {
  return useQuery({
    queryKey: ['budget', year],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_budget_summary', { p_year: year });
      if (error) throw error;
      return (data ?? []).map((r) => ({
        ...r,
        assigned: Number(r.assigned),
        exercised: Number(r.exercised),
        committed: Number(r.committed),
        available: Number(r.available),
        paid_count: Number(r.paid_count),
      })) as BudgetRow[];
    },
  });
}
