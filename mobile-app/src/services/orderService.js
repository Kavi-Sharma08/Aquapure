import {
  collection,
  doc,
  addDoc,
  getDocs,
  getDoc,
  query,
  where,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../config/firebase';

export const orderService = {
  // Create an order (works for both Customer and Approved Dealer)
  async createOrder({
    userId,
    userRole = 'customer',
    customerName,
    customerEmail,
    customerPhone,
    items = [],
    deliveryAddress,
    paymentMethod = 'COD',
    paymentDetails = {},
    notes = '',
  }) {
    if (!userId) throw new Error('User ID is required to place an order');
    if (!items.length) throw new Error('Order items cannot be empty');

    // Calculate subtotal based on user role
    // For dealer, use wholesalePrice; for customer, use discountPrice || retailPrice
    let subtotal = 0;
    const processedItems = items.map(item => {
      const isDealer = userRole === 'dealer';
      const unitPrice = isDealer
        ? (item.wholesalePrice || item.retailPrice)
        : (item.discountPrice || item.retailPrice);
      const itemTotal = unitPrice * (item.quantity || 1);
      subtotal += itemTotal;

      return {
        productId: item.productId || item.id,
        name: item.name,
        brand: item.brand || 'AquaPure',
        imageUrl: item.imageUrl || '',
        quantity: item.quantity || 1,
        unitPrice,
        retailPrice: item.retailPrice,
        wholesalePrice: item.wholesalePrice || item.retailPrice,
        itemTotal,
      };
    });

    // Delivery charges: Free delivery above ₹999 or for bulk dealer orders
    const deliveryCharges = userRole === 'dealer' ? 0 : (subtotal >= 1000 ? 0 : 99);
    const totalAmount = subtotal + deliveryCharges;

    const orderData = {
      orderNumber: 'AP-' + Math.floor(100000 + Math.random() * 900000),
      userId,
      userRole,
      customerName,
      customerEmail,
      customerPhone,
      items: processedItems,
      subtotal,
      deliveryCharges,
      totalAmount,
      itemCount: items.reduce((acc, it) => acc + (it.quantity || 1), 0),
      paymentMethod, // 'COD' | 'SIMULATED_CARD' | 'SIMULATED_UPI'
      paymentStatus: paymentMethod === 'COD' ? 'pending' : 'paid (simulated/test)',
      orderStatus: 'confirmed', // confirmed -> processing -> shipped -> delivered
      deliveryAddress,
      notes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const docRef = await addDoc(collection(db, 'orders'), orderData);

    // Create a confirmation notification for the user
    try {
      await addDoc(collection(db, 'notifications'), {
        userId,
        title: 'Order Placed Successfully! 🎉',
        message: `Your order #${orderData.orderNumber} for ₹${totalAmount.toLocaleString()} has been placed.`,
        type: 'order',
        orderId: docRef.id,
        isRead: false,
        createdAt: serverTimestamp(),
      });
    } catch (notifErr) {
      console.warn('Could not post order notification:', notifErr);
    }

    return { id: docRef.id, ...orderData };
  },

  // Get all orders for a specific user
  async getUserOrders(userId) {
    if (!userId) return [];
    try {
      const ordersRef = collection(db, 'orders');
      let q;
      try {
        q = query(ordersRef, where('userId', '==', userId), orderBy('createdAt', 'desc'));
        const snap = await getDocs(q);
        return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      } catch (err) {
        // Fallback without index orderBy
        q = query(ordersRef, where('userId', '==', userId));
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
      console.error('Error fetching user orders:', e);
      return [];
    }
  },

  // Get specific order details by ID
  async getOrderById(orderId) {
    if (!orderId) return null;
    const docRef = doc(db, 'orders', orderId);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      return { id: snap.id, ...snap.data() };
    }
    return null;
  },
};
