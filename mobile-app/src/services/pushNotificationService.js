import { Platform } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { doc, setDoc, updateDoc, arrayUnion, arrayRemove, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../config/firebase';

const FCM_TOKEN_STORAGE_KEY = '@aquapure_fcm_token';

// Display notifications even when the app is in the foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

function getPaymentApiBaseUrl() {
  const configured = process.env.EXPO_PUBLIC_PAYMENT_API_URL;
  return configured && configured.trim()
    ? configured.trim().replace(/\/+$/, '')
    : 'http://localhost:5000';
}

async function persistTokenToBackendOrFirestore(uid, token) {
  await AsyncStorage.setItem(FCM_TOKEN_STORAGE_KEY, token);

  try {
    const currentUser = auth.currentUser;
    if (currentUser) {
      const idToken = await currentUser.getIdToken();
      const res = await fetch(`${getPaymentApiBaseUrl()}/api/notifications/register-token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ token }),
      });
      if (res.ok) return;
    }
  } catch (_) {
    // Fall back to direct Firestore write when backend is unreachable
  }

  try {
    await setDoc(
      doc(db, 'users', uid),
      {
        fcmTokens: arrayUnion(token),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    console.warn('Could not persist FCM token to Firestore:', err.message);
  }
}

export const pushNotificationService = {
  async registerForPushNotifications(uid) {
    if (!uid || Platform.OS === 'web') return null;

    try {
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('default', {
          name: 'AquaPure Updates',
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#1677E8',
          sound: 'default',
        });
      }

      if (!Device.isDevice) {
        return null;
      }

      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;
      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }

      if (finalStatus !== 'granted') {
        return null;
      }

      // Native FCM device token (works in Android Development Build / APK with google-services.json)
      const tokenResponse = await Notifications.getDevicePushTokenAsync();
      const token = tokenResponse?.data;

      if (token && typeof token === 'string') {
        await persistTokenToBackendOrFirestore(uid, token);
        return token;
      }
      return null;
    } catch (err) {
      // Expo Go SDK 53+ does not support remote push tokens; fail silently without breaking app
      console.warn('FCM push registration skipped:', err?.message || err);
      return null;
    }
  },

  subscribeTokenRefresh(uid) {
    if (!uid || Platform.OS === 'web') return () => {};
    try {
      const subscription = Notifications.addPushTokenListener(async tokenObj => {
        const nextToken = tokenObj?.data;
        if (nextToken && typeof nextToken === 'string') {
          await persistTokenToBackendOrFirestore(uid, nextToken);
        }
      });
      return () => subscription.remove();
    } catch (_) {
      return () => {};
    }
  },

  async unregisterCurrentToken(uid) {
    try {
      const token = await AsyncStorage.getItem(FCM_TOKEN_STORAGE_KEY);
      await AsyncStorage.removeItem(FCM_TOKEN_STORAGE_KEY);
      if (!uid || !token) return;

      await updateDoc(doc(db, 'users', uid), {
        fcmTokens: arrayRemove(token),
        updatedAt: serverTimestamp(),
      });
    } catch (_) {}
  },

  navigateFromNotificationData(data, router, role) {
    if (!router || !data) return;
    const type = data.type || '';
    if (type === 'order') {
      router.push(role === 'dealer' ? '/(dealer)/orders' : '/(customer)/orders');
    } else if (type === 'service') {
      router.push('/services');
    } else if (type === 'dealer') {
      router.push(role === 'dealer' ? '/(dealer)' : '/notifications');
    } else {
      router.push('/notifications');
    }
  },

  setupNotificationListeners({ router, getRole }) {
    if (Platform.OS === 'web') return () => {};

    const receivedSub = Notifications.addNotificationReceivedListener(() => {
      // Foreground notification is displayed automatically by setNotificationHandler
    });

    const responseSub = Notifications.addNotificationResponseReceivedListener(response => {
      const data = response?.notification?.request?.content?.data;
      if (data) {
        this.navigateFromNotificationData(data, router, getRole?.());
      }
    });

    // Handle notification tap that launched the app from a closed/killed state
    Notifications.getLastNotificationResponseAsync()
      .then(response => {
        const data = response?.notification?.request?.content?.data;
        if (data) {
          this.navigateFromNotificationData(data, router, getRole?.());
        }
      })
      .catch(() => {});

    return () => {
      receivedSub.remove();
      responseSub.remove();
    };
  },
};
