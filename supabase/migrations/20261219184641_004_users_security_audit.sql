-- 1. Estado de la cuenta
alter table public.profiles
  add column active boolean not null default true,
  add column must_change_password boolean not null default false,
  add column updated_at timestamptz not null default now();

create trigger profiles_touch before update on public.profiles
  for each row execute function private.touch_updated_at();

-- 2. Helpers de autorización (sólo cuentas activas)
create or replace function private.is_finance()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select active and role in ('finanzas','admin') from public.profiles where id = auth.uid()), false)
$$;

create or replace function private.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select active and role = 'admin' from public.profiles where id = auth.uid()), false)
$$;

create or replace function private.can_operate()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select active and not must_change_password from public.profiles where id = auth.uid()), false)
$$;
grant execute on function private.is_admin(), private.can_operate() to authenticated;

-- 3. Bitácora de seguridad
create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  target_type text not null,
  target_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_created_idx on public.audit_log(created_at desc);
create index audit_log_actor_idx on public.audit_log(actor_id);
alter table public.audit_log enable row level security;
create policy "sólo admin lee bitácora" on public.audit_log for select to authenticated
  using ((select private.is_admin()));
revoke all on public.audit_log from anon;
revoke insert, update, delete on public.audit_log from authenticated;

create or replace function private.log_audit(p_action text, p_target_type text, p_target_id text, p_details jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.audit_log(actor_id, action, target_type, target_id, details)
  values (auth.uid(), p_action, p_target_type, p_target_id, coalesce(p_details, '{}'::jsonb))
$$;

-- 4. Cuentas inactivas o con contraseña temporal no pueden operar
drop policy "crear solicitud propia" on public.payment_requests;
create policy "crear solicitud propia" on public.payment_requests for insert to authenticated
  with check (requester_id = (select auth.uid()) and (select private.can_operate()));

create or replace function public.cancel_request(p_request_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.can_operate() then raise exception 'Tu cuenta no puede operar.' using errcode = '42501'; end if;
  update public.payment_requests set status = 'cancelada'
  where id = p_request_id and requester_id = auth.uid() and status = 'enviada';
  if not found then raise exception 'Sólo puedes cancelar tus solicitudes en estatus "enviada".' using errcode = 'P0001'; end if;
end $$;

create or replace function public.attach_invoice(p_request_id uuid, p_path text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.can_operate() then raise exception 'Tu cuenta no puede operar.' using errcode = '42501'; end if;
  if p_path not like ('requests/' || p_request_id::text || '/factura-%') then
    raise exception 'Ruta de archivo inválida' using errcode = 'P0001';
  end if;
  update public.payment_requests set invoice_file_path = p_path
  where id = p_request_id and requester_id = auth.uid() and status = 'enviada';
  if not found then raise exception 'No puedes adjuntar factura a esta solicitud.' using errcode = 'P0001'; end if;
end $$;

-- 5. Datos bancarios: ocultos por privilegio de columna; sólo últimos 4 dígitos visibles
alter table public.payment_requests
  add column bank_account_last4 text generated always as (right(coalesce(clabe, card_number), 4)) stored;

revoke select on public.payment_requests from authenticated;
grant select (id, folio, requester_id, department_id, fiscal_year, budget_item_id, invoice_number, invoice_date,
  supplier_name, supplier_rfc, concept, subtotal, tax_amount, total, payment_method, beneficiary_name, bank_name,
  notes, invoice_file_path, status, rejection_reason, payment_reference, receipt_file_path, paid_at, paid_by,
  created_at, updated_at, bank_account_last4) on public.payment_requests to authenticated;

create or replace function public.reveal_bank_details(p_request_id uuid)
returns table (clabe text, card_number text)
language plpgsql security definer set search_path = '' as $$
declare v_owner uuid;
begin
  select r.requester_id into v_owner from public.payment_requests r where r.id = p_request_id;
  if v_owner is null then raise exception 'Solicitud no encontrada' using errcode = 'P0002'; end if;
  if not (private.is_finance() or (v_owner = auth.uid() and private.can_operate())) then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  perform private.log_audit('bank_details.viewed', 'payment_request', p_request_id::text, '{}'::jsonb);
  return query select r.clabe, r.card_number from public.payment_requests r where r.id = p_request_id;
end $$;

-- 6. Auditar cambios de estatus hechos por Finanzas
create or replace function private.audit_request_status()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status is distinct from old.status then
    perform private.log_audit('request.' || new.status::text, 'payment_request', new.id::text,
      jsonb_build_object('folio', new.folio, 'from', old.status, 'total', new.total));
  end if;
  return null;
end $$;
create trigger payment_requests_audit after update on public.payment_requests
  for each row execute function private.audit_request_status();

revoke execute on function public.reveal_bank_details(uuid) from public, anon;
grant execute on function public.reveal_bank_details(uuid) to authenticated;
