import { useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { homeFor } from "../portals";
import CursorTrail from "../components/CursorTrail";
import Scene from "../components/Scene";

const roles = [
  { key: "citizen", title: "Citizen", text: "See your notices, pay, dispute and report problems" },
  { key: "officer", title: "Ticket officer", text: "Issue notices with evidence and exact location" },
  { key: "cwo", title: "Corrective work", text: "Supervise and verify community work" },
  { key: "county", title: "County staff", text: "Administration, legal, finance and waste teams" },
] as const;

type RoleKey = (typeof roles)[number]["key"];

export default function Landing() {
  const { login } = useAuth();
  const nav = useNavigate();
  const emailRef = useRef<HTMLInputElement>(null);
  const [sel, setSel] = useState<RoleKey>("citizen");
  const [id, setId] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");

  const glints = useMemo(
    () =>
      Array.from({ length: 30 }, () => ({
        l: Math.random() * 100,
        t: Math.random() * 65,
        d: Math.random() * 3,
      })),
    []
  );

  const current = roles.find((r) => r.key === sel) ?? roles[0];

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErr("");
    try {
      const u = await login(id, pw);
      nav(homeFor(u.role));
    } catch (x: any) {
      setErr("Login failed: " + x.message);
    }
  }

  return (
    <CursorTrail>
      <Scene />
      {glints.map((g, i) => (
        <span
          key={i}
          className="glint"
          style={{ left: g.l + "%", top: g.t + "%", animationDelay: g.d + "s" }}
        />
      ))}

      <div className="hero">
        <div>
          <span className="crest" style={{ color: "#cfe8da" }}>REPUBLIC OF KENYA</span>
          <h1>Cleaner counties, working together</h1>
          <p className="lead">
            Report problems, receive and settle notices fairly, and see every county team work as one.
          </p>

          <div className="rolegrid">
            {roles.map((r) => (
              <button
                type="button"
                key={r.key}
                className={"glass rolecard" + (sel === r.key ? " on" : "")}
                onClick={() => {
                  setSel(r.key);
                  emailRef.current?.focus();
                }}
              >
                <b>{r.title}</b>
                <span>{r.text}</span>
              </button>
            ))}
          </div>
        </div>

        <form className="glass panel" onSubmit={submit}>
          <h2 style={{ border: 0, margin: 0 }}>Sign in as {current.title}</h2>

          <label>
            Email or phone
            <input
              ref={emailRef}
              value={id}
              onChange={(e) => setId(e.target.value)}
              required
            />
          </label>

          <label>
            Password
            <input
              type="password"
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              required
            />
          </label>

          {err && <p className="notice">{err}</p>}
          <button>Sign in</button>

          <p className="small" style={{ color: "#e3f3ea" }}>
            Your account decides which portal opens.
          </p>
          <p>
            <Link to="/register">Create a citizen account</Link> · <Link to="/join">Staff setup</Link>
          </p>
          <p>
            <Link to="/verify">Verify a ticket</Link> · <Link to="/track">Track a report</Link>
          </p>
        </form>
      </div>

      <div className="blur-edge"><i /><i /><i /></div>
    </CursorTrail>
  );
}