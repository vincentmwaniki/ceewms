import { useState } from "react";
import { api } from "../api/client";

export default function ClaimTicket() {
  const [f, setF] = useState({ ticket_no: "", id_number: "", phone: "" });
  const [msg, setMsg] = useState("");
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  async function go(e: any) {
    e.preventDefault(); setMsg("Checking...");
    try { await api("/citizen/tickets/claim", { method: "POST", body: f }); setMsg("Ticket added. Open My tickets to see it."); setF({ ticket_no: "", id_number: "", phone: "" }); }
    catch (x: any) { setMsg("Could not add the ticket: " + x.message); }
  }
  return (
    <section>
      <h1>Add a ticket to my account</h1>
      <p className="small">Enter the details exactly as given to the officer. All three must match.</p>
      <form className="stack" onSubmit={go}>
        <input placeholder="Ticket number (e.g. ENV-2026-100020)" value={f.ticket_no} onChange={set("ticket_no")} required />
        <input placeholder="ID number" value={f.id_number} onChange={set("id_number")} required />
        <input placeholder="Phone number on the ticket" value={f.phone} onChange={set("phone")} required />
        <button>Add ticket</button>{msg && <p className="notice">{msg}</p>}
      </form>
    </section>
  );
}