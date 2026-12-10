import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { Portal } from "../portals";
import { useBranding, logoUrl } from "../branding";

const only: Record<string, string[]> = {
  tickets: ["county_admin", "legal_officer", "finance", "cwo_supervisor"],
  rules: ["county_admin", "legal_officer"],
  approvals: ["county_admin", "legal_officer"],
  officers: ["county_admin"],
  cwo: ["county_admin", "cwo_supervisor"],
  payments: ["county_admin", "finance"],
  disputes: ["county_admin", "legal_officer"],
  reports: ["county_admin", "waste_officer"],
  waste: ["county_admin", "waste_officer"],
  inspections: ["county_admin", "waste_officer"],
  wards: ["county_admin"],
  audit: ["county_admin", "legal_officer"],
  "payment-settings": ["county_admin"],
  branding: ["county_admin"],
};

export default function Shell({ portal, extra = [] }: { portal: Portal; extra?: { label: string; path: string }[] }) {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const b = useBranding();
  const links = [...extra, ...portal.items].filter((l) => portal.key !== "county" || !only[l.path] || only[l.path].includes(user?.role));
  const style: any = b?.primary_color ? { "--accent": b.primary_color } : undefined;
  return (
    <div className="shell" data-theme={portal.key} style={style}>
      <header>
        <div className="brand">
          {b?.has_logo && <img className="logo" src={logoUrl(b.county_id, b.v)} alt="" />}
          <div><span className="crest">REPUBLIC OF KENYA</span><strong>{user?.countyName || "CEEWMS"}</strong> · {portal.title}</div>
        </div>
        <div>{user?.name}{user?.ward ? " · " + user.ward : ""} <button onClick={() => { logout(); nav("/login"); }}>Sign out</button></div>
      </header>
      <div className="body">
        <nav>{links.map((l) => <NavLink key={l.path} to={`${portal.base}/${l.path}`}>{l.label}</NavLink>)}</nav>
        <main><Outlet /></main>
      </div>
    </div>
  );
}