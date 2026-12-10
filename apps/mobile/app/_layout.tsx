import '@/global.css';

import { NAV_THEME } from '@/lib/theme';
import { SessionProvider } from '@/lib/session';
import { ThemeProvider } from 'expo-router/react-navigation';
import { PortalHost } from '@rn-primitives/portal';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'nativewind';

export { ErrorBoundary } from 'expo-router';

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } });

export default function RootLayout() {
  const { colorScheme } = useColorScheme();
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <ThemeProvider value={NAV_THEME[colorScheme ?? 'light']}>
          <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
          <Stack screenOptions={{ headerBackTitle: 'Назад' }}>
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen name="login" options={{ title: 'Вход', headerLargeTitle: true }} />
            <Stack.Screen name="(patient)" options={{ headerShown: false }} />
            <Stack.Screen name="(doctor)" options={{ headerShown: false }} />
            <Stack.Screen name="book" options={{ title: 'Запись на приём', presentation: 'modal' }} />
            <Stack.Screen name="appointment/[id]" options={{ title: 'Запись' }} />
            <Stack.Screen name="record/[id]" options={{ title: 'Заключение' }} />
            <Stack.Screen name="patient/[id]" options={{ title: 'Пациент' }} />
            <Stack.Screen name="protocol" options={{ title: 'Протокол', presentation: 'modal' }} />
            <Stack.Screen name="clinics" options={{ title: 'Клиника', presentation: 'modal' }} />
            <Stack.Screen name="register" options={{ title: 'Новая карта' }} />
          </Stack>
          <PortalHost />
        </ThemeProvider>
      </SessionProvider>
    </QueryClientProvider>
  );
}
