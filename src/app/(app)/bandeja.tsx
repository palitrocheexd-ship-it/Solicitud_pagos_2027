import { Redirect } from 'expo-router';
import { useState } from 'react';
import { RequestList } from '@/components/RequestList';
import { Loading, Screen, Title } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import type { RequestStatus } from '@/features/requests/api';

export default function FinanceInboxScreen() {
  const { isFinance, profile } = useAuth();
  const [status, setStatus] = useState<RequestStatus | 'todas'>('enviada');
  // Esperar el perfil antes de decidir: si no, al recargar se redirige antes de conocer el rol.
  if (!profile) return <Loading />;
  if (!isFinance) return <Redirect href="/solicitudes" />;

  return (
    <Screen>
      <Title subtitle="Revisa, aprueba o rechaza solicitudes y registra los pagos con su comprobante.">
        Bandeja de Finanzas
      </Title>
      <RequestList scope="all" status={status} onStatusChange={setStatus} />
    </Screen>
  );
}
