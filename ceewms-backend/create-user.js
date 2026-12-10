// node create-user.js "Name" email password role "County Name"   (use none as county for national_admin)
const bcrypt = require("bcryptjs"), pool = require("./db");
const [name, email, password, role, county] = process.argv.slice(2);
const roles = ["national_admin","county_admin","legal_officer","officer","cwo_supervisor","finance","waste_officer"];
(async () => { try {
  if (!name || !email || !password || password.length < 8 || !roles.includes(role)) throw new Error('Use: node create-user.js "Name" email password role "County" (password 8+ chars; roles: ' + roles.join(", ") + ")");
  let cid = null;
  if (role !== "national_admin") { const c = (await pool.query("SELECT id FROM counties WHERE lower(name)=lower($1)", [county || ""])).rows[0]; if (!c) throw new Error("County not found"); cid = c.id; }
  const u = await pool.query("INSERT INTO users (county_id, name, email, password_hash, role) VALUES ($1,$2,$3,$4,$5) RETURNING id", [cid, name, email.toLowerCase(), await bcrypt.hash(password, 12), role]);
  await pool.query("INSERT INTO audit_logs (county_id, action, record_type, record_id) VALUES ($1,'user_created','user',$2)", [cid, String(u.rows[0].id)]);
  console.log("Created", role, email.toLowerCase());
} catch (e) { console.error("Failed:", e.message); } finally { await pool.end(); } })();
