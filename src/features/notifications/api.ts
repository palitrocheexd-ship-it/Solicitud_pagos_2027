import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { requestKeys } from '@/features/requests/api';

const KEY = ['notifications'] as const;

/** Suscripción Realtime: montar una sola vez (en el layout autenticado). */
export function useNotificationsRealtime(userId?: string) {
  const qc = useQueryClient();
  // Realtime: al llegar una notificación nueva se refrescan la campana y las listas.
  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`notifications:${userId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
        () => {
          qc.invalidateQueries({ queryKey: KEY });
          qc.invalidateQueries({ queryKey: requestKeys.all });
          qc.invalidateQueries({ queryKey: ['budget'] });
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, qc]);
}

export function useNotifications(userId?: string) {
  return useQuery({
    queryKey: KEY,
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('notifications')
        .select('id, title, body, request_id, read_at, created_at')
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
  });
}

export function useMarkNotificationsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (ids: number[]) => {
      if (ids.length === 0) return;
      const { error } = await supabase.from('notifications').update({ read_at: new Date().toISOString() }).in('id', ids);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}
