import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import type { Database } from '@/types/database';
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

// ---------------- Dashboard: desglose ----------------

export type RequestStatus = Database['public']['Enums']['request_status'];

export type BreakdownRow = {
  department_id: number;
  department_name: string;
  budget_item_id: number;
  item_code: string;
  item_name: string;
  exercised: number;
  committed: number;
  paid_count: number;
  in_process_count: number;
  request_count: number;
};

/** Ejercido / en trámite por partida. Sin departamento: todos los visibles (Finanzas: todos; colaborador: el suyo). */
export function useBudgetBreakdown(departmentId?: number, year = FISCAL_YEAR) {
  return useQuery({
    queryKey: ['budget', 'breakdown', year, departmentId ?? 'all'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_budget_breakdown', {
        p_year: year,
        ...(departmentId ? { p_department: departmentId } : {}),
      });
      if (error) throw error;
      return (data ?? []).map((r) => ({
        ...r,
        exercised: Number(r.exercised),
        committed: Number(r.committed),
        paid_count: Number(r.paid_count),
        in_process_count: Number(r.in_process_count),
        request_count: Number(r.request_count),
      })) as BreakdownRow[];
    },
  });
}

export type StatusSummaryRow = { status: RequestStatus; request_count: number; amount: number };

export function useStatusSummary(departmentId?: number, year = FISCAL_YEAR) {
  return useQuery({
    queryKey: ['budget', 'status', year, departmentId ?? 'all'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_status_summary', {
        p_year: year,
        ...(departmentId ? { p_department: departmentId } : {}),
      });
      if (error) throw error;
      return (data ?? []).map((r) => ({
        status: r.status,
        request_count: Number(r.request_count),
        amount: Number(r.amount),
      })) as StatusSummaryRow[];
    },
  });
}

export type DepartmentRequestRow = {
  id: string;
  folio: number;
  created_at: string;
  requester_name: string;
  requester_id: string;
  supplier_name: string;
  concept: string;
  item_code: string;
  item_name: string;
  total: number;
  status: RequestStatus;
  paid_at: string | null;
};

const DEPT_PAGE = 25;

/** Solicitudes que afectan el presupuesto del departamento (sin datos bancarios), paginadas. */
export function useDepartmentRequests(departmentId: number, status: RequestStatus | 'todas', year = FISCAL_YEAR) {
  return useInfiniteQuery({
    queryKey: ['budget', 'requests', year, departmentId, status],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase.rpc('get_department_requests', {
        p_department: departmentId,
        p_year: year,
        p_limit: DEPT_PAGE,
        p_offset: pageParam,
        ...(status !== 'todas' ? { p_status: status } : {}),
      });
      if (error) throw error;
      return (data ?? []).map((r) => ({ ...r, total: Number(r.total), folio: Number(r.folio) })) as DepartmentRequestRow[];
    },
    getNextPageParam: (last, pages) => (last.length < DEPT_PAGE ? undefined : pages.length * DEPT_PAGE),
  });
}
