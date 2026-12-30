import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  FilePlus2,
  FileText,
  Pencil,
  Pill,
  QrCode,
  RefreshCw,
  Search,
  Upload,
  UserPlus,
  Users,
} from "lucide-react";
import toast from "react-hot-toast";
import ClinicShell from "../../components/ClinicShell.jsx";
import ReportEditor from "../../components/ReportEditor.jsx";
import RescheduleModal from "../../components/RescheduleModal.jsx";
import ResolveTaskModal from "../../components/ResolveTaskModal.jsx";
import TelegramJoinModal from "../../components/TelegramJoinModal.jsx";
import { useAuth } from "../../context/AuthContext";
import {
  createAppointment,
  createMedicationSchedule,
  decideReschedule,
  extractRescheduleItems,
  getClinicDoctorId,
  getReportSignedUrl,
  loadClinicData,
  rescheduleAppointment,
  resolveTask,
  setTaskInProgress,
  subscribeClinicUpdates,
  uploadReport,
} from "../../services/clinicService";
import { createPatient } from "../../services/patientService";
import { getTelegramStatusInfo } from "../../services/telegramService";

const VALID_VIEWS = new Set(["overview", "reschedules", "medication", "reports", "history"]);

function initials(name = "") {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "DP";
}

function displayDate(value, withTime = false) {
  if (!value) return "Not scheduled";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Not scheduled";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(d);
}

function isTaskOpen(task) {
  return task.status === "open" || task.status === "in_progress" || task.status === "pending";
}

function statusBadgeClass(status = "") {
  const normalized = status.toLowerCase();
  if (["delivered", "read", "confirmed", "taken", "resolved", "approved", "granted"].includes(normalized)) {
    return "badge-emerald";
  }
  if (["sent"].includes(normalized)) return "badge-purple";
  if (["failed", "rejected", "urgent", "missed", "opted_out", "declined"].includes(normalized)) return "badge-rose";
  if (["pending", "in_progress", "waiting", "scheduled"].includes(normalized)) return "badge-amber";
  return "badge-neutral";
}

export default function DoctorDashboard() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { profile, role } = useAuth();
  const doctorId = getClinicDoctorId(profile, role);

  const paramView = searchParams.get("view");
  const stateView = location.state?.view;
  const view = VALID_VIEWS.has(paramView) ? paramView : VALID_VIEWS.has(stateView) ? stateView : "overview";

  const [data, setData] = useState({
    patients: [],
    tasks: [],
    reminders: [],
    reschedules: [],
    appointments: [],
    followUps: [],
    reports: [],
    medicationSchedules: [],
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [queueTab, setQueueTab] = useState("all");
  const [historyFilter, setHistoryFilter] = useState("all");
  const [historyQuery, setHistoryQuery] = useState("");
  const [resolvingTask, setResolvingTask] = useState(null);
  const [resolvingBusy, setResolvingBusy] = useState(false);
  const [reviewingReschedule, setReviewingReschedule] = useState(null);
  const [rescheduleModalMode, setRescheduleModalMode] = useState("request");
  const [rescheduleAppointmentTarget, setRescheduleAppointmentTarget] = useState(null);
  const [rescheduleBusy, setRescheduleBusy] = useState(false);
  const [telegramPatientId, setTelegramPatientId] = useState(null);
  const [busyId, setBusyId] = useState("");
  const [reportMode, setReportMode] = useState("editor"); // "editor" | "upload"
  const [editingReport, setEditingReport] = useState(null);
  const reportFileInputRef = useRef(null);

  // Quick add patient form (workspace)
  const [quickPatientName, setQuickPatientName] = useState("");
  const [quickPatientPhone, setQuickPatientPhone] = useState("");
  const [quickPatientConsent, setQuickPatientConsent] = useState(false);
  const [quickPatientBusy, setQuickPatientBusy] = useState(false);

  // Appointment form
  const [appointmentPatientId, setAppointmentPatientId] = useState("");
  const [appointmentTime, setAppointmentTime] = useState("");
  const [appointmentNotes, setAppointmentNotes] = useState("");
  const [appointmentBusy, setAppointmentBusy] = useState(false);

  // Medication form
  const [medicinePatientId, setMedicinePatientId] = useState("");
  const [medicineName, setMedicineName] = useState("");
  const [medicineDose, setMedicineDose] = useState("");
  const [medicineStart, setMedicineStart] = useState(() => new Date().toISOString().slice(0, 10));
  const [medicineMeals, setMedicineMeals] = useState({ breakfast: true, lunch: false, dinner: false });
  const [medicineBusy, setMedicineBusy] = useState(false);

  // Report form
  const [reportFile, setReportFile] = useState(null);
  const [reportPatientId, setReportPatientId] = useState("");
  const [reportTitle, setReportTitle] = useState("");
  const [reportDate, setReportDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [reportBusy, setReportBusy] = useState(false);

  const refresh = useCallback(async ({ silent = false } = {}) => {
    if (!doctorId) {
      setLoading(false);
      return;
    }
    if (!silent) setLoading(true);
    else setRefreshing(true);
    setError("");
    try {
      setData(await loadClinicData(doctorId));
    } catch (err) {
      setError(err.message || "Unable to load clinic data.");
    } finally {
      setLoading(false);
      setRefreshing(false);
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
    () => new Map(data.appointments.map((apt) => [apt.id, apt])),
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
  const rescheduleHistory = rescheduleItems.history;

  const rescheduleTaskIds = useMemo(
    () => new Set(pendingReschedules.filter((r) => r.source === "task").map((r) => r.taskId)),
    [pendingReschedules]
  );
  const openTasks = useMemo(
    () => data.tasks.filter((task) => isTaskOpen(task) && !rescheduleTaskIds.has(task.id)),
    [data.tasks, rescheduleTaskIds]
  );
  const failedReminders = useMemo(
    () => data.reminders.filter((reminder) => reminder.delivery_status === "failed"),
    [data.reminders]
  );

  const upcomingAppointments = useMemo(() => {
    const now = Date.now() - 3600_000;
    return data.appointments
      .filter((apt) => apt.status !== "cancelled" && new Date(apt.scheduled_at).getTime() >= now)
      .slice(0, 5);
  }, [data.appointments]);

  const unresolvedCount = openTasks.length + failedReminders.length + pendingReschedules.length;

  const filteredReminders = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    return data.reminders
      .filter((r) => historyFilter === "all" || (r.delivery_status || "").toLowerCase() === historyFilter)
      .filter((r) => {
        if (!q) return true;
        const patientName = patientById.get(r.patient_id)?.full_name || "";
        return `${patientName} ${r.reminder_type} ${r.delivery_status} ${r.reply_status}`.toLowerCase().includes(q);
      });
  }, [data.reminders, historyFilter, historyQuery, patientById]);

  async function handleTaskInProgress(taskId) {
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

  async function handleReschedule(requestOrId, approve, newTime = null, messageText = "") {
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
      await refresh({ silent: true });
    } catch (err) {
      toast.error(err.message || "Unable to decide the reschedule request.");
    } finally {
      setBusyId("");
      setRescheduleBusy(false);
    }
  }

  async function handleSaveAppointmentReschedule(appointmentId, scheduledAt, notes, notifyOptions = {}) {
    setRescheduleBusy(true);
    try {
      const apt = appointmentById.get(appointmentId);
      await rescheduleAppointment({
        appointmentId,
        scheduledAt,
        notes,
        notifyPatient: Boolean(notifyOptions.notifyPatient),
        doctorId,
        patientId: apt?.patient_id || null,
        messageText: notifyOptions.messageText || "",
      });
      toast.success(
        notifyOptions.notifyPatient
          ? "Appointment rescheduled & Telegram notice queued"
          : "Appointment rescheduled"
      );
      setRescheduleAppointmentTarget(null);
      await refresh({ silent: true });
    } catch (err) {
      toast.error(err.message || "Unable to reschedule appointment.");
    } finally {
      setRescheduleBusy(false);
    }
  }

  async function handleQuickAddPatient(event) {
    event.preventDefault();
    const name = quickPatientName.trim();
    const digits = quickPatientPhone.replace(/\D/g, "");
    const valid = digits.length === 10 || (digits.length === 11 && digits.startsWith("0")) || /^91\d{10}$/.test(digits);
    if (!name) {
      toast.error("Enter the patient's full name.");
      return;
    }
    if (!valid) {
      toast.error("Enter a 10-digit Indian mobile number or 91 followed by 10 digits.");
      return;
    }
    const normalizedPhone = digits.length === 11 && digits.startsWith("0")
      ? `91${digits.slice(1)}`
      : digits.length === 10
        ? `91${digits}`
        : digits;

    setQuickPatientBusy(true);
    try {
      const created = await createPatient({
        doctorId,
        fullName: name,
        phoneNumber: normalizedPhone,
        consentStatus: quickPatientConsent ? "granted" : "pending",
      });
      toast.success("Patient added. Share Telegram QR to connect.");
      setQuickPatientName("");
      setQuickPatientPhone("");
      setQuickPatientConsent(false);
      setData((prev) => ({ ...prev, patients: [created, ...prev.patients] }));
      setTelegramPatientId(created.id);
    } catch (err) {
      toast.error(err.message || "Unable to add patient.");
    } finally {
      setQuickPatientBusy(false);
    }
  }

  async function handleAppointment(event) {
    event.preventDefault();
    if (!appointmentPatientId || !appointmentTime) {
      toast.error("Choose a patient and appointment date & time.");
      return;
    }
    setAppointmentBusy(true);
    try {
      await createAppointment({
        doctorId,
        doctorName: profile?.full_name || "Doctor",
        patientId: appointmentPatientId,
        scheduledAt: new Date(appointmentTime).toISOString(),
        notes: appointmentNotes.trim(),
      });
      toast.success("Appointment scheduled");
      setAppointmentPatientId("");
      setAppointmentTime("");
      setAppointmentNotes("");
      await refresh({ silent: true });
    } catch (err) {
      toast.error(err.message || "Unable to add the appointment.");
    } finally {
      setAppointmentBusy(false);
    }
  }

  async function handleMedication(event) {
    event.preventDefault();
    if (!medicinePatientId || !medicineName.trim() || !medicineDose.trim() || !medicineStart) {
      toast.error("Choose a patient and enter medicine, dose, and start date.");
      return;
    }
    if (!medicineMeals.breakfast && !medicineMeals.lunch && !medicineMeals.dinner) {
      toast.error("Select at least one meal slot.");
      return;
    }
    setMedicineBusy(true);
    try {
      await createMedicationSchedule({
        doctorId,
        patientId: medicinePatientId,
        medicineName: medicineName.trim(),
        dose: medicineDose.trim(),
        startDate: medicineStart,
        endDate: null,
        breakfast: medicineMeals.breakfast,
        lunch: medicineMeals.lunch,
        dinner: medicineMeals.dinner,
      });
      toast.success("Medication schedule added");
      setMedicinePatientId("");
      setMedicineName("");
      setMedicineDose("");
      await refresh({ silent: true });
    } catch (err) {
      toast.error(err.message || "Unable to add the medication schedule.");
    } finally {
      setMedicineBusy(false);
    }
  }

  async function handleReportUpload(event) {
    event.preventDefault();
    if (!reportFile || !reportPatientId || !reportTitle.trim() || !reportDate) {
      toast.error("Choose a patient, report date, title, and file.");
      return;
    }
    setReportBusy(true);
    try {
      await uploadReport({
        doctorId,
        patientId: reportPatientId,
        file: reportFile,
        title: reportTitle.trim(),
        reportDate,
      });
      toast.success("Report uploaded");
      setReportFile(null);
      if (reportFileInputRef.current) reportFileInputRef.current.value = "";
      setReportTitle("");
      setReportPatientId("");
      await refresh({ silent: true });
    } catch (err) {
      toast.error(err.message || "Unable to upload the report.");
    } finally {
      setReportBusy(false);
    }
  }

  async function openReport(report) {
    try {
      window.open(await getReportSignedUrl(report.storage_path), "_blank", "noopener,noreferrer");
    } catch (err) {
      toast.error(err.message || "Unable to open the report.");
    }
  }

  const viewTitles = {
    overview: "Overview",
    reschedules: "Reschedule requests",
    medication: "Medication",
    reports: "Reports",
    history: "Reminder history",
  };

  const showTasks = queueTab === "all" || queueTab === "tasks";
  const showReschedules = queueTab === "all" || queueTab === "reschedules";
  const showFailed = queueTab === "all" || queueTab === "failed";
  const visibleAttentionCount =
    (showTasks ? openTasks.length : 0) +
    (showReschedules ? pendingReschedules.length : 0) +
    (showFailed ? failedReminders.length : 0);

  return (
    <ClinicShell
      section="Workspace"
      title={viewTitles[view] || "Overview"}
      activeNav={view}
      unresolvedCount={unresolvedCount}
      pendingReschedulesCount={pendingReschedules.length}
    >
      {loading ? (
        <div className="content-card">
          <div className="empty-state">
            <span className="dp-auth-spinner" aria-hidden="true" />
            <strong>Loading clinic data…</strong>
            <p>Fetching patients, tasks, reminders, and schedules.</p>
          </div>
        </div>
      ) : error ? (
        <div className="content-card">
          <div className="empty-state" role="alert">
            <span className="empty-state-icon"><AlertTriangle size={20} /></span>
            <strong>Unable to load clinic data</strong>
            <p>{error}</p>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => refresh()}>
              <RefreshCw size={14} /> Try again
            </button>
          </div>
        </div>
      ) : (
        <>
          {view === "overview" && (
            <>
              <div className="page-heading">
                <div>
                  <p className="eyebrow">CLINIC OVERVIEW</p>
                  <h1>Welcome back{profile?.full_name ? `, ${profile.full_name}` : ""}</h1>
                  <p className="page-subtitle">
                    {unresolvedCount > 0
                      ? `${unresolvedCount} item${unresolvedCount === 1 ? "" : "s"} awaiting clinic follow-up.`
                      : "All follow-up queues are caught up."}
                  </p>
                </div>
                <div className="page-heading-actions">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => refresh({ silent: true })}
                    disabled={refreshing}
                  >
                    <RefreshCw size={14} />
                    <span>{refreshing ? "Refreshing…" : "Refresh"}</span>
                  </button>
                  <Link className="btn btn-tint btn-sm" to="/followups">
                    <span>Open full queue</span>
                    <ArrowRight size={14} />
                  </Link>
                </div>
              </div>

              <div className="metric-grid">
                <article className="metric-card">
                  <div className="metric-top">
                    <span>Open tasks</span>
                    <span className="metric-icon icon-purple"><ClipboardList size={16} /></span>
                  </div>
                  <div className="metric-value">{openTasks.length}</div>
                  <div className="metric-foot">
                    <span className="status-dot dot-purple" />
                    <span>Staff follow-up queue</span>
                  </div>
                </article>
                <article className="metric-card">
                  <div className="metric-top">
                    <span>Failed reminders</span>
                    <span className="metric-icon icon-coral"><BellRing size={16} /></span>
                  </div>
                  <div className="metric-value">{failedReminders.length}</div>
                  <div className="metric-foot">
                    <span className="status-dot dot-coral" />
                    <span>Delivery retries needed</span>
                  </div>
                </article>
                <article
                  className="metric-card"
                  role="button"
                  tabIndex={0}
                  style={{ cursor: "pointer" }}
                  onClick={() => navigate("/dashboard?view=reschedules")}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      navigate("/dashboard?view=reschedules");
                    }
                  }}
                >
                  <div className="metric-top">
                    <span>Pending reschedules</span>
                    <span className="metric-icon icon-amber"><CalendarClock size={16} /></span>
                  </div>
                  <div className="metric-value">{pendingReschedules.length}</div>
                  <div className="metric-foot">
                    <span className="status-dot dot-amber" />
                    <span>Click to review requests</span>
                  </div>
                </article>
                <article
                  className="metric-card metric-card-tint"
                  role="button"
                  tabIndex={0}
                  style={{ cursor: "pointer" }}
                  onClick={() => navigate("/patients")}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      navigate("/patients");
                    }
                  }}
                >
                  <div className="metric-top">
                    <span>Registered patients</span>
                    <span className="metric-icon icon-green"><Users size={16} /></span>
                  </div>
                  <div className="metric-value">{data.patients.length}</div>
                  <div className="metric-foot">
                    <span className="status-dot dot-green" />
                    <span>{upcomingAppointments.length} upcoming visits</span>
                  </div>
                </article>
              </div>

              {pendingReschedules.length > 0 && (
                <section className="content-card card-pad reschedule-alert-card" style={{ marginBottom: 18 }}>
                  <div className="table-card-heading" style={{ padding: "0 0 12px", borderBottom: "1px solid var(--line-soft)" }}>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <CalendarClock size={18} style={{ color: "var(--amber)" }} aria-hidden="true" />
                        <h2>Reschedule requests awaiting confirmation</h2>
                        <span className="badge badge-amber">{pendingReschedules.length}</span>
                      </div>
                      <p className="card-description">
                        Confirm a new slot or decline; DoctorPrime will queue a Telegram message to the patient.
                      </p>
                    </div>
                    <Link className="btn btn-tint btn-sm" to="/dashboard?view=reschedules">
                      <span>View all reschedules</span>
                      <ArrowRight size={14} />
                    </Link>
                  </div>
                  <div className="rail-list" style={{ marginTop: 12 }}>
                    {pendingReschedules.slice(0, 3).map((request) => {
                      const patient = patientById.get(request.patient_id);
                      const currentAppointment = appointmentById.get(request.appointment_id);
                      const tgInfo = getTelegramStatusInfo(patient);
                      return (
                        <div className="rail-item" key={`banner-${request.id}`} style={{ flexWrap: "wrap" }}>
                          <div className="rail-item-copy" style={{ flex: "1 1 240px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                              <Link to={patient ? `/patient/${patient.id}` : "#"} style={{ textDecoration: "none" }}>
                                <strong>{patient?.full_name || "Patient"}</strong>
                              </Link>
                              <span className={`badge badge-dot ${tgInfo.badgeClass}`}>Telegram: {tgInfo.label}</span>
                            </div>
                            <small>
                              Requested: {request.preferred_slot_text || (request.new_scheduled_at ? displayDate(request.new_scheduled_at, true) : "New slot")}
                              {currentAppointment ? ` · Current: ${displayDate(currentAppointment.scheduled_at, true)}` : ""}
                            </small>
                          </div>
                          {role === "doctor" ? (
                            <div className="table-actions">
                              <button
                                type="button"
                                className="btn btn-primary btn-xs"
                                disabled={busyId === request.id}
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
                                disabled={busyId === request.id}
                                onClick={() => {
                                  setRescheduleModalMode("decline");
                                  setReviewingReschedule(request);
                                }}
                              >
                                Decline
                              </button>
                            </div>
                          ) : (
                            <span className="cell-muted">Doctor approval needed</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              <div className="dashboard-grid">
                <section className="content-card table-card">
                  <div className="table-card-heading">
                    <div>
                      <h2>What needs attention</h2>
                      <p className="card-description">Open tasks, reschedule requests, and failed deliveries.</p>
                    </div>
                    <div className="filter-group" role="tablist" aria-label="Attention queue filter">
                      {[
                        ["all", "All", unresolvedCount],
                        ["tasks", "Tasks", openTasks.length],
                        ["reschedules", "Reschedules", pendingReschedules.length],
                        ["failed", "Failed", failedReminders.length],
                      ].map(([key, label, count]) => (
                        <button
                          key={key}
                          type="button"
                          role="tab"
                          aria-selected={queueTab === key}
                          className={`filter-chip${queueTab === key ? " is-selected" : ""}`}
                          onClick={() => setQueueTab(key)}
                        >
                          {label} <span>{count}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {visibleAttentionCount === 0 ? (
                    <div className="empty-state">
                      <span className="empty-state-icon"><CheckCircle2 size={20} /></span>
                      <strong>No items in this view</strong>
                      <p>Everything in this queue has been handled.</p>
                    </div>
                  ) : (
                    <div className="table-scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>PATIENT</th>
                            <th>TYPE</th>
                            <th>DETAIL</th>
                            <th style={{ textAlign: "right" }}>ACTION</th>
                          </tr>
                        </thead>
                        <tbody>
                          {showTasks && openTasks.map((task) => {
                            const patient = patientById.get(task.patient_id);
                            const name = patient?.full_name || "Unknown patient";
                            const isUrgent = task.priority === "urgent" || task.priority === "high";
                            return (
                              <tr key={task.id}>
                                <td>
                                  {patient ? (
                                    <Link className="table-patient" to={`/patient/${patient.id}`}>
                                      <span className="patient-avatar">{initials(name)}</span>
                                      <span>
                                        <strong>{name}</strong>
                                        <small>{patient.phone_number || "No phone"}</small>
                                      </span>
                                    </Link>
                                  ) : (
                                    <span>{name}</span>
                                  )}
                                </td>
                                <td>
                                  <span className={`badge badge-dot ${isUrgent ? "badge-rose" : "badge-purple"}`}>
                                    Task · {task.priority || "normal"}
                                  </span>
                                </td>
                                <td>
                                  <div>{task.summary}</div>
                                  <small className="cell-muted">
                                    Status: {task.status === "in_progress" ? "In progress" : task.status}
                                  </small>
                                </td>
                                <td style={{ textAlign: "right" }}>
                                  <div className="table-actions">
                                    {patient && (
                                      <button
                                        type="button"
                                        className="btn btn-tint btn-xs"
                                        title="Telegram QR link"
                                        onClick={() => setTelegramPatientId(patient.id)}
                                      >
                                        <QrCode size={12} aria-hidden="true" />
                                        <span>QR</span>
                                      </button>
                                    )}
                                    {(task.status === "open" || task.status === "pending") && (
                                      <button
                                        type="button"
                                        className="btn btn-secondary btn-xs"
                                        disabled={busyId === task.id}
                                        onClick={() => handleTaskInProgress(task.id)}
                                      >
                                        Start
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      className="btn btn-primary btn-xs"
                                      onClick={() => setResolvingTask(task)}
                                    >
                                      Resolve
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}

                          {showReschedules && pendingReschedules.map((request) => {
                            const patient = patientById.get(request.patient_id);
                            const currentAppointment = appointmentById.get(request.appointment_id);
                            const name = patient?.full_name || "Unknown patient";
                            return (
                              <tr key={request.id}>
                                <td>
                                  {patient ? (
                                    <Link className="table-patient" to={`/patient/${patient.id}`}>
                                      <span className="patient-avatar">{initials(name)}</span>
                                      <span>
                                        <strong>{name}</strong>
                                        <small>{patient.phone_number || "No phone"}</small>
                                      </span>
                                    </Link>
                                  ) : (
                                    <span>{name}</span>
                                  )}
                                </td>
                                <td><span className="badge badge-dot badge-amber">Reschedule</span></td>
                                <td>
                                  <div>
                                    {request.preferred_slot_text
                                      || (request.new_scheduled_at ? displayDate(request.new_scheduled_at, true) : "Requested new slot")}
                                  </div>
                                  {currentAppointment && (
                                    <small className="cell-muted">
                                      Current visit: {displayDate(currentAppointment.scheduled_at, true)}
                                    </small>
                                  )}
                                </td>
                                <td style={{ textAlign: "right" }}>
                                  {role === "doctor" ? (
                                    <div className="table-actions">
                                      <button
                                        type="button"
                                        className="btn btn-primary btn-xs"
                                        disabled={busyId === request.id}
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
                                        disabled={busyId === request.id}
                                        onClick={() => {
                                          setRescheduleModalMode("decline");
                                          setReviewingReschedule(request);
                                        }}
                                      >
                                        Decline
                                      </button>
                                    </div>
                                  ) : (
                                    <span className="cell-muted">Doctor approval needed</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}

                          {showFailed && failedReminders.map((reminder) => {
                            const patient = patientById.get(reminder.patient_id);
                            const name = patient?.full_name || "Unknown patient";
                            return (
                              <tr key={reminder.id}>
                                <td>
                                  {patient ? (
                                    <Link className="table-patient" to={`/patient/${patient.id}`}>
                                      <span className="patient-avatar">{initials(name)}</span>
                                      <span>
                                        <strong>{name}</strong>
                                        <small>{patient.phone_number || "No phone"}</small>
                                      </span>
                                    </Link>
                                  ) : (
                                    <span>{name}</span>
                                  )}
                                </td>
                                <td><span className="badge badge-dot badge-rose">Failed reminder</span></td>
                                <td>{reminder.reminder_type} · {reminder.retry_count ?? 0} retries</td>
                                <td style={{ textAlign: "right" }}>
                                  <div className="table-actions">
                                    {patient && (
                                      <button
                                        type="button"
                                        className="btn btn-tint btn-xs"
                                        onClick={() => setTelegramPatientId(patient.id)}
                                      >
                                        <QrCode size={12} aria-hidden="true" />
                                        <span>Telegram QR</span>
                                      </button>
                                    )}
                                    {patient ? (
                                      <Link className="btn btn-secondary btn-xs" to={`/patient/${patient.id}`}>
                                        View patient
                                      </Link>
                                    ) : (
                                      <span className="cell-muted">Auto-retry queued</span>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                <div className="dashboard-rail">
                  <section className="content-card card-pad">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                      <h2>Upcoming appointments</h2>
                      <span className="badge badge-purple">{upcomingAppointments.length}</span>
                    </div>
                    <p className="card-description">Next scheduled clinic visits.</p>
                    {upcomingAppointments.length === 0 ? (
                      <div className="empty-state" style={{ padding: "24px 12px" }}>
                        <strong>No upcoming appointments</strong>
                        <p>Schedule a visit below to trigger reminders.</p>
                      </div>
                    ) : (
                      <div className="rail-list">
                        {upcomingAppointments.map((apt) => {
                          const patient = patientById.get(apt.patient_id);
                          const tgInfo = getTelegramStatusInfo(patient);
                          return (
                            <div key={apt.id} className="rail-item">
                              <Link to={`/patient/${apt.patient_id}`} className="rail-item-copy" style={{ textDecoration: "none", flex: 1 }}>
                                <strong>{patient?.full_name || "Patient"}</strong>
                                <small>{displayDate(apt.scheduled_at, true)}</small>
                              </Link>
                              <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0, flexWrap: "wrap", justifyContent: "flex-end" }}>
                                {patient && (
                                  <button
                                    type="button"
                                    className="btn btn-tint btn-xs"
                                    title={`Telegram: ${tgInfo.label}`}
                                    aria-label={`Telegram link for ${patient.full_name}`}
                                    onClick={() => setTelegramPatientId(patient.id)}
                                  >
                                    <QrCode size={12} />
                                    <span>{tgInfo.label}</span>
                                  </button>
                                )}
                                {role === "doctor" && (
                                  <button
                                    type="button"
                                    className="btn btn-secondary btn-xs"
                                    onClick={() => setRescheduleAppointmentTarget(apt)}
                                  >
                                    Reschedule
                                  </button>
                                )}
                                <span className={`badge ${statusBadgeClass(apt.status)}`}>{apt.status}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>

                  <section className="content-card card-pad">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                      <h2>Quick add patient</h2>
                      <Link className="btn btn-ghost btn-xs" to="/patients/new" state={{ from: "/dashboard" }}>
                        Full form
                      </Link>
                    </div>
                    <p className="card-description" style={{ marginBottom: 14 }}>
                      Add a patient right from your workspace and open their Telegram QR.
                    </p>
                    <form onSubmit={handleQuickAddPatient}>
                      <div className="nfu-field">
                        <label htmlFor="quick-patient-name">Full name</label>
                        <input
                          id="quick-patient-name"
                          type="text"
                          maxLength={80}
                          placeholder="e.g. Aarav Mehta"
                          value={quickPatientName}
                          onChange={(event) => setQuickPatientName(event.target.value)}
                        />
                      </div>
                      <div className="nfu-field">
                        <label htmlFor="quick-patient-phone">Phone number</label>
                        <input
                          id="quick-patient-phone"
                          type="tel"
                          inputMode="tel"
                          placeholder="9876543210"
                          value={quickPatientPhone}
                          onChange={(event) => setQuickPatientPhone(event.target.value)}
                        />
                      </div>
                      <label className="np-check-row" htmlFor="quick-patient-consent" style={{ marginBottom: 14 }}>
                        <input
                          id="quick-patient-consent"
                          type="checkbox"
                          checked={quickPatientConsent}
                          onChange={(event) => setQuickPatientConsent(event.target.checked)}
                        />
                        <span>
                          <strong>Telegram reminder consent</strong>
                          <small>Check if granted now; otherwise pending.</small>
                        </span>
                      </label>
                      <button className="btn btn-primary full-width" type="submit" disabled={quickPatientBusy}>
                        <UserPlus size={15} />
                        <span>{quickPatientBusy ? "Saving…" : "Add patient & get QR"}</span>
                      </button>
                    </form>
                  </section>

                  {role === "doctor" && (
                    <section className="content-card card-pad">
                      <h2>Quick schedule visit</h2>
                      <p className="card-description" style={{ marginBottom: 14 }}>
                        Create an appointment and queue automated reminders.
                      </p>
                      <form onSubmit={handleAppointment}>
                        <div className="nfu-field">
                          <label htmlFor="appointment-patient">Patient</label>
                          <select
                            id="appointment-patient"
                            value={appointmentPatientId}
                            onChange={(event) => setAppointmentPatientId(event.target.value)}
                          >
                            <option value="">Choose patient</option>
                            {data.patients.map((patient) => (
                              <option key={patient.id} value={patient.id}>{patient.full_name}</option>
                            ))}
                          </select>
                        </div>
                        <div className="nfu-field">
                          <label htmlFor="appointment-time">Scheduled date & time</label>
                          <input
                            id="appointment-time"
                            type="datetime-local"
                            value={appointmentTime}
                            onChange={(event) => setAppointmentTime(event.target.value)}
                          />
                        </div>
                        <div className="nfu-field">
                          <label htmlFor="appointment-notes">Visit notes <span className="np-optional">(optional)</span></label>
                          <textarea
                            id="appointment-notes"
                            rows={2}
                            style={{ minHeight: 68 }}
                            placeholder="Reason for visit or instructions"
                            value={appointmentNotes}
                            onChange={(event) => setAppointmentNotes(event.target.value)}
                          />
                        </div>
                        <button className="btn btn-primary full-width" type="submit" disabled={appointmentBusy}>
                          {appointmentBusy ? "Scheduling…" : "Add appointment"}
                        </button>
                      </form>
                    </section>
                  )}
                </div>
              </div>
            </>
          )}

          {view === "reschedules" && (
            <>
              <div className="page-heading">
                <div>
                  <p className="eyebrow">APPOINTMENT COORDINATION</p>
                  <h1>Reschedule requests</h1>
                  <p className="page-subtitle">
                    Review patient requests from Telegram: confirm a new slot or decline and send a message back.
                  </p>
                </div>
                <div className="page-heading-actions">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => refresh({ silent: true })}
                    disabled={refreshing}
                  >
                    <RefreshCw size={14} />
                    <span>{refreshing ? "Refreshing…" : "Refresh"}</span>
                  </button>
                  <span className="badge badge-amber">{pendingReschedules.length} pending</span>
                </div>
              </div>

              <section className="content-card table-card" style={{ marginBottom: 18 }}>
                <div className="table-card-heading">
                  <div>
                    <h2>Pending requests</h2>
                    <p className="card-description">Confirm or decline requests and notify patients on Telegram.</p>
                  </div>
                </div>
                {pendingReschedules.length === 0 ? (
                  <div className="empty-state">
                    <span className="empty-state-icon"><CheckCircle2 size={20} /></span>
                    <strong>No pending reschedule requests</strong>
                    <p>When a patient replies to an appointment reminder asking to reschedule, it appears here immediately.</p>
                  </div>
                ) : (
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>PATIENT</th>
                          <th>TELEGRAM</th>
                          <th>REQUESTED SLOT</th>
                          <th>CURRENT APPOINTMENT</th>
                          <th>RECEIVED</th>
                          <th style={{ textAlign: "right" }}>DECISION</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pendingReschedules.map((request) => {
                          const patient = patientById.get(request.patient_id);
                          const currentAppointment = appointmentById.get(request.appointment_id);
                          const tgInfo = getTelegramStatusInfo(patient);
                          return (
                            <tr key={request.id}>
                              <td>
                                {patient ? (
                                  <Link className="table-patient" to={`/patient/${patient.id}`}>
                                    <span className="patient-avatar">{initials(patient.full_name)}</span>
                                    <span>
                                      <strong>{patient.full_name}</strong>
                                      <small>{patient.phone_number || "No phone"}</small>
                                    </span>
                                  </Link>
                                ) : (
                                  <span>{request.patient_id || "Patient"}</span>
                                )}
                              </td>
                              <td>
                                <span className={`badge badge-dot ${tgInfo.badgeClass}`}>
                                  {tgInfo.label}
                                </span>
                              </td>
                              <td>
                                <strong>
                                  {request.preferred_slot_text
                                    || (request.new_scheduled_at ? displayDate(request.new_scheduled_at, true) : "Requested new slot")}
                                </strong>
                                {request.new_scheduled_at && request.preferred_slot_text && (
                                  <small className="cell-muted" style={{ display: "block" }}>
                                    Parsed: {displayDate(request.new_scheduled_at, true)}
                                  </small>
                                )}
                              </td>
                              <td className="cell-muted">
                                {currentAppointment ? displayDate(currentAppointment.scheduled_at, true) : "Not linked"}
                              </td>
                              <td className="cell-muted">{displayDate(request.created_at, true)}</td>
                              <td style={{ textAlign: "right" }}>
                                {role === "doctor" ? (
                                  <div className="table-actions">
                                    <button
                                      type="button"
                                      className="btn btn-primary btn-xs"
                                      disabled={busyId === request.id}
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
                                      disabled={busyId === request.id}
                                      onClick={() => {
                                        setRescheduleModalMode("decline");
                                        setReviewingReschedule(request);
                                      }}
                                    >
                                      Decline
                                    </button>
                                  </div>
                                ) : (
                                  <span className="cell-muted">Doctor approval needed</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className="content-card table-card">
                <div className="table-card-heading">
                  <div>
                    <h2>Recent decisions</h2>
                    <p className="card-description">Confirmed and declined reschedule requests.</p>
                  </div>
                  <span className="badge badge-neutral">{rescheduleHistory.length} decided</span>
                </div>
                {rescheduleHistory.length === 0 ? (
                  <div className="empty-state" style={{ padding: "28px 20px" }}>
                    <strong>No past reschedule decisions yet</strong>
                    <p>Confirmed or declined requests will appear here for audit.</p>
                  </div>
                ) : (
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>PATIENT</th>
                          <th>REQUEST</th>
                          <th>CONFIRMED SLOT</th>
                          <th>OUTCOME</th>
                          <th>DECIDED</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rescheduleHistory.map((request) => {
                          const patient = patientById.get(request.patient_id);
                          const isConfirmed = request.normalizedStatus === "confirmed";
                          return (
                            <tr key={`decided-${request.id}`}>
                              <td>
                                {patient ? (
                                  <Link className="table-patient" to={`/patient/${patient.id}`}>
                                    <span className="patient-avatar">{initials(patient.full_name)}</span>
                                    <span><strong>{patient.full_name}</strong></span>
                                  </Link>
                                ) : (
                                  <span>{request.patient_id || "Patient"}</span>
                                )}
                              </td>
                              <td>{request.preferred_slot_text || "Reschedule request"}</td>
                              <td className="cell-muted">
                                {isConfirmed && request.new_scheduled_at ? displayDate(request.new_scheduled_at, true) : "-"}
                              </td>
                              <td>
                                <span className={`badge badge-dot ${isConfirmed ? "badge-emerald" : "badge-rose"}`}>
                                  {isConfirmed ? "Confirmed" : "Declined"}
                                </span>
                              </td>
                              <td className="cell-muted">{displayDate(request.decided_at || request.created_at, true)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}

          {view === "medication" && (
            <>
              <div className="page-heading">
                <div>
                  <p className="eyebrow">MEDICATION ADHERENCE</p>
                  <h1>Medication schedules</h1>
                  <p className="page-subtitle">Manage meal-linked reminders for active prescriptions.</p>
                </div>
                <span className="badge badge-purple">{data.medicationSchedules.length} total schedules</span>
              </div>

              {role === "doctor" && (
                <section className="content-card card-pad" style={{ marginBottom: 18 }}>
                  <h2 style={{ marginBottom: 14 }}>Add medication schedule</h2>
                  <form onSubmit={handleMedication}>
                    <div className="nfu-row">
                      <div className="nfu-field">
                        <label htmlFor="medicine-patient">Patient</label>
                        <select
                          id="medicine-patient"
                          value={medicinePatientId}
                          onChange={(event) => setMedicinePatientId(event.target.value)}
                        >
                          <option value="">Choose patient</option>
                          {data.patients.map((patient) => (
                            <option key={patient.id} value={patient.id}>{patient.full_name}</option>
                          ))}
                        </select>
                      </div>
                      <div className="nfu-field">
                        <label htmlFor="medicine-name">Medicine name</label>
                        <input
                          id="medicine-name"
                          placeholder="e.g. Metformin"
                          value={medicineName}
                          onChange={(event) => setMedicineName(event.target.value)}
                        />
                      </div>
                    </div>
                    <div className="nfu-row">
                      <div className="nfu-field">
                        <label htmlFor="medicine-dose">Dose</label>
                        <input
                          id="medicine-dose"
                          placeholder="e.g. 500mg after meal"
                          value={medicineDose}
                          onChange={(event) => setMedicineDose(event.target.value)}
                        />
                      </div>
                      <div className="nfu-field">
                        <label htmlFor="medicine-start">Start date</label>
                        <input
                          id="medicine-start"
                          type="date"
                          value={medicineStart}
                          onChange={(event) => setMedicineStart(event.target.value)}
                        />
                      </div>
                    </div>
                    <div className="nfu-field">
                      <label>Reminder meal slots</label>
                      <div className="meal-toggle-row">
                        {[
                          ["breakfast", "Breakfast"],
                          ["lunch", "Lunch"],
                          ["dinner", "Dinner"],
                        ].map(([slot, label]) => (
                          <button
                            key={slot}
                            type="button"
                            className={`meal-pill-btn${medicineMeals[slot] ? " is-active" : ""}`}
                            onClick={() => setMedicineMeals((prev) => ({ ...prev, [slot]: !prev[slot] }))}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="nfu-actions">
                      <button className="btn btn-primary" type="submit" disabled={medicineBusy}>
                        <Pill size={16} />
                        <span>{medicineBusy ? "Saving…" : "Add medication schedule"}</span>
                      </button>
                    </div>
                  </form>
                </section>
              )}

              <section className="content-card table-card">
                <div className="table-card-heading">
                  <div>
                    <h2>Active & past schedules</h2>
                    <p className="card-description">Schedules synced with Telegram medication reminders.</p>
                  </div>
                </div>
                {data.medicationSchedules.length === 0 ? (
                  <div className="empty-state">
                    <span className="empty-state-icon"><Pill size={20} /></span>
                    <strong>No medication schedules</strong>
                    <p>Add a schedule above or when onboarding a new patient.</p>
                  </div>
                ) : (
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>PATIENT</th>
                          <th>MEDICINE</th>
                          <th>DOSE</th>
                          <th>MEAL SLOTS</th>
                          <th>START DATE</th>
                          <th>STATUS</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.medicationSchedules.map((item) => {
                          const patient = patientById.get(item.patient_id);
                          const meals = [
                            item.breakfast && "Breakfast",
                            item.lunch && "Lunch",
                            item.dinner && "Dinner",
                          ].filter(Boolean);
                          return (
                            <tr key={item.id}>
                              <td>
                                {patient ? (
                                  <Link className="table-patient" to={`/patient/${patient.id}`}>
                                    <span className="patient-avatar">{initials(patient.full_name)}</span>
                                    <span><strong>{patient.full_name}</strong></span>
                                  </Link>
                                ) : (
                                  <span>{item.patient_id}</span>
                                )}
                              </td>
                              <td><strong>{item.medicine_name}</strong></td>
                              <td>{item.dose}</td>
                              <td>{meals.length ? meals.join(" · ") : "None"}</td>
                              <td className="cell-muted">{displayDate(item.start_date)}</td>
                              <td>
                                <span className={`badge badge-dot ${item.active ? "badge-emerald" : "badge-neutral"}`}>
                                  {item.active ? "Active" : "Inactive"}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}

          {view === "reports" && (
            <>
              <div className="page-heading">
                <div>
                  <p className="eyebrow">PATIENT RECORDS</p>
                  <h1>Diagnostic reports</h1>
                  <p className="page-subtitle">Create clinical reports from ready-made templates or upload existing PDFs and images.</p>
                </div>
                <div className="page-heading-actions">
                  {role === "doctor" && (
                    <div className="filter-group" role="tablist" aria-label="Report creation mode">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={reportMode === "editor"}
                        className={`filter-chip${reportMode === "editor" ? " is-selected" : ""}`}
                        onClick={() => setReportMode("editor")}
                      >
                        <FilePlus2 size={14} aria-hidden="true" />
                        <span>Template &amp; Editor</span>
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={reportMode === "upload"}
                        className={`filter-chip${reportMode === "upload" ? " is-selected" : ""}`}
                        onClick={() => setReportMode("upload")}
                      >
                        <Upload size={14} aria-hidden="true" />
                        <span>Upload File</span>
                      </button>
                    </div>
                  )}
                  <span className="badge badge-purple">{data.reports.length} stored reports</span>
                </div>
              </div>

              {role === "doctor" && reportMode === "editor" && (
                <ReportEditor
                  doctorId={doctorId}
                  profile={profile}
                  patients={data.patients}
                  initialPatientId={searchParams.get("patientId") || ""}
                  editingReport={editingReport}
                  onCancelEdit={() => setEditingReport(null)}
                  onSaved={() => refresh({ silent: true })}
                />
              )}

              {role === "doctor" && reportMode === "upload" && (
                <section className="content-card card-pad" style={{ marginBottom: 18 }}>
                  <h2 style={{ marginBottom: 14 }}>Upload report</h2>
                  <form onSubmit={handleReportUpload}>
                    <div className="nfu-row-3">
                      <div className="nfu-field">
                        <label htmlFor="report-patient">Patient</label>
                        <select
                          id="report-patient"
                          value={reportPatientId}
                          onChange={(event) => setReportPatientId(event.target.value)}
                        >
                          <option value="">Choose patient</option>
                          {data.patients.map((patient) => (
                            <option key={patient.id} value={patient.id}>{patient.full_name}</option>
                          ))}
                        </select>
                      </div>
                      <div className="nfu-field">
                        <label htmlFor="report-title">Report title</label>
                        <input
                          id="report-title"
                          placeholder="e.g. HbA1c Blood Panel"
                          value={reportTitle}
                          onChange={(event) => setReportTitle(event.target.value)}
                        />
                      </div>
                      <div className="nfu-field">
                        <label htmlFor="report-date">Report date</label>
                        <input
                          id="report-date"
                          type="date"
                          value={reportDate}
                          onChange={(event) => setReportDate(event.target.value)}
                        />
                      </div>
                    </div>
                    <div className="nfu-field">
                      <label htmlFor="report-file">Report file (PDF or image)</label>
                      <input
                        ref={reportFileInputRef}
                        id="report-file"
                        type="file"
                        onChange={(event) => setReportFile(event.target.files?.[0] || null)}
                      />
                    </div>
                    <div className="nfu-actions">
                      <button className="btn btn-primary" type="submit" disabled={reportBusy}>
                        <Upload size={16} />
                        <span>{reportBusy ? "Uploading…" : "Upload report"}</span>
                      </button>
                    </div>
                  </form>
                </section>
              )}

              <section className="content-card table-card">
                <div className="table-card-heading">
                  <div>
                    <h2>Stored reports</h2>
                    <p className="card-description">Open a report PDF or edit template reports right in the editor.</p>
                  </div>
                </div>
                {data.reports.length === 0 ? (
                  <div className="empty-state">
                    <span className="empty-state-icon"><FileText size={20} /></span>
                    <strong>No reports created yet</strong>
                    <p>Use a ready-made template above or upload a PDF to store patient reports here.</p>
                  </div>
                ) : (
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>TITLE</th>
                          <th>PATIENT</th>
                          <th>REPORT DATE</th>
                          <th style={{ textAlign: "right" }}>ACTIONS</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.reports.map((report) => {
                          const patient = patientById.get(report.patient_id);
                          return (
                            <tr key={report.id}>
                              <td><strong>{report.title}</strong></td>
                              <td>
                                {patient ? (
                                  <Link className="table-patient" to={`/patient/${patient.id}`}>
                                    <span className="patient-avatar">{initials(patient.full_name)}</span>
                                    <span><strong>{patient.full_name}</strong></span>
                                  </Link>
                                ) : (
                                  <span>{report.patient_id}</span>
                                )}
                              </td>
                              <td className="cell-muted">{displayDate(report.report_date)}</td>
                              <td style={{ textAlign: "right" }}>
                                <div className="table-actions">
                                  {role === "doctor" && (
                                    <button
                                      type="button"
                                      className="btn btn-tint btn-xs"
                                      onClick={() => {
                                        setReportMode("editor");
                                        setEditingReport(report);
                                        window.scrollTo({ top: 0, behavior: "smooth" });
                                      }}
                                    >
                                      <Pencil size={12} />
                                      <span>Edit</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    className="btn btn-secondary btn-xs"
                                    onClick={() => openReport(report)}
                                  >
                                    <span>Open</span>
                                    <ExternalLink size={12} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}

          {view === "history" && (
            <>
              <div className="page-heading">
                <div>
                  <p className="eyebrow">DELIVERY RECORD</p>
                  <h1>Reminder history</h1>
                  <p className="page-subtitle">Track outbound Telegram reminders, retries, and patient replies.</p>
                </div>
                <span className="badge badge-purple">{data.reminders.length} reminders logged</span>
              </div>

              <div className="toolbar-card">
                <label className="search-box">
                  <Search size={16} aria-hidden="true" />
                  <input
                    type="search"
                    value={historyQuery}
                    onChange={(event) => setHistoryQuery(event.target.value)}
                    placeholder="Search patient, reminder type, or status"
                    aria-label="Search reminder history"
                  />
                </label>
                <div className="filter-group">
                  {["all", "sent", "delivered", "pending", "failed"].map((statusKey) => (
                    <button
                      key={statusKey}
                      type="button"
                      className={`filter-chip${historyFilter === statusKey ? " is-selected" : ""}`}
                      onClick={() => setHistoryFilter(statusKey)}
                      style={{ textTransform: "capitalize" }}
                    >
                      {statusKey}
                    </button>
                  ))}
                </div>
              </div>

              <section className="content-card table-card">
                {filteredReminders.length === 0 ? (
                  <div className="empty-state">
                    <span className="empty-state-icon"><BellRing size={20} /></span>
                    <strong>No reminder history matching this view</strong>
                    <p>Reminders scheduled or sent for your clinic will appear here.</p>
                  </div>
                ) : (
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>PATIENT</th>
                          <th>TYPE</th>
                          <th>DELIVERY</th>
                          <th>REPLY</th>
                          <th>RETRIES</th>
                          <th>NUDGE</th>
                          <th>SENT</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredReminders.map((reminder) => {
                          const patient = patientById.get(reminder.patient_id);
                          return (
                            <tr key={reminder.id}>
                              <td>
                                {patient ? (
                                  <Link className="table-patient" to={`/patient/${patient.id}`}>
                                    <span className="patient-avatar">{initials(patient.full_name)}</span>
                                    <span><strong>{patient.full_name}</strong></span>
                                  </Link>
                                ) : (
                                  <span>{reminder.patient_id}</span>
                                )}
                              </td>
                              <td style={{ textTransform: "capitalize" }}>
                                {String(reminder.reminder_type || "").replaceAll("_", " ")}
                              </td>
                              <td>
                                <span className={`badge badge-dot ${statusBadgeClass(reminder.delivery_status || "pending")}`}>
                                  {reminder.delivery_status || "pending"}
                                </span>
                              </td>
                              <td>
                                <span className={`badge ${statusBadgeClass(reminder.reply_status || "none")}`}>
                                  {reminder.reply_status || "none"}
                                </span>
                              </td>
                              <td>{reminder.retry_count ?? 0}</td>
                              <td className="cell-muted">
                                {reminder.nudge_sent_at ? displayDate(reminder.nudge_sent_at) : "-"}
                              </td>
                              <td className="cell-muted">
                                {reminder.sent_at ? displayDate(reminder.sent_at, true) : "-"}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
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
        onApproveRequest={(requestObj, iso, msg) => handleReschedule(requestObj, true, iso, msg)}
        onRejectRequest={(requestObj, msg) => handleReschedule(requestObj, false, null, msg)}
        submitting={rescheduleBusy}
      />

      <RescheduleModal
        mode="appointment"
        appointment={rescheduleAppointmentTarget}
        patient={rescheduleAppointmentTarget ? patientById.get(rescheduleAppointmentTarget.patient_id) : null}
        patientName={rescheduleAppointmentTarget ? patientById.get(rescheduleAppointmentTarget.patient_id)?.full_name : ""}
        onClose={() => setRescheduleAppointmentTarget(null)}
        onSaveAppointment={handleSaveAppointmentReschedule}
        submitting={rescheduleBusy}
      />

      <TelegramJoinModal
        patient={patientById.get(telegramPatientId) || null}
        onClose={() => setTelegramPatientId(null)}
        onPatientUpdated={(updated) => {
          setData((prev) => ({
            ...prev,
            patients: prev.patients.map((p) => (p.id === updated.id ? { ...p, ...updated } : p)),
          }));
        }}
      />
    </ClinicShell>
  );
}
