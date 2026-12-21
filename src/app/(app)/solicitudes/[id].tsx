import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Card, ErrorBox, Field, Loading, Row, Screen, SectionLabel, StatusBadge, Title } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { useRequestActions, useRequestDetail, useRevealBankDetails, type RequestDetail } from '@/features/requests/api';
import { confirmAction, notify } from '@/lib/dialog';
import { getSignedUrl, pickDocument, type PickedFile } from '@/lib/files';
import { formatDate, formatDateTime, formatMoney, maskAccount } from '@/lib/format';
import { toUserMessage } from '@/lib/supabase';
import { useResponsive } from '@/lib/responsive';
import { colors, space, statusMeta } from '@/theme';

async function openFile(path: string) {
  try {
    const url = await getSignedUrl(path);
    await Linking.openURL(url);
  } catch (e) {
    notify('No se pudo abrir el archivo', toUserMessage(e));
  }
}

export default function RequestDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile, isFinance } = useAuth();
  const { isCompact } = useResponsive();
  const detail = useRequestDetail(id);

  if (detail.isPending) return <Loading />;
  if (detail.isError)
    return (
      <Screen>
        <ErrorBox message={toUserMessage(detail.error)} onRetry={() => detail.refetch()} />
      </Screen>
    );

  const r = detail.data;
  const isOwner = r.requester_id === profile?.id;

  const requesterCard = (
    <Card style={styles.requesterCard}>
            <SectionLabel icon="user">Solicitante</SectionLabel>
            <Text style={styles.requesterName}>{r.requester?.full_name ?? '—'}</Text>
            <Text style={styles.requesterMeta}>
              {r.requester?.email ?? ''} · {r.requester?.departments?.name ?? r.departments?.name ?? ''}
            </Text>
            <Text style={styles.requesterMeta}>Registró la solicitud el {formatDateTime(r.created_at)}</Text>
          </Card>
  );
  const summaryCard = (
    <Card>
            <Text style={styles.amount}>{formatMoney(r.total)}</Text>
            <Text style={styles.supplier}>{r.supplier_name}</Text>
            <Text style={{ color: colors.muted, marginTop: space.xs }}>{r.concept}</Text>
            <View style={{ height: space.md }} />
            <Row label="No. factura" value={r.invoice_number} />
            <Row label="Fecha factura" value={formatDate(r.invoice_date)} />
            {r.supplier_rfc ? <Row label="RFC" value={r.supplier_rfc} /> : null}
            <Row label="Subtotal" value={formatMoney(r.subtotal)} />
            <Row label="IVA" value={formatMoney(r.tax_amount)} />
            <Row label="Área" value={r.departments?.name ?? '—'} />
            <Row label="Cuenta" value={r.budget_items ? `${r.budget_items.code} · ${r.budget_items.name}` : '—'} />
            <Row label="Ejercicio" value={String(r.fiscal_year)} />
          </Card>
  );
  const paymentCard = (
    <Card>
            <SectionLabel icon="banknote">Pago</SectionLabel>
            <Row label="Método" value={r.payment_method === 'transferencia' ? 'Transferencia SPEI' : 'Tarjeta'} />
            <Row label="Titular" value={r.beneficiary_name} />
            <Row label="Banco" value={r.bank_name} />
            <BankAccount id={r.id} method={r.payment_method} last4={r.bank_account_last4} />
            {r.notes ? <Row label="Observaciones" value={r.notes} /> : null}
            {r.payment_reference ? <Row label="Referencia de pago" value={r.payment_reference} /> : null}
            {r.paid_at ? <Row label="Pagada el" value={formatDateTime(r.paid_at)} /> : null}
            {r.first_approver ? <Row label="Preaprobó" value={`${r.first_approver.full_name} · ${formatDateTime(r.first_approved_at)}`} /> : null}
            {r.approver ? <Row label="Aprobó" value={`${r.approver.full_name} · ${formatDateTime(r.approved_at)}`} /> : null}
            {r.payer ? <Row label="Pagó" value={r.payer.full_name} /> : null}
          </Card>
  );
  const docsCard = (
    <Card>
            <SectionLabel icon="paperclip">Documentos</SectionLabel>
            <View style={styles.docs}>
              {r.invoice_file_path ? (
                <Button icon="receipt" label="Ver factura" variant="secondary" compact onPress={() => openFile(r.invoice_file_path!)} />
              ) : (
                <Text style={{ color: colors.subtle }}>Sin factura adjunta</Text>
              )}
              {r.receipt_file_path ? (
                <Button icon="banknote" label="Ver comprobante de pago" variant="primary" compact onPress={() => openFile(r.receipt_file_path!)} />
              ) : null}
            </View>
            {isOwner && r.status === 'enviada' && !r.invoice_file_path ? <AttachInvoice id={r.id} /> : null}
          </Card>
  );
  const actions = (
    <>
      {isFinance && (r.status === 'enviada' || r.status === 'preaprobada' || r.status === 'aprobada') ? <FinanceActions request={r} /> : null}
      {isOwner && r.status === 'enviada' ? <OwnerActions id={r.id} /> : null}
    </>
  );
  const timeline = (
    <Card>
            <SectionLabel icon="clock">Seguimiento</SectionLabel>
            {r.request_events.map((ev) => (
              <View key={ev.id} style={styles.event}>
                <View style={[styles.eventDot, { backgroundColor: statusMeta[ev.to_status].fg }]} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.eventTitle}>{statusMeta[ev.to_status].label}</Text>
                  <Text style={styles.eventMeta}>
                    {formatDateTime(ev.created_at)} · {ev.actor?.full_name ?? 'Sistema'}
                  </Text>
                  {ev.comment ? <Text style={styles.eventComment}>{ev.comment}</Text> : null}
                </View>
              </View>
            ))}
          </Card>
  );


  return (
    <Screen>
      <View style={styles.header}>
        <Title icon="file" subtitle={`Solicitada por ${r.requester?.full_name ?? '—'} · ${r.departments?.name ?? ''}`}>
          Solicitud #{r.folio}
        </Title>
        <StatusBadge status={r.status} />
      </View>

      {r.status === 'rechazada' && r.rejection_reason ? (
        <ErrorBox message={`Motivo de rechazo: ${r.rejection_reason}`} />
      ) : null}

      {/* Escritorio: dos columnas. Celular/tablet: una columna con las acciones justo después del resumen. */}
      {isCompact ? (
        <View>
          {requesterCard}
          {summaryCard}
          {actions}
          {paymentCard}
          {docsCard}
          {timeline}
        </View>
      ) : (
        <View style={styles.columns}>
          <View style={styles.main}>
            {requesterCard}
            {summaryCard}
            {paymentCard}
            {docsCard}
          </View>
          <View style={styles.side}>
            {actions}
            {timeline}
          </View>
        </View>
      )}
    </Screen>
  );
}

/** Cuenta enmascarada; el número completo se pide al servidor y la consulta queda registrada. */
function BankAccount({ id, method, last4 }: { id: string; method: RequestDetail['payment_method']; last4: string | null }) {
  const reveal = useRevealBankDetails(id);
  const label = method === 'transferencia' ? 'CLABE' : 'Tarjeta';
  const full = reveal.data ? (method === 'transferencia' ? reveal.data.clabe : reveal.data.card_number) : null;
  return (
    <Row
      label={label}
      value={
        <View style={{ alignItems: 'flex-end', gap: 4, flexShrink: 1 }}>
          <Text selectable style={{ color: colors.ink, fontWeight: '600', fontVariant: ['tabular-nums'] }}>
            {full ?? maskAccount(last4)}
          </Text>
          {full ? (
            <Pressable onPress={() => reveal.reset()}>
              <Text style={styles.linkSmall}>Ocultar</Text>
            </Pressable>
          ) : (
            <Pressable onPress={() => reveal.mutate(undefined, { onError: (e) => notify('No autorizado', toUserMessage(e)) })}>
              <Text style={styles.linkSmall}>{reveal.isPending ? 'Consultando…' : 'Mostrar completo (queda registrado)'}</Text>
            </Pressable>
          )}
        </View>
      }
    />
  );
}

function AttachInvoice({ id }: { id: string }) {
  const { attachInvoice } = useRequestActions(id);
  const onPress = async () => {
    try {
      const f = await pickDocument();
      if (f) await attachInvoice.mutateAsync(f);
    } catch (e) {
      notify('No se pudo adjuntar', toUserMessage(e));
    }
  };
  return (
    <View style={{ marginTop: space.md }}>
      <Button icon="paperclip" label="Adjuntar factura" variant="secondary" compact onPress={onPress} loading={attachInvoice.isPending} />
    </View>
  );
}

function OwnerActions({ id }: { id: string }) {
  const { cancel } = useRequestActions(id);
  const onCancel = async () => {
    if (!(await confirmAction('Cancelar solicitud', 'La solicitud dejará de estar en trámite y liberará el presupuesto comprometido.'))) return;
    cancel.mutate(undefined, { onError: (e) => notify('No se pudo cancelar', toUserMessage(e)) });
  };
  return (
    <Card>
      <SectionLabel>Acciones</SectionLabel>
      <Text style={{ color: colors.muted, marginBottom: space.md }}>Finanzas revisará tu solicitud. Puedes cancelarla mientras no se apruebe.</Text>
      <Button icon="ban" label="Cancelar solicitud" variant="secondary" onPress={onCancel} loading={cancel.isPending} />
    </Card>
  );
}

function FinanceActions({ request }: { request: RequestDetail }) {
  const { profile, isAdmin } = useAuth();
  const actions = useRequestActions(request.id);
  // Nadie aprueba ni paga lo que registró (la base también lo impide en approve_request y mark_request_paid).
  const isOwnRequest = request.requester_id === profile?.id;
  const canSecondSign = isAdmin && !isOwnRequest && request.first_approved_by !== profile?.id;
  const [reason, setReason] = useState('');
  const [showReject, setShowReject] = useState(false);
  const [reference, setReference] = useState('');
  const [receipt, setReceipt] = useState<PickedFile | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<unknown>) => {
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(toUserMessage(e));
    }
  };

  const chooseReceipt = () =>
    run(async () => {
      const f = await pickDocument();
      if (f) setReceipt(f);
    });

  const pay = () =>
    run(async () => {
      if (reference.trim().length < 3) throw new Error('Captura la referencia o clave de rastreo del pago.');
      if (!receipt) throw new Error('Adjunta el comprobante de pago.');
      if (!(await confirmAction('Registrar pago', `Se marcará como pagada por ${formatMoney(request.total)} y se cargará al presupuesto ${request.fiscal_year}.`))) return;
      await actions.markPaid.mutateAsync({ reference: reference.trim(), file: receipt });
    });

  return (
    <Card style={{ borderColor: colors.primary }}>
      <SectionLabel icon="shield">Acciones de Finanzas</SectionLabel>
      {error ? <ErrorBox message={error} /> : null}

      {isOwnRequest ? (
        <Text style={{ color: colors.muted, marginBottom: space.sm }}>
          {request.status === 'aprobada'
            ? 'Registraste esta solicitud, así que no puedes registrar su pago. Debe hacerlo otra persona de Finanzas o un administrador.'
            : 'Registraste esta solicitud, así que no puedes aprobarla. Debe aprobarla otra persona de Finanzas o un administrador.'}
        </Text>
      ) : null}

      {request.status === 'enviada' ? (
        <View style={{ gap: space.sm }}>
          {isOwnRequest ? null : (
            <Button
              icon="check"
              label="Aprobar para pago"
              onPress={() =>
                run(async () => {
                  const next = await actions.approve.mutateAsync();
                  if (next === 'preaprobada')
                    notify('Preaprobada', 'Por su monto, la solicitud requiere la segunda autorización de un administrador distinto antes del pago.');
                })
              }
              loading={actions.approve.isPending}
            />
          )}
        </View>
      ) : request.status === 'preaprobada' ? (
        <View style={{ gap: space.sm }}>
          <Text style={{ color: colors.muted }}>
            Preaprobada por {request.first_approver?.full_name ?? 'Finanzas'}. Por su monto requiere la segunda autorización de un administrador
            distinto antes de pagarse.
          </Text>
          {canSecondSign ? (
            <Button icon="pen" label="Dar segunda autorización" onPress={() => run(() => actions.approve.mutateAsync())} loading={actions.approve.isPending} />
          ) : null}
        </View>
      ) : isOwnRequest ? null : (
        <View>
          <Field label="Referencia / clave de rastreo" required value={reference} onChangeText={setReference} placeholder="Ej. SPEI 0012345678" />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap', marginBottom: space.md }}>
            <Button icon="paperclip" label={receipt ? 'Cambiar comprobante' : 'Adjuntar comprobante'} variant="secondary" compact onPress={chooseReceipt} />
            {receipt ? <Text style={{ color: colors.muted, flexShrink: 1 }}>{receipt.name}</Text> : null}
          </View>
          <Button icon="banknote" label="Confirmar pago" onPress={pay} loading={actions.markPaid.isPending} />
        </View>
      )}

      <View style={{ height: space.md }} />
      {showReject ? (
        <View>
          <Field label="Motivo de rechazo" required value={reason} onChangeText={setReason} multiline />
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Button label="Cancelar" variant="ghost" compact onPress={() => setShowReject(false)} />
            <Button
              icon="x"
              label="Rechazar solicitud"
              variant="danger"
              compact
              loading={actions.reject.isPending}
              onPress={() => run(() => actions.reject.mutateAsync(reason))}
            />
          </View>
        </View>
      ) : (
        <Button icon="x" label="Rechazar" variant="ghost" onPress={() => setShowReject(true)} />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: space.md, flexWrap: 'wrap' },
  columns: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  main: { flex: 2, minWidth: 0 },
  side: { flex: 1, minWidth: 0 },
  amount: { fontSize: 30, fontWeight: '800', color: colors.ink, fontVariant: ['tabular-nums'] },
  supplier: { fontSize: 17, fontWeight: '600', color: colors.ink, marginTop: 2 },
  docs: { flexDirection: 'row', gap: space.sm, flexWrap: 'wrap', alignItems: 'center' },
  event: { flexDirection: 'row', gap: space.md, paddingVertical: space.sm },
  eventDot: { width: 10, height: 10, borderRadius: 5, marginTop: 5 },
  eventTitle: { fontWeight: '600', color: colors.ink },
  eventMeta: { color: colors.subtle, fontSize: 12 },
  eventComment: { color: colors.muted, fontSize: 13, marginTop: 2 },
  requesterCard: { backgroundColor: '#F3F6FA', borderColor: '#D9E2EE' },
  requesterName: { fontSize: 18, fontWeight: '700', color: colors.ink },
  requesterMeta: { color: colors.muted, fontSize: 13, marginTop: 2 },
  linkSmall: { color: colors.primary, fontSize: 12, fontWeight: '600' },
});
