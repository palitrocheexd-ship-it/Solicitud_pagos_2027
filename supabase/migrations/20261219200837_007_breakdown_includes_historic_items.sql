
create or replace function public.get_budget_breakdown(p_year smallint default 2027, p_department smallint default null)
returns table (department_id smallint, department_name text, budget_item_id smallint, item_code text, item_name text,
               exercised numeric, committed numeric, paid_count bigint, in_process_count bigint, request_count bigint)
language sql stable security definer set search_path = '' as $$
  with items as (
    select dbi.department_id, dbi.budget_item_id from public.department_budget_items dbi
    union
    select distinct r.department_id, r.budget_item_id from public.payment_requests r where r.fiscal_year = p_year
  )
  select d.id, d.name, bi.id, bi.code, bi.name,
         coalesce(sum(r.total) filter (where r.status = 'pagada'), 0),
         coalesce(sum(r.total) filter (where r.status in ('enviada','aprobada')), 0),
         count(r.id) filter (where r.status = 'pagada'),
         count(r.id) filter (where r.status in ('enviada','aprobada')),
         count(r.id)
  from items i
  join public.departments d on d.id = i.department_id
  join public.budget_items bi on bi.id = i.budget_item_id
  left join public.payment_requests r
    on r.department_id = i.department_id and r.budget_item_id = i.budget_item_id and r.fiscal_year = p_year
  where (p_department is null or d.id = p_department)
    and private.can_view_department(d.id)
  group by d.id, d.name, bi.id, bi.code, bi.name
  order by d.name, bi.code
$$;;
