import type { ErrorBoundaryProps } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { Button } from '@/components/ui';
import { colors, space } from '@/theme';

/** Pantalla de error de Expo Router: muestra el mensaje en vez de dejar la página en blanco. */
export function AppErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <ScrollView contentContainerStyle={{ padding: space.xl, maxWidth: 640, alignSelf: 'center', width: '100%' }}>
      <Text style={{ fontSize: 22, fontWeight: '700', color: colors.ink }}>Algo salió mal</Text>
      <Text style={{ color: colors.muted, marginVertical: space.md }}>
        Ocurrió un error inesperado. Puedes reintentar; si continúa, comparte este mensaje con soporte.
      </Text>
      <View style={{ backgroundColor: colors.dangerBg, padding: space.md, borderRadius: 8, marginBottom: space.lg }}>
        <Text selectable style={{ color: colors.danger, fontFamily: 'monospace', fontSize: 12 }}>
          {error.message}
        </Text>
      </View>
      <Button label="Reintentar" onPress={retry} />
    </ScrollView>
  );
}
