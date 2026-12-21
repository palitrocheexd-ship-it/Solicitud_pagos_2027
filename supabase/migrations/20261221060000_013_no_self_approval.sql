-- 013 · Segregación de funciones: nadie aprueba sus propias solicitudes.
-- Un usuario de Finanzas o un administrador con área asignada puede registrar solicitudes. Hasta ahora podía
-- también aprobarlas (o dar la segunda autorización) él mismo. La aprobación, y la segunda firma, deben venir
-- de una persona distinta a quien pidió. Rechazar, pagar y cancelar no cambian.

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
