import { useEffect, useState } from "react";
import { api } from "../api/client";
import { useAuth } from "../auth/AuthContext";

const label: any = { submitted: "Submitted", under_review: "Under review", info_requested: "More information requested", ticket_upheld: "Ticket upheld", ticket_cancelled: "Ticket cancelled", referred: "Referred to authority" };
const actions = [
  { key: "start_review", text: "Start review", from: ["submitted", "info_requested"] },
  { key: "request_info", text: "Request more information", from: ["under_review"] },
  { key: "uphold", text: "Uphold ticket (fine stands)", from: ["under_review"] },
  { key: "cancel", text: "Cancel ticket", from: ["under_review"] },
  { key: "refer", text: "Refer to appropriate authority", from: ["under_review"] },
];

export default function DisputesPage() {
  const { user } = useAuth();
  const [rows, setRows] = useState<any[]>([]);
  const [open, setOpen] = useState<any>(null);
  const [hist, setHist] = useState<any[]>([]);
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState("");
  const load = async () => { const l = await api("/dispute-cases"); setRows(l); return l; };
  useEffect(() => { load().catch((e) => setMsg("Could not load: " + e.message)); }, []);

  async function show(d: any) { setOpen(d); setNote(""); setHist(await api("/dispute-cases/" + d.id)); }
  async function act(key: string) {
    setMsg("");
    try {
      await api(`/dispute-cases/${open.id}/${key}`, { method: "POST", body: { note } });
      const l = await load();
      await show(l.find((x: any) => x.id === open.id));
      setMsg("Saved.");
    } catch (e: any) { setMsg("Failed: " + e.message); }
  }

  return (
    <section>
      <h1>Disputes</h1>
      {msg && <p className="notice">{msg}</p>}
      {rows.length === 0 ? <p>No disputes yet.</p> : (
        <div className="tablewrap"><table>
          <thead><tr><th>ticket</th><th>offence</th><th>penalty</th><th>status</th><th>submitted</th><th></th></tr></thead>
          <tbody>{rows.map((d) => (
            <tr key={d.id}><td>{d.ticket_no}</td><td>{d.offence}</td><td>{d.penalty}</td><td>{label[d.status] || d.status}</td><td>{d.submitted_at}</td>
              <td><button onClick={() => show(d)}>Open</button></td></tr>
          ))}</tbody>
        </table></div>
      )}
      {open && (<>
        <h2>Dispute for {open.ticket_no}</h2>
        <p><strong>Offender:</strong> {open.offender_name}<br /><strong>Statement:</strong> {open.statement}</p>
        <h2>History</h2>
        <div className="tablewrap"><table><thead><tr><th>when</th><th>action</th><th>by</th><th>note</th></tr></thead>
          <tbody>{hist.map((h, i) => <tr key={i}><td>{h.created_at}</td><td>{h.action}</td><td>{h.actor || "Offender"}</td><td>{h.note}</td></tr>)}</tbody></table></div>
        {user.role === "legal_officer" ? (
          <form className="stack" onSubmit={(e) => e.preventDefault()}>
            <textarea placeholder="Written reason (required for every decision except starting the review)" value={note} onChange={(e) => setNote(e.target.value)} />
            {actions.filter((a) => a.from.includes(open.status)).map((a) => <button key={a.key} onClick={() => act(a.key)}>{a.text}</button>)}
          </form>
        ) : <p className="small">Only the legal officer can make decisions on disputes.</p>}
      </>)}
    </section>
  );
}