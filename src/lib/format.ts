const currency = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
const dateFmt = new Intl.DateTimeFormat('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });
const dateTimeFmt = new Intl.DateTimeFormat('es-MX', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export const formatMoney = (value: number | string | null | undefined) => currency.format(Number(value ?? 0));

/** Fechas tipo DATE (AAAA-MM-DD) se interpretan en hora local para no recorrer el día. */
export function formatDate(value: string | null | undefined) {
  if (!value) return '—';
  const d = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00`) : new Date(value);
  return dateFmt.format(d);
}

export const formatDateTime = (value: string | null | undefined) => (value ? dateTimeFmt.format(new Date(value)) : '—');

export const maskAccount = (value: string | null | undefined) =>
  value ? `•••• ${value.slice(-4)}` : '—';

export const percent = (part: number, total: number) => (total > 0 ? Math.min(100, (part / total) * 100) : 0);
