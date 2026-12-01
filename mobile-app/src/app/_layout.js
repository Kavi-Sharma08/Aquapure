import React, { useEffect, useRef } from 'react';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { CartProvider } from '../context/CartContext';
import { pushNotificationService } from '../services/pushNotificationService';

function NotificationBridge() {
  const router = useRouter();
  const { user, role } = useAuth();
  const roleRef = useRef(role);
  roleRef.current = role;

  useEffect(() => {
    const cleanupListeners = pushNotificationService.setupNotificationListeners({
      router,
      getRole: () => roleRef.current,
    });
    return cleanupListeners;
  }, [router]);

  useEffect(() => {
    if (!user?.uid) return;
    pushNotificationService.registerForPushNotifications(user.uid);
    const unsubRefresh = pushNotificationService.subscribeTokenRefresh(user.uid);
    return () => unsubRefresh();
  }, [user?.uid]);

  return null;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <CartProvider>
          <NotificationBridge />
          <StatusBar style="dark" backgroundColor="#FFFFFF" />
          <Stack
            screenOptions={{
              headerShown: false,
              animation: 'slide_from_right',
              contentStyle: { backgroundColor: '#F8FAFC' },
            }}
          >
            <Stack.Screen name="index" />
            <Stack.Screen name="(auth)" />
            <Stack.Screen name="(customer)" />
            <Stack.Screen name="(dealer)" />
            <Stack.Screen name="product/[id]" />
            <Stack.Screen name="checkout" />
            <Stack.Screen name="services/index" />
            <Stack.Screen name="notifications/index" />
            <Stack.Screen name="dealer-pending" />
          </Stack>
        </CartProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
