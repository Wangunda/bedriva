require('dotenv').config({ quiet: true });

const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001;
const BEDRIVA_API_URL = process.env.BEDRIVA_API_URL || 'http://localhost:4000/api';

// ── Middleware ────────────────────────────────────────────────
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ── Proxy helper ──────────────────────────────────────────────
async function proxyToBackend(path, options = {}) {
  const url = `${BEDRIVA_API_URL}${path}`;
  const res = await fetch(url, options);
  const contentType = res.headers.get('content-type') || '';
  let data;
  if (contentType.includes('application/json')) {
    data = await res.json();
  } else {
    const text = await res.text();
    try { data = JSON.parse(text); } catch { data = { message: text }; }
  }
  return { status: res.status, data };
}

// ── Routes ────────────────────────────────────────────────────

// Redirect root to login
app.get('/', (req, res) => {
  res.redirect('/login.html');
});

// Login — POST /api/login
app.post('/api/login', async (req, res) => {
  try {
    const { phone, pin } = req.body;
    const { status, data } = await proxyToBackend('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'admin', phone, pin }),
    });
    return res.status(status).json(data);
  } catch (err) {
    return res.status(502).json({ error: 'Backend unreachable', details: err.message });
  }
});

// Bootstrap — GET /api/bootstrap
app.get('/api/bootstrap', async (req, res) => {
  try {
    const authHeader = req.headers['authorization'] || '';
    const { status, data } = await proxyToBackend('/bootstrap', {
      method: 'GET',
      headers: { 'Content-Type': 'application/json', 'Authorization': authHeader },
    });
    return res.status(status).json(data);
  } catch (err) {
    return res.status(502).json({ error: 'Backend unreachable', details: err.message });
  }
});

// Driver verification — PATCH /api/admin/drivers/:driverId/verification
app.patch('/api/admin/drivers/:driverId/verification', async (req, res) => {
  try {
    const { driverId } = req.params;
    const authHeader = req.headers['authorization'] || '';
    const { status, data } = await proxyToBackend(`/admin/drivers/${driverId}/verification`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'Authorization': authHeader },
      body: JSON.stringify(req.body),
    });
    return res.status(status).json(data);
  } catch (err) {
    return res.status(502).json({ error: 'Backend unreachable', details: err.message });
  }
});

// Support reports — PATCH /api/admin/support-reports/:reportId
app.patch('/api/admin/support-reports/:reportId', async (req, res) => {
  try {
    const { reportId } = req.params;
    const authHeader = req.headers['authorization'] || '';
    const { status, data } = await proxyToBackend(`/admin/support-reports/${reportId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'Authorization': authHeader },
      body: JSON.stringify(req.body),
    });
    return res.status(status).json(data);
  } catch (err) {
    return res.status(502).json({ error: 'Backend unreachable', details: err.message });
  }
});

// Payouts — PATCH /api/admin/payouts/:payoutId
app.patch('/api/admin/payouts/:payoutId', async (req, res) => {
  try {
    const { payoutId } = req.params;
    const authHeader = req.headers['authorization'] || '';
    const { status, data } = await proxyToBackend(`/admin/payouts/${payoutId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'Authorization': authHeader },
      body: JSON.stringify(req.body),
    });
    return res.status(status).json(data);
  } catch (err) {
    return res.status(502).json({ error: 'Backend unreachable', details: err.message });
  }
});

// Alert retry — POST /api/admin/alerts/:alertId/retry
app.post('/api/admin/alerts/:alertId/retry', async (req, res) => {
  try {
    const { alertId } = req.params;
    const authHeader = req.headers['authorization'] || '';
    const { status, data } = await proxyToBackend(`/admin/alerts/${alertId}/retry`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': authHeader },
      body: JSON.stringify(req.body),
    });
    return res.status(status).json(data);
  } catch (err) {
    return res.status(502).json({ error: 'Backend unreachable', details: err.message });
  }
});

// Health check — GET /api/health
app.get('/api/health', async (req, res) => {
  try {
    const { status, data } = await proxyToBackend('/health', { method: 'GET' });
    return res.status(200).json({ adminDashboard: 'ok', backend: data, backendStatus: status });
  } catch (err) {
    return res.status(200).json({ adminDashboard: 'ok', backend: 'unreachable', error: err.message });
  }
});

// SPA fallback — serve login.html for any unmatched GET
app.get('*splat', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

// ── Start (local dev) ─────────────────────────────────────────
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Bedriva Admin Dashboard running at http://localhost:${PORT}`);
    console.log(`Proxying API requests to: ${BEDRIVA_API_URL}`);
  });
}

module.exports = app;
