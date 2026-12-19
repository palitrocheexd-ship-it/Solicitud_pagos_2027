-- Helpers (schema privado, no expuesto por la API)
create or replace function private.current_app_role()
returns public.app_role language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function private.is_finance()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select role in ('finanzas','admin') from public.profiles where id = auth.uid()), false)
$$;
grant usage on schema private to authenticated;
grant execute on function private.current_app_role() to authenticated;
grant execute on function private.is_finance() to authenticated;

-- Perfil automático al crear usuario (rol y departamento sólo los asigna un admin)
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)), new.email);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- Disponible = asignado - ejercido (pagado) - comprometido (enviada/aprobada)
create or replace function private.department_available(p_department smallint, p_year smallint, p_exclude uuid default null)
returns numeric language sql stable security definer set search_path = '' as $$
  select coalesce((select assigned_amount from public.budgets where department_id = p_department and fiscal_year = p_year), 0)
       - coalesce((select sum(total) from public.payment_requests
                   where department_id = p_department and fiscal_year = p_year
                     and status in ('enviada','aprobada','pagada')
                     and (p_exclude is null or id <> p_exclude)), 0)
$$;

-- Antes de insertar: forzar solicitante, departamento, estatus y validar presupuesto
create or replace function private.before_request_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_dept smallint; v_available numeric;
begin
  select department_id into v_dept from public.profiles where id = auth.uid();
  if v_dept is null then
    raise exception 'Tu usuario no tiene departamento asignado. Contacta a Finanzas.' using errcode = 'P0001';
  end if;
  new.requester_id := auth.uid();
  new.department_id := v_dept;
  new.status := 'enviada';
  new.rejection_reason := null; new.payment_reference := null; new.receipt_file_path := null;
  new.paid_at := null; new.paid_by := null;
  new.invoice_number := upper(btrim(new.invoice_number));
  if not exists (select 1 from public.budgets where department_id = v_dept and fiscal_year = new.fiscal_year) then
    raise exception 'Tu departamento no tiene presupuesto asignado para %.', new.fiscal_year using errcode = 'P0001';
  end if;
  v_available := private.department_available(v_dept, new.fiscal_year);
  if (new.subtotal + new.tax_amount) > v_available then
    raise exception 'El monto excede el presupuesto disponible del departamento (disponible: %).', to_char(v_available, 'FM$999,999,990.00') using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger payment_requests_before_insert before insert on public.payment_requests
  for each row execute function private.before_request_insert();

create or replace function private.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
create trigger payment_requests_touch before update on public.payment_requests
  for each row execute function private.touch_updated_at();

-- Bitácora + notificaciones
create or replace function private.after_request_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_label text;
begin
  if tg_op = 'INSERT' then
    insert into public.request_events(request_id, actor_id, from_status, to_status, comment)
    values (new.id, new.requester_id, null, new.status, 'Solicitud registrada');
    insert into public.notifications(user_id, request_id, title, body)
    select p.id, new.id, 'Nueva solicitud de pago #' || new.folio,
           new.supplier_name || ' · ' || to_char(new.total, 'FM$999,999,990.00')
    from public.profiles p where p.role in ('finanzas','admin');
  elsif new.status is distinct from old.status then
    insert into public.request_events(request_id, actor_id, from_status, to_status, comment)
    values (new.id, auth.uid(), old.status, new.status,
            case new.status when 'rechazada' then new.rejection_reason
                            when 'pagada' then 'Referencia: ' || coalesce(new.payment_reference,'—') end);
    v_label := case new.status when 'aprobada' then 'fue aprobada' when 'rechazada' then 'fue rechazada'
                               when 'pagada' then 'fue pagada' when 'cancelada' then 'fue cancelada' else 'cambió de estatus' end;
    if new.requester_id is distinct from auth.uid() then
      insert into public.notifications(user_id, request_id, title, body)
      values (new.requester_id, new.id, 'Tu solicitud #' || new.folio || ' ' || v_label,
              case new.status when 'pagada' then 'El comprobante de pago ya está disponible.'
                              when 'rechazada' then 'Motivo: ' || coalesce(new.rejection_reason,'')
                              else new.supplier_name || ' · ' || to_char(new.total, 'FM$999,999,990.00') end);
    end if;
  end if;
  return null;
end $$;
create trigger payment_requests_after_change after insert or update on public.payment_requests
  for each row execute function private.after_request_change();

-- Transiciones de estatus (única vía de actualización)
create or replace function public.approve_request(p_request_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_finance() then raise exception 'No autorizado' using errcode = '42501'; end if;
  update public.payment_requests set status = 'aprobada' where id = p_request_id and status = 'enviada';
  if not found then raise exception 'La solicitud no está en estatus "enviada".' using errcode = 'P0001'; end if;
end $$;

create or replace function public.reject_request(p_request_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_finance() then raise exception 'No autorizado' using errcode = '42501'; end if;
  if length(btrim(coalesce(p_reason,''))) < 5 then raise exception 'Indica un motivo de rechazo (mín. 5 caracteres).' using errcode = 'P0001'; end if;
  update public.payment_requests set status = 'rechazada', rejection_reason = btrim(p_reason)
  where id = p_request_id and status in ('enviada','aprobada');
  if not found then raise exception 'La solicitud ya no puede rechazarse.' using errcode = 'P0001'; end if;
end $$;

create or replace function public.mark_request_paid(p_request_id uuid, p_payment_reference text, p_receipt_path text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_finance() then raise exception 'No autorizado' using errcode = '42501'; end if;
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

create or replace function public.cancel_request(p_request_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.payment_requests set status = 'cancelada'
  where id = p_request_id and requester_id = auth.uid() and status = 'enviada';
  if not found then raise exception 'Sólo puedes cancelar tus solicitudes en estatus "enviada".' using errcode = 'P0001'; end if;
end $$;

create or replace function public.attach_invoice(p_request_id uuid, p_path text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_path not like ('requests/' || p_request_id::text || '/factura-%') then
    raise exception 'Ruta de archivo inválida' using errcode = 'P0001';
  end if;
  update public.payment_requests set invoice_file_path = p_path
  where id = p_request_id and requester_id = auth.uid() and status = 'enviada';
  if not found then raise exception 'No puedes adjuntar factura a esta solicitud.' using errcode = 'P0001'; end if;
end $$;

-- Dashboard presupuestal: Finanzas ve todo, colaborador sólo su departamento
create or replace function public.get_budget_summary(p_year smallint default 2027)
returns table (department_id smallint, department_name text, assigned numeric, exercised numeric, committed numeric, available numeric, paid_count bigint)
language sql stable security definer set search_path = '' as $$
  select d.id, d.name, b.assigned_amount,
         coalesce(sum(r.total) filter (where r.status = 'pagada'), 0),
         coalesce(sum(r.total) filter (where r.status in ('enviada','aprobada')), 0),
         b.assigned_amount - coalesce(sum(r.total) filter (where r.status = 'pagada'), 0),
         count(r.id) filter (where r.status = 'pagada')
  from public.budgets b
  join public.departments d on d.id = b.department_id
  left join public.payment_requests r on r.department_id = b.department_id and r.fiscal_year = b.fiscal_year
  where b.fiscal_year = p_year
    and (private.is_finance() or b.department_id = (select department_id from public.profiles where id = auth.uid()))
  group by d.id, d.name, b.assigned_amount
  order by d.name
$$;

revoke execute on all functions in schema public from public, anon;
grant execute on function public.approve_request(uuid), public.reject_request(uuid, text),
  public.mark_request_paid(uuid, text, text), public.cancel_request(uuid), public.attach_invoice(uuid, text),
  public.get_budget_summary(smallint), public.is_valid_clabe(text), public.is_valid_card(text) to authenticated;

-- RLS
alter table public.departments enable row level security;
alter table public.budget_items enable row level security;
alter table public.budgets enable row level security;
alter table public.profiles enable row level security;
alter table public.payment_requests enable row level security;
alter table public.request_events enable row level security;
alter table public.notifications enable row level security;

create policy "catálogo visible" on public.departments for select to authenticated using (true);
create policy "partidas visibles" on public.budget_items for select to authenticated using (true);
create policy "presupuesto propio o finanzas" on public.budgets for select to authenticated
  using ((select private.is_finance()) or department_id = (select department_id from public.profiles where id = (select auth.uid())));

create policy "perfil propio o finanzas" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.is_finance()));

create policy "ver solicitudes propias o finanzas" on public.payment_requests for select to authenticated
  using (requester_id = (select auth.uid()) or (select private.is_finance()));
create policy "crear solicitud propia" on public.payment_requests for insert to authenticated
  with check (requester_id = (select auth.uid()));

create policy "ver bitácora de solicitudes visibles" on public.request_events for select to authenticated
  using (exists (select 1 from public.payment_requests r where r.id = request_id
                 and (r.requester_id = (select auth.uid()) or (select private.is_finance()))));

create policy "ver mis notificaciones" on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy "marcar mis notificaciones" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Privilegios de columna: sólo read_at es editable en notificaciones
revoke update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;
revoke insert, update, delete on public.payment_requests from anon;
revoke all on public.payment_requests, public.notifications, public.request_events, public.profiles, public.budgets from anon;

-- Realtime para notificaciones
alter publication supabase_realtime add table public.notifications;
