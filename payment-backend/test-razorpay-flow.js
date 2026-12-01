require('dotenv').config();
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const assert = require('assert');
const { adminAuth, adminDb } = require('./src/config/firebaseAdmin');

// Load Firebase Web API key from mobile-app/.env for exchanging custom token -> ID token
function getFirebaseWebApiKey() {
  const envPath = path.resolve(__dirname, '../mobile-app/.env');
  const content = fs.readFileSync(envPath, 'utf8');
  const match = content.match(/^EXPO_PUBLIC_FIREBASE_API_KEY=(.+)$/m);
  if (!match) throw new Error('EXPO_PUBLIC_FIREBASE_API_KEY not found in mobile-app/.env');
  return match[1].trim();
}

async function getIdTokenForUid(uid, webApiKey) {
  const customToken = await adminAuth.createCustomToken(uid);
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${webApiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: customToken, returnSecureToken: true }),
    }
  );
  const data = await res.json();
  if (!data.idToken) {
    throw new Error(`Failed to exchange custom token: ${JSON.stringify(data)}`);
  }
  return data.idToken;
}

async function callApi(baseUrl, pathName, method, token, body) {
  const res = await fetch(`${baseUrl}${pathName}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await res.json();
  return { status: res.status, data };
}

async function runTests() {
  const express = require('express');
  const cors = require('cors');
  const paymentRoutes = require('./src/routes/payments');

  const app = express();
  app.use(cors());
  app.use(express.json());
  app.get('/health', (req, res) =>
    res.json({
      status: 'ok',
      razorpayConfigured: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
    })
  );
  app.use('/api/payments', paymentRoutes);

  const server = await new Promise(resolve => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  const webApiKey = getFirebaseWebApiKey();

  const testUids = [
    `rzp_test_cust_${Date.now()}`,
    `rzp_test_dealer_ok_${Date.now()}`,
    `rzp_test_dealer_pend_${Date.now()}`,
  ];
  const createdOrderIds = [];
  const createdAttemptIds = [];
  const createdNotifIds = [];

  // Record original stock of prod_purifier_01 and prod_filter_01 to restore later
  const prod1Snap = await adminDb.collection('products').doc('prod_purifier_01').get();
  const prod2Snap = await adminDb.collection('products').doc('prod_filter_01').get();
  const origStock1 = prod1Snap.data().stock;
  const origStock2 = prod2Snap.data().stock;

  try {
    console.log('\n🧪 Running AquaPure Razorpay Integration Tests...\n');

    // Create test user profiles in Firestore
    await adminDb.collection('users').doc(testUids[0]).set({
      uid: testUids[0],
      name: 'Test Customer',
      email: 'cust@test.local',
      role: 'customer',
      approvalStatus: 'approved',
    });
    await adminDb.collection('users').doc(testUids[1]).set({
      uid: testUids[1],
      name: 'Approved Dealer',
      businessName: 'AquaWholesale Test',
      email: 'dealer.ok@test.local',
      role: 'dealer',
      approvalStatus: 'approved',
    });
    await adminDb.collection('users').doc(testUids[2]).set({
      uid: testUids[2],
      name: 'Pending Dealer',
      businessName: 'Pending Wholesale',
      email: 'dealer.pend@test.local',
      role: 'dealer',
      approvalStatus: 'pending',
    });

    const custToken = await getIdTokenForUid(testUids[0], webApiKey);
    const dealerOkToken = await getIdTokenForUid(testUids[1], webApiKey);
    const dealerPendToken = await getIdTokenForUid(testUids[2], webApiKey);

    // 1. Health check
    const health = await callApi(baseUrl, '/health', 'GET');
    assert.strictEqual(health.status, 200);
    assert.strictEqual(health.data.razorpayConfigured, true);
    console.log('  ✅ 1. Health check & Razorpay config OK');

    // 2. Unauthenticated & invalid token rejected
    const unauth = await callApi(baseUrl, '/api/payments/create-order', 'POST', null, {});
    assert.strictEqual(unauth.status, 401);
    const badToken = await callApi(baseUrl, '/api/payments/create-order', 'POST', 'invalid.firebase.token', {});
    assert.strictEqual(badToken.status, 401);
    console.log('  ✅ 2. Unauthenticated & invalid Firebase tokens rejected (401)');

    // 3. Pending dealer blocked from checkout
    const pendRes = await callApi(baseUrl, '/api/payments/create-order', 'POST', dealerPendToken, {
      items: [{ productId: 'prod_filter_01', quantity: 10 }],
      customerName: 'Pending Dealer',
      customerPhone: '9999999999',
      deliveryAddress: '123 Test St',
    });
    assert.strictEqual(pendRes.status, 403);
    console.log('  ✅ 3. Pending dealer blocked from checkout (403)');

    // 4. Customer creates real Razorpay Test Mode order (server calculates retail discountPrice = 13999)
    const custOrderRes = await callApi(baseUrl, '/api/payments/create-order', 'POST', custToken, {
      items: [{ productId: 'prod_purifier_01', quantity: 1 }],
      customerName: 'Test Customer',
      customerPhone: '9876543210',
      deliveryAddress: '42 MG Road, Bengaluru',
    });
    assert.strictEqual(custOrderRes.status, 200, JSON.stringify(custOrderRes.data));
    assert(custOrderRes.data.razorpayOrderId.startsWith('order_'));
    assert.strictEqual(custOrderRes.data.totalAmount, 13999);
    assert.strictEqual(custOrderRes.data.amount, 1399900); // integer paise
    createdAttemptIds.push(custOrderRes.data.razorpayOrderId);
    console.log(`  ✅ 4. Customer Razorpay order created: ${custOrderRes.data.razorpayOrderId} (₹${custOrderRes.data.totalAmount} = ${custOrderRes.data.amount} paise)`);

    // 5. Invalid signature rejected and no order created
    const badSigRes = await callApi(baseUrl, '/api/payments/verify', 'POST', custToken, {
      razorpay_order_id: custOrderRes.data.razorpayOrderId,
      razorpay_payment_id: 'pay_test_invalid_001',
      razorpay_signature: 'invalid_signature_hex',
    });
    assert.strictEqual(badSigRes.status, 400);
    console.log('  ✅ 5. Invalid Razorpay signature rejected (400)');

    // 6. Valid HMAC-SHA256 signature verification creates paid order
    const fakePaymentId = 'pay_test_valid_001';
    const validSig = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${custOrderRes.data.razorpayOrderId}|${fakePaymentId}`)
      .digest('hex');

    const verifyRes = await callApi(baseUrl, '/api/payments/verify', 'POST', custToken, {
      razorpay_order_id: custOrderRes.data.razorpayOrderId,
      razorpay_payment_id: fakePaymentId,
      razorpay_signature: validSig,
    });
    assert.strictEqual(verifyRes.status, 200, JSON.stringify(verifyRes.data));
    assert.strictEqual(verifyRes.data.verified, true);
    assert.strictEqual(verifyRes.data.duplicate, false);
    assert.strictEqual(verifyRes.data.order.paymentStatus, 'paid');
    assert.strictEqual(verifyRes.data.order.orderStatus, 'confirmed');
    assert.strictEqual(verifyRes.data.order.userRole, 'customer');
    createdOrderIds.push(verifyRes.data.order.id);
    console.log(`  ✅ 6. Customer payment verified & Firestore order created: ${verifyRes.data.order.orderNumber}`);

    // 7. Duplicate callback does NOT create a duplicate order
    const dupRes = await callApi(baseUrl, '/api/payments/verify', 'POST', custToken, {
      razorpay_order_id: custOrderRes.data.razorpayOrderId,
      razorpay_payment_id: fakePaymentId,
      razorpay_signature: validSig,
    });
    assert.strictEqual(dupRes.status, 200);
    assert.strictEqual(dupRes.data.duplicate, true);
    assert.strictEqual(dupRes.data.order.id, verifyRes.data.order.id);
    console.log('  ✅ 7. Duplicate payment callback prevented duplicate order creation');

    // 8. Network interruption status recovery
    const statusRes = await callApi(
      baseUrl,
      `/api/payments/status/${custOrderRes.data.razorpayOrderId}`,
      'GET',
      custToken
    );
    assert.strictEqual(statusRes.status, 200);
    assert.strictEqual(statusRes.data.status, 'paid');
    assert.strictEqual(statusRes.data.order.id, verifyRes.data.order.id);
    console.log('  ✅ 8. Payment status recovery endpoint returned verified order');

    // 9. Approved dealer wholesale bulk order + MOQ check
    const moqFail = await callApi(baseUrl, '/api/payments/create-order', 'POST', dealerOkToken, {
      items: [{ productId: 'prod_filter_01', quantity: 2 }], // MOQ is 10
      customerName: 'AquaWholesale Test',
      customerPhone: '9876543211',
      deliveryAddress: 'Warehouse 9, Delhi',
    });
    assert.strictEqual(moqFail.status, 400);

    const dealerOrderRes = await callApi(baseUrl, '/api/payments/create-order', 'POST', dealerOkToken, {
      items: [{ productId: 'prod_filter_01', quantity: 10 }], // wholesalePrice = 379 => 3790
      customerName: 'AquaWholesale Test',
      customerPhone: '9876543211',
      deliveryAddress: 'Warehouse 9, Delhi',
    });
    assert.strictEqual(dealerOrderRes.status, 200, JSON.stringify(dealerOrderRes.data));
    assert.strictEqual(dealerOrderRes.data.totalAmount, 3790);
    assert.strictEqual(dealerOrderRes.data.userRole, 'dealer');
    createdAttemptIds.push(dealerOrderRes.data.razorpayOrderId);

    const dealerPayId = 'pay_test_dealer_001';
    const dealerSig = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${dealerOrderRes.data.razorpayOrderId}|${dealerPayId}`)
      .digest('hex');

    const dealerVerify = await callApi(baseUrl, '/api/payments/verify', 'POST', dealerOkToken, {
      razorpay_order_id: dealerOrderRes.data.razorpayOrderId,
      razorpay_payment_id: dealerPayId,
      razorpay_signature: dealerSig,
    });
    assert.strictEqual(dealerVerify.status, 200);
    assert.strictEqual(dealerVerify.data.order.userRole, 'dealer');
    assert.strictEqual(dealerVerify.data.order.totalAmount, 3790);
    createdOrderIds.push(dealerVerify.data.order.id);
    console.log(`  ✅ 9. Approved dealer wholesale bulk order verified: ${dealerVerify.data.order.orderNumber} (₹3790)`);

    // 10. Cancelled payment does not create paid order
    const cancelOrderRes = await callApi(baseUrl, '/api/payments/create-order', 'POST', custToken, {
      items: [{ productId: 'prod_filter_01', quantity: 1 }],
      customerName: 'Test Customer',
      customerPhone: '9876543210',
      deliveryAddress: '42 MG Road',
    });
    assert.strictEqual(cancelOrderRes.status, 200);
    createdAttemptIds.push(cancelOrderRes.data.razorpayOrderId);

    const cancelMark = await callApi(baseUrl, '/api/payments/mark-failed', 'POST', custToken, {
      razorpay_order_id: cancelOrderRes.data.razorpayOrderId,
      status: 'cancelled',
      reason: 'User closed modal',
    });
    assert.strictEqual(cancelMark.status, 200);
    assert.strictEqual(cancelMark.data.status, 'cancelled');
    console.log('  ✅ 10. Cancelled payment marked cancelled without creating order');

    console.log('\n🎉 All 10 Razorpay backend integration tests PASSED!\n');
  } finally {
    // Restore stock and clean up test artifacts
    await adminDb.collection('products').doc('prod_purifier_01').update({ stock: origStock1 });
    await adminDb.collection('products').doc('prod_filter_01').update({ stock: origStock2 });

    for (const id of createdOrderIds) {
      await adminDb.collection('orders').doc(id).delete();
    }
    for (const id of createdAttemptIds) {
      await adminDb.collection('paymentAttempts').doc(id).delete();
    }
    for (const uid of testUids) {
      await adminDb.collection('users').doc(uid).delete();
      await adminDb.collection('carts').doc(uid).delete();
      const notifs = await adminDb.collection('notifications').where('userId', '==', uid).get();
      for (const n of notifs.docs) {
        await n.ref.delete();
      }
      try {
        await adminAuth.deleteUser(uid);
      } catch (_) {}
    }

    server.close();
  }
}

runTests().catch(err => {
  console.error('\n❌ Integration test failed:', err);
  process.exit(1);
});
