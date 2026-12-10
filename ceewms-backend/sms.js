require("dotenv").config();
const AT = require("africastalking")({ apiKey: process.env.AT_API_KEY, username: process.env.AT_USERNAME || "sandbox" });

// Turns 0712345678 into +254712345678
exports.toE164 = (p) => {
  const d = String(p || "").replace(/[^\d+]/g, "");
  if (/^\+254\d{9}$/.test(d)) return d;
  if (/^254\d{9}$/.test(d)) return "+" + d;
  if (/^0\d{9}$/.test(d)) return "+254" + d.slice(1);
  return null;
};

exports.sendSms = async (to, message) => {
  const number = exports.toE164(to);
  if (!number) throw new Error("Invalid phone number");
  const r = await AT.SMS.send({ to: [number], message });
  const rec = r.SMSMessageData.Recipients[0];
  if (!rec || rec.status !== "Success") throw new Error("SMS not sent: " + (rec ? rec.status : r.SMSMessageData.Message));
  return rec;
};