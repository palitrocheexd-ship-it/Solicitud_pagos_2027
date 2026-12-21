-- OPCIONAL · Catálogo de ejemplo para una demostración (no usar en la instalación de un cliente real).
-- En una instalación real, el administrador da de alta áreas, cuentas y presupuestos desde Configuración.
insert into public.departments(name) values ('Operaciones'),('TI'),('Comercial'),('Administración') on conflict do nothing;

insert into public.budget_items(code,name) values
('5100','Mantenimiento y reparaciones'),('5200','Insumos de oficina'),('5300','Insumos médicos'),
('5400','Tecnología y equipo de cómputo'),('5500','Viáticos y fondeo de tarjetas'),('5600','Congresos y capacitación'),
('5700','Mobiliario y acondicionamiento'),('5800','Servicios profesionales'),('5900','Publicidad e impresos')
on conflict do nothing;

insert into public.department_budget_items(department_id, budget_item_id)
select d.id, bi.id from public.departments d join public.budget_items bi on
  (d.name = 'Operaciones' and bi.code in ('5100','5200','5300','5500','5700')) or
  (d.name = 'TI' and bi.code in ('5200','5400','5500','5600','5800')) or
  (d.name = 'Comercial' and bi.code in ('5200','5500','5600','5900')) or
  (d.name = 'Administración' and bi.code in ('5100','5200','5600','5700','5800'))
on conflict do nothing;

insert into public.budgets(department_id, fiscal_year, assigned_amount)
select id, (select current_fiscal_year from public.organization_settings where id),
       case name when 'Operaciones' then 1500000 when 'TI' then 800000 when 'Comercial' then 1200000 else 600000 end
from public.departments on conflict do nothing;
