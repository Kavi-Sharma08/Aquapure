import {
  collection,
  doc,
  addDoc,
  getDocs,
  updateDoc,
  query,
  where,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../config/firebase';

export const notificationService = {
  // Get all notifications for user
  async getUserNotifications(userId) {
    if (!userId) return [];
    try {
      const notifRef = collection(db, 'notifications');
      let q;
      try {
        q = query(notifRef, where('userId', '==', userId), orderBy('createdAt', 'desc'));
        const snap = await getDocs(q);
        return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      } catch (err) {
        q = query(notifRef, where('userId', '==', userId));
        const snap = await getDocs(q);
        const results = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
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

  // Mark notification as read
  async markAsRead(notificationId) {
    if (!notificationId) return;
    try {
      const docRef = doc(db, 'notifications', notificationId);
      await updateDoc(docRef, { isRead: true });
    } catch (e) {
      console.error('Error marking notification as read:', e);
    }
  },

  // Create notification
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
};
