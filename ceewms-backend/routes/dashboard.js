const r = require("express").Router();
const pool = require("../db");
const { auth, requireRole, countyRoles } = require("../auth");

r.get("/dashboard", auth, requireRole(...countyRoles), async (req, res) => {
  try {
    const own = req.user.role === "officer";
    const p = own ? [req.user.countyId, req.user.id] : [req.user.countyId];
    const where = "county_id=$1" + (own ? " AND issued_by=$2" : "");
    const day = "(issued_at AT TIME ZONE 'Africa/Nairobi')::date = (now() AT TIME ZONE 'Africa/Nairobi')::date";
    const month = "date_trunc('month', issued_at AT TIME ZONE 'Africa/Nairobi') = date_trunc('month', now() AT TIME ZONE 'Africa/Nairobi')";
    const s = (await pool.query(`SELECT
      count(*) FILTER (WHERE ${day})::int AS today,
      count(*) FILTER (WHERE ${month})::int AS this_month,
      count(*)::int AS total,
      count(*) FILTER (WHERE status='paid')::int AS paid,
      count(*) FILTER (WHERE status='issued')::int AS outstanding,
      count(*) FILTER (WHERE status='disputed')::int AS disputed,
      coalesce(sum(penalty_amount) FILTER (WHERE status <> 'cancelled'),0)::float AS assessed,
      coalesce(sum(penalty_amount) FILTER (WHERE status='paid'),0)::float AS collected,
      coalesce(sum(penalty_amount) FILTER (WHERE status='issued'),0)::float AS unpaid
      FROM tickets WHERE ${where}`, p)).rows[0];
    const top = (await pool.query(`SELECT offence_name AS offence, count(*)::int AS tickets FROM tickets WHERE ${where} GROUP BY offence_name ORDER BY count(*) DESC LIMIT 5`, p)).rows;
    res.json({ ...s, top_offences: top });
  } catch (e) { res.status(500).json({ error: "Server error" }); }
});
module.exports = r;