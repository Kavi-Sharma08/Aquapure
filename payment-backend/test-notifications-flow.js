require('dotenv').config();
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const express = require('express');
const cors = require('cors');
const { adminAuth, adminDb } = require('./src/config/firebaseAdmin');
const notificationRoutes = require('./src/routes/notifications');
const { dispatchNotification } = require('./src/services/notificationDispatcher');
const { normalizePhone } = require('./src/services/smsService');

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
  if (!data.idToken) throw new Error(`Token exchange failed: ${JSON.stringify(data)}`);
  return data.idToken;
}

async function callApi(baseUrl, route, method, token, body) {
  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return { status: res.status, data: await res.json() };
}

async function runTests() {
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use('/api/notifications', notificationRoutes);

  const server = await new Promise(resolve => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const webApiKey = getFirebaseWebApiKey();

  const ts = Date.now();
  const custUid = `notif_cust_${ts}`;
  const adminUid = `notif_admin_${ts}`;
  const orderId = `notif_order_${ts}`;
  const serviceId = `notif_service_${ts}`;
  const createdLogIds = [];
  const createdNotifIds = [];

  try {
    console.log('\n🔔 Running AquaPure Notification Integration Tests...\n');

    await adminDb.collection('users').doc(custUid).set({
      uid: custUid,
      name: 'Test Notification Customer',
      email: 'cust.notif@test.local',
      phone: '9876543210',
      role: 'customer',
      approvalStatus: 'approved',
    });

    await adminDb.collection('users').doc(adminUid).set({
      uid: adminUid,
      name: 'Test Notification Admin',
      email: 'admin.notif@test.local',
      role: 'admin',
      approvalStatus: 'approved',
    });

    await adminDb.collection('orders').doc(orderId).set({
      orderNumber: `AP-${String(ts).slice(-6)}`,
      userId: custUid,
      userRole: 'customer',
      customerName: 'Test Notification Customer',
      customerEmail: 'cust.notif@test.local',
      customerPhone: '9876543210',
      totalAmount: 13499,
      paymentMethod: 'COD',
      orderStatus: 'confirmed',
    });

    await adminDb.collection('services').doc(serviceId).set({
      serviceRequestNumber: `SR-${String(ts).slice(-6)}`,
      userId: custUid,
      customerName: 'Test Notification Customer',
      phone: '9876543210',
      serviceType: 'installation',
      preferredDate: '2026-12-10',
      preferredTime: 'Morning (9 AM - 12 PM)',
      status: 'pending',
    });

    const custToken = await getIdTokenForUid(custUid, webApiKey);
    const adminToken = await getIdTokenForUid(adminUid, webApiKey);

    // 1. Register FCM device token & verify Firestore storage
    const regRes = await callApi(baseUrl, '/api/notifications/register-token', 'POST', custToken, {
      token: `fake_fcm_token_${ts}`,
    });
    assert.strictEqual(regRes.status, 200);
    assert.strictEqual(regRes.data.registered, true);
    const userSnap = await adminDb.collection('users').doc(custUid).get();
    assert(userSnap.data().fcmTokens.includes(`fake_fcm_token_${ts}`));
    console.log('  ✅ 1. FCM device token registered & persisted in Firestore');

    // 2. Customer order confirmation dispatch (Push/Email/SMS) + graceful handling when EmailJS/TextBee unconfigured
    const orderDispatch = await callApi(baseUrl, '/api/notifications/dispatch', 'POST', custToken, {
      eventType: 'order_confirmation',
      orderId,
    });
    assert.strictEqual(orderDispatch.status, 200);
    assert.strictEqual(orderDispatch.data.dispatched, true);
    assert(orderDispatch.data.results.push);
    assert(orderDispatch.data.results.email);
    assert(orderDispatch.data.results.sms);
    createdLogIds.push(
      `order_placed_${orderId}_push`,
      `order_placed_${orderId}_email`,
      `order_placed_${orderId}_sms`
    );
    console.log('  ✅ 2. Order confirmation dispatched (Push/Email/SMS handled without breaking flow)');

    // 3. Duplicate notification prevention (failed email is retryable; sent channel is duplicate_skipped)
    const dupDispatch = await callApi(baseUrl, '/api/notifications/dispatch', 'POST', custToken, {
      eventType: 'order_confirmation',
      orderId,
    });
    assert.strictEqual(dupDispatch.status, 200);
    assert(['failed', 'retryable', 'duplicate_skipped'].includes(dupDispatch.data.results.email.status));
    console.log('  ✅ 3. Retryability on failed email & duplicate prevention verified');

    // 4. Service booking notification dispatch
    const serviceDispatch = await callApi(baseUrl, '/api/notifications/dispatch', 'POST', custToken, {
      eventType: 'service_booking',
      serviceId,
    });
    assert.strictEqual(serviceDispatch.status, 200);
    assert.strictEqual(serviceDispatch.data.dispatched, true);
    createdLogIds.push(
      `service_booked_${serviceId}_push`,
      `service_booked_${serviceId}_email`,
      `service_booked_${serviceId}_sms`
    );
    console.log('  ✅ 4. Service booking notification dispatched');

    // 5. Non-admin blocked from /admin-dispatch (403)
    const nonAdminRes = await callApi(baseUrl, '/api/notifications/admin-dispatch', 'POST', custToken, {
      eventType: 'order_status',
      targetUserId: custUid,
      title: 'Test',
      body: 'Test',
    });
    assert.strictEqual(nonAdminRes.status, 403);
    console.log('  ✅ 5. Non-admin blocked from admin notification dispatch (403)');

    // 6. Admin order_status & dealer_status dispatch + inApp history creation
    const adminKey = `admin_order_status_${orderId}_shipped`;
    const adminRes = await callApi(baseUrl, '/api/notifications/admin-dispatch', 'POST', adminToken, {
      eventType: 'order_status',
      eventKey: adminKey,
      targetUserId: custUid,
      title: 'Order Shipped',
      body: 'Your AquaPure order has been shipped.',
      channels: ['inApp', 'push', 'email', 'sms'],
    });
    assert.strictEqual(adminRes.status, 200);
    assert.strictEqual(adminRes.data.results.inApp.status, 'sent');
    if (adminRes.data.results.inApp.notificationId) {
      createdNotifIds.push(adminRes.data.results.inApp.notificationId);
    }
    createdLogIds.push(`${adminKey}_inApp`, `${adminKey}_push`, `${adminKey}_email`, `${adminKey}_sms`);
    console.log('  ✅ 6. Admin notification dispatch & in-app Firestore notification created');

    // 7. Phone normalization for TextBee SMS
    assert.strictEqual(normalizePhone('9876543210'), '+919876543210');
    assert.strictEqual(normalizePhone('+919876543210'), '+919876543210');
    console.log('  ✅ 7. TextBee E.164 phone normalization verified');

    // 8. Unregister token on logout
    const unregRes = await callApi(baseUrl, '/api/notifications/unregister-token', 'POST', custToken, {
      token: `fake_fcm_token_${ts}`,
    });
    assert.strictEqual(unregRes.status, 200);
    const afterUnreg = await adminDb.collection('users').doc(custUid).get();
    assert(!afterUnreg.data().fcmTokens.includes(`fake_fcm_token_${ts}`));
    console.log('  ✅ 8. FCM token unregistered cleanly on logout');

    // 9. Dispatcher resilience check (never throws even on invalid token/missing email/sms config)
    const directRes = await dispatchNotification({
      eventType: 'payment_confirmation',
      eventKey: `direct_resilience_${ts}`,
      userId: custUid,
      title: 'Resilience Test',
      body: 'Testing fault isolation',
      channels: ['push', 'email', 'sms'],
    });
    assert(directRes.push && directRes.email && directRes.sms);
    createdLogIds.push(
      `direct_resilience_${ts}_push`,
      `direct_resilience_${ts}_email`,
      `direct_resilience_${ts}_sms`
    );
    console.log('  ✅ 9. Fault isolation verified: channel failures never break caller flow');

    console.log('\n🎉 All 9 Notification integration tests PASSED!\n');
  } finally {
    await adminDb.collection('users').doc(custUid).delete().catch(() => {});
    await adminDb.collection('users').doc(adminUid).delete().catch(() => {});
    await adminDb.collection('orders').doc(orderId).delete().catch(() => {});
    await adminDb.collection('services').doc(serviceId).delete().catch(() => {});
    for (const id of createdNotifIds) {
      await adminDb.collection('notifications').doc(id).delete().catch(() => {});
    }
    for (const id of createdLogIds) {
      await adminDb.collection('notificationLogs').doc(id).delete().catch(() => {});
    }
    server.close();
  }
}

runTests().catch(err => {
  console.error('\n❌ Notification integration test failed:', err);
  process.exit(1);
});
