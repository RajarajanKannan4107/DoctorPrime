import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  OUTCOME_LABELS,
  RESOLVED_OUTCOMES,
  patientsApi,
  tasksApi,
} from "../../services/api/index.js";

function isOpen(task) {
  return Boolean(task) && !RESOLVED_OUTCOMES.has(task.status);
}

function taskRisk(task, patient) {
  return task?.risk || patient?.risk || "normal";
}

function initials(name = "") {
  return name.split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
}

function displayDate(ds) {
  if (!ds || !/^\d{4}-\d{2}-\d{2}$/.test(ds)) return ds || "—";
  const [y, m, d] = ds.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(new Date(y, m - 1, d, 12));
}

export default function TaskDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const returnTo = location.state?.from || "/followups";

  const [patients, setPatients] = useState(() => patientsApi.listSync({ includeArchived: true }));
  const [tasks, setTasks] = useState(() => tasksApi.listSync());
  const [banner, setBanner] = useState("");
  const [editingPatient, setEditingPatient] = useState(false);
  const [editingTask, setEditingTask] = useState(false);
  const [confirmDeletePatient, setConfirmDeletePatient] = useState(false);
  const [confirmDeleteTask, setConfirmDeleteTask] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState(null);

  useEffect(() => {
    const unsubPatients = patientsApi.onChange(() => {
      setPatients(patientsApi.listSync({ includeArchived: true }));
    });
    const unsubTasks = tasksApi.onChange((list) => {
      if (Array.isArray(list)) setTasks(list);
    });
    return () => {
      unsubPatients();
      unsubTasks();
    };
  }, []);

  // Resolve `/patient/:id` whether `:id` is a task ID OR a patient ID
  const directTask = useMemo(() => tasks.find((t) => t.id === id) || null, [tasks, id]);
  const directPatient = useMemo(() => patients.find((p) => p.id === id) || null, [patients, id]);

  const patient = useMemo(() => {
    if (directTask) return patients.find((p) => p.id === directTask.patientId) || null;
    return directPatient;
  }, [directTask, directPatient, patients]);

  const patientTasks = useMemo(() => {
    if (!patient) return [];
    return [...tasks]
      .filter((t) => t.patientId === patient.id)
      .sort((a, b) => {
        const openOrder = (isOpen(a) ? 0 : 1) - (isOpen(b) ? 0 : 1);
        return openOrder || b.dueDate.localeCompare(a.dueDate);
      });
  }, [tasks, patient]);

  const task = useMemo(() => {
    if (selectedTaskId) {
      const picked = patientTasks.find((t) => t.id === selectedTaskId);
      if (picked) return picked;
    }
    if (directTask) return directTask;
    return patientTasks[0] || null;
  }, [selectedTaskId, directTask, patientTasks]);

  function flash(message) {
    setBanner(message);
    window.setTimeout(() => setBanner((cur) => (cur === message ? "" : cur)), 3200);
  }

  async function handleOutcomeSubmit(e) {
    e.preventDefault();
    if (!task) return;
    const fd = new FormData(e.currentTarget);
    const outcome = String(fd.get("outcome"));
    const note = String(fd.get("note") || "").trim();
    if (!OUTCOME_LABELS[outcome]) return;
    await tasksApi.recordOutcome(task.id, { outcome, note });
    setTasks(tasksApi.listSync());
    e.currentTarget.reset();
    flash(`Outcome recorded: ${OUTCOME_LABELS[outcome]}.`);
  }

  async function handleReopenTask() {
    if (!task) return;
    await tasksApi.reopen(task.id);
    setTasks(tasksApi.listSync());
    flash("Follow-up reopened.");
  }

  async function handleTaskEditSubmit(e) {
    e.preventDefault();
    if (!task) return;
    const fd = new FormData(e.currentTarget);
    await tasksApi.update(task.id, {
      dueDate: String(fd.get("dueDate") || task.dueDate),
      risk: String(fd.get("risk") || task.risk || "normal"),
      reason: String(fd.get("reason") || "").trim() || task.reason,
      owner: String(fd.get("owner") || task.owner),
    });
    setTasks(tasksApi.listSync());
    setEditingTask(false);
    flash("Follow-up details updated.");
  }

  async function handleDeleteTask() {
    if (!task) return;
    const removedId = task.id;
    await tasksApi.remove(removedId);
    const nextTasks = tasksApi.listSync();
    setTasks(nextTasks);
    setConfirmDeleteTask(false);
    setEditingTask(false);
    setSelectedTaskId(null);
    if (directTask?.id === removedId && patient) {
      navigate(`/patient/${patient.id}`, { replace: true, state: { from: returnTo } });
    }
    flash("Follow-up deleted.");
  }

  async function handlePatientEditSubmit(e) {
    e.preventDefault();
    if (!patient) return;
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get("name") || "").trim();
    const age = Number(fd.get("age"));
    if (!name || Number.isNaN(age)) return;
    await patientsApi.update(patient.id, {
      name,
      age,
      gender: String(fd.get("gender") || "").trim(),
      bloodGroup: String(fd.get("bloodGroup") || "").trim(),
      phone: String(fd.get("phone") || "").trim(),
      email: String(fd.get("email") || "").trim(),
      address: String(fd.get("address") || "").trim(),
      condition: String(fd.get("condition") || "").trim() || patient.condition,
      risk: String(fd.get("risk") || patient.risk),
      medication: String(fd.get("medication") || "").trim(),
      nextVisit: String(fd.get("nextVisit") || "").trim(),
      notes: String(fd.get("notes") || "").trim(),
    });
    setPatients(patientsApi.listSync({ includeArchived: true }));
    setEditingPatient(false);
    flash("Patient details saved.");
  }

  async function handleToggleArchive() {
    if (!patient) return;
    if (patient.archived) {
      await patientsApi.restore(patient.id);
      flash(`${patient.name} restored to active directory.`);
    } else {
      await patientsApi.archive(patient.id);
      flash(`${patient.name} archived.`);
    }
    setPatients(patientsApi.listSync({ includeArchived: true }));
  }

  async function handleDeletePatient() {
    if (!patient) return;
    await tasksApi.removeByPatient(patient.id);
    await patientsApi.remove(patient.id);
    navigate("/patients", { replace: true });
  }

  if (!patient) {
    return (
      <div className="td-shell">
        <div className="td-not-found">
          <h2>Record not found</h2>
          <p style={{ color: "var(--muted)", margin: 0 }}>This patient or follow-up may have been deleted.</p>
          <button className="nfu-btn nfu-btn-cancel" type="button" onClick={() => navigate(returnTo)}>
            ← Go back
          </button>
        </div>
      </div>
    );
  }

  const open = isOpen(task);
  const risk = taskRisk(task, patient);

  return (
    <div className="td-shell">
      <header className="td-header">
        <button className="nfu-back" type="button" onClick={() => navigate(returnTo)} aria-label="Back">
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M19 12H5m7-7-7 7 7 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Back
        </button>
        <div className="td-header-patient">
          <span className={`patient-avatar ${patient.tone || ""}`} style={{ width: 40, height: 40, fontSize: 14 }}>
            {initials(patient.name)}
          </span>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <h1>{patient.name}</h1>
              {patient.archived && <span className="status-pill status-archived">Archived</span>}
            </div>
            <p>{patient.age} years · {patient.condition}{patient.code ? ` · ${patient.code}` : ""}</p>
          </div>
        </div>
      </header>

      <main className="td-main">
        {banner && (
          <div className="pf-saved-banner" role="status" aria-live="polite">
            <span className="pf-saved-icon">✓</span>
            <span>{banner}</span>
          </div>
        )}

        <div className="td-grid">
          {/* Left: follow-up switcher + active task + timeline */}
          <div className="td-left">
            {patientTasks.length > 1 && (
              <div className="td-task-tabs" role="tablist" aria-label="Patient follow-ups">
                {patientTasks.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={task?.id === item.id}
                    className={`td-task-tab${task?.id === item.id ? " is-active" : ""}`}
                    onClick={() => {
                      setSelectedTaskId(item.id);
                      setEditingTask(false);
                      setConfirmDeleteTask(false);
                    }}
                  >
                    <strong>{item.reason}</strong>
                    <small>{displayDate(item.dueDate)} · {OUTCOME_LABELS[item.status] || "Pending"}</small>
                  </button>
                ))}
              </div>
            )}

            {!task ? (
              <section className="td-section" style={{ textAlign: "center", padding: "48px 28px" }}>
                <h2 className="td-section-title" style={{ marginBottom: 8 }}>No follow-ups scheduled yet</h2>
                <p style={{ color: "var(--muted)", margin: "0 0 20px", fontSize: 14 }}>
                  Create a follow-up task for {patient.name} to track calls, reminders, and outcomes.
                </p>
                <button
                  className="nfu-btn nfu-btn-submit"
                  type="button"
                  onClick={() => navigate("/new-followup", { state: { patientId: patient.id, from: `/patient/${patient.id}` } })}
                >
                  + Schedule follow-up
                </button>
              </section>
            ) : (
              <>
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
                        {OUTCOME_LABELS[task.status] || "Pending"}
                      </span>
                    </strong>
                  </div>
                </div>

                {/* Timeline */}
                <section className="td-section">
                  <div className="td-section-head">
                    <h2 className="td-section-title" style={{ margin: 0 }}>Patient timeline</h2>
                    <div className="td-inline-actions">
                      <button
                        type="button"
                        className="td-chip-btn"
                        onClick={() => { setEditingTask((v) => !v); setConfirmDeleteTask(false); }}
                      >
                        {editingTask ? "Cancel edit" : "Edit task"}
                      </button>
                      <button
                        type="button"
                        className="td-chip-btn td-chip-danger"
                        onClick={() => { setConfirmDeleteTask((v) => !v); setEditingTask(false); }}
                      >
                        Delete
                      </button>
                    </div>
                  </div>

                  {confirmDeleteTask && (
                    <div className="td-confirm-box">
                      <span>Delete this follow-up permanently?</span>
                      <div className="td-inline-actions">
                        <button type="button" className="td-chip-btn" onClick={() => setConfirmDeleteTask(false)}>Cancel</button>
                        <button type="button" className="td-chip-btn td-chip-danger-solid" onClick={handleDeleteTask}>Delete task</button>
                      </div>
                    </div>
                  )}

                  {editingTask && (
                    <form className="td-edit-form" onSubmit={handleTaskEditSubmit}>
                      <div className="nfu-row">
                        <div className="nfu-field">
                          <label htmlFor="et-date">Due date</label>
                          <input id="et-date" name="dueDate" type="date" defaultValue={task.dueDate} required />
                        </div>
                        <div className="nfu-field">
                          <label htmlFor="et-risk">Priority</label>
                          <select id="et-risk" name="risk" defaultValue={risk}>
                            <option value="normal">Normal</option>
                            <option value="high">High risk</option>
                          </select>
                        </div>
                      </div>
                      <div className="nfu-row">
                        <div className="nfu-field">
                          <label htmlFor="et-reason">Reason</label>
                          <input id="et-reason" name="reason" type="text" maxLength={100} defaultValue={task.reason} required />
                        </div>
                        <div className="nfu-field">
                          <label htmlFor="et-owner">Assigned to</label>
                          <select id="et-owner" name="owner" defaultValue={task.owner}>
                            <option>Neha</option>
                            <option>Amit</option>
                            <option>Priya</option>
                            <option>Rohan</option>
                            <option>Unassigned</option>
                          </select>
                        </div>
                      </div>
                      <div className="td-edit-actions">
                        <button type="button" className="td-chip-btn" onClick={() => setEditingTask(false)}>Cancel</button>
                        <button type="submit" className="td-chip-btn td-chip-primary">Save task</button>
                      </div>
                    </form>
                  )}

                  <ol className="timeline">
                    {(task.events || []).map((ev, i) => (
                      <li className={ev.open ? "timeline-open" : ""} key={`${ev.date}-${i}`}>
                        <time>{ev.date}</time>
                        {ev.text}
                      </li>
                    ))}
                  </ol>
                </section>

                {/* Outcome form or resolved banner with Reopen */}
                {!open ? (
                  <div className="td-resolved">
                    <span className="td-resolved-icon">✓</span>
                    <div style={{ flex: 1 }}>
                      <strong>Outcome recorded: {OUTCOME_LABELS[task.status]}</strong>
                      {task.note && <p>{task.note}</p>}
                      <small>This follow-up is closed.</small>
                    </div>
                    <button type="button" className="td-chip-btn td-chip-primary" onClick={handleReopenTask}>
                      Reopen
                    </button>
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
                        <button className="nfu-btn nfu-btn-cancel" type="button" onClick={() => navigate(returnTo)}>Cancel</button>
                        <button className="nfu-btn nfu-btn-submit" type="submit">Save outcome</button>
                      </div>
                    </form>
                  </section>
                )}
              </>
            )}
          </div>

          {/* Right sidebar: Follow-up details + editable Patient card */}
          <aside className="td-right">
            {task && (
              <section className="td-section">
                <h2 className="td-section-title">Follow-up details</h2>
                <div className="td-detail-row"><span>Reason</span><strong>{task.reason || "—"}</strong></div>
                <div className="td-detail-row"><span>Assigned to</span><strong>{task.owner}</strong></div>
                <div className="td-detail-row"><span>Due date</span><strong>{displayDate(task.dueDate)}</strong></div>
                <div className="td-detail-row">
                  <span>Status</span>
                  <strong><span className={`status-pill status-${task.status}`}>{OUTCOME_LABELS[task.status] || "Pending"}</span></strong>
                </div>
              </section>
            )}

            <section className="td-section">
              <div className="td-section-head">
                <h2 className="td-section-title" style={{ margin: 0 }}>Patient</h2>
                <button
                  type="button"
                  className="td-chip-btn"
                  onClick={() => { setEditingPatient((v) => !v); setConfirmDeletePatient(false); }}
                >
                  {editingPatient ? "Cancel" : "Edit"}
                </button>
              </div>

              {editingPatient ? (
                <form className="td-edit-form td-edit-stack" onSubmit={handlePatientEditSubmit}>
                  <div className="nfu-field">
                    <label htmlFor="ep-name">Full name</label>
                    <input id="ep-name" name="name" type="text" defaultValue={patient.name} required />
                  </div>
                  <div className="nfu-row">
                    <div className="nfu-field">
                      <label htmlFor="ep-age">Age</label>
                      <input id="ep-age" name="age" type="number" min={0} max={120} defaultValue={patient.age} required />
                    </div>
                    <div className="nfu-field">
                      <label htmlFor="ep-risk">Risk</label>
                      <select id="ep-risk" name="risk" defaultValue={patient.risk}>
                        <option value="normal">Normal</option>
                        <option value="high">High</option>
                      </select>
                    </div>
                  </div>
                  <div className="nfu-row">
                    <div className="nfu-field">
                      <label htmlFor="ep-gender">Gender</label>
                      <select id="ep-gender" name="gender" defaultValue={patient.gender || ""}>
                        <option value="">Not specified</option>
                        <option value="Female">Female</option>
                        <option value="Male">Male</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                    <div className="nfu-field">
                      <label htmlFor="ep-blood">Blood group</label>
                      <input id="ep-blood" name="bloodGroup" type="text" maxLength={5} defaultValue={patient.bloodGroup || ""} placeholder="e.g. O+" />
                    </div>
                  </div>
                  <div className="nfu-field">
                    <label htmlFor="ep-phone">Phone</label>
                    <input id="ep-phone" name="phone" type="tel" defaultValue={patient.phone || ""} />
                  </div>
                  <div className="nfu-field">
                    <label htmlFor="ep-email">Email</label>
                    <input id="ep-email" name="email" type="email" defaultValue={patient.email || ""} />
                  </div>
                  <div className="nfu-field">
                    <label htmlFor="ep-condition">Care type / condition</label>
                    <input id="ep-condition" name="condition" type="text" defaultValue={patient.condition || ""} />
                  </div>
                  <div className="nfu-field">
                    <label htmlFor="ep-med">Medication</label>
                    <input id="ep-med" name="medication" type="text" defaultValue={patient.medication || ""} />
                  </div>
                  <div className="nfu-field">
                    <label htmlFor="ep-next">Next visit</label>
                    <input id="ep-next" name="nextVisit" type="text" defaultValue={patient.nextVisit || ""} />
                  </div>
                  <div className="nfu-field">
                    <label htmlFor="ep-address">Address</label>
                    <input id="ep-address" name="address" type="text" defaultValue={patient.address || ""} />
                  </div>
                  <div className="nfu-field">
                    <label htmlFor="ep-notes">Notes</label>
                    <textarea id="ep-notes" name="notes" maxLength={400} defaultValue={patient.notes || ""} style={{ minHeight: 72 }} />
                  </div>
                  <div className="td-edit-actions">
                    <button type="button" className="td-chip-btn" onClick={() => setEditingPatient(false)}>Cancel</button>
                    <button type="submit" className="td-chip-btn td-chip-primary">Save patient</button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="td-detail-row"><span>Name</span><strong>{patient.name}</strong></div>
                  {patient.code && <div className="td-detail-row"><span>Patient ID</span><strong>{patient.code}</strong></div>}
                  <div className="td-detail-row"><span>Age</span><strong>{patient.age} years</strong></div>
                  {patient.gender && <div className="td-detail-row"><span>Gender</span><strong>{patient.gender}</strong></div>}
                  {patient.bloodGroup && <div className="td-detail-row"><span>Blood group</span><strong>{patient.bloodGroup}</strong></div>}
                  {patient.phone && <div className="td-detail-row"><span>Phone</span><strong>{patient.phone}</strong></div>}
                  {patient.email && <div className="td-detail-row"><span>Email</span><strong>{patient.email}</strong></div>}
                  {patient.address && <div className="td-detail-row"><span>Address</span><strong>{patient.address}</strong></div>}
                  <div className="td-detail-row"><span>Condition</span><strong>{patient.condition}</strong></div>
                  {patient.medication && <div className="td-detail-row"><span>Medication</span><strong>{patient.medication}</strong></div>}
                  {patient.nextVisit && <div className="td-detail-row"><span>Next visit</span><strong>{patient.nextVisit}</strong></div>}
                  <div className="td-detail-row">
                    <span>Risk</span>
                    <strong><span className={`risk-pill ${patient.risk === "high" ? "risk-high" : "risk-normal"}`}>{patient.risk === "high" ? "High" : "Normal"}</span></strong>
                  </div>
                  {patient.notes && (
                    <div className="td-detail-row" style={{ flexDirection: "column", gap: 6 }}>
                      <span>Notes</span>
                      <strong style={{ fontWeight: 500, textAlign: "left" }}>{patient.notes}</strong>
                    </div>
                  )}

                  <div className="td-danger-zone">
                    <button type="button" className="td-chip-btn" onClick={handleToggleArchive}>
                      {patient.archived ? "Restore patient" : "Archive patient"}
                    </button>
                    <button
                      type="button"
                      className="td-chip-btn td-chip-danger"
                      onClick={() => setConfirmDeletePatient((v) => !v)}
                    >
                      Delete patient
                    </button>
                  </div>

                  {confirmDeletePatient && (
                    <div className="td-confirm-box" style={{ marginTop: 12 }}>
                      <span>Delete {patient.name} and all their follow-ups?</span>
                      <div className="td-inline-actions">
                        <button type="button" className="td-chip-btn" onClick={() => setConfirmDeletePatient(false)}>Cancel</button>
                        <button type="button" className="td-chip-btn td-chip-danger-solid" onClick={handleDeletePatient}>Confirm delete</button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </section>
          </aside>
        </div>
      </main>
    </div>
  );
}
