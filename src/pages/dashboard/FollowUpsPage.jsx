import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppLayout from "../../components/AppLayout.jsx";
import {
  OUTCOME_LABELS,
  RESOLVED_OUTCOMES,
  patientsApi,
  tasksApi,
} from "../../services/api/index.js";

const filterLabels = {
  open: "Open tasks, high risk first.",
  high: "Open high-risk tasks, oldest first.",
  all: "All follow-ups, newest activity first.",
};

function isOpen(task) { return !RESOLVED_OUTCOMES.has(task.status); }
function taskRisk(task, patientById) { return task.risk || patientById?.get(task.patientId)?.risk || "normal"; }
function initials(name = "") { return name.split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase(); }
function displayDate(ds) {
  const [y, m, d] = ds.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(new Date(y, m - 1, d, 12));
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
  return <span className={`patient-avatar ${patient?.tone || ""}`}>{initials(patient?.name || "?")}</span>;
}
function RiskBadge({ risk }) {
  return <span className={`risk-pill ${risk === "high" ? "risk-high" : "risk-normal"}`}>{risk === "high" ? "High" : "Normal"}</span>;
}
function StatusBadge({ status }) {
  return <span className={`status-pill status-${status}`}>{OUTCOME_LABELS[status] || "Pending"}</span>;
}

export default function FollowUpsPage() {
  const navigate = useNavigate();
  const [patients, setPatients] = useState(() => patientsApi.listSync());
  const [tasks, setTasks] = useState(() => tasksApi.listSync());
  const [filter, setFilter] = useState("open");
  const [search, setSearch] = useState("");

  const patientById = useMemo(() => new Map(patients.map((p) => [p.id, p])), [patients]);
  const activeTasks = useMemo(() => tasks.filter((t) => patientById.has(t.patientId)), [tasks, patientById]);
  const openTasks = useMemo(() => activeTasks.filter(isOpen), [activeTasks]);

  const visibleTasks = useMemo(() => {
    let filtered = filter === "all"
      ? [...activeTasks].sort((a, b) => b.dueDate.localeCompare(a.dueDate))
      : [...openTasks].sort((a, b) => {
          const r = (taskRisk(a, patientById) === "high" ? 0 : 1) - (taskRisk(b, patientById) === "high" ? 0 : 1);
          return r || a.dueDate.localeCompare(b.dueDate);
        });
    if (filter === "high") filtered = filtered.filter((t) => taskRisk(t, patientById) === "high");
    const q = search.trim().toLowerCase();
    if (!q) return filtered;
    return filtered.filter((t) => {
      const p = patientById.get(t.patientId);
      return `${p?.name || ""} ${p?.condition || ""} ${t.reason} ${t.owner} ${OUTCOME_LABELS[t.status] || ""}`.toLowerCase().includes(q);
    });
  }, [activeTasks, filter, openTasks, patientById, search]);

  useEffect(() => {
    const unsubPatients = patientsApi.onChange(() => setPatients(patientsApi.listSync()));
    const unsubTasks = tasksApi.onChange((list) => { if (Array.isArray(list)) setTasks(list); });
    function onFocus() {
      setTasks(tasksApi.listSync());
      setPatients(patientsApi.listSync());
    }
    window.addEventListener("focus", onFocus);
    return () => {
      unsubPatients();
      unsubTasks();
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  return (
    <AppLayout breadcrumb="Follow-ups" activeNav="followups" openTaskCount={openTasks.length}>
      <div className="page-wrap">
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

        <div className="toolbar-card">
          <label className="search-box">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></svg>
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search patient or reason" autoComplete="off" />
          </label>
          <div className="filter-group" role="group" aria-label="Filter follow-ups">
            {["open", "high", "all"].map((name) => (
              <button
                key={name}
                type="button"
                className={`filter-chip${filter === name ? " is-selected" : ""}`}
                onClick={() => setFilter(name)}
              >
                {name === "open" ? `Open (${openTasks.length})` : name === "high" ? "High risk" : "All tasks"}
              </button>
            ))}
          </div>
        </div>

        <section className="content-card table-card">
          <div className="table-card-heading">
            <div><h2>Care queue</h2><p className="card-description">{filterLabels[filter]}</p></div>
            <span className="date-pill">{visibleTasks.length} {visibleTasks.length === 1 ? "TASK" : "TASKS"}</span>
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
                        <td>
                          <span className="table-patient">
                            <PatientAvatar patient={patient} />
                            <span><strong>{patient?.name}</strong><small>{patient?.condition}</small></span>
                          </span>
                        </td>
                        <td><RiskBadge risk={taskRisk(task, patientById)} /></td>
                        <td><span className={`queue-due${isOpen(task) ? " overdue" : ""}`}>{displayDate(task.dueDate)}<br />{overdueLabel(task.dueDate)}</span></td>
                        <td>{task.reason}</td>
                        <td>{task.owner}</td>
                        <td><StatusBadge status={task.status} /></td>
                        <td>
                          <button
                            className="row-action"
                            type="button"
                            onClick={(e) => { e.stopPropagation(); navigate(`/patient/${task.id}`); }}
                            aria-label={`View ${patient?.name}`}
                          >›</button>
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
      </div>
    </AppLayout>
  );
}
