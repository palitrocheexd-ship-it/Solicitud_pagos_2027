import type { IconName } from '@/components/icons';
import type { Database } from '@/types/database';

export const colors = {
  bg: '#EDF1F5',
  surface: '#FFFFFF',
  surfaceAlt: '#F6F8FB',
  ink: '#13202F',
  muted: '#566375',
  subtle: '#8592A3',
  border: '#D7DFE8',
  borderStrong: '#C3CEDB',
  primary: '#14385C',
  primaryDeep: '#0C2340',
  primarySoft: '#E3EBF5',
  primaryInk: '#FFFFFF',
  signal: '#2F6FD0',
  accent: '#1F8A70',
  danger: '#B3261E',
  warning: '#A86400',
  dangerBg: '#FBEAE8',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { sm: 6, md: 10, lg: 16 };

type Status = Database['public']['Enums']['request_status'];

export const statusMeta: Record<Status, { label: string; fg: string; bg: string; icon: IconName }> = {
  enviada: { label: 'Enviada', fg: '#14385C', bg: '#E3EBF5', icon: 'send' },
  preaprobada: { label: 'Preaprobada · falta 2.ª firma', fg: '#5B3A8C', bg: '#EEE7F7', icon: 'pen' },
  aprobada: { label: 'Aprobada · por pagar', fg: '#7A4B00', bg: '#FCEFD9', icon: 'clock' },
  pagada: { label: 'Pagada', fg: '#11624F', bg: '#DFF3EC', icon: 'check' },
  rechazada: { label: 'Rechazada', fg: '#B3261E', bg: '#FBEAE8', icon: 'x' },
  cancelada: { label: 'Cancelada', fg: '#5F6670', bg: '#ECEEF1', icon: 'ban' },
};
