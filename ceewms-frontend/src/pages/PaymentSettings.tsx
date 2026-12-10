import { useEffect, useState } from "react";
import { api } from "../api/client";

export default function PaymentSettings() {
  const [f, setF] = useState<any>({ provider: "M-Pesa Paybill", channel: "", account_format: "{ticket_no}", instructions: "", active: false });
  const [msg, setMsg] = useState("");
  useEffect(() => { api("/payment-settings").then((d) => d.channel && setF(d)).catch((e) => setMsg("Could not load: " + e.message)); }, []);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  async function save(e: any) {
    e.preventDefault(); setMsg("Saving...");
    try { await api("/payment-settings", { method: "PUT", body: f }); setMsg("Saved."); } catch (x: any) { setMsg("Failed: " + x.message); }
  }
  return (
    <section>
      <h1>Payment settings</h1>
      <p className="notice">Enter only the county's official collection channel, as confirmed by county finance. This system does not check that the number is valid.</p>
      <form className="stack" onSubmit={save}>
        <select value={f.provider} onChange={set("provider")}>{["M-Pesa Paybill", "M-Pesa Till", "Bank", "Other"].map((p) => <option key={p}>{p}</option>)}</select>
        <input placeholder="Paybill / Till / account number" value={f.channel} onChange={set("channel")} required />
        <input placeholder="Account reference format" value={f.account_format} onChange={set("account_format")} />
        <p className="small">Use {"{ticket_no}"} where the ticket number should go.</p>
        <textarea placeholder="Extra payment instructions (optional)" value={f.instructions || ""} onChange={set("instructions")} />
        <label><input type="checkbox" checked={!!f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> I confirm these are the county's official payment details. Show them on tickets.</label>
        <button>Save</button>{msg && <p className="notice">{msg}</p>}
      </form>
    </section>
  );
}