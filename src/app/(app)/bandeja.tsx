import { Redirect } from 'expo-router';
import { useState } from 'react';
import { RequestList } from '@/components/RequestList';
import { Screen, Title } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import type { RequestStatus } from '@/features/requests/api';

export default function FinanceInboxScreen() {
  const { isFinance } = useAuth();
  const [status, setStatus] = useState<RequestStatus | 'todas'>('enviada');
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
