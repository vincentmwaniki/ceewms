import { logoUrl } from "../branding";
import { useState } from "react";
import { useParams } from "react-router-dom";
import { api } from "../api/client";

export default function PublicTicket() {
  const { token } = useParams();
  const [idn, setIdn] = useState("");
  const [t, setT] = useState<any>(null);
  const [err, setErr] = useState("");
  const [showD, setShowD] = useState(false);
  const [stmt, setStmt] = useState("");
  const [dm, setDm] = useState("");
  const [cm, setCm] = useState("");
const cwoDone = cm.startsWith("Corrective");
async function chooseCwo() {
  if (!window.confirm("Choose corrective work instead of paying the fine?")) return;
  setCm("Sending...");
  try {
    const r = await api(`/public/ticket/${token}/cwo`, { method: "POST", body: { id_number: idn } });
    setCm("Corrective work chosen: " + r.hours + " hours of supervised work. The county will contact you.");
  } catch (x: any) { setCm("Could not submit: " + x.message); }
}

  async function open(e: any) {
    e.preventDefault(); setErr("");
    try { setT(await api("/public/ticket/" + token, { method: "POST", body: { id_number: idn } })); }
    catch (x: any) { setErr("These details do not match, or there have been too many attempts. Try again later."); }
  }

  async function sendDispute(e: any) {
    e.preventDefault(); setDm("Sending...");
    try {
      await api(`/public/ticket/${token}/dispute`, { method: "POST", body: { id_number: idn, statement: stmt } });
      setDm("Your dispute was received. The county will review it.");
      setShowD(false);
    } catch (x: any) { setDm("Could not submit: " + x.message); }
  }

  if (!t) return (
    <div className="login" data-theme="citizen"><form onSubmit={open}>
      <span className="crest">REPUBLIC OF KENYA</span><h1>Your environmental notice</h1>
      <label>Enter the ID number you gave the officer<input value={idn} onChange={(e) => setIdn(e.target.value)} required /></label>
      {err && <p className="notice">{err}</p>}<button>Open notice</button>
    </form></div>
  );

  const disputed = dm.startsWith("Your dispute");
  return (
    <div className="paper">
      <p className="noprint"><button onClick={() => window.print()}>Print / Save as PDF</button></p>
      <div className="notice-doc">
        <img className="logo" src={logoUrl(t.county_id, 0)} alt="" onError={(e) => (e.currentTarget.style.display = "none")} />
        <p className="crest">REPUBLIC OF KENYA</p><h2>{t.county} County Government</h2><h1>ENVIRONMENTAL INFRACTION NOTICE</h1>
        <table><tbody>
          <tr><th>Ticket number</th><td><strong>{t.ticket_no}</strong></td></tr>
          <tr><th>Issued</th><td>{t.issued_at}</td></tr>
          <tr><th>Offender</th><td>{t.offender_name}</td></tr>
          <tr><th>Offence</th><td>{t.offence_name}</td></tr>
          <tr><th>Penalty</th><td>KES {Number(t.penalty_amount).toLocaleString()}</td></tr>
          <tr><th>Corrective work option</th><td>{t.cwo_hours ? t.cwo_hours + " hours of supervised environmental work" : "Not available for this offence"}</td></tr>
          <tr><th>Legal reference</th><td>{t.legal_reference}</td></tr>
          <tr><th>Status</th><td>{disputed ? "disputed" : t.status}</td></tr>
        </tbody></table>
        {t.payment ? (
          <div className="small"><strong>How to pay</strong><br />{t.payment.provider}: {t.payment.channel}<br />Account / reference: <strong>{t.payment.reference}</strong><br />{t.payment.instructions}</div>
        ) : (
          <p className="small">This county has not published its payment details yet.</p>
        )}
        {t.status === "issued" && !showD && !disputed && (
          <p className="noprint"><button onClick={() => setShowD(true)}>Dispute this notice</button></p>
        )}
        {showD && (
          <form className="stack noprint" onSubmit={sendDispute}>
            <textarea placeholder="Explain why you dispute this notice" value={stmt} onChange={(e) => setStmt(e.target.value)} required />
            <button>Submit dispute</button>
          </form>
        )}
        {t.status === "issued" && t.cwo_hours && !cwoDone && !disputed && <p className="noprint"><button onClick={chooseCwo}>Do corrective work instead of paying</button></p>}
{dm && <p className="notice">{dm}</p>}
{cm && <p className="notice">{cm}</p>}
      </div>
    </div>
  );
}