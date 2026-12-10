require("dotenv").config();
const bcrypt = require("bcryptjs");
const { Pool } = require("pg");

const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

const [name, email, password, countyName, roleArg] = process.argv.slice(2);
const role = roleArg || "county_admin";

(async () => {
  try {
    if (!name || !email || !password || !countyName || password.length < 8) {
      throw new Error('Use: node create-county-admin.js "Full Name" email password "County Name" (password at least 8 characters)');
    }
    const c = await pool.query("SELECT id, name FROM counties WHERE lower(name) = lower($1)", [countyName]);
    if (!c.rows[0]) throw new Error("County not found: " + countyName);
    const hash = await bcrypt.hash(password, 12);
    const u = await pool.query(
      "INSERT INTO users (county_id, name, email, password_hash, role) VALUES ($1, $2, $3, $4, $5) RETURNING id",
      [c.rows[0].id, name, email.toLowerCase(), hash, role]
    );
    await pool.query(
      "INSERT INTO audit_logs (county_id, action, record_type, record_id) VALUES ($1, 'county_admin_created', 'user', $2)",
      [c.rows[0].id, String(u.rows[0].id)]
    );
    console.log("County administrator created for", c.rows[0].name, ":", email.toLowerCase());
  } catch (e) {
    console.error("Failed:", e.message);
  } finally {
    await pool.end();
  }
})();