import type { Database } from '@/types/database';

export const colors = {
  bg: '#F4F2EE',
  surface: '#FFFFFF',
  ink: '#1B1F24',
  muted: '#5F6670',
  subtle: '#8A919A',
  border: '#E3DFD8',
  primary: '#14385C',
  primaryInk: '#FFFFFF',
  accent: '#1F8A70',
  danger: '#B3261E',
  warning: '#A86400',
  dangerBg: '#FBEAE8',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { sm: 6, md: 10, lg: 14 };

type Status = Database['public']['Enums']['request_status'];

export const statusMeta: Record<Status, { label: string; fg: string; bg: string }> = {
  enviada: { label: 'Enviada', fg: '#14385C', bg: '#E4ECF5' },
  preaprobada: { label: 'Preaprobada · falta 2.ª firma', fg: '#5B3A8C', bg: '#EEE7F7' },
  aprobada: { label: 'Aprobada · por pagar', fg: '#7A4B00', bg: '#FCEFD9' },
  pagada: { label: 'Pagada', fg: '#11624F', bg: '#DFF3EC' },
  rechazada: { label: 'Rechazada', fg: '#B3261E', bg: '#FBEAE8' },
  cancelada: { label: 'Cancelada', fg: '#5F6670', bg: '#ECEAE6' },
};
