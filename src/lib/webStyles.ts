import { Platform } from 'react-native';

/**
 * Estilos globales para la versión web: tipografía de la marca, foco visible
 * y respeto a "reducir movimiento". Se ejecuta una vez al cargar la app.
 */
export const FONT_STACK = "'Schibsted Grotesk', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

if (Platform.OS === 'web' && typeof document !== 'undefined' && !document.getElementById('cp-global-styles')) {
  const head = document.head;
  const pre = document.createElement('link');
  pre.rel = 'preconnect';
  pre.href = 'https://fonts.gstatic.com';
  pre.crossOrigin = 'anonymous';
  head.appendChild(pre);

  const font = document.createElement('link');
  font.rel = 'stylesheet';
  font.href = 'https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:wght@400;500;600;700;800&display=swap';
  head.appendChild(font);

  const style = document.createElement('style');
  style.id = 'cp-global-styles';
  style.textContent = `
    body * { font-family: ${FONT_STACK} !important; }
    body { background: #EDF1F5; -webkit-font-smoothing: antialiased; }
    [role="button"]:focus-visible, [role="link"]:focus-visible, [role="radio"]:focus-visible,
    [role="checkbox"]:focus-visible, [role="switch"]:focus-visible, a:focus-visible {
      outline: 2px solid #2F6FD0; outline-offset: 2px;
    }
    input:focus, textarea:focus { outline: none; }
    @media (prefers-reduced-motion: reduce) { * { scroll-behavior: auto !important; transition: none !important; } }
  `;
  head.appendChild(style);
}
