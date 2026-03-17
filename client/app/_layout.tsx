import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { LogBox } from 'react-native';
import Toast from 'react-native-toast-message';
import { ColorSchemeProvider } from '@/hooks/useColorScheme';
import { LicenseProvider } from '@/contexts/LicenseContext';

LogBox.ignoreLogs([
  "TurboModuleRegistry.getEnforcing(...): 'RNMapsAirModule' could not be found",
]);

export default function RootLayout() {
  return (
    <ColorSchemeProvider>
      <LicenseProvider>
        <GestureHandlerRootView style={{ flex: 1 }}>
          <StatusBar style="light" />
          <Stack screenOptions={{
            animation: 'slide_from_right',
            gestureEnabled: true,
            gestureDirection: 'horizontal',
            headerShown: false,
            contentStyle: { backgroundColor: '#0A0A0F' },
          }}>
            <Stack.Screen name="index" options={{ title: "" }} />
            <Stack.Screen name="game" options={{ title: "麻将分析" }} />
            <Stack.Screen name="admin-login" options={{ title: "管理员登录" }} />
            <Stack.Screen name="admin" options={{ title: "管理面板" }} />
          </Stack>
          <Toast />
        </GestureHandlerRootView>
      </LicenseProvider>
    </ColorSchemeProvider>
  );
}
