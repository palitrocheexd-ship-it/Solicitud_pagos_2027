import { useState } from 'react';
import { Text } from 'react-native';
import { ChangePasswordForm } from '@/components/ChangePasswordForm';
import { Card, Row, Screen, SectionLabel, Title } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { IDLE_MINUTES } from '@/features/auth/useIdleLogout';
import { ROLE_LABEL } from '@/features/users/api';
import { formatDateTime } from '@/lib/format';
import { colors, space } from '@/theme';

export default function AccountScreen() {
  const { profile, session } = useAuth();
  const [saved, setSaved] = useState(false);
  if (!profile) return null;

  return (
    <Screen>
      <Title icon="user" subtitle="Datos de tu cuenta y seguridad.">Mi cuenta</Title>
      <Card>
        <SectionLabel icon="user">Perfil</SectionLabel>
        <Row label="Nombre" value={profile.full_name} />
        <Row label="Correo" value={profile.email} />
        <Row label="Rol" value={ROLE_LABEL[profile.role]} />
        <Row label="Departamento" value={profile.departments?.name ?? 'Sin asignar'} />
        <Row label="Último acceso" value={formatDateTime(session?.user.last_sign_in_at)} />
        <Text style={{ color: colors.subtle, fontSize: 12, marginTop: space.md }}>
          Tu rol y departamento sólo los puede cambiar un administrador. Por seguridad, la sesión se cierra tras {IDLE_MINUTES} minutos
          sin actividad.
        </Text>
      </Card>
      <Card style={{ maxWidth: 520 }}>
        <SectionLabel icon="lock">Cambiar contraseña</SectionLabel>
        {saved ? <Text style={{ color: colors.accent, marginBottom: space.md }}>Contraseña actualizada.</Text> : null}
        <ChangePasswordForm email={profile.email} onDone={() => setSaved(true)} />
      </Card>
    </Screen>
  );
}
