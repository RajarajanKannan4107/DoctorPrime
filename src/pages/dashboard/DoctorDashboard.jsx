import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppLayout from "../../components/AppLayout.jsx";
import {
  RESOLVED_OUTCOMES,
  doctorsApi,
  patientsApi,
  tasksApi,
} from "../../services/api/index.js";

const viewLabels = {
  overview: "Overview",
  medication: "Medication",
  reports: "Reports",
};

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

function initials(name = "") {
  return name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}

function isOpen(task) {
  return !RESOLVED_OUTCOMES.has(task.status);
}

function taskRisk(task, patientById) {
  return task.risk || patientById?.get(task.patientId)?.risk || "normal";
}

function RiskBadge({ risk }) {
  const highRisk = risk === "high";
  return <span className={`risk-pill ${highRisk ? "risk-high" : "risk-normal"}`}>{highRisk ? "High" : "Normal"}</span>;
}

function PatientAvatar({ patient }) {
  return <span className={`patient-avatar ${patient?.tone || ""}`}>{initials(patient?.name || "?")}</span>;
}

function PatientCell({ patient }) {
  return (
    <span className="table-patient">
      <PatientAvatar patient={patient} />
      <span><strong>{patient?.name || "Unknown patient"}</strong><small>{patient?.condition || ""}</small></span>
    </span>
  );
}

function MetricCard({ label, icon, iconClass, value, foot, dotClass, tinted }) {
  return (
    <article className={`metric-card${tinted ? " metric-card-tint" : ""}`}>
      <div className="metric-top"><span>{label}</span><span className={`metric-icon ${iconClass}`}>{icon}</span></div>
      <div className="metric-value">{value}</div>
      <div className="metric-foot"><span className={`status-dot ${dotClass}`} />{foot}</div>
    </article>
  );
}

function EmptyState({ icon = "✓", title, description }) {
  return <div className="empty-state"><span>{icon}</span><strong>{title}</strong><p>{description}</p></div>;
}

export default function DoctorDashboard({ initialView = "overview" }) {
  const navigate = useNavigate();
  const [activeDoctor, setActiveDoctor] = useState(() => doctorsApi.getCurrentSync());
  const [patients, setPatients] = useState(() => patientsApi.listSync());
  const [tasks, setTasks] = useState(() => tasksApi.listSync());
  const [checkedTasks, setCheckedTasks] = useState({});

  const patientById = useMemo(() => new Map(patients.map((p) => [p.id, p])), [patients]);

  useEffect(() => {
    const unsubPatients = patientsApi.onChange(() => setPatients(patientsApi.listSync()));
    const unsubTasks = tasksApi.onChange((list) => {
      if (Array.isArray(list)) setTasks(list);
    });
    function syncAll() {
      setPatients(patientsApi.listSync());
      setTasks(tasksApi.listSync());
      setActiveDoctor(doctorsApi.getCurrentSync());
    }
    window.addEventListener("focus", syncAll);
    return () => {
      unsubPatients();
      unsubTasks();
      window.removeEventListener("focus", syncAll);
    };
  }, []);

  const view = initialView;
  const today = new Date();
  const todayLabel = new Intl.DateTimeFormat("en-IN", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  }).format(today).toUpperCase();
  const todayShort = new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short" }).format(today).toUpperCase();

  // Hide tasks whose patient was archived/deleted
  const activeTasks = useMemo(
    () => tasks.filter((task) => patientById.has(task.patientId)),
    [tasks, patientById]
  );
  const openTasks = useMemo(() => activeTasks.filter(isOpen), [activeTasks]);
  const highRiskTasks = useMemo(
    () => openTasks.filter((task) => taskRisk(task, patientById) === "high"),
    [openTasks, patientById]
  );
  const recoveredTasks = useMemo(
    () => activeTasks.filter((task) => RESOLVED_OUTCOMES.has(task.status)),
    [activeTasks]
  );

  const attentionTasks = useMemo(
    () => [...openTasks].sort((left, right) => {
      const riskOrder = (taskRisk(left, patientById) === "high" ? 0 : 1) - (taskRisk(right, patientById) === "high" ? 0 : 1);
      return riskOrder || left.dueDate.localeCompare(right.dueDate);
    }).slice(0, 4),
    [openTasks, patientById]
  );

  const todayTasks = activeTasks.slice(0, 4);
  const activity = [
    { icon: "✓", text: <>Follow-up for <strong>Kavya Shah</strong> confirmed.</>, time: "TODAY · 10:15 AM" },
    { icon: "!", warn: true, text: <><strong>Asha Verma</strong> could not be reached. Open task assigned to Neha.</>, time: "YESTERDAY · 4:20 PM" },
    { icon: "↗", text: <><strong>Meena Rao</strong>’s visit rescheduled by Amit.</>, time: "DEC 23 · 11:30 AM" },
  ];

  function openTask(taskId) {
    navigate(`/patient/${taskId}`);
  }

  return (
    <AppLayout
      breadcrumb={viewLabels[view] || "Overview"}
      activeNav={view}
      openTaskCount={openTasks.length}
      onDoctorChange={(doc) => { if (doc) setActiveDoctor(doc); }}
    >
      <div className="page-wrap">
        {view === "overview" && (
          <section className="view-panel is-visible" aria-labelledby="page-title">
            <div className="page-heading">
              <div>
                <p className="eyebrow">{todayLabel}</p>
                <h1 id="page-title">Good morning, {activeDoctor.firstName} <span className="wave">✳</span></h1>
                <p className="page-subtitle">Here’s what needs your attention today.</p>
              </div>
              <button className="button button-primary" type="button" onClick={() => navigate("/new-followup")}>
                <span className="button-plus">+</span> New follow-up
              </button>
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
                  <div>
                    <div className="card-title-row"><h2>Needs your attention</h2><span className="tiny-count">{openTasks.length}</span></div>
                    <p className="card-description">Missed follow-ups, sorted by risk and due date.</p>
                  </div>
                  <button className="text-button" type="button" onClick={() => navigate("/followups")}>View all <span>→</span></button>
                </div>
                <div className="queue-list">
                  {attentionTasks.length
                    ? attentionTasks.map((task) => {
                      const patient = patientById.get(task.patientId);
                      return (
                        <div
                          className="queue-row"
                          key={task.id}
                          tabIndex={0}
                          role="button"
                          aria-label={`Open ${patient.name} follow-up`}
                          onClick={() => openTask(task.id)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              openTask(task.id);
                            }
                          }}
                        >
                          <span className="patient-cell">
                            <PatientAvatar patient={patient} />
                            <span>
                              <strong className="patient-name">{patient.name}</strong>
                              <small className="patient-meta">{task.reason}</small>
                            </span>
                          </span>
                          <RiskBadge risk={taskRisk(task, patientById)} />
                          <span className="queue-due overdue">{overdueLabel(task.dueDate)}</span>
                          <span className="row-arrow">›</span>
                        </div>
                      );
                    })
                    : <EmptyState title="All caught up" description="No open follow-ups right now." />}
                </div>
                <button className="queue-add" type="button" onClick={() => navigate("/new-followup")}><span>+</span> Add a follow-up</button>
              </section>

              <section className="content-card day-card">
                <div className="card-heading">
                  <div><h2>Today’s care plan</h2><p className="card-description">A little follow-through goes a long way.</p></div>
                  <span className="date-pill">{todayShort}</span>
                </div>
                <div className="day-progress">
                  <div className="progress-ring"><strong>{recoveredTasks.length}/{activeTasks.length}</strong></div>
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
                <button className="button button-soft full-width" type="button" onClick={() => navigate("/followups")}>
                  Open follow-up queue <span>→</span>
                </button>
              </section>

              <section className="content-card activity-card">
                <div className="card-heading">
                  <div><h2>Recent activity</h2><p className="card-description">The latest updates from your team.</p></div>
                  <button className="icon-button subtle-button" type="button" aria-label="More activity options">···</button>
                </div>
                <div className="activity-list">
                  {activity.map((item) => (
                    <div className="activity-item" key={item.time}>
                      <span className={`activity-icon${item.warn ? " activity-warn" : ""}`}>{item.icon}</span>
                      <span className="activity-copy">{item.text}<small>{item.time}</small></span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="nudge-card">
                <div className="nudge-copy">
                  <span className="nudge-kicker"><span>✦</span> THE DOCTORPRIME DIFFERENCE</span>
                  <h2>A reminder is just the beginning.</h2>
                  <p>When a visit is missed, give it an owner, a next step, and a clear outcome. No follow-up left in limbo.</p>
                  <button className="nudge-link" type="button" onClick={() => navigate("/followups")}>See the recovery queue <span>→</span></button>
                </div>
                <div className="nudge-art" aria-hidden="true">
                  <div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" />
                  <div className="art-check">✓</div><span className="art-star star-one">✳</span><span className="art-star star-two">✦</span>
                </div>
              </section>
            </div>
          </section>
        )}

        {view === "medication" && (
          <section className="view-panel is-visible" aria-labelledby="medication-title">
            <div className="page-heading">
              <div>
                <p className="eyebrow">SELF-REPORTED CHECK-INS</p>
                <h1 id="medication-title">Medication</h1>
                <p className="page-subtitle">Patient responses are check-ins, not proof of medication use.</p>
              </div>
            </div>
            <div className="medication-banner">
              <span className="med-icon">✦</span>
              <div>
                <strong>Keep the conversation open.</strong>
                <p>Record what patients report and route questions about their care to the clinic team. This demo never gives medical advice.</p>
              </div>
            </div>
            <section className="content-card table-card medication-card">
              <div className="table-card-heading">
                <div><h2>Recent check-ins</h2><p className="card-description">Responses from your active patient roster.</p></div>
                <span className="date-pill">THIS WEEK</span>
              </div>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr><th>PATIENT</th><th>MEDICATION</th><th>LAST RESPONSE</th><th>REPORTED STATUS</th><th>FOLLOW-UP</th></tr>
                  </thead>
                  <tbody>
                    {patients.map((patient) => {
                      const statusClass = patient.medicationStatus === "Taken"
                        ? "med-taken"
                        : patient.medicationStatus === "Not taken"
                          ? "med-not-taken"
                          : "med-no-reply";
                      const action = patient.medicationStatus === "No reply" ? "Clinic check-in" : "No action needed";
                      return (
                        <tr key={patient.id} style={{ cursor: "pointer" }} onClick={() => navigate(`/patient/${patient.id}`)}>
                          <td><PatientCell patient={patient} /></td>
                          <td>{patient.medication || "Not recorded"}</td>
                          <td>{patient.medicationDate || "—"}</td>
                          <td><span className={`med-status ${statusClass}`}>{patient.medicationStatus || "No reply"}</span></td>
                          <td>{action}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
            <p className="prototype-footnote">Medication names and responses shown here are fictional placeholders.</p>
          </section>
        )}

        {view === "reports" && (
          <section className="view-panel is-visible" aria-labelledby="reports-title">
            <div className="page-heading">
              <div>
                <p className="eyebrow">A BETTER PICTURE OF FOLLOW-THROUGH</p>
                <h1 id="reports-title">Reports</h1>
                <p className="page-subtitle">See what’s being recovered and where your team can step in.</p>
              </div>
              <span className="date-pill">LAST 7 DAYS</span>
            </div>
            <div className="metric-grid report-metrics">
              <MetricCard label="Follow-ups created" icon="＋" iconClass="icon-blue" value={activeTasks.length} foot="In this demo period" dotClass="dot-blue" />
              <MetricCard label="Outcomes recorded" icon="✓" iconClass="icon-green" value={recoveredTasks.length} foot="Closed-loop follow-through" dotClass="dot-green" />
              <MetricCard label="Still open" icon="↗" iconClass="icon-amber" value={openTasks.length} foot="Needs a next step" dotClass="dot-amber" />
              <MetricCard label="High-risk open" icon="!" iconClass="icon-coral" value={highRiskTasks.length} foot="Prioritised for your team" dotClass="dot-coral" />
            </div>
            <div className="reports-grid">
              <section className="content-card chart-card">
                <div className="card-heading">
                  <div><h2>Follow-up outcomes</h2><p className="card-description">A small snapshot of this synthetic demo.</p></div>
                  <span className="date-pill">THIS WEEK</span>
                </div>
                <div className="bar-chart" aria-label="Bar chart of demo follow-up outcomes">
                  <div className="chart-axis"><span>6</span><span>4</span><span>2</span><span>0</span></div>
                  <div className="chart-bars">
                    {[
                      ["MON", 50, 35], ["TUE", 36, 54], ["WED", 60, 25], ["THU", 28, 60],
                      ["FRI", 42, 42], ["SAT", 30, 58], ["SUN", 18, 22],
                    ].map(([day, open, recovered]) => (
                      <div className="bar-column" key={day}>
                        <div className="bar-stack">
                          <i className="bar-open" style={{ height: `${open}%` }} />
                          <i className="bar-recovered" style={{ height: `${recovered}%` }} />
                        </div>
                        <span>{day}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="chart-legend">
                  <span><i className="legend-swatch swatch-open" />Open</span>
                  <span><i className="legend-swatch swatch-recovered" />Outcome recorded</span>
                </div>
              </section>
              <section className="content-card insight-card">
                <span className="insight-icon">✦</span>
                <p className="eyebrow">A USEFUL PLACE TO START</p>
                <h2>Every open task deserves a next step.</h2>
                <p>Assign an owner, agree a deadline, and record what happened. A patient reply alone doesn’t mark a visit complete.</p>
                <button className="button button-soft" type="button" onClick={() => navigate("/followups")}>
                  Review open tasks <span>→</span>
                </button>
              </section>
            </div>
            <p className="prototype-footnote">Illustrative synthetic activity only. Not clinical or operational performance data.</p>
          </section>
        )}

        <footer className="page-footer">
          <span>DoctorPrime <span className="footer-separator">·</span> Care, followed through.</span>
          <span className="footer-demo"><span /> Prototype preview <span className="footer-separator">·</span> Ready for backend</span>
        </footer>
      </div>
    </AppLayout>
  );
}
