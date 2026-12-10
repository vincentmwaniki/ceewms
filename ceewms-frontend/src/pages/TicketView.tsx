import { useBranding, logoUrl } from "../branding";
import Evidence from "../components/Evidence";
import { useAuth } from "../auth/AuthContext";
import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { api } from "../api/client";

export default function TicketView() {
  const { id } = useParams();
  const { user } = useAuth();
  const b = useBranding();
  const [t, setT] = useState<any>(null);
  const [err, setErr] = useState("");
  useEffect(() => { api((user.role === "citizen" ? "/citizen/tickets/" : "/tickets/") + id).then(setT).catch((e) => setErr(e.message)); }, [id]);
  if (err) return <p className="notice">Could not load ticket ({err}).</p>;
  if (!t) return <p>Loading…</p>;
  const link = window.location.origin + "/verify?no=" + encodeURIComponent(t.ticket_no);
  return (
    <div className="paper">
      <p className="noprint"><button onClick={() => window.print()}>Print / Save as PDF</button> <Link to={-1 as any}>Back</Link></p>
      <div className="notice-doc">
        {b?.has_logo && <img className="logo" src={logoUrl(b.county_id, b.v)} alt="" />}
        <p className="crest">REPUBLIC OF KENYA</p>
        <h2>{t.county} County Government</h2>
        <h1>ENVIRONMENTAL INFRACTION NOTICE</h1>
        <table><tbody>
          <tr><th>Ticket number</th><td><strong>{t.ticket_no}</strong></td></tr>
          <tr><th>Date / time issued</th><td>{t.issued_at}</td></tr>
          <tr><th>Issuing officer</th><td>{t.officer}</td></tr>
          <tr><th>Offender</th><td>{t.offender_name}</td></tr>
          <tr><th>ID number</th><td>{t.offender_id_number}</td></tr>
          <tr><th>Phone</th><td>{t.offender_phone}</td></tr>
          <tr><th>Offence</th><td>{t.offence_name}</td></tr>
          <tr><th>Penalty</th><td>KES {Number(t.penalty_amount).toLocaleString()}</td></tr>
          <tr><th>Corrective work option</th><td>{t.cwo_hours ? t.cwo_hours + " hours of supervised environmental work" : "Not available for this offence"}</td></tr>
          <tr><th>Ward</th><td>{t.ward || "-"}</td></tr>
          <tr><th>Location</th><td>{t.latitude ? <a href={"https://www.google.com/maps?q=" + t.latitude + "," + t.longitude} target="_blank" rel="noreferrer">{t.latitude}, {t.longitude} (open map)</a> : "-"}</td></tr>
          <tr><th>Legal reference</th><td>{t.legal_reference}</td></tr>
         <tr><th>Status</th><td>{t.status}</td></tr>
         <tr><th>Identity check</th><td>{t.id_verification === "verified" ? "Verified against official records" : "Not yet verified against official records"}</td></tr>
        </tbody></table>
        <div className="qrrow">
          <QRCodeSVG value={link} size={120} />
          <p className="small">Scan to verify this notice.<br />{link}</p>
        </div>
        {t.payment ? (
  <div className="small"><strong>How to pay</strong><br />{t.payment.provider}: {t.payment.channel}<br />Account / reference: <strong>{t.payment.reference}</strong><br />{t.payment.instructions}</div>
) : (
  <p className="small"><strong>Payment:</strong> this county has not published its payment details yet.</p>
)}
        <p className="small"><strong>Disputes:</strong> you may dispute this notice through the county's dispute process. This notice is issued under the county's published enforcement rules.</p>
      </div>
      {user.role !== "citizen" && <Evidence listPath={`/tickets/${id}/evidence`} filePath="/evidence/ticket" />}
    </div>
  );
}