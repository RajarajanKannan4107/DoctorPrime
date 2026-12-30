import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, CheckCircle2, Plus, RefreshCw, Search } from "lucide-react";
import toast from "react-hot-toast";
import ClinicShell from "../../components/ClinicShell.jsx";
import RescheduleModal from "../../components/RescheduleModal.jsx";
import ResolveTaskModal from "../../components/ResolveTaskModal.jsx";
import { useAuth } from "../../context/AuthContext";
import {
  decideReschedule,
  extractRescheduleItems,
  getClinicDoctorId,
  loadClinicData,
  resolveTask,
  setTaskInProgress,
  subscribeClinicUpdates,
} from "../../services/clinicService";

function isOpenTask(task) {
  return task.status === "open" || task.status === "in_progress" || task.status === "pending";
}

function initials(name = "") {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "DP";
}

function displayDate(value) {
  if (!value) return "Not scheduled";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Not scheduled";
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(d);
}

function priorityBadgeClass(priority) {
  if (priority === "urgent") return "badge-rose";
  if (priority === "high") return "badge-amber";
  return "badge-purple";
}

export default function FollowUpsPage() {
  const { profile, role } = useAuth();
  const doctorId = getClinicDoctorId(profile, role);
  const [data, setData] = useState({ tasks: [], reminders: [], reschedules: [], patients: [], appointments: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [resolvingTask, setResolvingTask] = useState(null);
  const [resolvingBusy, setResolvingBusy] = useState(false);
  const [reviewingReschedule, setReviewingReschedule] = useState(null);
  const [rescheduleModalMode, setRescheduleModalMode] = useState("request");
  const [rescheduleBusy, setRescheduleBusy] = useState(false);
  const [busyId, setBusyId] = useState("");

  const refresh = useCallback(async ({ silent = false } = {}) => {
    if (!doctorId) {
      setLoading(false);
      return;
    }
    if (!silent) setLoading(true);
    setError("");
    try {
      setData(await loadClinicData(doctorId));
    } catch (err) {
      if (!silent) setError(err.message || "Unable to load follow-ups.");
    } finally {
      setLoading(false);
    }
  }, [doctorId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!doctorId) return undefined;
    const unsubscribe = subscribeClinicUpdates(doctorId, () => refresh({ silent: true }));
    const onFocus = () => refresh({ silent: true });
    window.addEventListener("focus", onFocus);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") refresh({ silent: true });
    }, 15000);
    return () => {
      unsubscribe();
      window.removeEventListener("focus", onFocus);
      window.clearInterval(interval);
    };
  }, [doctorId, refresh]);

  const patientById = useMemo(
    () => new Map(data.patients.map((patient) => [patient.id, patient])),
    [data.patients]
  );

  const appointmentById = useMemo(
    () => new Map((data.appointments || []).map((apt) => [apt.id, apt])),
    [data.appointments]
  );

  const rescheduleItems = useMemo(
    () => extractRescheduleItems({
      reschedules: data.reschedules,
      tasks: data.tasks,
      reminders: data.reminders,
      appointments: data.appointments,
      patients: data.patients,
    }),
    [data]
  );

  const pendingReschedules = rescheduleItems.pending;
  const rescheduleTaskIds = useMemo(
    () => new Set(pendingReschedules.filter((r) => r.source === "task").map((r) => r.taskId)),
    [pendingReschedules]
  );
  const openTasks = useMemo(
    () => data.tasks.filter((task) => isOpenTask(task) && !rescheduleTaskIds.has(task.id)),
    [data.tasks, rescheduleTaskIds]
  );
  const failedReminders = useMemo(
    () => data.reminders.filter((reminder) => reminder.delivery_status === "failed"),
    [data.reminders]
  );

  const allItems = useMemo(() => {
    const items = [
      ...openTasks.map((task) => ({
        id: `task-${task.id}`,
        kind: "tasks",
        type: "Task",
        patientId: task.patient_id,
        patientObj: patientById.get(task.patient_id),
        patient: patientById.get(task.patient_id)?.full_name || "Unknown patient",
        detail: task.summary,
        priority: task.priority || "normal",
        createdAt: task.created_at,
        task,
      })),
      ...failedReminders.map((reminder) => ({
        id: `rem-${reminder.id}`,
        kind: "failed",
        type: "Failed reminder",
        patientId: reminder.patient_id,
        patientObj: patientById.get(reminder.patient_id),
        patient: patientById.get(reminder.patient_id)?.full_name || "Unknown patient",
        detail: `${reminder.reminder_type} · ${reminder.retry_count ?? 0} retries`,
        priority: "urgent",
        createdAt: reminder.created_at || reminder.scheduled_at,
        reminder,
      })),
      ...pendingReschedules.map((request) => ({
        id: `res-${request.id}`,
        kind: "reschedules",
        type: "Reschedule",
        patientId: request.patient_id,
        patientObj: patientById.get(request.patient_id),
        patient: patientById.get(request.patient_id)?.full_name || "Unknown patient",
        detail: request.preferred_slot_text || displayDate(request.new_scheduled_at),
        priority: "urgent",
        createdAt: request.created_at,
        request,
      })),
    ];

    return items.sort((left, right) => {
      const priorityOrder = (item) => (item.priority === "urgent" ? 0 : item.priority === "high" ? 1 : 2);
      return priorityOrder(left) - priorityOrder(right) || new Date(left.createdAt || 0) - new Date(right.createdAt || 0);
    });
  }, [openTasks, failedReminders, pendingReschedules, patientById]);

  const urgentCount = useMemo(
    () => allItems.filter((item) => item.priority === "urgent").length,
    [allItems]
  );

  const visibleItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allItems
      .filter((item) => {
        if (filter === "all") return true;
        if (filter === "urgent") return item.priority === "urgent";
        return item.kind === filter;
      })
      .filter((item) => !q || `${item.type} ${item.patient} ${item.detail}`.toLowerCase().includes(q));
  }, [allItems, filter, query]);

  async function startTask(taskId) {
    setBusyId(taskId);
    try {
      await setTaskInProgress(taskId);
      toast.success("Task marked in progress");
      await refresh({ silent: true });
    } catch (err) {
      toast.error(err.message || "Unable to update the task.");
    } finally {
      setBusyId("");
    }
  }

  async function handleResolveConfirm(taskId, notes) {
    setResolvingBusy(true);
    try {
      await resolveTask(taskId, notes);
      toast.success("Task resolved");
      setResolvingTask(null);
      await refresh({ silent: true });
    } catch (err) {
      toast.error(err.message || "Unable to resolve the task.");
    } finally {
      setResolvingBusy(false);
    }
  }

  async function decide(requestOrId, approve, newTime = null, messageText = "") {
    const requestObj = typeof requestOrId === "object" ? requestOrId : reviewingReschedule;
    const requestId = typeof requestOrId === "object" ? requestOrId.id : requestOrId;
    const patient = requestObj ? patientById.get(requestObj.patient_id) : null;
    const appointment = requestObj?.appointment_id ? appointmentById.get(requestObj.appointment_id) : null;
    setBusyId(requestId);
    setRescheduleBusy(true);
    try {
      const outcome = await decideReschedule(requestObj || requestId, approve, newTime, {
        doctorId,
        patient,
        appointment,
        messageText,
      });
      if (approve) {
        toast.success(
          outcome?.telegramConnected
            ? "Reschedule confirmed — Telegram message queued"
            : "Reschedule confirmed and response saved"
        );
      } else {
        toast.success(
          outcome?.telegramConnected
            ? "Reschedule declined — Telegram message queued"
            : "Reschedule declined and response saved"
        );
      }
      setReviewingReschedule(null);
      await refresh({ silent: true });
    } catch (err) {
      toast.error(err.message || "Unable to decide the reschedule request.");
    } finally {
      setBusyId("");
      setRescheduleBusy(false);
    }
  }

  return (
    <ClinicShell
      section="Workspace"
      title="Follow-ups"
      activeNav="followups"
      unresolvedCount={allItems.length}
      pendingReschedulesCount={pendingReschedules.length}
    >
      <div className="page-heading">
        <div>
          <p className="eyebrow">THE RECOVERY QUEUE</p>
          <h1>Follow-ups</h1>
          <p className="page-subtitle">Urgent and oldest unresolved items are prioritized at the top.</p>
        </div>
        <div className="page-heading-actions">
          <Link className="btn btn-primary btn-sm" to="/new-followup">
            <Plus size={15} />
            <span>New follow-up</span>
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="content-card">
          <div className="empty-state">
            <span className="dp-auth-spinner" aria-hidden="true" />
            <strong>Loading unresolved items…</strong>
          </div>
        </div>
      ) : error ? (
        <div className="content-card">
          <div className="empty-state" role="alert">
            <span className="empty-state-icon"><AlertTriangle size={20} /></span>
            <strong>Unable to load follow-ups</strong>
            <p>{error}</p>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => refresh()}>
              <RefreshCw size={14} /> Try again
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="followups-summary">
            <article className="followup-stat">
              <span className="followup-stat-label">Total unresolved</span>
              <strong>{allItems.length}</strong>
              <small>Active queue items</small>
            </article>
            <article className="followup-stat">
              <span className="followup-stat-label">Urgent priority</span>
              <strong>{urgentCount}</strong>
              <small>Needs immediate action</small>
            </article>
            <article className="followup-stat">
              <span className="followup-stat-label">Open tasks</span>
              <strong>{openTasks.length}</strong>
              <small>Staff calls & follow-ups</small>
            </article>
            <article className="followup-stat">
              <span className="followup-stat-label">Pending reschedules</span>
              <strong>{pendingReschedules.length}</strong>
              <small>Awaiting doctor decision</small>
            </article>
          </div>

          <div className="toolbar-card">
            <label className="search-box">
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search patient, task, or reason"
                aria-label="Search follow-ups"
              />
            </label>
            <div className="filter-group">
              {[
                ["all", "All", allItems.length],
                ["urgent", "Urgent", urgentCount],
                ["tasks", "Tasks", openTasks.length],
                ["reschedules", "Reschedules", pendingReschedules.length],
                ["failed", "Failed", failedReminders.length],
              ].map(([key, label, count]) => (
                <button
                  key={key}
                  type="button"
                  className={`filter-chip${filter === key ? " is-selected" : ""}`}
                  onClick={() => setFilter(key)}
                >
                  {label} <span>{count}</span>
                </button>
              ))}
            </div>
          </div>

          <section className="content-card table-card">
            {visibleItems.length === 0 ? (
              <div className="empty-state">
                <span className="empty-state-icon"><CheckCircle2 size={20} /></span>
                <strong>No unresolved items</strong>
                <p>{query ? "Try adjusting your search or filter." : "The clinic queue is completely clear."}</p>
              </div>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>PATIENT</th>
                      <th>TYPE</th>
                      <th>DETAIL</th>
                      <th>PRIORITY</th>
                      <th style={{ textAlign: "right" }}>ACTION</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleItems.map((item) => (
                      <tr key={item.id}>
                        <td>
                          {item.patientObj ? (
                            <Link className="table-patient" to={`/patient/${item.patientObj.id}`}>
                              <span className="patient-avatar">{initials(item.patient)}</span>
                              <span>
                                <strong>{item.patient}</strong>
                                <small>{item.patientObj.phone_number || "No phone"}</small>
                              </span>
                            </Link>
                          ) : (
                            <span>{item.patient}</span>
                          )}
                        </td>
                        <td>
                          <span className="badge badge-neutral">{item.type}</span>
                        </td>
                        <td>{item.detail}</td>
                        <td>
                          <span className={`badge badge-dot ${priorityBadgeClass(item.priority)}`} style={{ textTransform: "capitalize" }}>
                            {item.priority}
                          </span>
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <div className="table-actions">
                            {item.task && (item.task.status === "open" || item.task.status === "pending") && (
                              <button
                                type="button"
                                className="btn btn-secondary btn-xs"
                                disabled={busyId === item.task.id}
                                onClick={() => startTask(item.task.id)}
                              >
                                Start
                              </button>
                            )}
                            {item.task && (
                              <button
                                type="button"
                                className="btn btn-primary btn-xs"
                                onClick={() => setResolvingTask(item.task)}
                              >
                                Resolve
                              </button>
                            )}
                            {item.request && role === "doctor" && (
                              <>
                                <button
                                  type="button"
                                  className="btn btn-primary btn-xs"
                                  disabled={busyId === item.request.id}
                                  onClick={() => {
                                    setRescheduleModalMode("request");
                                    setReviewingReschedule(item.request);
                                  }}
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-danger btn-xs"
                                  disabled={busyId === item.request.id}
                                  onClick={() => {
                                    setRescheduleModalMode("decline");
                                    setReviewingReschedule(item.request);
                                  }}
                                >
                                  Decline
                                </button>
                              </>
                            )}
                            {item.reminder && item.patientObj && (
                              <Link className="btn btn-secondary btn-xs" to={`/patient/${item.patientObj.id}`}>
                                View patient
                              </Link>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      <ResolveTaskModal
        task={resolvingTask}
        patientName={resolvingTask ? patientById.get(resolvingTask.patient_id)?.full_name : ""}
        onClose={() => setResolvingTask(null)}
        onConfirm={handleResolveConfirm}
        submitting={resolvingBusy}
      />

      <RescheduleModal
        mode={rescheduleModalMode}
        request={reviewingReschedule}
        appointment={reviewingReschedule ? appointmentById.get(reviewingReschedule.appointment_id) : null}
        patient={reviewingReschedule ? patientById.get(reviewingReschedule.patient_id) : null}
        patientName={reviewingReschedule ? patientById.get(reviewingReschedule.patient_id)?.full_name : ""}
        onClose={() => setReviewingReschedule(null)}
        onApproveRequest={(requestObj, iso, msg) => decide(requestObj, true, iso, msg)}
        onRejectRequest={(requestObj, msg) => decide(requestObj, false, null, msg)}
        submitting={rescheduleBusy}
      />
    </ClinicShell>
  );
}
