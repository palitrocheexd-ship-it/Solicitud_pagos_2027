import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import type { Database } from '@/types/database';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;

if (!url || !key) {
  throw new Error('Faltan EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_KEY. Copia .env.example a .env.');
}

// En web, durante el render estático no existe window: no persistir sesión ahí.
const isServer = Platform.OS === 'web' && typeof window === 'undefined';

export const supabase = createClient<Database>(url, key, {
  auth: {
    storage: isServer ? undefined : AsyncStorage,
    persistSession: !isServer,
    autoRefreshToken: !isServer,
    detectSessionInUrl: false,
  },
});

/** Convierte errores de Supabase/Postgres en mensajes legibles para el usuario. */
export function toUserMessage(error: unknown): string {
  if (!error) return 'Ocurrió un error inesperado.';
  const e = error as { message?: string; code?: string };
  const msg = e.message ?? String(error);
  if (msg.includes('Invalid login credentials')) return 'Correo o contraseña incorrectos.';
  if (msg.includes('invoice_number_check')) return 'Captura un número de factura válido (no se permite "PENDIENTE").';
  if (msg.includes('clabe_check')) return 'La CLABE no es válida.';
  if (msg.includes('card_number_check')) return 'El número de tarjeta no es válido.';
  if (msg.includes('row-level security') || msg.includes('permission denied')) return 'No tienes permiso para realizar esta acción.';
  if (msg.includes('JWT expired')) return 'Tu sesión expiró. Vuelve a iniciar sesión.';
  return msg;
}
