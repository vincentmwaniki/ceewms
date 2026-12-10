const r = require("express").Router();
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const pool = require("../db");
const { sendMail } = require("../mailer");
const { toE164 } = require("../sms");
const { auth, requireRole, audit } = require("../auth");
const fail = (res, e) => { console.error(e.message); res.status(500).json({ error: "Server error" }); };
const hash = (c) => crypto.createHash("sha256").update(c + process.env.JWT_SECRET).digest("hex");
const clean = (x) => String(x || "").trim().toLowerCase();
const citizen = [auth, requireRole("citizen")];

// Tickets a citizen may see: the ticket email is their verified email, or they claimed the ticket. $1 = user id.
const MINE = "(t.offender_email = (SELECT email FROM users WHERE id=$1) OR t.id IN (SELECT ticket_id FROM citizen_ticket_links WHERE user_id=$1))";

// Step 1: ask for a code. The answer is always the same.
r.post("/public/citizen/start", async (req, res) => {
  const email = clean((req.body || {}).email);
  try {
    if (/^\S+@\S+\.\S+$/.test(email)) {
      const exists = (await pool.query("SELECT 1 FROM users WHERE lower(email)=$1", [email])).rows[0];
      const recent = (await pool.query("SELECT count(*)::int AS n FROM otp_codes WHERE lower(email)=$1 AND purpose='citizen' AND created_at > now() - interval '1 hour'", [email])).rows[0].n;
      if (!exists && recent < 5) {
        const code = String(crypto.randomInt(100000, 1000000));
        await pool.query("INSERT INTO otp_codes (purpose, email, code_hash, expires_at) VALUES ('citizen',$1,$2, now() + interval '10 minutes')", [email, hash(code)]);
        await sendMail(email, "Your CEEWMS verification code", "Your verification code is " + code + ". It expires in 10 minutes.\n\nIf you did not ask for it, ignore this email.");
      }
    }
    res.json({ ok: true });
  } catch (e) { fail(res, e); }
});

// Step 2: code + name + password creates the citizen account
r.post("/public/citizen/complete", async (req, res) => {
  const b = req.body || {};
  const email = clean(b.email), otp = String(b.otp || "").trim(), password = String(b.password || ""), name = String(b.name || "").trim();
  if (!/^\d{6}$/.test(otp) || password.length < 10 || name.length < 2) return res.status(400).json({ error: "Enter your name, the 6-digit code and a password of at least 10 characters" });
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const o = (await c.query("SELECT id, code_hash, attempts FROM otp_codes WHERE lower(email)=$1 AND purpose='citizen' AND used=false AND expires_at > now() ORDER BY id DESC LIMIT 1 FOR UPDATE", [email])).rows[0];
    if (!o || o.attempts >= 5) { await c.query("ROLLBACK"); return res.status(400).json({ error: "The code expired or has too many wrong attempts. Ask for a new code." }); }
    if (o.code_hash !== hash(otp)) { await c.query("UPDATE otp_codes SET attempts = attempts + 1 WHERE id=$1", [o.id]); await c.query("COMMIT"); return res.status(400).json({ error: "Wrong code" }); }
    const u = await c.query("INSERT INTO users (name, email, password_hash, role) VALUES ($1,$2,$3,'citizen') RETURNING id", [name, email, await bcrypt.hash(password, 12)]);
    await c.query("UPDATE otp_codes SET used=true WHERE id=$1", [o.id]);
    await c.query("COMMIT");
    await audit({ id: u.rows[0].id, countyId: null }, "citizen_registered", "user", u.rows[0].id);
    res.status(201).json({ ok: true });
  } catch (e) {
    await c.query("ROLLBACK");
    if (e.code === "23505") return res.status(409).json({ error: "This email already has an account" });
    fail(res, e);
  } finally { c.release(); }
});

r.get("/citizen/tickets", ...citizen, async (req, res) => {
  try {
    const q = await pool.query(`SELECT t.id, t.ticket_no, t.offence_name AS offence, t.penalty_amount AS penalty, t.status, to_char(t.issued_at,'YYYY-MM-DD') AS issued_at
      FROM tickets t WHERE ${MINE} ORDER BY t.issued_at DESC`, [req.user.id]);
    res.json(q.rows);
  } catch (e) { fail(res, e); }
});

r.get("/citizen/tickets/:id", ...citizen, async (req, res) => {
  try {
    const t = (await pool.query(`SELECT t.id, t.ticket_no, t.offence_name, t.penalty_amount, t.cwo_hours, t.offender_name, t.offender_id_number, t.offender_phone,
      t.ward, t.latitude, t.longitude, t.description, t.status, t.id_verification, to_char(t.issued_at,'YYYY-MM-DD HH24:MI') AS issued_at,
      c.name AS county, u.name AS officer, v.legal_reference, t.county_id
      FROM tickets t JOIN counties c ON c.id=t.county_id JOIN users u ON u.id=t.issued_by JOIN enforcement_rule_versions v ON v.id=t.rule_version_id
      WHERE t.id=$2 AND ${MINE}`, [req.user.id, req.params.id])).rows[0];
    if (!t) return res.status(404).json({ error: "Not found" });
    const ps = (await pool.query("SELECT provider, channel, account_format, instructions FROM county_payment_settings WHERE county_id=$1 AND active", [t.county_id])).rows[0];
    const { county_id, ...safe } = t;
    res.json({ ...safe, payment: ps ? { provider: ps.provider, channel: ps.channel, reference: (ps.account_format || "{ticket_no}").replace("{ticket_no}", t.ticket_no), instructions: ps.instructions } : null });
  } catch (e) { fail(res, e); }
});

r.post("/citizen/tickets/claim", ...citizen, async (req, res) => {
  const b = req.body || {};
  try {
    const bad = (await pool.query("SELECT count(*)::int AS n FROM claim_attempts WHERE user_id=$1 AND ok=false AND created_at > now() - interval '1 hour'", [req.user.id])).rows[0].n;
    if (bad >= 5) return res.status(429).json({ error: "Too many failed attempts. Try again later." });
    const t = (await pool.query("SELECT id, offender_id_number, offender_phone FROM tickets WHERE ticket_no=$1", [String(b.ticket_no || "").trim().toUpperCase()])).rows[0];
    const ok = !!(t && String(b.id_number || "").trim() === t.offender_id_number && toE164(b.phone) && toE164(b.phone) === toE164(t.offender_phone));
    await pool.query("INSERT INTO claim_attempts (user_id, ok) VALUES ($1,$2)", [req.user.id, ok]);
    if (!ok) return res.status(404).json({ error: "These details do not match any ticket" });
    await pool.query("INSERT INTO citizen_ticket_links (user_id, ticket_id) VALUES ($1,$2) ON CONFLICT DO NOTHING", [req.user.id, t.id]);
    await audit({ id: req.user.id, countyId: null }, "ticket_claimed", "ticket", t.id);
    res.json({ ok: true });
  } catch (e) { fail(res, e); }
});

r.get("/citizen/payments", ...citizen, async (req, res) => {
  try {
    res.json((await pool.query(`SELECT p.reference, p.amount, p.status FROM payments p JOIN tickets t ON t.id=p.ticket_id WHERE ${MINE} ORDER BY p.id DESC`, [req.user.id])).rows);
  } catch (e) { fail(res, e); }
});

r.get("/citizen/disputes", ...citizen, async (req, res) => {
  try {
    res.json((await pool.query(`SELECT t.ticket_no, d.status FROM disputes d JOIN tickets t ON t.id=d.ticket_id WHERE ${MINE} ORDER BY d.id DESC`, [req.user.id])).rows);
  } catch (e) { fail(res, e); }
});

r.get("/citizen/reports", ...citizen, async (req, res) => {
  try {
    res.json((await pool.query("SELECT category, status, to_char(created_at,'YYYY-MM-DD') AS created_at FROM community_reports WHERE created_by=$1 ORDER BY id DESC", [req.user.id])).rows);
  } catch (e) { fail(res, e); }
});
module.exports = r;