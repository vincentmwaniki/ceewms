require("dotenv").config();
const { Pool, types } = require("pg");
types.setTypeParser(1082, (v) => v); // dates as plain text
module.exports = new Pool({ host: process.env.DB_HOST, port: process.env.DB_PORT, database: process.env.DB_NAME, user: process.env.DB_USER, password: process.env.DB_PASSWORD });
