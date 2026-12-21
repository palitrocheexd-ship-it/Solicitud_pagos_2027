// Edge Function: envía por correo cada aviso nuevo (tabla notifications).
// La invoca la base de datos (pg_net) con un secreto guardado en public.system_config (sólo legible por el servidor).
// Proveedor: Resend (https://resend.com). Sin RESEND_API_KEY o EMAIL_FROM, no envía nada y responde "skipped".
import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'npm:@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY') ?? '';
const EMAIL_FROM = Deno.env.get('EMAIL_FROM') ?? '';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function safeEqual(a: string, b: string) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'Método no permitido' });
  const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: secretRow } = await admin.from('system_config').select('value').eq('key', 'email_hook_secret').maybeSingle();
  if (!safeEqual(req.headers.get('x-hook-secret') ?? '', secretRow?.value ?? '')) return json(401, { error: 'No autorizado' });
  if (!RESEND_API_KEY || !EMAIL_FROM) return json(200, { skipped: 'Correo no configurado' });

  const { notification_id } = await req.json().catch(() => ({}));
  if (typeof notification_id !== 'number') return json(400, { error: 'notification_id requerido' });

  const [{ data: n }, { data: settings }] = await Promise.all([
    admin.from('notifications').select('id, title, body, request_id, profiles(email, full_name, active)').eq('id', notification_id).maybeSingle(),
    admin.from('organization_settings').select('company_name, app_url, email_notifications').eq('id', true).maybeSingle(),
  ]);
  if (!settings?.email_notifications) return json(200, { skipped: 'Avisos por correo desactivados' });
  const user = (n as { profiles?: { email: string; full_name: string; active: boolean } } | null)?.profiles;
  if (!n || !user?.active) return json(200, { skipped: 'Sin destinatario activo' });

  const link = settings.app_url && n.request_id ? `${settings.app_url.replace(/\/$/, '')}/solicitudes/${n.request_id}` : null;
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#1f2933;max-width:560px">
  <p style="color:#61707d;font-size:13px;margin:0 0 12px">${escapeHtml(settings.company_name)} · Solicitudes de pago</p>
  <h2 style="font-size:18px;margin:0 0 8px">${escapeHtml(n.title)}</h2>
  <p style="margin:0 0 16px">${escapeHtml(n.body)}</p>
  ${link ? `<p><a href="${escapeHtml(link)}" style="background:#16365c;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">Ver solicitud</a></p>` : ''}
  <p style="color:#61707d;font-size:12px;margin-top:24px">Recibes este correo porque tienes una cuenta en la plataforma de pagos de ${escapeHtml(settings.company_name)}.</p>
</div>`;

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: EMAIL_FROM, to: [user.email], subject: n.title, html }),
  });
  if (!res.ok) {
    console.error('Resend', res.status, await res.text());
    return json(502, { error: 'El proveedor de correo rechazó el envío' });
  }
  return json(200, { sent: true });
});
