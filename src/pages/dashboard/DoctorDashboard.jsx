import React, { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import logoUrl from "../../assets/doctorprime-logo.png";
import { useAuth } from "../../context/AuthContext";
import {
  createAppointment,
  decideReschedule,
  getReportSignedUrl,
  getClinicDoctorId,
  loadClinicData,
  createMedicationSchedule,
  resolveTask,
  setTaskInProgress,
  subscribeClinicUpdates,
  uploadReport,
} from "../../services/clinicService";

function initials(name = "") {
  return name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "DP";
}

function displayDate(value) {
  if (!value) return "Not scheduled";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function isTaskOpen(task) {
  return task.status === "open" || task.status === "in_progress" || task.status === "pending";
}

export default function DoctorDashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const { profile, role } = useAuth();
  const doctorId = getClinicDoctorId(profile, role);
  const [view, setView] = useState(location.state?.view || "overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);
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
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reportFile, setReportFile] = useState(null);
  const [reportPatientId, setReportPatientId] = useState("");
  const [reportTitle, setReportTitle] = useState("");
  const [reportDate, setReportDate] = useState("");
  const [appointmentPatientId, setAppointmentPatientId] = useState("");
  const [appointmentTime, setAppointmentTime] = useState("");
  const [appointmentNotes, setAppointmentNotes] = useState("");
  const [medicinePatientId, setMedicinePatientId] = useState("");
  const [medicineName, setMedicineName] = useState("");
  const [medicineDose, setMedicineDose] = useState("");
  const [medicineStart, setMedicineStart] = useState("");

  async function refresh() {
    if (!doctorId) return;
    setLoading(true);
    setError("");
    try {
      setData(await loadClinicData(doctorId));
    } catch (err) {
      setError(err.message || "Unable to load clinic data.");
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

  const openTasks = useMemo(() => data.tasks.filter(isTaskOpen), [data.tasks]);
  const failedReminders = useMemo(
    () => data.reminders.filter((reminder) => reminder.delivery_status === "failed"),
    [data.reminders]
  );
  const pendingReschedules = useMemo(
    () => data.reschedules.filter((request) => request.status === "pending"),
    [data.reschedules]
  );

  async function handleTaskInProgress(taskId) {
    try {
      await setTaskInProgress(taskId);
      await refresh();
    } catch (err) {
      setError(err.message || "Unable to update the task.");
    }
  }

  async function handleResolveTask(taskId, notes) {
    if (!notes?.trim()) {
      setError("Resolution notes are required.");
      return;
    }
    try {
      await resolveTask(taskId, notes.trim());
      setNotice("Task resolved.");
      await refresh();
    } catch (err) {
      setError(err.message || "Unable to resolve the task.");
    }
  }

  async function handleReschedule(requestId, approve) {
    try {
      await decideReschedule(requestId, approve);
      setNotice(approve ? "Reschedule approved." : "Reschedule rejected.");
      await refresh();
    } catch (err) {
      setError(err.message || "Unable to decide the reschedule request.");
    }
  }

  async function handleReportUpload(event) {
    event.preventDefault();
    if (!reportFile || !reportPatientId || !reportTitle.trim() || !reportDate) {
      setError("Choose a patient, report date, title, and file.");
      return;
    }
    try {
      await uploadReport({
        doctorId,
        patientId: reportPatientId,
        file: reportFile,
        title: reportTitle.trim(),
        reportDate,
      });
      setNotice("Report uploaded.");
      setReportFile(null);
      setReportTitle("");
      setReportDate("");
      await refresh();
    } catch (err) {
      setError(err.message || "Unable to upload the report.");
    }
  }

  async function openReport(report) {
    try {
      window.open(await getReportSignedUrl(report.storage_path), "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(err.message || "Unable to open the report.");
    }
  }

  async function handleAppointment(event) {
    event.preventDefault();
    if (!appointmentPatientId || !appointmentTime) {
      setError("Choose a patient and appointment time.");
      return;
    }
    try {
      await createAppointment({
        doctorId,
        doctorName: profile?.full_name || "Doctor",
        patientId: appointmentPatientId,
        scheduledAt: new Date(appointmentTime).toISOString(),
        notes: appointmentNotes,
      });
      setNotice("Appointment added. A reminder may be created by the database trigger.");
      setAppointmentTime("");
      setAppointmentNotes("");
      await refresh();
    } catch (err) {
      setError(err.message || "Unable to add the appointment.");
    }
  }

  async function handleMedication(event) {
    event.preventDefault();
    if (!medicinePatientId || !medicineName.trim() || !medicineDose.trim() || !medicineStart) {
      setError("Choose a patient and enter medicine, dose, and start date.");
      return;
    }
    try {
      await createMedicationSchedule({
        doctorId,
        patientId: medicinePatientId,
        medicineName: medicineName.trim(),
        dose: medicineDose.trim(),
        startDate: medicineStart,
        endDate: null,
        breakfast: true,
        lunch: false,
        dinner: false,
      });
      setNotice("Medication schedule added.");
      setMedicineName("");
      setMedicineDose("");
      setMedicineStart("");
      await refresh();
    } catch (err) {
      setError(err.message || "Unable to add the medication schedule.");
    }
  }

  const unresolvedCount = openTasks.length + failedReminders.length + pendingReschedules.length;

  return (
    <div className="app-shell">
      <aside className={`sidebar${sidebarOpen ? " is-open" : ""}`} id="sidebar">
        <Link className="brand" to="/" aria-label="DoctorPrime home">
          <img className="brand-logo" src={logoUrl} alt="DoctorPrime" />
        </Link>
        <p className="nav-label">WORKSPACE</p>
        <nav className="main-nav" aria-label="Main navigation">
          {[
            ["overview", "Overview"],
            ["followups", "Follow-ups"],
            ["medication", "Medication"],
            ["reports", "Reports"],
            ["history", "Reminder history"],
          ].map(([name, label]) => (
            <button
              className={`nav-link${view === name ? " is-active" : ""}`}
              type="button"
              key={name}
              onClick={() => name === "followups" ? navigate("/followups") : setView(name)}
            >
              <span>{label}</span>
              {name === "followups" && <span className="nav-count">{unresolvedCount}</span>}
            </button>
          ))}
        </nav>
        <p className="nav-label nav-label-spaced">PATIENTS</p>
        <nav className="main-nav" aria-label="Patient pages">
          <Link className="nav-link" to="/patients"><span>Patient directory</span></Link>
        </nav>
        <p className="nav-label nav-label-spaced">CONNECTION</p>
        <nav className="main-nav" aria-label="Connection pages">
          {role === "doctor" && <Link className="nav-link" to="/whatsapp"><span>WhatsApp</span></Link>}
        </nav>
        <p className="nav-label nav-label-spaced">DEMO</p>
        <nav className="main-nav" aria-label="Demo pages">
          <Link className="nav-link" to="/clinic-demo"><span>Clinic demo</span></Link>
        </nav>
        <div className="sidebar-bottom">
          <button className="profile-button" type="button" onClick={() => navigate("/profile")}>
            <span className="profile-avatar">{initials(profile?.full_name)}</span>
            <span className="profile-copy"><strong>{profile?.full_name || "Account"}</strong><small>{profile?.clinic_name || "Clinic"}</small></span>
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <button className="mobile-menu" type="button" aria-label="Open navigation" onClick={() => setSidebarOpen((open) => !open)}>
            <span /><span /><span />
          </button>
          <div className="breadcrumbs"><span>{profile?.clinic_name || "Clinic"}</span><span className="crumb-slash">/</span><strong>{view}</strong></div>
          <div className="topbar-actions">
            <button className="new-patient-topbar-btn" type="button" onClick={() => navigate("/patients/new")}><span>+</span> New patient</button>
          </div>
        </header>

        <div className="page-wrap">
          {loading ? (
            <div className="empty-state"><strong>Loading clinic data…</strong></div>
          ) : error ? (
            <div className="empty-state" role="alert"><strong>Unable to load clinic data</strong><p>{error}</p></div>
          ) : (
            <>
              {notice && <p className="form-message" role="status">{notice}</p>}

              {view === "overview" && (
                <>
                  <div className="page-heading">
                    <div><p className="eyebrow">CLINIC OVERVIEW</p><h1>Unresolved items</h1></div>
                  </div>
                  <div className="metric-grid">
                    <article className="metric-card"><div className="metric-top"><span>Open tasks</span></div><div className="metric-value">{openTasks.length}</div></article>
                    <article className="metric-card"><div className="metric-top"><span>Failed reminders</span></div><div className="metric-value">{failedReminders.length}</div></article>
                    <article className="metric-card"><div className="metric-top"><span>Pending reschedules</span></div><div className="metric-value">{pendingReschedules.length}</div></article>
                    <article className="metric-card"><div className="metric-top"><span>Total unresolved</span></div><div className="metric-value">{unresolvedCount}</div></article>
                  </div>

                  <section className="content-card table-card">
                    <div className="table-card-heading"><div><h2>What needs attention</h2></div></div>
                    {unresolvedCount === 0 ? (
                      <div className="empty-state"><strong>No unresolved items</strong><p>The clinic queue is clear.</p></div>
                    ) : (
                      <div className="table-scroll">
                        <table>
                          <thead><tr><th>TYPE</th><th>PATIENT</th><th>DETAIL</th><th>ACTION</th></tr></thead>
                          <tbody>
                            {openTasks.map((task) => (
                              <tr key={task.id}>
                                <td>Task · {task.priority}</td>
                                <td>{patientById.get(task.patient_id)?.full_name || "Unknown patient"}</td>
                                <td>{task.summary}</td>
                                <td>
                                  {(task.status === "open" || task.status === "pending") && <button type="button" onClick={() => handleTaskInProgress(task.id)}>Start</button>}
                                  <button type="button" onClick={() => {
                                    const notes = window.prompt("Resolution notes");
                                    if (notes !== null) handleResolveTask(task.id, notes);
                                  }}>Resolve</button>
                                </td>
                              </tr>
                            ))}
                            {failedReminders.map((reminder) => (
                              <tr key={reminder.id}>
                                <td>Failed reminder</td>
                                <td>{patientById.get(reminder.patient_id)?.full_name || "Unknown patient"}</td>
                                <td>{reminder.reminder_type} · {reminder.retry_count} retries</td>
                                <td>Database/n8n</td>
                              </tr>
                            ))}
                            {pendingReschedules.map((request) => (
                              <tr key={request.id}>
                                <td>Reschedule</td>
                                <td>{patientById.get(request.patient_id)?.full_name || "Unknown patient"}</td>
                                <td>{request.preferred_slot_text || displayDate(request.new_scheduled_at)}</td>
                                <td>
                                  {role === "doctor" && <>
                                    <button type="button" onClick={() => handleReschedule(request.id, true)}>Approve</button>
                                    <button type="button" onClick={() => handleReschedule(request.id, false)}>Reject</button>
                                  </>}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>

                  {role === "doctor" && (
                    <section className="content-card table-card">
                      <div className="table-card-heading"><div><h2>Add appointment</h2></div></div>
                      <form className="nfu-form" onSubmit={handleAppointment}>
                        <div className="nfu-field">
                          <label htmlFor="appointment-patient">Patient</label>
                          <select id="appointment-patient" value={appointmentPatientId} onChange={(event) => setAppointmentPatientId(event.target.value)}>
                            <option value="">Choose patient</option>
                            {data.patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.full_name}</option>)}
                          </select>
                        </div>
                        <div className="nfu-field">
                          <label htmlFor="appointment-time">Scheduled time</label>
                          <input id="appointment-time" type="datetime-local" value={appointmentTime} onChange={(event) => setAppointmentTime(event.target.value)} />
                        </div>
                        <div className="nfu-field">
                          <label htmlFor="appointment-notes">Notes</label>
                          <textarea id="appointment-notes" value={appointmentNotes} onChange={(event) => setAppointmentNotes(event.target.value)} />
                        </div>
                        <button className="nfu-btn nfu-btn-submit" type="submit">Add appointment</button>
                      </form>
                    </section>
                  )}
                </>
              )}

              {view === "followups" && (
                <div className="page-heading"><div><p className="eyebrow">THE RECOVERY QUEUE</p><h1>Follow-ups</h1></div></div>
              )}

              {view === "medication" && (
                <>
                  {role === "doctor" && (
                    <section className="content-card table-card">
                      <div className="table-card-heading"><div><h2>Add medication schedule</h2></div></div>
                      <form className="nfu-form" onSubmit={handleMedication}>
                        <div className="nfu-field"><label htmlFor="medicine-patient">Patient</label><select id="medicine-patient" value={medicinePatientId} onChange={(event) => setMedicinePatientId(event.target.value)}><option value="">Choose patient</option>{data.patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.full_name}</option>)}</select></div>
                        <div className="nfu-field"><label htmlFor="medicine-name">Medicine</label><input id="medicine-name" value={medicineName} onChange={(event) => setMedicineName(event.target.value)} /></div>
                        <div className="nfu-field"><label htmlFor="medicine-dose">Dose</label><input id="medicine-dose" value={medicineDose} onChange={(event) => setMedicineDose(event.target.value)} /></div>
                        <div className="nfu-field"><label htmlFor="medicine-start">Start date</label><input id="medicine-start" type="date" value={medicineStart} onChange={(event) => setMedicineStart(event.target.value)} /></div>
                        <button className="nfu-btn nfu-btn-submit" type="submit">Add medication schedule</button>
                      </form>
                    </section>
                  )}
                  <section className="content-card table-card">
                  <div className="table-card-heading"><div><h2>Medication schedules</h2></div></div>
                  {data.medicationSchedules.length === 0 ? (
                    <div className="empty-state"><strong>No medication schedules</strong></div>
                  ) : (
                    <div className="table-scroll">
                      <table><thead><tr><th>PATIENT</th><th>MEDICINE</th><th>DOSE</th><th>ACTIVE</th></tr></thead>
                        <tbody>{data.medicationSchedules.map((item) => <tr key={item.id}><td>{patientById.get(item.patient_id)?.full_name || item.patient_id}</td><td>{item.medicine_name}</td><td>{item.dose}</td><td>{item.active ? "Yes" : "No"}</td></tr>)}</tbody>
                      </table>
                    </div>
                  )}
                  </section>
                </>
              )}

              {view === "reports" && (
                <>
                  <div className="page-heading"><div><p className="eyebrow">PATIENT RECORDS</p><h1>Reports</h1></div></div>
                  {role === "doctor" && (
                    <section className="content-card table-card">
                      <div className="table-card-heading"><div><h2>Upload report</h2></div></div>
                      <form className="nfu-form" onSubmit={handleReportUpload}>
                        <div className="nfu-field"><label htmlFor="report-patient">Patient</label><select id="report-patient" value={reportPatientId} onChange={(event) => setReportPatientId(event.target.value)}><option value="">Choose patient</option>{data.patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.full_name}</option>)}</select></div>
                        <div className="nfu-field"><label htmlFor="report-title">Title</label><input id="report-title" value={reportTitle} onChange={(event) => setReportTitle(event.target.value)} /></div>
                        <div className="nfu-field"><label htmlFor="report-date">Report date</label><input id="report-date" type="date" value={reportDate} onChange={(event) => setReportDate(event.target.value)} /></div>
                        <div className="nfu-field"><label htmlFor="report-file">File</label><input id="report-file" type="file" onChange={(event) => setReportFile(event.target.files?.[0] || null)} /></div>
                        <button className="nfu-btn nfu-btn-submit" type="submit">Upload report</button>
                      </form>
                    </section>
                  )}
                  <section className="content-card table-card">
                    <div className="table-card-heading"><div><h2>Stored reports</h2></div></div>
                    {data.reports.length === 0 ? <div className="empty-state"><strong>No reports</strong></div> : (
                      <div className="table-scroll"><table><thead><tr><th>TITLE</th><th>PATIENT</th><th>DATE</th><th /></tr></thead><tbody>{data.reports.map((report) => <tr key={report.id}><td>{report.title}</td><td>{patientById.get(report.patient_id)?.full_name || report.patient_id}</td><td>{displayDate(report.report_date)}</td><td><button type="button" onClick={() => openReport(report)}>Open</button></td></tr>)}</tbody></table></div>
                    )}
                  </section>
                </>
              )}

              {view === "history" && (
                <section className="content-card table-card">
                  <div className="table-card-heading">
                    <div><p className="eyebrow">DELIVERY RECORD</p><h2>Reminder history</h2></div>
                  </div>
                  {data.reminders.length === 0 ? (
                    <div className="empty-state"><strong>No reminder history</strong><p>Reminders created by the database will appear here.</p></div>
                  ) : (
                    <div className="table-scroll">
                      <table>
                        <thead><tr><th>PATIENT</th><th>TYPE</th><th>DELIVERY</th><th>REPLY</th><th>RETRIES</th><th>NUDGE</th><th>SENT</th></tr></thead>
                        <tbody>
                          {data.reminders.map((reminder) => (
                            <tr key={reminder.id}>
                              <td>{patientById.get(reminder.patient_id)?.full_name || reminder.patient_id}</td>
                              <td>{reminder.reminder_type}</td>
                              <td>{reminder.delivery_status || "unknown"}</td>
                              <td>{reminder.reply_status || "unknown"}</td>
                              <td>{reminder.retry_count ?? 0}</td>
                              <td>{reminder.nudge_sent_at ? displayDate(reminder.nudge_sent_at) : "—"}</td>
                              <td>{reminder.sent_at ? displayDate(reminder.sent_at) : "—"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
