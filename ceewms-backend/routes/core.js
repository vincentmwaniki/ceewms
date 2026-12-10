const r = require("express").Router();
const bcrypt = require("bcryptjs"), jwt = require("jsonwebtoken"), pool = require("../db");
const { auth, requireRole, countyRoles, audit } = require("../auth");
const fail = (res) => res.status(500).json({ error: "Server error" });

r.post("/auth/login", async (req, res) => {
  const { identifier, password } = req.body || {};
  if (!identifier || !password) return res.status(400).json({ error: "Missing fields" });
  try {
    const q = await pool.query(`SELECT u.*, c.name AS county_name, c.status AS county_status FROM users u LEFT JOIN counties c ON c.id = u.county_id
      WHERE (u.email = $1 OR u.phone = $1) AND u.status = 'active'`, [identifier.toLowerCase()]);
    const u = q.rows[0];
    if (!u || !(await bcrypt.compare(password, u.password_hash))) return res.status(401).json({ error: "Invalid credentials" });
    if (u.county_id && u.county_status !== "active") return res.status(403).json({ error: "County is suspended" });
    const token = jwt.sign({ id: u.id, role: u.role, countyId: u.county_id }, process.env.JWT_SECRET, { expiresIn: "8h" });
    await audit({ id: u.id, countyId: u.county_id }, "login", "user", u.id);
    res.json({ token, user: { name: u.name, role: u.role, countyName: u.county_name, ward: u.ward } });
  } catch (e) { fail(res); }
});

r.get("/counties", auth, async (req, res) => {
  try {
    const q = req.user.role === "national_admin" ? await pool.query("SELECT id, code, name, status FROM counties ORDER BY code")
      : await pool.query("SELECT id, code, name, status FROM counties WHERE id = $1", [req.user.countyId]);
    res.json(q.rows);
  } catch (e) { fail(res); }
});

r.get("/users", auth, requireRole("national_admin", "county_admin"), async (req, res) => {
  try {
    const nat = req.user.role === "national_admin";
    const q = await pool.query(`SELECT u.id, u.name, u.email, u.role, u.status, c.name AS county FROM users u LEFT JOIN counties c ON c.id = u.county_id
      WHERE ($1::boolean OR u.county_id = $2) AND ($3::text IS NULL OR u.role = $3) ORDER BY u.id`, [nat, req.user.countyId, req.query.role || null]);
    res.json(q.rows);
  } catch (e) { fail(res); }
});

r.get("/audit-logs", auth, requireRole("national_admin", "county_admin", "legal_officer"), async (req, res) => {
  try {
    const nat = req.user.role === "national_admin";
    const q = await pool.query(`SELECT to_char(a.created_at,'YYYY-MM-DD HH24:MI') AS created_at, u.name AS "user", a.action, concat_ws(' ', a.record_type, a.record_id) AS record
      FROM audit_logs a LEFT JOIN users u ON u.id = a.user_id WHERE ($1::boolean OR a.county_id = $2) ORDER BY a.id DESC LIMIT 300`, [nat, req.user.countyId]);
    res.json(q.rows);
  } catch (e) { fail(res); }
});

// Aggregated counts only. No personal data.
r.get("/analytics/national", auth, requireRole("national_admin"), async (req, res) => {
  try {
    const q = await pool.query(`SELECT c.name AS county, count(t.id)::int AS tickets, (count(t.id) FILTER (WHERE t.status='paid'))::int AS paid,
      (count(t.id) FILTER (WHERE t.status='issued'))::int AS outstanding FROM counties c LEFT JOIN tickets t ON t.county_id = c.id GROUP BY c.id ORDER BY c.code`);
    res.json(q.rows);
  } catch (e) { fail(res); }
});

// Read-only lists for modules whose workflows come later. Always filtered by the county in the token.
const A = "county_admin";
const lists = {
  "/payments": [[A, "finance"], "SELECT p.reference, t.ticket_no, p.amount, p.status, p.reconciled, p.created_by FROM payments p LEFT JOIN tickets t ON t.id=p.ticket_id WHERE p.county_id=$1 ORDER BY p.id DESC"],
  "/cwo": [[A, "cwo_supervisor", "officer"], "SELECT t.ticket_no, o.required_hours, o.completed_hours, o.status, o.created_by FROM cwo_orders o JOIN tickets t ON t.id=o.ticket_id WHERE o.county_id=$1 ORDER BY o.id DESC"],
  "/disputes": [[A, "legal_officer"], "SELECT t.ticket_no, d.status, to_char(d.submitted_at,'YYYY-MM-DD') AS submitted_at, d.created_by FROM disputes d JOIN tickets t ON t.id=d.ticket_id WHERE d.county_id=$1 ORDER BY d.id DESC"],
  "/reports": [[A, "waste_officer"], "SELECT category, ward, status, to_char(created_at,'YYYY-MM-DD') AS created_at, created_by FROM community_reports WHERE county_id=$1 ORDER BY id DESC"],
  "/waste/categories": [[A, "waste_officer"], "SELECT name, bin_colour, schedule, created_by FROM waste_categories WHERE county_id=$1 ORDER BY id"],
  "/inspections": [[A, "waste_officer", "officer"], "SELECT site_type, ward, result, date, created_by FROM inspections WHERE county_id=$1 ORDER BY id DESC"],
  "/notifications": [[A, "officer"], "SELECT to_char(created_at,'YYYY-MM-DD HH24:MI') AS created_at, message, user_id AS created_by FROM notifications WHERE county_id=$1 ORDER BY id DESC"],
  "/wards": [[A], "SELECT w.name, s.name AS sub_county, NULL::int AS created_by FROM wards w JOIN sub_counties s ON s.id=w.sub_county_id WHERE w.county_id=$1 ORDER BY s.name, w.name"],
};
for (const [path, [roles, sql]] of Object.entries(lists)) {
  r.get(path, auth, requireRole(...roles), async (req, res) => {
    try {
      const own = req.user.role === "officer";
      const q = await pool.query(`SELECT * FROM (${sql}) s ${own ? "WHERE s.created_by = $2" : ""}`, own ? [req.user.countyId, req.user.id] : [req.user.countyId]);
      res.json(q.rows.map(({ created_by, ...x }) => x));
    } catch (e) { fail(res); }
  });
}
module.exports = r;
