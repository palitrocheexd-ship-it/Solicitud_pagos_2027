
-- Configuración de la app. god_mode = impersonación de usuarios SÓLO PARA PRUEBAS (apagar antes de producción:
--   update public.app_settings set value = 'false' where key = 'god_mode';)
create table public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.app_settings enable row level security;
create policy "configuración visible" on public.app_settings for select to authenticated using (true);
revoke insert, update, delete on public.app_settings from authenticated, anon;
insert into public.app_settings(key, value) values ('god_mode', 'true') on conflict (key) do nothing;;
