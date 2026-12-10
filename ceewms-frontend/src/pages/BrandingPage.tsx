import { useEffect, useState } from "react";
import { api } from "../api/client";
import { logoUrl } from "../branding";

export default function BrandingPage() {
  const [b, setB] = useState<any>(null);
  const [color, setColor] = useState("#14452f");
  const [msg, setMsg] = useState("");
  const [removing, setRemoving] = useState(false);

  const load = () =>
    api("/branding")
      .then((d) => {
        setB(d);
        if (d.primary_color) setColor(d.primary_color);
      })
      .catch((e) => setMsg("Could not load: " + e.message));

  useEffect(() => {
    load();
  }, []);

  async function saveColor(e: any) {
    e.preventDefault();
    setMsg("Saving...");
    try {
      await api("/branding", { method: "PUT", body: { primary_color: color } });
      setMsg("Colour saved. Press F5 to see it everywhere.");
      load();
    } catch (x: any) {
      setMsg("Failed: " + x.message);
    }
  }

  async function upload(e: any) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 1024 * 1024) return setMsg("The logo must be 1 MB or smaller.");
    setMsg("Uploading...");
    try {
      const fd = new FormData();
      fd.append("logo", f);
      await api("/branding/logo", { method: "POST", form: fd });
      setMsg("Logo saved. Press F5 to see it in the header.");
      load();
    } catch (x: any) {
      setMsg("Failed: " + x.message);
    }
  }

  async function removeLogo() {
    const name = b?.county_name || "this county";
    const ok = window.confirm(
      `Remove the ${name} logo?\n\nStaff will no longer see it in the header until you upload a new one.`
    );
    if (!ok) return;

    setRemoving(true);
    setMsg("Removing logo...");
    try {
      await api("/branding/logo", { method: "DELETE" });
      setMsg("Logo removed. Press F5 to update the header.");
      load();
    } catch (x: any) {
      setMsg("Failed: " + x.message);
    } finally {
      setRemoving(false);
    }
  }

  return (
    <section>
      <h1>County branding</h1>
      {msg && <p className="notice">{msg}</p>}

      <h2>Preview</h2>
      <div
        style={{
          background: color,
          color: "#fff",
          padding: ".8rem 1rem",
          display: "flex",
          alignItems: "center",
          gap: ".7rem",
          fontFamily: "system-ui",
        }}
      >
        {b?.has_logo && <img className="logo" src={logoUrl(b.county_id, b.v)} alt="" />}
        <div>
          <span className="crest" style={{ color: "#dfeee5" }}>REPUBLIC OF KENYA</span>
          <strong>{b?.county_name}</strong> · County Administration
        </div>
      </div>

      <h2>Main colour</h2>
      <form className="stack" onSubmit={saveColor}>
        <input
          type="color"
          value={color}
          onChange={(e) => setColor(e.target.value)}
          style={{ height: 48 }}
        />
        <p className="small">
          Choose a dark colour so white text stays readable. Colours that are too light are refused.
        </p>
        <button>Save colour</button>
      </form>

      <h2>Logo</h2>
      <div className="stack">
        <input type="file" accept="image/png,image/jpeg,image/webp" onChange={upload} />
        <p className="small">
          PNG, JPEG or WebP, up to 1 MB. A transparent or white background works best.
        </p>
        {b?.has_logo && (
          <button
            type="button"
            className="danger-button"
            onClick={removeLogo}
            disabled={removing}
          >
            {removing ? "Removing..." : "Remove logo"}
          </button>
        )}
      </div>
    </section>
  );
}