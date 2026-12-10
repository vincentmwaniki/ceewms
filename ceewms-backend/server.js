require("dotenv").config();
const express = require("express"), cors = require("cors"), pool = require("./db");
const app = express();
app.use(cors({ origin: process.env.CORS_ORIGIN || "http://localhost:5173" }));
app.use(express.json());
app.get("/api/health", async (req, res) => {
  try { await pool.query("SELECT 1"); res.json({ ok: true, database: "connected" }); }
  catch (e) { res.status(500).json({ ok: false, error: e.message }); }
});
app.use("/api", require("./routes/core"), require("./routes/rules"), require("./routes/tickets"), require("./routes/settings"), require("./routes/payments"), require("./routes/dashboard"), require("./routes/disputes"), require("./routes/cwo"), require("./routes/reports"), require("./routes/onboarding"), require("./routes/citizen"), require("./routes/evidence"), require("./routes/branding"));
app.use((err, req, res, next) => {
  if (err && err.name === "MulterError") {
    const m = err.code === "LIMIT_FILE_SIZE" ? "A file is too large. The limit is 50 MB per file." : err.code === "LIMIT_FILE_COUNT" ? "Too many files." : "Upload problem.";
    return res.status(400).json({ error: m });
  }
  console.error(err && err.message);
  res.status(500).json({ error: "Server error" });
});
app.listen(process.env.PORT || 4000, () => console.log("Backend running on http://localhost:" + (process.env.PORT || 4000)));
