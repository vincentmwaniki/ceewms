require("dotenv").config();
const AT = require("africastalking")({ apiKey: process.env.AT_API_KEY, username: "sandbox" });

AT.SMS.send({ to: [process.argv[2]], message: "CEEWMS SDK test" })
  .then((r) => console.log("Answer:", JSON.stringify(r)))
  .catch((e) => console.error("Failed:", e.message || e));