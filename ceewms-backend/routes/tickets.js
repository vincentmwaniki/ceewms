const r = require("express").Router();
const { sendMail } = require("../mailer");
const { sendSms, toE164 } = require("../sms");
const { verifyIdentity } = require("../idverify");
const multer = require("multer"), path = require("path"), crypto = require("crypto"), fs = require("fs");
const MAX_ACC = Number(process.env.MAX_GPS_ACCURACY_M || 100);
const pool = require("../db");
const { auth, requireRole, countyRoles, audit } = require("../auth");
const fail = (res) => res.status(500).json({ error: "Server error" });
const num = (x) => (x === "" || x == null ? null : Number(x));

const upload = multer({
  storage: multer.diskStorage({ destination: "uploads", filename: (q, f, cb) => cb(null, crypto.randomUUID() + path.extname(f.originalname).toLowerCase()) }),
  limits: { fileSize: 50 * 1024 * 1024, files: 8 },
  fileFilter: (q, f, cb) => cb(null, /^(image|video)\//.test(f.mimetype)),
});

// The penalty is read from the county's published rule. The browser never sends it.
r.post("/tickets", auth, requireRole("officer"), upload.array("evidence", 8), async (req, res) => {
  const b = req.body || {};
  const files = req.files || [];
  const cleanup = () => files.forEach((f) => fs.unlink(f.path, () => {}));
  const lat = Number(b.lat), lng = Number(b.lng), acc = Number(b.accuracy);
  if (!b.name || !b.id_number || !b.phone || !b.offence_id || !b.clientId) { cleanup(); return res.status(400).json({ error: "Missing required fields" }); }
  if (!files.length) { cleanup(); return res.status(400).json({ error: "At least one photo or video is required" }); }
  if (!(b.lat && b.lng && lat >= -5 && lat <= 5.5 && lng >= 33.5 && lng <= 42) || !(acc > 0 && acc <= MAX_ACC)) { cleanup(); return res.status(400).json({ error: "The exact GPS location is required (accuracy must be within " + MAX_ACC + " m)" }); }
  try {
    const v = (await pool.query(`SELECT v.id, v.penalty_amount, v.cwo_hours, r.offence_name FROM enforcement_rule_versions v JOIN county_enforcement_rules r ON r.id=v.rule_id
      WHERE r.id=$1 AND v.county_id=$2 AND v.status='published' AND v.effective_date <= CURRENT_DATE ORDER BY v.version_no DESC LIMIT 1`, [b.offence_id, req.user.countyId])).rows[0];
    if (!v) { cleanup(); return res.status(400).json({ error: "This offence has no active published rule" }); }

    const n = (await pool.query("SELECT nextval('ticket_seq') AS n")).rows[0].n;
    const ins = await pool.query(`INSERT INTO tickets (ticket_no, client_id, county_id, rule_version_id, offence_name, penalty_amount, cwo_hours, offender_name, offender_id_number,
      offender_phone, ward, latitude, longitude, description, issued_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
      ON CONFLICT (client_id) DO NOTHING RETURNING id, ticket_no`,
      ["ENV-" + new Date().getFullYear() + "-" + n, String(b.clientId), req.user.countyId, v.id, v.offence_name, v.penalty_amount, v.cwo_hours, b.name, b.id_number, b.phone,
       b.ward || null, num(b.lat), num(b.lng), b.description || null, req.user.id]);
    if (!ins.rows[0]) { cleanup(); return res.json((await pool.query("SELECT id, ticket_no FROM tickets WHERE client_id=$1 AND county_id=$2", [String(b.clientId), req.user.countyId])).rows[0]); }
    const ticket = ins.rows[0];
    await pool.query("UPDATE tickets SET gps_accuracy_m=$1 WHERE id=$2", [acc, ticket.id]);
for (const f of files) await pool.query("INSERT INTO ticket_evidence (county_id, ticket_id, file_path, mime, uploaded_by) VALUES ($1,$2,$3,$4,$5)", [req.user.countyId, ticket.id, f.path, f.mimetype, req.user.id]);
    await audit(req.user, "ticket_issued", "ticket", ticket.id, null, { ticket_no: ticket.ticket_no, offence: v.offence_name, penalty: v.penalty_amount });

    // Secure link token, email address, and identity check (placeholder until an official ID database is connected)
    const token = crypto.randomBytes(24).toString("hex");
    const email = /^\S+@\S+\.\S+$/.test(b.email || "") ? b.email.trim().toLowerCase() : "";
    const idv = await verifyIdentity({ name: b.name, idNumber: b.id_number });
    await pool.query(
      "UPDATE tickets SET offender_email=$1, access_token=$2, id_verification=$4::text, id_verified_at=CASE WHEN $4::text='verified' THEN now() END, id_verification_source=$5 WHERE id=$3",
      [email || null, token, ticket.id, idv.result, idv.source]
    );

    const county = (await pool.query("SELECT name FROM counties WHERE id=$1", [req.user.countyId])).rows[0].name;
    const ps = (await pool.query("SELECT provider, channel, account_format FROM county_payment_settings WHERE county_id=$1 AND active", [req.user.countyId])).rows[0];
    const reference = ps ? (ps.account_format || "{ticket_no}").replace("{ticket_no}", ticket.ticket_no) : null;

    // EMAIL
    let emailStatus = "none";
    if (email) {
      try {
        await sendMail(email, "Environmental infraction notice " + ticket.ticket_no,
          county + " County Government\n\nNotice number: " + ticket.ticket_no + "\nName: " + b.name + "\nOffence: " + v.offence_name +
          "\n\nOpen your notice (you will need your ID number):\n" + process.env.APP_URL + "/t/" + token +
          "\n\nIf you did not expect this email, you can ignore it.");
        emailStatus = "sent";
      } catch (e) { emailStatus = "failed"; console.error("Email failed:", e.message); }
    }
    await audit(req.user, "ticket_email_" + emailStatus, "ticket", ticket.id);

    // SMS: contains everything, so it works on any phone without a link
    let smsStatus = "none";
    if (toE164(b.phone)) {
      try {
        const pay = ps ? " Pay via " + ps.provider + " " + ps.channel + ", account " + reference + "." : " Ask the county office how to pay.";
        const cwo = v.cwo_hours ? " Or " + v.cwo_hours + " hrs corrective work." : "";
        await sendSms(b.phone, county + " County. Notice " + ticket.ticket_no + " to " + b.name + ": " + v.offence_name +
          ", fine KES " + Number(v.penalty_amount).toLocaleString() + "." + pay + cwo);
        smsStatus = "sent";
      } catch (e) { smsStatus = "failed"; console.error("SMS failed:", e.message); }
    }
    await audit(req.user, "ticket_sms_" + smsStatus, "ticket", ticket.id);

    res.status(201).json({ ...ticket, email: emailStatus, sms: smsStatus });
  } catch (e) { console.error(e.message); fail(res); }
});

r.get("/tickets", auth, requireRole(...countyRoles), async (req, res) => {
  try {
    const own = req.user.role === "officer" || req.query.mine === "1";
    const q = await pool.query(`SELECT id, ticket_no, offence_name AS offence, status, penalty_amount AS penalty, to_char(issued_at,'YYYY-MM-DD HH24:MI') AS issued_at
      FROM tickets WHERE county_id=$1 ${own ? "AND issued_by=$2" : ""} ORDER BY issued_at DESC LIMIT 200`, own ? [req.user.countyId, req.user.id] : [req.user.countyId]);
    res.json(q.rows);
  } catch (e) { fail(res); }
});

r.post("/tickets/:id/evidence", auth, requireRole("officer"), upload.array("evidence", 8), async (req, res) => {
  try {
    const t = (await pool.query("SELECT id FROM tickets WHERE id=$1 AND county_id=$2 AND issued_by=$3", [req.params.id, req.user.countyId, req.user.id])).rows[0];
    if (!t) return res.status(404).json({ error: "Not found" });
    for (const f of req.files || []) await pool.query("INSERT INTO ticket_evidence (county_id, ticket_id, file_path, mime, uploaded_by) VALUES ($1,$2,$3,$4,$5)", [req.user.countyId, t.id, f.path, f.mimetype, req.user.id]);
    await audit(req.user, "evidence_uploaded", "ticket", t.id, null, { files: (req.files || []).length });
    res.status(201).json({ saved: (req.files || []).length });
  } catch (e) { fail(res); }
});

// ONE ticket in full. Officers see only their own. Always limited to the county in the token.
r.get("/tickets/:id", auth, requireRole(...countyRoles), async (req, res) => {
  try {
    const own = req.user.role === "officer";
    const q = await pool.query(`SELECT t.id, t.ticket_no, t.offence_name, t.penalty_amount, t.cwo_hours, t.offender_name, t.offender_id_number, t.offender_phone,
      t.ward, t.latitude, t.longitude, t.description, t.status, t.id_verification, to_char(t.issued_at,'YYYY-MM-DD HH24:MI') AS issued_at,
      c.name AS county, u.name AS officer, v.legal_reference
      FROM tickets t JOIN counties c ON c.id=t.county_id JOIN users u ON u.id=t.issued_by JOIN enforcement_rule_versions v ON v.id=t.rule_version_id
      WHERE t.id=$1 AND t.county_id=$2 ${own ? "AND t.issued_by=$3" : ""}`, own ? [req.params.id, req.user.countyId, req.user.id] : [req.params.id, req.user.countyId]);
    if (!q.rows[0]) return res.status(404).json({ error: "Not found" });
    const ps = (await pool.query("SELECT provider, channel, account_format, instructions FROM county_payment_settings WHERE county_id=$1 AND active", [req.user.countyId])).rows[0];
    res.json({ ...q.rows[0], payment: ps ? { provider: ps.provider, channel: ps.channel, reference: (ps.account_format || "{ticket_no}").replace("{ticket_no}", q.rows[0].ticket_no), instructions: ps.instructions } : null });
  } catch (e) { fail(res); }
});

// Public: shows NO personal details
r.get("/public/verify/:no", async (req, res) => {
  try {
    const q = await pool.query("SELECT c.name AS county, t.offence_name AS offence, t.status FROM tickets t JOIN counties c ON c.id=t.county_id WHERE t.ticket_no=$1", [req.params.no]);
    q.rows[0] ? res.json(q.rows[0]) : res.status(404).json({ error: "Ticket not found" });
  } catch (e) { fail(res); }
});

// Secure link: the offender must type the ID number first. 5 wrong tries lock the link for 15 minutes.
const attempts = {};
r.post("/public/ticket/:token", async (req, res) => {
  const key = req.params.token;
  const a = attempts[key] || { n: 0, t: Date.now() };
  if (Date.now() - a.t > 15 * 60 * 1000) { a.n = 0; a.t = Date.now(); }
  if (a.n >= 5) return res.status(429).json({ error: "Too many attempts" });
  try {
    const t = (await pool.query(`SELECT t.ticket_no, t.offender_name, t.offence_name, t.penalty_amount, t.cwo_hours, t.status, to_char(t.issued_at,'YYYY-MM-DD HH24:MI') AS issued_at,
      t.offender_id_number, t.county_id, c.name AS county, v.legal_reference
      FROM tickets t JOIN counties c ON c.id=t.county_id JOIN enforcement_rule_versions v ON v.id=t.rule_version_id WHERE t.access_token=$1`, [key])).rows[0];
    if (!t || String((req.body || {}).id_number || "").trim() !== t.offender_id_number) { a.n++; attempts[key] = a; return res.status(403).json({ error: "Details do not match" }); }
    const ps = (await pool.query("SELECT provider, channel, account_format, instructions FROM county_payment_settings WHERE county_id=$1 AND active", [t.county_id])).rows[0];
    const { offender_id_number, ...safe } = t;
    res.json({ ...safe, payment: ps ? { provider: ps.provider, channel: ps.channel, reference: (ps.account_format || "{ticket_no}").replace("{ticket_no}", t.ticket_no), instructions: ps.instructions } : null });
  } catch (e) { fail(res); }
});

module.exports = r;