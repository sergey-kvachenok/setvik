import { Stack } from 'expo-router';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { RuntimeGate } from '@/components/runtime-gate';
import { ThemeStatusBar } from '@/components/theme-status-bar';
import { ToastHost } from '@/components/toast-host';
import { TapHintHost } from '@/components/ui';
import { ForgottenQuestion, TimerSignals, TimerZero } from '@/features/workout';
import { ThemeProvider } from '@/lib/theme/theme-provider';

export { AppErrorBoundary as ErrorBoundary } from '@/components/app-error-boundary';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ThemeStatusBar />
        <RuntimeGate>
          <GestureHandlerRootView style={styles.screens}>
            <TapHintHost>
              {/* The screens change at once, as in the prototype. */}
              <Stack screenOptions={{ headerShown: false, animation: 'none' }}>
                <Stack.Screen name="(tabs)" />
              </Stack>
              <ToastHost />
              <TimerSignals />
              <TimerZero />
              <ForgottenQuestion />
            </TapHintHost>
          </GestureHandlerRootView>
        </RuntimeGate>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({ screens: { flex: 1 } });
