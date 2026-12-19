import type { Session } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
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
};

const AuthContext = createContext<AuthState | null>(null);

/** Permite entrar con solo el nombre de usuario: "admin1" → "admin1@<dominio de la empresa>". */
const LOGIN_DOMAIN = process.env.EXPO_PUBLIC_LOGIN_DOMAIN ?? 'demo-edan.mx';
export function toLoginEmail(input: string) {
  const v = input.trim().toLowerCase();
  return v.includes('@') ? v : `${v}@${LOGIN_DOMAIN}`;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [sessionLoaded, setSessionLoaded] = useState(false);
  const [signOutReason, setSignOutReason] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setSessionLoaded(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      if (!next) queryClient.clear();
    });
    return () => data.subscription.unsubscribe();
  }, [queryClient]);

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
        const { error } = await supabase.auth.signInWithPassword({ email: toLoginEmail(email), password });
        if (error) throw error;
      },
      signOut,
      refreshProfile: () => profileQuery.refetch(),
    };
  }, [session, sessionLoaded, userId, profileQuery, signOutReason, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
