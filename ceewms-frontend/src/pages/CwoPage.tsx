import { useEffect, useState } from "react";
import { api } from "../api/client";
import { useAuth } from "../auth/AuthContext";

const empty = { hours: "", work_date: "", location: "", note: "" };

export default function CwoPage() {
  const { user } = useAuth();
  const [rows, setRows] = useState<any[]>([]);
  const [open, setOpen] = useState<any>(null);
  const [sessions, setSessions] = useState<any[]>([]);
  const [f, setF] = useState<any>(empty);
  const [msg, setMsg] = useState("");
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const load = async () => { const l = await api("/cwo-orders"); setRows(l); return l; };
  useEffect(() => { load().catch((e) => setMsg("Could not load: " + e.message)); }, []);

  async function show(o: any) { setOpen(o); setSessions(await api(`/cwo-orders/${o.id}/sessions`)); }
  async function refresh() { const l = await load(); await show(l.find((x: any) => x.id === open.id)); }

  async function addSession(e: any) {
    e.preventDefault(); setMsg("");
    try {
      await api(`/cwo-orders/${open.id}/sessions`, { method: "POST", body: { ...f, hours: Number(f.hours) } });
      setF(empty); await refresh(); setMsg("Hours recorded.");
    } catch (x: any) { setMsg("Failed: " + x.message); }
  }
  async function verify() {
    setMsg("");
    try { await api(`/cwo-orders/${open.id}/verify`, { method: "POST" }); await refresh(); setMsg("Verified. The order is closed."); }
    catch (x: any) { setMsg("Failed: " + x.message); }
  }

  return (
    <section>
      <h1>Corrective work</h1>
      {msg && <p className="notice">{msg}</p>}
      {rows.length === 0 ? <p>No corrective work orders yet.</p> : (
        <div className="tablewrap"><table>
          <thead><tr><th>ticket</th><th>offender</th><th>offence</th><th>hours done</th><th>status</th><th></th></tr></thead>
          <tbody>{rows.map((o) => (
            <tr key={o.id}><td>{o.ticket_no}</td><td>{o.offender_name}</td><td>{o.offence}</td><td>{o.completed_hours} of {o.required_hours}</td><td>{o.status}</td>
              <td><button onClick={() => show(o)}>Open</button></td></tr>
          ))}</tbody>
        </table></div>
      )}
      {open && (<>
        <h2>{open.ticket_no}: {open.completed_hours} of {open.required_hours} hours</h2>
        <div className="tablewrap"><table><thead><tr><th>date</th><th>hours</th><th>location</th><th>note</th><th>recorded by</th></tr></thead>
          <tbody>{sessions.map((s, i) => <tr key={i}><td>{s.work_date}</td><td>{s.hours}</td><td>{s.location}</td><td>{s.note}</td><td>{s.recorded_by}</td></tr>)}</tbody></table></div>
        {user.role === "cwo_supervisor" && ["assigned", "in_progress"].includes(open.status) ? (<>
          <h2>Record a work session</h2>
          <form className="stack" onSubmit={addSession}>
            <input type="number" min="1" max="12" placeholder="Hours worked (whole number)" value={f.hours} onChange={set("hours")} required />
            <label>Date<input type="date" value={f.work_date} onChange={set("work_date")} required /></label>
            <input placeholder="Work location" value={f.location} onChange={set("location")} />
            <input placeholder="Note (optional)" value={f.note} onChange={set("note")} />
            <button>Record hours</button>
          </form>
          {open.completed_hours >= open.required_hours && <p><button onClick={verify}>Verify completion and close</button></p>}
        </>) : <p className="small">Only the CWO supervisor can record hours and verify completion.</p>}
      </>)}
    </section>
  );
}