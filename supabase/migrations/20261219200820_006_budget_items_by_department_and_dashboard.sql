
-- 1. Partidas permitidas por departamento
create table public.department_budget_items (
  department_id smallint not null references public.departments(id) on delete cascade,
  budget_item_id smallint not null references public.budget_items(id) on delete cascade,
  primary key (department_id, budget_item_id)
);
create index department_budget_items_item_idx on public.department_budget_items(budget_item_id);
alter table public.department_budget_items enable row level security;
create policy "catálogo de partidas por área visible" on public.department_budget_items for select to authenticated using (true);
revoke insert, update, delete on public.department_budget_items from authenticated, anon;

insert into public.department_budget_items(department_id, budget_item_id)
select d.id, b.id from public.departments d join public.budget_items b on
  (d.name = 'Operaciones'    and b.code in ('5100','5200','5300','5500','5700')) or
  (d.name = 'TI'             and b.code in ('5200','5400','5500','5600','5800')) or
  (d.name = 'Comercial'      and b.code in ('5200','5500','5600','5900')) or
  (d.name = 'Administración' and b.code in ('5100','5200','5600','5700','5800'))
on conflict do nothing;

-- 2. La base rechaza partidas que no correspondan al área del solicitante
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
  if not exists (select 1 from public.department_budget_items
                 where department_id = v_dept and budget_item_id = new.budget_item_id) then
    raise exception 'La partida presupuestal seleccionada no corresponde a tu departamento.' using errcode = 'P0001';
  end if;
  if new.invoice_date < date '2020-01-01' then
    raise exception 'La fecha de factura no es válida.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.budgets where department_id = v_dept and fiscal_year = new.fiscal_year) then
    raise exception 'Tu departamento no tiene presupuesto asignado para %.', new.fiscal_year using errcode = 'P0001';
  end if;
  v_available := private.department_available(v_dept, new.fiscal_year);
  if (new.subtotal + new.tax_amount) > v_available then
    raise exception 'El monto excede el presupuesto disponible del departamento (disponible: %).', to_char(v_available, 'FM$999,999,990.00') using errcode = 'P0001';
  end if;
  return new;
end $$;

-- Helper: ¿puede ver el departamento? (Finanzas/admin: todos; colaborador: el suyo)
create or replace function private.can_view_department(p_department smallint)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_finance()
      or p_department = (select department_id from public.profiles where id = auth.uid() and active)
$$;

-- 3. Dashboard: desglose por partida
create or replace function public.get_budget_breakdown(p_year smallint default 2027, p_department smallint default null)
returns table (department_id smallint, department_name text, budget_item_id smallint, item_code text, item_name text,
               exercised numeric, committed numeric, paid_count bigint, in_process_count bigint, request_count bigint)
language sql stable security definer set search_path = '' as $$
  select d.id, d.name, bi.id, bi.code, bi.name,
         coalesce(sum(r.total) filter (where r.status = 'pagada'), 0),
         coalesce(sum(r.total) filter (where r.status in ('enviada','aprobada')), 0),
         count(r.id) filter (where r.status = 'pagada'),
         count(r.id) filter (where r.status in ('enviada','aprobada')),
         count(r.id)
  from public.department_budget_items dbi
  join public.departments d on d.id = dbi.department_id
  join public.budget_items bi on bi.id = dbi.budget_item_id
  left join public.payment_requests r
    on r.department_id = dbi.department_id and r.budget_item_id = dbi.budget_item_id and r.fiscal_year = p_year
  where (p_department is null or d.id = p_department)
    and private.can_view_department(d.id)
  group by d.id, d.name, bi.id, bi.code, bi.name
  order by d.name, bi.code
$$;

-- 4. Dashboard: totales por estatus
create or replace function public.get_status_summary(p_year smallint default 2027, p_department smallint default null)
returns table (status public.request_status, request_count bigint, amount numeric)
language sql stable security definer set search_path = '' as $$
  select r.status, count(*), coalesce(sum(r.total), 0)
  from public.payment_requests r
  where r.fiscal_year = p_year
    and (p_department is null or r.department_id = p_department)
    and private.can_view_department(r.department_id)
  group by r.status
$$;

-- 5. Dashboard: solicitudes que afectan el presupuesto del departamento (sin datos bancarios)
create or replace function public.get_department_requests(
  p_department smallint, p_year smallint default 2027, p_status public.request_status default null,
  p_limit int default 50, p_offset int default 0)
returns table (id uuid, folio bigint, created_at timestamptz, requester_name text, requester_id uuid,
               supplier_name text, concept text, item_code text, item_name text, total numeric,
               status public.request_status, paid_at timestamptz)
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
    where r.department_id = p_department and r.fiscal_year = p_year
      and (p_status is null or r.status = p_status)
    order by r.created_at desc, r.folio desc
    limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
end $$;

revoke execute on function public.get_budget_breakdown(smallint, smallint), public.get_status_summary(smallint, smallint),
  public.get_department_requests(smallint, smallint, public.request_status, int, int) from public, anon;
grant execute on function public.get_budget_breakdown(smallint, smallint), public.get_status_summary(smallint, smallint),
  public.get_department_requests(smallint, smallint, public.request_status, int, int) to authenticated;
grant execute on function private.can_view_department(smallint) to authenticated;;
