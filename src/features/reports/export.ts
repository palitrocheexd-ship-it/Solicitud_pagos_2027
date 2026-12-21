import type { BreakdownRow, BudgetRow, RequestStatus } from '@/features/budget/api';
import { downloadFile, toCsv, today } from '@/lib/exportCsv';
import { supabase } from '@/lib/supabase';
import { statusMeta } from '@/theme';

const BATCH = 1000;
const MAX_ROWS = 20000;

type ExportRow = {
  folio: number;
  created_at: string;
  fiscal_year: number;
  invoice_number: string;
  invoice_date: string;
  supplier_name: string;
  supplier_rfc: string | null;
  concept: string;
  subtotal: number;
  tax_amount: number;
  total: number;
  payment_method: string;
  beneficiary_name: string;
  bank_name: string;
  bank_account_last4: string | null;
  status: RequestStatus;
  rejection_reason: string | null;
  payment_reference: string | null;
  paid_at: string | null;
  approved_at: string | null;
  departments: { name: string } | null;
  budget_items: { code: string; name: string } | null;
  requester: { full_name: string; email: string } | null;
  approver: { full_name: string } | null;
  payer: { full_name: string } | null;
};

const COLUMNS = `folio, created_at, fiscal_year, invoice_number, invoice_date, supplier_name, supplier_rfc, concept,
  subtotal, tax_amount, total, payment_method, beneficiary_name, bank_name, bank_account_last4, status, rejection_reason,
  payment_reference, paid_at, approved_at, departments(name), budget_items(code, name),
  requester:profiles!payment_requests_requester_id_fkey(full_name, email),
  approver:profiles!payment_requests_approved_by_fkey(full_name),
  payer:profiles!payment_requests_paid_by_fkey(full_name)`;

const date = (v: string | null) => (v ? v.slice(0, 10) : '');

/**
 * Exporta las solicitudes visibles para el usuario (RLS: Finanzas ve todas, un colaborador las suyas).
 * Los datos bancarios salen enmascarados (últimos 4 dígitos), igual que en pantalla.
 */
export async function exportRequests(filters: { status?: RequestStatus | 'todas'; year?: number; mineOf?: string }) {
  const rows: ExportRow[] = [];
  for (let from = 0; from < MAX_ROWS; from += BATCH) {
    let q = supabase.from('payment_requests').select(COLUMNS).order('folio', { ascending: true }).range(from, from + BATCH - 1);
    if (filters.status && filters.status !== 'todas') q = q.eq('status', filters.status);
    if (filters.year) q = q.eq('fiscal_year', filters.year);
    if (filters.mineOf) q = q.eq('requester_id', filters.mineOf);
    const { data, error } = await q;
    if (error) throw error;
    rows.push(...(data as unknown as ExportRow[]));
    if (!data || data.length < BATCH) break;
  }
  const csv = toCsv(rows, [
    { header: 'Folio', value: (r) => r.folio },
    { header: 'Registrada', value: (r) => date(r.created_at) },
    { header: 'Ejercicio', value: (r) => r.fiscal_year },
    { header: 'Área', value: (r) => r.departments?.name },
    { header: 'Solicitante', value: (r) => r.requester?.full_name },
    { header: 'Correo del solicitante', value: (r) => r.requester?.email },
    { header: 'Cuenta', value: (r) => r.budget_items?.code },
    { header: 'Nombre de la cuenta', value: (r) => r.budget_items?.name },
    { header: 'Proveedor', value: (r) => r.supplier_name },
    { header: 'RFC', value: (r) => r.supplier_rfc },
    { header: 'Factura', value: (r) => r.invoice_number },
    { header: 'Fecha de factura', value: (r) => r.invoice_date },
    { header: 'Concepto', value: (r) => r.concept },
    { header: 'Subtotal', value: (r) => Number(r.subtotal) },
    { header: 'IVA', value: (r) => Number(r.tax_amount) },
    { header: 'Total', value: (r) => Number(r.total) },
    { header: 'Método', value: (r) => (r.payment_method === 'transferencia' ? 'Transferencia' : 'Tarjeta') },
    { header: 'Titular', value: (r) => r.beneficiary_name },
    { header: 'Banco', value: (r) => r.bank_name },
    { header: 'Cuenta (últimos 4)', value: (r) => r.bank_account_last4 },
    { header: 'Estatus', value: (r) => statusMeta[r.status].label },
    { header: 'Aprobó', value: (r) => r.approver?.full_name },
    { header: 'Fecha de aprobación', value: (r) => date(r.approved_at) },
    { header: 'Pagó', value: (r) => r.payer?.full_name },
    { header: 'Fecha de pago', value: (r) => date(r.paid_at) },
    { header: 'Referencia de pago', value: (r) => r.payment_reference },
    { header: 'Motivo de rechazo', value: (r) => r.rejection_reason },
  ]);
  const ok = downloadFile(`solicitudes-${filters.year ?? 'todas'}-${today()}.csv`, csv);
  return { ok, count: rows.length, truncated: rows.length >= MAX_ROWS };
}

/** Presupuesto por área y desglose por cuenta del ejercicio, en un solo archivo. */
export function exportBudget(year: number, summary: BudgetRow[], breakdown: BreakdownRow[]) {
  const assigned = new Map(summary.map((r) => [r.department_id, r]));
  const lines = toCsv(
    [
      ...summary.map((r) => ({ kind: 'Área', area: r.department_name, code: '', name: '', assigned: r.assigned, exercised: r.exercised, committed: r.committed, free: r.assigned - r.exercised - r.committed })),
      ...breakdown
        .filter((r) => r.request_count > 0 || assigned.has(r.department_id))
        .map((r) => ({ kind: 'Cuenta', area: r.department_name, code: r.item_code, name: r.item_name, assigned: null as number | null, exercised: r.exercised, committed: r.committed, free: null as number | null })),
    ],
    [
      { header: 'Nivel', value: (r) => r.kind },
      { header: 'Área', value: (r) => r.area },
      { header: 'Cuenta', value: (r) => r.code },
      { header: 'Nombre de la cuenta', value: (r) => r.name },
      { header: 'Asignado', value: (r) => r.assigned },
      { header: 'Ejercido (pagado)', value: (r) => r.exercised },
      { header: 'En trámite', value: (r) => r.committed },
      { header: 'Disponible', value: (r) => r.free },
    ],
  );
  return downloadFile(`presupuesto-${year}-${today()}.csv`, lines);
}
