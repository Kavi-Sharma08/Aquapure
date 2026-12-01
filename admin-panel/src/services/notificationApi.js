import { auth } from '../config/firebase';

function getNotificationApiBaseUrl() {
  const configured = import.meta.env.VITE_PAYMENT_API_URL;
  return configured && configured.trim() ? configured.trim().replace(/\/+$/, '') : '';
}

/**
 * Triggers server-side Push (FCM), Email (EmailJS), and SMS (TextBee)
 * via the trusted payment-backend `/api/notifications/admin-dispatch` endpoint.
 * Never throws or blocks Firestore admin actions when backend URL is not set.
 */
export async function dispatchAdminNotification({
  eventType,
  eventKey,
  targetUserId,
  title,
  body,
  smsMessage,
  data = {},
  templateParams = {},
  channels = ['push', 'email', 'sms'],
}) {
  const baseUrl = getNotificationApiBaseUrl();
  if (!baseUrl || !targetUserId) return null;

  try {
    const currentUser = auth.currentUser;
    if (!currentUser) return null;
    const idToken = await currentUser.getIdToken();

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(`${baseUrl}/api/notifications/admin-dispatch`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          eventType,
          eventKey,
          targetUserId,
          title,
          body,
          smsMessage,
          data,
          templateParams,
          channels,
        }),
        signal: controller.signal,
      });
      if (!res.ok) return null;
      return await res.json();
    } finally {
      clearTimeout(timeoutId);
    }
  } catch {
    return null;
  }
}
