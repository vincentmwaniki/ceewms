const r = require("express").Router();
const pool = require("../db");
const { auth, requireRole, audit } = require("../auth");
const fail = (res) => res.status(500).json({ error: "Server error" });

// Offender chooses corrective work instead of paying (secure link, ID number required)
r.post("/public/ticket/:token/cwo", async (req, res) => {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const t = (await c.query("SELECT id, county_id, status, cwo_hours, offender_id_number FROM tickets WHERE access_token=$1 FOR UPDATE", [req.params.token])).rows[0];
    if (!t || String((req.body || {}).id_number || "").trim() !== t.offender_id_number) { await c.query("ROLLBACK"); return res.status(403).json({ error: "Details do not match" }); }
    if (t.status !== "issued") { await c.query("ROLLBACK"); return res.status(409).json({ error: "This notice can no longer be changed" }); }
    if (!t.cwo_hours) { await c.query("ROLLBACK"); return res.status(400).json({ error: "Corrective work is not available for this offence" }); }
    const o = await c.query("INSERT INTO cwo_orders (county_id, ticket_id, required_hours) VALUES ($1,$2,$3) RETURNING id", [t.county_id, t.id, t.cwo_hours]);
    await c.query("UPDATE tickets SET status='cwo_active' WHERE id=$1", [t.id]);
    await c.query("COMMIT");
    await audit({ id: null, countyId: t.county_id }, "cwo_chosen", "cwo", o.rows[0].id, { status: "issued" }, { status: "cwo_active", hours: t.cwo_hours });
    res.status(201).json({ ok: true, hours: t.cwo_hours });
  } catch (e) { await c.query("ROLLBACK"); fail(res); }
  finally { c.release(); }
});

r.get("/cwo-orders", auth, requireRole("county_admin", "cwo_supervisor"), async (req, res) => {
  try {
    const q = await pool.query(`SELECT o.id, t.ticket_no, t.offender_name, t.offence_name AS offence, o.required_hours, o.completed_hours, o.status
      FROM cwo_orders o JOIN tickets t ON t.id=o.ticket_id WHERE o.county_id=$1 ORDER BY o.id DESC`, [req.user.countyId]);
    res.json(q.rows);
  } catch (e) { fail(res); }
});

r.get("/cwo-orders/:id/sessions", auth, requireRole("county_admin", "cwo_supervisor"), async (req, res) => {
  try {
    const q = await pool.query(`SELECT s.hours, s.work_date, s.location, s.note, u.name AS recorded_by FROM cwo_sessions s LEFT JOIN users u ON u.id=s.recorded_by
      WHERE s.cwo_id=$1 AND s.county_id=$2 ORDER BY s.id`, [req.params.id, req.user.countyId]);
    res.json(q.rows);
  } catch (e) { fail(res); }
});

// Supervisor records a work session
r.post("/cwo-orders/:id/sessions", auth, requireRole("cwo_supervisor"), async (req, res) => {
  const { hours, work_date, location, note } = req.body || {};
  if (!Number.isInteger(hours) || hours < 1 || hours > 12 || !/^\d{4}-\d{2}-\d{2}$/.test(work_date || "")) return res.status(400).json({ error: "Enter whole hours (1 to 12) and a date" });
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const o = (await c.query("SELECT id, required_hours, completed_hours, status FROM cwo_orders WHERE id=$1 AND county_id=$2 FOR UPDATE", [req.params.id, req.user.countyId])).rows[0];
    if (!o) { await c.query("ROLLBACK"); return res.status(404).json({ error: "Not found" }); }
    if (!["assigned", "in_progress"].includes(o.status)) { await c.query("ROLLBACK"); return res.status(409).json({ error: "This order is closed" }); }
    if ((await c.query("SELECT ($1::date <= CURRENT_DATE) AS ok", [work_date])).rows[0].ok !== true) { await c.query("ROLLBACK"); return res.status(400).json({ error: "The date cannot be in the future" }); }
    if (hours > o.required_hours - o.completed_hours) { await c.query("ROLLBACK"); return res.status(400).json({ error: "That is more than the remaining hours" }); }
    await c.query("INSERT INTO cwo_sessions (cwo_id, county_id, hours, work_date, location, note, recorded_by) VALUES ($1,$2,$3,$4,$5,$6,$7)",
      [o.id, req.user.countyId, hours, work_date, location || null, note || null, req.user.id]);
    await c.query("UPDATE cwo_orders SET completed_hours = completed_hours + $1, status='in_progress', supervisor_id=$2 WHERE id=$3", [hours, req.user.id, o.id]);
    await c.query("COMMIT");
    await audit(req.user, "cwo_hours_recorded", "cwo", o.id, { completed: o.completed_hours }, { completed: o.completed_hours + hours });
    res.status(201).json({ ok: true });
  } catch (e) { await c.query("ROLLBACK"); fail(res); }
  finally { c.release(); }
});

// Only the supervisor can close the order, and only when all hours are done
r.post("/cwo-orders/:id/verify", auth, requireRole("cwo_supervisor"), async (req, res) => {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const o = (await c.query("SELECT id, ticket_id, required_hours, completed_hours, status FROM cwo_orders WHERE id=$1 AND county_id=$2 FOR UPDATE", [req.params.id, req.user.countyId])).rows[0];
    if (!o) { await c.query("ROLLBACK"); return res.status(404).json({ error: "Not found" }); }
    if (!["assigned", "in_progress"].includes(o.status)) { await c.query("ROLLBACK"); return res.status(409).json({ error: "This order is closed" }); }
    if (o.completed_hours < o.required_hours) { await c.query("ROLLBACK"); return res.status(400).json({ error: "Not all hours are completed yet" }); }
    await c.query("UPDATE cwo_orders SET status='completed', verified_by=$1, verified_at=now() WHERE id=$2", [req.user.id, o.id]);
    await c.query("UPDATE tickets SET status='cwo_completed' WHERE id=$1", [o.ticket_id]);
    await c.query("COMMIT");
    await audit(req.user, "cwo_verified", "cwo", o.id, { status: o.status }, { status: "completed" });
    res.json({ ok: true });
  } catch (e) { await c.query("ROLLBACK"); fail(res); }
  finally { c.release(); }
});
module.exports = r;