import { useEffect, useState } from "react";
import { api } from "../api/client";

const empty = { offence: "", classification: "", description: "", penalty: "", cwo_hours: "", legal_reference: "", effective_date: "" };

export default function RulesPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [f, setF] = useState<any>(empty);
  const [editing, setEditing] = useState<any>(null);
  const [msg, setMsg] = useState("");
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const load = () => api("/rules").then(setRows).catch((e) => setMsg("Could not load: " + e.message));
  useEffect(() => { load(); }, []);

  async function run(fn: () => Promise<any>, okMsg: string) {
    setMsg("Working...");
    try { await fn(); setMsg(okMsg); load(); } catch (e: any) { setMsg("Failed: " + e.message); }
  }

  function submit(e: any) {
    e.preventDefault();
    const body = { ...f, penalty: Number(f.penalty), cwo_hours: f.cwo_hours ? Number(f.cwo_hours) : null, effective_date: f.effective_date || null };
    const call = editing ? () => api(`/rules/${editing.id}/new-version`, { method: "POST", body }) : () => api("/rules", { method: "POST", body });
    run(call, "Saved as a DRAFT. It must be reviewed, approved and published before it applies.");
    setF(empty);
    setEditing(null);
  }

  function startChange(r: any) {
    setEditing({ id: r.id, offence: r.offence });
    setF({ ...empty, penalty: r.penalty, cwo_hours: r.cwo_hours || "" });
    window.scrollTo(0, document.body.scrollHeight);
  }

  return (
    <section>
      <h1>Offences & penalties</h1>
      {msg && <p className="notice">{msg}</p>}
      {rows.length === 0 ? <p>No records yet.</p> : (
        <div className="tablewrap"><table>
          <thead><tr><th>offence</th><th>penalty</th><th>cwo hours</th><th>version</th><th>status</th><th>effective date</th><th>actions</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.version_id}>
              <td>{r.offence}</td><td>{r.penalty}</td><td>{r.cwo_hours}</td><td>{r.version}</td><td>{r.status}</td><td>{r.effective_date}</td>
              <td>
                {r.status === "published" && <>
                  <button onClick={() => startChange(r)}>Change</button>{" "}
                  <button onClick={() => window.confirm("Deactivate this offence? It stays in the history.") && run(() => api(`/rules/${r.id}/retire`, { method: "POST" }), "Offence deactivated.")}>Deactivate</button>
                </>}
                {r.status === "draft" && (
                  <button onClick={() => window.confirm("Delete this draft?") && run(() => api(`/rules/versions/${r.version_id}`, { method: "DELETE" }), "Draft deleted.")}>Delete draft</button>
                )}
              </td>
            </tr>
          ))}</tbody>
        </table></div>
      )}

      <h2>{editing ? `New version of: ${editing.offence}` : "Add a new offence"}</h2>
      <form className="stack" onSubmit={submit}>
        {!editing && <>
          <input placeholder="Offence name (e.g. Minor littering)" value={f.offence} onChange={set("offence")} required />
          <input placeholder="Classification (e.g. Category A)" value={f.classification} onChange={set("classification")} />
          <textarea placeholder="Description" value={f.description} onChange={set("description")} />
        </>}
        <input type="number" min="0" placeholder="Penalty in KES" value={f.penalty} onChange={set("penalty")} required />
        <input type="number" min="0" placeholder="Corrective work hours (optional)" value={f.cwo_hours} onChange={set("cwo_hours")} />
        <input placeholder="Legal reference (required)" value={f.legal_reference} onChange={set("legal_reference")} required />
        <label>Effective date<input type="date" value={f.effective_date} onChange={set("effective_date")} /></label>
        <button>{editing ? "Save new version" : "Save draft"}</button>
        {editing && <button type="button" onClick={() => { setEditing(null); setF(empty); }}>Cancel change</button>}
      </form>
    </section>
  );
}