const { sendMail } = require("./mailer");
const to = process.argv[2];

(async () => {
  try {
    if (!to) throw new Error("Use: node test-mail.js someone@example.com");
    await sendMail(to, "CEEWMS test email", "If you can read this, email sending works.");
    console.log("Sent to", to);
  } catch (e) {
    console.error("Failed:", e.message);
  }
})();