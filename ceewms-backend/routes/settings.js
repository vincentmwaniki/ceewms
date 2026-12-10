const r = require("express").Router();
const pool = require("../db");
const { auth, requireRole, countyRoles, audit } = require("../auth");
const providers = ["M-Pesa Paybill", "M-Pesa Till", "Bank", "Other"];

r.get("/payment-settings", auth, requireRole(...countyRoles), async (req, res) => {
  try {
    const q = await pool.query("SELECT provider, channel, account_format, instructions, active FROM county_payment_settings WHERE county_id=$1", [req.user.countyId]);
    res.json(q.rows[0] || {});
  } catch (e) { res.status(500).json({ error: "Server error" }); }
});

r.put("/payment-settings", auth, requireRole("county_admin"), async (req, res) => {
  const b = req.body || {};
  if (!providers.includes(b.provider) || !/^[0-9A-Za-z -]{3,30}$/.test(b.channel || "")) return res.status(400).json({ error: "Check the provider and the channel number" });
  try {
    const old = (await pool.query("SELECT provider, channel, account_format, active FROM county_payment_settings WHERE county_id=$1", [req.user.countyId])).rows[0];
    await pool.query(`INSERT INTO county_payment_settings (county_id, provider, channel, account_format, instructions, active, updated_by, updated_at)
      VALUES ($1,$2,$3,$4,$5,$6,$7,now()) ON CONFLICT (county_id) DO UPDATE SET provider=$2, channel=$3, account_format=$4, instructions=$5, active=$6, updated_by=$7, updated_at=now()`,
      [req.user.countyId, b.provider, b.channel, b.account_format || "{ticket_no}", b.instructions || null, !!b.active, req.user.id]);
    await audit(req.user, "payment_settings_changed", "county", req.user.countyId, old, { provider: b.provider, channel: b.channel, account_format: b.account_format, active: !!b.active });
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: "Server error" }); }
});
module.exports = r;