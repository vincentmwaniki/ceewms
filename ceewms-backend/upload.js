const multer = require("multer"), path = require("path"), crypto = require("crypto");
module.exports = multer({
  storage: multer.diskStorage({ destination: "uploads", filename: (q, f, cb) => cb(null, crypto.randomUUID() + path.extname(f.originalname).toLowerCase()) }),
  limits: { fileSize: 50 * 1024 * 1024, files: 8 },
  fileFilter: (q, f, cb) => cb(null, /^(image|video)\//.test(f.mimetype)),
});