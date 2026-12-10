const jwt = require("jsonwebtoken");
const pool = require("./db");
exports.countyRoles = ["county_admin", "legal_officer", "officer", "finance", "cwo_supervisor", "waste_officer"];
exports.auth = (req, res, next) => {
  const h = req.headers.authorization || "";
  if (!h.startsWith("Bearer ")) return res.status(401).json({ error: "Not logged in" });
  try { req.user = jwt.verify(h.slice(7), process.env.JWT_SECRET); next(); }
  catch (e) { res.status(401).json({ error: "Invalid or expired token" }); }
};
exports.requireRole = (...roles) => (req, res, next) => roles.includes(req.user.role) ? next() : res.status(403).json({ error: "Not allowed" });
// Writes to the permanent audit trail
exports.audit = (u, action, type, id, oldV, newV) => pool.query(
  "INSERT INTO audit_logs (county_id, user_id, action, record_type, record_id, old_value, new_value) VALUES ($1,$2,$3,$4,$5,$6,$7)",
  [u.countyId || null, u.id, action, type, id == null ? null : String(id), oldV ? JSON.stringify(oldV) : null, newV ? JSON.stringify(newV) : null]);
