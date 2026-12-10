require("dotenv").config();
const nodemailer = require("nodemailer");

const port = Number(process.env.MAIL_PORT || 465);
const transport = nodemailer.createTransport({
  host: process.env.MAIL_HOST,
  port,
  secure: port === 465,
  auth: { user: process.env.MAIL_USER, pass: process.env.MAIL_PASSWORD },
});

exports.sendMail = (to, subject, text) =>
  transport.sendMail({ from: process.env.MAIL_FROM || process.env.MAIL_USER, to, subject, text });