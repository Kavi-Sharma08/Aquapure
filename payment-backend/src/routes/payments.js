const express = require('express');
const crypto = require('crypto');
const Razorpay = require('razorpay');
const { adminDb, FieldValue } = require('../config/firebaseAdmin');
const { requireAuth } = require('../middleware/authMiddleware');
const { dispatchNotification } = require('../services/notificationDispatcher');

const router = express.Router();

function getRazorpayClient() {
  const key_id = process.env.RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;

  if (!key_id || !key_secret) {
    throw new Error('RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET must be set on the backend');
  }

  return new Razorpay({ key_id, key_secret });
}

function verifyRazorpaySignature(orderId, paymentId, signature, secret) {
  if (!orderId || !paymentId || !signature || !secret) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(String(signature), 'utf8');

  if (expectedBuf.length !== receivedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

/**
 * POST /api/payments/create-order
 * Calculates trusted prices from Firestore, validates stock/MOQ/RBAC,
 * creates a Razorpay Order in integer paise, and logs a paymentAttempt.
 */
router.post('/create-order', requireAuth, async (req, res) => {
  try {
    const { uid, role, approvalStatus, email } = req.user;
    const {
      items = [],
      deliveryAddress,
      customerName,
      customerPhone,
      customerEmail,
      notes = '',
    } = req.body || {};

    // 1. RBAC: Block unapproved or rejected dealers
    if (role === 'dealer' && approvalStatus !== 'approved') {
      return res.status(403).json({
        error:
          approvalStatus === 'rejected'
            ? 'Your dealer application was rejected. Wholesale checkout is disabled.'
            : 'Your dealer account is pending admin approval. Wholesale checkout is disabled.',
      });
    }

    if (role !== 'customer' && role !== 'dealer') {
      return res.status(403).json({ error: 'Unsupported account role for checkout' });
    }

    // 2. Validate input payload
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Cart items cannot be empty' });
    }

    const addressText =
      typeof deliveryAddress === 'string'
        ? deliveryAddress.trim()
        : (deliveryAddress?.fullAddress || '').trim();

    if (!customerName?.trim() || !customerPhone?.trim() || !addressText) {
      return res.status(400).json({
        error: 'Recipient name, phone number, and delivery address are required',
      });
    }

    // 3. Fetch trusted product documents from Firestore and validate stock, MOQ, and pricing
    const isDealer = role === 'dealer' && approvalStatus === 'approved';
    let subtotal = 0;
    const verifiedItems = [];

    for (const rawItem of items) {
      const productId = rawItem?.productId || rawItem?.id;
      const quantity = Number(rawItem?.quantity);

      if (!productId || !Number.isInteger(quantity) || quantity <= 0) {
        return res.status(400).json({ error: 'Each cart item must have a valid productId and positive integer quantity' });
      }

      const productSnap = await adminDb.collection('products').doc(productId).get();
      if (!productSnap.exists) {
        return res.status(404).json({ error: `Product not found: ${productId}` });
      }

      const product = productSnap.data();
      if (product.isActive === false) {
        return res.status(400).json({ error: `${product.name} is currently unavailable` });
      }

      const availableStock = Number(product.stock ?? 0);
      if (availableStock < quantity) {
        return res.status(400).json({
          error: `Insufficient stock for ${product.name}. Available: ${availableStock}`,
        });
      }

      const minOrderQty = Number(product.minOrderQuantity || 1);
      if (isDealer && quantity < minOrderQty) {
        return res.status(400).json({
          error: `Minimum wholesale order quantity for ${product.name} is ${minOrderQty} units`,
        });
      }

      // Trusted server-side price selection
      const unitPrice = isDealer
        ? Number(product.wholesalePrice ?? product.retailPrice)
        : Number(product.discountPrice ?? product.retailPrice);

      const itemSubtotal = unitPrice * quantity;
      subtotal += itemSubtotal;

      verifiedItems.push({
        productId,
        productName: product.name,
        name: product.name,
        brand: product.brand || 'AquaPure',
        imageUrl: product.imageUrl || '',
        quantity,
        unitPrice,
        retailPrice: Number(product.retailPrice),
        wholesalePrice: Number(product.wholesalePrice ?? product.retailPrice),
        subtotal: itemSubtotal,
        itemTotal: itemSubtotal,
      });
    }

    // 4. Calculate delivery charges and total on the backend
    const deliveryCharge = isDealer ? 0 : (subtotal >= 1000 ? 0 : 99);
    const totalAmount = subtotal + deliveryCharge;
    const amountPaise = Math.round(totalAmount * 100);

    if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
      return res.status(400).json({ error: 'Calculated order amount must be greater than zero' });
    }

    // 5. Create Razorpay Order via official Orders API
    const razorpay = getRazorpayClient();
    const receipt = `ap_${uid.slice(0, 8)}_${Date.now()}`;

    const razorpayOrder = await razorpay.orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt,
      notes: {
        userId: uid,
        userRole: role,
      },
    });

    // 6. Store payment attempt in Firestore (order is NOT created/paid yet)
    const normalizedAddress =
      typeof deliveryAddress === 'object' && deliveryAddress !== null
        ? { ...deliveryAddress, fullAddress: addressText }
        : { fullAddress: addressText };

    await adminDb.collection('paymentAttempts').doc(razorpayOrder.id).set({
      razorpayOrderId: razorpayOrder.id,
      receipt,
      userId: uid,
      userRole: role,
      customerName: customerName.trim(),
      customerEmail: (customerEmail || email || '').trim(),
      customerPhone: customerPhone.trim(),
      deliveryAddress: normalizedAddress,
      notes: notes || (isDealer ? `Wholesale Order (${req.user.profile?.businessName || 'Dealer'})` : ''),
      items: verifiedItems,
      subtotal,
      deliveryCharge,
      deliveryCharges: deliveryCharge,
      totalAmount,
      amountPaise,
      currency: 'INR',
      status: 'created',
      razorpayPaymentId: null,
      orderId: null,
      orderNumber: null,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    return res.status(200).json({
      keyId: process.env.RAZORPAY_KEY_ID,
      razorpayOrderId: razorpayOrder.id,
      amount: amountPaise,
      currency: 'INR',
      subtotal,
      deliveryCharge,
      totalAmount,
      userRole: role,
      merchantName: 'AquaPure',
      description: isDealer
        ? `AquaPure Wholesale Order (${verifiedItems.length} items)`
        : `AquaPure Order (${verifiedItems.length} items)`,
    });
  } catch (err) {
    console.error('Create Razorpay order error:', err);
    return res.status(500).json({
      error: err.error?.description || err.message || 'Failed to create Razorpay payment order',
    });
  }
});

/**
 * POST /api/payments/verify
 * Verifies Razorpay signature with server secret, runs atomic Firestore transaction
 * to prevent duplicate orders, deducts stock, creates order, and clears cart.
 */
router.post('/verify', requireAuth, async (req, res) => {
  try {
    const { uid } = req.user;
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({
        error: 'razorpay_order_id, razorpay_payment_id, and razorpay_signature are required',
      });
    }

    const attemptRef = adminDb.collection('paymentAttempts').doc(razorpay_order_id);
    const attemptSnap = await attemptRef.get();

    if (!attemptSnap.exists) {
      return res.status(404).json({ error: 'Payment attempt not found for this order' });
    }

    const initialAttempt = attemptSnap.data();

    // Ownership check
    if (initialAttempt.userId !== uid) {
      return res.status(403).json({ error: 'Forbidden: payment order does not belong to this user' });
    }

    // Idempotency check if already paid
    if (initialAttempt.status === 'paid' && initialAttempt.orderId) {
      const existingOrderSnap = await adminDb.collection('orders').doc(initialAttempt.orderId).get();
      return res.status(200).json({
        verified: true,
        duplicate: true,
        order: existingOrderSnap.exists ? { id: existingOrderSnap.id, ...existingOrderSnap.data() } : null,
      });
    }

    // Official HMAC-SHA256 signature verification
    const isValid = verifyRazorpaySignature(
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      process.env.RAZORPAY_KEY_SECRET
    );

    if (!isValid) {
      await attemptRef.update({
        status: 'failed',
        failureReason: 'Invalid Razorpay signature',
        lastFailedPaymentId: razorpay_payment_id,
        updatedAt: FieldValue.serverTimestamp(),
      });
      return res.status(400).json({ error: 'Invalid payment signature. Verification failed.' });
    }

    // Atomic transaction: re-check attempt status, validate & decrement stock, create order
    const txResult = await adminDb.runTransaction(async tx => {
      const freshAttemptSnap = await tx.get(attemptRef);
      const attempt = freshAttemptSnap.data();

      if (attempt.status === 'paid' && attempt.orderId) {
        const existingOrderSnap = await tx.get(adminDb.collection('orders').doc(attempt.orderId));
        return {
          duplicate: true,
          order: existingOrderSnap.exists ? { id: existingOrderSnap.id, ...existingOrderSnap.data() } : null,
        };
      }

      // Read all product docs before any writes
      const productReads = [];
      for (const item of attempt.items) {
        const productRef = adminDb.collection('products').doc(item.productId);
        const productSnap = await tx.get(productRef);
        productReads.push({ item, productRef, productSnap });
      }

      // Validate stock and decrement
      for (const { item, productRef, productSnap } of productReads) {
        if (!productSnap.exists) {
          throw new Error(`Product ${item.productName} no longer exists`);
        }
        const currentStock = Number(productSnap.data().stock ?? 0);
        if (currentStock < item.quantity) {
          throw new Error(`Insufficient stock for ${item.productName}`);
        }
        tx.update(productRef, {
          stock: currentStock - item.quantity,
          updatedAt: FieldValue.serverTimestamp(),
        });
      }

      const orderRef = adminDb.collection('orders').doc();
      const orderNumber = 'AP-' + Math.floor(100000 + Math.random() * 900000);
      const itemCount = attempt.items.reduce((sum, it) => sum + (it.quantity || 1), 0);

      const orderPayload = {
        orderNumber,
        userId: attempt.userId,
        userRole: attempt.userRole,
        customerName: attempt.customerName,
        customerEmail: attempt.customerEmail,
        customerPhone: attempt.customerPhone,
        items: attempt.items,
        subtotal: attempt.subtotal,
        deliveryCharge: attempt.deliveryCharge,
        deliveryCharges: attempt.deliveryCharge,
        totalAmount: attempt.totalAmount,
        itemCount,
        paymentMethod: 'razorpay',
        paymentStatus: 'paid',
        orderStatus: 'confirmed',
        razorpayOrderId: razorpay_order_id,
        razorpayPaymentId: razorpay_payment_id,
        razorpaySignatureVerified: true,
        deliveryAddress: attempt.deliveryAddress,
        notes: attempt.notes || '',
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      };

      tx.set(orderRef, orderPayload);

      tx.update(attemptRef, {
        status: 'paid',
        razorpayPaymentId: razorpay_payment_id,
        orderId: orderRef.id,
        orderNumber,
        verifiedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });

      const cartRef = adminDb.collection('carts').doc(attempt.userId);
      tx.set(
        cartRef,
        {
          uid: attempt.userId,
          items: [],
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );

      const notifRef = adminDb.collection('notifications').doc();
      tx.set(notifRef, {
        userId: attempt.userId,
        title: 'Payment Verified & Order Confirmed!',
        message: `Your order #${orderNumber} for ₹${attempt.totalAmount.toLocaleString('en-IN')} has been confirmed.`,
        type: 'order',
        orderId: orderRef.id,
        isRead: false,
        createdAt: FieldValue.serverTimestamp(),
      });

      return {
        duplicate: false,
        order: {
          id: orderRef.id,
          ...orderPayload,
          createdAt: new Date().toISOString(),
        },
      };
    });

    // Dispatch Push, Email, and SMS notifications only after signature verification & order creation
    if (!txResult.duplicate && txResult.order) {
      const order = txResult.order;
      const totalFormatted = Number(order.totalAmount || 0).toLocaleString('en-IN');
      dispatchNotification({
        eventType: 'payment_confirmation',
        eventKey: `payment_verified_${razorpay_order_id}`,
        userId: order.userId,
        title: 'Payment Verified & Order Confirmed!',
        body: `Payment of ₹${totalFormatted} received (ID: ${razorpay_payment_id}). Your order #${order.orderNumber} is confirmed.`,
        smsMessage: `AquaPure: Payment Rs.${totalFormatted} verified! Order #${order.orderNumber} is confirmed. Payment ID: ${razorpay_payment_id}`,
        data: {
          type: 'order',
          orderId: order.id,
          orderNumber: order.orderNumber,
        },
        email: order.customerEmail,
        phone: order.customerPhone,
        name: order.customerName,
        templateParams: {
          order_number: order.orderNumber,
          total_amount: `₹${totalFormatted}`,
          payment_id: razorpay_payment_id,
          payment_method: 'Razorpay',
          order_status: 'confirmed',
        },
        // In-app notification was already written atomically in the Firestore transaction
        channels: ['push', 'email', 'sms'],
      }).catch(err => console.warn('Post-payment notification error:', err.message));
    }

    return res.status(200).json({
      verified: true,
      duplicate: txResult.duplicate,
      order: txResult.order,
    });
  } catch (err) {
    console.error('Verify Razorpay payment error:', err);
    const status = err.message?.startsWith('Insufficient stock') ? 409 : 500;
    return res.status(status).json({
      error: err.message || 'Payment verification failed',
    });
  }
});

/**
 * POST /api/payments/mark-failed
 * Records cancelled, failed, or abandoned payment attempts without creating an order.
 */
router.post('/mark-failed', requireAuth, async (req, res) => {
  try {
    const { uid } = req.user;
    const { razorpay_order_id, status = 'failed', reason = '' } = req.body || {};

    if (!razorpay_order_id) {
      return res.status(400).json({ error: 'razorpay_order_id is required' });
    }

    const attemptRef = adminDb.collection('paymentAttempts').doc(razorpay_order_id);
    const snap = await attemptRef.get();

    if (!snap.exists) {
      return res.status(404).json({ error: 'Payment attempt not found' });
    }

    const attempt = snap.data();
    if (attempt.userId !== uid) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    // Never overwrite an already verified paid attempt
    if (attempt.status === 'paid') {
      return res.status(200).json({ status: 'paid', orderId: attempt.orderId });
    }

    const safeStatus = status === 'cancelled' ? 'cancelled' : 'failed';
    await attemptRef.update({
      status: safeStatus,
      failureReason: String(reason || safeStatus),
      updatedAt: FieldValue.serverTimestamp(),
    });

    return res.status(200).json({ status: safeStatus });
  } catch (err) {
    console.error('Mark failed payment error:', err);
    return res.status(500).json({ error: 'Could not update payment status' });
  }
});

/**
 * GET /api/payments/status/:razorpayOrderId
 * Allows mobile app to recover order/payment status after network interruption.
 */
router.get('/status/:razorpayOrderId', requireAuth, async (req, res) => {
  try {
    const { uid } = req.user;
    const { razorpayOrderId } = req.params;

    const attemptSnap = await adminDb.collection('paymentAttempts').doc(razorpayOrderId).get();
    if (!attemptSnap.exists) {
      return res.status(404).json({ error: 'Payment attempt not found' });
    }

    const attempt = attemptSnap.data();
    if (attempt.userId !== uid) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    if (attempt.status === 'paid' && attempt.orderId) {
      const orderSnap = await adminDb.collection('orders').doc(attempt.orderId).get();
      return res.status(200).json({
        status: 'paid',
        razorpayOrderId,
        razorpayPaymentId: attempt.razorpayPaymentId,
        order: orderSnap.exists ? { id: orderSnap.id, ...orderSnap.data() } : null,
      });
    }

    return res.status(200).json({
      status: attempt.status,
      razorpayOrderId,
      failureReason: attempt.failureReason || null,
    });
  } catch (err) {
    console.error('Payment status check error:', err);
    return res.status(500).json({ error: 'Failed to retrieve payment status' });
  }
});

module.exports = router;
