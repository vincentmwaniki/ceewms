const r = require("express").Router();
const path = require("path");
const pool = require("../db");
const { auth, requireRole, audit } = require("../auth");
const UP = path.resolve("uploads");
const fail = (res, e) => { console.error(e.message); res.status(500).json({ error: "Server error" }); };
const isNum = (x) => /^\d+$/.test(String(x));
const notFound = (res) => res.status(404).json({ error: "Not found" });

function send(res, row) {
  const abs = path.resolve(row.file_path);
  if (!abs.startsWith(UP + path.sep)) return notFound(res);
  res.set({ "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "sandbox" });
  res.type(row.mime || "application/octet-stream");
  res.sendFile(abs, (err) => { if (err && !res.headersSent) res.status(404).json({ error: "File missing" }); });
}

// Ticket evidence: county admin, legal officer, and the officer who issued the ticket
const T = ["county_admin", "legal_officer", "officer"];
const scope = "e.county_id=$2 AND ($3::boolean = false OR t.issued_by=$4)";

r.get("/tickets/:id/evidence", auth, requireRole(...T), async (req, res) => {
  if (!isNum(req.params.id)) return notFound(res);
  try {
    const q = await pool.query(`SELECT e.id, e.mime FROM ticket_evidence e JOIN tickets t ON t.id=e.ticket_id WHERE e.ticket_id=$1 AND ${scope} ORDER BY e.id`,
      [req.params.id, req.user.countyId, req.user.role === "officer", req.user.id]);
    res.json(q.rows);
  } catch (e) { fail(res, e); }
});

r.get("/evidence/ticket/:eid", auth, requireRole(...T), async (req, res) => {
  if (!isNum(req.params.eid)) return notFound(res);
  try {
    const row = (await pool.query(`SELECT e.file_path, e.mime FROM ticket_evidence e JOIN tickets t ON t.id=e.ticket_id WHERE e.id=$1 AND ${scope}`,
      [req.params.eid, req.user.countyId, req.user.role === "officer", req.user.id])).rows[0];
    if (!row) return notFound(res);
    await audit(req.user, "evidence_viewed", "ticket_evidence", req.params.eid);
    send(res, row);
  } catch (e) { fail(res, e); }
});

// Report evidence: county admin and waste officer
const R = ["county_admin", "waste_officer"];
r.get("/report-cases/:id/evidence", auth, requireRole(...R), async (req, res) => {
  if (!isNum(req.params.id)) return notFound(res);
  try {
    const q = await pool.query("SELECT id, mime FROM report_evidence WHERE report_id=$1 AND county_id=$2 ORDER BY id", [req.params.id, req.user.countyId]);
    res.json(q.rows);
  } catch (e) { fail(res, e); }
});

r.get("/evidence/report/:eid", auth, requireRole(...R), async (req, res) => {
  if (!isNum(req.params.eid)) return notFound(res);
  try {
    const row = (await pool.query("SELECT file_path, mime FROM report_evidence WHERE id=$1 AND county_id=$2", [req.params.eid, req.user.countyId])).rows[0];
    if (!row) return notFound(res);
    await audit(req.user, "evidence_viewed", "report_evidence", req.params.eid);
    send(res, row);
  } catch (e) { fail(res, e); }
});
module.exports = r;