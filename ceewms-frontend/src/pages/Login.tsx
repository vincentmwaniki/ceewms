import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { homeFor } from "../portals";

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [id, setId] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");

  async function submit(e: any) {
    e.preventDefault();
    setErr("");
    try {
      const u = await login(id, pw);
      nav(homeFor(u.role));
    } catch (x: any) {
      setErr("Login failed: " + x.message + " (is the backend running?)");
    }
  }

  return (
    <div className="login" data-theme="citizen">
      <form onSubmit={submit}>
        <span className="crest">REPUBLIC OF KENYA</span>
        <h1>County Environmental Enforcement and Waste Management System</h1>
        <label>Email or phone<input value={id} onChange={(e) => setId(e.target.value)} required /></label>
        <label>Password<input type="password" value={pw} onChange={(e) => setPw(e.target.value)} required /></label>
        {err && <p className="notice">{err}</p>}
        <button>Sign in</button>
        <p><Link to="/verify">Verify a ticket</Link> · <Link to="/report">Report illegal dumping</Link></p>
        <p><Link to="/join">New staff? Create your account</Link></p>
        <p><Link to="/register">Create a citizen account</Link></p>
      </form>
    </div>
  );
}