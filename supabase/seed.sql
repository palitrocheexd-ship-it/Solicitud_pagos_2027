-- Catálogos y presupuesto 2027 (idempotente)
insert into public.departments(name) values ('Operaciones'),('TI'),('Comercial'),('Administración') on conflict do nothing;

insert into public.budget_items(code,name) values
('5100','Mantenimiento y reparaciones'),('5200','Insumos de oficina'),('5300','Insumos médicos'),
('5400','Tecnología y equipo de cómputo'),('5500','Viáticos y fondeo de tarjetas'),('5600','Congresos y capacitación'),
('5700','Mobiliario y acondicionamiento'),('5800','Servicios profesionales'),('5900','Publicidad e impresos')
on conflict do nothing;

insert into public.budgets(department_id, fiscal_year, assigned_amount)
select id, 2027, case name when 'Operaciones' then 1500000 when 'TI' then 800000 when 'Comercial' then 1200000 else 600000 end
from public.departments on conflict do nothing;

-- Usuarios: el primer administrador se crea en Supabase Dashboard > Authentication > Add user ("Auto confirm")
-- y se le asigna el rol con:
--   update public.profiles set role = 'admin', department_id = (select id from public.departments where name = 'Administración') where email = 'admin@tu-dominio.mx';
-- A partir de ahí, el administrador da de alta al resto desde la pantalla "Usuarios" de la app.
-- (Alternativa manual:)
--   update public.profiles set role = 'finanzas',    department_id = (select id from public.departments where name = 'Administración') where email = 'finanzas@tu-dominio.mx';
--   update public.profiles set role = 'solicitante', department_id = (select id from public.departments where name = 'TI')             where email = 'ti@tu-dominio.mx';
