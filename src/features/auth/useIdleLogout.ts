import { useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';

export const IDLE_MINUTES = 15;

/** Cierra la sesión tras IDLE_MINUTES sin actividad (teclado, ratón, toque) o al volver de segundo plano tarde. */
export function useIdleLogout(enabled: boolean, onIdle: () => void) {
  const lastActivity = useRef(Date.now());
  const onIdleRef = useRef(onIdle);
  onIdleRef.current = onIdle;

  useEffect(() => {
    if (!enabled) return;
    const limit = IDLE_MINUTES * 60_000;
    lastActivity.current = Date.now();
    const touch = () => {
      lastActivity.current = Date.now();
    };
    const check = () => {
      if (Date.now() - lastActivity.current >= limit) onIdleRef.current();
    };

    const events = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'wheel'] as const;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      events.forEach((e) => window.addEventListener(e, touch, { passive: true }));
    }
    const appState = AppState.addEventListener('change', (s) => {
      if (s === 'active') check();
    });
    const timer = setInterval(check, 30_000);

    return () => {
      clearInterval(timer);
      appState.remove();
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        events.forEach((e) => window.removeEventListener(e, touch));
      }
    };
  }, [enabled]);

  /** Para registrar actividad en nativo (toques), llamar desde un onTouchStart del layout. */
  return () => {
    lastActivity.current = Date.now();
  };
}
