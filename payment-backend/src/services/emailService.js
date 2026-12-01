const EMAILJS_API_URL = 'https://api.emailjs.com/api/v1.0/email/send';

const TEMPLATE_ENV_MAP = {
  welcome: 'EMAILJS_TEMPLATE_WELCOME',
  order_confirmation: 'EMAILJS_TEMPLATE_ORDER_CONFIRMATION',
  payment_confirmation: 'EMAILJS_TEMPLATE_PAYMENT_CONFIRMATION',
  dealer_status: 'EMAILJS_TEMPLATE_DEALER_STATUS',
  service_booking: 'EMAILJS_TEMPLATE_SERVICE_BOOKING',
  order_status: 'EMAILJS_TEMPLATE_ORDER_STATUS',
};

function resolveTemplateId(eventType) {
  const envKey = TEMPLATE_ENV_MAP[eventType];
  const specific = envKey ? process.env[envKey]?.trim() : '';
  return specific || process.env.EMAILJS_TEMPLATE_DEFAULT?.trim() || '';
}

function isEmailConfigured(eventType) {
  return Boolean(
    process.env.EMAILJS_SERVICE_ID?.trim() &&
      process.env.EMAILJS_PUBLIC_KEY?.trim() &&
      resolveTemplateId(eventType)
  );
}

/**
 * Send a transactional email via EmailJS REST API.
 * Never fabricates success when credentials are missing or EmailJS rejects.
 */
async function sendEmail({ eventType, toEmail, toName, subject, message, templateParams = {} }) {
  if (!toEmail || !String(toEmail).includes('@')) {
    return { channel: 'email', status: 'skipped', reason: 'No valid recipient email address' };
  }

  const serviceId = process.env.EMAILJS_SERVICE_ID?.trim();
  const publicKey = process.env.EMAILJS_PUBLIC_KEY?.trim();
  const privateKey = process.env.EMAILJS_PRIVATE_KEY?.trim();
  const templateId = resolveTemplateId(eventType);

  if (!serviceId || !publicKey || !templateId) {
    return {
      channel: 'email',
      status: 'skipped',
      reason: `EmailJS not configured for event "${eventType}"`,
    };
  }

  const payload = {
    service_id: serviceId,
    template_id: templateId,
    user_id: publicKey,
    ...(privateKey ? { accessToken: privateKey } : {}),
    template_params: {
      app_name: 'AquaPure',
      to_email: String(toEmail).trim(),
      to_name: String(toName || 'Customer').trim(),
      subject: String(subject || 'AquaPure Notification'),
      message: String(message || ''),
      event_type: eventType,
      ...templateParams,
    },
  };

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);
    let response;
    try {
      response = await fetch(EMAILJS_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeoutId);
    }

    const responseText = await response.text();
    if (!response.ok) {
      return {
        channel: 'email',
        status: 'failed',
        httpStatus: response.status,
        reason: responseText || `EmailJS returned HTTP ${response.status}`,
      };
    }

    return {
      channel: 'email',
      status: 'sent',
      httpStatus: response.status,
      providerResponse: responseText,
    };
  } catch (err) {
    return {
      channel: 'email',
      status: 'failed',
      reason: err.message || 'EmailJS network error',
    };
  }
}

module.exports = {
  sendEmail,
  isEmailConfigured,
};
