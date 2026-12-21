import { useId } from 'react';

/**
 * Fondo de líneas entrelazadas, como el papel de seguridad de un cheque.
 * Se dibuja detrás del contenido y no recibe clics.
 */
export function Guilloche({ opacity = 0.09 }: { opacity?: number }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="100%"
      height="100%"
      style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, pointerEvents: 'none' }}
    >
      <defs>
        <pattern id={`g${id}`} width="56" height="22" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="#fff" strokeWidth="0.8">
            <path d="M0 11 Q14 0 28 11 T56 11" />
            <path d="M0 11 Q14 22 28 11 T56 11" />
            <path d="M0 5 Q14 16 28 5 T56 5" opacity="0.6" />
            <path d="M0 17 Q14 6 28 17 T56 17" opacity="0.6" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#g${id})`} opacity={opacity} />
    </svg>
  );
}
