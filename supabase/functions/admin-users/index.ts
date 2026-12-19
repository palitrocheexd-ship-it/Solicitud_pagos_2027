// Edge Function: administración de usuarios y cambio de contraseña.
// Usa la service role SÓLO en el servidor. Cada acción valida al usuario que llama.
import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;

const ROLES = ['solicitante', 'finanzas', 'admin'] as const;
type Role = (typeof ROLES)[number];
const BAN_FOREVER = '876000h';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

/** Política: 12+ caracteres, mayúscula, minúscula, número y símbolo; no puede contener el usuario del correo. */
function passwordProblem(pw: string, email: string): string | null {
  if (typeof pw !== 'string' || pw.length < 12) return 'La contraseña debe tener al menos 12 caracteres.';
  if (pw.length > 72) return 'La contraseña no puede exceder 72 caracteres.';
  if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw) || !/\d/.test(pw) || !/[^A-Za-z0-9]/.test(pw))
    return 'Incluye mayúsculas, minúsculas, números y un símbolo.';
  const local = email.split('@')[0]?.toLowerCase() ?? '';
  if (local.length >= 3 && pw.toLowerCase().includes(local)) return 'La contraseña no puede contener tu usuario.';
  return null;
}

function tempPassword(): string {
  const sets = ['ABCDEFGHJKLMNPQRSTUVWXYZ', 'abcdefghijkmnpqrstuvwxyz', '23456789', '!@#$%*?-'];
  const all = sets.join('');
  const rnd = (n: number) => crypto.getRandomValues(new Uint32Array(1))[0]! % n;
  const chars = sets.map((s) => s[rnd(s.length)]!);
  while (chars.length < 16) chars.push(all[rnd(all.length)]!);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = rnd(i + 1);
    [chars[i], chars[j]] = [chars[j]!, chars[i]!];
  }
  return chars.join('');
}

const isEmail = (v: unknown): v is string => typeof v === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) && v.length <= 254;
const isRole = (v: unknown): v is Role => typeof v === 'string' && (ROLES as readonly string[]).includes(v);
const isUuid = (v: unknown): v is string =>
  typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

async function audit(admin: SupabaseClient, actorId: string, action: string, targetId: string | null, details: Record<string, unknown> = {}) {
  await admin.from('audit_log').insert({ actor_id: actorId, action, target_type: 'user', target_id: targetId, details });
}

async function getCaller(req: Request, admin: SupabaseClient) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) throw new HttpError(401, 'Sesión requerida.');
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, 'Sesión inválida o expirada.');
  const { data: profile } = await admin
    .from('profiles')
    .select('id, email, role, active')
    .eq('id', data.user.id)
    .single();
  if (!profile || !profile.active) throw new HttpError(403, 'Cuenta inactiva.');
  return profile as { id: string; email: string; role: Role; active: boolean };
}

async function departmentExists(admin: SupabaseClient, id: unknown) {
  if (id === null) return true;
  if (typeof id !== 'number') return false;
  const { data } = await admin.from('departments').select('id').eq('id', id).maybeSingle();
  return !!data;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json(405, { error: 'Método no permitido' });

  const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });

  try {
    const caller = await getCaller(req, admin);
    const body = await req.json().catch(() => ({}));
    const action = body?.action as string;

    // ---- Acción disponible para cualquier usuario autenticado ----
    if (action === 'change_password') {
      const { current_password, new_password } = body;
      const problem = passwordProblem(new_password, caller.email);
      if (problem) throw new HttpError(400, problem);
      if (new_password === current_password) throw new HttpError(400, 'La nueva contraseña debe ser distinta a la actual.');
      // Verifica la contraseña actual con un cliente anónimo aislado (sujeto a los límites de Auth).
      const verifier = createClient(SUPABASE_URL, ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
      const { error: signErr } = await verifier.auth.signInWithPassword({ email: caller.email, password: String(current_password ?? '') });
      if (signErr) throw new HttpError(400, 'La contraseña actual no es correcta.');
      await verifier.auth.signOut();
      const { error } = await admin.auth.admin.updateUserById(caller.id, { password: new_password });
      if (error) throw new HttpError(400, error.message);
      await admin.from('profiles').update({ must_change_password: false }).eq('id', caller.id);
      await audit(admin, caller.id, 'user.password_changed', caller.id);
      return json(200, { ok: true });
    }

    // ---- Acciones de administrador ----
    if (caller.role !== 'admin') throw new HttpError(403, 'Sólo un administrador puede gestionar usuarios.');

    // ---- MODO DIOS (sólo pruebas): abre la sesión de otro usuario sin contraseña ----
    // Requiere admin activo + app_settings.god_mode = true. Queda en la bitácora.
    if (action === 'impersonate') {
      const { data: setting } = await admin.from('app_settings').select('value').eq('key', 'god_mode').maybeSingle();
      if (setting?.value !== true) throw new HttpError(403, 'El modo dios está desactivado.');
      const userId = body.user_id;
      if (!isUuid(userId)) throw new HttpError(400, 'Usuario inválido.');
      if (userId === caller.id) throw new HttpError(400, 'Ya estás en esa cuenta.');
      const { data: target } = await admin.from('profiles').select('id, email, active').eq('id', userId).maybeSingle();
      if (!target) throw new HttpError(404, 'Usuario no encontrado.');
      if (!target.active) throw new HttpError(400, 'El usuario está desactivado.');
      const { data: link, error } = await admin.auth.admin.generateLink({ type: 'magiclink', email: target.email });
      if (error || !link?.properties?.hashed_token) throw new HttpError(500, 'No se pudo abrir la sesión.');
      await audit(admin, caller.id, 'god_mode.impersonate', userId, { email: target.email });
      return json(200, { token_hash: link.properties.hashed_token, email: target.email });
    }

    if (action === 'list') {
      const [{ data: profiles, error: pErr }, { data: authData, error: aErr }] = await Promise.all([
        admin
          .from('profiles')
          .select('id, full_name, email, role, department_id, active, must_change_password, created_at, departments(name)')
          .order('full_name'),
        admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
      ]);
      if (pErr) throw pErr;
      if (aErr) throw aErr;
      const lastSignIn = new Map(authData.users.map((u) => [u.id, u.last_sign_in_at ?? null]));
      return json(200, { users: (profiles ?? []).map((p) => ({ ...p, last_sign_in_at: lastSignIn.get(p.id) ?? null })) });
    }

    if (action === 'create') {
      const email = String(body.email ?? '').trim().toLowerCase();
      const fullName = String(body.full_name ?? '').trim();
      const role = body.role;
      const departmentId = body.department_id ?? null;
      if (!isEmail(email)) throw new HttpError(400, 'Correo inválido.');
      if (fullName.length < 3 || fullName.length > 120) throw new HttpError(400, 'Nombre inválido.');
      if (!isRole(role)) throw new HttpError(400, 'Rol inválido.');
      if (role === 'solicitante' && departmentId === null) throw new HttpError(400, 'Un colaborador debe tener departamento.');
      if (!(await departmentExists(admin, departmentId))) throw new HttpError(400, 'Departamento inválido.');

      const password = tempPassword();
      const { data, error } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      });
      if (error) throw new HttpError(400, error.message.includes('already') ? 'Ya existe un usuario con ese correo.' : error.message);
      // El trigger de alta crea el perfil; aquí se asignan rol, departamento y cambio obligatorio.
      const { error: upErr } = await admin
        .from('profiles')
        .update({ full_name: fullName, role, department_id: departmentId, must_change_password: true })
        .eq('id', data.user.id);
      if (upErr) throw upErr;
      await audit(admin, caller.id, 'user.created', data.user.id, { email, role, department_id: departmentId });
      return json(200, { user_id: data.user.id, temporary_password: password });
    }

    if (action === 'update') {
      const userId = body.user_id;
      if (!isUuid(userId)) throw new HttpError(400, 'Usuario inválido.');
      const changes: Record<string, unknown> = {};
      if (body.role !== undefined) {
        if (!isRole(body.role)) throw new HttpError(400, 'Rol inválido.');
        changes.role = body.role;
      }
      if (body.department_id !== undefined) {
        if (!(await departmentExists(admin, body.department_id))) throw new HttpError(400, 'Departamento inválido.');
        changes.department_id = body.department_id;
      }
      if (body.full_name !== undefined) {
        const n = String(body.full_name).trim();
        if (n.length < 3 || n.length > 120) throw new HttpError(400, 'Nombre inválido.');
        changes.full_name = n;
      }
      if (body.active !== undefined) {
        if (typeof body.active !== 'boolean') throw new HttpError(400, 'Valor inválido.');
        changes.active = body.active;
      }
      if (userId === caller.id && (changes.active === false || (changes.role && changes.role !== 'admin')))
        throw new HttpError(400, 'No puedes desactivarte ni quitarte el rol de administrador.');
      if (Object.keys(changes).length === 0) throw new HttpError(400, 'Sin cambios.');

      const { data: updated, error } = await admin.from('profiles').update(changes).eq('id', userId).select('id').maybeSingle();
      if (error) throw error;
      if (!updated) throw new HttpError(404, 'Usuario no encontrado.');
      if (changes.active !== undefined) {
        // Desactivar bloquea el inicio de sesión y la renovación de tokens en Auth.
        const { error: banErr } = await admin.auth.admin.updateUserById(userId, {
          ban_duration: changes.active ? 'none' : BAN_FOREVER,
        });
        if (banErr) throw banErr;
      }
      await audit(admin, caller.id, changes.active === false ? 'user.deactivated' : changes.active === true ? 'user.activated' : 'user.updated', userId, changes);
      return json(200, { ok: true });
    }

    if (action === 'reset_password') {
      const userId = body.user_id;
      if (!isUuid(userId)) throw new HttpError(400, 'Usuario inválido.');
      const password = tempPassword();
      const { error } = await admin.auth.admin.updateUserById(userId, { password });
      if (error) throw new HttpError(400, error.message);
      await admin.from('profiles').update({ must_change_password: true }).eq('id', userId);
      await audit(admin, caller.id, 'user.password_reset', userId);
      return json(200, { temporary_password: password });
    }

    throw new HttpError(400, 'Acción desconocida.');
  } catch (e) {
    if (e instanceof HttpError) return json(e.status, { error: e.message });
    console.error(e);
    return json(500, { error: 'Error interno.' });
  }
});
