import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { api } from "../api/client";

export default function Join() {
  const { pathname } = useLocation();
  const kind = pathname === "/register" ? "citizen" : "staff";
  const [step, setStep] = useState(1);
  const [f, setF] = useState({ email: "", name: "", otp: "", password: "" });
  const [msg, setMsg] = useState("");
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });

  async function start(e: any) {
    e.preventDefault(); setMsg("Sending...");
    try {
      await api(`/public/${kind}/start`, { method: "POST", body: { email: f.email } });
      setStep(2);
      setMsg(kind === "citizen" ? "If this email can create an account, a code was sent to it." : "If this email has been approved by your county, a code was sent to it.");
    } catch (x: any) { setMsg("Failed: " + x.message); }
  }

  async function finish(e: any) {
    e.preventDefault(); setMsg("Saving...");
    try { await api(`/public/${kind}/complete`, { method: "POST", body: f }); setStep(3); setMsg(""); }
    catch (x: any) { setMsg("Failed: " + x.message); }
  }

  return (
    <div className="login" data-theme="citizen">
      {step === 3 ? (
        <div className="notice"><h1>Account created</h1><p>You can now <Link to="/login">sign in</Link>.</p></div>
      ) : (
        <form onSubmit={step === 1 ? start : finish}>
          <span className="crest">REPUBLIC OF KENYA</span>
          <h1>{kind === "citizen" ? "Create your citizen account" : "Staff account setup"}</h1>
          {kind === "staff" && <p className="small">Only people approved by their county administrator can create an account.</p>}
          <input type="email" placeholder={kind === "citizen" ? "Your email" : "Your approved email"} value={f.email} onChange={set("email")} required disabled={step === 2} />
          {step === 2 && (<>
            <input placeholder="Your full name" value={f.name} onChange={set("name")} required />
            <input placeholder="6-digit code from your email" value={f.otp} onChange={set("otp")} required />
            <input type="password" placeholder="Choose a password (at least 10 characters)" value={f.password} onChange={set("password")} required />
          </>)}
          <button>{step === 1 ? "Send me a code" : "Create my account"}</button>
          {msg && <p className="notice">{msg}</p>}
          <p><Link to="/login">Back to sign in</Link></p>
        </form>
      )}
    </div>
  );
}
