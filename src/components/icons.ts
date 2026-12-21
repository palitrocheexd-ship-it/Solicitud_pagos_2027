/**
 * Iconos de trazo (24×24, línea redondeada) dibujados para la plataforma.
 * Cada icono es una lista de trazos SVG; los círculos se escriben como dos arcos.
 */
const c = (cx: number, cy: number, r: number) =>
  `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

export const ICONS = {
  inbox: ['M3 13h5l1.5 3h5l1.5-3h5', 'M5.5 5h13l2.5 8v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-6z'],
  file: ['M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z', 'M14 3v5h5', 'M9 13h6', 'M9 17h4'],
  chart: ['M3 20h18', 'M6 20v-6', 'M11 20V6', 'M16 20v-9', 'M20 20v-4'],
  users: [c(9, 8, 3.5), 'M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6', 'M16 4.6a3.5 3.5 0 0 1 0 6.8', 'M18 14.3c1.8.8 3 3 3 5.7'],
  sliders: ['M4 6h9', 'M17 6h3', c(15, 6, 2), 'M4 12h3', 'M11 12h9', c(9, 12, 2), 'M4 18h11', 'M19 18h1', c(17, 18, 2)],
  help: [c(12, 12, 9), 'M9.5 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.9-.9 1.5v.4', 'M12 17v.01'],
  book: ['M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z', 'M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5', 'M9 8h7'],
  bell: ['M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 1.5h-15z', 'M10 21a2 2 0 0 0 4 0'],
  logout: ['M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3', 'M10 8l-4 4 4 4', 'M6 12h10'],
  menu: ['M4 7h16', 'M4 12h16', 'M4 17h16'],
  close: ['M6 6l12 12', 'M18 6L6 18'],
  plus: ['M12 5v14', 'M5 12h14'],
  search: [c(11, 11, 6.5), 'M16 16l4.5 4.5'],
  download: ['M12 4v11', 'M7 10l5 5 5-5', 'M5 20h14'],
  check: ['M5 12.5l4.5 4.5L19 7.5'],
  x: ['M7 7l10 10', 'M17 7L7 17'],
  clock: [c(12, 12, 9), 'M12 7.5V12l3 2'],
  calendar: ['M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z', 'M4 10h16', 'M8 3v4', 'M16 3v4'],
  receipt: ['M6 3h12v18l-3-2-3 2-3-2-3 2z', 'M9 8h6', 'M9 12h6', 'M9 16h3'],
  building: ['M4 21V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v16', 'M15 10h4a1 1 0 0 1 1 1v10', 'M3 21h18', 'M8 8h3', 'M8 12h3', 'M8 16h3'],
  banknote: ['M3 7h18v10H3z', c(12, 12, 2.5), 'M6.5 10v.01', 'M17.5 14v.01'],
  wallet: ['M4 7a2 2 0 0 1 2-2h11v4', 'M4 7v11a2 2 0 0 0 2 2h14V9H6a2 2 0 0 1-2-2z', 'M16.5 14.5v.01'],
  layers: ['M12 3l9 5-9 5-9-5z', 'M3 12.5l9 5 9-5', 'M3 17l9 5 9-5'],
  alert: ['M12 4l9 16H3z', 'M12 10v4', 'M12 17v.01'],
  info: [c(12, 12, 9), 'M12 11v5', 'M12 8v.01'],
  arrowLeft: ['M19 12H5', 'M11 6l-6 6 6 6'],
  chevronRight: ['M9 6l6 6-6 6'],
  eye: ['M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z', c(12, 12, 3)],
  lock: ['M6 11h12v9H6z', 'M8.5 11V8a3.5 3.5 0 0 1 7 0v3'],
  mail: ['M4 6h16v12H4z', 'M4 7l8 6 8-6'],
  send: ['M21 3L10 14', 'M21 3l-7 18-4-7-7-4z'],
  pen: ['M4 20h4L19 9l-4-4L4 16z', 'M14 6l4 4'],
  ban: [c(12, 12, 9), 'M5.6 5.6l12.8 12.8'],
  user: [c(12, 8, 4), 'M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8'],
  paperclip: ['M20 11.5l-8 8a5 5 0 0 1-7-7l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7L9.7 17.2a1.7 1.7 0 0 1-2.4-2.4L15 7'],
  copy: ['M8 8h12v12H8z', 'M16 8V4H4v12h4'],
  trash: ['M4 7h16', 'M9 7V4h6v3', 'M6 7l1 13h10l1-13'],
  shield: ['M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z', 'M9 12l2 2 4-4'],
  refresh: ['M20 11a8 8 0 1 0-2.3 5.7', 'M20 5v6h-6'],
} as const satisfies Record<string, readonly string[]>;

export type IconName = keyof typeof ICONS;

export type IconProps = { name: IconName; size?: number; color?: string; strokeWidth?: number };
