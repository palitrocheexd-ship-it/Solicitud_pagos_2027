-- 013 · Segregación de funciones: nadie aprueba ni paga sus propias solicitudes.
-- Un usuario de Finanzas o un administrador con área asignada puede registrar solicitudes. Hasta ahora podía
-- también aprobarlas (o dar la segunda autorización) y registrar su pago él mismo. La aprobación, la segunda
-- firma, el comprobante y el pago deben venir de una persona distinta a quien pidió.
-- Rechazar y cancelar no cambian.

create or replace function public.approve_request(p_request_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare r public.payment_requests; v_threshold numeric;
begin
  if not private.is_finance() then raise exception 'No autorizado' using errcode = '42501'; end if;
  select * into r from public.payment_requests where id = p_request_id for update;
  if not found then raise exception 'Solicitud no encontrada.' using errcode = 'P0001'; end if;

  if r.requester_id = auth.uid() and r.status in ('enviada', 'preaprobada') then
    raise exception 'No puedes aprobar una solicitud que registraste tú. Debe aprobarla otra persona de Finanzas o un administrador.'
      using errcode = '42501';
  end if;

  if r.status = 'enviada' then
    select second_approval_threshold into v_threshold from public.organization_settings where id;
    if v_threshold is not null and r.total > v_threshold then
      update public.payment_requests
         set status = 'preaprobada', first_approved_by = auth.uid(), first_approved_at = now()
       where id = p_request_id;
      return 'preaprobada';
    end if;
    update public.payment_requests
       set status = 'aprobada', approved_by = auth.uid(), approved_at = now()
     where id = p_request_id;
    return 'aprobada';
  elsif r.status = 'preaprobada' then
    if not private.is_admin() then
      raise exception 'La segunda autorización la da un administrador.' using errcode = '42501';
    end if;
    if r.first_approved_by = auth.uid() then
      raise exception 'La segunda autorización debe darla una persona distinta a quien preaprobó.' using errcode = 'P0001';
    end if;
    update public.payment_requests
       set status = 'aprobada', approved_by = auth.uid(), approved_at = now()
     where id = p_request_id;
    return 'aprobada';
  end if;
  raise exception 'La solicitud ya no puede aprobarse.' using errcode = 'P0001';
end $$;
revoke all on function public.approve_request(uuid) from public, anon;
grant execute on function public.approve_request(uuid) to authenticated;

create or replace function public.mark_request_paid(p_request_id uuid, p_payment_reference text, p_receipt_path text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_requester uuid;
begin
  if not private.is_finance() then raise exception 'No autorizado' using errcode = '42501'; end if;
  select requester_id into v_requester from public.payment_requests where id = p_request_id for update;
  if v_requester = auth.uid() then
    raise exception 'No puedes registrar el pago de una solicitud que registraste tú. Debe hacerlo otra persona de Finanzas o un administrador.'
      using errcode = '42501';
  end if;
  if length(btrim(coalesce(p_payment_reference,''))) < 3 then raise exception 'Captura la referencia del pago.' using errcode = 'P0001'; end if;
  if p_receipt_path is null or p_receipt_path not like ('requests/' || p_request_id::text || '/%') then
    raise exception 'Sube el comprobante de pago.' using errcode = 'P0001';
  end if;
  update public.payment_requests
     set status = 'pagada', payment_reference = btrim(p_payment_reference), receipt_file_path = p_receipt_path,
         paid_at = now(), paid_by = auth.uid()
   where id = p_request_id and status = 'aprobada';
  if not found then raise exception 'Sólo se pueden pagar solicitudes aprobadas.' using errcode = 'P0001'; end if;
end $$;
revoke all on function public.mark_request_paid(uuid, text, text) from public, anon;
grant execute on function public.mark_request_paid(uuid, text, text) to authenticated;

-- El comprobante lo sube quien paga: tampoco sobre una solicitud propia.
drop policy if exists "finanzas sube comprobante" on storage.objects;
create policy "finanzas sube comprobante" on storage.objects for insert to authenticated
with check (
  bucket_id = 'documents' and (storage.foldername(name))[1] = 'requests'
  and storage.filename(name) like 'comprobante-%'
  and (select private.is_finance())
  and exists (select 1 from public.payment_requests r
              where r.id::text = (storage.foldername(name))[2] and r.status = 'aprobada'
                and r.requester_id <> (select auth.uid()))
);
