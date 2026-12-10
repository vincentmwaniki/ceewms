require("dotenv").config();
const { Pool } = require("pg");

const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

const [email, role] = process.argv.slice(2);
const allowed = ["county_admin", "legal_officer", "officer", "cwo_supervisor", "finance", "waste_officer"];

(async () => {
  try {
    if (email && role) {
      if (!allowed.includes(role)) throw new Error("Role must be one of: " + allowed.join(", "));
      const r = await pool.query("UPDATE users SET role = $1 WHERE email = $2 RETURNING email, role", [role, email.toLowerCase()]);
      if (!r.rowCount) throw new Error("No user with that email");
      console.log("Updated:", r.rows[0]);
    }
    const all = await pool.query("SELECT email, role, county_id FROM users ORDER BY id");
    console.table(all.rows);
  } catch (e) {
    console.error("Failed:", e.message);
  } finally {
    await pool.end();
  }
})();