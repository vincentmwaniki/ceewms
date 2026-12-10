const { sendSms } = require("./sms");
const to = process.argv[2];

(async () => {
  try {
    if (!to) throw new Error("Use: node test-sms.js +254720000111");
    const r = await sendSms(to, "CEEWMS test message. If you can read this, SMS sending works.");
    console.log("Provider answer:", JSON.stringify(r));
  } catch (e) {
    console.error("Failed:", e.message);
  }
})();