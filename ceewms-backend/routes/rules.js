const r = require("express").Router();
const pool = require("../db");
const { auth, requireRole, countyRoles, audit } = require("../auth");
const fail = (res) => res.status(500).json({ error: "Server error" });
const A = "county_admin";

r.get("/rules", auth, requireRole(...countyRoles), async (req, res) => {
  try {
    const active = req.query.active === "1";
    const q = await pool.query(`SELECT ${active ? "DISTINCT ON (r.id)" : ""} r.id, v.id AS version_id, r.offence_name AS offence, v.penalty_amount AS penalty,
      v.cwo_hours, v.version_no AS version, v.status, v.effective_date FROM county_enforcement_rules r JOIN enforcement_rule_versions v ON v.rule_id = r.id
      WHERE r.county_id = $1 ${active ? "AND v.status='published' AND v.effective_date <= CURRENT_DATE" : ""} ORDER BY r.id, v.version_no DESC`, [req.user.countyId]);
    res.json(q.rows);
  } catch (e) { fail(res); }
});

r.post("/rules", auth, requireRole(A), async (req, res) => {
  const { offence, classification, description, penalty, cwo_hours, legal_reference, effective_date } = req.body || {};
  if (!offence || penalty === undefined || Number(penalty) < 0 || !legal_reference) return res.status(400).json({ error: "Offence, penalty and legal reference are required" });
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const rule = await c.query("INSERT INTO county_enforcement_rules (county_id, offence_name, classification, description, created_by) VALUES ($1,$2,$3,$4,$5) RETURNING id",
      [req.user.countyId, offence, classification || null, description || null, req.user.id]);
    const v = await c.query(`INSERT INTO enforcement_rule_versions (rule_id, county_id, version_no, penalty_amount, cwo_hours, legal_reference, effective_date, created_by)
      VALUES ($1,$2,1,$3,$4,$5,$6,$7) RETURNING id`, [rule.rows[0].id, req.user.countyId, penalty, cwo_hours || null, legal_reference, effective_date || null, req.user.id]);
    await c.query("COMMIT");
    await audit(req.user, "rule_draft_created", "rule_version", v.rows[0].id, null, { offence, penalty, cwo_hours, legal_reference });
    res.status(201).json({ id: rule.rows[0].id });
  } catch (e) { await c.query("ROLLBACK"); res.status(e.code === "23505" ? 409 : 500).json({ error: e.code === "23505" ? "This offence already exists" : "Server error" }); }
  finally { c.release(); }
});

// CHANGE = new version. Old tickets keep the version they were issued under.
r.post("/rules/:ruleId/new-version", auth, requireRole(A), async (req, res) => {
  const { penalty, cwo_hours, legal_reference, effective_date } = req.body || {};
  if (penalty === undefined || Number(penalty) < 0 || !legal_reference) return res.status(400).json({ error: "Penalty and legal reference are required" });
  try {
    const rule = await pool.query("SELECT id FROM county_enforcement_rules WHERE id=$1 AND county_id=$2", [req.params.ruleId, req.user.countyId]);
    if (!rule.rows[0]) return res.status(404).json({ error: "Not found" });
    const open = await pool.query("SELECT 1 FROM enforcement_rule_versions WHERE rule_id=$1 AND status IN ('draft','in_review','approved')", [req.params.ruleId]);
    if (open.rows[0]) return res.status(409).json({ error: "A newer version is already waiting for approval" });
    const last = (await pool.query("SELECT version_no, penalty_amount FROM enforcement_rule_versions WHERE rule_id=$1 ORDER BY version_no DESC LIMIT 1", [req.params.ruleId])).rows[0];
    const v = await pool.query(`INSERT INTO enforcement_rule_versions (rule_id, county_id, version_no, penalty_amount, cwo_hours, legal_reference, effective_date, created_by)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`, [req.params.ruleId, req.user.countyId, last.version_no + 1, penalty, cwo_hours || null, legal_reference, effective_date || null, req.user.id]);
    await audit(req.user, "rule_new_version", "rule_version", v.rows[0].id, { version: last.version_no, penalty: last.penalty_amount }, { version: last.version_no + 1, penalty, legal_reference });
    res.status(201).json({ id: v.rows[0].id });
  } catch (e) { fail(res); }
});

r.post("/rules/:ruleId/retire", auth, requireRole(A), async (req, res) => {
  try {
    const q = await pool.query("UPDATE enforcement_rule_versions SET status='retired' WHERE rule_id=$1 AND county_id=$2 AND status='published' RETURNING id", [req.params.ruleId, req.user.countyId]);
    if (!q.rowCount) return res.status(404).json({ error: "No published version to deactivate" });
    await audit(req.user, "rule_retired", "rule", req.params.ruleId, { status: "published" }, { status: "retired" });
    res.json({ ok: true });
  } catch (e) { fail(res); }
});

r.delete("/rules/versions/:id", auth, requireRole(A), async (req, res) => {
  try {
    const v = (await pool.query("SELECT * FROM enforcement_rule_versions WHERE id=$1 AND county_id=$2", [req.params.id, req.user.countyId])).rows[0];
    if (!v) return res.status(404).json({ error: "Not found" });
    if (v.status !== "draft") return res.status(409).json({ error: "Only drafts can be deleted" });
    await pool.query("DELETE FROM enforcement_rule_versions WHERE id=$1", [v.id]);
    if (!(await pool.query("SELECT 1 FROM enforcement_rule_versions WHERE rule_id=$1 LIMIT 1", [v.rule_id])).rows[0]) await pool.query("DELETE FROM county_enforcement_rules WHERE id=$1", [v.rule_id]);
    await audit(req.user, "rule_draft_deleted", "rule_version", v.id, { penalty: v.penalty_amount, legal_reference: v.legal_reference });
    res.json({ ok: true });
  } catch (e) { fail(res); }
});

r.get("/rules/approvals", auth, requireRole(A, "legal_officer"), async (req, res) => {
  try {
    const q = await pool.query(`SELECT v.id, r.offence_name AS offence, v.version_no AS version, v.penalty_amount AS penalty, v.status AS stage, v.legal_reference, v.effective_date, u.name AS created_by
      FROM enforcement_rule_versions v JOIN county_enforcement_rules r ON r.id=v.rule_id LEFT JOIN users u ON u.id=v.created_by
      WHERE v.county_id=$1 AND v.status IN ('draft','in_review','approved') ORDER BY v.id DESC`, [req.user.countyId]);
    res.json(q.rows);
  } catch (e) { fail(res); }
});

const T = { submit: ["draft", "in_review", [A]], approve: ["in_review", "approved", ["legal_officer"]], reject: ["in_review", "draft", ["legal_officer"]], publish: ["approved", "published", [A]] };
r.post("/rules/versions/:id/:action", auth, async (req, res) => {
  const t = T[req.params.action];
  if (!t) return res.status(400).json({ error: "Unknown action" });
  if (!t[2].includes(req.user.role)) return res.status(403).json({ error: "Not allowed" });
  try {
    const v = (await pool.query("SELECT * FROM enforcement_rule_versions WHERE id=$1 AND county_id=$2", [req.params.id, req.user.countyId])).rows[0];
    if (!v) return res.status(404).json({ error: "Not found" });
    if (v.status !== t[0]) return res.status(409).json({ error: "Wrong stage for this action" });
    if (req.params.action === "approve" && v.created_by === req.user.id) return res.status(403).json({ error: "You cannot approve a rule you created" });
    if (req.params.action === "publish" && !v.effective_date) return res.status(400).json({ error: "Set an effective date before publishing" });
    await pool.query(`UPDATE enforcement_rule_versions SET status=$1::text, approved_by = CASE WHEN $1::text='approved' THEN $2::int ELSE approved_by END,
      approved_at = CASE WHEN $1::text='approved' THEN now() ELSE approved_at END WHERE id=$3`, [t[1], req.user.id, v.id]);
    await audit(req.user, "rule_" + req.params.action, "rule_version", v.id, { status: v.status }, { status: t[1] });
    res.json({ ok: true, status: t[1] });
  } catch (e) { fail(res); }
});
module.exports = r;
