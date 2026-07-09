const express = require('express');
const pool = require('../db');
const { requireAuth } = require('../middleware/auth');
const router = express.Router();

router.use(requireAuth);

// ── CLIENTS ──────────────────────────────────────────────

router.get('/clients', async (req, res) => {
  try {
    const clients = await pool.query(
      'SELECT * FROM clients WHERE user_id = $1 ORDER BY created_at DESC',
      [req.session.userId]
    );
    // For each client, get appointments and closes
    const data = await Promise.all(clients.rows.map(async (c) => {
      const appts = await pool.query(
        'SELECT * FROM appointments WHERE client_id = $1 ORDER BY logged_at DESC',
        [c.id]
      );
      const closes = await pool.query(
        'SELECT * FROM closes WHERE client_id = $1 ORDER BY logged_at DESC',
        [c.id]
      );
      return { ...c, appointments: appts.rows, closes: closes.rows };
    }));
    res.json({ clients: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/clients', async (req, res) => {
  const { name, niche, current_rate, ad_spend, leads, appts_showed } = req.body;
  try {
    const result = await pool.query(
      'INSERT INTO clients (user_id, name, niche, current_rate, ad_spend, leads, appts_showed) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *',
      [req.session.userId, name || 'New Client', niche || '', current_rate || 0, ad_spend || 0, leads || 0, appts_showed || 0]
    );
    res.json({ client: { ...result.rows[0], appointments: [], closes: [] } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/clients/:id', async (req, res) => {
  const { name, niche, current_rate, ad_spend, leads, appts_showed } = req.body;
  try {
    const result = await pool.query(
      `UPDATE clients SET 
        name = COALESCE($1, name),
        niche = COALESCE($2, niche),
        current_rate = COALESCE($3, current_rate),
        ad_spend = COALESCE($4, ad_spend),
        leads = COALESCE($5, leads),
        appts_showed = COALESCE($6, appts_showed),
        updated_at = NOW()
      WHERE id = $7 AND user_id = $8 RETURNING *`,
      [name, niche, current_rate, ad_spend, leads, appts_showed, req.params.id, req.session.userId]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Client not found' });
    res.json({ client: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/clients/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM clients WHERE id = $1 AND user_id = $2', [req.params.id, req.session.userId]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── APPOINTMENTS ──────────────────────────────────────────

router.post('/clients/:clientId/appointments', async (req, res) => {
  const { amount } = req.body;
  try {
    // Verify client belongs to user
    const client = await pool.query('SELECT id FROM clients WHERE id = $1 AND user_id = $2', [req.params.clientId, req.session.userId]);
    if (!client.rows[0]) return res.status(404).json({ error: 'Client not found' });
    const result = await pool.query(
      'INSERT INTO appointments (client_id, user_id, amount) VALUES ($1,$2,$3) RETURNING *',
      [req.params.clientId, req.session.userId, amount]
    );
    res.json({ appointment: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/appointments/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM appointments WHERE id = $1 AND user_id = $2', [req.params.id, req.session.userId]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── CLOSES ────────────────────────────────────────────────

router.post('/clients/:clientId/closes', async (req, res) => {
  const { amount, note } = req.body;
  try {
    const client = await pool.query('SELECT id FROM clients WHERE id = $1 AND user_id = $2', [req.params.clientId, req.session.userId]);
    if (!client.rows[0]) return res.status(404).json({ error: 'Client not found' });
    const result = await pool.query(
      'INSERT INTO closes (client_id, user_id, amount, note) VALUES ($1,$2,$3,$4) RETURNING *',
      [req.params.clientId, req.session.userId, amount, note || null]
    );
    res.json({ close: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/closes/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM closes WHERE id = $1 AND user_id = $2', [req.params.id, req.session.userId]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── CHART DATA ────────────────────────────────────────────

router.get('/chart-data', async (req, res) => {
  const { from, to, groupBy = 'day' } = req.query;
  try {
    const fromDate = from || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const toDate = to || new Date().toISOString();

    const truncMap = { day: 'day', week: 'week', month: 'month' };
    const trunc = truncMap[groupBy] || 'day';

    const apptData = await pool.query(`
      SELECT date_trunc($1, logged_at) as period, SUM(amount) as revenue, COUNT(*) as count
      FROM appointments WHERE user_id = $2 AND logged_at BETWEEN $3 AND $4
      GROUP BY period ORDER BY period ASC
    `, [trunc, req.session.userId, fromDate, toDate]);

    const closeData = await pool.query(`
      SELECT date_trunc($1, logged_at) as period, SUM(amount) as client_revenue, COUNT(*) as count
      FROM closes WHERE user_id = $2 AND logged_at BETWEEN $3 AND $4
      GROUP BY period ORDER BY period ASC
    `, [trunc, req.session.userId, fromDate, toDate]);

    const adData = await pool.query(`
      SELECT date_trunc($1, updated_at) as period, SUM(ad_spend) as ad_spend
      FROM clients WHERE user_id = $2 AND updated_at BETWEEN $3 AND $4
      GROUP BY period ORDER BY period ASC
    `, [trunc, req.session.userId, fromDate, toDate]);

    res.json({
      appointments: apptData.rows,
      closes: closeData.rows,
      adSpend: adData.rows
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
