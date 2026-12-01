const express = require('express');
const { adminDb, FieldValue } = require('../config/firebaseAdmin');
const { requireAuth } = require('../middleware/authMiddleware');
const { dispatchNotification } = require('../services/notificationDispatcher');

const router = express.Router();

/**
 * POST /api/notifications/register-token
 * Registers or refreshes an Android/iOS FCM device token on users/{uid}.fcmTokens
 */
router.post('/register-token', requireAuth, async (req, res) => {
  try {
    const { uid } = req.user;
    const { token } = req.body || {};

    if (!token || typeof token !== 'string' || !token.trim()) {
      return res.status(400).json({ error: 'A valid FCM device token is required' });
    }

    const cleanToken = token.trim();
    await adminDb.collection('users').doc(uid).set(
      {
        fcmTokens: FieldValue.arrayUnion(cleanToken),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    return res.status(200).json({ registered: true });
  } catch (err) {
    console.error('Register FCM token error:', err);
    return res.status(500).json({ error: 'Failed to register device token' });
  }
});

/**
 * POST /api/notifications/unregister-token
 * Removes an FCM device token on sign-out.
 */
router.post('/unregister-token', requireAuth, async (req, res) => {
  try {
    const { uid } = req.user;
    const { token } = req.body || {};

    if (token && typeof token === 'string' && token.trim()) {
      await adminDb.collection('users').doc(uid).update({
        fcmTokens: FieldValue.arrayRemove(token.trim()),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    return res.status(200).json({ unregistered: true });
  } catch (err) {
    console.error('Unregister FCM token error:', err);
    return res.status(500).json({ error: 'Failed to unregister device token' });
  }
});

/**
 * POST /api/notifications/dispatch
 * Allows an authenticated mobile user to trigger notifications for their own
 * business events (welcome, COD order confirmation, service booking).
 * Never triggers payment confirmation (handled exclusively by /api/payments/verify).
 */
router.post('/dispatch', requireAuth, async (req, res) => {
  try {
    const { uid, email, profile } = req.user;
    const { eventType, orderId, serviceId } = req.body || {};

    if (!eventType) {
      return res.status(400).json({ error: 'eventType is required' });
    }

    if (eventType === 'welcome') {
      const results = await dispatchNotification({
        eventType: 'welcome',
        eventKey: `welcome_${uid}`,
        userId: uid,
        title: 'Welcome to AquaPure!',
        body: `Hi ${profile?.name || 'there'}, thank you for joining AquaPure. Explore RO purifiers, wholesale deals, and doorstep service.`,
        smsMessage: `Welcome to AquaPure! Your account is ready. Browse purifiers and book RO service anytime in the AquaPure app.`,
        data: { type: 'general', screen: 'home' },
        email,
        phone: profile?.phone,
        name: profile?.businessName || profile?.name,
        channels: ['push', 'email'],
      });
      return res.status(200).json({ dispatched: true, results });
    }

    if (eventType === 'order_confirmation') {
      if (!orderId) return res.status(400).json({ error: 'orderId is required' });
      const orderSnap = await adminDb.collection('orders').doc(orderId).get();
      if (!orderSnap.exists) return res.status(404).json({ error: 'Order not found' });
      const order = orderSnap.data();
      if (order.userId !== uid) return res.status(403).json({ error: 'Forbidden' });

      const orderNo = order.orderNumber || orderId;
      const total = Number(order.totalAmount || 0).toLocaleString('en-IN');
      const results = await dispatchNotification({
        eventType: 'order_confirmation',
        eventKey: `order_placed_${orderId}`,
        userId: uid,
        title: `Order #${orderNo} Placed!`,
        body: `Your ${order.paymentMethod || 'COD'} order for ₹${total} has been received and confirmed.`,
        smsMessage: `AquaPure: Order #${orderNo} for Rs.${total} (${order.paymentMethod || 'COD'}) is confirmed. Thank you for shopping with us!`,
        data: { type: 'order', orderId, orderNumber: orderNo },
        email: order.customerEmail || email,
        phone: order.customerPhone || profile?.phone,
        name: order.customerName || profile?.name,
        templateParams: {
          order_number: orderNo,
          total_amount: `₹${total}`,
          payment_method: order.paymentMethod || 'COD',
          order_status: order.orderStatus || 'confirmed',
        },
        // In-app notification for COD is already written by orderService; dispatch push/email/sms
        channels: ['push', 'email', 'sms'],
      });
      return res.status(200).json({ dispatched: true, results });
    }

    if (eventType === 'service_booking') {
      if (!serviceId) return res.status(400).json({ error: 'serviceId is required' });
      const serviceSnap = await adminDb.collection('services').doc(serviceId).get();
      if (!serviceSnap.exists) return res.status(404).json({ error: 'Service request not found' });
      const sr = serviceSnap.data();
      if (sr.userId !== uid) return res.status(403).json({ error: 'Forbidden' });

      const srNo = sr.serviceRequestNumber || serviceId;
      const results = await dispatchNotification({
        eventType: 'service_booking',
        eventKey: `service_booked_${serviceId}`,
        userId: uid,
        title: `Service #${srNo} Scheduled`,
        body: `Your ${sr.serviceType} request for ${sr.preferredDate} (${sr.preferredTime || ''}) has been booked.`,
        smsMessage: `AquaPure Service: Booking #${srNo} (${sr.serviceType}) scheduled for ${sr.preferredDate}. Our technician will contact you.`,
        data: { type: 'service', serviceId, serviceRequestNumber: srNo },
        email,
        phone: sr.phone || profile?.phone,
        name: sr.customerName || profile?.name,
        templateParams: {
          service_number: srNo,
          service_type: sr.serviceType,
          preferred_date: sr.preferredDate,
        },
        channels: ['push', 'email', 'sms'],
      });
      return res.status(200).json({ dispatched: true, results });
    }

    return res.status(400).json({ error: `Unsupported client eventType: ${eventType}` });
  } catch (err) {
    console.error('Notification dispatch error:', err);
    return res.status(500).json({ error: 'Failed to dispatch notification' });
  }
});

/**
 * POST /api/notifications/admin-dispatch
 * Admin-only endpoint for order status updates, dealer approval/rejection,
 * service desk updates, and admin broadcasts across Push, Email, and SMS.
 */
router.post('/admin-dispatch', requireAuth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Forbidden: admin access required' });
    }

    const {
      eventType,
      eventKey,
      targetUserId,
      title,
      body,
      smsMessage,
      data = {},
      templateParams = {},
      channels = ['push', 'email', 'sms'],
    } = req.body || {};

    if (!eventType || !targetUserId || !title || !body) {
      return res.status(400).json({
        error: 'eventType, targetUserId, title, and body are required',
      });
    }

    const results = await dispatchNotification({
      eventType,
      eventKey: eventKey || `admin_${eventType}_${targetUserId}_${Date.now()}`,
      userId: targetUserId,
      title,
      body,
      smsMessage,
      data,
      templateParams,
      channels,
    });

    return res.status(200).json({ dispatched: true, results });
  } catch (err) {
    console.error('Admin notification dispatch error:', err);
    return res.status(500).json({ error: 'Failed to dispatch admin notification' });
  }
});

module.exports = router;
