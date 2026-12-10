const r = require("express").Router();
const upload = require("../upload");
const fs = require("fs");
const MAX_ACC = Number(process.env.MAX_GPS_ACCURACY_M || 100);
const crypto = require("crypto");
const pool = require("../db");
const { auth, requireRole, audit } = require("../auth");
const fail = (res, e) => { console.error(e.message); res.status(500).json({ error: "Server error" }); };
const categories = ["illegal_dumping", "uncollected_waste", "littering_hotspot", "overflowing_bin", "blocked_drainage", "improper_disposal", "other"];
const statuses = ["assigned", "investigating", "action_taken", "resolved"];
const hits = {};

r.get("/public/counties", async (req, res) => {
  try { res.json((await pool.query("SELECT id, name FROM counties WHERE status='active' ORDER BY name")).rows); } catch (e) { fail(res, e); }
});

r.post("/citizen/reports", auth, requireRole("citizen"), upload.array("evidence", 6), async (req, res) => {
  const files = req.files || [];
  const cleanup = () => files.forEach((f) => fs.unlink(f.path, () => {}));
  const b = req.body || {};
  const now = Date.now(), key = "u" + req.user.id;
  hits[key] = (hits[key] || []).filter((t) => now - t < 3600000);
  if (hits[key].length >= 5) { cleanup(); return res.status(429).json({ error: "Too many reports. Try again later." }); }
  const desc = String(b.description || "").trim();
  const lat = Number(b.lat), lng = Number(b.lng), acc = Number(b.accuracy);
  if (!categories.includes(b.category) || desc.length < 10 || desc.length > 2000 || !Number.isInteger(Number(b.county_id))) { cleanup(); return res.status(400).json({ error: "Check the county, category and description" }); }
  if (!files.length) { cleanup(); return res.status(400).json({ error: "At least one photo or video is required" }); }
  if (!(b.lat && b.lng && lat >= -5 && lat <= 5.5 && lng >= 33.5 && lng <= 42) || !(acc > 0 && acc <= MAX_ACC)) { cleanup(); return res.status(400).json({ error: "The exact GPS location is required (accuracy must be within " + MAX_ACC + " m)" }); }
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const county = (await c.query("SELECT id FROM counties WHERE id=$1 AND status='active'", [b.county_id])).rows[0];
    if (!county) { await c.query("ROLLBACK"); cleanup(); return res.status(400).json({ error: "County not found" }); }
    const email = (await c.query("SELECT email FROM users WHERE id=$1", [req.user.id])).rows[0].email;
    const code = "RPT-" + crypto.randomBytes(4).toString("hex").toUpperCase();
    const ins = await c.query(`INSERT INTO community_reports (county_id, category, ward, description, latitude, longitude, gps_accuracy_m, tracking_code, contact_email, created_by)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`, [county.id, b.category, String(b.ward || "").slice(0, 100) || null, desc, lat, lng, acc, code, email, req.user.id]);
    for (const f of files) await c.query("INSERT INTO report_evidence (county_id, report_id, file_path, mime) VALUES ($1,$2,$3,$4)", [county.id, ins.rows[0].id, f.path, f.mimetype]);
    await c.query("INSERT INTO report_updates (report_id, county_id, status, note) VALUES ($1,$2,'submitted','Report received')", [ins.rows[0].id, county.id]);
    await c.query("COMMIT");
    hits[key].push(now);
    await audit({ id: req.user.id, countyId: county.id }, "report_submitted", "report", ins.rows[0].id);
    res.status(201).json({ tracking_code: code });
  } catch (e) { await c.query("ROLLBACK"); cleanup(); fail(res, e); }
  finally { c.release(); }
});
// Public tracking: no personal data
r.get("/public/reports/:code", async (req, res) => {
  try {
    const rep = (await pool.query(`SELECT r.id, c.name AS county, r.category, r.status, to_char(r.created_at,'YYYY-MM-DD') AS created_at
      FROM community_reports r JOIN counties c ON c.id=r.county_id WHERE r.tracking_code=$1`, [req.params.code.trim().toUpperCase()])).rows[0];
    if (!rep) return res.status(404).json({ error: "Report not found" });
    const ups = (await pool.query("SELECT status, note, to_char(created_at,'YYYY-MM-DD HH24:MI') AS created_at FROM report_updates WHERE report_id=$1 ORDER BY id", [rep.id])).rows;
    const { id, ...safe } = rep;
    res.json({ ...safe, updates: ups });
  } catch (e) { fail(res, e); }
});

const staff = ["county_admin", "waste_officer"];
r.get("/report-cases", auth, requireRole(...staff), async (req, res) => {
  try {
    const q = await pool.query(`SELECT id, tracking_code, category, ward, description, status, latitude, longitude, (SELECT count(*)::int FROM report_evidence e WHERE e.report_id=community_reports.id) AS evidence_count, to_char(created_at,'YYYY-MM-DD HH24:MI') AS created_at
      FROM community_reports WHERE county_id=$1 ORDER BY id DESC LIMIT 300`, [req.user.countyId]);
    res.json(q.rows);
  } catch (e) { fail(res, e); }
});

r.get("/report-cases/:id/updates", auth, requireRole(...staff), async (req, res) => {
  try {
    const q = await pool.query(`SELECT u.status, u.note, a.name AS actor, to_char(u.created_at,'YYYY-MM-DD HH24:MI') AS created_at
      FROM report_updates u LEFT JOIN users a ON a.id=u.actor_id WHERE u.report_id=$1 AND u.county_id=$2 ORDER BY u.id`, [req.params.id, req.user.countyId]);
    res.json(q.rows);
  } catch (e) { fail(res, e); }
});

r.post("/report-cases/:id/status", auth, requireRole(...staff), async (req, res) => {
  const { status, note } = req.body || {};
  const n = String(note || "").trim();
  if (!statuses.includes(status) || n.length < 5) return res.status(400).json({ error: "Choose a status and write a note (at least 5 characters)" });
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const rep = (await c.query("SELECT id, status FROM community_reports WHERE id=$1 AND county_id=$2 FOR UPDATE", [req.params.id, req.user.countyId])).rows[0];
    if (!rep) { await c.query("ROLLBACK"); return res.status(404).json({ error: "Not found" }); }
    if (rep.status === "resolved") { await c.query("ROLLBACK"); return res.status(409).json({ error: "This report is already resolved" }); }
    await c.query("UPDATE community_reports SET status=$1 WHERE id=$2", [status, rep.id]);
    await c.query("INSERT INTO report_updates (report_id, county_id, status, note, actor_id) VALUES ($1,$2,$3,$4,$5)", [rep.id, req.user.countyId, status, n, req.user.id]);
    await c.query("COMMIT");
    await audit(req.user, "report_" + status, "report", rep.id, { status: rep.status }, { status });
    res.json({ ok: true });
  } catch (e) { await c.query("ROLLBACK"); fail(res, e); }
  finally { c.release(); }
});
module.exports = r;