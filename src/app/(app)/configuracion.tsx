import { Redirect } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Card, Chips, Empty, ErrorBox, Field, Loading, MultiChips, Screen, SectionLabel, Title, Toggle } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { useBudgetSummary } from '@/features/budget/api';
import {
  useAllBudgetItems,
  useAllDepartments,
  useBudgetsOfYear,
  useCatalogAdmin,
  useItemLinks,
  type BudgetItem,
  type Department,
} from '@/features/catalog/api';
import { useOrgSettings, useUpdateSettings } from '@/features/settings/api';
import { confirmAction, notify } from '@/lib/dialog';
import { formatMoney } from '@/lib/format';
import { sanitizeAmount } from '@/lib/inputFormat';
import { toUserMessage } from '@/lib/supabase';
import { parseAmount } from '@/lib/validation';
import { colors, space } from '@/theme';

type Tab = 'empresa' | 'areas' | 'cuentas' | 'presupuestos';

// ───────────────────────── Empresa ─────────────────────────

function CompanyTab() {
  const settings = useOrgSettings();
  const update = useUpdateSettings();
  const [name, setName] = useState('');
  const [year, setYear] = useState('');
  const [vat, setVat] = useState('');
  const [threshold, setThreshold] = useState('');
  const [secondApproval, setSecondApproval] = useState(false);
  const [email, setEmail] = useState(false);
  const [appUrl, setAppUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const s = settings.data;
    if (!s) return;
    setName(s.company_name);
    setYear(String(s.current_fiscal_year));
    setVat(String(Math.round(Number(s.vat_rate) * 10000) / 100));
    setSecondApproval(s.second_approval_threshold !== null);
    setThreshold(s.second_approval_threshold !== null ? String(Number(s.second_approval_threshold)) : '');
    setEmail(s.email_notifications);
    setAppUrl(s.app_url ?? '');
  }, [settings.data]);

  if (settings.isPending) return <Loading />;
  if (settings.isError) return <ErrorBox message={toUserMessage(settings.error)} onRetry={() => settings.refetch()} />;

  const save = async () => {
    setError(null);
    setSaved(false);
    const y = Number(year);
    const v = Number(vat.replace(',', '.'));
    const t = parseAmount(threshold);
    if (name.trim().length < 2) return setError('Escribe el nombre de la empresa.');
    if (!Number.isInteger(y) || y < 2020 || y > 2100) return setError('El ejercicio debe ser un año entre 2020 y 2100.');
    if (!Number.isFinite(v) || v < 0 || v > 100) return setError('El IVA debe estar entre 0 y 100 %.');
    if (secondApproval && !(t > 0)) return setError('Indica el monto a partir del cual se requiere segunda autorización.');
    const url = appUrl.trim();
    if (url && !/^https:\/\/\S+$/.test(url)) return setError('La dirección de la app debe empezar con https://');
    try {
      await update.mutateAsync({
        company_name: name.trim(),
        current_fiscal_year: y,
        vat_rate: Math.round(v * 100) / 10000,
        second_approval_threshold: secondApproval ? t : null,
        email_notifications: email,
        app_url: url || null,
      });
      setSaved(true);
    } catch (e) {
      setError(toUserMessage(e));
    }
  };

  return (
    <Card>
      <SectionLabel icon="building">Datos de la empresa</SectionLabel>
      {error ? <ErrorBox message={error} /> : null}
      <View style={styles.grid}>
        <Field label="Nombre de la empresa" required value={name} onChangeText={setName} maxLength={120} />
        <Field
          label="Ejercicio fiscal vigente"
          required
          value={year}
          onChangeText={(t) => setYear(t.replace(/\D/g, '').slice(0, 4))}
          inputMode="numeric"
          hint="Las solicitudes nuevas se cargan al presupuesto de este año."
        />
        <Field
          label="IVA (%)"
          value={vat}
          onChangeText={(t) => setVat(t.replace(/[^\d.]/g, '').slice(0, 5))}
          inputMode="decimal"
          hint="Se usa para el cálculo automático del IVA en el formulario."
        />
      </View>

      <SectionLabel icon="pen">Aprobación por montos</SectionLabel>
      <Toggle
        label="Requerir segunda autorización para montos grandes"
        value={secondApproval}
        onChange={setSecondApproval}
        hint="Finanzas preaprueba y un administrador distinto da la segunda firma antes del pago."
      />
      {secondApproval ? (
        <View style={{ maxWidth: 320 }}>
          <Field
            label="Monto a partir del cual aplica (total con IVA)"
            required
            value={threshold}
            onChangeText={(t) => setThreshold(sanitizeAmount(t))}
            inputMode="decimal"
            placeholder="100000.00"
            hint="Aplica a solicitudes con total MAYOR a este monto."
          />
        </View>
      ) : null}

      <SectionLabel icon="mail">Avisos por correo</SectionLabel>
      <Toggle
        label="Enviar también por correo cada aviso de la plataforma"
        value={email}
        onChange={setEmail}
        hint="Requiere configurar el proveedor de correo (RESEND_API_KEY y EMAIL_FROM) en la instalación. Sin eso, los avisos siguen llegando dentro de la app."
      />
      <View style={{ maxWidth: 520 }}>
        <Field
          label="Dirección de la app"
          value={appUrl}
          onChangeText={setAppUrl}
          autoCapitalize="none"
          inputMode="url"
          placeholder="https://pagos.tuempresa.com"
          hint="Se usa para el botón «Ver solicitud» en los correos."
        />
      </View>

      <Button icon="check" label="Guardar configuración" onPress={save} loading={update.isPending} />
      {saved ? <Text style={styles.saved}>Configuración guardada.</Text> : null}
    </Card>
  );
}

// ───────────────────────── Áreas ─────────────────────────

function DepartmentRow({ d }: { d: Department }) {
  const { saveDepartment, deleteDepartment } = useCatalogAdmin();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(d.name);
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<unknown>) => {
    setError(null);
    try {
      await fn();
      setEditing(false);
    } catch (e) {
      setError(toUserMessage(e));
    }
  };

  return (
    <View style={[styles.row, !d.active && { opacity: 0.6 }]}>
      <View style={styles.rowTop}>
        {editing ? (
          <View style={{ flexGrow: 1, flexBasis: 220 }}>
            <Field label="Nombre del área" value={name} onChangeText={setName} maxLength={80} />
          </View>
        ) : (
          <View style={{ flexGrow: 1, flexBasis: 220 }}>
            <Text style={styles.rowName}>{d.name}</Text>
            {!d.active ? <Text style={styles.rowMeta}>Desactivada: no registra solicitudes ni se asigna a usuarios</Text> : null}
          </View>
        )}
        <View style={styles.actions}>
          {editing ? (
            <>
              <Button
                label="Guardar"
                compact
                loading={saveDepartment.isPending}
                onPress={() => run(() => saveDepartment.mutateAsync({ id: d.id, name: name.trim(), active: d.active }))}
              />
              <Button label="Cancelar" variant="ghost" compact onPress={() => (setEditing(false), setName(d.name))} />
            </>
          ) : (
            <>
              <Button label="Renombrar" variant="secondary" compact onPress={() => setEditing(true)} />
              <Button
                label={d.active ? 'Desactivar' : 'Activar'}
                variant={d.active ? 'ghost' : 'primary'}
                compact
                onPress={() => run(() => saveDepartment.mutateAsync({ id: d.id, name: d.name, active: !d.active }))}
              />
              <Button
                label="Borrar"
                variant="danger"
                compact
                loading={deleteDepartment.isPending}
                onPress={async () => {
                  if (!(await confirmAction('Borrar área', `Se borrará «${d.name}». Si ya tiene usuarios, solicitudes o presupuestos, no se podrá borrar: desactívala.`))) return;
                  run(() => deleteDepartment.mutateAsync(d.id));
                }}
              />
            </>
          )}
        </View>
      </View>
      {error ? <ErrorBox message={error} /> : null}
    </View>
  );
}

function DepartmentsTab() {
  const departments = useAllDepartments();
  const { saveDepartment } = useCatalogAdmin();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const add = async () => {
    setError(null);
    if (name.trim().length < 2) return setError('Escribe el nombre del área.');
    try {
      await saveDepartment.mutateAsync({ name: name.trim(), active: true });
      setName('');
    } catch (e) {
      setError(toUserMessage(e));
    }
  };

  return (
    <>
      <Card>
        <SectionLabel icon="building">Nueva área</SectionLabel>
        {error ? <ErrorBox message={error} /> : null}
        <View style={styles.inline}>
          <View style={{ flexGrow: 1, flexBasis: 240 }}>
            <Field label="Nombre" required value={name} onChangeText={setName} placeholder="Ej. Recursos Humanos" maxLength={80} />
          </View>
          <Button icon="plus" label="Agregar área" onPress={add} loading={saveDepartment.isPending} />
        </View>
      </Card>
      {departments.isPending ? (
        <Loading />
      ) : departments.isError ? (
        <ErrorBox message={toUserMessage(departments.error)} onRetry={() => departments.refetch()} />
      ) : departments.data.length === 0 ? (
        <Empty title="Sin áreas" message="Agrega las áreas o departamentos de la empresa." />
      ) : (
        <Card style={{ padding: 0 }}>
          {departments.data.map((d, i) => (
            <View key={d.id} style={i > 0 ? styles.divider : undefined}>
              <DepartmentRow d={d} />
            </View>
          ))}
        </Card>
      )}
    </>
  );
}

// ───────────────────────── Cuentas ─────────────────────────

function ItemForm({
  item,
  departments,
  initialDepartments,
  onDone,
}: {
  item?: BudgetItem;
  departments: Department[];
  initialDepartments: number[];
  onDone: () => void;
}) {
  const { saveItem } = useCatalogAdmin();
  const [code, setCode] = useState(item?.code ?? '');
  const [name, setName] = useState(item?.name ?? '');
  const [active, setActive] = useState(item?.active ?? true);
  const [deptIds, setDeptIds] = useState<number[]>(initialDepartments);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    if (!code.trim()) return setError('Escribe la clave de la cuenta.');
    if (name.trim().length < 2) return setError('Escribe el nombre de la cuenta.');
    try {
      await saveItem.mutateAsync({ id: item?.id, code: code.trim().toUpperCase(), name: name.trim(), active, departmentIds: deptIds });
      onDone();
      if (!item) {
        setCode('');
        setName('');
        setDeptIds([]);
      }
    } catch (e) {
      setError(toUserMessage(e));
    }
  };

  return (
    <View>
      {error ? <ErrorBox message={error} /> : null}
      <View style={styles.grid}>
        <View style={{ flexBasis: 140, flexGrow: 0 }}>
          <Field
            label="Clave"
            required
            value={code}
            onChangeText={(t) => setCode(t.toUpperCase().replace(/[^A-Z0-9.\-]/g, '').slice(0, 20))}
            placeholder="5200"
            autoCapitalize="characters"
          />
        </View>
        <View style={{ flexBasis: 260, flexGrow: 1 }}>
          <Field label="Nombre de la cuenta" required value={name} onChangeText={setName} placeholder="Insumos de oficina" maxLength={120} />
        </View>
      </View>
      <Text style={styles.label}>Áreas que pueden usarla</Text>
      <MultiChips
        options={departments.filter((d) => d.active || deptIds.includes(d.id)).map((d) => ({ value: d.id, label: d.name }))}
        values={deptIds}
        onToggle={(id, on) => setDeptIds((cur) => (on ? [...cur, id] : cur.filter((x) => x !== id)))}
      />
      {item ? <Toggle label="Cuenta activa" value={active} onChange={setActive} hint="Una cuenta inactiva ya no aparece al registrar solicitudes." /> : null}
      <View style={{ height: space.md }} />
      <Button label={item ? 'Guardar cuenta' : 'Agregar cuenta'} onPress={submit} loading={saveItem.isPending} />
    </View>
  );
}

function ItemsTab() {
  const departments = useAllDepartments();
  const items = useAllBudgetItems();
  const links = useItemLinks();
  const { deleteItem } = useCatalogAdmin();
  const [editingId, setEditingId] = useState<number | null>(null);
  const [rowError, setRowError] = useState<{ id: number; message: string } | null>(null);

  const deptsByItem = useMemo(() => {
    const m = new Map<number, number[]>();
    for (const l of links.data ?? []) m.set(l.budget_item_id, [...(m.get(l.budget_item_id) ?? []), l.department_id]);
    return m;
  }, [links.data]);
  const deptName = useMemo(() => new Map((departments.data ?? []).map((d) => [d.id, d.name])), [departments.data]);

  if (departments.isPending || items.isPending || links.isPending) return <Loading />;
  const failed = departments.error ?? items.error ?? links.error;
  if (failed) return <ErrorBox message={toUserMessage(failed)} />;

  return (
    <>
      <Card>
        <SectionLabel icon="layers">Nueva cuenta presupuestal</SectionLabel>
        <ItemForm departments={departments.data ?? []} initialDepartments={[]} onDone={() => undefined} />
      </Card>
      {(items.data ?? []).length === 0 ? (
        <Empty title="Sin cuentas" message="Agrega las cuentas o partidas a las que se cargarán los pagos." />
      ) : (
        <Card style={{ padding: 0 }}>
          {(items.data ?? []).map((it, i) => (
            <View key={it.id} style={[styles.row, i > 0 && styles.divider, !it.active && { opacity: 0.6 }]}>
              {editingId === it.id ? (
                <>
                  <ItemForm
                    item={it}
                    departments={departments.data ?? []}
                    initialDepartments={deptsByItem.get(it.id) ?? []}
                    onDone={() => setEditingId(null)}
                  />
                  <Button label="Cerrar" variant="ghost" compact onPress={() => setEditingId(null)} />
                </>
              ) : (
                <View style={styles.rowTop}>
                  <View style={{ flexGrow: 1, flexBasis: 240, flexShrink: 1 }}>
                    <Text style={styles.rowName}>
                      {it.code} · {it.name}
                      {!it.active ? '  (inactiva)' : ''}
                    </Text>
                    <Text style={styles.rowMeta}>
                      {(deptsByItem.get(it.id) ?? []).map((d) => deptName.get(d)).filter(Boolean).join(', ') || 'Ninguna área la puede usar todavía'}
                    </Text>
                  </View>
                  <View style={styles.actions}>
                    <Button label="Editar" variant="secondary" compact onPress={() => setEditingId(it.id)} />
                    <Button
                      label="Borrar"
                      variant="danger"
                      compact
                      onPress={async () => {
                        if (!(await confirmAction('Borrar cuenta', `Se borrará «${it.code} ${it.name}». Si ya tiene solicitudes, no se podrá borrar: desactívala.`))) return;
                        setRowError(null);
                        try {
                          await deleteItem.mutateAsync(it.id);
                        } catch (e) {
                          setRowError({ id: it.id, message: toUserMessage(e) });
                        }
                      }}
                    />
                  </View>
                </View>
              )}
              {rowError?.id === it.id ? <ErrorBox message={rowError.message} /> : null}
            </View>
          ))}
        </Card>
      )}
    </>
  );
}

// ───────────────────────── Presupuestos ─────────────────────────

function BudgetRowEditor({
  department,
  year,
  current,
  used,
}: {
  department: Department;
  year: number;
  current?: { id: number; assigned_amount: number };
  used: number;
}) {
  const { saveBudget, deleteBudget } = useCatalogAdmin();
  const [amount, setAmount] = useState(current ? current.assigned_amount.toFixed(2) : '');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setAmount(current ? current.assigned_amount.toFixed(2) : '');
  }, [current?.assigned_amount, year]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    setError(null);
    setSaved(false);
    const v = parseAmount(amount);
    if (!(v >= 0) || amount.trim() === '') return setError('Escribe un monto válido.');
    try {
      await saveBudget.mutateAsync({ department_id: department.id, fiscal_year: year, assigned_amount: v });
      setSaved(true);
    } catch (e) {
      setError(toUserMessage(e));
    }
  };

  return (
    <View style={styles.row}>
      <View style={styles.rowTop}>
        <View style={{ flexGrow: 1, flexBasis: 200, flexShrink: 1 }}>
          <Text style={styles.rowName}>
            {department.name}
            {!department.active ? '  (inactiva)' : ''}
          </Text>
          <Text style={styles.rowMeta}>
            {current ? `Asignado ${formatMoney(current.assigned_amount)} · usado (pagado + en trámite) ${formatMoney(used)}` : 'Sin presupuesto asignado'}
          </Text>
        </View>
        <View style={{ width: 220 }}>
          <Field label="Monto asignado" value={amount} onChangeText={(t) => (setAmount(sanitizeAmount(t)), setSaved(false))} inputMode="decimal" placeholder="0.00" />
        </View>
        <View style={[styles.actions, { paddingTop: 22 }]}>
          <Button label="Guardar" compact onPress={save} loading={saveBudget.isPending} />
          {current && used === 0 ? (
            <Button
              label="Quitar"
              variant="ghost"
              compact
              onPress={async () => {
                if (!(await confirmAction('Quitar presupuesto', `Se quitará el presupuesto ${year} de ${department.name}.`))) return;
                try {
                  await deleteBudget.mutateAsync(current.id);
                } catch (e) {
                  setError(toUserMessage(e));
                }
              }}
            />
          ) : null}
        </View>
      </View>
      {saved ? <Text style={styles.saved}>Guardado.</Text> : null}
      {error ? <ErrorBox message={error} /> : null}
    </View>
  );
}

function BudgetsTab() {
  const settings = useOrgSettings();
  const departments = useAllDepartments();
  const current = settings.data?.current_fiscal_year ?? new Date().getFullYear();
  const [year, setYear] = useState<number | undefined>(undefined);
  const y = year ?? current;
  const budgets = useBudgetsOfYear(y);
  const previous = useBudgetsOfYear(y - 1);
  const summary = useBudgetSummary(y);
  const { saveBudgets } = useCatalogAdmin();
  const [copying, setCopying] = useState(false);

  if (settings.isPending || departments.isPending || budgets.isPending) return <Loading />;
  const failed = departments.error ?? budgets.error;
  if (failed) return <ErrorBox message={toUserMessage(failed)} />;

  const byDept = new Map((budgets.data ?? []).map((b) => [b.department_id, b]));
  const usedByDept = new Map((summary.data ?? []).map((r) => [r.department_id, r.exercised + r.committed]));
  const total = (budgets.data ?? []).reduce((s, b) => s + b.assigned_amount, 0);
  const visible = (departments.data ?? []).filter((d) => d.active || byDept.has(d.id));
  const years = [current - 1, current, current + 1];
  const canCopy = (previous.data ?? []).length > 0 && (budgets.data ?? []).length === 0;

  const copyPrevious = async () => {
    if (!(await confirmAction('Copiar presupuestos', `Se asignarán a ${y} los mismos montos de ${y - 1} para cada área.`))) return;
    setCopying(true);
    try {
      await saveBudgets.mutateAsync(
        (previous.data ?? []).map((b) => ({ department_id: b.department_id, fiscal_year: y, assigned_amount: b.assigned_amount })),
      );
    } catch (e) {
      notify('No se pudieron copiar', toUserMessage(e));
    } finally {
      setCopying(false);
    }
  };

  return (
    <>
      <Card>
        <SectionLabel icon="calendar">Ejercicio</SectionLabel>
        <Chips options={years.map((v) => ({ value: v, label: v === current ? `${v} (vigente)` : String(v) }))} value={y} onChange={setYear} />
        <Text style={[styles.rowMeta, { marginTop: space.md }]}>
          Total asignado {y}: <Text style={{ fontWeight: '700', color: colors.ink }}>{formatMoney(total)}</Text>. El ejercicio vigente se cambia en la
          pestaña Empresa.
        </Text>
        {canCopy ? (
          <View style={{ marginTop: space.md }}>
            <Button icon="copy" label={`Copiar montos de ${y - 1}`} variant="secondary" compact loading={copying} onPress={copyPrevious} />
          </View>
        ) : null}
      </Card>
      {visible.length === 0 ? (
        <Empty title="Sin áreas" message="Primero agrega las áreas en la pestaña Áreas." />
      ) : (
        <Card style={{ padding: 0 }}>
          {visible.map((d, i) => (
            <View key={d.id} style={i > 0 ? styles.divider : undefined}>
              <BudgetRowEditor department={d} year={y} current={byDept.get(d.id)} used={usedByDept.get(d.id) ?? 0} />
            </View>
          ))}
        </Card>
      )}
    </>
  );
}

// ───────────────────────── Pantalla ─────────────────────────

export default function SettingsScreen() {
  const { isAdmin, profile } = useAuth();
  const [tab, setTab] = useState<Tab>('empresa');
  if (!profile) return <Loading />;
  if (!isAdmin) return <Redirect href="/" />;

  return (
    <Screen>
      <Title icon="sliders" subtitle="Datos de la empresa, áreas, cuentas presupuestales y presupuestos por ejercicio. Cada cambio queda en la bitácora.">
        Configuración
      </Title>
      <View style={{ marginBottom: space.md }}>
        <Chips
          options={[
            { value: 'empresa', label: 'Empresa' },
            { value: 'areas', label: 'Áreas' },
            { value: 'cuentas', label: 'Cuentas' },
            { value: 'presupuestos', label: 'Presupuestos' },
          ]}
          value={tab}
          onChange={setTab}
        />
      </View>
      {tab === 'empresa' ? <CompanyTab /> : tab === 'areas' ? <DepartmentsTab /> : tab === 'cuentas' ? <ItemsTab /> : <BudgetsTab />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md },
  inline: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: space.md },
  label: { fontSize: 13, fontWeight: '600', color: colors.ink, marginBottom: space.sm },
  row: { padding: space.lg, gap: space.sm },
  rowTop: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, alignItems: 'flex-start' },
  rowName: { fontSize: 15, fontWeight: '700', color: colors.ink },
  rowMeta: { fontSize: 12, color: colors.muted, marginTop: 2 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  saved: { color: colors.accent, fontSize: 13, fontWeight: '600', marginTop: space.sm },
});
