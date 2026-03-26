function getEmailConfig() {
  const apiKey = String(process.env.BEDRIVA_RESEND_API_KEY || '').trim();
  const from = String(process.env.BEDRIVA_EMAIL_FROM || '').trim();
  const replyTo = String(process.env.BEDRIVA_EMAIL_REPLY_TO || '').trim();

  if (!apiKey || !from) {
    return null;
  }

  return {
    apiKey,
    from,
    replyTo: replyTo || null,
  };
}

function getSmsConfig() {
  const accountSid = String(process.env.BEDRIVA_TWILIO_ACCOUNT_SID || '').trim();
  const authToken = String(process.env.BEDRIVA_TWILIO_AUTH_TOKEN || '').trim();
  const from = String(process.env.BEDRIVA_TWILIO_FROM_NUMBER || '').trim();

  if (!accountSid || !authToken || !from) {
    return null;
  }

  return {
    accountSid,
    authToken,
    from,
  };
}

function getPushConfig() {
  const accessToken = String(process.env.BEDRIVA_EXPO_PUSH_ACCESS_TOKEN || '').trim();

  return {
    accessToken: accessToken || null,
  };
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function buildEmailHtml({ subject, body }) {
  return `
    <div style="font-family: Arial, sans-serif; color: #102a43; line-height: 1.5;">
      <h2 style="margin-bottom: 12px;">${escapeHtml(subject)}</h2>
      <p style="white-space: pre-wrap; margin: 0;">${escapeHtml(body)}</p>
    </div>
  `;
}

function normalizeChannelResult(result) {
  return {
    error: result.error || null,
    externalId: result.externalId || null,
    sentAt: result.sentAt || null,
    status: result.status,
  };
}

async function sendEmail({ to, subject, body }) {
  if (!to) {
    return normalizeChannelResult({
      status: 'skipped',
      error: 'No email address on file.',
    });
  }

  const config = getEmailConfig();

  if (!config) {
    return normalizeChannelResult({
      status: 'skipped',
      error: 'Email provider is not configured.',
    });
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: config.from,
      to: [to],
      reply_to: config.replyTo || undefined,
      subject,
      text: body,
      html: buildEmailHtml({ subject, body }),
    }),
  });
  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    return normalizeChannelResult({
      status: 'failed',
      error: payload?.message || 'Email delivery request failed.',
    });
  }

  return normalizeChannelResult({
    status: 'sent',
    externalId: payload?.id || null,
    sentAt: new Date().toISOString(),
  });
}

async function sendSms({ to, body }) {
  if (!to) {
    return normalizeChannelResult({
      status: 'skipped',
      error: 'No phone number on file.',
    });
  }

  const config = getSmsConfig();

  if (!config) {
    return normalizeChannelResult({
      status: 'skipped',
      error: 'SMS provider is not configured.',
    });
  }

  const formBody = new URLSearchParams({
    To: to,
    From: config.from,
    Body: body,
  });
  const response = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${config.accountSid}/Messages.json`,
    {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(
          `${config.accountSid}:${config.authToken}`
        ).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formBody.toString(),
    }
  );
  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    return normalizeChannelResult({
      status: 'failed',
      error: payload?.message || 'SMS delivery request failed.',
    });
  }

  return normalizeChannelResult({
    status: 'sent',
    externalId: payload?.sid || null,
    sentAt: new Date().toISOString(),
  });
}

async function sendPush({ tokens, title, body, data }) {
  if (!tokens.length) {
    return normalizeChannelResult({
      status: 'skipped',
      error: 'No push tokens are registered for this user.',
    });
  }

  const config = getPushConfig();
  const response = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Accept-encoding': 'gzip, deflate',
      'Content-Type': 'application/json',
      ...(config.accessToken
        ? {
            Authorization: `Bearer ${config.accessToken}`,
          }
        : {}),
    },
    body: JSON.stringify(
      tokens.map((token) => ({
        to: token,
        sound: 'default',
        title,
        body,
        data,
      }))
    ),
  });
  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    return normalizeChannelResult({
      status: 'failed',
      error: payload?.errors?.[0]?.message || 'Push delivery request failed.',
    });
  }

  const pushResults = Array.isArray(payload?.data) ? payload.data : [];
  const successfulTickets = pushResults.filter((entry) => entry?.status === 'ok');
  const failedTicket = pushResults.find((entry) => entry?.status !== 'ok');

  if (!successfulTickets.length) {
    return normalizeChannelResult({
      status: 'failed',
      error:
        failedTicket?.message ||
        failedTicket?.details?.error ||
        'Push notification was rejected by Expo Push Service.',
    });
  }

  return normalizeChannelResult({
    status: 'sent',
    externalId: successfulTickets
      .map((entry) => entry.id)
      .filter(Boolean)
      .join(',') || null,
    sentAt: new Date().toISOString(),
    error: failedTicket?.message || failedTicket?.details?.error || null,
  });
}

function computeOverallAlertStatus(channelStatuses) {
  const statuses = channelStatuses.filter(Boolean);

  if (!statuses.length || statuses.every((status) => status === 'queued')) {
    return 'queued';
  }

  if (statuses.every((status) => status === 'skipped')) {
    return 'skipped';
  }

  if (statuses.every((status) => status === 'sent' || status === 'skipped')) {
    return 'sent';
  }

  if (statuses.some((status) => status === 'sent') && statuses.some((status) => status === 'failed')) {
    return 'partial';
  }

  if (statuses.some((status) => status === 'failed')) {
    return 'failed';
  }

  return 'queued';
}

module.exports = {
  computeOverallAlertStatus,
  getEmailConfig,
  getPushConfig,
  getSmsConfig,
  sendEmail,
  sendPush,
  sendSms,
};
