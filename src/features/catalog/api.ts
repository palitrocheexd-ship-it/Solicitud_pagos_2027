// Catálogos que administra la empresa: áreas, cuentas (partidas), qué área usa cada cuenta y presupuestos por año.
// Escritura sólo para administradores (RLS); cada cambio queda en la bitácora por un trigger en la base.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export type Department = { id: number; name: string; active: boolean };
export type BudgetItem = { id: number; code: string; name: string; active: boolean };
export type Link = { department_id: number; budget_item_id: number };
export type Budget = { id: number; department_id: number; fiscal_year: number; assigned_amount: number };

const KEYS = {
  departments: ['catalog', 'departments'] as const,
  items: ['catalog', 'items'] as const,
  links: ['catalog', 'links'] as const,
  budgets: (year: number) => ['catalog', 'budgets', year] as const,
};

export function useAllDepartments() {
  return useQuery({
    queryKey: KEYS.departments,
    queryFn: async () => {
      const { data, error } = await supabase.from('departments').select('id, name, active').order('name');
      if (error) throw error;
      return data as Department[];
    },
  });
}

export function useAllBudgetItems() {
  return useQuery({
    queryKey: KEYS.items,
    queryFn: async () => {
      const { data, error } = await supabase.from('budget_items').select('id, code, name, active').order('code');
      if (error) throw error;
      return data as BudgetItem[];
    },
  });
}

export function useItemLinks() {
  return useQuery({
    queryKey: KEYS.links,
    queryFn: async () => {
      const { data, error } = await supabase.from('department_budget_items').select('department_id, budget_item_id');
      if (error) throw error;
      return data as Link[];
    },
  });
}

export function useBudgetsOfYear(year: number) {
  return useQuery({
    queryKey: KEYS.budgets(year),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('budgets')
        .select('id, department_id, fiscal_year, assigned_amount')
        .eq('fiscal_year', year);
      if (error) throw error;
      return (data ?? []).map((b) => ({ ...b, assigned_amount: Number(b.assigned_amount) })) as Budget[];
    },
  });
}

export function useCatalogAdmin() {
  const qc = useQueryClient();
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['catalog'] });
    qc.invalidateQueries({ queryKey: ['departments'] });
    qc.invalidateQueries({ queryKey: ['budget_items'] });
    qc.invalidateQueries({ queryKey: ['budget'] });
    qc.invalidateQueries({ queryKey: ['fiscal_years'] });
    qc.invalidateQueries({ queryKey: ['audit-log'] });
  };
  const ok = <T,>(res: { error: unknown; data?: T | null }) => {
    if (res.error) throw res.error;
    return res.data as T;
  };

  return {
    saveDepartment: useMutation({
      mutationFn: async (d: { id?: number; name: string; active: boolean }) =>
        d.id
          ? ok(await supabase.from('departments').update({ name: d.name, active: d.active }).eq('id', d.id))
          : ok(await supabase.from('departments').insert({ name: d.name, active: d.active })),
      onSuccess: refresh,
    }),
    deleteDepartment: useMutation({
      // Las asignaciones de cuentas se borran en cascada; si tiene usuarios, solicitudes o presupuestos, la base lo impide
      // y no se borra nada.
      mutationFn: async (id: number) => ok(await supabase.from('departments').delete().eq('id', id)),
      onSuccess: refresh,
      onError: refresh,
    }),
    saveItem: useMutation({
      mutationFn: async (i: { id?: number; code: string; name: string; active: boolean; departmentIds: number[] }) => {
        let id = i.id;
        if (id) {
          ok(await supabase.from('budget_items').update({ code: i.code, name: i.name, active: i.active }).eq('id', id));
        } else {
          const created = ok<{ id: number }>(
            await supabase.from('budget_items').insert({ code: i.code, name: i.name, active: i.active }).select('id').single(),
          );
          id = created.id;
        }
        // Sincroniza las áreas que pueden usar la cuenta.
        const { data: current, error } = await supabase.from('department_budget_items').select('department_id').eq('budget_item_id', id);
        if (error) throw error;
        const have = new Set((current ?? []).map((r) => r.department_id));
        const want = new Set(i.departmentIds);
        const toAdd = [...want].filter((d) => !have.has(d)).map((d) => ({ department_id: d, budget_item_id: id! }));
        const toRemove = [...have].filter((d) => !want.has(d));
        if (toAdd.length) ok(await supabase.from('department_budget_items').insert(toAdd));
        if (toRemove.length)
          ok(await supabase.from('department_budget_items').delete().eq('budget_item_id', id).in('department_id', toRemove));
      },
      onSuccess: refresh,
      onError: refresh,
    }),
    deleteItem: useMutation({
      mutationFn: async (id: number) => ok(await supabase.from('budget_items').delete().eq('id', id)),
      onSuccess: refresh,
      onError: refresh,
    }),
    saveBudget: useMutation({
      mutationFn: async (b: { department_id: number; fiscal_year: number; assigned_amount: number }) =>
        ok(await supabase.from('budgets').upsert(b, { onConflict: 'department_id,fiscal_year' })),
      onSuccess: refresh,
    }),
    /** Varias áreas de una vez (copia de un año a otro): una sola operación. */
    saveBudgets: useMutation({
      mutationFn: async (rows: { department_id: number; fiscal_year: number; assigned_amount: number }[]) =>
        ok(await supabase.from('budgets').upsert(rows, { onConflict: 'department_id,fiscal_year' })),
      onSuccess: refresh,
    }),
    deleteBudget: useMutation({
      mutationFn: async (id: number) => ok(await supabase.from('budgets').delete().eq('id', id)),
      onSuccess: refresh,
    }),
  };
}
