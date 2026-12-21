import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { RequestList } from '@/components/RequestList';
import { Button, Screen, Title } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import type { RequestStatus } from '@/features/requests/api';
import { space } from '@/theme';

export default function MyRequestsScreen() {
  const { profile } = useAuth();
  const [status, setStatus] = useState<RequestStatus | 'todas'>('todas');
  const goNew = () => router.push('/solicitudes/nueva');

  return (
    <Screen>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: space.md, flexWrap: 'wrap' }}>
        <Title icon="file" subtitle={`Departamento: ${profile?.departments?.name ?? 'sin asignar'}`}>Mis solicitudes</Title>
        <Button icon="plus" label="Nueva solicitud" onPress={goNew} />
      </View>
      <RequestList
        scope="mine"
        userId={profile?.id}
        status={status}
        onStatusChange={setStatus}
        emptyAction={<Button label="Registrar mi primera solicitud" onPress={goNew} />}
      />
    </Screen>
  );
}
