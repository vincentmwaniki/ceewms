import { useEffect, useState } from "react";
import { api } from "../api/client";
import { useAuth } from "../auth/AuthContext";

const kes = (n: number) => "KES " + Number(n || 0).toLocaleString();

export default function Dashboard() {
  const { user } = useAuth();
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState("");
  useEffect(() => { api("/dashboard").then(setD).catch((e) => setErr(e.message)); }, []);
  if (err) return <p className="notice">Could not load the dashboard ({err}).</p>;
  if (!d) return <p>Loading…</p>;
  const cards: [string, any][] = [
    ["Issued today", d.today], ["Issued this month", d.this_month], ["Total tickets", d.total],
    ["Paid", d.paid], ["Outstanding", d.outstanding], ["Disputed", d.disputed],
    ["Fines assessed", kes(d.assessed)], ["Payments received", kes(d.collected)], ["Unpaid", kes(d.unpaid)],
  ];
  return (
    <section>
      <h1>{user.role === "officer" ? "My activity" : "County overview"}</h1>
      <div className="cards">{cards.map(([label, v]) => <div className="card" key={label}><b>{v}</b><span>{label}</span></div>)}</div>
      <h2>Most issued offences</h2>
      {d.top_offences.length === 0 ? <p>No tickets yet.</p> : (
        <div className="tablewrap"><table><thead><tr><th>offence</th><th>tickets</th></tr></thead>
          <tbody>{d.top_offences.map((o: any) => <tr key={o.offence}><td>{o.offence}</td><td>{o.tickets}</td></tr>)}</tbody></table></div>
      )}
    </section>
  );
}