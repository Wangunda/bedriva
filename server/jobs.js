const sqlite3 = require('sqlite3').verbose();
const { v4: uuidv4 } = require('uuid');
const { databasePath } = require('./db');
const { computeOverallAlertStatus, sendEmail, sendPush, sendSms } = require('./notifications');

const JOB_TYPES = Object.freeze({
  ALERT_DELIVERY: 'alert.delivery',
  PAYOUT_SETTLEMENT: 'payout.settlement',
  RECEIPT_ISSUE: 'receipt.issue',
  TRIP_SHARE_DELIVERY: 'tripShare.delivery',
});

const JOB_STATUS = Object.freeze({
  COMPLETED: 'completed',
  FAILED: 'failed',
  PROCESSING: 'processing',
  QUEUED: 'queued',
});

const ALERT_RETRY_DELAYS_MS = [15000, 60000, 180000, 600000];
const SHARE_RETRY_DELAYS_MS = [15000, 60000, 180000];
const RECEIPT_RETRY_DELAYS_MS = [5000, 15000, 60000];
const STALE_LOCK_MS = 5 * 60 * 1000;

function now() {
  return new Date().toISOString();
}

function timestampAfter(delayMs) {
  return new Date(Date.now() + Math.max(0, Number(delayMs) || 0)).toISOString();
}

function timestampBefore(delayMs) {
  return new Date(Date.now() - Math.max(0, Number(delayMs) || 0)).toISOString();
}

function parsePayload(payloadJson) {
  try {
    return payloadJson ? JSON.parse(payloadJson) : {};
  } catch (error) {
    return {};
  }
}

function buildRetryDelayMs(job, delays) {
  const index = Math.max(0, Math.min(Number(job.attempt_count || 1) - 1, delays.length - 1));
  return delays[index];
}

function buildFailureMessage(error, fallbackMessage) {
  if (!error) {
    return fallbackMessage;
  }

  if (error instanceof Error) {
    return error.message || fallbackMessage;
  }

  return String(error || fallbackMessage);
}

function appendNote(existingNote, appendedNote) {
  const current = String(existingNote || '').trim();
  const addition = String(appendedNote || '').trim();

  if (!addition) {
    return current || null;
  }

  if (!current) {
    return addition;
  }

  if (current.includes(addition)) {
    return current;
  }

  return `${current} ${addition}`;
}

function generateReceiptNumber(prefix = 'BDV') {
  const timestamp = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14);
  const random = Math.floor(Math.random() * 10000)
    .toString()
    .padStart(4, '0');

  return `${prefix}-${timestamp}-${random}`;
}

function normalizeSentChannelResult(result) {
  return {
    error: result?.error || null,
    sentAt: result?.sentAt || null,
    status: result?.status || JOB_STATUS.QUEUED,
  };
}

function createStoredChannelResult(status, sentAt, error) {
  return normalizeSentChannelResult({
    error,
    sentAt,
    status,
  });
}

async function safeChannelSend(channel, fallbackMessage) {
  try {
    return normalizeSentChannelResult(await channel());
  } catch (error) {
    return normalizeSentChannelResult({
      error: buildFailureMessage(error, fallbackMessage),
      sentAt: null,
      status: 'failed',
    });
  }
}

function createStore() {
  const db = new sqlite3.Database(databasePath);

  function run(sql, params = []) {
    return new Promise((resolve, reject) => {
      db.run(sql, params, function onResult(error) {
        if (error) {
          reject(error);
          return;
        }

        resolve({
          changes: this.changes,
          lastID: this.lastID,
        });
      });
    });
  }

  function get(sql, params = []) {
    return new Promise((resolve, reject) => {
      db.get(sql, params, (error, row) => {
        if (error) {
          reject(error);
          return;
        }

        resolve(row ?? null);
      });
    });
  }

  function all(sql, params = []) {
    return new Promise((resolve, reject) => {
      db.all(sql, params, (error, rows) => {
        if (error) {
          reject(error);
          return;
        }

        resolve(rows ?? []);
      });
    });
  }

  function exec(sql) {
    return new Promise((resolve, reject) => {
      db.exec(sql, (error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    });
  }

  function close() {
    return new Promise((resolve, reject) => {
      db.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    });
  }

  return {
    all,
    close,
    exec,
    get,
    run,
  };
}

async function insertBackgroundJob(store, { maxAttempts = 5, payload, runAfter = null, type }) {
  const timestamp = now();
  const jobId = uuidv4();

  await store.run(
    `
      INSERT INTO background_jobs (
        id,
        type,
        status,
        payload_json,
        attempt_count,
        max_attempts,
        run_after,
        created_at,
        updated_at
      )
      VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?)
    `,
    [
      jobId,
      type,
      JOB_STATUS.QUEUED,
      JSON.stringify(payload || {}),
      Math.max(1, Number(maxAttempts) || 1),
      runAfter || timestamp,
      timestamp,
      timestamp,
    ]
  );

  return jobId;
}

async function insertAlertRecord(store, { body, kind, phone, recipientId, recipientRole, subject, to }) {
  const alertId = uuidv4();
  const emailStatus = to ? 'queued' : 'skipped';
  const smsStatus = phone ? 'queued' : 'skipped';

  await store.run(
    `
      INSERT INTO alerts (
        id,
        recipient_role,
        recipient_id,
        email,
        phone,
        kind,
        subject,
        body,
        status,
        email_status,
        push_status,
        sms_status,
        created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'queued', ?, 'queued', ?, ?)
    `,
    [
      alertId,
      recipientRole,
      recipientId,
      to || '',
      phone || null,
      kind,
      subject,
      body,
      emailStatus,
      smsStatus,
      now(),
    ]
  );

  await insertBackgroundJob(store, {
    maxAttempts: 4,
    payload: { alertId },
    type: JOB_TYPES.ALERT_DELIVERY,
  });

  return alertId;
}

async function claimNextJob(store) {
  const workerToken = uuidv4();
  const claimedAt = now();
  const result = await store.run(
    `
      UPDATE background_jobs
      SET
        status = ?,
        worker_token = ?,
        locked_at = ?,
        updated_at = ?,
        attempt_count = attempt_count + 1
      WHERE id = (
        SELECT id
        FROM background_jobs
        WHERE status = ?
          AND run_after <= ?
        ORDER BY
          CASE type
            WHEN 'receipt.issue' THEN 0
            WHEN 'payout.settlement' THEN 1
            WHEN 'tripShare.delivery' THEN 2
            ELSE 3
          END ASC,
          run_after ASC,
          created_at ASC
        LIMIT 1
      )
    `,
    [
      JOB_STATUS.PROCESSING,
      workerToken,
      claimedAt,
      claimedAt,
      JOB_STATUS.QUEUED,
      claimedAt,
    ]
  );

  if (!result.changes) {
    return null;
  }

  return store.get('SELECT * FROM background_jobs WHERE worker_token = ?', [workerToken]);
}

async function requeueStaleJobs(store) {
  await store.run(
    `
      UPDATE background_jobs
      SET
        status = ?,
        worker_token = NULL,
        locked_at = NULL,
        updated_at = ?
      WHERE status = ?
        AND locked_at IS NOT NULL
        AND locked_at <= ?
    `,
    [JOB_STATUS.QUEUED, now(), JOB_STATUS.PROCESSING, timestampBefore(STALE_LOCK_MS)]
  );
}

async function completeJob(store, jobId) {
  const completedAt = now();

  await store.run(
    `
      UPDATE background_jobs
      SET
        status = ?,
        worker_token = NULL,
        locked_at = NULL,
        last_error = NULL,
        updated_at = ?,
        completed_at = ?
      WHERE id = ?
    `,
    [JOB_STATUS.COMPLETED, completedAt, completedAt, jobId]
  );
}

async function requeueJob(store, job, result) {
  const timestamp = now();
  const message = String(result?.error || '').trim() || null;

  if (Number(job.attempt_count) >= Number(job.max_attempts)) {
    await store.run(
      `
        UPDATE background_jobs
        SET
          status = ?,
          worker_token = NULL,
          locked_at = NULL,
          last_error = ?,
          updated_at = ?,
          completed_at = ?
        WHERE id = ?
      `,
      [JOB_STATUS.FAILED, message || 'Background job exhausted its retry budget.', timestamp, timestamp, job.id]
    );
    return;
  }

  await store.run(
    `
      UPDATE background_jobs
      SET
        status = ?,
        worker_token = NULL,
        locked_at = NULL,
        last_error = ?,
        updated_at = ?,
        run_after = ?
      WHERE id = ?
    `,
    [
      JOB_STATUS.QUEUED,
      message,
      timestamp,
      timestampAfter(result?.delayMs || 15000),
      job.id,
    ]
  );
}

async function markJobFailed(store, job, error) {
  const timestamp = now();
  const message = buildFailureMessage(error, 'Background job failed unexpectedly.');

  await store.run(
    `
      UPDATE background_jobs
      SET
        status = ?,
        worker_token = NULL,
        locked_at = NULL,
        last_error = ?,
        updated_at = ?,
        completed_at = ?
      WHERE id = ?
    `,
    [JOB_STATUS.FAILED, message, timestamp, timestamp, job.id]
  );
}

async function processAlertDelivery(store, job) {
  const payload = parsePayload(job.payload_json);
  const alertId = String(payload.alertId || '').trim();

  if (!alertId) {
    return { outcome: 'completed' };
  }

  const alert = await store.get('SELECT * FROM alerts WHERE id = ?', [alertId]);

  if (!alert) {
    return { outcome: 'completed' };
  }

  const pushTokens = await store.all(
    'SELECT token FROM push_tokens WHERE user_id = ? AND user_role = ? ORDER BY updated_at DESC',
    [alert.recipient_id, alert.recipient_role]
  );

  const emailResult =
    alert.email_status === 'sent'
      ? createStoredChannelResult(alert.email_status, alert.email_sent_at, alert.email_error)
      : await safeChannelSend(
          () =>
            sendEmail({
              body: alert.body,
              subject: alert.subject,
              to: alert.email || '',
            }),
          'Email delivery failed.'
        );
  const pushResult =
    alert.push_status === 'sent'
      ? createStoredChannelResult(alert.push_status, alert.push_sent_at, alert.push_error)
      : await safeChannelSend(
          () =>
            sendPush({
              body: alert.body,
              data: {
                alertId: alert.id,
                kind: alert.kind,
                url: 'bedriva://alerts',
              },
              title: alert.subject,
              tokens: pushTokens.map((entry) => entry.token),
            }),
          'Push delivery failed.'
        );
  const smsResult =
    alert.sms_status === 'sent'
      ? createStoredChannelResult(alert.sms_status, alert.sms_sent_at, alert.sms_error)
      : await safeChannelSend(
          () =>
            sendSms({
              body: `${alert.subject}\n\n${alert.body}`,
              to: alert.phone || '',
            }),
          'SMS delivery failed.'
        );
  const overallStatus = computeOverallAlertStatus([
    emailResult.status,
    pushResult.status,
    smsResult.status,
  ]);

  await store.run(
    `
      UPDATE alerts
      SET
        status = ?,
        email_status = ?,
        email_sent_at = ?,
        email_error = ?,
        push_status = ?,
        push_sent_at = ?,
        push_error = ?,
        sms_status = ?,
        sms_sent_at = ?,
        sms_error = ?
      WHERE id = ?
    `,
    [
      overallStatus,
      emailResult.status,
      emailResult.sentAt,
      emailResult.error,
      pushResult.status,
      pushResult.sentAt,
      pushResult.error,
      smsResult.status,
      smsResult.sentAt,
      smsResult.error,
      alertId,
    ]
  );

  if ([emailResult, pushResult, smsResult].some((result) => result.status === 'failed')) {
    return {
      delayMs: buildRetryDelayMs(job, ALERT_RETRY_DELAYS_MS),
      error: 'Alert delivery still has failed channels.',
      outcome: 'retry',
    };
  }

  return { outcome: 'completed' };
}

async function processTripShareDelivery(store, job) {
  const payload = parsePayload(job.payload_json);
  const shareId = String(payload.shareId || '').trim();

  if (!shareId) {
    return { outcome: 'completed' };
  }

  const share = await store.get('SELECT * FROM trip_shares WHERE id = ?', [shareId]);

  if (!share) {
    return { outcome: 'completed' };
  }

  if (share.status === 'revoked') {
    await store.run(
      `
        UPDATE trip_shares
        SET
          delivery_status = 'skipped',
          updated_at = ?
        WHERE id = ?
      `,
      [now(), share.id]
    );
    return { outcome: 'completed' };
  }

  const subject =
    String(payload.subject || '').trim() || 'Bedriva trip share notification';
  const body = String(payload.body || '').trim();

  const emailResult =
    share.email_status === 'sent'
      ? createStoredChannelResult(share.email_status, share.email_sent_at, share.email_error)
      : await safeChannelSend(
          () =>
            sendEmail({
              body,
              subject,
              to: share.contact_email || '',
            }),
          'Trip share email delivery failed.'
        );
  const smsResult =
    share.sms_status === 'sent'
      ? createStoredChannelResult(share.sms_status, share.sms_sent_at, share.sms_error)
      : await safeChannelSend(
          () =>
            sendSms({
              body,
              to: share.contact_phone || '',
            }),
          'Trip share SMS delivery failed.'
        );
  const deliveryStatus = computeOverallAlertStatus([emailResult.status, smsResult.status]);

  await store.run(
    `
      UPDATE trip_shares
      SET
        delivery_status = ?,
        email_status = ?,
        email_sent_at = ?,
        email_error = ?,
        sms_status = ?,
        sms_sent_at = ?,
        sms_error = ?,
        updated_at = ?
      WHERE id = ?
    `,
    [
      deliveryStatus,
      emailResult.status,
      emailResult.sentAt,
      emailResult.error,
      smsResult.status,
      smsResult.sentAt,
      smsResult.error,
      now(),
      share.id,
    ]
  );

  if ([emailResult, smsResult].some((result) => result.status === 'failed')) {
    return {
      delayMs: buildRetryDelayMs(job, SHARE_RETRY_DELAYS_MS),
      error: 'Trip share delivery still has failed channels.',
      outcome: 'retry',
    };
  }

  return { outcome: 'completed' };
}

async function processReceiptIssue(store, job) {
  const payload = parsePayload(job.payload_json);
  const paymentId = String(payload.paymentId || '').trim();

  if (!paymentId) {
    return { outcome: 'completed' };
  }

  const payment = await store.get('SELECT * FROM payments WHERE id = ?', [paymentId]);

  if (!payment) {
    return { outcome: 'completed' };
  }

  if (payment.status !== 'confirmed') {
    if (
      (payment.status === 'verificationPending' || payment.status === 'created') &&
      Number(job.attempt_count) < Number(job.max_attempts)
    ) {
      return {
        delayMs: buildRetryDelayMs(job, RECEIPT_RETRY_DELAYS_MS),
        error: 'Receipt cannot be issued before payment confirmation.',
        outcome: 'retry',
      };
    }

    return { outcome: 'completed' };
  }

  const request = await store.get('SELECT * FROM ride_requests WHERE id = ?', [payment.request_id]);
  const customer = request
    ? await store.get('SELECT * FROM customers WHERE id = ?', [request.customer_id])
    : null;
  const driver = request
    ? await store.get('SELECT * FROM drivers WHERE id = ?', [request.driver_id])
    : null;
  const receiptNumber =
    payment.receipt_number ||
    generateReceiptNumber(payment.method === 'cash' ? 'BDV-CASH' : 'BDV-MPESA');
  const issuedAt = payment.receipt_issued_at || payment.verified_at || payment.confirmed_at || now();
  const hadReceiptIssuedAt = Boolean(payment.receipt_issued_at);

  await store.run(
    `
      UPDATE payments
      SET
        receipt_number = COALESCE(receipt_number, ?),
        receipt_issued_at = COALESCE(receipt_issued_at, ?)
      WHERE id = ?
    `,
    [receiptNumber, issuedAt, payment.id]
  );

  if (!hadReceiptIssuedAt && customer && driver && request) {
    await insertAlertRecord(store, {
      body: `Receipt ${receiptNumber} is now issued for your Bedriva trip with ${driver.full_name} from ${request.pickup_name} to ${request.destination_name}.`,
      kind: 'payment',
      phone: customer.phone,
      recipientId: customer.id,
      recipientRole: 'customer',
      subject: 'Bedriva receipt issued',
      to: customer.email,
    });
  }

  return { outcome: 'completed' };
}

async function processPayoutSettlement(store, job) {
  const payload = parsePayload(job.payload_json);
  const payoutId = String(payload.payoutId || '').trim();

  if (!payoutId) {
    return { outcome: 'completed' };
  }

  const payout = await store.get('SELECT * FROM payouts WHERE id = ?', [payoutId]);

  if (!payout || payout.status === 'paid' || payout.status === 'cancelled') {
    return { outcome: 'completed' };
  }

  if (payout.method !== 'mpesa-settlement') {
    return { outcome: 'completed' };
  }

  if (payout.status === 'pending') {
    const updatedAt = now();
    const note = appendNote(
      payout.notes,
      'Settlement queued by the Bedriva background worker for finance review.'
    );

    await store.run(
      `
        UPDATE payouts
        SET
          status = 'processing',
          notes = ?,
          updated_at = ?
        WHERE id = ?
      `,
      [note, updatedAt, payout.id]
    );

    const driver = await store.get('SELECT * FROM drivers WHERE id = ?', [payout.driver_id]);

    if (driver) {
      await insertAlertRecord(store, {
        body: `Bedriva moved payout ${payout.reference} into processing. Settlement is now being handled in the background.`,
        kind: 'payment',
        phone: driver.phone,
        recipientId: driver.id,
        recipientRole: 'driver',
        subject: 'Payout settlement started',
        to: driver.email,
      });
    }
  }

  return { outcome: 'completed' };
}

async function processJob(store, job) {
  switch (job.type) {
    case JOB_TYPES.ALERT_DELIVERY:
      return processAlertDelivery(store, job);
    case JOB_TYPES.PAYOUT_SETTLEMENT:
      return processPayoutSettlement(store, job);
    case JOB_TYPES.RECEIPT_ISSUE:
      return processReceiptIssue(store, job);
    case JOB_TYPES.TRIP_SHARE_DELIVERY:
      return processTripShareDelivery(store, job);
    default:
      return {
        error: `Unsupported background job type: ${job.type}`,
        outcome: 'retry',
      };
  }
}

function createBackgroundJobWorker({ batchSize = 8, logger = console, pollIntervalMs = 250 } = {}) {
  const store = createStore();
  let isRunning = false;
  let isStopping = false;
  let timer = null;
  let stopPromise = null;

  async function initialize() {
    await store.exec('PRAGMA busy_timeout = 2000;');
  }

  function scheduleNext(delayMs = pollIntervalMs) {
    if (isStopping) {
      return;
    }

    timer = setTimeout(() => {
      void tick();
    }, delayMs);

    if (typeof timer.unref === 'function') {
      timer.unref();
    }
  }

  async function tick() {
    if (isRunning || isStopping) {
      return;
    }

    isRunning = true;

    try {
      await requeueStaleJobs(store);

      for (let processed = 0; processed < batchSize && !isStopping; processed += 1) {
        const job = await claimNextJob(store);

        if (!job) {
          break;
        }

        try {
          const result = await processJob(store, job);

          if (result?.outcome === 'retry') {
            await requeueJob(store, job, result);
          } else {
            await completeJob(store, job.id);
          }
        } catch (error) {
          await markJobFailed(store, job, error);
          logger.error('Background job failed', {
            error: buildFailureMessage(error, 'Unknown background job failure.'),
            jobId: job.id,
            type: job.type,
          });
        }
      }
    } catch (error) {
      logger.error('Background job worker tick failed', buildFailureMessage(error, 'Worker tick failed.'));
    } finally {
      isRunning = false;

      if (!isStopping) {
        scheduleNext();
      }
    }
  }

  return {
    async start() {
      await initialize();
      scheduleNext(50);
    },
    async stop() {
      if (stopPromise) {
        return stopPromise;
      }

      isStopping = true;

      if (timer) {
        clearTimeout(timer);
        timer = null;
      }

      stopPromise = (async () => {
        while (isRunning) {
          await new Promise((resolve) => setTimeout(resolve, 25));
        }

        await store.close();
      })();

      return stopPromise;
    },
  };
}

module.exports = {
  JOB_TYPES,
  createBackgroundJobWorker,
};
