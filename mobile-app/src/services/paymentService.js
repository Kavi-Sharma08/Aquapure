import AsyncStorage from '@react-native-async-storage/async-storage';
import { auth } from '../config/firebase';

const PENDING_ORDER_KEY = '@aquapure_pending_rzp_order';

function getBaseUrl() {
  const configured = process.env.EXPO_PUBLIC_PAYMENT_API_URL;
  if (configured && configured.trim()) {
    return configured.trim().replace(/\/+$/, '');
  }
  return 'http://localhost:5000';
}

async function getAuthHeaders() {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('You must be signed in to complete payment.');
  }
  const idToken = await currentUser.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${idToken}`,
  };
}

async function requestJson(path, options = {}) {
  const baseUrl = getBaseUrl();
  const url = `${baseUrl}${path}`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);

  let response;
  try {
    response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } catch (networkErr) {
    if (networkErr?.name === 'AbortError') {
      throw new Error(
        `Payment server (${baseUrl}) timed out. Check that payment-backend is running and reachable from your phone on the same Wi-Fi.`
      );
    }
    throw new Error(
      `Unable to reach payment server (${baseUrl}). Make sure payment-backend is running and your phone is on the same Wi-Fi.`
    );
  } finally {
    clearTimeout(timeoutId);
  }

  let data = null;
  try {
    data = await response.json();
  } catch (_) {
    data = null;
  }

  if (!response.ok) {
    const err = new Error(data?.error || `Payment request failed (${response.status})`);
    err.status = response.status;
    err.data = data;
    throw err;
  }

  return data;
}

export const paymentService = {
  async createRazorpayOrder({
    items,
    deliveryAddress,
    customerName,
    customerPhone,
    customerEmail,
    notes = '',
  }) {
    const headers = await getAuthHeaders();
    const payload = {
      items: items.map(it => ({
        productId: it.productId || it.id,
        quantity: it.quantity || 1,
      })),
      deliveryAddress,
      customerName,
      customerPhone,
      customerEmail,
      notes,
    };

    const result = await requestJson('/api/payments/create-order', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });

    if (result?.razorpayOrderId) {
      await AsyncStorage.setItem(PENDING_ORDER_KEY, result.razorpayOrderId);
    }

    return result;
  },

  async verifyRazorpayPayment({
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
  }) {
    const headers = await getAuthHeaders();
    const result = await requestJson('/api/payments/verify', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
      }),
    });

    await AsyncStorage.removeItem(PENDING_ORDER_KEY);
    return result;
  },

  async markPaymentFailed({ razorpay_order_id, status = 'failed', reason = '' }) {
    if (!razorpay_order_id) return null;
    try {
      const headers = await getAuthHeaders();
      const result = await requestJson('/api/payments/mark-failed', {
        method: 'POST',
        headers,
        body: JSON.stringify({ razorpay_order_id, status, reason }),
      });
      await AsyncStorage.removeItem(PENDING_ORDER_KEY);
      return result;
    } catch (err) {
      console.warn('Could not mark payment failed on backend:', err.message);
      return null;
    }
  },

  async getPaymentStatus(razorpayOrderId) {
    const headers = await getAuthHeaders();
    return await requestJson(`/api/payments/status/${encodeURIComponent(razorpayOrderId)}`, {
      method: 'GET',
      headers,
    });
  },

  async getPendingOrderId() {
    try {
      return await AsyncStorage.getItem(PENDING_ORDER_KEY);
    } catch (_) {
      return null;
    }
  },

  async clearPendingOrderId() {
    try {
      await AsyncStorage.removeItem(PENDING_ORDER_KEY);
    } catch (_) {}
  },
};
