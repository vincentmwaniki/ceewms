import Evidence from "../components/Evidence";
import { useEffect, useState } from "react";
import { api } from "../api/client";

const next = ["assigned", "investigating", "action_taken", "resolved"];

export default function ReportsPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [open, setOpen] = useState<any>(null);
  const [ups, setUps] = useState<any[]>([]);
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState("");
  const load = async () => { const l = await api("/report-cases"); setRows(l); return l; };
  useEffect(() => { load().catch((e) => setMsg("Could not load: " + e.message)); }, []);
  async function show(r: any) { setOpen(r); setNote(""); setUps(await api(`/report-cases/${r.id}/updates`)); }
  async function act(status: string) {
    setMsg("");
    try {
      await api(`/report-cases/${open.id}/status`, { method: "POST", body: { status, note } });
      const l = await load(); await show(l.find((x: any) => x.id === open.id)); setMsg("Saved.");
    } catch (e: any) { setMsg("Failed: " + e.message); }
  }
  return (
    <section>
      <h1>Community reports</h1>
      {rows.length === 0 ? <p>No reports yet.</p> : (
        <div className="tablewrap"><table>
          <thead><tr><th>code</th><th>category</th><th>ward</th><th>status</th><th>received</th><th>location</th><th>evidence</th><th></th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.id}><td>{r.tracking_code}</td><td>{String(r.category).replace(/_/g, " ")}</td><td>{r.ward}</td><td>{r.status.replace(/_/g, " ")}</td><td>{r.created_at}</td><td>{r.latitude ? <a href={"https://www.google.com/maps?q=" + r.latitude + "," + r.longitude} target="_blank" rel="noreferrer">Map</a> : ""}</td><td>{r.evidence_count}</td><td><button onClick={() => show(r)}>Open</button></td></tr>)}</tbody>
        </table></div>
      )}
      {open && (<>
        <h2>{open.tracking_code}</h2>
        <p>{open.description}</p>
        <p className="small">A report is not proof of an offence and does not create a fine.</p>
        <Evidence listPath={`/report-cases/${open.id}/evidence`} filePath="/evidence/report" />
        <div className="tablewrap"><table><thead><tr><th>when</th><th>status</th><th>by</th><th>note</th></tr></thead>
          <tbody>{ups.map((u, i) => <tr key={i}><td>{u.created_at}</td><td>{u.status.replace(/_/g, " ")}</td><td>{u.actor || "Citizen"}</td><td>{u.note}</td></tr>)}</tbody></table></div>
        {open.status !== "resolved" && (
          <form className="stack" onSubmit={(e) => e.preventDefault()}>
            <textarea placeholder="Note (the reporter can see it)" value={note} onChange={(e) => setNote(e.target.value)} />
            {next.map((s) => <button type="button" key={s} onClick={() => act(s)}>Mark as {s.replace(/_/g, " ")}</button>)}
            {msg && <p className="notice">{msg}</p>}
          </form>
        )}
      </>)}
    </section>
  );
}