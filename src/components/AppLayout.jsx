import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import logoUrl from "../assets/doctorprime-logo.png";
import DoctorSwitcher from "./DoctorSwitcher.jsx";
import DoctorAvatar from "./DoctorAvatar.jsx";
import { RESOLVED_OUTCOMES, doctorsApi, tasksApi } from "../services/api/index.js";

function NavIcon({ name }) {
  const paths = {
    overview: <><rect x="3" y="3" width="7" height="7" rx="1.8" /><rect x="14" y="3" width="7" height="7" rx="1.8" /><rect x="3" y="14" width="7" height="7" rx="1.8" /><rect x="14" y="14" width="7" height="7" rx="1.8" /></>,
    followups: <><rect x="4" y="5" width="16" height="15" rx="2.5" /><path d="M8 3v4m8-4v4M4 10h16m-9 5 2 2 4-4" /></>,
    patients: <><circle cx="9.2" cy="8.2" r="3" /><path d="M3.8 18.8a5.4 5.4 0 0 1 10.8 0m2.3-7.6a2.5 2.5 0 1 0 0-5m1.8 12.6a4.4 4.4 0 0 0-2.6-4.1" /></>,
    medication: <><path d="m8.2 15.8 7.6-7.6a3.5 3.5 0 0 1 5 5l-7.6 7.6a3.5 3.5 0 0 1-5-5ZM10.5 10.5l5 5" /></>,
    reports: <><path d="M4 20h16M7 16v-5m5 5V6m5 10v-7" /></>,
    import: <><path d="M12 16V4m0 0-4 4m4-4 4 4M4 17v2a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-2" /></>,
  };
  return <svg viewBox="0 0 24 24" aria-hidden="true">{paths[name]}</svg>;
}

/**
 * Shared workspace layout (sidebar + topbar) used across Dashboard, Follow-ups,
 * Medication, Reports, and Patient Directory so navigation is identical everywhere.
 */
export default function AppLayout({
  breadcrumb,
  activeNav,
  openTaskCount: openTaskCountProp,
  wrapperClassName = "",
  onDoctorChange,
  children,
}) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [activeDoctor, setActiveDoctor] = useState(() => doctorsApi.getCurrentSync());
  const [liveOpenCount, setLiveOpenCount] = useState(() =>
    tasksApi.listSync().filter((t) => !RESOLVED_OUTCOMES.has(t.status)).length
  );
  const notifRef = useRef(null);

  const openCount = typeof openTaskCountProp === "number" ? openTaskCountProp : liveOpenCount;

  useEffect(() => {
    const unsubDoctor = doctorsApi.onChange((doc) => {
      if (doc) setActiveDoctor(doc);
      onDoctorChange?.(doc);
    });
    const unsubTasks = tasksApi.onChange((list) => {
      if (Array.isArray(list)) {
        setLiveOpenCount(list.filter((t) => !RESOLVED_OUTCOMES.has(t.status)).length);
      }
    });
    function onFocus() {
      setActiveDoctor(doctorsApi.getCurrentSync());
      setLiveOpenCount(tasksApi.listSync().filter((t) => !RESOLVED_OUTCOMES.has(t.status)).length);
    }
    window.addEventListener("focus", onFocus);
    return () => {
      unsubDoctor();
      unsubTasks();
      window.removeEventListener("focus", onFocus);
    };
  }, [onDoctorChange]);

  useEffect(() => {
    if (!notifOpen) return;
    function handleOutside(e) {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [notifOpen]);

  function handleNavClick(to) {
    setSidebarOpen(false);
    navigate(to);
  }

  return (
    <div className={`app-shell${wrapperClassName ? ` ${wrapperClassName}` : ""}${sidebarOpen ? " sidebar-is-open patients-sidebar-open" : ""}`}>
      <aside className={`sidebar${sidebarOpen ? " is-open" : ""}`} id="sidebar">
        <Link className="brand" to="/" aria-label="DoctorPrime home">
          <img className="brand-logo" src={logoUrl} alt="DoctorPrime Automation Systems" />
        </Link>

        <DoctorSwitcher onChange={(doc) => { setActiveDoctor(doc); onDoctorChange?.(doc); }} />

        <p className="nav-label">WORKSPACE</p>
        <nav className="main-nav" aria-label="Main navigation">
          <button
            className={`nav-link${activeNav === "overview" ? " is-active" : ""}`}
            type="button"
            aria-current={activeNav === "overview" ? "page" : undefined}
            onClick={() => handleNavClick("/dashboard")}
          >
            <NavIcon name="overview" />
            <span>Overview</span>
          </button>
          <button
            className={`nav-link${activeNav === "followups" ? " is-active" : ""}`}
            type="button"
            aria-current={activeNav === "followups" ? "page" : undefined}
            onClick={() => handleNavClick("/followups")}
          >
            <NavIcon name="followups" />
            <span>Follow-ups</span>
            <span className="nav-count">{openCount}</span>
          </button>
          <button
            className={`nav-link${activeNav === "medication" ? " is-active" : ""}`}
            type="button"
            aria-current={activeNav === "medication" ? "page" : undefined}
            onClick={() => handleNavClick("/medication")}
          >
            <NavIcon name="medication" />
            <span>Medication</span>
          </button>
        </nav>

        <p className="nav-label nav-label-spaced">INSIGHTS</p>
        <nav className="main-nav" aria-label="Insights navigation">
          <button
            className={`nav-link${activeNav === "reports" ? " is-active" : ""}`}
            type="button"
            aria-current={activeNav === "reports" ? "page" : undefined}
            onClick={() => handleNavClick("/reports")}
          >
            <NavIcon name="reports" />
            <span>Reports</span>
          </button>
          <Link className="nav-link" to="/whatsapp" onClick={() => setSidebarOpen(false)}>
            <span aria-hidden="true" style={{ fontWeight: 700, width: 18, textAlign: "center" }}>W</span>
            <span>WhatsApp demo</span>
          </Link>
        </nav>

        <p className="nav-label nav-label-spaced">PATIENTS</p>
        <nav className="main-nav" aria-label="Patient pages">
          <Link
            className={`nav-link${activeNav === "patients" ? " is-active" : ""}`}
            to="/patients"
            aria-current={activeNav === "patients" ? "page" : undefined}
            onClick={() => setSidebarOpen(false)}
          >
            <NavIcon name="patients" />
            <span>Patient directory</span>
          </Link>
          <Link
            className={`nav-link${activeNav === "import" ? " is-active" : ""}`}
            to="/patients/import"
            aria-current={activeNav === "import" ? "page" : undefined}
            onClick={() => setSidebarOpen(false)}
          >
            <NavIcon name="import" />
            <span>Import CSV</span>
          </Link>
        </nav>

        <div className="sidebar-bottom">
          <div className="privacy-note">
            <span className="privacy-icon" aria-hidden="true">✓</span>
            <div><strong>Privacy first</strong><span>Clinic workspace</span></div>
          </div>
          <button
            className="profile-button"
            type="button"
            aria-label={`Edit profile for ${activeDoctor.name}`}
            onClick={() => navigate("/profile", { state: { from: pathname } })}
          >
            <DoctorAvatar doctor={activeDoctor} className="profile-avatar" />
            <span className="profile-copy">
              <strong>{activeDoctor.name}</strong>
              <small>{activeDoctor.specialty}</small>
            </span>
            <span className="profile-menu" aria-hidden="true">···</span>
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <button
            className="mobile-menu"
            type="button"
            aria-label={sidebarOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen((open) => !open)}
          >
            <span /><span /><span />
          </button>
          <div className="breadcrumbs">
            <span>{activeDoctor.clinic || "Demo Clinic"}</span>
            <span className="crumb-slash">/</span>
            <strong>{breadcrumb}</strong>
          </div>
          <div className="topbar-actions">
            <button
              className="new-patient-topbar-btn"
              type="button"
              onClick={() => navigate("/patients/new", { state: { from: pathname } })}
            >
              <span>+</span> New patient
            </button>
            <div className="notif-wrap" ref={notifRef}>
              <button
                className="icon-button notification-button"
                type="button"
                aria-label="Notifications"
                onClick={() => setNotifOpen((o) => !o)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" /></svg>
                <i />
              </button>
              {notifOpen && (
                <div className="notif-popover" role="dialog" aria-label="Notifications">
                  <div className="notif-header">
                    <strong>Notifications</strong>
                    <button className="notif-close" type="button" onClick={() => setNotifOpen(false)} aria-label="Close">×</button>
                  </div>
                  <div className="notif-empty">
                    <span className="notif-empty-icon">🔔</span>
                    <p>No notifications right now.</p>
                    <small>You're all caught up!</small>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {children}
      </main>
    </div>
  );
}
