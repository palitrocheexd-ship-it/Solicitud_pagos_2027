import { z } from 'zod';

import { isValidCard, isValidClabe } from './banking';

export { bankFromClabe, isValidCard, isValidClabe } from './banking';

export const onlyDigits = (v: string) => v.replace(/\D/g, '');

export { sanitizeAmount, sanitizeInvoice, sanitizePersonName, sanitizeRfc } from './inputFormat';

/** Convierte "1,234.50" o "$1234.5" a número; NaN si no es válido. */
export function parseAmount(raw: string): number {
  const cleaned = raw.replace(/[$,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return Number.NaN;
  return Number(cleaned);
}

const todayPlusOne = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
};

const amount = (label: string, { allowZero = false } = {}) =>
  z
    .string()
    .trim()
    .min(1, `${label} es obligatorio`)
    .refine((v) => !Number.isNaN(parseAmount(v)), `${label}: usa un número con máximo 2 decimales`)
    .refine((v) => (allowZero ? parseAmount(v) >= 0 : parseAmount(v) > 0), `${label} debe ser mayor a 0`);

export const requestSchema = z
  .object({
    budgetItemId: z.number({ required_error: 'Selecciona la partida presupuestal' }).int().positive(),
    invoiceNumber: z
      .string()
      .trim()
      .min(1, 'El número de factura es obligatorio')
      .max(60)
      .refine((v) => v.toUpperCase() !== 'PENDIENTE', 'No se permite "PENDIENTE": captura el folio real de la factura'),
    invoiceDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Usa el formato AAAA-MM-DD')
      .refine((v) => {
        // Rechaza fechas imposibles (ej. 2026-02-31) que JS "corrige" al mes siguiente.
        const [y, m, day] = v.split('-').map(Number) as [number, number, number];
        const d = new Date(y, m - 1, day);
        return d.getFullYear() === y && d.getMonth() === m - 1 && d.getDate() === day;
      }, 'Fecha inválida')
      .refine((v) => v >= '2020-01-01', 'La fecha debe ser posterior a 2020-01-01')
      .refine((v) => v <= todayPlusOne(), 'La fecha de factura no puede ser futura'),
    supplierName: z.string().trim().min(2, 'Indica el proveedor').max(200),
    supplierRfc: z
      .string()
      .trim()
      .toUpperCase()
      .refine((v) => v === '' || /^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/.test(v), 'RFC inválido')
      .optional(),
    concept: z.string().trim().min(3, 'Describe el concepto').max(500),
    subtotal: amount('El subtotal'),
    taxAmount: amount('El IVA', { allowZero: true }),
    paymentMethod: z.enum(['transferencia', 'tarjeta']),
    beneficiaryName: z.string().trim().min(2, 'Indica el titular de la cuenta').max(200),
    bankName: z.string().trim().min(2, 'Indica el banco').max(80),
    clabe: z.string().optional(),
    cardNumber: z.string().optional(),
    notes: z.string().max(1000).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.paymentMethod === 'transferencia' && !isValidClabe(onlyDigits(data.clabe ?? ''))) {
      ctx.addIssue({ code: 'custom', path: ['clabe'], message: 'CLABE inválida: deben ser 18 dígitos con dígito verificador correcto' });
    }
    if (data.paymentMethod === 'tarjeta' && !isValidCard(onlyDigits(data.cardNumber ?? ''))) {
      ctx.addIssue({ code: 'custom', path: ['cardNumber'], message: 'Número de tarjeta inválido' });
    }
  });

export type RequestFormValues = z.input<typeof requestSchema>;
export type RequestFormErrors = Partial<Record<keyof RequestFormValues, string>>;

export function validateRequest(values: RequestFormValues) {
  const result = requestSchema.safeParse(values);
  if (result.success) return { ok: true as const, data: result.data };
  const errors: RequestFormErrors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0] as keyof RequestFormValues;
    if (field && !errors[field]) errors[field] = issue.message;
  }
  return { ok: false as const, errors };
}
