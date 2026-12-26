import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import logoUrl from "../../assets/doctorprime-logo.png";
import { loadTasks, saveTasks } from "../../services/taskStore.js";
import { loadPatients } from "../../services/patientStore.js";
import { loadSelectedDoctor } from "../../services/doctorStore.js";
import DoctorSwitcher from "../../components/DoctorSwitcher.jsx";
import DoctorAvatar from "../../components/DoctorAvatar.jsx";

const outcomeLabels = {
  unreachable: "Unreachable",
  callback: "Callback asked",
  no_reply: "No reply",
  pending: "Pending",
  rescheduled: "Rescheduled",
  confirmed: "Confirmed",
  moved: "Moved",
  opted_out: "Opted out",
  other: "Other",
};
const resolvedOutcomes = new Set(["rescheduled", "confirmed", "moved", "opted_out", "other"]);
const filterLabels = {
  open: "Open tasks, high risk first.",
  high: "Open high-risk tasks, oldest first.",
  all: "All follow-ups, newest activity first.",
};
const viewLabels = { overview: "Overview", followups: "Follow-ups", patients: "Patients", medication: "Medication", reports: "Reports" };

function dateOffset(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function displayDate(dateString, options = { day: "numeric", month: "short" }) {
  const [year, month, day] = dateString.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", options).format(new Date(year, month - 1, day, 12));
}

function overdueLabel(dateString) {
  const [year, month, day] = dateString.split("-").map(Number);
  const due = new Date(year, month - 1, day, 12);
  const current = new Date();
  current.setHours(12, 0, 0, 0);
  const days = Math.floor((current - due) / 86400000);
  if (days < 0) return `In ${Math.abs(days)} days`;
  if (days === 0) return "Due today";
  return `${days}d overdue`;
}

function initials(name) {
  return name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}

function isOpen(task) {
  return !resolvedOutcomes.has(task.status);
}

function taskRisk(task, patientById) {
  return task.risk || patientById?.get(task.patientId)?.risk || "normal";
}

function RiskBadge({ risk }) {
  const highRisk = risk === "high";
  return <span className={`risk-pill ${highRisk ? "risk-high" : "risk-normal"}`}>{highRisk ? "High" : "Normal"}</span>;
}

function StatusBadge({ status }) {
  return <span className={`status-pill status-${status}`}>{outcomeLabels[status] || "Pending"}</span>;
}

function PatientAvatar({ patient }) {
  return <span className={`patient-avatar ${patient.tone}`}>{initials(patient.name)}</span>;
}

function PatientCell({ patient }) {
  return (
    <span className="table-patient">
      <PatientAvatar patient={patient} />
      <span><strong>{patient.name}</strong><small>{patient.condition}</small></span>
    </span>
  );
}

function NavIcon({ name }) {
  const paths = {
    overview: <><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" /></>,
    followups: <><rect x="4" y="5.5" width="16" height="15" rx="2" /><path d="M8 3.5v4M16 3.5v4M4 10h16M8 14h3M8 17h6" /></>,
    patients: <><circle cx="9" cy="8" r="3.5" /><path d="M2.8 20a6.2 6.2 0 0 1 12.4 0M16 5.5a3.5 3.5 0 0 1 0 6.8M17.5 14a5 5 0 0 1 3.7 4.8" /></>,
    medication: <><path d="m8.1 4.5 11.4 11.4a4.1 4.1 0 0 1-5.8 5.8L2.3 10.3a4.1 4.1 0 0 1 5.8-5.8Z" /><path d="m6.5 14.5 5.8-5.8" /></>,
    reports: <path d="M4 19.5h16M6.5 16V10M12 16V4.5M17.5 16v-8" />,
  };
  return <svg viewBox="0 0 24 24" aria-hidden="true">{paths[name]}</svg>;
}

function MetricCard({ label, icon, iconClass, value, foot, dotClass, tinted = false }) {
  return (
    <article className={`metric-card${tinted ? " metric-card-tint" : ""}`}>
      <div className="metric-top"><span>{label}</span><span className={`metric-icon ${iconClass}`}>{icon}</span></div>
      <div className="metric-value">{value}</div>
      <div className="metric-foot"><span className={`status-dot ${dotClass}`} />{foot}</div>
    </article>
  );
}

function EmptyState({ title, description, icon = "✓" }) {
  return <div className="empty-state"><span>{icon}</span><strong>{title}</strong><p>{description}</p></div>;
}


export default function DashboardPage() {
  const navigate = useNavigate();
  const [activeDoctor, setActiveDoctor] = useState(loadSelectedDoctor);
  const [patients, setPatients] = useState(loadPatients);
  const patientById = useMemo(() => new Map(patients.map((patient) => [patient.id, patient])), [patients]);
  const [tasks, setTasks] = useState(loadTasks);
  const [view, setView] = useState("overview");
  const [filter, setFilter] = useState("open");
  const [queueSearch, setQueueSearch] = useState("");
  const [patientSearch, setPatientSearch] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [followupOpen, setFollowupOpen] = useState(false);
  const [activeTaskId, setActiveTaskId] = useState(null);
  const [toast, setToast] = useState(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [checkedTasks, setCheckedTasks] = useState({});
  const followupDialogRef = useRef(null);
  const taskDialogRef = useRef(null);
  const notifRef = useRef(null);

  const today = new Date();
  const todayLabel = new Intl.DateTimeFormat("en-IN", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  }).format(today).toUpperCase();
  const todayShort = new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short" }).format(today).toUpperCase();
  const openTasks = useMemo(() => tasks.filter(isOpen), [tasks]);
  const highRiskTasks = useMemo(() => openTasks.filter((task) => taskRisk(task, patientById) === "high"), [openTasks, patientById]);
  const recoveredTasks = useMemo(() => tasks.filter((task) => resolvedOutcomes.has(task.status)), [tasks]);
  const currentTask = tasks.find((task) => task.id === activeTaskId);
  const currentPatient = currentTask ? patientById.get(currentTask.patientId) : null;

  const visibleTasks = useMemo(() => {
    let filtered = filter === "all"
      ? [...tasks].sort((left, right) => right.dueDate.localeCompare(left.dueDate))
      : [...openTasks].sort((left, right) => {
        const riskOrder = (taskRisk(left, patientById) === "high" ? 0 : 1) - (taskRisk(right, patientById) === "high" ? 0 : 1);
        return riskOrder || left.dueDate.localeCompare(right.dueDate);
      });
    if (filter === "high") filtered = filtered.filter((task) => taskRisk(task, patientById) === "high");
    const query = queueSearch.trim().toLowerCase();
    if (!query) return filtered;
    return filtered.filter((task) => {
      const patient = patientById.get(task.patientId);
      return `${patient?.name || ""} ${patient?.condition || ""} ${task.reason} ${task.owner} ${outcomeLabels[task.status]}`.toLowerCase().includes(query);
    });
  }, [filter, openTasks, patientById, queueSearch, tasks]);

  const visiblePatients = useMemo(() => {
    const query = patientSearch.trim().toLowerCase();
    return patients.filter((patient) => `${patient.name} ${patient.condition} ${patient.risk}`.toLowerCase().includes(query));
  }, [patientSearch, patients]);

  useEffect(() => {
    function syncStores() {
      setPatients(loadPatients());
      setTasks(loadTasks());
      setActiveDoctor(loadSelectedDoctor());
    }
    function handleDoctorChange(event) {
      setActiveDoctor(event.detail || loadSelectedDoctor());
    }
    window.addEventListener("focus", syncStores);
    window.addEventListener("dp:doctor-change", handleDoctorChange);
    return () => {
      window.removeEventListener("focus", syncStores);
      window.removeEventListener("dp:doctor-change", handleDoctorChange);
    };
  }, []);

  useEffect(() => {
    saveTasks(tasks);
  }, [tasks]);

  useEffect(() => {
    const dialog = followupDialogRef.current;
    if (!dialog) return;
    if (followupOpen && !dialog.open) dialog.showModal();
    if (!followupOpen && dialog.open) dialog.close();
  }, [followupOpen]);

  useEffect(() => {
    const dialog = taskDialogRef.current;
    if (!dialog) return;
    if (activeTaskId && !dialog.open) dialog.showModal();
    if (!activeTaskId && dialog.open) dialog.close();
  }, [activeTaskId]);

  useEffect(() => {
    if (!toast) return undefined;
    const timeout = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  // Re-sync from localStorage when user navigates back to this page
  useEffect(() => {
    function onFocus() { setTasks(loadTasks()); }
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  // Close notification popover on outside click
  useEffect(() => {
    if (!notifOpen) return;
    function handleClick(e) {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [notifOpen]);

  function notify(message, isError = false) {
    setToast({ id: Date.now(), message, isError });
  }

  function changeView(nextView) {
    setView(nextView);
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openTask(taskId) {
    if (!tasks.some((task) => task.id === taskId)) return;
    navigate(`/patient/${taskId}`);
  }

  function openPatient(patientId) {
    const match = tasks.find((task) => task.patientId === patientId && isOpen(task))
      || tasks.find((task) => task.patientId === patientId);
    if (match) openTask(match.id);
  }

  function closeTaskDialog() {
    setActiveTaskId(null);
  }

  function handleFollowupSubmit(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const patient = patientById.get(String(formData.get("patient")));
    const dueDate = String(formData.get("dueDate"));
    const reason = String(formData.get("reason")).trim();
    const owner = String(formData.get("owner"));
    const risk = String(formData.get("risk"));

    if (!patient || !dueDate || !reason || !["normal", "high"].includes(risk)) {
      notify("Add a patient, date, reason, and valid priority to continue.", true);
      return;
    }

    const newTask = {
      id: `task-${Date.now()}`,
      patientId: patient.id,
      dueDate,
      reason,
      owner,
      risk,
      status: "pending",
      events: [{ date: displayDate(dueDate), text: `Follow-up created for ${patient.name}. Assigned to ${owner}.`, open: true }],
    };
    setTasks((current) => [newTask, ...current]);
    event.currentTarget.reset();
    setFollowupOpen(false);
    changeView("followups");
    notify(`Follow-up added for ${patient.name}. Demo only; no message sent.`);
  }

  function handleOutcomeSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const outcome = String(formData.get("outcome"));
    const note = String(formData.get("note") || "").trim();
    const task = tasks.find((item) => item.id === activeTaskId);

    if (!task || !outcomeLabels[outcome]) {
      notify("Choose a valid outcome before saving.", true);
      return;
    }

    const date = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(new Date());
    setTasks((current) => current.map((item) => item.id === task.id
      ? {
        ...item,
        status: outcome,
        outcome,
        note,
        events: [...item.events, {
          date,
          text: `Outcome recorded: ${outcomeLabels[outcome]}${note ? ` — ${note}` : ""}.`,
          open: false,
        }],
      }
      : item));
    notify(`Outcome recorded for ${patientById.get(task.patientId).name}.`);
  }

  function renderTaskRow(task) {
    const patient = patientById.get(task.patientId);
    return (
      <tr key={task.id} onClick={() => openTask(task.id)}>
        <td><PatientCell patient={patient} /></td>
        <td><RiskBadge risk={taskRisk(task, patientById)} /></td>
        <td><span className={`queue-due${isOpen(task) ? " overdue" : ""}`}>{displayDate(task.dueDate)}<br />{overdueLabel(task.dueDate)}</span></td>
        <td>{task.reason}</td>
        <td>{task.owner}</td>
        <td><StatusBadge status={task.status} /></td>
        <td><button className="row-action" type="button" onClick={(event) => { event.stopPropagation(); openTask(task.id); }} aria-label={`View ${patient.name} follow-up`}>›</button></td>
      </tr>
    );
  }

  function renderPatientCard(patient) {
    const latest = tasks.filter((task) => task.patientId === patient.id)
      .sort((left, right) => right.dueDate.localeCompare(left.dueDate))[0];
    return (
      <article
        className="patient-card"
        key={patient.id}
        tabIndex={0}
        role="button"
        aria-label={`Open ${patient.name} profile`}
        onClick={() => openPatient(patient.id)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            openPatient(patient.id);
          }
        }}
      >
        <div className="patient-card-top"><PatientAvatar patient={patient} /><RiskBadge risk={patient.risk} /></div>
        <h2>{patient.name}, {patient.age}</h2>
        <p className="patient-diagnosis">{patient.condition} · synthetic profile</p>
        <div className="patient-card-detail"><span>Last follow-up</span><strong>{latest ? displayDate(latest.dueDate) : "Not set"}</strong></div>
        <div className="patient-next">{latest ? `${outcomeLabels[latest.status] || "Pending"} · Owner ${latest.owner}` : "No follow-up recorded"}</div>
      </article>
    );
  }

  const activity = [
    { icon: "✓", text: <><strong>Meena Rao</strong>’s visit was rescheduled</>, time: "Today · 9:42 AM", warn: false },
    { icon: "↗", text: <><strong>Ravi Patel</strong> asked for a callback</>, time: "Today · 9:18 AM", warn: true },
    { icon: "✓", text: <><strong>Kavya Shah</strong> confirmed her follow-up</>, time: "Yesterday · 4:30 PM", warn: false },
  ];
  const todayTasks = tasks.slice(0, 3);

  return (
    <div className="app-shell">
      <aside className={`sidebar${sidebarOpen ? " is-open" : ""}`} id="sidebar">
        <Link className="brand" to="/" aria-label="DoctorPrime home">
          <img className="brand-logo" src={logoUrl} alt="DoctorPrime Automation Systems" />
        </Link>

        <DoctorSwitcher onChange={setActiveDoctor} />

        <p className="nav-label">WORKSPACE</p>
        <nav className="main-nav" aria-label="Main navigation">
          {["overview", "followups", "medication"].map((name) => (
            <button className={`nav-link${view === name ? " is-active" : ""}`} key={name} type="button" onClick={() => name === "followups" ? navigate("/followups") : changeView(name)}>
              <NavIcon name={name} />
              <span>{name === "followups" ? "Follow-ups" : name[0].toUpperCase() + name.slice(1)}</span>
              {name === "followups" && <span className="nav-count">{openTasks.length}</span>}
            </button>
          ))}
        </nav>

        <p className="nav-label nav-label-spaced">INSIGHTS</p>
        <nav className="main-nav" aria-label="Insights navigation">
          <button className={`nav-link${view === "reports" ? " is-active" : ""}`} type="button" onClick={() => changeView("reports")}>
            <NavIcon name="reports" /><span>Reports</span>
          </button>
          <Link className="nav-link" to="/whatsapp"><span aria-hidden="true">W</span><span>WhatsApp demo</span></Link>
        </nav>

        <p className="nav-label nav-label-spaced">PATIENTS</p>
        <nav className="main-nav" aria-label="Patient pages">
          <Link className="nav-link" to="/patients"><NavIcon name="patients" /><span>Patient directory</span></Link>
        </nav>

        <div className="sidebar-bottom">
          <div className="privacy-note">
            <span className="privacy-icon" aria-hidden="true">✓</span>
            <div><strong>Privacy first</strong><span>Demo data only</span></div>
          </div>
          <button
            className="profile-button"
            type="button"
            aria-label={`Edit profile for ${activeDoctor.name}`}
            onClick={() => navigate("/profile", { state: { from: "/dashboard" } })}
          >
            <DoctorAvatar doctor={activeDoctor} className="profile-avatar" />
            <span className="profile-copy"><strong>{activeDoctor.name}</strong><small>{activeDoctor.specialty}</small></span>
            <span className="profile-menu" aria-hidden="true">···</span>
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <button className="mobile-menu" type="button" aria-label="Open navigation" aria-expanded={sidebarOpen} onClick={() => setSidebarOpen((open) => !open)}>
            <span /><span /><span />
          </button>
          <div className="breadcrumbs"><span>Demo Clinic</span><span className="crumb-slash">/</span><strong>{viewLabels[view]}</strong></div>
          <div className="topbar-actions">
            <button
              className="new-patient-topbar-btn"
              type="button"
              onClick={() => navigate("/patients/new", { state: { from: "/dashboard" } })}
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

        <div className="page-wrap">
          <section className={`view-panel${view === "overview" ? " is-visible" : ""}`} aria-labelledby="page-title">
            <div className="page-heading">
              <div><p className="eyebrow">{todayLabel}</p><h1 id="page-title">Good morning, {activeDoctor.firstName} <span className="wave">✳</span></h1><p className="page-subtitle">Here’s what needs your attention today.</p></div>
              <button className="button button-primary" type="button" onClick={() => navigate("/new-followup")}><span className="button-plus">+</span> New follow-up</button>
            </div>

            <div className="metric-grid" aria-label="Clinic follow-up summary">
              <MetricCard label="Missed visits" icon="!" iconClass="icon-coral" value={openTasks.length} foot="Need an owner today" dotClass="dot-coral" />
              <MetricCard label="Recovered" icon="↗" iconClass="icon-green" value={recoveredTasks.length} foot="Outcome recorded" dotClass="dot-green" />
              <MetricCard label="Open tasks" icon="☷" iconClass="icon-blue" value={openTasks.length} foot="Across your care team" dotClass="dot-blue" />
              <MetricCard label="High risk" icon="⌁" iconClass="icon-amber" value={highRiskTasks.length} foot="Prioritised in the queue" dotClass="dot-amber" tinted />
            </div>

            <div className="dashboard-grid">
              <section className="content-card queue-card">
                <div className="card-heading">
                  <div><div className="card-title-row"><h2>Needs your attention</h2><span className="tiny-count">{openTasks.length}</span></div><p className="card-description">Missed follow-ups, sorted by risk and due date.</p></div>
                  <button className="text-button" type="button" onClick={() => navigate("/followups")}>View all <span>→</span></button>
                </div>
                <div className="queue-list">
                  {openTasks.length
                    ? [...openTasks].sort((left, right) => {
                      const riskOrder = (taskRisk(left, patientById) === "high" ? 0 : 1) - (taskRisk(right, patientById) === "high" ? 0 : 1);
                      return riskOrder || left.dueDate.localeCompare(right.dueDate);
                    }).slice(0, 4).map((task) => {
                      const patient = patientById.get(task.patientId);
                      return (
                        <div className="queue-row" key={task.id} data-open-task={task.id} tabIndex={0} role="button" aria-label={`Open ${patient.name} follow-up`} onClick={() => openTask(task.id)} onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") { event.preventDefault(); openTask(task.id); }
                        }}>
                          <span className="patient-cell"><PatientAvatar patient={patient} /><span><strong className="patient-name">{patient.name}</strong><small className="patient-meta">{task.reason}</small></span></span>
                          <RiskBadge risk={taskRisk(task, patientById)} /><span className="queue-due overdue">{overdueLabel(task.dueDate)}</span><span className="row-arrow">›</span>
                        </div>
                      );
                    })
                    : <EmptyState title="All caught up" description="No open follow-ups right now." />}
                </div>
                <button className="queue-add" type="button" onClick={() => navigate("/new-followup")}><span>+</span> Add a follow-up</button>
              </section>

              <section className="content-card day-card">
                <div className="card-heading"><div><h2>Today’s care plan</h2><p className="card-description">A little follow-through goes a long way.</p></div><span className="date-pill">{todayShort}</span></div>
                <div className="day-progress">
                  <div className="progress-ring"><strong>{recoveredTasks.length}/{tasks.length}</strong></div>
                  <div><strong>Follow-ups covered</strong><span>Keep the momentum going</span></div>
                </div>
                <div className="day-divider" />
                <div className="mini-task-list">
                  {todayTasks.map((task) => {
                    const patient = patientById.get(task.patientId);
                    const resolved = task.id in checkedTasks ? checkedTasks[task.id] : !isOpen(task);
                    return (
                      <div
                        className="mini-task is-clickable"
                        key={task.id}
                        role="button"
                        tabIndex={0}
                        aria-label={`Open ${patient.name} follow-up`}
                        onClick={() => openTask(task.id)}
                        onKeyDown={(event) => {
                          if (event.target !== event.currentTarget) return;
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            openTask(task.id);
                          }
                        }}
                      >
                        <button
                          className={`mini-task-check${resolved ? "" : " is-open"}`}
                          type="button"
                          aria-label={resolved ? "Mark as open" : "Mark as done"}
                          onClick={(event) => {
                            event.stopPropagation();
                            setCheckedTasks((prev) => ({ ...prev, [task.id]: !resolved }));
                          }}
                        >{resolved ? "✓" : ""}</button>
                        <span
                          className="mini-task-copy"
                          style={{ textDecoration: resolved ? "line-through" : "none", opacity: resolved ? 0.5 : 1 }}
                        >{patient.name} · {task.reason}</span>
                        <span className="mini-task-time">{task.owner}</span>
                      </div>
                    );
                  })}
                </div>
                <button className="button button-soft full-width" type="button" onClick={() => navigate("/followups")}>Open follow-up queue <span>→</span></button>
              </section>

              <section className="content-card activity-card">
                <div className="card-heading"><div><h2>Recent activity</h2><p className="card-description">The latest updates from your team.</p></div><button className="icon-button subtle-button" type="button" aria-label="More activity options">···</button></div>
                <div className="activity-list">
                  {activity.map((item) => <div className="activity-item" key={item.time}><span className={`activity-icon${item.warn ? " activity-warn" : ""}`}>{item.icon}</span><span className="activity-copy">{item.text}<small>{item.time}</small></span></div>)}
                </div>
              </section>

              <section className="nudge-card">
                <div className="nudge-copy">
                  <span className="nudge-kicker"><span>✦</span> THE DOCTORPRIME DIFFERENCE</span>
                  <h2>A reminder is just the beginning.</h2>
                  <p>When a visit is missed, give it an owner, a next step, and a clear outcome. No follow-up left in limbo.</p>
                  <button className="nudge-link" type="button" onClick={() => changeView("followups")}>See the recovery queue <span>→</span></button>
                </div>
                <div className="nudge-art" aria-hidden="true"><div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" /><div className="art-check">✓</div><span className="art-star star-one">✳</span><span className="art-star star-two">✦</span></div>
              </section>
            </div>
          </section>

          <section className={`view-panel${view === "followups" ? " is-visible" : ""}`} aria-labelledby="followups-title">
            <div className="page-heading">
              <div><p className="eyebrow">THE RECOVERY QUEUE</p><h1 id="followups-title">Follow-ups</h1><p className="page-subtitle">Every missed visit has a next step and an owner.</p></div>
              <button className="button button-primary" type="button" onClick={() => navigate("/new-followup")}><span className="button-plus">+</span> New follow-up</button>
            </div>
            <div className="toolbar-card">
              <label className="search-box"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></svg><input id="queue-search" type="search" value={queueSearch} onChange={(event) => setQueueSearch(event.target.value)} placeholder="Search patient or reason" autoComplete="off" /></label>
              <div className="filter-group" role="group" aria-label="Filter follow-ups">
                {["open", "high", "all"].map((name) => <button className={`filter-chip${filter === name ? " is-selected" : ""}`} key={name} data-filter={name} type="button" onClick={() => setFilter(name)}>{name === "open" ? "Open" : name === "high" ? "High risk" : "All activity"}{name === "open" && <span id="filter-open-count">{openTasks.length}</span>}</button>)}
              </div>
            </div>
            <section className="content-card table-card">
              <div className="table-card-heading"><div><h2>Follow-up queue</h2><p className="card-description">{filterLabels[filter]}</p></div><span className="table-updated">Updated just now <span className="live-dot" /></span></div>
              <div className={`table-scroll${visibleTasks.length ? "" : " is-hidden"}`}>
                <table><thead><tr><th>PATIENT</th><th>RISK</th><th>FOLLOW-UP</th><th>REASON</th><th>OWNER</th><th>STATUS</th><th /></tr></thead><tbody id="followups-table">{visibleTasks.map(renderTaskRow)}</tbody></table>
              </div>
              <div className={`empty-state${visibleTasks.length ? " is-hidden" : ""}`}><span>✓</span><strong>You’re all caught up</strong><p>No follow-ups match this view.</p></div>
            </section>
            <p className="prototype-footnote">All records are fictional demo data. WhatsApp messages are not sent by this prototype.</p>
          </section>

          <section className={`view-panel${view === "patients" ? " is-visible" : ""}`} aria-labelledby="patients-title">
            <div className="page-heading"><div><p className="eyebrow">YOUR CARE ROSTER</p><h1 id="patients-title">Patients</h1><p className="page-subtitle">A clear view of the people your team is following up with.</p></div><button className="button button-primary" type="button" onClick={() => navigate("/new-followup")}><span className="button-plus">+</span> New follow-up</button></div>
            <div className="toolbar-card"><label className="search-box"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></svg><input id="patient-search" type="search" value={patientSearch} onChange={(event) => setPatientSearch(event.target.value)} placeholder="Search demo patients" autoComplete="off" /></label><span className="roster-count" id="roster-count">{visiblePatients.length} demo patient{visiblePatients.length === 1 ? "" : "s"}</span></div>
            <div className="patient-grid" id="patient-grid">{visiblePatients.length ? visiblePatients.map(renderPatientCard) : <EmptyState icon="⌕" title="No demo patients found" description="Try another name." />}</div>
            <p className="prototype-footnote">Synthetic data only. This demo is not connected to a clinic record system.</p>
          </section>

          <section className={`view-panel${view === "medication" ? " is-visible" : ""}`} aria-labelledby="medication-title">
            <div className="page-heading"><div><p className="eyebrow">SELF-REPORTED CHECK-INS</p><h1 id="medication-title">Medication</h1><p className="page-subtitle">Patient responses are check-ins, not proof of medication use.</p></div></div>
            <div className="medication-banner"><span className="med-icon">✦</span><div><strong>Keep the conversation open.</strong><p>Record what patients report and route questions about their care to the clinic team. This demo never gives medical advice.</p></div></div>
            <section className="content-card table-card medication-card"><div className="table-card-heading"><div><h2>Recent check-ins</h2><p className="card-description">Demo responses from the last seven days.</p></div><span className="date-pill">THIS WEEK</span></div><div className="table-scroll"><table><thead><tr><th>PATIENT</th><th>DEMO MEDICATION</th><th>LAST RESPONSE</th><th>REPORTED STATUS</th><th>FOLLOW-UP</th></tr></thead><tbody>{patients.map((patient) => {
              const statusClass = patient.medicationStatus === "Taken" ? "med-taken" : patient.medicationStatus === "Not taken" ? "med-not-taken" : "med-no-reply";
              const action = patient.medicationStatus === "No reply" ? "Clinic check-in" : "No action needed";
              return <tr key={patient.id}><td><PatientCell patient={patient} /></td><td>{patient.medication}</td><td>{patient.medicationDate}</td><td><span className={`med-status ${statusClass}`}>{patient.medicationStatus}</span></td><td>{action}</td></tr>;
            })}</tbody></table></div></section>
            <p className="prototype-footnote">Medication names and responses shown here are fictional placeholders.</p>
          </section>

          <section className={`view-panel${view === "reports" ? " is-visible" : ""}`} aria-labelledby="reports-title">
            <div className="page-heading"><div><p className="eyebrow">A BETTER PICTURE OF FOLLOW-THROUGH</p><h1 id="reports-title">Reports</h1><p className="page-subtitle">See what’s being recovered and where your team can step in.</p></div><span className="date-pill">LAST 7 DAYS</span></div>
            <div className="metric-grid report-metrics">
              <MetricCard label="Follow-ups created" icon="＋" iconClass="icon-blue" value={tasks.length} foot="In this demo period" dotClass="dot-blue" />
              <MetricCard label="Outcomes recorded" icon="✓" iconClass="icon-green" value={recoveredTasks.length} foot="Closed-loop follow-through" dotClass="dot-green" />
              <MetricCard label="Still open" icon="↗" iconClass="icon-amber" value={openTasks.length} foot="Needs a next step" dotClass="dot-amber" />
              <MetricCard label="High-risk open" icon="!" iconClass="icon-coral" value={highRiskTasks.length} foot="Prioritised for your team" dotClass="dot-coral" />
            </div>
            <div className="reports-grid">
              <section className="content-card chart-card">
                <div className="card-heading"><div><h2>Follow-up outcomes</h2><p className="card-description">A small snapshot of this synthetic demo.</p></div><span className="date-pill">THIS WEEK</span></div>
                <div className="bar-chart" aria-label="Bar chart of demo follow-up outcomes">
                  <div className="chart-axis"><span>6</span><span>4</span><span>2</span><span>0</span></div>
                  <div className="chart-bars">{[
                    ["MON", 50, 35], ["TUE", 36, 54], ["WED", 60, 25], ["THU", 28, 60],
                    ["FRI", 42, 42], ["SAT", 30, 58], ["SUN", 18, 22],
                  ].map(([day, open, recovered]) => <div className="bar-column" key={day}><div className="bar-stack"><i className="bar-open" style={{ height: `${open}%` }} /><i className="bar-recovered" style={{ height: `${recovered}%` }} /></div><span>{day}</span></div>)}</div>
                </div>
                <div className="chart-legend"><span><i className="legend-swatch swatch-open" />Open</span><span><i className="legend-swatch swatch-recovered" />Outcome recorded</span></div>
              </section>
              <section className="content-card insight-card"><span className="insight-icon">✦</span><p className="eyebrow">A USEFUL PLACE TO START</p><h2>Every open task deserves a next step.</h2><p>Assign an owner, agree a deadline, and record what happened. A patient reply alone doesn’t mark a visit complete.</p><button className="button button-soft" type="button" onClick={() => changeView("followups")}>Review open tasks <span>→</span></button></section>
            </div>
            <p className="prototype-footnote">Illustrative synthetic activity only. Not clinical or operational performance data.</p>
          </section>

          <footer className="page-footer"><span>DoctorPrime <span className="footer-separator">·</span> Care, followed through.</span><span className="footer-demo"><span /> Prototype preview <span className="footer-separator">·</span> Synthetic data only</span></footer>
        </div>
      </main>

      <dialog className="dialog followup-dialog" id="followup-dialog" ref={followupDialogRef} aria-labelledby="followup-dialog-title" onClose={() => setFollowupOpen(false)} onClick={(event) => { if (event.target === event.currentTarget) setFollowupOpen(false); }}>
        <form id="followup-form" onSubmit={handleFollowupSubmit}>
          <div className="dialog-header"><div><p className="eyebrow">ADD TO THE CARE QUEUE</p><h2 id="followup-dialog-title">New follow-up</h2></div><button className="dialog-close" type="button" onClick={() => setFollowupOpen(false)} aria-label="Close">×</button></div>
          <p className="dialog-intro">Create a demo task for your team. No patient message will be sent.</p>
          <label className="form-field"><span>Patient</span><select id="followup-patient" name="patient" required defaultValue={patients[0].id}>{patients.map((patient) => <option value={patient.id} key={patient.id}>{patient.name} · {patient.risk === "high" ? "High risk" : "Normal risk"}</option>)}</select></label>
          <div className="form-row"><label className="form-field"><span>Follow-up date</span><input name="dueDate" type="date" required defaultValue={dateOffset(2)} /></label><label className="form-field"><span>Priority</span><select name="risk" defaultValue="normal"><option value="normal">Normal</option><option value="high">High risk</option></select></label></div>
          <label className="form-field"><span>Reason for follow-up</span><input name="reason" type="text" maxLength={100} placeholder="e.g. Routine care check-in" required /></label>
          <label className="form-field"><span>Assign to</span><select name="owner" defaultValue="Neha"><option>Neha</option><option>Amit</option><option>Unassigned</option></select></label>
          <div className="consent-note"><span>✓</span><p>Demo mode: this creates an internal task only. Reminders require patient consent and a connected messaging service.</p></div>
          <div className="dialog-actions"><button className="button button-quiet" type="button" onClick={() => setFollowupOpen(false)}>Cancel</button><button className="button button-primary" type="submit">Create follow-up</button></div>
        </form>
      </dialog>

      <dialog className="dialog task-dialog" id="task-dialog" ref={taskDialogRef} aria-labelledby="task-dialog-title" onClose={closeTaskDialog} onClick={(event) => { if (event.target === event.currentTarget) closeTaskDialog(); }}>
        {currentTask && currentPatient && (
          <>
            <div className="task-detail-header">
              <div className="task-detail-heading"><div className="task-person"><PatientAvatar patient={currentPatient} /><div><h2 id="task-dialog-title">{currentPatient.name}</h2><p>{currentPatient.age} years · {currentPatient.condition} · synthetic profile</p></div></div><button className="dialog-close" type="button" onClick={closeTaskDialog} aria-label="Close">×</button></div>
              <div className="task-details-grid">
                <div className="task-detail-item"><span>PRIORITY</span><strong><RiskBadge risk={taskRisk(currentTask, patientById)} /></strong></div>
                <div className="task-detail-item"><span>FOLLOW-UP DATE</span><strong>{displayDate(currentTask.dueDate)}</strong></div>
                <div className="task-detail-item"><span>OWNER</span><strong>{currentTask.owner}</strong></div>
                <div className="task-detail-item"><span>STATUS</span><strong><StatusBadge status={currentTask.status} /></strong></div>
              </div>
            </div>
            <div className="task-detail-body">
              <h3 className="timeline-title">Patient timeline</h3>
              <ol className="timeline">{currentTask.events.map((item, index) => <li className={item.open ? "timeline-open" : ""} key={`${item.date}-${index}`}><time>{item.date}</time>{item.text}</li>)}</ol>
              {!isOpen(currentTask)
                ? <div className="resolved-note">✓ Outcome recorded: <strong>{outcomeLabels[currentTask.status]}</strong>{currentTask.note && <><br />{currentTask.note}</>}. This demo task is closed.</div>
                : <><h3 className="outcome-title">Record an outcome</h3><form className="outcome-form" id="outcome-form" onSubmit={handleOutcomeSubmit}>
                  <label className="form-field"><span>What happened?</span><select name="outcome" required defaultValue=""><option value="">Choose an outcome</option><option value="confirmed">Confirmed</option><option value="rescheduled">Rebooked / rescheduled</option><option value="unreachable">Unreachable</option><option value="moved">Moved</option><option value="opted_out">Opted out</option><option value="other">Other</option></select></label>
                  <label className="form-field"><span>Staff note <span className="optional-label">(optional)</span></span><textarea name="note" maxLength={240} placeholder="Add a short internal note" /></label>
                  <button className="button button-primary" type="submit">Save outcome</button>
                </form></>}
            </div>
          </>
        )}
      </dialog>

      <div className={`toast${toast ? " is-visible" : ""}${toast?.isError ? " toast-error" : ""}`} role="status" aria-live="polite">{toast?.message || ""}</div>
    </div>
  );
}
