// MODO DIOS — sólo para pruebas. Un administrador abre la sesión de cualquier usuario sin contraseña.
// Se controla con public.app_settings (key = 'god_mode'). Apagar antes de producción:
//   update public.app_settings set value = 'false' where key = 'god_mode';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery } from '@tanstack/react-query';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

const ORIGIN_KEY = 'god-mode-origin';

export type GodOrigin = { access_token: string; refresh_token: string; name: string; email: string };

export async function getGodOrigin(): Promise<GodOrigin | null> {
  try {
    const raw = await AsyncStorage.getItem(ORIGIN_KEY);
    return raw ? (JSON.parse(raw) as GodOrigin) : null;
  } catch {
    return null;
  }
}

export const clearGodOrigin = () => AsyncStorage.removeItem(ORIGIN_KEY).catch(() => undefined);

export function useGodModeEnabled(enabled: boolean) {
  return useQuery({
    queryKey: ['app_settings', 'god_mode'],
    enabled,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from('app_settings').select('value').eq('key', 'god_mode').maybeSingle();
      if (error) throw error;
      return data?.value === true;
    },
  });
}

/** Guarda la sesión del administrador y abre la del usuario indicado. */
export async function impersonate(userId: string, adminName: string) {
  const { data: current } = await supabase.auth.getSession();
  const s = current.session;
  if (!s) throw new Error('Sesión requerida.');

  const { data, error } = await supabase.functions.invoke('admin-users', { body: { action: 'impersonate', user_id: userId } });
  if (error) {
    const payload = error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : null;
    throw new Error(payload?.error ?? 'No se pudo entrar como ese usuario.');
  }

  // Si ya había un origen (cadena de cambios), se conserva el administrador original.
  const existing = await getGodOrigin();
  if (!existing) {
    const origin: GodOrigin = {
      access_token: s.access_token,
      refresh_token: s.refresh_token,
      name: adminName,
      email: s.user.email ?? '',
    };
    await AsyncStorage.setItem(ORIGIN_KEY, JSON.stringify(origin));
  }
  const { error: otpError } = await supabase.auth.verifyOtp({ type: 'magiclink', token_hash: data.token_hash as string });
  if (otpError) throw otpError;
}

/** Regresa a la cuenta del administrador que activó el modo dios. */
export async function returnToOrigin() {
  const origin = await getGodOrigin();
  if (!origin) return false;
  // Se borra el origen ANTES de cambiar la sesión: setSession dispara onAuthStateChange, que vuelve a
  // leer el origen; si aún existiera, la banda de modo dios seguiría visible ya como administrador.
  await clearGodOrigin();
  const { error } = await supabase.auth.setSession({ access_token: origin.access_token, refresh_token: origin.refresh_token });
  if (error) throw new Error('La sesión del administrador expiró. Inicia sesión de nuevo.');
  return true;
}
