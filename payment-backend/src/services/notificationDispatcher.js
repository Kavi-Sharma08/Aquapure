const { adminDb, FieldValue } = require('../config/firebaseAdmin');
const { sendPushToUser } = require('./fcmService');
const { sendEmail } = require('./emailService');
const { sendSms } = require('./smsService');

const STALE_CLAIM_MS = 2 * 60 * 1000;
const RETRYABLE_STATUSES = new Set(['failed', 'retryable', 'skipped']);

function sanitizeKey(key) {
  return String(key || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
}

function getDocMillis(ts) {
  if (!ts) return 0;
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (typeof ts._seconds === 'number') return ts._seconds * 1000;
  const parsed = new Date(ts).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Atomically claims a per-channel idempotency lock in Firestore `notificationLogs`.
 * - Never resends if `status === 'sent'`.
 * - Blocks concurrent in-flight `claimed` attempts younger than STALE_CLAIM_MS.
 * - Allows safe retries for `failed`, `retryable`, `skipped`, or stale `claimed` records.
 */
async function claimChannelDispatch(eventKey, channel, meta = {}) {
  if (!eventKey) return { claimed: true };
  const logId = sanitizeKey(`${eventKey}_${channel}`);
  const logRef = adminDb.collection('notificationLogs').doc(logId);

  try {
    return await adminDb.runTransaction(async tx => {
      const snap = await tx.get(logRef);
      if (snap.exists) {
        const existing = snap.data() || {};
        if (existing.status === 'sent') {
          return { claimed: false, reason: 'Already sent' };
        }
        if (existing.status === 'claimed') {
          const lastTouched = getDocMillis(existing.updatedAt) || getDocMillis(existing.createdAt);
          if (Date.now() - lastTouched < STALE_CLAIM_MS) {
            return { claimed: false, reason: 'Dispatch already in progress' };
          }
        } else if (!RETRYABLE_STATUSES.has(existing.status)) {
          return { claimed: false, reason: `Already processed (${existing.status})` };
        }

        tx.set(
          logRef,
          {
            eventKey,
            channel,
            ...meta,
            status: 'claimed',
            attempts: Number(existing.attempts || 1) + 1,
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
        return { claimed: true };
      }

      tx.set(logRef, {
        eventKey,
        channel,
        ...meta,
        status: 'claimed',
        attempts: 1,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      return { claimed: true };
    });
  } catch (err) {
    console.warn(`[NotificationDispatcher] Dedup check warning (${logId}):`, err.message);
    return { claimed: true };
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
        httpStatus: result.httpStatus ?? null,
        templateId: result.templateId || null,
        recipientMasked: result.recipientMasked || null,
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
  emailFetchImpl,
}) {
  const results = {};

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
    const claimResult = await claimChannelDispatch(eventKey, channel, {
      userId: userId || null,
      eventType,
    });

    if (!claimResult.claimed) {
      results[channel] = {
        channel,
        status: 'duplicate_skipped',
        reason: claimResult.reason || `Already processed for eventKey "${eventKey}"`,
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
        ...(emailFetchImpl ? { fetchImpl: emailFetchImpl } : {}),
      });
      console.info(
        `[EmailJS] event=${eventType} key=${eventKey || 'none'} to=${res.recipientMasked || 'none'} template=${res.templateId || 'none'} status=${res.status} http=${res.httpStatus ?? 'n/a'}${res.reason ? ` reason="${res.reason}"` : ''}`
      );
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
