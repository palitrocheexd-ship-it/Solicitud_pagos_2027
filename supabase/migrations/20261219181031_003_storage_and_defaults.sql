create or replace function private.my_department()
returns smallint language sql stable security definer set search_path = '' as $$
  select department_id from public.profiles where id = auth.uid()
$$;
grant execute on function private.my_department() to authenticated;
alter table public.payment_requests alter column requester_id set default auth.uid();
alter table public.payment_requests alter column department_id set default private.my_department();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documents', 'documents', false, 10485760, array['application/pdf','image/png','image/jpeg','application/xml','text/xml'])
on conflict (id) do nothing;

-- Rutas: requests/{request_id}/factura-*  (solicitante)  |  requests/{request_id}/comprobante-* (Finanzas)
create policy "leer documentos de solicitudes visibles" on storage.objects for select to authenticated
using (
  bucket_id = 'documents' and (storage.foldername(name))[1] = 'requests'
  and exists (select 1 from public.payment_requests r
              where r.id::text = (storage.foldername(name))[2]
                and (r.requester_id = (select auth.uid()) or (select private.is_finance())))
);

create policy "solicitante sube factura" on storage.objects for insert to authenticated
with check (
  bucket_id = 'documents' and (storage.foldername(name))[1] = 'requests'
  and storage.filename(name) like 'factura-%'
  and exists (select 1 from public.payment_requests r
              where r.id::text = (storage.foldername(name))[2]
                and r.requester_id = (select auth.uid()) and r.status = 'enviada')
);

create policy "finanzas sube comprobante" on storage.objects for insert to authenticated
with check (
  bucket_id = 'documents' and (storage.foldername(name))[1] = 'requests'
  and storage.filename(name) like 'comprobante-%'
  and (select private.is_finance())
  and exists (select 1 from public.payment_requests r
              where r.id::text = (storage.foldername(name))[2] and r.status = 'aprobada')
);
