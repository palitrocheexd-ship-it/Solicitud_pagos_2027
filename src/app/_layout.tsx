import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import '@/lib/webStyles';
import { Loading } from '@/components/ui';
import { AuthProvider, useAuth } from '@/features/auth/AuthProvider';
import { colors } from '@/theme';

// Expo Router exige que el layout raíz siempre monte un navegador: la carga se muestra encima, no en su lugar.
function RootNavigator() {
  const { session, initializing, sessionReady } = useAuth();
  // Mientras se lee la sesión guardada no se redirige a ningún lado: así, al recargar /usuarios
  // (o cualquier ruta) se conserva la URL en lugar de pasar por /login y volver al inicio.
  const allowApp = !sessionReady || !!session;
  const allowLogin = sessionReady && !session;
  return (
    <View style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={allowApp}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
        <Stack.Protected guard={allowLogin}>
          <Stack.Screen name="login" />
          <Stack.Screen name="instalacion" />
        </Stack.Protected>
      </Stack>
      {initializing ? (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg, justifyContent: 'center' }]}>
          <Loading />
        </View>
      ) : null}
    </View>
  );
}

export default function RootLayout() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: true } },
      }),
  );
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <StatusBar style="dark" />
          <RootNavigator />
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

export { AppErrorBoundary as ErrorBoundary } from '@/components/AppErrorBoundary';
