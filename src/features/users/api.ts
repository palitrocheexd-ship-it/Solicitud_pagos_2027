import { FunctionsHttpError } from '@supabase/supabase-js';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

export type AppRole = Database['public']['Enums']['app_role'];

export type ManagedUser = {
  id: string;
  full_name: string;
  email: string;
  role: AppRole;
  department_id: number | null;
  departments: { name: string } | null;
  active: boolean;
  must_change_password: boolean;
  created_at: string;
  last_sign_in_at: string | null;
};

export const ROLE_LABEL: Record<AppRole, string> = {
  solicitante: 'Colaborador',
  finanzas: 'Finanzas',
  admin: 'Administrador',
};

/** Llama a la Edge Function admin-users y convierte su error JSON en un Error legible. */
async function callAdmin<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('admin-users', { body });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const payload = await error.context.json().catch(() => null);
      throw new Error(payload?.error ?? 'No se pudo completar la operación.');
    }
    throw error;
  }
  return data as T;
}

const KEY = ['admin-users'] as const;

export function useUsers(enabled: boolean) {
  return useQuery({
    queryKey: KEY,
    enabled,
    queryFn: async () => (await callAdmin<{ users: ManagedUser[] }>({ action: 'list' })).users,
  });
}

export function useDepartments() {
  return useQuery({
    queryKey: ['departments'],
    staleTime: 60 * 60_000,
    queryFn: async () => {
      // Sólo áreas activas para asignar usuarios.
      const { data, error } = await supabase.from('departments').select('id, name').eq('active', true).order('name');
      if (error) throw error;
      return data;
    },
  });
}

export function useUserAdmin() {
  const qc = useQueryClient();
  const done = () => {
    qc.invalidateQueries({ queryKey: KEY });
    qc.invalidateQueries({ queryKey: ['audit-log'] });
  };
  return {
    create: useMutation({
      mutationFn: (input: { email: string; full_name: string; role: AppRole; department_id: number | null }) =>
        callAdmin<{ user_id: string; temporary_password: string }>({ action: 'create', ...input }),
      onSuccess: done,
    }),
    update: useMutation({
      mutationFn: (input: { user_id: string; role?: AppRole; department_id?: number | null; active?: boolean; full_name?: string }) =>
        callAdmin<{ ok: true }>({ action: 'update', ...input }),
      onSuccess: done,
    }),
    resetPassword: useMutation({
      mutationFn: (user_id: string) => callAdmin<{ temporary_password: string }>({ action: 'reset_password', user_id }),
      onSuccess: done,
    }),
  };
}

export function useChangeOwnPassword() {
  return useMutation({
    mutationFn: (input: { current_password: string; new_password: string }) =>
      callAdmin<{ ok: true }>({ action: 'change_password', ...input }),
  });
}

export type AuditEntry = {
  id: number;
  action: string;
  target_type: string;
  target_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
  actor: { full_name: string } | null;
};

export const AUDIT_LABEL: Record<string, string> = {
  'user.created': 'Alta de usuario',
  'user.updated': 'Cambio de usuario',
  'user.deactivated': 'Usuario desactivado',
  'user.activated': 'Usuario reactivado',
  'user.password_reset': 'Contraseña restablecida',
  'user.password_changed': 'Cambio de contraseña',
  'bank_details.viewed': 'Consulta de datos bancarios',
  'god_mode.impersonate': '⚡ Modo dios: entró como usuario',
  'request.preaprobada': 'Solicitud preaprobada (requiere 2.ª firma)',
  'request.aprobada': 'Solicitud aprobada',
  'request.rechazada': 'Solicitud rechazada',
  'request.pagada': 'Pago registrado',
  'request.cancelada': 'Solicitud cancelada',
  'setup.completed': 'Configuración inicial',
  'catalog.organization_settings.update': 'Cambio en la configuración de la empresa',
  'catalog.departments.insert': 'Alta de área',
  'catalog.departments.update': 'Cambio de área',
  'catalog.departments.delete': 'Baja de área',
  'catalog.budget_items.insert': 'Alta de cuenta',
  'catalog.budget_items.update': 'Cambio de cuenta',
  'catalog.budget_items.delete': 'Baja de cuenta',
  'catalog.department_budget_items.insert': 'Cuenta asignada a un área',
  'catalog.department_budget_items.delete': 'Cuenta retirada de un área',
  'catalog.budgets.insert': 'Alta de presupuesto',
  'catalog.budgets.update': 'Cambio de presupuesto',
  'catalog.budgets.delete': 'Baja de presupuesto',
};

/** Sólo un admin puede leerla (RLS). */
export function useAuditLog(enabled: boolean) {
  return useQuery({
    queryKey: ['audit-log'],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('audit_log')
        .select('id, action, target_type, target_id, details, created_at, actor:profiles(full_name)')
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      return data as unknown as AuditEntry[];
    },
  });
}
