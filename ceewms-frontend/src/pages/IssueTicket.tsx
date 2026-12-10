import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";

const blank = { name: "", id_number: "", phone: "", email: "", ward: "", offence_id: "", description: "" };

export default function IssueTicket() {
  const [offences, setOffences] = useState<any[]>([]);
  const [f, setF] = useState<any>(blank);
  const [gps, setGps] = useState<any>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [clientId, setClientId] = useState(() => crypto.randomUUID());
  const [msg, setMsg] = useState("");
  const [newId, setNewId] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  useEffect(() => { api("/rules?active=1").then(setOffences).catch((e) => setMsg("Cannot load offences: " + e.message)); }, []);

  function capture() {
    setMsg("Getting your exact location...");
    navigator.geolocation.getCurrentPosition(
      (p) => { setGps({ lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy) }); setMsg(""); },
      () => setMsg("Location not available. Allow location access and try again."),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }
    );
  }

  async function submit(e: any) {
    e.preventDefault();
    if (!gps) return setMsg("Capture the GPS location first.");
    if (!files.length) return setMsg("Add at least one photo or video as evidence.");
    if (files.some((x) => x.size > 50 * 1024 * 1024)) return setMsg("A file is larger than 50 MB. Choose a smaller photo or a shorter video.");
    setBusy(true); setMsg("Sending...");
    try {
      const fd = new FormData();
      Object.entries(f).forEach(([k, v]) => fd.append(k, String(v)));
      fd.append("lat", String(gps.lat)); fd.append("lng", String(gps.lng)); fd.append("accuracy", String(gps.acc));
      fd.append("clientId", clientId);
      files.forEach((x) => fd.append("evidence", x));
      const t = await api("/tickets", { method: "POST", form: fd });
      setMsg("Ticket issued: " + t.ticket_no + (t.email === "sent" ? ". Emailed." : t.email === "failed" ? ". Email failed." : "") + (t.sms === "sent" ? " SMS sent." : t.sms === "failed" ? " SMS failed." : ""));
      setNewId(t.id); setF(blank); setGps(null); setFiles([]); setClientId(crypto.randomUUID());
    } catch (x: any) { setMsg("Failed: " + x.message); }
    setBusy(false);
  }

  const sel = offences.find((o) => String(o.id) === String(f.offence_id));
  return (
    <section>
      <h1>Issue environmental notice</h1>
      <form className="stack" onSubmit={submit}>
        <h2>1. Offender</h2>
        <input placeholder="Full name" value={f.name} onChange={set("name")} required />
        <input placeholder="National ID / passport" value={f.id_number} onChange={set("id_number")} required />
        <input placeholder="Phone" value={f.phone} onChange={set("phone")} required />
        <input type="email" placeholder="Offender email (optional)" value={f.email} onChange={set("email")} />
        <input placeholder="Ward" value={f.ward} onChange={set("ward")} />
        <h2>2. Exact location (required)</h2>
        <button type="button" onClick={capture}>Capture GPS</button>
        <p>{gps ? "Captured: " + gps.lat.toFixed(6) + ", " + gps.lng.toFixed(6) + " (accuracy " + gps.acc + " m)" : "Not captured yet"}</p>
        <h2>3. Offence (set by your county)</h2>
        <select value={f.offence_id} onChange={set("offence_id")} required>
          <option value="">Select</option>
          {offences.map((o) => <option key={o.id} value={o.id}>{o.offence}</option>)}
        </select>
        {sel && <p>Penalty: KES {sel.penalty} · Corrective work: {sel.cwo_hours ?? "n/a"} hours (read-only)</p>}
        <h2>4. Evidence (required)</h2>
        <input type="file" accept="image/*,video/*" capture="environment" multiple onChange={(e) => setFiles(Array.from(e.target.files || []))} />
        <p className="small">{files.length} file(s) selected</p>
        <textarea placeholder="Description" value={f.description} onChange={set("description")} />
        <h2>5. Confirm</h2>
        <button disabled={busy}>Issue ticket</button>
        {msg && <p className="notice">{msg}</p>}
        {newId && <p><Link to={"/ticket/" + newId}>Open the printable notice</Link></p>}
      </form>
    </section>
  );
}