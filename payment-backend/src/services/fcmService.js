const { adminDb, adminMessaging, FieldValue } = require('../config/firebaseAdmin');

const INVALID_TOKEN_CODES = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
  'messaging/invalid-argument',
]);

/**
 * Send an FCM push notification to all registered device tokens for a user.
 * Automatically prunes invalid/expired tokens from Firestore users/{uid}.fcmTokens.
 */
async function sendPushToUser({ uid, title, body, data = {} }) {
  if (!uid) {
    return { channel: 'push', status: 'skipped', reason: 'Missing user ID' };
  }

  try {
    const userSnap = await adminDb.collection('users').doc(uid).get();
    const tokens = userSnap.exists ? userSnap.data()?.fcmTokens : null;

    if (!Array.isArray(tokens) || tokens.length === 0) {
      return {
        channel: 'push',
        status: 'skipped',
        reason: 'No registered FCM device tokens for user',
      };
    }

    const uniqueTokens = [...new Set(tokens.filter(t => typeof t === 'string' && t.trim()))];
    if (uniqueTokens.length === 0) {
      return {
        channel: 'push',
        status: 'skipped',
        reason: 'No valid FCM tokens found',
      };
    }

    // FCM data payload values must all be strings
    const stringData = {};
    for (const [key, val] of Object.entries(data || {})) {
      if (val !== undefined && val !== null) {
        stringData[key] = String(val);
      }
    }

    const response = await adminMessaging.sendEachForMulticast({
      tokens: uniqueTokens,
      notification: {
        title: String(title || 'AquaPure Update'),
        body: String(body || ''),
      },
      data: stringData,
      android: {
        priority: 'high',
        notification: {
          channelId: 'default',
          sound: 'default',
        },
      },
    });

    const invalidTokens = [];
    response.responses.forEach((res, idx) => {
      if (!res.success && res.error && INVALID_TOKEN_CODES.has(res.error.code)) {
        invalidTokens.push(uniqueTokens[idx]);
      }
    });

    if (invalidTokens.length > 0) {
      await adminDb
        .collection('users')
        .doc(uid)
        .update({
          fcmTokens: FieldValue.arrayRemove(...invalidTokens),
          updatedAt: FieldValue.serverTimestamp(),
        })
        .catch(() => {});
    }

    return {
      channel: 'push',
      status:
        response.successCount > 0 && response.failureCount === 0
          ? 'sent'
          : response.successCount > 0
          ? 'partial'
          : 'failed',
      sentCount: response.successCount,
      failedCount: response.failureCount,
      removedTokens: invalidTokens.length,
    };
  } catch (err) {
    return {
      channel: 'push',
      status: 'failed',
      reason: err.message || 'FCM send failed',
    };
  }
}

module.exports = {
  sendPushToUser,
};
