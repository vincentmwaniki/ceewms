const r = require("express").Router();
const pool = require("../db");
const { sendMail } = require("../mailer");
const { sendSms, toE164 } = require("../sms");
const { auth, requireRole, audit } = require("../auth");

// Finance officer records a payment after checking the county's real M-Pesa statement.
r.post("/payments/manual", auth, requireRole("finance"), async (req, res) => {
  const { ticket_no, reference, amount } = req.body || {};
  if (!ticket_no || !/^[A-Za-z0-9]{6,20}$/.test(reference || "") || !(Number(amount) > 0))
    return res.status(400).json({ error: "Check the ticket number, M-Pesa code and amount" });
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const t = (await c.query("SELECT id, status, penalty_amount, ticket_no, offence_name, offender_name, offender_email, offender_phone FROM tickets WHERE ticket_no=$1 AND county_id=$2 FOR UPDATE", [ticket_no.trim(), req.user.countyId])).rows[0];
    if (!t) { await c.query("ROLLBACK"); return res.status(404).json({ error: "Ticket not found" }); }
    if (t.status !== "issued") { await c.query("ROLLBACK"); return res.status(409).json({ error: "Ticket is not awaiting payment" }); }
    if (Number(amount) !== Number(t.penalty_amount)) { await c.query("ROLLBACK"); return res.status(400).json({ error: "Amount does not match the penalty" }); }
    const code = reference.toUpperCase();
    const p = await c.query("INSERT INTO payments (county_id, ticket_id, reference, amount, status, created_by) VALUES ($1,$2,$3,$4,'confirmed_manual',$5) RETURNING id",
      [req.user.countyId, t.id, code, amount, req.user.id]);
    await c.query("UPDATE tickets SET status='paid' WHERE id=$1", [t.id]);
    await c.query("COMMIT");
    await audit(req.user, "payment_recorded_manual", "payment", p.rows[0].id, { status: "issued" }, { status: "paid", reference: code, amount });
    let receipt = "none";
try {
  const county = (await pool.query("SELECT name FROM counties WHERE id=$1", [req.user.countyId])).rows[0].name;
  const full = county + " County Government\n\nPayment receipt\nNotice: " + t.ticket_no + "\nName: " + t.offender_name + "\nOffence: " + t.offence_name +
    "\nAmount paid: KES " + Number(amount).toLocaleString() + "\nM-Pesa code: " + code + "\nStatus: PAID\n\nThank you.";
  const short = county + " County: payment of KES " + Number(amount).toLocaleString() + " received for notice " + t.ticket_no + ". Code " + code + ". Status: PAID.";
  if (t.offender_email) { await sendMail(t.offender_email, "Payment receipt " + t.ticket_no, full); receipt = "emailed"; }
  if (toE164(t.offender_phone)) { await sendSms(t.offender_phone, short); receipt = receipt === "emailed" ? "emailed and SMS" : "SMS"; }
} catch (e) { console.error("Receipt failed:", e.message); receipt = "failed"; }
res.status(201).json({ ok: true, receipt });
  } catch (e) {
    await c.query("ROLLBACK");
    res.status(e.code === "23505" ? 409 : 500).json({ error: e.code === "23505" ? "This M-Pesa code is already recorded" : "Server error" });
  } finally { c.release(); }
});
module.exports = r;