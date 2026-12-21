-- 012 · Configuración técnica legible sólo por el servidor (service role): URL de funciones y secreto del
-- gancho de correo. RLS activo sin políticas + sin permisos para anon/authenticated = invisible desde la app.
create table if not exists public.system_config (key text primary key, value text not null);
alter table public.system_config enable row level security;
revoke all on public.system_config from anon, authenticated;
insert into public.system_config (key, value) select key, value from private.config on conflict (key) do nothing;
drop table if exists private.config;

create or replace function private.notify_by_email()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_url text; v_secret text;
begin
  if not coalesce((select email_notifications from public.organization_settings where id), false) then return null; end if;
  select value into v_url from public.system_config where key = 'functions_url';
  select value into v_secret from public.system_config where key = 'email_hook_secret';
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
