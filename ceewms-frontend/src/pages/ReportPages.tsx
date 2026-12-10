import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";

const cats = ["illegal_dumping", "uncollected_waste", "littering_hotspot", "overflowing_bin", "blocked_drainage", "improper_disposal", "other"];

export function Report() {
  const [counties, setCounties] = useState<any[]>([]);
  const [f, setF] = useState<any>({ county_id: "", category: "illegal_dumping", ward: "", description: "" });
  const [gps, setGps] = useState<any>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [msg, setMsg] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { api("/public/counties").then(setCounties).catch(() => setMsg("Could not load counties")); }, []);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });

  function capture() {
    setMsg("Getting your exact location...");
    navigator.geolocation.getCurrentPosition(
      (p) => { setGps({ lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy) }); setMsg(""); },
      () => setMsg("Location not available. Allow location access and try again."),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }
    );
  }

  async function go(e: any) {
    e.preventDefault();
    if (!gps) return setMsg("Capture the exact location first.");
    if (!files.length) return setMsg("Add at least one photo or video.");
    if (files.some((x) => x.size > 50 * 1024 * 1024)) return setMsg("A file is larger than 50 MB. Choose a smaller photo or a shorter video.");
    setBusy(true); setMsg("Sending...");
    try {
      const fd = new FormData();
      Object.entries(f).forEach(([k, v]) => fd.append(k, String(v)));
      fd.append("lat", String(gps.lat)); fd.append("lng", String(gps.lng)); fd.append("accuracy", String(gps.acc));
      files.forEach((x) => fd.append("evidence", x));
      const r = await api("/citizen/reports", { method: "POST", form: fd });
      setCode(r.tracking_code); setMsg("");
    } catch (x: any) { setMsg("Could not submit: " + x.message); }
    setBusy(false);
  }

  if (code) return (
    <section><h1>Report received</h1>
      <p className="notice">Your tracking code is <strong>{code}</strong>. Keep it to follow progress.</p>
      <p><Link to="/track">Track a report</Link></p></section>
  );
  return (
    <section>
      <h1>Report an environmental problem</h1>
      <form className="stack" onSubmit={go}>
        <select value={f.county_id} onChange={set("county_id")} required><option value="">Select county</option>{counties.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select value={f.category} onChange={set("category")}>{cats.map((c) => <option key={c} value={c}>{c.replace(/_/g, " ")}</option>)}</select>
        <input placeholder="Ward or area (optional)" value={f.ward} onChange={set("ward")} />
        <textarea placeholder="What did you see? (at least 10 characters)" value={f.description} onChange={set("description")} required />
        <h2>Exact location (required)</h2>
        <button type="button" onClick={capture}>Use my location</button>
        <p>{gps ? "Captured: " + gps.lat.toFixed(6) + ", " + gps.lng.toFixed(6) + " (accuracy " + gps.acc + " m)" : "Not captured yet"}</p>
        <h2>Photo or video (required)</h2>
        <input type="file" accept="image/*,video/*" capture="environment" multiple onChange={(e) => setFiles(Array.from(e.target.files || []))} />
        <p className="small">{files.length} file(s) selected. A report does not create a fine. It starts a county review.</p>
        <button disabled={busy}>Submit report</button>
        {msg && <p className="notice">{msg}</p>}
      </form>
    </section>
  );
}

export function Track() {
  const [code, setCode] = useState("");
  const [r, setR] = useState<any>(null);
  const [err, setErr] = useState("");
  async function go(e: any) {
    e.preventDefault(); setErr(""); setR(null);
    try { setR(await api("/public/reports/" + encodeURIComponent(code.trim()))); } catch (x: any) { setErr("Report not found. Check the code."); }
  }
  return (
    <div className="login" data-theme="citizen"><form onSubmit={go}>
      <span className="crest">REPUBLIC OF KENYA</span><h1>Track a report</h1>
      <input placeholder="Tracking code, e.g. RPT-1A2B3C4D" value={code} onChange={(e) => setCode(e.target.value)} required />
      <button>Check progress</button>{err && <p className="notice">{err}</p>}
      {r && (<div>
        <p><strong>{r.county}</strong>: {r.category.replace(/_/g, " ")}<br />Status: <strong>{r.status.replace(/_/g, " ")}</strong> (since {r.created_at})</p>
        <table><thead><tr><th>when</th><th>status</th><th>note</th></tr></thead>
          <tbody>{r.updates.map((u: any, i: number) => <tr key={i}><td>{u.created_at}</td><td>{u.status.replace(/_/g, " ")}</td><td>{u.note}</td></tr>)}</tbody></table>
      </div>)}
      <p><Link to="/report">Make a report (account needed)</Link></p>
    </form></div>
  );
}