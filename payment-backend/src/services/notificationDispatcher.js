const { adminDb, FieldValue } = require('../config/firebaseAdmin');
const { sendPushToUser } = require('./fcmService');
const { sendEmail } = require('./emailService');
const { sendSms } = require('./smsService');

function sanitizeKey(key) {
  return String(key || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
}

/**
 * Atomically reserves a per-channel idempotency log in Firestore `notificationLogs`.
 * Returns true if this channel has NOT been dispatched for `eventKey` yet.
 */
async function claimChannelDispatch(eventKey, channel, meta = {}) {
  if (!eventKey) return true;
  const logId = sanitizeKey(`${eventKey}_${channel}`);
  const logRef = adminDb.collection('notificationLogs').doc(logId);

  try {
    return await adminDb.runTransaction(async tx => {
      const snap = await tx.get(logRef);
      if (snap.exists) {
        return false;
      }
      tx.set(logRef, {
        eventKey,
        channel,
        ...meta,
        status: 'claimed',
        createdAt: FieldValue.serverTimestamp(),
      });
      return true;
    });
  } catch (err) {
    // If log check fails, do not block critical business flow; allow send attempt
    console.warn(`[NotificationDispatcher] Dedup check warning (${logId}):`, err.message);
    return true;
  }
}

async function updateChannelLog(eventKey, channel, result) {
  if (!eventKey) return;
  const logId = sanitizeKey(`${eventKey}_${channel}`);
  await adminDb
    .collection('notificationLogs')
    .doc(logId)
    .set(
      {
        status: result.status || 'unknown',
        reason: result.reason || null,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    )
    .catch(() => {});
}

/**
 * Dispatch notifications across requested channels (inApp, push, email, sms)
 * with idempotency per (eventKey, channel). Never throws to caller.
 */
async function dispatchNotification({
  eventType,
  eventKey,
  userId,
  title,
  body,
  smsMessage,
  data = {},
  email,
  phone,
  name,
  templateParams = {},
  channels = ['inApp', 'push', 'email', 'sms'],
}) {
  const results = {};

  // Load user profile fallback for email/phone/name if not explicitly passed
  let userProfile = null;
  if (userId && (!email || !phone || !name)) {
    try {
      const userSnap = await adminDb.collection('users').doc(userId).get();
      if (userSnap.exists) userProfile = userSnap.data();
    } catch (_) {}
  }

  const targetEmail = email || userProfile?.email || '';
  const targetPhone = phone || userProfile?.phone || '';
  const targetName = name || userProfile?.businessName || userProfile?.name || 'Customer';

  const tasks = channels.map(async channel => {
    const claimed = await claimChannelDispatch(eventKey, channel, {
      userId: userId || null,
      eventType,
    });

    if (!claimed) {
      results[channel] = {
        channel,
        status: 'duplicate_skipped',
        reason: `Already processed for eventKey "${eventKey}"`,
      };
      return;
    }

    let res;
    if (channel === 'inApp') {
      if (!userId) {
        res = { channel: 'inApp', status: 'skipped', reason: 'Missing userId' };
      } else {
        try {
          const notifRef = await adminDb.collection('notifications').add({
            userId,
            title: String(title || 'AquaPure Update'),
            message: String(body || ''),
            type: data?.type || 'general',
            orderId: data?.orderId || null,
            serviceId: data?.serviceId || null,
            isRead: false,
            eventKey: eventKey || null,
            createdAt: FieldValue.serverTimestamp(),
          });
          res = { channel: 'inApp', status: 'sent', notificationId: notifRef.id };
        } catch (err) {
          res = { channel: 'inApp', status: 'failed', reason: err.message };
        }
      }
    } else if (channel === 'push') {
      res = await sendPushToUser({ uid: userId, title, body, data });
    } else if (channel === 'email') {
      res = await sendEmail({
        eventType,
        toEmail: targetEmail,
        toName: targetName,
        subject: title,
        message: body,
        templateParams,
      });
    } else if (channel === 'sms') {
      res = await sendSms({
        toPhone: targetPhone,
        message: smsMessage || `${title}: ${body}`,
      });
    } else {
      res = { channel, status: 'skipped', reason: 'Unsupported channel' };
    }

    results[channel] = res;
    await updateChannelLog(eventKey, channel, res);
  });

  await Promise.allSettled(tasks);
  return results;
}

module.exports = {
  dispatchNotification,
};
