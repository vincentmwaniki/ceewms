import { useEffect, useState } from "react";
import { api } from "../api/client";

const roles = [["officer", "Ticket officer"], ["cwo_supervisor", "Corrective work supervisor"], ["legal_officer", "Legal officer"], ["finance", "Finance officer"], ["waste_officer", "Waste officer"]];
const empty = { full_name: "", email: "", phone: "", role: "officer", ward: "" };

export default function StaffPage() {
  const [inv, setInv] = useState<any[]>([]);
  const [staff, setStaff] = useState<any[]>([]);
  const [f, setF] = useState<any>(empty);
  const [msg, setMsg] = useState("");
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const load = () => {
    api("/invites").then(setInv).catch((e) => setMsg("Could not load: " + e.message));
    api("/users").then(setStaff).catch(() => {});
  };
  useEffect(load, []);

  async function invite(e: any) {
    e.preventDefault(); setMsg("");
    try { await api("/invites", { method: "POST", body: f }); setF(empty); setMsg("Invitation saved. Tell the person to open /join and use this email."); load(); }
    catch (x: any) { setMsg("Failed: " + x.message); }
  }
  async function revoke(id: number) {
    if (!window.confirm("Cancel this invitation?")) return;
    try { await api(`/invites/${id}/revoke`, { method: "POST" }); load(); } catch (x: any) { setMsg("Failed: " + x.message); }
  }

  return (
    <section>
      <h1>Staff and invitations</h1>
      {msg && <p className="notice">{msg}</p>}
      <h2>Invite a staff member</h2>
      <form className="stack" onSubmit={invite}>
        <input placeholder="Full name" value={f.full_name} onChange={set("full_name")} required />
        <input type="email" placeholder="Email (they will use this to create the account)" value={f.email} onChange={set("email")} required />
        <input placeholder="Phone (optional)" value={f.phone} onChange={set("phone")} />
        <select value={f.role} onChange={set("role")}>{roles.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <input placeholder="Ward or town they work in" value={f.ward} onChange={set("ward")} />
        <button>Save invitation</button>
      </form>
      <h2>Invitations</h2>
      {inv.length === 0 ? <p>No invitations yet.</p> : (
        <div className="tablewrap"><table><thead><tr><th>name</th><th>email</th><th>role</th><th>ward</th><th>status</th><th>expires</th><th></th></tr></thead>
          <tbody>{inv.map((i) => <tr key={i.id}><td>{i.full_name}</td><td>{i.email}</td><td>{i.role}</td><td>{i.ward}</td><td>{i.status}</td><td>{i.expires}</td>
            <td>{i.status === "pending" && <button onClick={() => revoke(i.id)}>Cancel</button>}</td></tr>)}</tbody></table></div>
      )}
      <h2>Active accounts</h2>
      <div className="tablewrap"><table><thead><tr><th>name</th><th>email</th><th>role</th><th>status</th></tr></thead>
        <tbody>{staff.map((s) => <tr key={s.id}><td>{s.name}</td><td>{s.email}</td><td>{s.role}</td><td>{s.status}</td></tr>)}</tbody></table></div>
    </section>
  );
}