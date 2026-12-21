import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

export type OrgSettings = Database['public']['Tables']['organization_settings']['Row'];
export type OrgSettingsUpdate = Database['public']['Tables']['organization_settings']['Update'];

/** Nombre de la empresa y si la instalación ya se configuró (se lee también sin sesión). */
export function useBranding() {
  return useQuery({
    queryKey: ['branding'],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_branding');
      if (error) throw error;
      return data?.[0] ?? { company_name: '', setup_completed: false };
    },
  });
}

/** Configuración de la empresa: ejercicio vigente, IVA, umbral de segunda autorización, correo. */
export function useOrgSettings(enabled = true) {
  return useQuery({
    queryKey: ['settings'],
    enabled,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from('organization_settings').select('*').eq('id', true).single();
      if (error) throw error;
      return data as OrgSettings;
    },
  });
}

export function useUpdateSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (changes: OrgSettingsUpdate) => {
      const { error } = await supabase.from('organization_settings').update(changes).eq('id', true);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['settings'] });
      qc.invalidateQueries({ queryKey: ['branding'] });
      qc.invalidateQueries({ queryKey: ['budget'] });
      qc.invalidateQueries({ queryKey: ['fiscal_years'] });
    },
  });
}

/** Ejercicios con presupuesto + el vigente, del más reciente al más antiguo. */
export function useFiscalYears() {
  return useQuery({
    queryKey: ['fiscal_years'],
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_fiscal_years');
      if (error) throw error;
      return (data ?? []).map((r) => Number(r.fiscal_year));
    },
  });
}

/** Configuración inicial de una instalación nueva (Edge Function `setup`, protegida con el código de instalación). */
export async function runInitialSetup(input: {
  setup_token: string;
  company_name: string;
  fiscal_year: number;
  admin_full_name: string;
  admin_email: string;
  admin_password: string;
  app_url: string | null;
}) {
  const { error } = await supabase.functions.invoke('setup', { body: input });
  if (error) {
    const ctx = (error as { context?: Response }).context;
    const payload = ctx && typeof ctx.json === 'function' ? await ctx.json().catch(() => null) : null;
    throw new Error(payload?.error ?? 'No se pudo completar la configuración.');
  }
}
