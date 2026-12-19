// Misma política que aplica la Edge Function admin-users (el servidor es quien decide).
export function passwordProblem(pw: string, email = ''): string | null {
  if (pw.length < 12) return 'Al menos 12 caracteres.';
  if (pw.length > 72) return 'Máximo 72 caracteres.';
  if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw) || !/\d/.test(pw) || !/[^A-Za-z0-9]/.test(pw))
    return 'Incluye mayúsculas, minúsculas, números y un símbolo.';
  const local = email.split('@')[0]?.toLowerCase() ?? '';
  if (local.length >= 3 && pw.toLowerCase().includes(local)) return 'No puede contener tu usuario.';
  return null;
}

export const PASSWORD_RULES = '12+ caracteres, con mayúsculas, minúsculas, números y un símbolo.';

/** Puntaje 0–4 sólo para retroalimentación visual. */
export function passwordStrength(pw: string): number {
  let s = 0;
  if (pw.length >= 12) s++;
  if (pw.length >= 16) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) s++;
  return s;
}
