const r = require("express").Router();
const pool = require("../db");
const { auth, requireRole, audit } = require("../auth");

// Offender submits a dispute from the secure link (must know the ID number on the ticket)
r.post("/public/ticket/:token/dispute", async (req, res) => {
  const { id_number, statement } = req.body || {};
  if (!statement || statement.trim().length < 10 || statement.length > 3000) return res.status(400).json({ error: "Please explain your dispute (at least 10 characters)" });
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const t = (await c.query("SELECT id, county_id, status, offender_id_number FROM tickets WHERE access_token=$1 FOR UPDATE", [req.params.token])).rows[0];
    if (!t || String(id_number || "").trim() !== t.offender_id_number) { await c.query("ROLLBACK"); return res.status(403).json({ error: "Details do not match" }); }
    if (t.status !== "issued") { await c.query("ROLLBACK"); return res.status(409).json({ error: "This notice can no longer be disputed" }); }
    const d = await c.query("INSERT INTO disputes (county_id, ticket_id, statement) VALUES ($1,$2,$3) RETURNING id", [t.county_id, t.id, statement.trim()]);
    await c.query("UPDATE tickets SET status='disputed' WHERE id=$1", [t.id]);
    await c.query("INSERT INTO dispute_history (dispute_id, county_id, action, note) VALUES ($1,$2,'submitted',$3)", [d.rows[0].id, t.county_id, statement.trim()]);
    await c.query("COMMIT");
    await audit({ id: null, countyId: t.county_id }, "dispute_submitted", "dispute", d.rows[0].id, { status: "issued" }, { status: "disputed" });
    res.status(201).json({ ok: true });
  } catch (e) { await c.query("ROLLBACK"); res.status(500).json({ error: "Server error" }); }
  finally { c.release(); }
});

// County staff list (own county only)
r.get("/dispute-cases", auth, requireRole("county_admin", "legal_officer"), async (req, res) => {
  try {
    const q = await pool.query(`SELECT d.id, t.ticket_no, t.offender_name, t.offence_name AS offence, t.penalty_amount AS penalty, d.status, d.statement,
      to_char(d.submitted_at,'YYYY-MM-DD HH24:MI') AS submitted_at FROM disputes d JOIN tickets t ON t.id=d.ticket_id WHERE d.county_id=$1 ORDER BY d.id DESC`, [req.user.countyId]);
    res.json(q.rows);
  } catch (e) { res.status(500).json({ error: "Server error" }); }
});

r.get("/dispute-cases/:id", auth, requireRole("county_admin", "legal_officer"), async (req, res) => {
  try {
    const q = await pool.query(`SELECT h.action, h.note, u.name AS actor, to_char(h.created_at,'YYYY-MM-DD HH24:MI') AS created_at
      FROM dispute_history h LEFT JOIN users u ON u.id=h.actor_id WHERE h.dispute_id=$1 AND h.county_id=$2 ORDER BY h.id`, [req.params.id, req.user.countyId]);
    res.json(q.rows);
  } catch (e) { res.status(500).json({ error: "Server error" }); }
});

// Only the legal officer decides. Every step needs a note except starting the review.
const T = {
  start_review: { from: ["submitted", "info_requested"], to: "under_review" },
  request_info: { from: ["under_review"], to: "info_requested", note: true },
  uphold: { from: ["under_review"], to: "ticket_upheld", ticket: "issued", note: true },
  cancel: { from: ["under_review"], to: "ticket_cancelled", ticket: "cancelled", note: true },
  refer: { from: ["under_review"], to: "referred", note: true },
};
r.post("/dispute-cases/:id/:action", auth, requireRole("legal_officer"), async (req, res) => {
  const t = T[req.params.action];
  const note = ((req.body || {}).note || "").trim();
  if (!t) return res.status(400).json({ error: "Unknown action" });
  if (t.note && note.length < 5) return res.status(400).json({ error: "A written reason is required" });
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const d = (await c.query("SELECT id, ticket_id, status FROM disputes WHERE id=$1 AND county_id=$2 FOR UPDATE", [req.params.id, req.user.countyId])).rows[0];
    if (!d) { await c.query("ROLLBACK"); return res.status(404).json({ error: "Not found" }); }
    if (!t.from.includes(d.status)) { await c.query("ROLLBACK"); return res.status(409).json({ error: "Wrong stage for this action" }); }
    await c.query("UPDATE disputes SET status=$1 WHERE id=$2", [t.to, d.id]);
    if (t.ticket) await c.query("UPDATE tickets SET status=$1 WHERE id=$2", [t.ticket, d.ticket_id]);
    await c.query("INSERT INTO dispute_history (dispute_id, county_id, action, note, actor_id) VALUES ($1,$2,$3,$4,$5)", [d.id, req.user.countyId, req.params.action, note || null, req.user.id]);
    await c.query("COMMIT");
    await audit(req.user, "dispute_" + req.params.action, "dispute", d.id, { status: d.status }, { status: t.to });
    res.json({ ok: true, status: t.to });
  } catch (e) { await c.query("ROLLBACK"); res.status(500).json({ error: "Server error" }); }
  finally { c.release(); }
});
module.exports = r;