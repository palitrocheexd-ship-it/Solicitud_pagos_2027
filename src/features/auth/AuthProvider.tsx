import type { Session } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { clearGodOrigin, getGodOrigin, type GodOrigin } from '@/features/auth/godMode';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

export type Profile = Database['public']['Tables']['profiles']['Row'] & {
  departments: { name: string } | null;
};

type AuthState = {
  session: Session | null;
  profile: Profile | null;
  isFinance: boolean;
  isAdmin: boolean;
  initializing: boolean;
  /** true cuando ya se leyó la sesión guardada (antes de eso no se sabe si hay usuario). */
  sessionReady: boolean;
  /** Motivo del último cierre de sesión forzado (inactividad, cuenta desactivada), para mostrarlo en el login. */
  signOutReason: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: (reason?: string) => Promise<void>;
  refreshProfile: () => Promise<unknown>;
  /** Modo dios: datos del administrador original mientras se navega como otro usuario. */
  godOrigin: GodOrigin | null;
  reloadGodOrigin: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

/** Sólo se permite iniciar sesión con un correo válido (también se valida en la pantalla de login). */
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [sessionLoaded, setSessionLoaded] = useState(false);
  const [signOutReason, setSignOutReason] = useState<string | null>(null);
  const [godOrigin, setGodOrigin] = useState<GodOrigin | null>(null);
  const reloadGodOrigin = useCallback(async () => setGodOrigin(await getGodOrigin()), []);

  useEffect(() => {
    void reloadGodOrigin();
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setSessionLoaded(true);
    });
    let lastUserId: string | undefined;
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      // Al cambiar de usuario (cierre de sesión o modo dios) se descarta todo el caché del anterior.
      if (!next || next.user.id !== lastUserId) queryClient.clear();
      lastUserId = next?.user.id;
      void reloadGodOrigin();
    });
    return () => data.subscription.unsubscribe();
  }, [queryClient, reloadGodOrigin]);

  const userId = session?.user.id;
  const profileQuery = useQuery({
    queryKey: ['profile', userId],
    enabled: !!userId,
    staleTime: 60_000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const { data, error } = await supabase.from('profiles').select('*, departments(name)').eq('id', userId!).single();
      if (error) throw error;
      return data as Profile;
    },
  });

  const signOut = useCallback(async (reason?: string) => {
    setSignOutReason(reason ?? null);
    await clearGodOrigin();
    // scope 'local': cierra esta sesión; los tokens del servidor expiran solos.
    await supabase.auth.signOut({ scope: 'local' });
  }, []);

  // Si un administrador desactiva la cuenta, se cierra la sesión en cuanto se detecta.
  useEffect(() => {
    if (profileQuery.data && !profileQuery.data.active) {
      void signOut('Tu cuenta fue desactivada. Contacta al administrador.');
    }
  }, [profileQuery.data, signOut]);

  const value = useMemo<AuthState>(() => {
    const profile = profileQuery.data ?? null;
    return {
      session,
      profile,
      isFinance: !!profile?.active && (profile.role === 'finanzas' || profile.role === 'admin'),
      isAdmin: !!profile?.active && profile.role === 'admin',
      initializing: !sessionLoaded || (!!userId && profileQuery.isPending),
      sessionReady: sessionLoaded,
      signOutReason,
      signIn: async (email, password) => {
        setSignOutReason(null);
        const normalized = email.trim().toLowerCase();
        if (!EMAIL_RE.test(normalized)) throw new Error('Escribe un correo válido (ej. nombre@empresa.mx).');
        const { error } = await supabase.auth.signInWithPassword({ email: normalized, password });
        if (error) throw error;
      },
      signOut,
      refreshProfile: () => profileQuery.refetch(),
      godOrigin,
      reloadGodOrigin,
    };
  }, [session, sessionLoaded, userId, profileQuery, signOutReason, signOut, godOrigin, reloadGodOrigin]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
