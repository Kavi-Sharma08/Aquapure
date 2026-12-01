import {
  collection,
  addDoc,
  getDocs,
  query,
  where,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { notificationService } from './notificationService';

export const serviceBookingService = {
  // Service types offered by AquaPure
  SERVICE_TYPES: [
    { id: 'installation', label: 'New Purifier Installation', price: 499 },
    { id: 'filter_replacement', label: 'Filter / Membrane Replacement', price: 299 },
    { id: 'regular_maintenance', label: 'Periodic Maintenance & Sanitization', price: 349 },
    { id: 'repair', label: 'Leakage & Motor Repair', price: 399 },
    { id: 'water_testing', label: 'Water Quality & TDS Testing', price: 149 },
    { id: 'uninstallation', label: 'Uninstallation / Relocation', price: 399 },
  ],

  // Create a new service request
  async createServiceRequest({
    userId,
    customerName,
    phone,
    address,
    serviceType,
    preferredDate,
    preferredTime,
    problemDescription,
    waterPurifierBrand = 'AquaPure',
  }) {
    if (!userId) throw new Error('User ID is required to book a service');
    if (!customerName || !phone || !address || !serviceType || !preferredDate) {
      throw new Error('Please fill in all mandatory service booking fields');
    }

    const serviceData = {
      serviceRequestNumber: 'SR-' + Math.floor(100000 + Math.random() * 900000),
      userId,
      customerName: customerName.trim(),
      phone: phone.trim(),
      address: typeof address === 'string' ? address.trim() : address.fullAddress || '',
      serviceType,
      waterPurifierBrand,
      preferredDate,
      preferredTime: preferredTime || 'Morning (9 AM - 12 PM)',
      problemDescription: problemDescription ? problemDescription.trim() : '',
      status: 'pending', // pending -> scheduled -> technician_assigned -> completed -> cancelled
      technician: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const docRef = await addDoc(collection(db, 'services'), serviceData);

    // Create notification
    try {
      await addDoc(collection(db, 'notifications'), {
        userId,
        title: 'Service Request Booked 🔧',
        message: `Your service request #${serviceData.serviceRequestNumber} for ${serviceType} on ${preferredDate} is scheduled.`,
        type: 'service',
        serviceId: docRef.id,
        isRead: false,
        createdAt: serverTimestamp(),
      });
    } catch (e) {
      console.warn('Could not post service notification:', e);
    }

    notificationService
      .triggerServerNotification({ eventType: 'service_booking', serviceId: docRef.id })
      .catch(() => {});

    return { id: docRef.id, ...serviceData };
  },

  // Get service requests for a user
  async getUserServices(userId) {
    if (!userId) return [];
    try {
      const servicesRef = collection(db, 'services');
      let q;
      try {
        q = query(servicesRef, where('userId', '==', userId), orderBy('createdAt', 'desc'));
        const snap = await getDocs(q);
        return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      } catch (err) {
        q = query(servicesRef, where('userId', '==', userId));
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
      console.error('Error fetching user services:', e);
      return [];
    }
  },
};
