import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  BellRing,
  Calendar,
  CalendarClock,
  Check,
  ClipboardCheck,
  Clock,
  ExternalLink,
  FileText,
  Pencil,
  Phone,
  Pill,
  Plus,
  ScanLine,
  Send,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import ClinicShell from "../../components/ClinicShell.jsx";
import RescheduleModal from "../../components/RescheduleModal.jsx";
import TelegramJoinModal from "../../components/TelegramJoinModal.jsx";
import { useAuth } from "../../context/AuthContext";
import {
  createAppointment,
  createFollowUp,
  createScan,
  decideReschedule,
  extractRescheduleItems,
  getClinicDoctorId,
  getReportSignedUrl,
  loadPatientRecord,
  rescheduleAppointment,
  subscribePatientUpdates,
  updateAppointmentStatus,
  updateFollowUp,
  updateFollowUpStatus,
} from "../../services/clinicService";
import { getTelegramStatusInfo } from "../../services/telegramService";

function initials(name = "") {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "PT";
}

function displayDate(value, withTime = false) {
  if (!value) return "Not recorded";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Not recorded";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(d);
}

function todayIsoDate() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function consentLabel(status) {
  if (status === "granted") return "Consent granted";
  if (status === "opted_out") return "Opted out";
  return "Consent pending";
}

function consentBadgeClass(status) {
  if (status === "granted") return "badge-emerald";
  if (status === "opted_out") return "badge-rose";
  return "badge-amber";
}

function statusBadge(status = "") {
  const normalized = status.toLowerCase();
  if (["completed", "confirmed", "resolved", "granted", "active", "delivered", "read"].includes(normalized)) {
    return "badge-emerald";
  }
  if (["sent"].includes(normalized)) return "badge-purple";
  if (["cancelled", "missed", "failed", "opted_out", "declined"].includes(normalized)) return "badge-rose";
  if (["scheduled", "pending", "in_progress", "waiting"].includes(normalized)) return "badge-amber";
  return "badge-neutral";
}

export default function TaskDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { profile, role } = useAuth();
  const doctorId = getClinicDoctorId(profile, role);
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showTelegramModal, setShowTelegramModal] = useState(false);

  // Appointment scheduling & rescheduling state
  const [showAddAppointment, setShowAddAppointment] = useState(false);
  const [newAppointmentTime, setNewAppointmentTime] = useState("");
  const [newAppointmentNotes, setNewAppointmentNotes] = useState("");
  const [addAppointmentBusy, setAddAppointmentBusy] = useState(false);
  const [appointmentBusyId, setAppointmentBusyId] = useState("");
  const [reviewingReschedule, setReviewingReschedule] = useState(null);
  const [rescheduleModalMode, setRescheduleModalMode] = useState("request");
  const [rescheduleAppointmentTarget, setRescheduleAppointmentTarget] = useState(null);
  const [rescheduleBusy, setRescheduleBusy] = useState(false);

  // Add follow-up state
  const [showAddFollowUp, setShowAddFollowUp] = useState(false);
  const [newDueDate, setNewDueDate] = useState(todayIsoDate);
  const [newReason, setNewReason] = useState("");
  const [addFollowUpBusy, setAddFollowUpBusy] = useState(false);

  // Edit follow-up state
  const [editingId, setEditingId] = useState("");
  const [editDueDate, setEditDueDate] = useState("");
  const [editReason, setEditReason] = useState("");
  const [followUpBusyId, setFollowUpBusyId] = useState("");

  // Scan state
  const [scanName, setScanName] = useState("");
  const [scanReason, setScanReason] = useState("");
  const [scanTime, setScanTime] = useState("");
  const [scanExplanation, setScanExplanation] = useState("");
  const [scanBusy, setScanBusy] = useState(false);

  const fetchRecord = useCallback(async ({ silent = false } = {}) => {
    if (!doctorId || !id) return;
    if (!silent) setLoading(true);
    setError("");
    try {
      setRecord(await loadPatientRecord(id, doctorId));
    } catch (err) {
      if (!silent) setError(err.message || "Unable to load patient record.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [doctorId, id]);

  useEffect(() => {
    fetchRecord();
  }, [fetchRecord]);

  useEffect(() => {
    if (!doctorId || !id) return undefined;
    const unsubscribe = subscribePatientUpdates(id, () => fetchRecord({ silent: true }));
    const onFocus = () => fetchRecord({ silent: true });
    window.addEventListener("focus", onFocus);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") fetchRecord({ silent: true });
    }, 15000);
    return () => {
      unsubscribe();
      window.removeEventListener("focus", onFocus);
      window.clearInterval(interval);
    };
  }, [doctorId, id, fetchRecord]);

  const reminderByFollowUpId = useMemo(() => {
    const map = new Map();
    for (const reminder of record?.reminders || []) {
      if (reminder.follow_up_id && !map.has(reminder.follow_up_id)) {
        map.set(reminder.follow_up_id, reminder);
      }
    }
    return map;
  }, [record?.reminders]);

  const appointmentById = useMemo(
    () => new Map((record?.appointments || []).map((apt) => [apt.id, apt])),
    [record?.appointments]
  );

  const rescheduleItems = useMemo(
    () => extractRescheduleItems({
      reschedules: record?.rescheduleRequests || [],
      tasks: record?.tasks || [],
      reminders: record?.reminders || [],
      appointments: record?.appointments || [],
      patients: record?.patient ? [record.patient] : [],
    }),
    [record]
  );
  const pendingReschedules = rescheduleItems.pending;
  const rescheduleHistory = rescheduleItems.history;

  async function handleAddFollowUp(event) {
    event.preventDefault();
    if (!newDueDate || !newReason.trim()) {
      toast.error("Enter a due date and reason for the follow-up.");
      return;
    }
    setAddFollowUpBusy(true);
    try {
      await createFollowUp({
        doctorId,
        patientId: id,
        dueDate: newDueDate,
        reason: newReason.trim(),
      });
      toast.success("Follow-up added");
      setNewReason("");
      setNewDueDate(todayIsoDate());
      setShowAddFollowUp(false);
      await fetchRecord({ silent: true });
    } catch (err) {
      toast.error(err.message || "Unable to add follow-up.");
    } finally {
      setAddFollowUpBusy(false);
    }
  }

  function startEditFollowUp(item) {
    setEditingId(item.id);
    setEditDueDate(item.due_date ? String(item.due_date).slice(0, 10) : todayIsoDate());
    setEditReason(item.reason || "");
  }

  async function handleSaveFollowUp(event, followUpId) {
    event.preventDefault();
    if (!editDueDate || !editReason.trim()) {
      toast.error("Due date and reason are required.");
      return;
    }
    setFollowUpBusyId(followUpId);
    try {
      await updateFollowUp(followUpId, {
        dueDate: editDueDate,
        reason: editReason.trim(),
      });
      toast.success("Follow-up updated");
      setEditingId("");
      await fetchRecord({ silent: true });
    } catch (err) {
      toast.error(err.message || "Unable to update follow-up.");
    } finally {
      setFollowUpBusyId("");
    }
  }

  async function handleFollowUpStatus(followUpId, status) {
    setFollowUpBusyId(followUpId);
    try {
      await updateFollowUpStatus(followUpId, status);
      toast.success(status === "completed" ? "Follow-up marked completed" : "Follow-up cancelled");
      if (editingId === followUpId) setEditingId("");
      await fetchRecord({ silent: true });
    } catch (err) {
      toast.error(err.message || "Unable to update follow-up status.");
    } finally {
      setFollowUpBusyId("");
    }
  }

  async function openReport(report) {
    try {
      window.open(await getReportSignedUrl(report.storage_path), "_blank", "noopener,noreferrer");
    } catch (err) {
      toast.error(err.message || "Unable to open report.");
    }
  }

  async function handleAddAppointment(event) {
    event.preventDefault();
    if (!newAppointmentTime) {
      toast.error("Select a date and time for the appointment.");
      return;
    }
    setAddAppointmentBusy(true);
    try {
      await createAppointment({
        doctorId,
        doctorName: profile?.full_name || "Doctor",
        patientId: id,
        scheduledAt: new Date(newAppointmentTime).toISOString(),
        notes: newAppointmentNotes.trim(),
      });
      toast.success("Appointment scheduled");
      setNewAppointmentTime("");
      setNewAppointmentNotes("");
      setShowAddAppointment(false);
      await fetchRecord({ silent: true });
    } catch (err) {
      toast.error(err.message || "Unable to schedule appointment.");
    } finally {
      setAddAppointmentBusy(false);
    }
  }

  async function handleDecideReschedule(requestOrId, approve, newTime = null, messageText = "") {
    const requestObj = typeof requestOrId === "object" ? requestOrId : reviewingReschedule;
    const appointment = requestObj?.appointment_id ? appointmentById.get(requestObj.appointment_id) : null;
    setRescheduleBusy(true);
    try {
      const outcome = await decideReschedule(requestObj || requestOrId, approve, newTime, {
        doctorId,
        patient: record?.patient || null,
        appointment,
        messageText,
      });
      if (approve) {
        toast.success(
          outcome?.telegramConnected
            ? "Reschedule confirmed. Telegram message queued."
            : "Reschedule confirmed and response saved"
        );
      } else {
        toast.success(
          outcome?.telegramConnected
            ? "Reschedule declined. Telegram message queued."
            : "Reschedule declined and response saved"
        );
      }
      setReviewingReschedule(null);
      await fetchRecord({ silent: true });
    } catch (err) {
      toast.error(err.message || "Unable to decide reschedule request.");
    } finally {
      setRescheduleBusy(false);
    }
  }

  async function handleSaveAppointmentReschedule(appointmentId, scheduledAt, notes, notifyOptions = {}) {
    setRescheduleBusy(true);
    try {
      await rescheduleAppointment({
        appointmentId,
        scheduledAt,
        notes,
        notifyPatient: Boolean(notifyOptions.notifyPatient),
        doctorId,
        patientId: id,
        messageText: notifyOptions.messageText || "",
      });
      toast.success(
        notifyOptions.notifyPatient
          ? "Appointment rescheduled & Telegram notice queued"
          : "Appointment rescheduled"
      );
      setRescheduleAppointmentTarget(null);
      await fetchRecord({ silent: true });
    } catch (err) {
      toast.error(err.message || "Unable to reschedule appointment.");
    } finally {
      setRescheduleBusy(false);
    }
  }

  async function handleCancelAppointment(appointmentId) {
    setAppointmentBusyId(appointmentId);
    try {
      await updateAppointmentStatus(appointmentId, "cancelled");
      toast.success("Appointment cancelled");
      await fetchRecord({ silent: true });
    } catch (err) {
      toast.error(err.message || "Unable to cancel appointment.");
    } finally {
      setAppointmentBusyId("");
    }
  }

  async function handleScan(event) {
    event.preventDefault();
    if (!scanName.trim() || !scanReason.trim() || !scanExplanation.trim()) {
      toast.error("Enter scan name, reason, and approved explanation.");
      return;
    }
    setScanBusy(true);
    try {
      await createScan({
        doctorId,
        patientId: id,
        scanName: scanName.trim(),
        reason: scanReason.trim(),
        scheduledAt: scanTime ? new Date(scanTime).toISOString() : null,
        approvedExplanation: scanExplanation.trim(),
      });
      toast.success("Scan scheduled");
      setScanName("");
      setScanReason("");
      setScanTime("");
      setScanExplanation("");
      await fetchRecord({ silent: true });
    } catch (err) {
      toast.error(err.message || "Unable to add scan.");
    } finally {
      setScanBusy(false);
    }
  }

  const patientName = record?.patient?.full_name || "Patient record";
  const consentStatus = record?.patient?.consent_status || "pending";
  const hasConsent = consentStatus === "granted";
  const tgStatus = getTelegramStatusInfo(record?.patient);

  return (
    <ClinicShell
      section="Patients"
      title={patientName}
      activeNav="patients"
      actions={
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate("/patients")}>
          <ArrowLeft size={15} />
          <span>Back to patients</span>
        </button>
      }
    >
      {loading ? (
        <div className="content-card">
          <div className="empty-state">
            <span className="dp-auth-spinner" aria-hidden="true" />
            <strong>Loading patient record…</strong>
          </div>
        </div>
      ) : error ? (
        <div className="content-card">
          <div className="empty-state" role="alert">
            <span className="empty-state-icon"><AlertTriangle size={20} /></span>
            <strong>Unable to load patient record</strong>
            <p>{error}</p>
            <Link className="btn btn-secondary btn-sm" to="/patients">Return to directory</Link>
          </div>
        </div>
      ) : record && (
        <>
          <section className="td-hero-card">
            <div className="td-hero-person">
              <span className="td-hero-avatar">{initials(record.patient.full_name)}</span>
              <div className="td-hero-meta">
                <div className="td-hero-title">
                  <h1>{record.patient.full_name}</h1>
                  <span className={`badge badge-dot ${tgStatus.badgeClass}`}>
                    Telegram: {tgStatus.label}
                  </span>
                  <span className={`badge badge-dot ${consentBadgeClass(consentStatus)}`}>
                    {consentLabel(consentStatus)}
                  </span>
                </div>
                <div className="td-hero-sub">
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <Phone size={14} aria-hidden="true" />
                    {record.patient.phone_number || "No phone recorded"}
                  </span>
                  <span>·</span>
                  <span>Added {displayDate(record.patient.created_at)}</span>
                </div>
              </div>
            </div>
            <div className="page-heading-actions">
              <button
                type="button"
                className="btn btn-tint btn-sm"
                onClick={() => setShowTelegramModal(true)}
              >
                <Send size={15} />
                <span>Telegram link</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowAddFollowUp((open) => !open)}
              >
                <Plus size={15} />
                <span>Add follow-up</span>
              </button>
              <Link className="btn btn-primary btn-sm" to="/dashboard?view=medication">
                Add medication
              </Link>
            </div>
          </section>

          {!hasConsent && (
            <div
              className={`consent-warning-banner${consentStatus === "opted_out" ? " is-opted-out" : ""}`}
              role="alert"
            >
              <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
              <div>
                <strong>
                  {consentStatus === "opted_out"
                    ? "Patient opted out of Telegram reminders"
                    : "Telegram reminder consent is not granted"}
                </strong>
                <p>
                  {consentStatus === "opted_out"
                    ? "Consent status is opted_out. You can still add and track follow-ups here, but no automated Telegram reminder will be created."
                    : `Consent status is "${consentStatus}". No Telegram reminder will be created for follow-ups until consent_status is granted.`}
                </p>
              </div>
            </div>
          )}

          <div className="td-grid">
            <div className="td-left">
              <section className="td-section">
                <div className="td-section-head">
                  <h2 className="td-section-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <ClipboardCheck size={17} style={{ color: "var(--purple)" }} aria-hidden="true" />
                    <span>Follow-ups</span>
                    <span className="badge badge-purple">{record.followUps.length}</span>
                  </h2>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span className="live-pill" title="Subscribed to Supabase Realtime updates">Live</span>
                    <button
                      type="button"
                      className="btn btn-primary btn-xs"
                      onClick={() => setShowAddFollowUp((open) => !open)}
                    >
                      <Plus size={13} />
                      <span>{showAddFollowUp ? "Close" : "Add follow-up"}</span>
                    </button>
                  </div>
                </div>

                {showAddFollowUp && (
                  <form className="fu-inline-form" onSubmit={handleAddFollowUp}>
                    <div className="nfu-row">
                      <div className="nfu-field">
                        <label htmlFor="patient-fu-date">Due date</label>
                        <input
                          id="patient-fu-date"
                          type="date"
                          value={newDueDate}
                          onChange={(event) => setNewDueDate(event.target.value)}
                          required
                        />
                      </div>
                      <div className="nfu-field">
                        <label htmlFor="patient-fu-reason">Reason</label>
                        <input
                          id="patient-fu-reason"
                          type="text"
                          maxLength={100}
                          placeholder="e.g. Post-op review or blood pressure check"
                          value={newReason}
                          onChange={(event) => setNewReason(event.target.value)}
                          required
                        />
                      </div>
                    </div>
                    <div className="nfu-actions">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setShowAddFollowUp(false)}
                        disabled={addFollowUpBusy}
                      >
                        Cancel
                      </button>
                      <button type="submit" className="btn btn-primary btn-sm" disabled={addFollowUpBusy}>
                        {addFollowUpBusy ? "Saving…" : "Save follow-up"}
                      </button>
                    </div>
                  </form>
                )}

                {record.followUps.length ? (
                  <div className="td-record-list">
                    {record.followUps.map((item) => {
                      const reminder = reminderByFollowUpId.get(item.id);
                      const isEditing = editingId === item.id;
                      const isBusy = followUpBusyId === item.id;
                      const isClosed = item.status === "completed" || item.status === "cancelled";

                      return (
                        <div className="fu-card" key={item.id}>
                          {isEditing ? (
                            <form onSubmit={(event) => handleSaveFollowUp(event, item.id)}>
                              <div className="nfu-row">
                                <div className="nfu-field">
                                  <label htmlFor={`edit-date-${item.id}`}>Due date</label>
                                  <input
                                    id={`edit-date-${item.id}`}
                                    type="date"
                                    value={editDueDate}
                                    onChange={(event) => setEditDueDate(event.target.value)}
                                    required
                                  />
                                </div>
                                <div className="nfu-field">
                                  <label htmlFor={`edit-reason-${item.id}`}>Reason</label>
                                  <input
                                    id={`edit-reason-${item.id}`}
                                    type="text"
                                    maxLength={100}
                                    value={editReason}
                                    onChange={(event) => setEditReason(event.target.value)}
                                    required
                                  />
                                </div>
                              </div>
                              <div className="nfu-actions">
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-xs"
                                  onClick={() => setEditingId("")}
                                  disabled={isBusy}
                                >
                                  Cancel
                                </button>
                                <button type="submit" className="btn btn-primary btn-xs" disabled={isBusy}>
                                  {isBusy ? "Saving…" : "Save changes"}
                                </button>
                              </div>
                            </form>
                          ) : (
                            <div className="fu-card-top">
                              <div>
                                <span className="fu-card-title">{item.reason}</span>
                                <span className="fu-card-meta">Due {displayDate(item.due_date)}</span>
                              </div>
                              <div className="fu-card-actions">
                                <span className={`badge badge-dot ${statusBadge(item.status)}`}>
                                  {item.status}
                                </span>
                                {!isClosed && (
                                  <>
                                    <button
                                      type="button"
                                      className="btn btn-secondary btn-xs"
                                      disabled={isBusy}
                                      onClick={() => startEditFollowUp(item)}
                                    >
                                      <Pencil size={12} />
                                      <span>Edit</span>
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-success btn-xs"
                                      disabled={isBusy}
                                      onClick={() => handleFollowUpStatus(item.id, "completed")}
                                    >
                                      <Check size={12} />
                                      <span>Complete</span>
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-danger btn-xs"
                                      disabled={isBusy}
                                      onClick={() => handleFollowUpStatus(item.id, "cancelled")}
                                    >
                                      <X size={12} />
                                      <span>Cancel</span>
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          )}

                          <div className="fu-reminder-strip">
                            {reminder ? (
                              <>
                                <div className="fu-reminder-meta">
                                  <span>
                                    <Clock size={13} aria-hidden="true" />
                                    Scheduled: <strong>{displayDate(reminder.scheduled_at, true)}</strong>
                                  </span>
                                  {reminder.sent_at && (
                                    <span>
                                      <BellRing size={13} aria-hidden="true" />
                                      Sent: <strong>{displayDate(reminder.sent_at, true)}</strong>
                                    </span>
                                  )}
                                </div>
                                <div className="fu-reminder-badges">
                                  <span className={`badge badge-dot ${statusBadge(reminder.delivery_status || "pending")}`}>
                                    Delivery: {reminder.delivery_status || "pending"}
                                  </span>
                                  <span className={`badge ${statusBadge(reminder.reply_status || "none")}`}>
                                    Reply: {reminder.reply_status || "none"}
                                  </span>
                                </div>
                              </>
                            ) : (
                              <span className="cell-muted" style={{ fontSize: 12 }}>
                                {!hasConsent
                                  ? "No reminder created (patient consent is not granted)."
                                  : item.status === "cancelled"
                                    ? "No active reminder (follow-up cancelled)."
                                    : "No reminder record yet (waiting for database trigger)."}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="cell-muted" style={{ margin: 0 }}>
                    No follow-ups recorded yet. Click Add follow-up above to schedule one.
                  </p>
                )}
              </section>

              {(pendingReschedules.length > 0 || rescheduleHistory.length > 0) && (
                <section className="td-section">
                  <div className="td-section-head">
                    <h2 className="td-section-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <CalendarClock size={17} style={{ color: "var(--amber)" }} aria-hidden="true" />
                      <span>Reschedule requests</span>
                    </h2>
                    <span className={`badge ${pendingReschedules.length > 0 ? "badge-amber" : "badge-neutral"}`}>
                      {pendingReschedules.length} pending
                    </span>
                  </div>
                  <div className="td-record-list">
                    {pendingReschedules.map((request) => {
                      const currentApt = appointmentById.get(request.appointment_id);
                      return (
                        <div className="fu-card" key={request.id}>
                          <div className="fu-card-top">
                            <div>
                              <span className="fu-card-title">
                                Requested: {request.preferred_slot_text
                                  || (request.new_scheduled_at ? displayDate(request.new_scheduled_at, true) : "New appointment slot")}
                              </span>
                              <span className="fu-card-meta">
                                {currentApt
                                  ? `Current visit: ${displayDate(currentApt.scheduled_at, true)}`
                                  : "Requested via Telegram"}
                              </span>
                            </div>
                            <div className="fu-card-actions">
                              {role === "doctor" ? (
                                <>
                                  <button
                                    type="button"
                                    className="btn btn-primary btn-xs"
                                    disabled={rescheduleBusy}
                                    onClick={() => {
                                      setRescheduleModalMode("request");
                                      setReviewingReschedule(request);
                                    }}
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-danger btn-xs"
                                    disabled={rescheduleBusy}
                                    onClick={() => {
                                      setRescheduleModalMode("decline");
                                      setReviewingReschedule(request);
                                    }}
                                  >
                                    Decline
                                  </button>
                                </>
                              ) : (
                                <span className="cell-muted">Doctor approval needed</span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    {rescheduleHistory.slice(0, 3).map((request) => (
                      <div className="td-record-item" key={`hist-${request.id}`}>
                        <div>
                          <strong>
                            {request.preferred_slot_text
                              || (request.new_scheduled_at ? displayDate(request.new_scheduled_at, true) : "Reschedule request")}
                          </strong>
                          <small>
                            {request.decided_at ? `Decided ${displayDate(request.decided_at, true)}` : `Created ${displayDate(request.created_at, true)}`}
                          </small>
                        </div>
                        <span className={`badge badge-dot ${request.normalizedStatus === "confirmed" ? "badge-emerald" : "badge-rose"}`}>
                          {request.normalizedStatus === "confirmed" ? "Confirmed" : "Declined"}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <section className="td-section">
                <div className="td-section-head">
                  <h2 className="td-section-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <Calendar size={17} style={{ color: "var(--purple)" }} aria-hidden="true" />
                    <span>Appointments</span>
                    <span className="badge badge-purple">{record.appointments.length}</span>
                  </h2>
                  {role === "doctor" && (
                    <button
                      type="button"
                      className="btn btn-primary btn-xs"
                      onClick={() => setShowAddAppointment((open) => !open)}
                    >
                      <Plus size={13} />
                      <span>{showAddAppointment ? "Close" : "Schedule visit"}</span>
                    </button>
                  )}
                </div>

                {showAddAppointment && role === "doctor" && (
                  <form className="fu-inline-form" onSubmit={handleAddAppointment}>
                    <div className="nfu-row">
                      <div className="nfu-field">
                        <label htmlFor="patient-apt-time">Date & time</label>
                        <input
                          id="patient-apt-time"
                          type="datetime-local"
                          value={newAppointmentTime}
                          onChange={(event) => setNewAppointmentTime(event.target.value)}
                          required
                        />
                      </div>
                      <div className="nfu-field">
                        <label htmlFor="patient-apt-notes">Notes <span className="np-optional">(optional)</span></label>
                        <input
                          id="patient-apt-notes"
                          type="text"
                          maxLength={120}
                          placeholder="Reason for visit"
                          value={newAppointmentNotes}
                          onChange={(event) => setNewAppointmentNotes(event.target.value)}
                        />
                      </div>
                    </div>
                    <div className="nfu-actions">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setShowAddAppointment(false)}
                        disabled={addAppointmentBusy}
                      >
                        Cancel
                      </button>
                      <button type="submit" className="btn btn-primary btn-sm" disabled={addAppointmentBusy}>
                        {addAppointmentBusy ? "Scheduling…" : "Save appointment"}
                      </button>
                    </div>
                  </form>
                )}

                {record.appointments.length ? (
                  <div className="td-record-list">
                    {record.appointments.map((item) => {
                      const canManage = role === "doctor" && item.status !== "cancelled" && item.status !== "completed";
                      return (
                        <div className="td-record-item" key={item.id}>
                          <div>
                            <strong>{displayDate(item.scheduled_at, true)}</strong>
                            <small>{item.notes || `With ${item.doctor_name}`}</small>
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
                            <span className={`badge badge-dot ${statusBadge(item.status)}`}>{item.status}</span>
                            {canManage && (
                              <>
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-xs"
                                  disabled={appointmentBusyId === item.id}
                                  onClick={() => setRescheduleAppointmentTarget(item)}
                                >
                                  Reschedule
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-danger btn-xs"
                                  disabled={appointmentBusyId === item.id}
                                  onClick={() => handleCancelAppointment(item.id)}
                                >
                                  Cancel
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="cell-muted" style={{ margin: 0 }}>No appointments recorded yet.</p>
                )}
              </section>

              <section className="td-section">
                <div className="td-section-head">
                  <h2 className="td-section-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <Pill size={17} style={{ color: "var(--purple)" }} aria-hidden="true" />
                    <span>Medication schedules</span>
                  </h2>
                  <span className="badge badge-purple">{record.medicationSchedules.length}</span>
                </div>
                {record.medicationSchedules.length ? (
                  <div className="td-record-list">
                    {record.medicationSchedules.map((item) => {
                      const slots = [
                        item.breakfast && "Breakfast",
                        item.lunch && "Lunch",
                        item.dinner && "Dinner",
                      ].filter(Boolean);
                      return (
                        <div className="td-record-item" key={item.id}>
                          <div>
                            <strong>{item.medicine_name} · {item.dose}</strong>
                            <small>
                              {slots.length ? slots.join(", ") : "No meal slot"} · Started {displayDate(item.start_date)}
                            </small>
                          </div>
                          <span className={`badge badge-dot ${item.active ? "badge-emerald" : "badge-neutral"}`}>
                            {item.active ? "Active" : "Inactive"}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="cell-muted" style={{ margin: 0 }}>No medication schedules recorded.</p>
                )}
              </section>

              <section className="td-section">
                <div className="td-section-head">
                  <h2 className="td-section-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <ScanLine size={17} style={{ color: "var(--purple)" }} aria-hidden="true" />
                    <span>Scans & imaging</span>
                  </h2>
                  <span className="badge badge-purple">{record.scans.length}</span>
                </div>
                {record.scans.length ? (
                  <div className="td-record-list">
                    {record.scans.map((item) => (
                      <div className="td-record-item" key={item.id}>
                        <div>
                          <strong>{item.scan_name}</strong>
                          <small>{item.reason}{item.scheduled_at ? ` · ${displayDate(item.scheduled_at, true)}` : ""}</small>
                        </div>
                        <span className={`badge badge-dot ${statusBadge(item.status)}`}>{item.status}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="cell-muted" style={{ margin: 0 }}>No scans scheduled.</p>
                )}
              </section>

              <section className="td-section">
                <div className="td-section-head">
                  <h2 className="td-section-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <FileText size={17} style={{ color: "var(--purple)" }} aria-hidden="true" />
                    <span>Reports</span>
                    <span className="badge badge-purple">{record.reports.length}</span>
                  </h2>
                  {role === "doctor" && (
                    <Link
                      className="btn btn-tint btn-xs"
                      to={`/dashboard?view=reports&patientId=${encodeURIComponent(id)}`}
                    >
                      <Plus size={13} />
                      <span>Create report</span>
                    </Link>
                  )}
                </div>
                {record.reports.length ? (
                  <div className="td-record-list">
                    {record.reports.map((report) => (
                      <div className="td-record-item" key={report.id}>
                        <div>
                          <strong>{report.title}</strong>
                          <small>Dated {displayDate(report.report_date)}</small>
                        </div>
                        <button type="button" className="btn btn-secondary btn-xs" onClick={() => openReport(report)}>
                          <span>Open</span>
                          <ExternalLink size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="cell-muted" style={{ margin: 0 }}>No reports uploaded for this patient.</p>
                )}
              </section>
            </div>

            <aside className="td-right">
              <section className="td-section">
                <h2 className="td-section-title" style={{ marginBottom: 10 }}>Patient summary</h2>
                <div className="td-detail-row">
                  <span>Full name</span>
                  <strong>{record.patient.full_name}</strong>
                </div>
                <div className="td-detail-row">
                  <span>Phone number</span>
                  <strong>{record.patient.phone_number || "Not set"}</strong>
                </div>
                <div className="td-detail-row">
                  <span>Consent status</span>
                  <strong>{consentStatus}</strong>
                </div>
                <div className="td-detail-row">
                  <span>Missed-dose threshold</span>
                  <strong>{record.patient.med_miss_threshold ?? 3} doses</strong>
                </div>
                <div className="td-detail-row">
                  <span>Telegram status</span>
                  <span className={`badge badge-dot ${tgStatus.badgeClass}`}>{tgStatus.label}</span>
                </div>
                {record.patient.telegram_username && (
                  <div className="td-detail-row">
                    <span>Telegram user</span>
                    <strong>@{record.patient.telegram_username.replace(/^@/, "")}</strong>
                  </div>
                )}
                <button
                  type="button"
                  className="btn btn-tint full-width"
                  style={{ marginTop: 12 }}
                  onClick={() => setShowTelegramModal(true)}
                >
                  <Send size={15} />
                  <span>Telegram link</span>
                </button>
              </section>

              {role === "doctor" && (
                <section className="td-section">
                  <h2 className="td-section-title" style={{ marginBottom: 6 }}>Order a scan</h2>
                  <p className="card-description" style={{ marginBottom: 14 }}>
                    Include a patient-friendly approved explanation.
                  </p>
                  <form onSubmit={handleScan}>
                    <div className="nfu-field">
                      <label htmlFor="scan-name">Scan name</label>
                      <input
                        id="scan-name"
                        placeholder="e.g. Chest X-Ray"
                        value={scanName}
                        onChange={(event) => setScanName(event.target.value)}
                      />
                    </div>
                    <div className="nfu-field">
                      <label htmlFor="scan-reason">Clinical reason</label>
                      <input
                        id="scan-reason"
                        placeholder="e.g. Persistent cough evaluation"
                        value={scanReason}
                        onChange={(event) => setScanReason(event.target.value)}
                      />
                    </div>
                    <div className="nfu-field">
                      <label htmlFor="scan-time">Scheduled time <span className="np-optional">(optional)</span></label>
                      <input
                        id="scan-time"
                        type="datetime-local"
                        value={scanTime}
                        onChange={(event) => setScanTime(event.target.value)}
                      />
                    </div>
                    <div className="nfu-field">
                      <label htmlFor="scan-explanation">Approved patient explanation</label>
                      <textarea
                        id="scan-explanation"
                        rows={3}
                        placeholder="Plain-language preparation or purpose notes"
                        value={scanExplanation}
                        onChange={(event) => setScanExplanation(event.target.value)}
                      />
                    </div>
                    <button className="btn btn-primary full-width" type="submit" disabled={scanBusy}>
                      {scanBusy ? "Scheduling…" : "Add scan"}
                    </button>
                  </form>
                </section>
              )}
            </aside>
          </div>
        </>
      )}

      <TelegramJoinModal
        patient={showTelegramModal ? record?.patient : null}
        onClose={() => setShowTelegramModal(false)}
        onPatientUpdated={(updated) => {
          setRecord((prev) => (prev ? { ...prev, patient: { ...prev.patient, ...updated } } : prev));
        }}
      />

      <RescheduleModal
        mode={rescheduleModalMode}
        request={reviewingReschedule}
        appointment={reviewingReschedule ? appointmentById.get(reviewingReschedule.appointment_id) : null}
        patient={record?.patient || null}
        patientName={patientName}
        onClose={() => setReviewingReschedule(null)}
        onApproveRequest={(requestObj, iso, msg) => handleDecideReschedule(requestObj, true, iso, msg)}
        onRejectRequest={(requestObj, msg) => handleDecideReschedule(requestObj, false, null, msg)}
        submitting={rescheduleBusy}
      />

      <RescheduleModal
        mode="appointment"
        appointment={rescheduleAppointmentTarget}
        patient={record?.patient || null}
        patientName={patientName}
        onClose={() => setRescheduleAppointmentTarget(null)}
        onSaveAppointment={handleSaveAppointmentReschedule}
        submitting={rescheduleBusy}
      />
    </ClinicShell>
  );
}
