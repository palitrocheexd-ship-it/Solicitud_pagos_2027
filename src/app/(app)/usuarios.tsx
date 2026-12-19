import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Card, Chips, Empty, ErrorBox, Field, Loading, Screen, SectionLabel, Title } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import {
  AUDIT_LABEL,
  ROLE_LABEL,
  useAuditLog,
  useDepartments,
  useUserAdmin,
  useUsers,
  type AppRole,
  type ManagedUser,
} from '@/features/users/api';
import { impersonate, useGodModeEnabled } from '@/features/auth/godMode';
import { confirmAction, notify } from '@/lib/dialog';
import { formatDateTime } from '@/lib/format';
import { colors, radius, space } from '@/theme';

const ROLE_OPTIONS = (Object.keys(ROLE_LABEL) as AppRole[]).map((r) => ({ value: r, label: ROLE_LABEL[r] }));

/** Muestra una contraseña temporal UNA sola vez para entregarla por un canal privado. */
function TempPassword({ email, password, onClose }: { email: string; password: string; onClose: () => void }) {
  return (
    <Card style={styles.temp}>
      <Text style={{ fontWeight: '700', color: colors.ink }}>Contraseña temporal para {email}</Text>
      <Text selectable style={styles.tempValue}>
        {password}
      </Text>
      <Text style={{ color: colors.muted, fontSize: 13, marginBottom: space.md }}>
        Cópiala y entrégala por un canal privado. No se volverá a mostrar; el usuario deberá cambiarla al iniciar sesión.
      </Text>
      <Button label="Ya la copié" variant="secondary" compact onPress={onClose} />
    </Card>
  );
}

function CreateUser({ onCreated }: { onCreated: (email: string, password: string) => void }) {
  const departments = useDepartments();
  const { create } = useUserAdmin();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<AppRole>('solicitante');
  const [departmentId, setDepartmentId] = useState<number | undefined>();
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    if (fullName.trim().length < 3) return setError('Escribe el nombre completo.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError('Correo inválido.');
    if (role === 'solicitante' && !departmentId) return setError('Selecciona el departamento del colaborador.');
    try {
      const res = await create.mutateAsync({
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
        role,
        department_id: departmentId ?? null,
      });
      onCreated(email.trim().toLowerCase(), res.temporary_password);
      setFullName('');
      setEmail('');
      setDepartmentId(undefined);
      setRole('solicitante');
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <Card>
      <SectionLabel>Nuevo usuario</SectionLabel>
      {error ? <ErrorBox message={error} /> : null}
      <View style={styles.grid}>
        <Field label="Nombre completo" required value={fullName} onChangeText={setFullName} />
        <Field label="Correo" required value={email} onChangeText={setEmail} autoCapitalize="none" inputMode="email" />
      </View>
      <Text style={styles.label}>Rol</Text>
      <Chips options={ROLE_OPTIONS} value={role} onChange={setRole} />
      <Text style={[styles.label, { marginTop: space.md }]}>Departamento{role === 'solicitante' ? ' *' : ''}</Text>
      <Chips options={(departments.data ?? []).map((d) => ({ value: d.id, label: d.name }))} value={departmentId} onChange={setDepartmentId} />
      <View style={{ height: space.lg }} />
      <Button label="Crear usuario" onPress={submit} loading={create.isPending} />
    </Card>
  );
}

function UserRow({
  user,
  isSelf,
  godMode,
  onTempPassword,
}: {
  user: ManagedUser;
  isSelf: boolean;
  godMode: boolean;
  onTempPassword: (email: string, pw: string) => void;
}) {
  const { profile } = useAuth();
  const [entering, setEntering] = useState(false);
  const enterAs = async () => {
    setEntering(true);
    try {
      await impersonate(user.id, profile?.full_name ?? 'Administrador');
      router.replace('/');
    } catch (e) {
      notify('Modo dios', (e as Error).message);
      setEntering(false);
    }
  };
  const departments = useDepartments();
  const { update, resetPassword } = useUserAdmin();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<unknown>) => {
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const toggleActive = () =>
    run(async () => {
      const verb = user.active ? 'desactivar' : 'reactivar';
      if (!(await confirmAction(`¿${verb[0]!.toUpperCase()}${verb.slice(1)} usuario?`, user.active ? `${user.full_name} ya no podrá iniciar sesión. Sus solicitudes se conservan.` : `${user.full_name} podrá volver a iniciar sesión.`))) return;
      await update.mutateAsync({ user_id: user.id, active: !user.active });
    });

  const reset = () =>
    run(async () => {
      if (!(await confirmAction('Restablecer contraseña', `Se generará una contraseña temporal para ${user.email}.`))) return;
      const res = await resetPassword.mutateAsync(user.id);
      onTempPassword(user.email, res.temporary_password);
    });

  return (
    <View style={[styles.userRow, !user.active && { opacity: 0.6 }]}>
      <View style={{ flexDirection: 'row', gap: space.md, flexWrap: 'wrap', alignItems: 'center' }}>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 220 }}>
          <Text style={styles.userName}>
            {user.full_name}
            {isSelf ? ' (tú)' : ''}
          </Text>
          <Text style={styles.userMeta}>{user.email}</Text>
          <Text style={styles.userMeta}>
            {ROLE_LABEL[user.role]} · {user.departments?.name ?? 'Sin departamento'} · Último acceso:{' '}
            {user.last_sign_in_at ? formatDateTime(user.last_sign_in_at) : 'nunca'}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
          {!user.active ? <Tag text="Inactivo" color={colors.danger} /> : null}
          {user.must_change_password ? <Tag text="Contraseña temporal" color={colors.warning} /> : null}
        </View>
        <View style={{ flexDirection: 'row', gap: space.xs, flexWrap: 'wrap' }}>
          {godMode && !isSelf && user.active ? (
            <Button label="⚡ Entrar como" variant="primary" compact onPress={enterAs} loading={entering} />
          ) : null}
          <Button label={editing ? 'Cerrar' : 'Editar'} variant="secondary" compact onPress={() => setEditing((v) => !v)} />
          <Button label="Restablecer contraseña" variant="ghost" compact onPress={reset} loading={resetPassword.isPending} />
          {!isSelf ? (
            <Button label={user.active ? 'Desactivar' : 'Reactivar'} variant={user.active ? 'danger' : 'primary'} compact onPress={toggleActive} loading={update.isPending} />
          ) : null}
        </View>
      </View>
      {error ? <View style={{ marginTop: space.sm }}><ErrorBox message={error} /></View> : null}
      {editing ? (
        <View style={{ marginTop: space.md }}>
          <Text style={styles.label}>Rol</Text>
          <Chips
            options={ROLE_OPTIONS}
            value={user.role}
            onChange={(role) => (isSelf && role !== 'admin' ? setError('No puedes quitarte el rol de administrador.') : run(() => update.mutateAsync({ user_id: user.id, role })))}
          />
          <Text style={[styles.label, { marginTop: space.md }]}>Departamento</Text>
          <Chips
            options={(departments.data ?? []).map((d) => ({ value: d.id, label: d.name }))}
            value={user.department_id ?? undefined}
            onChange={(department_id) => run(() => update.mutateAsync({ user_id: user.id, department_id }))}
          />
        </View>
      ) : null}
    </View>
  );
}

function Tag({ text, color }: { text: string; color: string }) {
  return (
    <View style={{ borderWidth: 1, borderColor: color, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
      <Text style={{ color, fontSize: 11, fontWeight: '700' }}>{text}</Text>
    </View>
  );
}

/** Bitácora; para eventos de usuario muestra a quién afectó (nombre desde la lista de usuarios). */
function AuditLog({ users }: { users: ManagedUser[] }) {
  const q = useAuditLog(true);
  const nameOf = new Map(users.map((u) => [u.id, `${u.full_name} (${u.email})`]));
  if (q.isPending) return <Loading />;
  if (q.isError) return <ErrorBox message={(q.error as Error).message} onRetry={() => q.refetch()} />;
  if (!q.data?.length) return <Empty title="Sin eventos" />;
  return (
    <Card style={{ padding: 0 }}>
      {q.data.map((e, i) => (
        <View key={e.id} style={[styles.audit, i > 0 && styles.divider]}>
          <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 240 }}>
            <Text style={{ fontWeight: '600', color: colors.ink }}>{AUDIT_LABEL[e.action] ?? e.action}</Text>
            <Text style={styles.userMeta}>
              {e.actor?.full_name ?? 'Sistema'}
              {typeof e.details?.folio === 'number' ? ` · solicitud #${e.details.folio}` : ''}
              {e.target_type === 'user' && e.target_id ? ` → ${nameOf.get(e.target_id) ?? e.details?.email ?? 'usuario'}` : ''}
            </Text>
          </View>
          <Text style={styles.userMeta}>{formatDateTime(e.created_at)}</Text>
        </View>
      ))}
    </Card>
  );
}

export default function UsersScreen() {
  const { isAdmin, profile } = useAuth();
  const users = useUsers(isAdmin);
  const godMode = useGodModeEnabled(isAdmin).data === true;
  const [tab, setTab] = useState<'usuarios' | 'bitacora'>('usuarios');
  const [temp, setTemp] = useState<{ email: string; password: string } | null>(null);
  const [filter, setFilter] = useState('');

  if (!profile) return <Loading />;
  if (!isAdmin) return <Redirect href="/" />;

  const list = (users.data ?? []).filter((u) =>
    `${u.full_name} ${u.email} ${u.departments?.name ?? ''}`.toLowerCase().includes(filter.trim().toLowerCase()),
  );

  return (
    <Screen>
      <Title subtitle="Alta de usuarios, roles, departamentos, accesos y bitácora de seguridad.">Usuarios y seguridad</Title>
      {godMode ? (
        <View style={styles.godNote}>
          <Text style={{ color: colors.ink, fontSize: 13 }}>
            ⚡ <Text style={{ fontWeight: '700' }}>Modo dios activo (sólo pruebas).</Text> "Entrar como" abre la sesión de cualquier usuario sin
            contraseña y queda en la bitácora. Desactívalo antes de producción.
          </Text>
        </View>
      ) : null}
      <View style={{ marginBottom: space.md }}>
        <Chips
          options={[
            { value: 'usuarios', label: 'Usuarios' },
            { value: 'bitacora', label: 'Bitácora de seguridad' },
          ]}
          value={tab}
          onChange={setTab}
        />
      </View>

      {tab === 'bitacora' ? (
        <AuditLog users={users.data ?? []} />
      ) : (
        <>
          {temp ? <TempPassword email={temp.email} password={temp.password} onClose={() => setTemp(null)} /> : null}
          <CreateUser onCreated={(email, password) => setTemp({ email, password })} />
          <Card style={{ padding: 0 }}>
            <View style={{ padding: space.lg, paddingBottom: 0 }}>
              <Field label="Buscar" value={filter} onChangeText={setFilter} placeholder="Nombre, correo o departamento" />
            </View>
            {users.isPending ? (
              <Loading />
            ) : users.isError ? (
              <View style={{ padding: space.lg }}>
                <ErrorBox message={(users.error as Error).message} onRetry={() => users.refetch()} />
              </View>
            ) : (
              list.map((u, i) => (
                <View key={u.id} style={i > 0 ? styles.divider : undefined}>
                  <UserRow user={u} isSelf={u.id === profile?.id} godMode={godMode} onTempPassword={(email, password) => setTemp({ email, password })} />
                </View>
              ))
            )}
          </Card>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md },
  label: { fontSize: 13, fontWeight: '600', color: colors.ink, marginBottom: space.sm },
  userRow: { padding: space.lg },
  userName: { fontSize: 15, fontWeight: '700', color: colors.ink },
  userMeta: { fontSize: 12, color: colors.muted, marginTop: 2 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  audit: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, padding: space.md, paddingHorizontal: space.lg },
  temp: { backgroundColor: '#FFF8E8', borderColor: '#F0D9A8' },
  godNote: { backgroundColor: '#FDF1D3', borderColor: '#F2B134', borderWidth: 1, borderRadius: radius.md, padding: space.md, marginBottom: space.md },
  tempValue: {
    fontFamily: 'monospace',
    fontSize: 20,
    fontWeight: '700',
    color: colors.ink,
    backgroundColor: '#fff',
    borderRadius: radius.md,
    padding: space.md,
    marginVertical: space.md,
    letterSpacing: 1,
  },
});
