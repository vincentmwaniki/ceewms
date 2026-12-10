require("dotenv").config();
const jwt = require("jsonwebtoken");
const pool = require("./db");
(async () => {
  try {
    const n = (await pool.query("select u.id, u.role, u.county_id from users u join counties c on c.id=u.county_id where c.name='Nakuru' and u.role='county_admin' limit 1")).rows[0];
    const k = (await pool.query("select id from tickets where county_id=(select id from counties where name='Kiambu') order by id limit 1")).rows[0];
    if (!n || !k) throw new Error("Need a Nakuru admin and at least one Kiambu ticket");
    const token = jwt.sign({ id: n.id, role: n.role, countyId: n.county_id }, process.env.JWT_SECRET, { expiresIn: "5m" });
    console.log("Testing as the Nakuru admin (county id " + n.county_id + ") against Kiambu ticket id " + k.id);
    for (const p of ["/tickets/" + k.id, "/evidence/ticket/" + k.id, "/tickets/" + k.id + "/evidence"]) {
      const r = await fetch("http://localhost:4000/api" + p, { headers: { Authorization: "Bearer " + token } });
      console.log(p, "->", r.status, (await r.text()).slice(0, 60));
    }
  } catch (e) { console.error("Failed:", e.message); }
  process.exit();
})();