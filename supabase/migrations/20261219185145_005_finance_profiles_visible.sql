-- El solicitante debe ver quién de Finanzas aprobó / pagó su solicitud (sólo perfiles de Finanzas y administración).
create policy "perfiles de finanzas visibles" on public.profiles for select to authenticated
  using (role in ('finanzas', 'admin'));
