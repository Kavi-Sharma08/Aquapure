import {
  collection,
  doc,
  addDoc,
  getDocs,
  updateDoc,
  writeBatch,
  onSnapshot,
  query,
  where,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore';
import { auth, db } from '../config/firebase';

function getPaymentApiBaseUrl() {
  const configured = process.env.EXPO_PUBLIC_PAYMENT_API_URL;
  return configured && configured.trim()
    ? configured.trim().replace(/\/+$/, '')
    : 'http://localhost:5000';
}

export const notificationService = {
  // Real-time subscription to user notifications
  subscribeToUserNotifications(userId, onData, onError) {
    if (!userId) {
      onData([]);
      return () => {};
    }

    const q = query(collection(db, 'notifications'), where('userId', '==', userId));
    return onSnapshot(
      q,
      snap => {
        const results = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        results.sort((a, b) => {
          const aTime = a.createdAt?.toMillis?.() || 0;
          const bTime = b.createdAt?.toMillis?.() || 0;
          return bTime - aTime;
        });
        onData(results);
      },
      err => {
        console.error('Error subscribing to notifications:', err);
        onError?.(err);
      }
    );
  },

  // One-shot fetch (kept for compatibility)
  async getUserNotifications(userId) {
    if (!userId) return [];
    try {
      const notifRef = collection(db, 'notifications');
      let q;
      try {
        q = query(notifRef, where('userId', '==', userId), orderBy('createdAt', 'desc'));
        const snap = await getDocs(q);
        return snap.docs.map(d => ({ id: d.id, ...d.data() }));
      } catch (err) {
        q = query(notifRef, where('userId', '==', userId));
        const snap = await getDocs(q);
        const results = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        results.sort((a, b) => {
          const aTime = a.createdAt?.toMillis?.() || 0;
          const bTime = b.createdAt?.toMillis?.() || 0;
          return bTime - aTime;
        });
        return results;
      }
    } catch (e) {
      console.error('Error fetching notifications:', e);
      return [];
    }
  },

  // Mark single notification as read
  async markAsRead(notificationId) {
    if (!notificationId) return;
    try {
      const docRef = doc(db, 'notifications', notificationId);
      await updateDoc(docRef, { isRead: true });
    } catch (e) {
      console.error('Error marking notification as read:', e);
    }
  },

  // Mark all unread notifications as read in a batch
  async markAllAsRead(notifications = []) {
    const unread = notifications.filter(n => !n.isRead && n.id);
    if (unread.length === 0) return;

    const batch = writeBatch(db);
    unread.forEach(item => {
      batch.update(doc(db, 'notifications', item.id), { isRead: true });
    });
    await batch.commit();
  },

  // Create in-app notification
  async createNotification({ userId, title, message, type = 'general', link = null }) {
    if (!userId) return;
    try {
      const docRef = await addDoc(collection(db, 'notifications'), {
        userId,
        title,
        message,
        type,
        link,
        isRead: false,
        createdAt: serverTimestamp(),
      });
      return docRef.id;
    } catch (e) {
      console.error('Error creating notification:', e);
    }
  },

  // Trigger backend Push/Email/SMS dispatch safely (non-blocking)
  async triggerServerNotification({ eventType, orderId, serviceId }) {
    try {
      const currentUser = auth.currentUser;
      if (!currentUser) return null;
      const idToken = await currentUser.getIdToken();

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);
      try {
        const res = await fetch(`${getPaymentApiBaseUrl()}/api/notifications/dispatch`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ eventType, orderId, serviceId }),
          signal: controller.signal,
        });
        if (!res.ok) return null;
        return await res.json();
      } finally {
        clearTimeout(timeoutId);
      }
    } catch (_) {
      // Never break checkout, booking, or registration if notification backend is offline
      return null;
    }
  },
};
