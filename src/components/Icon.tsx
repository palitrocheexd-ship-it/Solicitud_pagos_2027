import type { IconProps } from './icons';

export type { IconName } from './icons';

/**
 * Versión nativa: la plataforma se publica sólo para web (Icon.web.tsx).
 * Si algún día se compila para iOS/Android, aquí se conecta react-native-svg.
 */
export function Icon(_props: IconProps) {
  return null;
}
