import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DateField } from '@/components/DateField';
import { Button, Card, Chips, Empty, ErrorBox, Field, Loading, Screen, SectionLabel, Title } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { useBudgetSummary } from '@/features/budget/api';
import { useOrgSettings } from '@/features/settings/api';
import { useBudgetItems, useCreateRequest } from '@/features/requests/api';
import { notify } from '@/lib/dialog';
import { pickDocument, type PickedFile } from '@/lib/files';
import { formatMoney } from '@/lib/format';
import { toUserMessage } from '@/lib/supabase';
import {
  bankFromClabe,
  onlyDigits,
  parseAmount,
  sanitizeAmount,
  sanitizeInvoice,
  sanitizePersonName,
  sanitizeRfc,
  validateRequest,
  type RequestFormErrors,
  type RequestFormValues,
} from '@/lib/validation';
import { colors, space } from '@/theme';


const initial: RequestFormValues = {
  budgetItemId: undefined as unknown as number,
  invoiceNumber: '',
  invoiceDate: '',
  supplierName: '',
  supplierRfc: '',
  concept: '',
  subtotal: '',
  taxAmount: '0',
  paymentMethod: 'transferencia',
  beneficiaryName: '',
  bankName: '',
  clabe: '',
  cardNumber: '',
  notes: '',
};

export default function NewRequestScreen() {
  const { profile } = useAuth();
  const [values, setValues] = useState<RequestFormValues>(initial);
  const [errors, setErrors] = useState<RequestFormErrors>({});
  const [withIva, setWithIva] = useState(true);
  const [invoiceFile, setInvoiceFile] = useState<PickedFile | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const items = useBudgetItems(profile?.department_id);
  const today = new Date();
  const maxDate = new Date(today.getTime() - today.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
  const budget = useBudgetSummary();
  const settings = useOrgSettings();
  const IVA = Number(settings.data?.vat_rate ?? 0.16);
  const ivaLabel = `${Math.round(IVA * 10000) / 100}%`;
  const fiscalYear = settings.data?.current_fiscal_year;
  const create = useCreateRequest();

  const myBudget = budget.data?.find((b) => b.department_id === profile?.department_id);
  const availableToRequest = myBudget ? Math.round((myBudget.available - myBudget.committed) * 100) / 100 : undefined;

  const subtotal = parseAmount(values.subtotal);
  const tax = withIva ? (Number.isNaN(subtotal) ? 0 : Math.round(subtotal * IVA * 100) / 100) : parseAmount(values.taxAmount || '0');
  const total = (Number.isNaN(subtotal) ? 0 : subtotal) + (Number.isNaN(tax) ? 0 : tax);
  const exceeds = availableToRequest !== undefined && total > availableToRequest;

  const set = <K extends keyof RequestFormValues>(key: K, value: RequestFormValues[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const onClabeChange = (raw: string) => {
    const digits = onlyDigits(raw).slice(0, 18);
    set('clabe', digits);
    const bank = digits.length >= 3 ? bankFromClabe(digits) : undefined;
    if (bank && !values.bankName) set('bankName', bank);
  };

  const budgetOptions = useMemo(
    () => (items.data ?? []).map((i) => ({ value: i.id, label: `${i.code} · ${i.name}` })),
    [items.data],
  );

  const chooseFile = async () => {
    try {
      const f = await pickDocument();
      if (f) setInvoiceFile(f);
    } catch (e) {
      notify('Archivo no válido', toUserMessage(e));
    }
  };

  const submit = async () => {
    setSubmitError(null);
    const payload = { ...values, taxAmount: withIva ? tax.toFixed(2) : values.taxAmount };
    const result = validateRequest(payload);
    if (!result.ok) {
      setErrors(result.errors);
      setSubmitError('Revisa los campos marcados.');
      return;
    }
    if (exceeds) {
      setSubmitError(`El total excede el presupuesto disponible de tu área (${formatMoney(availableToRequest)}).`);
      return;
    }
    try {
      const res = await create.mutateAsync({ values: result.data, invoiceFile });
      if (res.invoiceError) {
        notify('Solicitud registrada', `No se pudo adjuntar la factura (${toUserMessage(res.invoiceError)}). Puedes reintentarlo desde el detalle.`);
      }
      router.replace(`/solicitudes/${res.id}`);
    } catch (e) {
      setSubmitError(toUserMessage(e));
    }
  };

  if (!profile) return <Loading />;
  if (!profile.department_id) {
    return (
      <Screen>
        <Empty title="Sin área asignada" message="Pide al administrador que te asigne un área para registrar solicitudes." />
      </Screen>
    );
  }
  if (items.isPending) return <Loading />;

  return (
    <Screen>
      <Title icon="plus" subtitle={`Se registrará a nombre de ${profile?.full_name ?? ''} · ${profile?.departments?.name ?? ''}`}>
        Nueva solicitud de pago
      </Title>

      {myBudget ? (
        <Card style={StyleSheet.flatten([styles.budgetCard, (availableToRequest ?? 0) <= 0 && styles.budgetCardEmpty])}>
          <Text style={styles.budgetLabel}>Disponible para solicitar · {myBudget.department_name} {fiscalYear ?? ''}</Text>
          <Text style={[styles.budgetValue, (availableToRequest ?? 0) <= 0 && styles.budgetValueEmpty]}>
            {formatMoney(availableToRequest)}
          </Text>
          {(availableToRequest ?? 0) <= 0 ? (
            <Text style={styles.budgetEmpty}>
              Presupuesto agotado: no se pueden registrar nuevas solicitudes hasta que se libere monto (rechazo o cancelación) o se
              amplíe el presupuesto.
            </Text>
          ) : null}
          <Text style={styles.budgetHint}>
            Asignado {formatMoney(myBudget.assigned)} − ejercido {formatMoney(myBudget.exercised)} − en trámite{' '}
            {formatMoney(myBudget.committed)}
          </Text>
        </Card>
      ) : null}

      <Card>
        <SectionLabel icon="receipt">Factura</SectionLabel>
        <View style={styles.grid}>
          <Field label="No. de factura" required value={values.invoiceNumber} onChangeText={(t) => set('invoiceNumber', sanitizeInvoice(t))} error={errors.invoiceNumber} placeholder="Ej. A-1234 o UUID del CFDI" autoCapitalize="characters" hint="Letras, números, guion y diagonal." maxLength={40} />
          <DateField label="Fecha de factura" required value={values.invoiceDate} onChange={(v) => set('invoiceDate', v)} error={errors.invoiceDate} min="2020-01-01" max={maxDate} />
        </View>
        <View style={styles.grid}>
          <Field label="Proveedor" required value={values.supplierName} onChangeText={(t) => set('supplierName', t)} error={errors.supplierName} placeholder="Razón social o nombre" />
          <Field label="RFC del proveedor" value={values.supplierRfc} onChangeText={(t) => set('supplierRfc', sanitizeRfc(t))} error={errors.supplierRfc} placeholder="Opcional" autoCapitalize="characters" maxLength={13} />
        </View>
        <Field label="Concepto" required value={values.concept} onChangeText={(t) => set('concept', t)} error={errors.concept} multiline placeholder="¿Qué se compró o qué servicio se recibió?" />

        <Text style={styles.fieldLabel}>Cuenta presupuestal * · {profile.departments?.name}</Text>
        {budgetOptions.length === 0 ? (
          <Text style={styles.error}>Tu área no tiene cuentas autorizadas. Contacta al administrador.</Text>
        ) : (
          <Chips options={budgetOptions} value={values.budgetItemId} onChange={(v) => set('budgetItemId', v)} />
        )}
        {errors.budgetItemId ? <Text style={styles.error}>{errors.budgetItemId}</Text> : null}

        <View style={{ height: space.lg }} />
        <Text style={styles.fieldLabel}>Factura (PDF/XML/imagen, máx. 10 MB)</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, flexWrap: 'wrap' }}>
          <Button icon="paperclip" label={invoiceFile ? 'Cambiar archivo' : 'Adjuntar factura'} variant="secondary" compact onPress={chooseFile} />
          {invoiceFile ? <Text style={{ color: colors.muted }}>{invoiceFile.name}</Text> : null}
        </View>
      </Card>

      <Card>
        <SectionLabel icon="wallet">Importe</SectionLabel>
        <View style={styles.grid}>
          <Field label="Subtotal" required value={values.subtotal} onChangeText={(t) => set('subtotal', sanitizeAmount(t))} error={errors.subtotal} placeholder="0.00" inputMode="decimal" keyboardType="decimal-pad" />
          {withIva ? (
            <Field label={`IVA ${ivaLabel}`} value={formatMoney(tax)} editable={false} />
          ) : (
            <Field label="IVA / impuestos" value={values.taxAmount} onChangeText={(t) => set('taxAmount', sanitizeAmount(t))} error={errors.taxAmount} inputMode="decimal" keyboardType="decimal-pad" />
          )}
        </View>
        <Pressable onPress={() => setWithIva((v) => !v)} accessibilityRole="checkbox" accessibilityState={{ checked: withIva }}>
          <Text style={{ color: colors.primary, fontWeight: '600', marginBottom: space.md }}>
            {withIva ? '☑' : '☐'} Calcular IVA al {ivaLabel} automáticamente
          </Text>
        </Pressable>
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Total a pagar</Text>
          <Text style={[styles.totalValue, exceeds && { color: colors.danger }]}>{formatMoney(total)}</Text>
        </View>
        {exceeds ? <Text style={styles.error}>Excede el disponible de tu área.</Text> : null}
      </Card>

      <Card>
        <SectionLabel icon="banknote">Datos bancarios del beneficiario</SectionLabel>
        <Chips
          options={[
            { value: 'transferencia', label: 'Transferencia (CLABE)' },
            { value: 'tarjeta', label: 'Tarjeta' },
          ]}
          value={values.paymentMethod}
          onChange={(v) => set('paymentMethod', v)}
        />
        <View style={{ height: space.md }} />
        {values.paymentMethod === 'transferencia' ? (
          <Field
            label="CLABE interbancaria"
            required
            value={values.clabe}
            onChangeText={onClabeChange}
            error={errors.clabe}
            placeholder="18 dígitos"
            inputMode="numeric"
            keyboardType="number-pad"
            hint={values.clabe && values.clabe.length >= 3 ? bankFromClabe(values.clabe) ?? 'Banco no identificado' : undefined}
          />
        ) : (
          <Field label="Número de tarjeta" required value={values.cardNumber} onChangeText={(t) => set('cardNumber', onlyDigits(t).slice(0, 16))} error={errors.cardNumber} placeholder="16 dígitos" inputMode="numeric" keyboardType="number-pad" />
        )}
        <View style={styles.grid}>
          <Field label="Titular" required value={values.beneficiaryName} onChangeText={(t) => set('beneficiaryName', sanitizePersonName(t))} error={errors.beneficiaryName} />
          <Field label="Banco" required value={values.bankName} onChangeText={(t) => set('bankName', sanitizePersonName(t))} error={errors.bankName} />
        </View>
        <Field label="Observaciones" value={values.notes} onChangeText={(t) => set('notes', t)} multiline placeholder="Opcional: información adicional para Finanzas" />
      </Card>

      {submitError ? <ErrorBox message={submitError} /> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap-reverse', gap: space.md, justifyContent: 'flex-end' }}>
        <View style={{ flexGrow: 1, flexBasis: 140, maxWidth: 220 }}>
          <Button label="Cancelar" variant="secondary" onPress={() => router.back()} />
        </View>
        <View style={{ flexGrow: 1, flexBasis: 180, maxWidth: 260 }}>
          <Button icon="send" label="Enviar a Finanzas" onPress={submit} loading={create.isPending} />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: colors.ink, marginBottom: space.sm },
  error: { color: colors.danger, fontSize: 12, marginTop: space.xs },
  budgetCard: { backgroundColor: '#EAF4F0', borderColor: '#CBE5DB' },
  budgetLabel: { color: colors.muted, fontSize: 13 },
  budgetValue: { color: colors.accent, fontSize: 26, fontWeight: '800', marginVertical: 2 },
  budgetHint: { color: colors.muted, fontSize: 12 },
  budgetCardEmpty: { backgroundColor: '#FDECEC', borderColor: '#F3C4C4' },
  budgetValueEmpty: { color: colors.danger },
  budgetEmpty: { color: colors.danger, fontSize: 13, fontWeight: '600', marginBottom: space.xs },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: space.md,
  },
  totalLabel: { fontSize: 15, fontWeight: '600', color: colors.ink },
  totalValue: { fontSize: 22, fontWeight: '800', color: colors.ink, fontVariant: ['tabular-nums'] },
});
