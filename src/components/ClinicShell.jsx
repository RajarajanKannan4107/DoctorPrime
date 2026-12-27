import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  BellRing,
  CalendarCheck,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Pill,
  Plus,
  Sparkles,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import logoUrl from "../assets/doctorprime-logo.png";
import { useAuth } from "../context/AuthContext";

function getInitials(name = "") {
  const cleaned = name.replace(/^\s*dr\.?\s+/i, "").trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (!parts.length) return "DP";
  return parts.slice(0, 2).map((p) => p[0]).join("").toUpperCase();
}

export default function ClinicShell({
  title,
  section = "Workspace",
  activeNav,
  unresolvedCount,
  actions,
  children,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { profile, role, user, signOut } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!sidebarOpen) return undefined;
    function onKeyDown(event) {
      if (event.key === "Escape") setSidebarOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sidebarOpen]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
      toast.success("Signed out");
      navigate("/login", { replace: true });
    } catch (err) {
      toast.error(err?.message || "Unable to sign out.");
      setSigningOut(false);
    }
  }

  const displayName = profile?.full_name || user?.email || "Clinic account";
  const clinicLabel = profile?.clinic_name || (role === "staff" ? "Staff workspace" : "DoctorPrime Clinic");
  const roleLabel = role === "staff" ? "Staff" : "Doctor";

  const workspaceItems = [
    { key: "overview", label: "Overview", icon: LayoutDashboard, to: "/dashboard" },
    {
      key: "followups",
      label: "Follow-ups",
      icon: CalendarCheck,
      to: "/followups",
      badge: typeof unresolvedCount === "number" ? unresolvedCount : null,
    },
    { key: "medication", label: "Medication", icon: Pill, to: "/dashboard?view=medication" },
    { key: "reports", label: "Reports", icon: FileText, to: "/dashboard?view=reports" },
    { key: "history", label: "Reminder history", icon: BellRing, to: "/dashboard?view=history" },
  ];

  const patientItems = [
    { key: "patients", label: "Patient directory", icon: Users, to: "/patients" },
    { key: "patients-new", label: "Add patient", icon: UserPlus, to: "/patients/new" },
    { key: "patients-import", label: "Import CSV", icon: FileSpreadsheet, to: "/patients/import" },
  ];

  return (
    <div className="app-shell">
      {sidebarOpen && (
        <div
          className="sidebar-backdrop"
          aria-hidden="true"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={`sidebar${sidebarOpen ? " is-open" : ""}`} id="sidebar">
        <div className="sidebar-head">
          <Link className="brand" to="/dashboard" aria-label="DoctorPrime dashboard">
            <img className="brand-logo" src={logoUrl} alt="DoctorPrime" />
          </Link>
          <button
            type="button"
            className="sidebar-close-btn"
            aria-label="Close navigation"
            onClick={() => setSidebarOpen(false)}
          >
            <X size={18} />
          </button>
        </div>

        <div className="workspace-pill">
          <span className="clinic-avatar" aria-hidden="true">
            <Activity size={16} />
          </span>
          <span className="workspace-copy">
            <strong title={clinicLabel}>{clinicLabel}</strong>
            <small>{roleLabel} portal</small>
          </span>
        </div>

        <p className="nav-label">WORKSPACE</p>
        <nav className="main-nav" aria-label="Workspace navigation">
          {workspaceItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav === item.key;
            return (
              <Link
                key={item.key}
                to={item.to}
                className={`nav-link${isActive ? " is-active" : ""}`}
                aria-current={isActive ? "page" : undefined}
              >
                <Icon size={17} strokeWidth={1.9} aria-hidden="true" />
                <span className="nav-link-text">{item.label}</span>
                {item.badge !== null && item.badge !== undefined && (
                  <span className={`nav-count${item.badge > 0 ? " has-items" : ""}`}>
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <p className="nav-label nav-label-spaced">PATIENTS</p>
        <nav className="main-nav" aria-label="Patient navigation">
          {patientItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav === item.key;
            return (
              <Link
                key={item.key}
                to={item.to}
                className={`nav-link${isActive ? " is-active" : ""}`}
                aria-current={isActive ? "page" : undefined}
              >
                <Icon size={17} strokeWidth={1.9} aria-hidden="true" />
                <span className="nav-link-text">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <p className="nav-label nav-label-spaced">CONNECTIONS & PREVIEW</p>
        <nav className="main-nav" aria-label="Connections and demo navigation">
          {role === "doctor" && (
            <Link
              to="/whatsapp"
              className={`nav-link${activeNav === "whatsapp" ? " is-active" : ""}`}
              aria-current={activeNav === "whatsapp" ? "page" : undefined}
            >
              <MessageSquare size={17} strokeWidth={1.9} aria-hidden="true" />
              <span className="nav-link-text">WhatsApp</span>
            </Link>
          )}
          <Link to="/clinic-demo" className="nav-link">
            <Sparkles size={17} strokeWidth={1.9} aria-hidden="true" />
            <span className="nav-link-text">Clinic demo</span>
          </Link>
        </nav>

        <div className="sidebar-bottom">
          <button
            className={`profile-button${activeNav === "profile" ? " is-active" : ""}`}
            type="button"
            onClick={() => navigate("/profile", { state: { from: location.pathname + location.search } })}
          >
            <span className="profile-avatar" aria-hidden="true">{getInitials(displayName)}</span>
            <span className="profile-copy">
              <strong title={displayName}>{displayName}</strong>
              <small>{roleLabel} · Settings</small>
            </span>
          </button>
          <button
            type="button"
            className="signout-button"
            onClick={handleSignOut}
            disabled={signingOut}
          >
            <LogOut size={15} strokeWidth={2} aria-hidden="true" />
            <span>{signingOut ? "Signing out…" : "Sign out"}</span>
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu"
              type="button"
              aria-label="Open navigation"
              aria-expanded={sidebarOpen}
              onClick={() => setSidebarOpen((open) => !open)}
            >
              <Menu size={20} />
            </button>
            <div className="breadcrumbs">
              <span>{section}</span>
              <span className="crumb-slash" aria-hidden="true">/</span>
              <strong>{title}</strong>
            </div>
          </div>
          <div className="topbar-actions">
            {actions ?? (
              <>
                <Link className="btn btn-secondary btn-sm hide-xs" to="/new-followup">
                  <Plus size={15} />
                  <span>New follow-up</span>
                </Link>
                <Link className="btn btn-primary btn-sm" to="/patients/new" state={{ from: location.pathname }}>
                  <Plus size={15} />
                  <span>New patient</span>
                </Link>
              </>
            )}
          </div>
        </header>

        <div className="page-wrap">{children}</div>
      </main>
    </div>
  );
}
