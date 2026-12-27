import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import logoUrl from "../../assets/doctorprime-logo.png";
import { useAuth } from "../../context/AuthContext";
import {
  getClinicDoctorId,
  loadClinicData,
  resolveTask,
  setTaskInProgress,
  subscribeClinicUpdates,
  decideReschedule,
} from "../../services/clinicService";

function isOpenTask(task) {
  return task.status === "open" || task.status === "in_progress" || task.status === "pending";
}

function displayDate(value) {
  if (!value) return "Not scheduled";
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(new Date(value));
}

export default function FollowUpsPage() {
  const navigate = useNavigate();
  const { profile, role } = useAuth();
  const doctorId = getClinicDoctorId(profile, role);
  const [data, setData] = useState({ tasks: [], reminders: [], reschedules: [], patients: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("open");
  const [query, setQuery] = useState("");
  const [resolutionTaskId, setResolutionTaskId] = useState("");
  const [resolutionNotes, setResolutionNotes] = useState("");

  async function refresh() {
    if (!doctorId) return;
    setLoading(true);
    setError("");
    try {
      setData(await loadClinicData(doctorId));
    } catch (err) {
      setError(err.message || "Unable to load follow-ups.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, [doctorId]);

  useEffect(() => {
    if (!doctorId) return undefined;
    return subscribeClinicUpdates(doctorId, refresh);
  }, [doctorId]);

  const patientById = useMemo(
    () => new Map(data.patients.map((patient) => [patient.id, patient])),
    [data.patients]
  );

  const openTasks = useMemo(() => data.tasks.filter(isOpenTask), [data.tasks]);
  const failedReminders = useMemo(
    () => data.reminders.filter((reminder) => reminder.delivery_status === "failed"),
    [data.reminders]
  );
  const pendingReschedules = useMemo(
    () => data.reschedules.filter((request) => request.status === "pending"),
    [data.reschedules]
  );

  const unresolved = useMemo(() => {
    const items = [
      ...openTasks.map((task) => ({
        id: task.id,
        type: "Task",
        patient: patientById.get(task.patient_id)?.full_name || "Unknown patient",
        detail: task.summary,
        priority: task.priority || "normal",
        createdAt: task.created_at,
        task,
      })),
      ...failedReminders.map((reminder) => ({
        id: reminder.id,
        type: "Failed reminder",
        patient: patientById.get(reminder.patient_id)?.full_name || "Unknown patient",
        detail: `${reminder.reminder_type} · ${reminder.retry_count} retries`,
        priority: "urgent",
        createdAt: reminder.created_at || reminder.scheduled_at,
        reminder,
      })),
      ...pendingReschedules.map((request) => ({
        id: request.id,
        type: "Reschedule",
        patient: patientById.get(request.patient_id)?.full_name || "Unknown patient",
        detail: request.preferred_slot_text || displayDate(request.new_scheduled_at),
        priority: "urgent",
        createdAt: request.created_at,
        request,
      })),
    ];

    return items
      .filter((item) => filter === "all" || (filter === "open" ? item.type !== "Resolved" : item.priority === "urgent"))
      .filter((item) => `${item.type} ${item.patient} ${item.detail}`.toLowerCase().includes(query.trim().toLowerCase()))
      .sort((left, right) => {
        const priorityOrder = (item) => item.priority === "urgent" ? 0 : item.priority === "high" ? 1 : 2;
        return priorityOrder(left) - priorityOrder(right) || new Date(left.createdAt || 0) - new Date(right.createdAt || 0);
      });
  }, [openTasks, failedReminders, pendingReschedules, patientById, filter, query]);

  async function startTask(taskId) {
    try {
      await setTaskInProgress(taskId);
      await refresh();
    } catch (err) {
      setError(err.message || "Unable to update the task.");
    }
  }

  async function resolveTaskAction(taskId) {
    if (!resolutionNotes.trim()) {
      setError("Resolution notes are required.");
      return;
    }
    try {
      await resolveTask(taskId, resolutionNotes.trim());
      setResolutionTaskId("");
      setResolutionNotes("");
      setError("");
      await refresh();
    } catch (err) {
      setError(err.message || "Unable to resolve the task.");
    }
  }

  async function decide(requestId, approve) {
    try {
      await decideReschedule(requestId, approve);
      await refresh();
    } catch (err) {
      setError(err.message || "Unable to decide the reschedule request.");
    }
  }

  return (
    <div className="app-shell followups-shell">
      <aside className="sidebar">
        <Link className="brand" to="/" aria-label="DoctorPrime home"><img className="brand-logo" src={logoUrl} alt="DoctorPrime" /></Link>
        <p className="nav-label">WORKSPACE</p>
        <nav className="main-nav">
          <button className="nav-link" type="button" onClick={() => navigate("/dashboard")}><span>Overview</span></button>
          <button className="nav-link is-active" type="button"><span>Follow-ups</span><span className="nav-count">{unresolved.length}</span></button>
          <button className="nav-link" type="button" onClick={() => navigate("/dashboard", { state: { view: "medication" } })}><span>Medication</span></button>
          <button className="nav-link" type="button" onClick={() => navigate("/dashboard", { state: { view: "reports" } })}><span>Reports</span></button>
        </nav>
        <p className="nav-label nav-label-spaced">PATIENTS</p>
        <nav className="main-nav"><Link className="nav-link" to="/patients"><span>Patient directory</span></Link></nav>
        <div className="sidebar-bottom"><button className="profile-button" type="button" onClick={() => navigate("/profile")}><span className="profile-copy"><strong>{profile?.full_name || "Account"}</strong><small>{profile?.clinic_name || "Clinic"}</small></span></button></div>
      </aside>
      <main className="main-content">
        <div className="page-wrap followups-page">
          <div className="page-heading"><div><p className="eyebrow">THE RECOVERY QUEUE</p><h1>Follow-ups</h1><p className="page-subtitle">Urgent and oldest unresolved items first.</p></div></div>
          {loading ? <div className="empty-state"><strong>Loading unresolved items…</strong></div> : error ? <div className="empty-state" role="alert"><strong>Unable to load follow-ups</strong><p>{error}</p></div> : (
            <>
              <div className="toolbar-card followups-toolbar">
                <label className="search-box"><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search patient or reason" /></label>
                <div className="filter-group">
                  <button className={`filter-chip${filter === "open" ? " is-selected" : ""}`} type="button" onClick={() => setFilter("open")}>Open <span>{unresolved.length}</span></button>
                  <button className={`filter-chip${filter === "urgent" ? " is-selected" : ""}`} type="button" onClick={() => setFilter("urgent")}>Urgent</button>
                  <button className={`filter-chip${filter === "all" ? " is-selected" : ""}`} type="button" onClick={() => setFilter("all")}>All</button>
                </div>
              </div>
              <section className="content-card table-card">
                {unresolved.length === 0 ? <div className="empty-state"><strong>No unresolved items</strong><p>The clinic queue is clear.</p></div> : (
                  <div className="table-scroll"><table><thead><tr><th>TYPE</th><th>PATIENT</th><th>DETAIL</th><th>PRIORITY</th><th>ACTION</th></tr></thead><tbody>
                    {unresolved.map((item) => (
                      <tr key={item.id}>
                        <td>{item.type}</td>
                        <td>{item.patient}</td>
                        <td>{item.detail}</td>
                        <td>{item.priority}</td>
                        <td>
                          {item.task && (item.task.status === "open" || item.task.status === "pending") && <button type="button" onClick={() => startTask(item.task.id)}>Start</button>}
                          {item.task && <button type="button" onClick={() => {
                            setResolutionTaskId(item.task.id);
                            setResolutionNotes("");
                          }}>Resolve</button>}
                          {item.request && role === "doctor" && <>
                            <button type="button" onClick={() => decide(item.request.id, true)}>Approve</button>
                            <button type="button" onClick={() => decide(item.request.id, false)}>Reject</button>
                          </>}
                        </td>
                      </tr>
                    ))}
                  </tbody></table></div>
                )}
              </section>
              {resolutionTaskId && (
                <section className="content-card table-card" aria-label="Resolve task">
                  <form className="nfu-form" onSubmit={(event) => {
                    event.preventDefault();
                    resolveTaskAction(resolutionTaskId);
                  }}>
                    <div className="nfu-field">
                      <label htmlFor="resolution-notes">Resolution notes</label>
                      <textarea
                        id="resolution-notes"
                        value={resolutionNotes}
                        onChange={(event) => setResolutionNotes(event.target.value)}
                        required
                        maxLength={500}
                      />
                    </div>
                    <div className="nfu-actions">
                      <button className="nfu-btn nfu-btn-cancel" type="button" onClick={() => setResolutionTaskId("")}>Cancel</button>
                      <button className="nfu-btn nfu-btn-submit" type="submit">Resolve task</button>
                    </div>
                  </form>
                </section>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
