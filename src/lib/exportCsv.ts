import { Platform } from 'react-native';

export type CsvColumn<T> = { header: string; value: (row: T) => string | number | null | undefined };

const escapeCell = (v: string | number | null | undefined) => {
  if (v === null || v === undefined) return '';
  let s = String(v);
  // Evita que Excel interprete el contenido como fórmula (inyección CSV).
  if (/^[=+\-@\t\r]/.test(s) && typeof v !== 'number') s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** CSV con BOM UTF-8 para que Excel muestre bien acentos y ñ. */
export function toCsv<T>(rows: T[], columns: CsvColumn<T>[]) {
  const lines = [columns.map((c) => escapeCell(c.header)).join(',')];
  for (const r of rows) lines.push(columns.map((c) => escapeCell(c.value(r))).join(','));
  return '\uFEFF' + lines.join('\r\n');
}

/** Descarga un archivo en el navegador. En app móvil devuelve false (aún no soportado). */
export function downloadFile(filename: string, content: string, mime = 'text/csv;charset=utf-8') {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return false;
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

export const today = () => new Date().toISOString().slice(0, 10);
