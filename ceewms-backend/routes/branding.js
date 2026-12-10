const r = require("express").Router();
const multer = require("multer"), path = require("path"), crypto = require("crypto"), fs = require("fs");
const pool = require("../db");
const { auth, requireRole, countyRoles, audit } = require("../auth");
const fail = (res, e) => { console.error(e.message); res.status(500).json({ error: "Server error" }); };
const UP = path.resolve("uploads");

const logoUpload = multer({
  storage: multer.diskStorage({ destination: "uploads", filename: (q, f, cb) => cb(null, "logo-" + crypto.randomUUID() + path.extname(f.originalname).toLowerCase()) }),
  limits: { fileSize: 1024 * 1024, files: 1 },
  fileFilter: (q, f, cb) => cb(null, ["image/png", "image/jpeg", "image/webp"].includes(f.mimetype)),
});

// White text must stay readable on the chosen colour (contrast ratio of at least 4.5)
const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const readable = (hex) => 1.05 / (lum(hex) + 0.05) >= 4.5;
const removeFile = (p) => { if (!p) return; const abs = path.resolve(p); if (abs.startsWith(UP + path.sep)) fs.unlink(abs, () => {}); };

r.get("/branding", auth, requireRole(...countyRoles), async (req, res) => {
  try {
    const q = await pool.query(`SELECT c.id AS county_id, c.name AS county_name, b.primary_color, (b.logo_path IS NOT NULL) AS has_logo,
      coalesce(extract(epoch from b.updated_at)::bigint, 0) AS v FROM counties c LEFT JOIN county_branding b ON b.county_id=c.id WHERE c.id=$1`, [req.user.countyId]);
    const row = q.rows[0];
    res.json({ ...row, has_logo: !!row.has_logo, v: Number(row.v) });
  } catch (e) { fail(res, e); }
});

r.put("/branding", auth, requireRole("county_admin"), async (req, res) => {
  const color = String((req.body || {}).primary_color || "");
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) return res.status(400).json({ error: "Choose a valid colour" });
  if (!readable(color)) return res.status(400).json({ error: "That colour is too light. White text would be hard to read. Choose a darker colour." });
  try {
    await pool.query(`INSERT INTO county_branding (county_id, primary_color, updated_by) VALUES ($1,$2,$3)
      ON CONFLICT (county_id) DO UPDATE SET primary_color=EXCLUDED.primary_color, updated_by=EXCLUDED.updated_by, updated_at=now()`, [req.user.countyId, color, req.user.id]);
    await audit(req.user, "branding_color_changed", "county", req.user.countyId, null, { primary_color: color });
    res.json({ ok: true });
  } catch (e) { fail(res, e); }
});

r.post("/branding/logo", auth, requireRole("county_admin"), logoUpload.single("logo"), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "Use a PNG, JPEG or WebP image up to 1 MB" });
  try {
    const old = (await pool.query("SELECT logo_path FROM county_branding WHERE county_id=$1", [req.user.countyId])).rows[0];
    await pool.query(`INSERT INTO county_branding (county_id, logo_path, logo_mime, updated_by) VALUES ($1,$2,$3,$4)
      ON CONFLICT (county_id) DO UPDATE SET logo_path=EXCLUDED.logo_path, logo_mime=EXCLUDED.logo_mime, updated_by=EXCLUDED.updated_by, updated_at=now()`,
      [req.user.countyId, req.file.path, req.file.mimetype, req.user.id]);
    if (old) removeFile(old.logo_path);
    await audit(req.user, "branding_logo_changed", "county", req.user.countyId);
    res.json({ ok: true });
  } catch (e) { removeFile(req.file.path); fail(res, e); }
});

r.delete("/branding/logo", auth, requireRole("county_admin"), async (req, res) => {
  try {
    const old = (await pool.query("SELECT logo_path FROM county_branding WHERE county_id=$1", [req.user.countyId])).rows[0];
    await pool.query("UPDATE county_branding SET logo_path=NULL, logo_mime=NULL, updated_by=$2, updated_at=now() WHERE county_id=$1", [req.user.countyId, req.user.id]);
    if (old) removeFile(old.logo_path);
    await audit(req.user, "branding_logo_removed", "county", req.user.countyId);
    res.json({ ok: true });
  } catch (e) { fail(res, e); }
});

// The logo is public, because it appears on notices
r.get("/public/branding/:id/logo", async (req, res) => {
  if (!/^\d+$/.test(req.params.id)) return res.status(404).end();
  try {
    const row = (await pool.query("SELECT logo_path, logo_mime FROM county_branding WHERE county_id=$1 AND logo_path IS NOT NULL", [req.params.id])).rows[0];
    if (!row) return res.status(404).end();
    const abs = path.resolve(row.logo_path);
    if (!abs.startsWith(UP + path.sep)) return res.status(404).end();
    res.set({ "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "sandbox", "Cache-Control": "public, max-age=300" });
    res.type(row.logo_mime);
    res.sendFile(abs, (err) => { if (err && !res.headersSent) res.status(404).end(); });
  } catch (e) { res.status(500).end(); }
});
module.exports = r;