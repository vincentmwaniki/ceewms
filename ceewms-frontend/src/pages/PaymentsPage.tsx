import { useEffect, useState } from "react";
import { api } from "../api/client";
import { useAuth } from "../auth/AuthContext";

export default function PaymentsPage() {
  const { user } = useAuth();
  const [rows, setRows] = useState<any[]>([]);
  const [f, setF] = useState({ ticket_no: "", reference: "", amount: "" });
  const [msg, setMsg] = useState("");
  const load = () => api("/payments").then(setRows).catch((e) => setMsg("Could not load: " + e.message));
  useEffect(() => { load(); }, []);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });

  async function save(e: any) {
    e.preventDefault(); setMsg("Saving...");
    try {
    const r = await api("/payments/manual", { method: "POST", body: { ...f, amount: Number(f.amount) } });
setMsg("Payment recorded. The ticket is now marked as paid. Receipt: " + (r.receipt === "none" ? "no email or phone on the ticket." : r.receipt === "failed" ? "could not be sent." : "sent by " + r.receipt + "."));  
      setF({ ticket_no: "", reference: "", amount: "" });
      load();
    } catch (x: any) {
      setMsg("Failed: " + x.message + " (404 = ticket not found, 409 = ticket already paid or code already used, 400 = check the amount and code)");
    }
  }

  return (
    <section>
      <h1>Payments</h1>
      {msg && <p className="notice">{msg}</p>}
      {rows.length === 0 ? <p>No payments recorded yet.</p> : (
        <div className="tablewrap"><table>
          <thead><tr><th>reference</th><th>ticket</th><th>amount</th><th>status</th><th>reconciled</th></tr></thead>
          <tbody>{rows.map((r, i) => (
            <tr key={i}><td>{r.reference}</td><td>{r.ticket_no}</td><td>{r.amount}</td><td>{r.status}</td><td>{String(r.reconciled)}</td></tr>
          ))}</tbody>
        </table></div>
      )}
      {user.role === "finance" && (<>
        <h2>Record a payment</h2>
        <p className="small">Record a payment only after you have seen it on the county's M-Pesa statement. The amount must equal the ticket's penalty.</p>
        <form className="stack" onSubmit={save}>
          <input placeholder="Ticket number (e.g. ENV-2026-100009)" value={f.ticket_no} onChange={set("ticket_no")} required />
          <input placeholder="M-Pesa transaction code" value={f.reference} onChange={set("reference")} required />
          <input type="number" min="1" placeholder="Amount in KES" value={f.amount} onChange={set("amount")} required />
          <button>Record payment</button>
        </form>
      </>)}
    </section>
  );
}