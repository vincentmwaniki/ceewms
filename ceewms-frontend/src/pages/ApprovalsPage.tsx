import { useEffect, useState } from "react";
import { api } from "../api/client";
import { useAuth } from "../auth/AuthContext";

const actions = [
  { key: "submit", label: "Submit for review", stage: "draft", role: "county_admin" },
  { key: "approve", label: "Approve", stage: "in_review", role: "legal_officer" },
  { key: "reject", label: "Return to draft", stage: "in_review", role: "legal_officer" },
  { key: "publish", label: "Publish", stage: "approved", role: "county_admin" },
];

export default function ApprovalsPage() {
  const { user } = useAuth();
  const [rows, setRows] = useState<any[]>([]);
  const [msg, setMsg] = useState("");
  const load = () => api("/rules/approvals").then(setRows).catch((e) => setMsg("Could not load: " + e.message));
  useEffect(() => { load(); }, []);

  async function act(id: number, key: string) {
    setMsg("");
    try { await api(`/rules/versions/${id}/${key}`, { method: "POST" }); load(); }
    catch (e: any) { setMsg("Failed: " + e.message); }
  }

  return (
    <section>
      <h1>Rule approvals</h1>
      {msg && <p className="notice">{msg}</p>}
      {rows.length === 0 ? <p>Nothing waiting.</p> : (
        <div className="tablewrap"><table>
          <thead><tr><th>offence</th><th>version</th><th>penalty</th><th>stage</th><th>legal reference</th><th>effective date</th><th>created by</th><th>action</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}>
              <td>{r.offence}</td><td>{r.version}</td><td>{r.penalty}</td><td>{r.stage}</td>
              <td>{r.legal_reference}</td><td>{r.effective_date}</td><td>{r.created_by}</td>
              <td>{actions.filter((a) => a.stage === r.stage && a.role === user.role).map((a) => (
                <button key={a.key} onClick={() => act(r.id, a.key)}>{a.label}</button>
              ))}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </section>
  );
}