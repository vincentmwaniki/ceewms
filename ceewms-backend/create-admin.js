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

const [name, email, password] = process.argv.slice(2);

(async () => {
  try {
    if (!name || !email || !password || password.length < 8) {
      throw new Error('Use: node create-admin.js "Full Name" email password (password at least 8 characters)');
    }
    const hash = await bcrypt.hash(password, 12);
    await pool.query(
      "INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, 'national_admin')",
      [name, email.toLowerCase(), hash]
    );
    console.log("National administrator created:", email.toLowerCase());
  } catch (e) {
    console.error("Failed:", e.message);
  } finally {
    await pool.end();
  }
})();