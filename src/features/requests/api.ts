import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { uploadRequestFile, type PickedFile } from '@/lib/files';
import { supabase } from '@/lib/supabase';
import { onlyDigits, parseAmount, type requestSchema } from '@/lib/validation';
import type { Database } from '@/types/database';
import type { z } from 'zod';

export type RequestStatus = Database['public']['Enums']['request_status'];
type Row = Database['public']['Tables']['payment_requests']['Row'];

export type RequestListItem = Pick<
  Row,
  'id' | 'folio' | 'supplier_name' | 'concept' | 'total' | 'status' | 'created_at' | 'invoice_number'
> & {
  departments: { name: string } | null;
  profiles: { full_name: string } | null;
};

/** clabe y card_number no son legibles por columna: se consultan con reveal_bank_details (queda en bitácora). */
export type RequestDetail = Omit<Row, 'clabe' | 'card_number'> & {
  departments: { name: string } | null;
  budget_items: { code: string; name: string } | null;
  requester: { full_name: string; email: string; departments: { name: string } | null } | null;
  payer: { full_name: string } | null;
  first_approver: { full_name: string } | null;
  approver: { full_name: string } | null;
  request_events: {
    id: number;
    from_status: RequestStatus | null;
    to_status: RequestStatus;
    comment: string | null;
    created_at: string;
    actor: { full_name: string } | null;
  }[];
};

export const PAGE_SIZE = 20;
const LIST_COLUMNS =
  'id, folio, supplier_name, concept, total, status, created_at, invoice_number, departments(name), profiles!payment_requests_requester_id_fkey(full_name)';
// Con búsqueda por solicitante se usa !inner para filtrar por la tabla relacionada.
const LIST_COLUMNS_SEARCH = LIST_COLUMNS.replace('_fkey(full_name)', '_fkey!inner(full_name)');

const DETAIL_COLUMNS = `id, folio, requester_id, department_id, fiscal_year, budget_item_id, invoice_number, invoice_date,
  supplier_name, supplier_rfc, concept, subtotal, tax_amount, total, payment_method, beneficiary_name, bank_name,
  bank_account_last4, notes, invoice_file_path, status, rejection_reason, payment_reference, receipt_file_path,
  paid_at, paid_by, created_at, updated_at, first_approved_by, first_approved_at, approved_by, approved_at,
  departments(name), budget_items(code, name),
  requester:profiles!payment_requests_requester_id_fkey(full_name, email, departments(name)),
  payer:profiles!payment_requests_paid_by_fkey(full_name),
  first_approver:profiles!payment_requests_first_approved_by_fkey(full_name),
  approver:profiles!payment_requests_approved_by_fkey(full_name),
  request_events(id, from_status, to_status, comment, created_at, actor:profiles(full_name))`;

export const requestKeys = {
  all: ['requests'] as const,
  list: (scope: 'mine' | 'all', status: RequestStatus | 'todas', search = '') =>
    ['requests', 'list', scope, status, search] as const,
  detail: (id: string) => ['requests', 'detail', id] as const,
};

/** Lista paginada (cursor por rango). RLS decide qué filas ve cada rol; `mine` filtra al solicitante. */
export function useRequestList(scope: 'mine' | 'all', status: RequestStatus | 'todas', userId?: string, requesterSearch = '') {
  const search = requesterSearch.trim().replace(/[%_,()]/g, ' ').slice(0, 60);
  return useInfiniteQuery({
    queryKey: requestKeys.list(scope, status, search),
    initialPageParam: 0,
    enabled: scope === 'all' || !!userId,
    queryFn: async ({ pageParam }) => {
      let q = supabase
        .from('payment_requests')
        .select(search ? LIST_COLUMNS_SEARCH : LIST_COLUMNS)
        .order('created_at', { ascending: false })
        .order('folio', { ascending: false })
        .range(pageParam, pageParam + PAGE_SIZE - 1);
      if (scope === 'mine' && userId) q = q.eq('requester_id', userId);
      if (status !== 'todas') q = q.eq('status', status);
      if (search) q = q.ilike('profiles.full_name', `%${search}%`);
      const { data, error } = await q;
      if (error) throw error;
      return data as unknown as RequestListItem[];
    },
    getNextPageParam: (last, pages) => (last.length < PAGE_SIZE ? undefined : pages.length * PAGE_SIZE),
  });
}

export function useRequestDetail(id: string) {
  return useQuery({
    queryKey: requestKeys.detail(id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('payment_requests')
        .select(DETAIL_COLUMNS)
        .eq('id', id)
        .order('created_at', { referencedTable: 'request_events', ascending: true })
        .single();
      if (error) throw error;
      return data as unknown as RequestDetail;
    },
  });
}

/** Revela CLABE / tarjeta completa. Sólo el solicitante o Finanzas; cada consulta queda en la bitácora. */
export function useRevealBankDetails(id: string) {
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc('reveal_bank_details', { p_request_id: id });
      if (error) throw error;
      return data?.[0] ?? { clabe: null, card_number: null };
    },
  });
}

/** Sólo las partidas autorizadas para el departamento del solicitante (la base también lo valida al guardar). */
export function useBudgetItems(departmentId: number | null | undefined) {
  return useQuery({
    queryKey: ['budget_items', departmentId],
    enabled: !!departmentId,
    staleTime: 60 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('department_budget_items')
        .select('budget_items!inner(id, code, name, active)')
        .eq('department_id', departmentId!)
        .eq('budget_items.active', true);
      if (error) throw error;
      return (data as unknown as { budget_items: { id: number; code: string; name: string } }[])
        .map((r) => r.budget_items)
        .sort((a, b) => a.code.localeCompare(b.code));
    },
  });
}

type ValidRequest = z.output<typeof requestSchema>;

export function useCreateRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ values, invoiceFile }: { values: ValidRequest; invoiceFile: PickedFile | null }) => {
      const isTransfer = values.paymentMethod === 'transferencia';
      // requester_id, department_id y status los asigna la base (default + trigger), no el cliente.
      const { data, error } = await supabase
        .from('payment_requests')
        .insert({
          // El trigger before_request_insert la reemplaza por el ejercicio vigente; se envía sólo porque la columna no tiene default.
          fiscal_year: 0,
          budget_item_id: values.budgetItemId,
          invoice_number: values.invoiceNumber,
          invoice_date: values.invoiceDate,
          supplier_name: values.supplierName,
          supplier_rfc: values.supplierRfc ? values.supplierRfc : null,
          concept: values.concept,
          subtotal: parseAmount(values.subtotal),
          tax_amount: parseAmount(values.taxAmount),
          payment_method: values.paymentMethod,
          beneficiary_name: values.beneficiaryName,
          bank_name: values.bankName,
          clabe: isTransfer ? onlyDigits(values.clabe ?? '') : null,
          card_number: isTransfer ? null : onlyDigits(values.cardNumber ?? ''),
          notes: values.notes?.trim() ? values.notes.trim() : null,
        })
        .select('id')
        .single();
      if (error) throw error;

      if (invoiceFile) {
        try {
          const path = await uploadRequestFile(data.id, 'factura', invoiceFile);
          const { error: attachError } = await supabase.rpc('attach_invoice', { p_request_id: data.id, p_path: path });
          if (attachError) throw attachError;
        } catch (e) {
          // La solicitud ya existe: no se pierde; el usuario puede reintentar el adjunto desde el detalle.
          return { id: data.id, invoiceError: e as Error };
        }
      }
      return { id: data.id, invoiceError: null };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: requestKeys.all });
      qc.invalidateQueries({ queryKey: ['budget'] });
    },
  });
}

/** Mutaciones de flujo: todas pasan por funciones RPC que validan rol y transición en la base. */
export function useRequestActions(id: string) {
  const qc = useQueryClient();
  const refresh = () => {
    qc.invalidateQueries({ queryKey: requestKeys.all });
    qc.invalidateQueries({ queryKey: ['budget'] });
    qc.invalidateQueries({ queryKey: ['notifications'] });
  };
  const rpc = async (promise: PromiseLike<{ error: unknown }>) => {
    const { error } = await promise;
    if (error) throw error;
  };

  return {
    /** Devuelve el estatus resultante: 'aprobada', o 'preaprobada' si el monto requiere segunda autorización. */
    approve: useMutation({
      mutationFn: async () => {
        const { data, error } = await supabase.rpc('approve_request', { p_request_id: id });
        if (error) throw error;
        return data as RequestStatus;
      },
      onSuccess: refresh,
    }),
    reject: useMutation({
      mutationFn: (reason: string) => rpc(supabase.rpc('reject_request', { p_request_id: id, p_reason: reason })),
      onSuccess: refresh,
    }),
    cancel: useMutation({ mutationFn: () => rpc(supabase.rpc('cancel_request', { p_request_id: id })), onSuccess: refresh }),
    markPaid: useMutation({
      mutationFn: async ({ reference, file }: { reference: string; file: PickedFile }) => {
        const path = await uploadRequestFile(id, 'comprobante', file);
        await rpc(supabase.rpc('mark_request_paid', { p_request_id: id, p_payment_reference: reference, p_receipt_path: path }));
      },
      onSuccess: refresh,
    }),
    attachInvoice: useMutation({
      mutationFn: async (file: PickedFile) => {
        const path = await uploadRequestFile(id, 'factura', file);
        await rpc(supabase.rpc('attach_invoice', { p_request_id: id, p_path: path }));
      },
      onSuccess: refresh,
    }),
  };
}
