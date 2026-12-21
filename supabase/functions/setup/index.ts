// Edge Function: configuración inicial de una instalación nueva.
// Crea el primer administrador y los datos de la empresa. Sólo funciona una vez, con el SETUP_TOKEN
// que define quien instala (secreto de la función) y mientras no exista ningún administrador.
import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'npm:@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const SETUP_TOKEN = Deno.env.get('SETUP_TOKEN') ?? '';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

function safeEqual(a: string, b: string) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function passwordProblem(pw: unknown, email: string): string | null {
  if (typeof pw !== 'string' || pw.length < 12) return 'La contraseña debe tener al menos 12 caracteres.';
  if (pw.length > 72) return 'La contraseña no puede exceder 72 caracteres.';
  if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw) || !/\d/.test(pw) || !/[^A-Za-z0-9]/.test(pw))
    return 'Incluye mayúsculas, minúsculas, números y un símbolo.';
  const local = email.split('@')[0]?.toLowerCase() ?? '';
  if (local.length >= 3 && pw.toLowerCase().includes(local)) return 'La contraseña no puede contener tu usuario.';
  return null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json(405, { error: 'Método no permitido' });

  const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  try {
    if (SETUP_TOKEN.length < 16) return json(503, { error: 'La instalación no tiene SETUP_TOKEN configurado.' });
    const body = await req.json().catch(() => ({}));
    if (!safeEqual(String(body.setup_token ?? ''), SETUP_TOKEN)) return json(401, { error: 'Código de instalación incorrecto.' });

    const { data: settings } = await admin.from('organization_settings').select('setup_completed').eq('id', true).maybeSingle();
    const { count: admins } = await admin.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'admin');
    if (settings?.setup_completed || (admins ?? 0) > 0) return json(409, { error: 'Esta instalación ya fue configurada.' });

    const company = String(body.company_name ?? '').trim();
    const year = Number(body.fiscal_year);
    const fullName = String(body.admin_full_name ?? '').trim();
    const email = String(body.admin_email ?? '').trim().toLowerCase();
    const appUrl = typeof body.app_url === 'string' && /^https:\/\//.test(body.app_url) ? body.app_url : null;
    if (company.length < 2 || company.length > 120) return json(400, { error: 'Nombre de empresa inválido.' });
    if (!Number.isInteger(year) || year < 2020 || year > 2100) return json(400, { error: 'Ejercicio fiscal inválido.' });
    if (fullName.length < 3 || fullName.length > 120) return json(400, { error: 'Nombre del administrador inválido.' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json(400, { error: 'Correo inválido.' });
    const problem = passwordProblem(body.admin_password, email);
    if (problem) return json(400, { error: problem });

    const { data: created, error } = await admin.auth.admin.createUser({
      email,
      password: body.admin_password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });
    if (error) return json(400, { error: error.message });

    const { error: pErr } = await admin.from('profiles')
      .update({ full_name: fullName, role: 'admin', must_change_password: false }).eq('id', created.user.id);
    if (pErr) throw pErr;
    const { error: sErr } = await admin.from('organization_settings')
      .update({ company_name: company, current_fiscal_year: year, app_url: appUrl, setup_completed: true }).eq('id', true);
    if (sErr) throw sErr;
    // Gancho de avisos por correo: URL de las funciones y un secreto aleatorio que sólo conoce el servidor.
    const secret = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join('');
    await admin.from('system_config').upsert([
      { key: 'functions_url', value: `${SUPABASE_URL}/functions/v1` },
      { key: 'email_hook_secret', value: secret },
    ]);
    await admin.from('audit_log').insert({
      actor_id: created.user.id, action: 'setup.completed', target_type: 'organization', target_id: 'settings',
      details: { company_name: company, fiscal_year: year, admin_email: email },
    });
    return json(200, { ok: true });
  } catch (e) {
    console.error(e);
    return json(500, { error: 'Error interno.' });
  }
});
