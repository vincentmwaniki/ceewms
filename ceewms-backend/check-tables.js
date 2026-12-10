const pool = require("./db");
(async () => {
  try {
    const t = await pool.query("select to_regclass('cwo_sessions') as sessions, to_regclass('cwo_orders') as orders, to_regclass('dispute_history') as dispute_history");
    console.log(t.rows[0]);
    const c = await pool.query("select pg_get_constraintdef(oid) as def from pg_constraint where conname = 'cwo_orders_status_check'");
    console.log("status constraint:", c.rows[0] ? c.rows[0].def : "none");
  } catch (e) { console.error("Failed:", e.message); }
  process.exit();
})();