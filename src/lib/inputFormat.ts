// ---- Saneadores de entrada: impiden escribir caracteres fuera de formato ----

/** Importe: sólo dígitos y un punto decimal, máximo 2 decimales y 10 enteros. */
export function sanitizeAmount(raw: string): string {
  const cleaned = raw.replace(/[^\d.]/g, '');
  const [int = '', ...rest] = cleaned.split('.');
  const dec = rest.join('').slice(0, 2);
  const intPart = int.slice(0, 10);
  return rest.length > 0 ? `${intPart}.${dec}` : intPart;
}

/** Folio de factura: mayúsculas, dígitos, guion y diagonal (serie-folio o UUID del CFDI). */
export const sanitizeInvoice = (raw: string) => raw.toUpperCase().replace(/[^A-Z0-9\-/]/g, '').slice(0, 40);

/** RFC: letras (incluye Ñ y &) y dígitos, máximo 13. */
export const sanitizeRfc = (raw: string) => raw.toUpperCase().replace(/[^A-ZÑ&0-9]/g, '').slice(0, 13);

/** Nombres de personas / bancos: letras, espacios y puntuación básica (sin dígitos ni símbolos raros). */
export const sanitizePersonName = (raw: string) => raw.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ .,&'-]/g, '').slice(0, 200);

/** Máscara AAAA-MM-DD: sólo dígitos y guiones automáticos (campo de fecha en iOS/Android). */
export function maskDate(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 8);
  if (d.length <= 4) return d;
  if (d.length <= 6) return `${d.slice(0, 4)}-${d.slice(4)}`;
  return `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`;
}
