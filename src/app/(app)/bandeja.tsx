import { Redirect } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { RequestList } from '@/components/RequestList';
import { Button, Loading, Screen, Title } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { exportRequests } from '@/features/reports/export';
import type { RequestStatus } from '@/features/requests/api';
import { notify } from '@/lib/dialog';
import { toUserMessage } from '@/lib/supabase';
import { space } from '@/theme';

export default function FinanceInboxScreen() {
  const { isFinance, profile } = useAuth();
  const [status, setStatus] = useState<RequestStatus | 'todas'>('enviada');
  const [exporting, setExporting] = useState(false);
  // Esperar el perfil antes de decidir: si no, al recargar se redirige antes de conocer el rol.
  if (!profile) return <Loading />;
  if (!isFinance) return <Redirect href="/solicitudes" />;

  const doExport = async () => {
    setExporting(true);
    try {
      const res = await exportRequests({ status });
      if (!res.ok) notify('Exportar', 'La descarga está disponible en la versión web.');
      else if (res.count === 0) notify('Exportar', 'No hay solicitudes con este filtro.');
      else if (res.truncated) notify('Exportar', `Se exportaron las primeras ${res.count} solicitudes. Filtra por estatus para obtener el resto.`);
    } catch (e) {
      notify('No se pudo exportar', toUserMessage(e));
    } finally {
      setExporting(false);
    }
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: space.sm }}>
        <Title icon="inbox" subtitle="Revisa, aprueba o rechaza solicitudes y registra los pagos con su comprobante.">Bandeja de Finanzas</Title>
        <Button icon="download" label="Exportar a Excel" variant="secondary" compact loading={exporting} onPress={doExport} />
      </View>
      <RequestList scope="all" status={status} onStatusChange={setStatus} />
    </Screen>
  );
}
