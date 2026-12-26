import React, { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { loadTasks, saveTasks } from "../../services/taskStore.js";
import logoUrl from "../../assets/doctorprime-logo.png";

const patients = [
  { id: "asha",  name: "Asha Verma",   age: 54, risk: "high",   condition: "Long-term care",    tone: "tone-rose" },
  { id: "ravi",  name: "Ravi Patel",   age: 61, risk: "high",   condition: "Long-term care",    tone: "tone-blue" },
  { id: "meena", name: "Meena Rao",    age: 47, risk: "normal", condition: "Routine follow-up", tone: "" },
  { id: "john",  name: "John D'Souza", age: 58, risk: "normal", condition: "Long-term care",    tone: "tone-gold" },
  { id: "kavya", name: "Kavya Shah",   age: 43, risk: "high",   condition: "Long-term care",    tone: "tone-rose" },
  { id: "dev",   name: "Dev Menon",    age: 66, risk: "normal", condition: "Routine follow-up", tone: "tone-blue" },
];
const patientById = new Map(patients.map((p) => [p.id, p]));

const outcomeLabels = {
  unreachable: "Unreachable", callback: "Callback asked", no_reply: "No reply",
  pending: "Pending", rescheduled: "Rescheduled", confirmed: "Confirmed",
  moved: "Moved", opted_out: "Opted out", other: "Other",
};
const resolvedOutcomes = new Set(["rescheduled", "confirmed", "moved", "opted_out", "other"]);

function isOpen(task) { return !resolvedOutcomes.has(task.status); }
function taskRisk(task) { return task.risk || patientById.get(task.patientId)?.risk || "normal"; }
function initials(name) { return name.split(/\s+/).slice(0,2).map(p => p[0]).join("").toUpperCase(); }
function displayDate(ds) {
  const [y,m,d] = ds.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(new Date(y, m-1, d, 12));
}

export default function TaskDetailPage() {
  const { taskId } = useParams();
  const navigate = useNavigate();
  const [tasks, setTasks] = useState(loadTasks);
  const [saved, setSaved] = useState(false);

  const task = tasks.find(t => t.id === taskId);
  const patient = task ? patientById.get(task.patientId) : null;

  function handleOutcomeSubmit(e) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const outcome = String(fd.get("outcome"));
    const note = String(fd.get("note") || "").trim();
    if (!outcomeLabels[outcome]) return;
    const date = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(new Date());
    const updated = tasks.map(t => t.id === taskId
      ? { ...t, status: outcome, outcome, note, events: [...t.events, { date, text: `Outcome recorded: ${outcomeLabels[outcome]}${note ? ` — ${note}` : ""}.`, open: false }] }
      : t);
    setTasks(updated);
    saveTasks(updated);
    setSaved(true);
    setTimeout(() => navigate("/followups"), 1400);
  }

  if (!task || !patient) {
    return (
      <div className="td-shell">
        <div className="td-not-found">
          <h2>Task not found</h2>
          <button className="nfu-btn nfu-btn-cancel" type="button" onClick={() => navigate("/followups")}>← Back to Follow-ups</button>
        </div>
      </div>
    );
  }

  const open = isOpen(task);
  const risk = taskRisk(task);

  return (
    <div className="td-shell">
      {/* Header */}
      <header className="td-header">
        <button className="nfu-back" type="button" onClick={() => navigate("/followups")} aria-label="Back">
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M19 12H5m7-7-7 7 7 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          Follow-ups
        </button>
        <div className="td-header-patient">
          <span className={`patient-avatar ${patient.tone}`} style={{ width: 40, height: 40, fontSize: 14 }}>
            {initials(patient.name)}
          </span>
          <div>
            <h1>{patient.name}</h1>
            <p>{patient.age} years · {patient.condition}</p>
          </div>
        </div>
      </header>

      <main className="td-main">
        {saved ? (
          <div className="nfu-success">
            <div className="nfu-success-icon">✓</div>
            <h2>Outcome saved</h2>
            <p>Going back to follow-ups…</p>
          </div>
        ) : (
          <div className="td-grid">
            {/* Left: timeline + outcome form */}
            <div className="td-left">
              {/* Meta cards */}
              <div className="td-meta-grid">
                <div className="td-meta-card">
                  <span>PRIORITY</span>
                  <strong>
                    <span className={`risk-pill ${risk === "high" ? "risk-high" : "risk-normal"}`}>
                      {risk === "high" ? "High" : "Normal"}
                    </span>
                  </strong>
                </div>
                <div className="td-meta-card">
                  <span>FOLLOW-UP DATE</span>
                  <strong>{displayDate(task.dueDate)}</strong>
                </div>
                <div className="td-meta-card">
                  <span>OWNER</span>
                  <strong>{task.owner}</strong>
                </div>
                <div className="td-meta-card">
                  <span>STATUS</span>
                  <strong>
                    <span className={`status-pill status-${task.status}`}>
                      {outcomeLabels[task.status] || "Pending"}
                    </span>
                  </strong>
                </div>
              </div>

              {/* Timeline */}
              <section className="td-section">
                <h2 className="td-section-title">Patient timeline</h2>
                <ol className="timeline">
                  {task.events.map((ev, i) => (
                    <li className={ev.open ? "timeline-open" : ""} key={i}>
                      <time>{ev.date}</time>
                      {ev.text}
                    </li>
                  ))}
                </ol>
              </section>

              {/* Outcome form or resolved banner */}
              {!open ? (
                <div className="td-resolved">
                  <span className="td-resolved-icon">✓</span>
                  <div>
                    <strong>Outcome recorded: {outcomeLabels[task.status]}</strong>
                    {task.note && <p>{task.note}</p>}
                    <small>This follow-up is closed.</small>
                  </div>
                </div>
              ) : (
                <section className="td-section">
                  <h2 className="td-section-title">Record an outcome</h2>
                  <form className="td-outcome-form" onSubmit={handleOutcomeSubmit}>
                    <div className="nfu-field">
                      <label htmlFor="td-outcome">What happened?</label>
                      <select id="td-outcome" name="outcome" required defaultValue="">
                        <option value="">Choose an outcome</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="rescheduled">Rebooked / rescheduled</option>
                        <option value="unreachable">Unreachable</option>
                        <option value="moved">Moved</option>
                        <option value="opted_out">Opted out</option>
                        <option value="other">Other</option>
                      </select>
                    </div>
                    <div className="nfu-field">
                      <label htmlFor="td-note">Staff note <span style={{ fontWeight: 400, color: "var(--muted)" }}>(optional)</span></label>
                      <textarea
                        id="td-note"
                        name="note"
                        maxLength={240}
                        placeholder="Add a short internal note"
                        style={{ minHeight: 90, padding: "12px 14px", resize: "vertical" }}
                      />
                    </div>
                    <div className="nfu-actions" style={{ marginTop: 8 }}>
                      <button className="nfu-btn nfu-btn-cancel" type="button" onClick={() => navigate("/followups")}>Cancel</button>
                      <button className="nfu-btn nfu-btn-submit" type="submit">Save outcome</button>
                    </div>
                  </form>
                </section>
              )}
            </div>

            {/* Right: reason + assign info */}
            <aside className="td-right">
              <section className="td-section">
                <h2 className="td-section-title">Follow-up details</h2>
                <div className="td-detail-row"><span>Reason</span><strong>{task.reason || "—"}</strong></div>
                <div className="td-detail-row"><span>Assigned to</span><strong>{task.owner}</strong></div>
                <div className="td-detail-row"><span>Due date</span><strong>{displayDate(task.dueDate)}</strong></div>
                <div className="td-detail-row"><span>Status</span>
                  <strong><span className={`status-pill status-${task.status}`}>{outcomeLabels[task.status] || "Pending"}</span></strong>
                </div>
              </section>
              <section className="td-section">
                <h2 className="td-section-title">Patient</h2>
                <div className="td-detail-row"><span>Name</span><strong>{patient.name}</strong></div>
                <div className="td-detail-row"><span>Age</span><strong>{patient.age} years</strong></div>
                <div className="td-detail-row"><span>Condition</span><strong>{patient.condition}</strong></div>
                <div className="td-detail-row"><span>Risk</span>
                  <strong><span className={`risk-pill ${risk === "high" ? "risk-high" : "risk-normal"}`}>{risk === "high" ? "High" : "Normal"}</span></strong>
                </div>
              </section>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
