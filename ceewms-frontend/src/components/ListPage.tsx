import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { api } from "../api/client";
export default function ListPage({ title, endpoint, cols }: { title: string; endpoint: string; cols: string[] }) {
  const [rows, setRows] = useState<any[] | null>(null); const [err, setErr] = useState("");
  useEffect(() => { setRows(null); setErr(""); api(endpoint).then(d => setRows(Array.isArray(d) ? d : d.items || [])).catch(e => setErr(e.message)); }, [endpoint]);
  return (<section><h1>{title}</h1>
    {err && <p className="notice">Could not load <code>{endpoint}</code> ({err}). The backend for this module is not connected yet.</p>}
    {!err && !rows && <p>Loading…</p>}
    {rows && (rows.length === 0 ? <p>No records yet.</p> :
      <div className="tablewrap"><table><thead><tr>{cols.map(c => <th key={c}>{c.replace(/_/g, " ")}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={r.id || i}>{cols.map(c => <td key={c}>{c === "ticket_no" && r.id ? <Link to={"/ticket/" + r.id}>{r[c]}</Link> : String(r[c] ?? "")}</td>)}</tr>)}</tbody></table></div>)}
  </section>);
}
