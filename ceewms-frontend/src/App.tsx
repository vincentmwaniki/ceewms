import BrandingPage from "./pages/BrandingPage";
import Landing from "./pages/Landing";
import ClaimTicket from "./pages/ClaimTicket";
import Join from "./pages/Join";
import StaffPage from "./pages/StaffPage";
import CwoPage from "./pages/CwoPage";
import { Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "./auth/AuthContext";
import { portals, homeFor } from "./portals";
import Shell from "./layouts/Shell";
import ListPage from "./components/ListPage";
import Login from "./pages/Login";
import IssueTicket from "./pages/IssueTicket";
import Dashboard from "./pages/Dashboard";
import RulesPage from "./pages/RulesPage";
import ApprovalsPage from "./pages/ApprovalsPage";
import PaymentsPage from "./pages/PaymentsPage";
import PaymentSettings from "./pages/PaymentSettings";
import DisputesPage from "./pages/DisputesPage";
import TicketView from "./pages/TicketView";
import PublicTicket from "./pages/PublicTicket";
import { Verify } from "./pages/Public";
import { Report, Track } from "./pages/ReportPages";
import ReportsPage from "./pages/ReportsPage";

function Guard({ roles, children }: { roles: string[]; children: JSX.Element }) {
  const { user } = useAuth(); // UI guard only. The REAL security check happens on the backend.
  if (!user) return <Navigate to="/login" replace />;
  return roles.includes(user.role) ? children : <Navigate to={homeFor(user.role)} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
<Route path="/login" element={<Landing />} />
      <Route path="/join" element={<Join />} />
      <Route path="/register" element={<Join />} />
      <Route path="/verify" element={<Verify />} />
      <Route path="/report" element={<Guard roles={["citizen"]}><Navigate to="/citizen/report" replace /></Guard>} />
      <Route path="/track" element={<Track />} />

      {portals.map((p) => {
        const extra =
  p.key === "officer"
    ? [{ label: "Dashboard", path: "dashboard" }, { label: "Issue notice", path: "issue" }]
    : p.key === "county"
    ? [{ label: "Dashboard", path: "dashboard" }, { label: "Payment settings", path: "payment-settings" }, { label: "County branding", path: "branding" }]
    : p.key === "citizen"
? [{ label: "Report a problem", path: "report" }, { label: "Add a ticket", path: "claim" }]
    : [];
          p.key === "officer"
            ? [{ label: "Dashboard", path: "dashboard" }, { label: "Issue notice", path: "issue" }]
            : p.key === "county"
            ? [{ label: "Dashboard", path: "dashboard" }, { label: "Payment settings", path: "payment-settings" }, { label: "County branding", path: "branding" }]
            : [];
        const custom: any =
          p.key === "county"
            ? { rules: <RulesPage />, approvals: <ApprovalsPage />, payments: <PaymentsPage />, disputes: <DisputesPage />, cwo: <CwoPage />, reports: <ReportsPage />, officers: <StaffPage /> }
            : {};
        return (
          <Route key={p.key} path={p.base} element={<Guard roles={p.roles}><Shell portal={p} extra={extra} /></Guard>}>
            <Route index element={<Navigate to={p.key === "officer" || p.key === "county" ? "dashboard" : p.items[0].path} replace />} />
            {(p.key === "county" || p.key === "officer") && <Route path="dashboard" element={<Dashboard />} />}
            {p.key === "officer" && <Route path="issue" element={<IssueTicket />} />}
            {p.key === "county" && <Route path="payment-settings" element={<PaymentSettings />} />}
            {p.key === "county" && <Route path="branding" element={<BrandingPage />} />}
            {p.key === "citizen" && <Route path="claim" element={<ClaimTicket />} />}
            {p.key === "citizen" && <Route path="report" element={<Report />} />}
            {p.items.map((i) => (
              <Route key={i.path} path={i.path} element={custom[i.path] || <ListPage title={i.label} endpoint={i.endpoint} cols={i.cols} />} />
            ))}
          </Route>
        );
      })}

      <Route path="/ticket/:id" element={<Guard roles={["officer", "county_admin", "legal_officer", "finance", "cwo_supervisor", "waste_officer", "citizen"]}><TicketView /></Guard>} />
      <Route path="/t/:token" element={<PublicTicket />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}