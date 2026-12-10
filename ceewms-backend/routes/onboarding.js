const r = require("express").Router();
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const pool = require("../db");
const { sendMail } = require("../mailer");
const { auth, requireRole, audit } = require("../auth");
const fail = (res, e) => { console.error(e.message); res.status(500).json({ error: "Server error" }); };
const hash = (code) => crypto.createHash("sha256").update(code + process.env.JWT_SECRET).digest("hex");
const roles = ["legal_officer", "officer", "cwo_supervisor", "finance", "waste_officer"];
const clean = (x) => String(x || "").trim().toLowerCase();

// County admin approves a person to create an account
r.post("/invites", auth, requireRole("county_admin"), async (req, res) => {
  const b = req.body || {};
  const email = clean(b.email);
  if (!/^\S+@\S+\.\S+$/.test(email) || !roles.includes(b.role) || String(b.full_name || "").trim().length < 2)
    return res.status(400).json({ error: "Check the name, email and role" });
  try {
    if ((await pool.query("SELECT 1 FROM users WHERE lower(email)=$1", [email])).rows[0])
      return res.status(409).json({ error: "An account with this email already exists" });
    await pool.query("INSERT INTO staff_invites (county_id, email, phone, full_name, role, ward, invited_by) VALUES ($1,$2,$3,$4,$5,$6,$7)",
      [req.user.countyId, email, String(b.phone || "").trim() || null, b.full_name.trim(), b.role, String(b.ward || "").trim() || null, req.user.id]);
    await audit(req.user, "staff_invited", "invite", email, null, { role: b.role, ward: b.ward });
    res.status(201).json({ ok: true });
  } catch (e) {
    if (e.code === "23505") return res.status(409).json({ error: "This email already has a pending invitation" });
    fail(res, e);
  }
});

r.get("/invites", auth, requireRole("county_admin"), async (req, res) => {
  try {
    const q = await pool.query(`SELECT id, full_name, email, role, ward, status, to_char(expires_at,'YYYY-MM-DD') AS expires
      FROM staff_invites WHERE county_id=$1 ORDER BY id DESC LIMIT 200`, [req.user.countyId]);
    res.json(q.rows);
  } catch (e) { fail(res, e); }
});

r.post("/invites/:id/revoke", auth, requireRole("county_admin"), async (req, res) => {
  try {
    const q = await pool.query("UPDATE staff_invites SET status='revoked' WHERE id=$1 AND county_id=$2 AND status='pending' RETURNING email", [req.params.id, req.user.countyId]);
    if (!q.rowCount) return res.status(404).json({ error: "No pending invitation found" });
    await audit(req.user, "staff_invite_revoked", "invite", q.rows[0].email);
    res.json({ ok: true });
  } catch (e) { fail(res, e); }
});

// Step 1 for the new staff member: ask for a code. The answer is always the same, so nobody can find out who is invited.
r.post("/public/staff/start", async (req, res) => {
  const email = clean((req.body || {}).email);
  try {
    if (/^\S+@\S+\.\S+$/.test(email)) {
      const inv = (await pool.query("SELECT 1 FROM staff_invites WHERE lower(email)=$1 AND status='pending' AND expires_at > now()", [email])).rows[0];
      const recent = (await pool.query("SELECT count(*)::int AS n FROM otp_codes WHERE lower(email)=$1 AND purpose='staff' AND created_at > now() - interval '1 hour'", [email])).rows[0].n;
      if (inv && recent < 5) {
        const code = String(crypto.randomInt(100000, 1000000));
        await pool.query("INSERT INTO otp_codes (purpose, email, code_hash, expires_at) VALUES ('staff',$1,$2, now() + interval '10 minutes')", [email, hash(code)]);
        await sendMail(email, "Your CEEWMS verification code", "Your verification code is " + code + ". It expires in 10 minutes.\n\nIf you did not ask for it, ignore this email.");
      }
    }
    res.json({ ok: true });
  } catch (e) { fail(res, e); }
});

// Step 2: code + name + password creates the account with the role, county and ward from the invitation
r.post("/public/staff/complete", async (req, res) => {
  const b = req.body || {};
  const email = clean(b.email), otp = String(b.otp || "").trim(), password = String(b.password || ""), name = String(b.name || "").trim();
  if (!/^\d{6}$/.test(otp) || password.length < 10 || name.length < 2) return res.status(400).json({ error: "Enter your name, the 6-digit code and a password of at least 10 characters" });
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const o = (await c.query("SELECT id, code_hash, attempts FROM otp_codes WHERE lower(email)=$1 AND purpose='staff' AND used=false AND expires_at > now() ORDER BY id DESC LIMIT 1 FOR UPDATE", [email])).rows[0];
    if (!o || o.attempts >= 5) { await c.query("ROLLBACK"); return res.status(400).json({ error: "The code expired or has too many wrong attempts. Ask for a new code." }); }
    if (o.code_hash !== hash(otp)) { await c.query("UPDATE otp_codes SET attempts = attempts + 1 WHERE id=$1", [o.id]); await c.query("COMMIT"); return res.status(400).json({ error: "Wrong code" }); }
    const inv = (await c.query("SELECT * FROM staff_invites WHERE lower(email)=$1 AND status='pending' AND expires_at > now() FOR UPDATE", [email])).rows[0];
    if (!inv) { await c.query("ROLLBACK"); return res.status(403).json({ error: "No active invitation for this email" }); }
    const u = await c.query("INSERT INTO users (county_id, name, email, phone, password_hash, role, ward) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id",
      [inv.county_id, name, email, inv.phone, await bcrypt.hash(password, 12), inv.role, inv.ward]);
    await c.query("UPDATE staff_invites SET status='used' WHERE id=$1", [inv.id]);
    await c.query("UPDATE otp_codes SET used=true WHERE id=$1", [o.id]);
    await c.query("COMMIT");
    await audit({ id: u.rows[0].id, countyId: inv.county_id }, "staff_account_created", "user", u.rows[0].id, null, { role: inv.role, ward: inv.ward });
    res.status(201).json({ ok: true });
  } catch (e) {
    await c.query("ROLLBACK");
    if (e.code === "23505") return res.status(409).json({ error: "This email or phone already has an account" });
    fail(res, e);
  } finally { c.release(); }
});
module.exports = r;