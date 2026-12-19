import AsyncStorage from '@react-native-async-storage/async-storage';

// Freno en el cliente contra adivinar contraseñas: tras 5 intentos fallidos se bloquea el formulario
// con espera creciente (1, 2, 4… min, máx. 30). Supabase Auth además aplica sus propios límites por IP.
const KEY = 'login-throttle';
const MAX_ATTEMPTS = 5;

type State = { failures: number; lockedUntil: number };

async function read(): Promise<State> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as State) : { failures: 0, lockedUntil: 0 };
  } catch {
    return { failures: 0, lockedUntil: 0 };
  }
}

const write = (s: State) => AsyncStorage.setItem(KEY, JSON.stringify(s)).catch(() => undefined);

/** Milisegundos restantes de bloqueo (0 si puede intentar). */
export async function lockRemaining(): Promise<number> {
  const s = await read();
  return Math.max(0, s.lockedUntil - Date.now());
}

export async function registerFailure(): Promise<number> {
  const s = await read();
  const failures = s.failures + 1;
  let lockedUntil = s.lockedUntil;
  if (failures >= MAX_ATTEMPTS) {
    const minutes = Math.min(30, 2 ** (failures - MAX_ATTEMPTS));
    lockedUntil = Date.now() + minutes * 60_000;
  }
  await write({ failures, lockedUntil });
  return Math.max(0, lockedUntil - Date.now());
}

export const resetThrottle = () => write({ failures: 0, lockedUntil: 0 });
