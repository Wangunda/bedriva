const SANDBOX_BASE_URL = 'https://sandbox.safaricom.co.ke';
const PRODUCTION_BASE_URL = 'https://api.safaricom.co.ke';

function now() {
  return new Date().toISOString();
}

function getMpesaConfig() {
  const environment = String(process.env.BEDRIVA_MPESA_ENV || 'sandbox').trim().toLowerCase();
  const consumerKey = String(process.env.BEDRIVA_MPESA_CONSUMER_KEY || '').trim();
  const consumerSecret = String(process.env.BEDRIVA_MPESA_CONSUMER_SECRET || '').trim();
  const shortcode = String(process.env.BEDRIVA_MPESA_SHORTCODE || '').trim();
  const passkey = String(process.env.BEDRIVA_MPESA_PASSKEY || '').trim();
  const callbackBaseUrl = String(process.env.BEDRIVA_MPESA_CALLBACK_BASE_URL || '').trim();
  const b2cShortcode = String(process.env.BEDRIVA_MPESA_B2C_SHORTCODE || '').trim();
  const initiatorName = String(process.env.BEDRIVA_MPESA_INITIATOR_NAME || '').trim();
  const securityCredential = String(process.env.BEDRIVA_MPESA_SECURITY_CREDENTIAL || '').trim();

  return {
    environment: environment === 'production' ? 'production' : 'sandbox',
    consumerKey,
    consumerSecret,
    shortcode,
    passkey,
    callbackBaseUrl,
    b2cShortcode,
    initiatorName,
    securityCredential,
  };
}

function isMpesaConfigured() {
  const config = getMpesaConfig();
  return Boolean(
    config.consumerKey && config.consumerSecret && config.shortcode && config.passkey
  );
}

function isMpesaPayoutConfigured() {
  const config = getMpesaConfig();
  return Boolean(config.b2cShortcode && config.initiatorName && config.securityCredential);
}

function getBaseUrl(config = getMpesaConfig()) {
  return config.environment === 'production' ? PRODUCTION_BASE_URL : SANDBOX_BASE_URL;
}

function buildTimestamp(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');

  return `${year}${month}${day}${hours}${minutes}${seconds}`;
}

function buildPassword(shortcode, passkey, timestamp) {
  return Buffer.from(`${shortcode}${passkey}${timestamp}`).toString('base64');
}

async function fetchJson(url, options = {}) {
  const response = await fetch(url, options);
  const raw = await response.text();
  const payload = raw ? JSON.parse(raw) : null;

  if (!response.ok) {
    throw new Error(payload?.errorMessage || payload?.errorCode || `Request failed with status ${response.status}.`);
  }

  return payload;
}

async function getAccessToken(config = getMpesaConfig()) {
  const credentials = Buffer.from(`${config.consumerKey}:${config.consumerSecret}`).toString('base64');
  const payload = await fetchJson(
    `${getBaseUrl(config)}/oauth/v1/generate?grant_type=client_credentials`,
    {
      method: 'GET',
      headers: {
        Authorization: `Basic ${credentials}`,
      },
    }
  );

  if (!payload?.access_token) {
    throw new Error('M-Pesa access token response did not include an access token.');
  }

  return payload.access_token;
}

function buildCallbackUrl(pathname) {
  const config = getMpesaConfig();

  if (!config.callbackBaseUrl) {
    return '';
  }

  return `${config.callbackBaseUrl.replace(/\/$/, '')}${pathname}`;
}

function generateMockReference(prefix) {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)
    .toString()
    .padStart(3, '0')}`;
}

function extractCallbackMetadata(items) {
  const metadata = Array.isArray(items) ? items : [];

  function getValue(name) {
    return metadata.find((item) => item?.Name === name)?.Value ?? null;
  }

  return {
    amount: getValue('Amount'),
    receiptNumber: getValue('MpesaReceiptNumber'),
    transactionDate: getValue('TransactionDate'),
    phoneNumber: getValue('PhoneNumber'),
  };
}

function normalizeVerificationResult(rawResult) {
  return {
    success: Number(rawResult?.resultCode) === 0,
    resultCode:
      rawResult?.resultCode === null || rawResult?.resultCode === undefined
        ? null
        : Number(rawResult.resultCode),
    resultDesc: String(rawResult?.resultDesc || rawResult?.ResponseDescription || '').trim(),
    externalReference:
      rawResult?.externalReference ||
      rawResult?.receiptNumber ||
      rawResult?.CheckoutRequestID ||
      rawResult?.checkoutRequestId ||
      null,
    providerReceiptNumber: rawResult?.providerReceiptNumber || rawResult?.receiptNumber || null,
    phoneNumber: rawResult?.phoneNumber || null,
    raw: rawResult?.raw || rawResult || null,
  };
}

async function initiateStkPush({ amount, phone, accountReference, transactionDesc }) {
  if (!isMpesaConfigured()) {
    return {
      provider: 'simulated-mpesa',
      merchantRequestId: generateMockReference('mock-merchant'),
      checkoutRequestId: generateMockReference('mock-checkout'),
      externalReference: generateMockReference('mock-ext'),
      responseCode: '0',
      customerMessage: 'Simulated M-Pesa prompt created.',
      initiatedAt: now(),
    };
  }

  const config = getMpesaConfig();
  const token = await getAccessToken(config);
  const timestamp = buildTimestamp();
  const payload = await fetchJson(`${getBaseUrl(config)}/mpesa/stkpush/v1/processrequest`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      BusinessShortCode: config.shortcode,
      Password: buildPassword(config.shortcode, config.passkey, timestamp),
      Timestamp: timestamp,
      TransactionType: 'CustomerPayBillOnline',
      Amount: Math.max(1, Math.round(amount)),
      PartyA: phone,
      PartyB: config.shortcode,
      PhoneNumber: phone,
      CallBackURL: buildCallbackUrl('/api/payments/mpesa/callback'),
      AccountReference: accountReference,
      TransactionDesc: transactionDesc,
    }),
  });

  return {
    provider: 'mpesa',
    merchantRequestId: payload.MerchantRequestID || null,
    checkoutRequestId: payload.CheckoutRequestID || null,
    externalReference: payload.CheckoutRequestID || payload.MerchantRequestID || null,
    responseCode: payload.ResponseCode || null,
    customerMessage: payload.CustomerMessage || payload.ResponseDescription || 'M-Pesa prompt sent.',
    initiatedAt: now(),
  };
}

async function queryStkStatus({ checkoutRequestId }) {
  if (!checkoutRequestId) {
    throw new Error('Checkout request ID is required to verify an M-Pesa payment.');
  }

  if (!isMpesaConfigured() || checkoutRequestId.startsWith('mock-checkout-')) {
    return normalizeVerificationResult({
      resultCode: 0,
      resultDesc: 'Simulated verification successful.',
      externalReference: checkoutRequestId,
      providerReceiptNumber: generateMockReference('MPESA'),
      raw: {
        simulated: true,
        checkoutRequestId,
      },
    });
  }

  const config = getMpesaConfig();
  const token = await getAccessToken(config);
  const timestamp = buildTimestamp();
  const payload = await fetchJson(`${getBaseUrl(config)}/mpesa/stkpushquery/v1/query`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      BusinessShortCode: config.shortcode,
      Password: buildPassword(config.shortcode, config.passkey, timestamp),
      Timestamp: timestamp,
      CheckoutRequestID: checkoutRequestId,
    }),
  });

  return normalizeVerificationResult({
    resultCode: payload.ResultCode,
    resultDesc: payload.ResultDesc || payload.ResponseDescription,
    externalReference: payload.CheckoutRequestID || checkoutRequestId,
    raw: payload,
  });
}

function parseStkCallback(body) {
  const callback = body?.Body?.stkCallback;

  if (!callback) {
    return null;
  }

  const metadata = extractCallbackMetadata(callback.CallbackMetadata?.Item);

  return normalizeVerificationResult({
    resultCode: callback.ResultCode,
    resultDesc: callback.ResultDesc,
    externalReference: callback.CheckoutRequestID || callback.MerchantRequestID || null,
    providerReceiptNumber: metadata.receiptNumber,
    phoneNumber: metadata.phoneNumber ? String(metadata.phoneNumber) : null,
    raw: callback,
  });
}

module.exports = {
  buildCallbackUrl,
  getMpesaConfig,
  initiateStkPush,
  isMpesaConfigured,
  isMpesaPayoutConfigured,
  parseStkCallback,
  queryStkStatus,
};
