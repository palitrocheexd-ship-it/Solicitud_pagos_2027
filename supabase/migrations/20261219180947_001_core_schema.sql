create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create type public.app_role as enum ('solicitante', 'finanzas', 'admin');
create type public.request_status as enum ('enviada', 'aprobada', 'rechazada', 'pagada', 'cancelada');
create type public.payment_method as enum ('transferencia', 'tarjeta');

create table public.departments (
  id smallint generated always as identity primary key,
  name text not null unique,
  created_at timestamptz not null default now()
);

create table public.budget_items (
  id smallint generated always as identity primary key,
  code text not null unique,
  name text not null,
  active boolean not null default true
);

create table public.budgets (
  id bigint generated always as identity primary key,
  department_id smallint not null references public.departments(id),
  fiscal_year smallint not null check (fiscal_year between 2020 and 2100),
  assigned_amount numeric(14,2) not null check (assigned_amount >= 0),
  unique (department_id, fiscal_year)
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null,
  department_id smallint references public.departments(id),
  role public.app_role not null default 'solicitante',
  created_at timestamptz not null default now()
);
create index profiles_department_idx on public.profiles(department_id);
create index profiles_role_idx on public.profiles(role);

-- CLABE: 18 dígitos con dígito verificador (pesos 3,7,1)
create or replace function public.is_valid_clabe(p text)
returns boolean language plpgsql immutable set search_path = '' as $$
declare s int := 0; w int[] := array[3,7,1]; i int;
begin
  if p is null or p !~ '^[0-9]{18}$' then return false; end if;
  for i in 1..17 loop
    s := s + ((substr(p,i,1)::int * w[((i-1) % 3) + 1]) % 10);
  end loop;
  return ((10 - (s % 10)) % 10) = substr(p,18,1)::int;
end $$;

-- Tarjeta: 16 dígitos con algoritmo de Luhn
create or replace function public.is_valid_card(p text)
returns boolean language plpgsql immutable set search_path = '' as $$
declare s int := 0; d int; i int; n int;
begin
  if p is null or p !~ '^[0-9]{15,16}$' then return false; end if;
  n := length(p);
  for i in 0..n-1 loop
    d := substr(p, n - i, 1)::int;
    if i % 2 = 1 then d := d * 2; if d > 9 then d := d - 9; end if; end if;
    s := s + d;
  end loop;
  return s % 10 = 0;
end $$;

create table public.payment_requests (
  id uuid primary key default gen_random_uuid(),
  folio bigint generated always as identity unique,
  requester_id uuid not null references public.profiles(id),
  department_id smallint not null references public.departments(id),
  fiscal_year smallint not null default 2027,
  budget_item_id smallint not null references public.budget_items(id),
  invoice_number text not null check (length(btrim(invoice_number)) between 1 and 60 and upper(btrim(invoice_number)) <> 'PENDIENTE'),
  invoice_date date not null check (invoice_date <= current_date + 1),
  supplier_name text not null check (length(btrim(supplier_name)) between 2 and 200),
  supplier_rfc text check (supplier_rfc is null or supplier_rfc ~ '^[A-ZÑ&]{3,4}[0-9]{6}[A-Z0-9]{3}$'),
  concept text not null check (length(btrim(concept)) between 3 and 500),
  subtotal numeric(14,2) not null check (subtotal > 0),
  tax_amount numeric(14,2) not null default 0 check (tax_amount >= 0),
  total numeric(14,2) generated always as (subtotal + tax_amount) stored,
  payment_method public.payment_method not null,
  beneficiary_name text not null check (length(btrim(beneficiary_name)) between 2 and 200),
  bank_name text not null check (length(btrim(bank_name)) between 2 and 80),
  clabe text check (clabe is null or public.is_valid_clabe(clabe)),
  card_number text check (card_number is null or public.is_valid_card(card_number)),
  notes text check (notes is null or length(notes) <= 1000),
  invoice_file_path text,
  status public.request_status not null default 'enviada',
  rejection_reason text,
  payment_reference text,
  receipt_file_path text,
  paid_at timestamptz,
  paid_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint bank_data_matches_method check (
    (payment_method = 'transferencia' and clabe is not null and card_number is null) or
    (payment_method = 'tarjeta' and card_number is not null and clabe is null)
  ),
  constraint paid_requires_receipt check (
    status <> 'pagada' or (receipt_file_path is not null and paid_at is not null)
  ),
  constraint rejected_requires_reason check (
    status <> 'rechazada' or length(btrim(coalesce(rejection_reason,''))) > 0
  )
);
create index payment_requests_requester_idx on public.payment_requests(requester_id, created_at desc);
create index payment_requests_status_idx on public.payment_requests(status, created_at desc);
create index payment_requests_budget_idx on public.payment_requests(department_id, fiscal_year, status);
create index payment_requests_item_idx on public.payment_requests(budget_item_id);
create index payment_requests_paid_by_idx on public.payment_requests(paid_by);

create table public.request_events (
  id bigint generated always as identity primary key,
  request_id uuid not null references public.payment_requests(id) on delete cascade,
  actor_id uuid references public.profiles(id),
  from_status public.request_status,
  to_status public.request_status not null,
  comment text,
  created_at timestamptz not null default now()
);
create index request_events_request_idx on public.request_events(request_id, created_at);
create index request_events_actor_idx on public.request_events(actor_id);

create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  request_id uuid references public.payment_requests(id) on delete cascade,
  title text not null,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications(user_id, created_at desc);
create index notifications_request_idx on public.notifications(request_id);
