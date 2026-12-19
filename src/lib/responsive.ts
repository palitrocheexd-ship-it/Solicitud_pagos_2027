import { useWindowDimensions } from 'react-native';

/** Puntos de quiebre: celular < 640 px ≤ tablet < 1024 px ≤ escritorio. */
export const BREAKPOINTS = { phone: 640, desktop: 1024 } as const;

export function useResponsive() {
  const { width } = useWindowDimensions();
  const isPhone = width < BREAKPOINTS.phone;
  const isDesktop = width >= BREAKPOINTS.desktop;
  return {
    width,
    isPhone,
    isTablet: !isPhone && !isDesktop,
    isDesktop,
    /** Celular o tablet: layouts a una columna y menú compacto. */
    isCompact: !isDesktop,
  };
}
