import {
  collection,
  doc,
  getDocs,
  getDoc,
  query,
  where,
  orderBy,
  limit as limitTo,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { INITIAL_PRODUCTS } from '../constants/initialProducts';

export const productService = {
  // Get all active products with optional category, search filter, and sorting
  async getProducts({ category = null, searchQuery = '', sortBy = 'rating', sortOrder = 'desc', max = 50 } = {}) {
    let results = [];

    try {
      const productsRef = collection(db, 'products');
      let constraints = [where('isActive', '==', true)];

      if (category && category !== 'all') {
        constraints.push(where('category', '==', category));
      }

      try {
        const q = query(productsRef, ...constraints, limitTo(max));
        const snapshot = await getDocs(q);
        if (!snapshot.empty) {
          results = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
        }
      } catch (firestoreErr) {
        console.warn('Firestore query fell back to initial catalogue:', firestoreErr.message);
      }
    } catch (e) {
      console.warn('Error connecting to Firestore products collection:', e.message);
    }

    // If Firestore has not been populated yet or is in locked rules mode, use INITIAL_PRODUCTS
    if (results.length === 0) {
      results = [...INITIAL_PRODUCTS];
      if (category && category !== 'all') {
        results = results.filter(p => p.category === category);
      }
    }

    // Client-side search filtering
    if (searchQuery && searchQuery.trim() !== '') {
      const lower = searchQuery.trim().toLowerCase();
      results = results.filter(
        p =>
          (p.name && p.name.toLowerCase().includes(lower)) ||
          (p.brand && p.brand.toLowerCase().includes(lower)) ||
          (p.description && p.description.toLowerCase().includes(lower))
      );
    }

    // Sorting
    if (sortBy === 'price_low') {
      results.sort((a, b) => (a.discountPrice || a.retailPrice) - (b.discountPrice || b.retailPrice));
    } else if (sortBy === 'price_high') {
      results.sort((a, b) => (b.discountPrice || b.retailPrice) - (a.discountPrice || a.retailPrice));
    } else if (sortBy === 'rating') {
      results.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    }

    return results.slice(0, max);
  },

  // Fetch single product by ID
  async getProductById(productId) {
    if (!productId) return null;
    try {
      const docRef = doc(db, 'products', productId);
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        return { id: snap.id, ...snap.data() };
      }
    } catch (e) {
      console.warn('Firestore getProductById fallback:', e.message);
    }

    // Fallback from initial catalogue
    const found = INITIAL_PRODUCTS.find(p => p.id === productId);
    return found || null;
  },

  // Featured products for customer home banner / carousel
  async getFeaturedProducts(count = 6) {
    const all = await this.getProducts({ max: 50 });
    return all.filter(p => p.category === 'purifiers').slice(0, count);
  },

  // Best sellers based on ratings
  async getBestSellers(count = 6) {
    const all = await this.getProducts({ max: 50 });
    const sorted = [...all].sort((a, b) => (b.rating || 0) - (a.rating || 0));
    return sorted.slice(0, count);
  },

  // Recently added products
  async getRecentProducts(count = 6) {
    const all = await this.getProducts({ max: 50 });
    return all.slice(0, count);
  },
};
