import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../api/client";
export function Verify() {
  const [sp] = useSearchParams();
const [no, setNo] = useState(sp.get("no") || ""); const [r, setR] = useState<any>(null); const [err, setErr] = useState("");
useEffect(() => { if (sp.get("no")) api("/public/verify/" + encodeURIComponent(sp.get("no")!)).then(setR).catch((x) => setErr(x.message)); }, []);
  async function go(e: any) { e.preventDefault(); setErr(""); setR(null); try { setR(await api("/public/verify/" + encodeURIComponent(no))); } catch (x: any) { setErr(x.message); } }
  return (<div className="login" data-theme="citizen"><form onSubmit={go}><h1>Verify a ticket</h1>
    <input placeholder="Ticket number e.g. ENV-2026-894321" value={no} onChange={e => setNo(e.target.value)} required /><button>Verify</button>
    {err && <p className="notice">{err}</p>}
    {r && <p>Valid: {r.county} · {r.offence} · Status: {r.status}</p>}
    <p className="small">Personal details are never shown here.</p></form></div>);
}
export function Report() {
  const [f, setF] = useState<any>({ category: "illegal_dumping", description: "", lat: "", lng: "" }); const [msg, setMsg] = useState("");
  const gps = () => navigator.geolocation.getCurrentPosition(p => setF({ ...f, lat: p.coords.latitude, lng: p.coords.longitude }));
  async function go(e: any) { e.preventDefault(); try { const r = await api("/public/reports", { method: "POST", body: f }); setMsg("Submitted. Tracking code: " + r.tracking_code); } catch (x: any) { setMsg("Failed: " + x.message); } }
  return (<div className="login" data-theme="citizen"><form onSubmit={go}><h1>Report an environmental problem</h1>
    <select value={f.category} onChange={e => setF({ ...f, category: e.target.value })}>
      {["illegal_dumping","uncollected_waste","littering_hotspot","overflowing_bin","blocked_drainage","other"].map(c => <option key={c}>{c}</option>)}</select>
    <textarea placeholder="What did you see?" value={f.description} onChange={e => setF({ ...f, description: e.target.value })} required />
    <button type="button" onClick={gps}>Use my location</button><button>Submit report</button>{msg && <p className="notice">{msg}</p>}</form></div>);
}
