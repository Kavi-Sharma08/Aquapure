/**
 * Normalize a phone number to E.164 (defaults 10-digit Indian mobile numbers to +91).
 */
function normalizePhone(rawPhone) {
  const cleaned = String(rawPhone || '').replace(/[\s()-]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('+')) return cleaned;
  if (/^\d{10}$/.test(cleaned)) return `+91${cleaned}`;
  if (/^91\d{10}$/.test(cleaned)) return `+${cleaned}`;
  return cleaned;
}

function isSmsConfigured() {
  return Boolean(
    process.env.TEXTBEE_API_KEY?.trim() && process.env.TEXTBEE_DEVICE_ID?.trim()
  );
}

/**
 * Send an SMS via TextBee Android SMS Gateway REST API.
 * Requires an Android device running the TextBee app with an active SIM plan.
 */
async function sendSms({ toPhone, message }) {
  const recipient = normalizePhone(toPhone);
  if (!recipient || recipient.length < 10) {
    return { channel: 'sms', status: 'skipped', reason: 'No valid recipient phone number' };
  }

  const apiKey = process.env.TEXTBEE_API_KEY?.trim();
  const deviceId = process.env.TEXTBEE_DEVICE_ID?.trim();

  if (!apiKey || !deviceId) {
    return {
      channel: 'sms',
      status: 'skipped',
      reason: 'TextBee SMS credentials (TEXTBEE_API_KEY / TEXTBEE_DEVICE_ID) not configured',
    };
  }

  const endpoint = `https://api.textbee.dev/api/v1/gateway/devices/${encodeURIComponent(
    deviceId
  )}/send-sms`;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);
    let response;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
        },
        body: JSON.stringify({
          recipients: [recipient],
          message: String(message || '').slice(0, 480),
        }),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeoutId);
    }

    let data = null;
    try {
      data = await response.json();
    } catch (_) {
      data = null;
    }

    if (!response.ok) {
      return {
        channel: 'sms',
        status: 'failed',
        httpStatus: response.status,
        reason: data?.message || data?.error || `TextBee returned HTTP ${response.status}`,
      };
    }

    return {
      channel: 'sms',
      status: 'sent',
      httpStatus: response.status,
      providerResponse: data,
    };
  } catch (err) {
    return {
      channel: 'sms',
      status: 'failed',
      reason: err.message || 'TextBee network error',
    };
  }
}

module.exports = {
  sendSms,
  normalizePhone,
  isSmsConfigured,
};
