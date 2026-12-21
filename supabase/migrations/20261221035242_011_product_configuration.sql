-- 011 · Producto independiente: configuración de la empresa, catálogos administrables,
-- ejercicio fiscal configurable, aprobación por montos y avisos por correo.

-- ───────────────────────── Configuración de la empresa (una sola fila) ─────────────────────────
create table if not exists public.organization_settings (
  id boolean primary key default true check (id),
  company_name text not null default 'Mi empresa' check (length(btrim(company_name)) between 2 and 120),
  current_fiscal_year smallint not null default extract(year from now())::smallint
    check (current_fiscal_year between 2020 and 2100),
  vat_rate numeric(5,4) not null default 0.16 check (vat_rate between 0 and 1),
  -- Solicitudes con total MAYOR a este monto requieren una segunda autorización (administrador). Null = desactivado.
  second_approval_threshold numeric(14,2) check (second_approval_threshold is null or second_approval_threshold > 0),
  email_notifications boolean not null default false,
  app_url text check (app_url is null or app_url ~ '^https://'),
  setup_completed boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into public.organization_settings (id) values (true) on conflict (id) do nothing;

alter table public.organization_settings enable row level security;
create policy "configuración visible" on public.organization_settings
  for select to authenticated using (true);
create policy "sólo admin configura" on public.organization_settings
  for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
revoke insert, delete on public.organization_settings from anon, authenticated;

create trigger organization_settings_touch before update on public.organization_settings
  for each row execute function private.touch_updated_at();

-- Nombre de la empresa y estado de instalación para la pantalla de inicio de sesión (sin sesión).
create or replace function public.get_branding()
returns table(company_name text, setup_completed boolean)
language sql stable security definer set search_path = '' as $$
  select company_name, setup_completed from public.organization_settings where id
$$;
revoke all on function public.get_branding() from public;
grant execute on function public.get_branding() to anon, authenticated;

create or replace function private.current_fiscal_year()
returns smallint language sql stable security definer set search_path = '' as $$
  select coalesce((select current_fiscal_year from public.organization_settings where id),
                  extract(year from now())::smallint)
$$;

-- ───────────────────────── Catálogos administrables ─────────────────────────
alter table public.departments add column if not exists active boolean not null default true;
alter table public.departments add constraint departments_name_len check (length(btrim(name)) between 2 and 80) not valid;
alter table public.budget_items add constraint budget_items_code_len check (length(btrim(code)) between 1 and 20) not valid;
alter table public.budget_items add constraint budget_items_name_len check (length(btrim(name)) between 2 and 120) not valid;

create policy "admin crea áreas" on public.departments for insert to authenticated with check ((select private.is_admin()));
create policy "admin edita áreas" on public.departments for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admin borra áreas" on public.departments for delete to authenticated using ((select private.is_admin()));

create policy "admin crea cuentas" on public.budget_items for insert to authenticated with check ((select private.is_admin()));
create policy "admin edita cuentas" on public.budget_items for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admin borra cuentas" on public.budget_items for delete to authenticated using ((select private.is_admin()));

grant insert, delete on public.department_budget_items to authenticated;
create policy "admin asigna cuentas" on public.department_budget_items for insert to authenticated with check ((select private.is_admin()));
create policy "admin quita cuentas" on public.department_budget_items for delete to authenticated using ((select private.is_admin()));

create policy "admin crea presupuestos" on public.budgets for insert to authenticated with check ((select private.is_admin()));
create policy "admin edita presupuestos" on public.budgets for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admin borra presupuestos" on public.budgets for delete to authenticated using ((select private.is_admin()));

-- Un presupuesto no puede quedar por debajo de lo ya pagado + en trámite, ni borrarse si tiene solicitudes.
create or replace function private.guard_budget()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_used numeric;
begin
  if tg_op = 'DELETE' then
    if exists (select 1 from public.payment_requests
               where department_id = old.department_id and fiscal_year = old.fiscal_year) then
      raise exception 'Este presupuesto ya tiene solicitudes; en lugar de borrarlo, ajusta el monto.' using errcode = 'P0001';
    end if;
    return old;
  end if;
  select coalesce(sum(total), 0) into v_used from public.payment_requests
   where department_id = new.department_id and fiscal_year = new.fiscal_year
     and status in ('enviada','preaprobada','aprobada','pagada');
  if new.assigned_amount < v_used then
    raise exception 'El monto no puede ser menor a lo ya pagado y en trámite (%).', to_char(v_used, 'FM$999,999,990.00')
      using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists budgets_guard on public.budgets;
create trigger budgets_guard before insert or update or delete on public.budgets
  for each row execute function private.guard_budget();

-- Bitácora de cambios en configuración y catálogos.
create or replace function private.audit_catalog()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_row jsonb;
begin
  v_row := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  perform private.log_audit('catalog.' || tg_table_name || '.' || lower(tg_op), tg_table_name,
    coalesce(v_row->>'id', v_row->>'department_id'),
    case when tg_op = 'UPDATE' then jsonb_build_object('antes', to_jsonb(old), 'después', v_row) else v_row end);
  return null;
end $$;
create trigger departments_audit after insert or update or delete on public.departments for each row execute function private.audit_catalog();
create trigger budget_items_audit after insert or update or delete on public.budget_items for each row execute function private.audit_catalog();
create trigger department_budget_items_audit after insert or delete on public.department_budget_items for each row execute function private.audit_catalog();
create trigger budgets_audit after insert or update or delete on public.budgets for each row execute function private.audit_catalog();
create trigger organization_settings_audit after update on public.organization_settings for each row execute function private.audit_catalog();

-- ───────────────────────── Aprobación por montos ─────────────────────────
alter table public.payment_requests
  add column if not exists first_approved_by uuid references public.profiles(id),
  add column if not exists first_approved_at timestamptz,
  add column if not exists approved_by uuid references public.profiles(id),
  add column if not exists approved_at timestamptz;
create index if not exists payment_requests_first_approved_by_idx on public.payment_requests(first_approved_by);
create index if not exists payment_requests_approved_by_idx on public.payment_requests(approved_by);
alter table public.payment_requests alter column fiscal_year drop default;
grant select (first_approved_by, first_approved_at, approved_by, approved_at) on public.payment_requests to authenticated;

-- Cambia el tipo de retorno (void → text) y los valores por omisión del año: se recrean.
drop function if exists public.approve_request(uuid);
drop function if exists public.get_budget_summary(smallint);
drop function if exists public.get_budget_breakdown(smallint, smallint);
drop function if exists public.get_status_summary(smallint, smallint);
drop function if exists public.get_department_requests(smallint, smallint, public.request_status, integer, integer);

create or replace function public.approve_request(p_request_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare r public.payment_requests; v_threshold numeric;
begin
  if not private.is_finance() then raise exception 'No autorizado' using errcode = '42501'; end if;
  select * into r from public.payment_requests where id = p_request_id for update;
  if not found then raise exception 'Solicitud no encontrada.' using errcode = 'P0001'; end if;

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

create or replace function public.reject_request(p_request_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_finance() then raise exception 'No autorizado' using errcode = '42501'; end if;
  if length(btrim(coalesce(p_reason,''))) < 5 then raise exception 'Indica un motivo de rechazo (mín. 5 caracteres).' using errcode = 'P0001'; end if;
  update public.payment_requests set status = 'rechazada', rejection_reason = btrim(p_reason)
  where id = p_request_id and status in ('enviada','preaprobada','aprobada');
  if not found then raise exception 'La solicitud ya no puede rechazarse.' using errcode = 'P0001'; end if;
end $$;

-- Lo comprometido incluye las preaprobadas.
create or replace function private.department_available(p_department smallint, p_year smallint, p_exclude uuid default null)
returns numeric language sql stable security definer set search_path = '' as $$
  select coalesce((select assigned_amount from public.budgets where department_id = p_department and fiscal_year = p_year), 0)
       - coalesce((select sum(total) from public.payment_requests
                   where department_id = p_department and fiscal_year = p_year
                     and status in ('enviada','preaprobada','aprobada','pagada')
                     and (p_exclude is null or id <> p_exclude)), 0)
$$;

create or replace function public.get_budget_summary(p_year smallint default null)
returns table(department_id smallint, department_name text, assigned numeric, exercised numeric, committed numeric, available numeric, paid_count bigint)
language sql stable security definer set search_path = '' as $$
  select d.id, d.name, b.assigned_amount,
         coalesce(sum(r.total) filter (where r.status = 'pagada'), 0),
         coalesce(sum(r.total) filter (where r.status in ('enviada','preaprobada','aprobada')), 0),
         b.assigned_amount - coalesce(sum(r.total) filter (where r.status = 'pagada'), 0),
         count(r.id) filter (where r.status = 'pagada')
  from public.budgets b
  join public.departments d on d.id = b.department_id
  left join public.payment_requests r on r.department_id = b.department_id and r.fiscal_year = b.fiscal_year
  where b.fiscal_year = coalesce(p_year, private.current_fiscal_year())
    and (private.is_finance() or b.department_id = (select department_id from public.profiles where id = auth.uid()))
  group by d.id, d.name, b.assigned_amount
  order by d.name
$$;

create or replace function public.get_budget_breakdown(p_year smallint default null, p_department smallint default null)
returns table(department_id smallint, department_name text, budget_item_id smallint, item_code text, item_name text,
              exercised numeric, committed numeric, paid_count bigint, in_process_count bigint, request_count bigint)
language sql stable security definer set search_path = '' as $$
  with y as (select coalesce(p_year, private.current_fiscal_year()) as yr),
  items as (
    select dbi.department_id, dbi.budget_item_id from public.department_budget_items dbi
    union
    select distinct r.department_id, r.budget_item_id from public.payment_requests r, y where r.fiscal_year = y.yr
  )
  select d.id, d.name, bi.id, bi.code, bi.name,
         coalesce(sum(r.total) filter (where r.status = 'pagada'), 0),
         coalesce(sum(r.total) filter (where r.status in ('enviada','preaprobada','aprobada')), 0),
         count(r.id) filter (where r.status = 'pagada'),
         count(r.id) filter (where r.status in ('enviada','preaprobada','aprobada')),
         count(r.id)
  from items i
  cross join y
  join public.departments d on d.id = i.department_id
  join public.budget_items bi on bi.id = i.budget_item_id
  left join public.payment_requests r
    on r.department_id = i.department_id and r.budget_item_id = i.budget_item_id and r.fiscal_year = y.yr
  where (p_department is null or d.id = p_department)
    and private.can_view_department(d.id)
  group by d.id, d.name, bi.id, bi.code, bi.name
  order by d.name, bi.code
$$;

create or replace function public.get_status_summary(p_year smallint default null, p_department smallint default null)
returns table(status public.request_status, request_count bigint, amount numeric)
language sql stable security definer set search_path = '' as $$
  select r.status, count(*), coalesce(sum(r.total), 0)
  from public.payment_requests r
  where r.fiscal_year = coalesce(p_year, private.current_fiscal_year())
    and (p_department is null or r.department_id = p_department)
    and private.can_view_department(r.department_id)
  group by r.status
$$;

create or replace function public.get_department_requests(p_department smallint, p_year smallint default null,
  p_status public.request_status default null, p_limit integer default 50, p_offset integer default 0)
returns table(id uuid, folio bigint, created_at timestamptz, requester_name text, requester_id uuid, supplier_name text,
              concept text, item_code text, item_name text, total numeric, status public.request_status, paid_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.can_view_department(p_department) then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  return query
    select r.id, r.folio, r.created_at, p.full_name, r.requester_id, r.supplier_name, r.concept,
           bi.code, bi.name, r.total, r.status, r.paid_at
    from public.payment_requests r
    join public.profiles p on p.id = r.requester_id
    join public.budget_items bi on bi.id = r.budget_item_id
    where r.department_id = p_department and r.fiscal_year = coalesce(p_year, private.current_fiscal_year())
      and (p_status is null or r.status = p_status)
    order by r.created_at desc, r.folio desc
    limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
end $$;

-- Años con presupuesto (para el selector del dashboard).
create or replace function public.get_fiscal_years()
returns table(fiscal_year smallint)
language sql stable security definer set search_path = '' as $$
  select distinct b.fiscal_year from public.budgets b
  where private.is_finance() or b.department_id = (select department_id from public.profiles where id = auth.uid())
  union
  select private.current_fiscal_year()
  order by 1 desc
$$;
revoke execute on function public.get_budget_summary(smallint), public.get_budget_breakdown(smallint, smallint),
  public.get_status_summary(smallint, smallint), public.get_department_requests(smallint, smallint, public.request_status, integer, integer),
  public.get_fiscal_years() from public, anon;
grant execute on function public.get_budget_summary(smallint), public.get_budget_breakdown(smallint, smallint),
  public.get_status_summary(smallint, smallint), public.get_department_requests(smallint, smallint, public.request_status, integer, integer),
  public.get_fiscal_years() to authenticated;

-- ───────────────────────── Alta de solicitudes: ejercicio, catálogos activos y concurrencia ─────────────────────────
create or replace function private.before_request_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_dept smallint; v_available numeric;
begin
  select department_id into v_dept from public.profiles where id = auth.uid();
  if v_dept is null then
    raise exception 'Tu usuario no tiene área asignada. Contacta al administrador.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.departments where id = v_dept and active) then
    raise exception 'Tu área está desactivada. Contacta al administrador.' using errcode = 'P0001';
  end if;
  new.requester_id := auth.uid();
  new.department_id := v_dept;
  new.fiscal_year := private.current_fiscal_year();
  new.status := 'enviada';
  new.rejection_reason := null; new.payment_reference := null; new.receipt_file_path := null;
  new.paid_at := null; new.paid_by := null;
  new.first_approved_by := null; new.first_approved_at := null; new.approved_by := null; new.approved_at := null;
  new.invoice_number := upper(btrim(new.invoice_number));
  if not exists (select 1 from public.department_budget_items dbi
                 join public.budget_items bi on bi.id = dbi.budget_item_id and bi.active
                 where dbi.department_id = v_dept and dbi.budget_item_id = new.budget_item_id) then
    raise exception 'La cuenta seleccionada no está disponible para tu área.' using errcode = 'P0001';
  end if;
  if new.invoice_date < date '2020-01-01' then
    raise exception 'La fecha de factura no es válida.' using errcode = 'P0001';
  end if;
  -- Bloquea el presupuesto del área: dos solicitudes simultáneas no pueden rebasar el monto.
  perform 1 from public.budgets where department_id = v_dept and fiscal_year = new.fiscal_year for update;
  if not found then
    raise exception 'Tu área no tiene presupuesto asignado para %.', new.fiscal_year using errcode = 'P0001';
  end if;
  v_available := private.department_available(v_dept, new.fiscal_year);
  if (new.subtotal + new.tax_amount) > v_available then
    raise exception 'El monto excede el presupuesto disponible del área (disponible: %).', to_char(v_available, 'FM$999,999,990.00') using errcode = 'P0001';
  end if;
  return new;
end $$;

-- ───────────────────────── Avisos (en la app y, si está configurado, por correo) ─────────────────────────
create or replace function private.after_request_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_label text; v_amount text;
begin
  v_amount := to_char(new.total, 'FM$999,999,990.00');
  if tg_op = 'INSERT' then
    insert into public.request_events(request_id, actor_id, from_status, to_status, comment)
    values (new.id, new.requester_id, null, new.status, 'Solicitud registrada');
    insert into public.notifications(user_id, request_id, title, body)
    select p.id, new.id, 'Nueva solicitud de pago #' || new.folio, new.supplier_name || ' · ' || v_amount
    from public.profiles p where p.role in ('finanzas','admin') and p.active;
  elsif new.status is distinct from old.status then
    insert into public.request_events(request_id, actor_id, from_status, to_status, comment)
    values (new.id, auth.uid(), old.status, new.status,
            case new.status when 'rechazada' then new.rejection_reason
                            when 'pagada' then 'Referencia: ' || coalesce(new.payment_reference,'—')
                            when 'preaprobada' then 'Requiere segunda autorización por monto' end);
    v_label := case new.status when 'preaprobada' then 'fue preaprobada (falta segunda autorización)'
                               when 'aprobada' then 'fue aprobada' when 'rechazada' then 'fue rechazada'
                               when 'pagada' then 'fue pagada' when 'cancelada' then 'fue cancelada' else 'cambió de estatus' end;
    if new.requester_id is distinct from auth.uid() then
      insert into public.notifications(user_id, request_id, title, body)
      values (new.requester_id, new.id, 'Tu solicitud #' || new.folio || ' ' || v_label,
              case new.status when 'pagada' then 'El comprobante de pago ya está disponible.'
                              when 'rechazada' then 'Motivo: ' || coalesce(new.rejection_reason,'')
                              else new.supplier_name || ' · ' || v_amount end);
    end if;
    if new.status = 'preaprobada' then
      insert into public.notifications(user_id, request_id, title, body)
      select p.id, new.id, 'Solicitud #' || new.folio || ' requiere tu autorización', new.supplier_name || ' · ' || v_amount
      from public.profiles p where p.role = 'admin' and p.active and p.id is distinct from new.first_approved_by;
    end if;
  end if;
  return null;
end $$;

-- Configuración técnica privada (no expuesta por la API): URL de funciones y secreto del gancho de correo.
create table if not exists private.config (key text primary key, value text not null);
revoke all on private.config from public, anon, authenticated;

create extension if not exists pg_net;

create or replace function private.notify_by_email()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_url text; v_secret text;
begin
  if not coalesce((select email_notifications from public.organization_settings where id), false) then return null; end if;
  select value into v_url from private.config where key = 'functions_url';
  select value into v_secret from private.config where key = 'email_hook_secret';
  if v_url is null or v_secret is null then return null; end if;
  perform net.http_post(
    url := v_url || '/send-email',
    body := jsonb_build_object('notification_id', new.id),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-hook-secret', v_secret)
  );
  return null;
exception when others then
  return null; -- un fallo de correo nunca bloquea el flujo
end $$;
drop trigger if exists notifications_email on public.notifications;
create trigger notifications_email after insert on public.notifications
  for each row execute function private.notify_by_email();
