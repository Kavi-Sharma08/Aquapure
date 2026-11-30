import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  limit as limitTo,
} from 'firebase/firestore';
import { db } from '../config/firebase';

export const dealerService = {
  // Get wholesale catalog products
  async getWholesaleProducts({ category = null, searchQuery = '' } = {}) {
    try {
      const productsRef = collection(db, 'products');
      let constraints = [where('isActive', '==', true)];

      if (category && category !== 'all') {
        constraints.push(where('category', '==', category));
      }

      const q = query(productsRef, ...constraints, limitTo(50));
      const snapshot = await getDocs(q);
      let results = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

      if (searchQuery && searchQuery.trim() !== '') {
        const lower = searchQuery.trim().toLowerCase();
        results = results.filter(
          p =>
            (p.name && p.name.toLowerCase().includes(lower)) ||
            (p.brand && p.brand.toLowerCase().includes(lower)) ||
            (p.description && p.description.toLowerCase().includes(lower))
        );
      }

      return results;
    } catch (error) {
      console.error('Error fetching wholesale products:', error);
      throw error;
    }
  },

  // Get dealer application status for a given user
  async getDealerApplicationStatus(userId) {
    if (!userId) return null;
    const docRef = doc(db, 'dealerApplications', userId);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      return snap.data();
    }
    return null;
  },
};
