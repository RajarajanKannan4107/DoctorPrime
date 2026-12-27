import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import logoUrl from "../../assets/doctorprime-logo.png";
import { loadTasks, saveTasks } from "../../services/taskStore.js";
import { loadPatients } from "../../services/patientStore.js";
import { loadSelectedDoctor } from "../../services/doctorStore.js";
import DoctorSwitcher from "../../components/DoctorSwitcher.jsx";
import DoctorAvatar from "../../components/DoctorAvatar.jsx";

const outcomeLabels = {
  unreachable: "Unreachable", callback: "Callback asked", no_reply: "No reply",
  pending: "Pending", rescheduled: "Rescheduled", confirmed: "Confirmed",
  moved: "Moved", opted_out: "Opted out", other: "Other",
};
const resolvedOutcomes = new Set(["rescheduled", "confirmed", "moved", "opted_out", "other"]);
const filterLabels = {
  open: "Open tasks, high risk first.",
  high: "Open high-risk tasks, oldest first.",
  all: "All follow-ups, newest activity first.",
};

function isOpen(task) { return !resolvedOutcomes.has(task.status); }
function taskRisk(task, patientById) { return task.risk || patientById?.get(task.patientId)?.risk || "normal"; }
function initials(name) { return name.split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase(); }
function displayDate(ds) {
  const [y, m, d] = ds.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(new Date(y, m - 1, d, 12));
}
function localDateString() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}
function overdueLabel(ds) {
  const [y, m, d] = ds.split("-").map(Number);
  const due = new Date(y, m - 1, d, 12);
  const now = new Date(); now.setHours(12, 0, 0, 0);
  const days = Math.floor((now - due) / 86400000);
  if (days < 0) return `In ${Math.abs(days)} days`;
  if (days === 0) return "Due today";
  return `${days}d overdue`;
}

function PatientAvatar({ patient }) {
  return <span className={`patient-avatar ${patient.tone}`}>{initials(patient.name)}</span>;
}
function RiskBadge({ risk }) {
  return <span className={`risk-pill ${risk === "high" ? "risk-high" : "risk-normal"}`}>{risk === "high" ? "High" : "Normal"}</span>;
}
function StatusBadge({ status }) {
  return <span className={`status-pill status-${status}`}>{outcomeLabels[status] || "Pending"}</span>;
}
function NavIcon({ name }) {
  const paths = {
    overview:  <><rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/></>,
    followups: <><rect x="4" y="5.5" width="16" height="15" rx="2"/><path d="M8 3.5v4M16 3.5v4M4 10h16M8 14h3M8 17h6"/></>,
    patients:  <><circle cx="9" cy="8" r="3.5"/><path d="M2.8 20a6.2 6.2 0 0 1 12.4 0M16 5.5a3.5 3.5 0 0 1 0 6.8M17.5 14a5 5 0 0 1 3.7 4.8"/></>,
    medication:<><path d="m8.1 4.5 11.4 11.4a4.1 4.1 0 0 1-5.8 5.8L2.3 10.3a4.1 4.1 0 0 1 5.8-5.8Z"/><path d="m6.5 14.5 5.8-5.8"/></>,
    reports:   <path d="M4 19.5h16M6.5 16V10M12 16V4.5M17.5 16v-8"/>,
  };
  return <svg viewBox="0 0 24 24" aria-hidden="true">{paths[name]}</svg>;
}

export default function FollowUpsPage() {
  const navigate = useNavigate();
  const [activeDoctor, setActiveDoctor] = useState(loadSelectedDoctor);
  const [patients, setPatients] = useState(loadPatients);
  useEffect(() => {
    function onDoctorChange(e) { if (e.detail) setActiveDoctor(e.detail); }
    window.addEventListener("dp:doctor-change", onDoctorChange);
    return () => window.removeEventListener("dp:doctor-change", onDoctorChange);
  }, []);
  const patientById = useMemo(() => new Map(patients.map((p) => [p.id, p])), [patients]);
  const [tasks, setTasks] = useState(loadTasks);
  const [filter, setFilter] = useState("open");
  const [search, setSearch] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef(null);

  const openTasks = useMemo(() => tasks.filter(isOpen), [tasks]);
  const highRiskCount = openTasks.filter((task) => taskRisk(task, patientById) === "high").length;
  const overdueCount = openTasks.filter((task) => task.dueDate < localDateString()).length;
  const resolvedCount = tasks.length - openTasks.length;

  const visibleTasks = useMemo(() => {
    let filtered = filter === "all"
      ? [...tasks].sort((a, b) => b.dueDate.localeCompare(a.dueDate))
      : [...openTasks].sort((a, b) => {
          const r = (taskRisk(a, patientById) === "high" ? 0 : 1) - (taskRisk(b, patientById) === "high" ? 0 : 1);
          return r || a.dueDate.localeCompare(b.dueDate);
        });
    if (filter === "high") filtered = filtered.filter((t) => taskRisk(t, patientById) === "high");
    const q = search.trim().toLowerCase();
    if (!q) return filtered;
    return filtered.filter((t) => {
      const p = patientById.get(t.patientId);
      return `${p?.name} ${p?.condition} ${t.reason} ${t.owner} ${outcomeLabels[t.status]}`.toLowerCase().includes(q);
    });
  }, [filter, openTasks, patientById, search, tasks]);

  // Re-sync on focus (after returning from task detail or new patient)
  useEffect(() => {
    function onFocus() {
      setTasks(loadTasks());
      setPatients(loadPatients());
    }
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  useEffect(() => {
    if (!notifOpen) return;
    function h(e) { if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false); }
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [notifOpen]);

  return (
    <div className="app-shell followups-shell">
      {/* Sidebar */}
      <aside className={`sidebar${sidebarOpen ? " is-open" : ""}`}>
        <Link className="brand" to="/" aria-label="DoctorPrime home">
          <img className="brand-logo" src={logoUrl} alt="DoctorPrime" />
        </Link>
        <DoctorSwitcher />
        <p className="nav-label">WORKSPACE</p>
        <nav className="main-nav" aria-label="Main navigation">
          <button className="nav-link" type="button" onClick={() => navigate("/dashboard")}><NavIcon name="overview" /><span>Overview</span></button>
          <button className="nav-link is-active" type="button" onClick={() => navigate("/followups")}><NavIcon name="followups" /><span>Follow-ups</span><span className="nav-count">{openTasks.length}</span></button>
          <button className="nav-link" type="button" onClick={() => navigate("/dashboard")}><NavIcon name="medication" /><span>Medication</span></button>
          <button className="nav-link" type="button" onClick={() => navigate("/dashboard", { state: { view: "reports" } })}><NavIcon name="reports" /><span>Reports</span></button>
        </nav>
        <p className="nav-label nav-label-spaced">PATIENTS</p>
        <nav className="main-nav" aria-label="Patient pages">
          <Link className="nav-link" to="/patients"><NavIcon name="patients" /><span>Patient directory</span></Link>
        </nav>
        <p className="nav-label nav-label-spaced">DEMO</p>
        <nav className="main-nav" aria-label="Demo pages">
          <Link className="nav-link" to="/clinic-demo"><span aria-hidden="true">✦</span><span>Clinic demo</span></Link>
        </nav>
        <div className="sidebar-bottom">
          <div className="privacy-note">
            <span className="privacy-icon">✓</span>
            <div><strong>Privacy first</strong><span>Demo data only</span></div>
          </div>
          <button
            className="profile-button"
            type="button"
            aria-label={`Edit profile for ${activeDoctor.name}`}
            onClick={() => navigate("/profile", { state: { from: "/followups" } })}
          >
            <DoctorAvatar doctor={activeDoctor} className="profile-avatar" />
            <span className="profile-copy"><strong>{activeDoctor.name}</strong><small>{activeDoctor.specialty}</small></span>
            <span className="profile-menu">···</span>
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="main-content">
        <header className="topbar">
          <button className="mobile-menu" type="button" aria-label="Open navigation" aria-expanded={sidebarOpen} onClick={() => setSidebarOpen((o) => !o)}>
            <span /><span /><span />
          </button>
          <div className="breadcrumbs"><span>Demo Clinic</span><span className="crumb-slash">/</span><strong>Follow-ups</strong></div>
          <div className="topbar-actions">
            <button
              className="new-patient-topbar-btn"
              type="button"
              onClick={() => navigate("/patients/new", { state: { from: "/followups" } })}
            >
              <span>+</span> New patient
            </button>
            <div className="notif-wrap" ref={notifRef}>
              <button className="icon-button notification-button" type="button" aria-label="Notifications" onClick={() => setNotifOpen((o) => !o)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" /></svg>
                <i />
              </button>
              {notifOpen && (
                <div className="notif-popover" role="dialog" aria-label="Notifications">
                  <div className="notif-header"><strong>Notifications</strong><button className="notif-close" type="button" onClick={() => setNotifOpen(false)}>×</button></div>
                  <div className="notif-empty"><span className="notif-empty-icon">🔔</span><p>No notifications right now.</p><small>You're all caught up!</small></div>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="page-wrap followups-page">
          <div className="page-heading">
            <div>
              <p className="eyebrow">THE RECOVERY QUEUE</p>
              <h1>Follow-ups</h1>
              <p className="page-subtitle">Every missed visit has a next step and an owner.</p>
            </div>
            <button className="button button-primary" type="button" onClick={() => navigate("/new-followup")}>
              <span className="button-plus">+</span> New follow-up
            </button>
          </div>

          <section className="followups-summary" aria-label="Follow-up summary">
            <article className="followup-stat">
              <span className="followup-stat-label">Open follow-ups</span>
              <strong>{openTasks.length}</strong>
              <small>Need a next step</small>
            </article>
            <article className="followup-stat">
              <span className="followup-stat-label">High risk</span>
              <strong>{highRiskCount}</strong>
              <small>Prioritised for review</small>
            </article>
            <article className="followup-stat">
              <span className="followup-stat-label">Overdue</span>
              <strong>{overdueCount}</strong>
              <small>Past the due date</small>
            </article>
            <article className="followup-stat">
              <span className="followup-stat-label">Resolved</span>
              <strong>{resolvedCount}</strong>
              <small>Outcome recorded</small>
            </article>
          </section>

          <div className="toolbar-card followups-toolbar">
            <label className="search-box">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></svg>
              <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search patient or reason" autoComplete="off" />
            </label>
            <div className="filter-group" role="group" aria-label="Filter follow-ups">
              {["open", "high", "all"].map((name) => (
                <button className={`filter-chip${filter === name ? " is-selected" : ""}`} key={name} type="button" aria-pressed={filter === name} onClick={() => setFilter(name)}>
                  {name === "open" ? "Open" : name === "high" ? "High risk" : "All activity"}
                  {name === "open" && <span>{openTasks.length}</span>}
                </button>
              ))}
            </div>
          </div>

          <section className="content-card table-card">
            <div className="table-card-heading">
              <div><h2>Follow-up queue</h2><p className="card-description">{filterLabels[filter]}</p></div>
              <span className="table-updated">Updated just now <span className="live-dot" /></span>
            </div>
            {visibleTasks.length ? (
              <div className="table-scroll">
                <table>
                  <thead><tr><th>PATIENT</th><th>RISK</th><th>FOLLOW-UP</th><th>REASON</th><th>OWNER</th><th>STATUS</th><th /></tr></thead>
                  <tbody>
                    {visibleTasks.map((task) => {
                      const patient = patientById.get(task.patientId);
                      return (
                        <tr key={task.id} onClick={() => navigate(`/patient/${task.id}`)} style={{ cursor: "pointer" }}>
                              <td data-label="Patient">
                            <span className="table-patient">
                              <PatientAvatar patient={patient} />
                              <span><strong>{patient?.name}</strong><small>{patient?.condition}</small></span>
                            </span>
                          </td>
                          <td data-label="Risk"><RiskBadge risk={taskRisk(task, patientById)} /></td>
                          <td data-label="Due"><span className={`queue-due${isOpen(task) ? " overdue" : ""}`}>{displayDate(task.dueDate)}<br />{overdueLabel(task.dueDate)}</span></td>
                          <td data-label="Reason">{task.reason}</td>
                          <td data-label="Owner">{task.owner}</td>
                          <td data-label="Status"><StatusBadge status={task.status} /></td>
                          <td data-label="View">
                            <button className="row-action" type="button"
                              onClick={(e) => { e.stopPropagation(); navigate(`/patient/${task.id}`); }}
                              aria-label={`View ${patient?.name}`}>›</button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty-state"><span>✓</span><strong>You're all caught up</strong><p>No follow-ups match this view.</p></div>
            )}
          </section>
          <p className="prototype-footnote">All records are fictional demo data.</p>
        </div>
      </main>
    </div>
  );
}
